//! Check the reviewed selection against both the repository and an independently
//! supplied set of expectations. This path never launches a runner or probes Cargo.
//! A clean comparison describes the plan only. It is not execution evidence.

use std::collections::{BTreeMap, BTreeSet};
use std::fmt::Write as _;
use std::io::Write;
use std::path::Path;
use std::process::ExitCode;

use ael_engine::Engine;
use ael_model::assurance::{AssuranceReport, ClaimAssessment};
use anyhow::{Context, Result, ensure};
use serde::{Deserialize, Serialize};
use serde_json::Value;

use super::adapter::Runner;
use super::history;
use super::plan::{Plan, Task};
use crate::OutputArgs;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Checklist {
    version: u32,
    expectations: Vec<Expectation>,
}

/// Each condition names a case independently of what the current graph contains.
/// Optional restrictions only strengthen the required case.
#[derive(Clone, Deserialize, Serialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub(super) struct Expectation {
    pub id: String,
    pub claim: String,
    pub obligation: String,
    pub scope: String,
    property: String,
    pub method: String,
    pub verifier: String,
    pub test: Option<String>,
    #[serde(default)]
    pub critical: bool,
    #[serde(default)]
    pub independent_review: bool,
    #[serde(default)]
    pub mutations: BTreeSet<String>,
    #[serde(default)]
    extra: BTreeMap<String, Value>,
    #[serde(default)]
    distinct_from: BTreeSet<String>,
}

impl Checklist {
    fn load(path: &Path, claim: Option<&str>) -> Result<Self> {
        let list: Self = history::load(path)?;
        ensure!(list.version == 1, "expected a version 1 intent checklist");
        validate(&list.expectations, claim)?;
        Ok(list)
    }
}

pub(super) fn validate(expectations: &[Expectation], claim: Option<&str>) -> Result<()> {
    ensure!(
        !expectations.is_empty(),
        "expected a nonempty intent checklist"
    );
    let mut ids = BTreeSet::new();
    for e in expectations {
        ensure!(
            [
                &e.id,
                &e.claim,
                &e.scope,
                &e.obligation,
                &e.method,
                &e.verifier,
                &e.property
            ]
            .iter()
            .all(|s| !s.trim().is_empty() && s.trim() == s.as_str())
                && e.test
                    .as_ref()
                    .is_none_or(|s| !s.trim().is_empty() && s.trim() == s)
                && ids.insert(&e.id),
            "invalid or duplicate expectation {}",
            e.id
        );
        ensure!(
            claim.is_none_or(|c| c == e.claim),
            "claim filter would hide expectation {}",
            e.id
        );
    }
    for e in expectations {
        ensure!(
            e.distinct_from
                .iter()
                .all(|id| id != &e.id && ids.contains(id)),
            "unknown or self-referential distinct_from for {}",
            e.id
        );
    }
    Ok(())
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
enum Rule {
    UnplannedClaim,
    MissingVerifier,
    MissingSelection,
    UndeclaredSelection,
    ChallengedAssumption,
    RepeatedSelection,
    MissingClaim,
    MissingObligation,
    MissingScope,
    PropertyChanged,
    CriticalityReduced,
    FactChanged,
    VerifierChanged,
    ReviewRemoved,
    MutationRemoved,
    TestChanged,
    DistinctTestRequired,
}

#[derive(Serialize)]
struct Finding {
    severity: &'static str,
    rule: Rule,
    claim: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    expectation: Option<String>,
    detail: String,
}

#[derive(Serialize)]
pub(super) struct Report {
    version: u32,
    revision: String,
    require_complete: bool,
    claims: usize,
    declared_checks: usize,
    selected_checks: usize,
    expectations: usize,
    matched_expectations: usize,
    errors: usize,
    warnings: usize,
    pub passed: bool,
    findings: Vec<Finding>,
}

impl Report {
    pub(super) fn failed_expectations(&self) -> BTreeSet<&str> {
        self.findings
            .iter()
            .filter_map(|f| f.expectation.as_deref())
            .collect()
    }

    fn note(
        &mut self,
        error: bool,
        rule: Rule,
        claim: &str,
        expectation: Option<&str>,
        detail: String,
    ) {
        if error {
            self.errors += 1;
            self.passed = false;
        } else {
            self.warnings += 1;
        }
        self.findings.push(Finding {
            severity: if error { "error" } else { "warning" },
            rule,
            claim: claim.to_owned(),
            expectation: expectation.map(str::to_owned),
            detail,
        });
    }

    pub fn emit(&self, output: &OutputArgs, out: &mut impl Write) -> Result<ExitCode> {
        if output.json {
            crate::write_json(out, self, output.pretty)?;
        } else {
            writeln!(out, "# Assurance plan audit\n")?;
            writeln!(
                out,
                "{} claims · {}/{} checks selected · {}/{} expectations matched · {} errors · {} warnings\n",
                self.claims,
                self.selected_checks,
                self.declared_checks,
                self.matched_expectations,
                self.expectations,
                self.errors,
                self.warnings
            )?;
            writeln!(
                out,
                "Static comparison only. No project tests were executed.\n"
            )?;
            for f in &self.findings {
                writeln!(
                    out,
                    "- {} · {:?} · {} · {}{}",
                    f.severity,
                    f.rule,
                    f.claim,
                    f.expectation
                        .as_ref()
                        .map(|id| format!("{id} · "))
                        .unwrap_or_default(),
                    f.detail
                )?;
            }
        }
        Ok(crate::exit_from_bool(self.passed))
    }
}

fn named_test(r: &Runner) -> Option<&str> {
    match r {
        Runner::NodeTest { test, .. }
        | Runner::CargoTest { test, .. }
        | Runner::Loom { test, .. }
        | Runner::CargoMutants { test, .. } => Some(test),
        Runner::Kani { harness, .. } => Some(harness),
        Runner::CargoFuzz { target, .. } => Some(target),
        Runner::CargoClippy { .. } => None,
    }
}

type Case<'a> = (&'a str, &'a str, &'a str, &'a str, &'a str);

