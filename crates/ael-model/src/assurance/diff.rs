//! Compare assurance commitments separately from execution receipts and admission.
use std::collections::{BTreeMap, BTreeSet};

use super::{
    AssuranceCoverage, AssuranceReport, AssuranceStatus, ObligationAssessment,
    VerificationAssessment,
};
use serde::{Deserialize, Serialize};

/// The outcome of input comparison, not an assertion that a check ran.
#[derive(Debug, Serialize, Deserialize, PartialEq, Eq, Clone, Copy)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub enum ReuseReason {
    New,
    WorkspaceChanged,
    DependencyChanged,
    RunnerChanged,
    InputsChanged,
    Retry,
    Reusable,
}

#[derive(Debug, Serialize, Deserialize, PartialEq, Eq, Clone, Copy)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub enum ComparisonMode {
    Runs,
    Workspace,
}

/// Captured facts are distinct from the evaluation revision. Older archives
/// have no reliable commit or capture time. Never substitute the reader's HEAD.
#[derive(Debug, Serialize, Deserialize, PartialEq, Eq, Clone)]
#[serde(deny_unknown_fields)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct EvidencePoint {
    pub revision: String,
    pub workspace: String,
    pub platform: String,
    pub plan: String,
    pub commit: Option<String>,
    pub dirty: Option<bool>,
    pub collected_at: Option<u64>,
    pub toolchain: String,
    pub coverage: AssuranceCoverage,
    pub declared_gaps: usize,
    pub require_complete: bool,
    pub passed: bool,
    /// Set only when an external authority was actually checked.
    pub independent_approval: Option<bool>,
}

#[derive(Debug, Serialize, Deserialize, PartialEq, Eq, Clone, Copy)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub enum CommitmentChange {
    Added,
    Removed,
    Weakened,
    Strengthened,
    Changed,
    ArgumentChanged,
    AssumptionsChanged,
    ChallengeChanged,
    LimitsChanged,
}

#[derive(Debug, Serialize, Deserialize, PartialEq, Eq, Clone)]
#[serde(deny_unknown_fields)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct CommitmentDelta {
    pub claim: String,
    pub obligation: Option<String>,
    pub change: CommitmentChange,
    pub before: Vec<String>,
    pub after: Vec<String>,
}

/// Exact check identity. The same symbol may occur in many cases.
#[derive(Debug, Serialize, Deserialize, PartialEq, Eq, PartialOrd, Ord, Clone)]
#[serde(deny_unknown_fields)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct CheckIdentity {
    pub claim: String,
    pub obligation: String,
    pub scope: String,
    pub verifier: String,
    pub method: String,
}

#[derive(Debug, Serialize, Deserialize, PartialEq, Eq, Clone, Copy)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub enum CheckDisposition {
    Removed,
    MissingSelection,
    UndeclaredSelection,
    NeedsReverification,
    Stale,
    Reusable,
    VerifiedWithinScope,
    Inconclusive,
    Refuted,
    ConflictingEvidence,
}

/// In workspace mode these are projected decisions. In run mode these facts
/// describe actual receipts from the second run, even when its own reuse base differs.
#[derive(Debug, Serialize, Deserialize, PartialEq, Eq, Clone)]
#[serde(deny_unknown_fields)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ExecutionDetail {
    pub reason: ReuseReason,
    pub shared_with: Option<CheckIdentity>,
    pub executed_at_revision: Option<String>,
    pub changed_packages: Vec<String>,
}

#[derive(Debug, Serialize, Deserialize, PartialEq, Eq, Clone)]
#[serde(deny_unknown_fields)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct EvidenceCheckDelta {
    pub check: CheckIdentity,
    pub before: Option<AssuranceStatus>,
    pub after: Option<AssuranceStatus>,
    pub previously_selected: bool,
    pub execution: Option<ExecutionDetail>,
    pub disposition: CheckDisposition,
}

#[derive(Debug, Default, Serialize, Deserialize, PartialEq, Eq, Clone)]
#[serde(deny_unknown_fields)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct EvidenceTotals {
    pub added_claims: usize,
    pub removed_claims: usize,
    pub added_scopes: usize,
    pub removed_scopes: usize,
    pub missing_selections: usize,
    pub removed_selections: usize,
    pub undeclared_selections: usize,
    pub reused: usize,
    pub shared: usize,
    pub executions: usize,
}

#[derive(Debug, Serialize, Deserialize, PartialEq, Eq, Clone)]
#[serde(deny_unknown_fields)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct GraphComparison {
    pub base: String,
    pub diff: crate::GraphDiff,
    pub verifier_or_signature_drift: usize,
    pub pin_changes: usize,
    pub gap_changes: usize,
}

/// Revision-aware comparison. It never grants approval to an execution.
#[derive(Debug, Serialize, Deserialize, PartialEq, Eq, Clone)]
#[serde(deny_unknown_fields)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct EvidenceDiff {
    #[cfg_attr(feature = "schema", schemars(range(min = 1, max = 1)))]
    pub version: u32,
    pub mode: ComparisonMode,
    pub from: EvidencePoint,
    pub to: EvidencePoint,
    pub totals: EvidenceTotals,
    pub changes: Vec<CommitmentDelta>,
    pub checks: Vec<EvidenceCheckDelta>,
    pub audit_passed: Option<bool>,
    pub intent_passed: Option<bool>,
    pub graph: Option<GraphComparison>,
}

