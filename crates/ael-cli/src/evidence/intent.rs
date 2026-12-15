//! Trace reviewed commitments in both directions. An inventory is not an approval:
//! the only authority for a delivery decision is the external gate.
use std::collections::{BTreeMap, BTreeSet};
use std::io::Write;
use std::path::Path;
use std::process::ExitCode;

use ael_engine::{Engine, EngineConfig};
use ael_model::assurance::AssuranceReport;
use anyhow::{Result, ensure};
use serde::{Deserialize, Serialize};

use super::audit::{self, Expectation};
use super::plan::Plan;
use super::{Options, assessment, history, invalid};
use crate::OutputArgs;

#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Register {
    version: u32,
    commitments: Vec<Commitment>,
}

#[derive(Deserialize, Serialize, PartialEq)]
#[serde(deny_unknown_fields)]
struct Commitment {
    id: String,
    source: Source,
    forbidden_outcome: String,
    #[serde(default)]
    assumptions: Vec<String>,
    expectations: Vec<Expectation>,
}

#[derive(Deserialize, Serialize, PartialEq)]
#[serde(deny_unknown_fields)]
struct Source {
    reference: String,
    revision: String,
    excerpt: String,
    /// When the source is itself an AEL claim, pin its meaning and assumptions.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    claim: Option<String>,
}

fn valid(text: &str) -> bool {
    !text.is_empty() && text.trim() == text && !text.contains('\0')
}

impl Register {
    pub(super) fn load(path: &Path) -> Result<Self> {
        let mut register: Self = history::load(path)?;
        ensure!(
            register.version == 1 && !register.commitments.is_empty(),
            "expected a nonempty version 1 intent register"
        );
        let mut ids = BTreeSet::new();
        for c in &mut register.commitments {
            ensure!(
                valid(&c.id)
                    && ids.insert(c.id.clone())
                    && valid(&c.source.reference)
                    && valid(&c.source.revision)
                    && valid(&c.source.excerpt)
                    && c.source
                        .claim
                        .as_ref()
                        .is_none_or(|id| valid(id) && c.expectations.iter().any(|e| &e.claim == id))
                    && valid(&c.forbidden_outcome)
                    && c.assumptions.iter().all(|s| valid(s))
                    && !c.expectations.is_empty(),
                "invalid or duplicate commitment {}",
                c.id
            );
            c.expectations.sort_by(|a, b| a.id.cmp(&b.id));
        }
        register.commitments.sort_by(|a, b| a.id.cmp(&b.id));
        audit::validate(&register.expectations(), None)?;
        Ok(register)
    }

    fn expectations(&self) -> Vec<Expectation> {
        self.commitments
            .iter()
            .flat_map(|c| &c.expectations)
            .cloned()
            .collect()
    }

    fn digest(&self) -> Result<String> {
        Ok(blake3::hash(&serde_json::to_vec(self)?)
            .to_hex()
            .to_string())
    }

    fn index(&self) -> BTreeMap<&str, &Commitment> {
        self.commitments
            .iter()
            .map(|c| (c.id.as_str(), c))
            .collect()
    }

    fn changes(&self, base: &Self) -> Vec<Change> {
        let before = base.index();
        let now = self.index();
        let keys: BTreeSet<_> = before.keys().chain(now.keys()).copied().collect();
        keys.into_iter()
            .filter_map(|id| {
                let change = match (before.get(id), now.get(id)) {
                    (None, Some(_)) => "added",
                    (Some(_), None) => "removed",
                    (Some(a), Some(b)) if a != b => "changed",
                    _ => return None,
                };
                Some(Change {
                    id: id.to_owned(),
                    change,
                })
            })
            .collect()
    }
}

#[derive(Serialize)]
struct Change {
    id: String,
    change: &'static str,
}

#[derive(Default, Serialize)]
struct Coverage {
    critical_obligations: usize,
    linked_obligations: usize,
    critical_scopes: usize,
    linked_scopes: usize,
    critical_checks: usize,
    linked_checks: usize,
}

#[derive(Serialize)]
struct Missing {
    claim: String,
    obligation: String,
    scope: String,
    verifier: String,
    method: String,
}

#[derive(Serialize)]
pub(super) struct Report {
    version: u32,
    revision: String,
    register_digest: String,
    baseline_digest: Option<String>,
    changes: Vec<Change>,
    source_mismatches: Vec<String>,
    coverage: Coverage,
    unlinked: Vec<Missing>,
    audit: audit::Report,
    pub passed: bool,
}