fn same_test(a: &Task, b: &Task) -> bool {
    // The same Rust function with two module spellings is still one bound test.
    // File-based Node runners can select different named tests in a single file.
    a.verifier == b.verifier
        && match (&a.runner, &b.runner) {
            (Runner::NodeTest { test: x, .. }, Runner::NodeTest { test: y, .. }) => x == y,
            _ => true,
        }
}

impl Expectation {
    fn case(&self) -> Case<'_> {
        (
            &self.claim,
            &self.obligation,
            &self.scope,
            &self.verifier,
            &self.method,
        )
    }

    fn mismatch(
        &self,
        claim: Option<&ClaimAssessment>,
        engine: &Engine,
        task: Option<&Task>,
        detail: &mut String,
    ) -> Option<Rule> {
        let Some(c) = claim else {
            return Some(Rule::MissingClaim);
        };
        if !self.extra.is_empty() {
            let entity = engine.cached_workspace().and_then(|ws| {
                ws.graph
                    .entities
                    .iter()
                    .find(|(k, _)| k.to_string() == self.claim)
            });
            for (key, value) in &self.extra {
                let actual = entity.and_then(|(_, e)| e.extra.get(key));
                if actual != Some(value) {
                    let actual = actual.map_or_else(|| "<missing>".to_owned(), Value::to_string);
                    let _ = write!(detail, " · extra.{key} expected {value}, found {actual}");
                    return Some(Rule::FactChanged);
                }
            }
        }
        let Some(o) = c.obligations.iter().find(|o| o.id == self.obligation) else {
            return Some(Rule::MissingObligation);
        };
        if o.property != self.property {
            let _ = write!(
                detail,
                " · expected {:?}, found {:?}",
                self.property, o.property
            );
            return Some(Rule::PropertyChanged);
        }
        if self.critical && !o.critical {
            return Some(Rule::CriticalityReduced);
        }
        let Some(s) = o.scopes.iter().find(|s| s.scope == self.scope) else {
            return Some(Rule::MissingScope);
        };
        let Some(check) = s
            .checks
            .iter()
            .find(|k| k.method == self.method && k.verifier == self.verifier)
        else {
            return Some(Rule::VerifierChanged);
        };
        if self.independent_review && !check.independent_review {
            return Some(Rule::ReviewRemoved);
        }
        if let Some(name) = self.mutations.iter().find(|x| !check.mutations.contains(x)) {
            let _ = write!(detail, " · missing mutation {name}");
            return Some(Rule::MutationRemoved);
        }
        let Some(t) = task else {
            return Some(Rule::MissingSelection);
        };
        if let Some(name) = &self.test
            && Some(name.as_str()) != named_test(&t.runner)
        {
            let actual = named_test(&t.runner).unwrap_or("<unnamed>");
            let _ = write!(detail, " · expected {name:?}, found {actual:?}");
            return Some(Rule::TestChanged);
        }
        None
    }
}

pub(super) fn inspect(
    engine: &Engine,
    inventory: &AssuranceReport,
    plan: &Plan,
    checklist: Option<&Path>,
    focus: Option<&str>,
) -> Result<Report> {
    let expected = checklist
        .map(|path| Checklist::load(path, focus))
        .transpose()?
        .map(|c| c.expectations)
        .unwrap_or_default();
    inspect_expectations(engine, inventory, plan, &expected, focus)
}