struct Declarations<'a> {
    obligations: BTreeMap<(&'a str, &'a str), &'a ObligationAssessment>,
    scopes: BTreeSet<(&'a str, &'a str, &'a str)>,
    checks: BTreeMap<CheckIdentity, &'a VerificationAssessment>,
}

impl<'a> From<&'a AssuranceReport> for Declarations<'a> {
    fn from(report: &'a AssuranceReport) -> Self {
        let mut index = Self {
            obligations: BTreeMap::new(),
            scopes: BTreeSet::new(),
            checks: BTreeMap::new(),
        };
        for claim in &report.claims {
            for obligation in &claim.obligations {
                index
                    .obligations
                    .insert((&claim.claim, &obligation.id), obligation);
                for scope in &obligation.scopes {
                    index
                        .scopes
                        .insert((&claim.claim, &obligation.id, &scope.scope));
                    for check in &scope.checks {
                        index.checks.insert(
                            CheckIdentity {
                                claim: claim.claim.clone(),
                                obligation: obligation.id.clone(),
                                scope: scope.scope.clone(),
                                verifier: check.verifier.clone(),
                                method: check.method.clone(),
                            },
                            check,
                        );
                    }
                }
            }
        }
        index
    }
}

// Compare effective requirements, not the derived verdict or execution order.
// Retention is directional, just like Obligation::retains in the graph diff.
fn retains(next: &ObligationAssessment, old: &ObligationAssessment) -> bool {
    next.property == old.property
        && (next.critical || !old.critical)
        && old.scopes.iter().all(|prior| {
            next.scopes.iter().any(|scope| {
                scope.scope == prior.scope
                    && prior.checks.iter().all(|before| {
                        scope.checks.iter().any(|after| {
                            after.verifier == before.verifier
                                && after.method == before.method
                                && (after.independent_review || !before.independent_review)
                                && before.mutations.iter().all(|m| after.mutations.contains(m))
                        })
                    })
            })
        })
}

fn describe(o: &ObligationAssessment) -> Vec<String> {
    let mut values = vec![o.property.clone(), format!("critical={}", o.critical)];
    for scope in &o.scopes {
        values.push(scope.scope.clone());
        for check in &scope.checks {
            values.push(format!(
                "{} {} review={} mutations={:?}",
                check.method, check.verifier, check.independent_review, check.mutations
            ));
        }
    }
    values
}

fn arguments(o: &ObligationAssessment) -> Vec<String> {
    let mut items: Vec<_> = o
        .scopes
        .iter()
        .flat_map(|s| {
            s.checks.iter().map(|c| {
                format!(
                    "{} / {} / {} · {}",
                    s.scope, c.method, c.verifier, c.argument
                )
            })
        })
        .collect();
    items.sort();
    items
}

impl From<&AssuranceReport> for EvidencePoint {
    fn from(report: &AssuranceReport) -> Self {
        Self {
            revision: report.revision.clone(),
            workspace: String::new(),
            platform: String::new(),
            plan: String::new(),
            commit: None,
            dirty: None,
            collected_at: None,
            toolchain: String::new(),
            coverage: report.coverage.clone(),
            declared_gaps: report.claims.iter().map(|c| c.declared_gaps.len()).sum(),
            require_complete: report.require_complete,
            passed: report.passed,
            independent_approval: None,
        }
    }
}