impl Report {
    pub(super) fn emit(&self, output: &OutputArgs, out: &mut impl Write) -> Result<ExitCode> {
        if output.json {
            crate::write_json(out, self, output.pretty)?;
        } else {
            let c = &self.coverage;
            writeln!(out, "# Intent coverage\n")?;
            writeln!(
                out,
                "Critical obligations {}/{} · scopes {}/{} · checks {}/{}\n",
                c.linked_obligations,
                c.critical_obligations,
                c.linked_scopes,
                c.critical_scopes,
                c.linked_checks,
                c.critical_checks
            )?;
            writeln!(
                out,
                "Register {} · baseline {}\n",
                self.register_digest,
                self.baseline_digest.as_deref().unwrap_or("not supplied")
            )?;
            for change in &self.changes {
                writeln!(out, "- {} · {}", change.change, change.id)?;
            }
            for id in &self.source_mismatches {
                writeln!(out, "- Source claim or assumptions changed · {id}")?;
            }
            for m in &self.unlinked {
                writeln!(
                    out,
                    "- Unlinked · {} / {} / {} · {} · {}",
                    m.claim, m.obligation, m.scope, m.method, m.verifier
                )?;
            }
            let _ = self.audit.emit(output, out)?;
            writeln!(
                out,
                "\nIntent comparison {} · no independent approval",
                if self.passed { "passed" } else { "failed" }
            )?;
        }
        Ok(crate::exit_from_bool(self.passed))
    }
}

pub(super) fn inspect(
    engine: &Engine,
    inventory: &AssuranceReport,
    plan: &Plan,
    register: &Register,
    baseline: Option<&Register>,
) -> Result<Report> {
    let expectations = register.expectations();
    let audit = audit::inspect_expectations(engine, inventory, plan, &expectations, None)?;
    let mut failed = audit.failed_expectations();
    let mut source_mismatches = Vec::new();
    for c in &register.commitments {
        if let Some(id) = &c.source.claim
            && !inventory.claims.iter().any(|claim| {
                claim.claim == *id
                    && claim.statement == c.source.excerpt
                    && claim.assumptions == c.assumptions
            })
        {
            source_mismatches.push(c.id.clone());
            failed.extend(c.expectations.iter().map(|e| e.id.as_str()));
        }
    }
    // Merely naming an obligation is insufficient. Pin the test selector and all
    // required checks in every critical scope, including review and mutation policy.
    let mut coverage = Coverage::default();
    let mut unlinked = vec![];
    for claim in &inventory.claims {
        for o in claim.obligations.iter().filter(|o| o.critical) {
            coverage.critical_obligations += 1;
            let mut complete = !o.scopes.is_empty();
            for s in &o.scopes {
                coverage.critical_scopes += 1;
                let mut linked = !s.checks.is_empty();
                for k in &s.checks {
                    coverage.critical_checks += 1;
                    if expectations.iter().any(|e| {
                        e.critical
                            && !failed.contains(e.id.as_str())
                            && e.claim == claim.claim
                            && e.obligation == o.id
                            && e.scope == s.scope
                            && e.verifier == k.verifier
                            && e.method == k.method
                            && (e.test.is_some() || k.method == "cargo_clippy")
                            && (!k.independent_review || e.independent_review)
                            && k.mutations.iter().all(|m| e.mutations.contains(m))
                    }) {
                        coverage.linked_checks += 1;
                    } else {
                        linked = false;
                        unlinked.push(Missing {
                            claim: claim.claim.clone(),
                            obligation: o.id.clone(),
                            scope: s.scope.clone(),
                            verifier: k.verifier.clone(),
                            method: k.method.clone(),
                        });
                    }
                }
                coverage.linked_scopes += usize::from(linked);
                complete &= linked;
            }
            coverage.linked_obligations += usize::from(complete);
        }
    }
    let changes = baseline
        .map(|base| register.changes(base))
        .unwrap_or_default();
    let passed = audit.passed
        && source_mismatches.is_empty()
        && coverage.critical_obligations == coverage.linked_obligations
        && changes.iter().all(|c| c.change == "added");
    Ok(Report {
        version: 1,
        revision: inventory.revision.clone(),
        register_digest: register.digest()?,
        baseline_digest: baseline.map(Register::digest).transpose()?,
        changes,
        source_mismatches,
        coverage,
        unlinked,
        audit,
        passed,
    })
}

pub(super) fn run(
    root: &Path,
    plan: &Path,
    intents: &Path,
    baseline: Option<&Path>,
    options: Options,
    out: &mut impl Write,
) -> Result<ExitCode> {
    let mut engine = Engine::new(EngineConfig::new(root).with_base(options.base))?;
    let preflight = engine.assurance("", vec![], options.require_complete)?;
    let Some(inventory) = assessment(&preflight) else {
        return crate::assurance::emit(&preflight, &options.output, out);
    };
    let plan = history::load(plan).map_err(invalid)?;
    let register = Register::load(intents).map_err(invalid)?;
    let base = baseline.map(Register::load).transpose().map_err(invalid)?;
    inspect(&engine, inventory, &plan, &register, base.as_ref())
        .map_err(invalid)?
        .emit(&options.output, out)
}