pub(super) fn inspect_expectations(
    engine: &Engine,
    inventory: &AssuranceReport,
    plan: &Plan,
    expected: &[Expectation],
    focus: Option<&str>,
) -> Result<Report> {
    plan.validate_shape(engine.repo_root())?;
    let claims: BTreeMap<_, _> = inventory
        .claims
        .iter()
        .filter(|c| focus.is_none_or(|f| c.claim == f))
        .map(|c| (c.claim.as_str(), c))
        .collect();
    ensure!(
        focus.is_none() || !claims.is_empty() || !expected.is_empty(),
        "no matching claim"
    );
    let strict = inventory.require_complete;
    let requested: BTreeSet<_> = expected.iter().map(Expectation::case).collect();
    let selected: BTreeMap<Case<'_>, _> = plan
        .checks
        .iter()
        .map(|t| {
            let key: Case<'_> = (
                &t.claim,
                &t.obligation,
                &t.scope,
                &t.verifier,
                t.runner.method(),
            );
            (key, t)
        })
        .collect();
    let mut audit = Report {
        version: 1,
        revision: inventory.revision.clone(),
        require_complete: strict,
        claims: claims.len(),
        declared_checks: 0,
        selected_checks: 0,
        expectations: expected.len(),
        matched_expectations: 0,
        errors: 0,
        warnings: 0,
        passed: true,
        findings: Vec::new(),
    };
    for c in claims.values() {
        if c.obligations.is_empty() {
            audit.note(
                strict || c.critical,
                Rule::UnplannedClaim,
                &c.claim,
                None,
                c.statement.clone(),
            );
        }
        if !c.challenged_assumptions.is_empty() {
            audit.note(
                strict || c.critical || c.obligations.iter().any(|o| o.critical),
                Rule::ChallengedAssumption,
                &c.claim,
                None,
                c.challenged_assumptions.join(", "),
            );
        }
        for o in &c.obligations {
            for scope in &o.scopes {
                if scope.checks.is_empty() {
                    audit.note(
                        strict || o.critical,
                        Rule::MissingVerifier,
                        &c.claim,
                        None,
                        format!("{} / {} / {}", o.id, scope.scope, o.property),
                    );
                }
                for ch in &scope.checks {
                    audit.declared_checks += 1;
                    let key: Case<'_> = (&c.claim, &o.id, &scope.scope, &ch.verifier, &ch.method);
                    // A checklist entry below will emit the stronger, named finding.
                    if !selected.contains_key(&key) && !requested.contains(&key) {
                        audit.note(
                            strict || o.critical,
                            Rule::MissingSelection,
                            &c.claim,
                            None,
                            format!(
                                "{} / {} / {} / {}",
                                o.id, scope.scope, ch.method, ch.verifier
                            ),
                        );
                    }
                }
            }
        }
    }
    let mut commands = BTreeMap::new();
    for t in &plan.checks {
        if focus.is_some_and(|f| f != t.claim) {
            continue;
        }
        if !t.matches(inventory) {
            audit.note(
                true,
                Rule::UndeclaredSelection,
                &t.claim,
                None,
                format!("{} / {} / {}", t.obligation, t.scope, t.verifier),
            );
            continue;
        }
        audit.selected_checks += 1;
        // Running the same command twice does not make its observations independent.
        // Multiple properties in one test can still be legitimate, so warn by default.
        let key = (&t.claim, &t.verifier, serde_json::to_vec(&t.runner)?);
        let first = commands.entry(key).or_insert(t);
        if first.scope != t.scope || first.obligation != t.obligation {
            audit.note(
                false,
                Rule::RepeatedSelection,
                &t.claim,
                None,
                format!(
                    "{} / {} and {} / {} use {}",
                    first.obligation, first.scope, t.obligation, t.scope, t.verifier
                ),
            );
        }
    }
    let choices: BTreeMap<_, _> = expected
        .iter()
        .map(|e| (&e.id, selected.get(&e.case()).copied()))
        .collect();
    for item in expected {
        let task = choices[&item.id];
        let mut detail = format!(
            "{} / {} / {} / {}",
            item.obligation, item.scope, item.method, item.verifier
        );
        let mut reason = item.mismatch(
            claims.get(item.claim.as_str()).copied(),
            engine,
            task,
            &mut detail,
        );
        if let Some(t) = task
            && reason.is_none()
        {
            for id in &item.distinct_from {
                let other = choices.get(id).context("missing comparison case")?;
                if other.is_some_and(|x| same_test(x, t)) {
                    reason = Some(Rule::DistinctTestRequired);
                    detail.push_str(&format!(" also selected by {id}"));
                    break;
                }
            }
        }
        if let Some(rule) = reason {
            audit.note(true, rule, &item.claim, Some(&item.id), detail);
        } else {
            audit.matched_expectations += 1;
        }
    }
    Ok(audit)
}

pub(super) fn run(
    root: &Path,
    plan: &Path,
    expect: Option<&Path>,
    claim: Option<&str>,
    options: super::Options,
    out: &mut impl Write,
) -> Result<ExitCode> {
    let mut engine = Engine::new(ael_engine::EngineConfig::new(root).with_base(options.base))?;
    let preflight = engine.assurance("", vec![], options.require_complete)?;
    let Some(inventory) = super::assessment(&preflight) else {
        return crate::assurance::emit(&preflight, &options.output, out);
    };
    let plan = history::load(plan).map_err(super::invalid)?;
    let audit = inspect(&engine, inventory, &plan, expect, claim).map_err(super::invalid)?;
    audit.emit(&options.output, out)
}