fn commitments(
    left: &AssuranceReport,
    right: &AssuranceReport,
    prior: &Declarations<'_>,
    next: &Declarations<'_>,
    totals: &mut EvidenceTotals,
) -> Vec<CommitmentDelta> {
    use CommitmentChange::*;
    let mut changes = Vec::new();
    let old: BTreeMap<_, _> = left.claims.iter().map(|c| (&c.claim, c)).collect();
    let new: BTreeMap<_, _> = right.claims.iter().map(|c| (&c.claim, c)).collect();
    for key in old
        .keys()
        .chain(new.keys())
        .copied()
        .collect::<BTreeSet<_>>()
    {
        let mut add = |change, before, after| {
            changes.push(CommitmentDelta {
                claim: key.clone(),
                obligation: None,
                change,
                before,
                after,
            })
        };
        match (old.get(key), new.get(key)) {
            (None, Some(b)) => {
                totals.added_claims += 1;
                add(Added, vec![], vec![b.statement.clone()]);
            }
            (Some(a), None) => {
                totals.removed_claims += 1;
                add(Removed, vec![a.statement.clone()], vec![]);
            }
            (Some(a), Some(b)) => {
                if a.statement != b.statement {
                    add(
                        Changed,
                        vec![a.statement.clone()],
                        vec![b.statement.clone()],
                    );
                }
                if a.critical != b.critical {
                    add(
                        if a.critical { Weakened } else { Strengthened },
                        vec![format!("critical={}", a.critical)],
                        vec![format!("critical={}", b.critical)],
                    );
                }
                for (kind, before, after) in [
                    (AssumptionsChanged, &a.assumptions, &b.assumptions),
                    (
                        ChallengeChanged,
                        &a.challenged_assumptions,
                        &b.challenged_assumptions,
                    ),
                    (LimitsChanged, &a.declared_gaps, &b.declared_gaps),
                ] {
                    if before != after {
                        add(kind, before.clone(), after.clone());
                    }
                }
            }
            (None, None) => unreachable!(),
        }
    }
    for &key in prior
        .obligations
        .keys()
        .chain(next.obligations.keys())
        .collect::<BTreeSet<_>>()
    {
        let (change, before, after) =
            match (prior.obligations.get(&key), next.obligations.get(&key)) {
                (None, Some(b)) => (Added, vec![], describe(b)),
                (Some(a), None) => (Removed, describe(a), vec![]),
                (Some(a), Some(b)) => match (retains(b, a), retains(a, b)) {
                    (true, true) if arguments(a) == arguments(b) => continue,
                    (true, true) => (ArgumentChanged, arguments(a), arguments(b)),
                    (true, false) => (Strengthened, describe(a), describe(b)),
                    (false, true) => (Weakened, describe(a), describe(b)),
                    (false, false) => (Changed, describe(a), describe(b)),
                },
                (None, None) => unreachable!(),
            };
        changes.push(CommitmentDelta {
            claim: key.0.to_owned(),
            obligation: Some(key.1.to_owned()),
            change,
            before,
            after,
        });
    }
    changes
}

fn classify(
    mode: ComparisonMode,
    current: Option<&VerificationAssessment>,
    execution: Option<&ExecutionDetail>,
    changed: bool,
) -> CheckDisposition {
    use CheckDisposition as D;
    let Some(check) = current else {
        return if execution.is_some() {
            D::UndeclaredSelection
        } else {
            D::Removed
        };
    };
    let Some(action) = execution else {
        return D::MissingSelection;
    };
    match check.status {
        AssuranceStatus::ConflictingEvidence => D::ConflictingEvidence,
        AssuranceStatus::Refuted => D::Refuted,
        AssuranceStatus::VerifiedWithinScope => D::VerifiedWithinScope,
        _ if mode == ComparisonMode::Runs => D::Inconclusive,
        _ if changed
            || check
                .gaps
                .contains(&super::EvidenceGap::ChallengedAssumption) =>
        {
            D::NeedsReverification
        }
        AssuranceStatus::Inconclusive => D::Inconclusive,
        _ => match action.reason {
            ReuseReason::Reusable => D::Reusable,
            ReuseReason::InputsChanged | ReuseReason::DependencyChanged => D::Stale,
            _ => D::NeedsReverification,
        },
    }
}

impl EvidenceDiff {
    /// Compare the union of both declarations and selections. A dropped selector
    /// must remain observable even when every remaining check can be reused.
    #[must_use]
    pub fn between(
        from: &AssuranceReport,
        to: &AssuranceReport,
        mode: ComparisonMode,
        selected: &BTreeSet<CheckIdentity>,
        mut executions: BTreeMap<CheckIdentity, ExecutionDetail>,
    ) -> Self {
        let prior = Declarations::from(from);
        let next = Declarations::from(to);
        let mut totals = EvidenceTotals {
            added_scopes: next.scopes.difference(&prior.scopes).count(),
            removed_scopes: prior.scopes.difference(&next.scopes).count(),
            ..EvidenceTotals::default()
        };
        let changes = commitments(from, to, &prior, &next, &mut totals);
        let keys: BTreeSet<_> = prior
            .checks
            .keys()
            .chain(next.checks.keys())
            .chain(selected)
            .chain(executions.keys())
            .cloned()
            .collect();
        let mut checks = Vec::with_capacity(keys.len());
        for key in keys {
            let current = next.checks.get(&key).copied();
            let execution = executions.remove(&key);
            let previously_selected = selected.contains(&key);
            if let Some(action) = &execution {
                totals.undeclared_selections += usize::from(current.is_none());
                if action.reason == ReuseReason::Reusable {
                    totals.reused += 1;
                } else if action.shared_with.is_some() {
                    totals.shared += 1;
                } else {
                    totals.executions += 1;
                }
            } else {
                totals.missing_selections += usize::from(current.is_some());
                totals.removed_selections += usize::from(previously_selected);
            }
            let changed = changes.iter().any(|c| {
                c.claim == key.claim
                    && c.obligation.as_ref().is_none_or(|o| o == &key.obligation)
                    && c.change != CommitmentChange::LimitsChanged
            });
            let disposition = classify(mode, current, execution.as_ref(), changed);
            checks.push(EvidenceCheckDelta {
                before: prior.checks.get(&key).map(|c| c.status),
                after: current.map(|c| c.status),
                check: key,
                previously_selected,
                execution,
                disposition,
            });
        }
        Self {
            version: 1,
            mode,
            from: from.into(),
            to: to.into(),
            totals,
            changes,
            checks,
            audit_passed: None,
            intent_passed: None,
            graph: None,
        }
    }
}
