//! The comparison is a public, deterministic projection of two assessments.
use std::collections::{BTreeMap, BTreeSet};

use ael_model::assurance::diff::{
    CheckDisposition as State, CheckIdentity, CommitmentChange as Change, ComparisonMode,
    EvidenceDiff, ExecutionDetail, ReuseReason,
};
use ael_model::assurance::{
    AssuranceReport, AssuranceStatus as Status, EvidenceBundle, EvidenceGap,
};
use ael_model::{Entity, Graph, ImplBinding};
use serde_json::json;

fn inventory() -> AssuranceReport {
    let requirement = Entity::from_raw_map(
        json!({
            "kind":"requirement","id":"queue","title":"Queue",
            "statement":"The queue is bounded."
        })
        .as_object()
        .unwrap()
        .clone(),
    )
    .unwrap();
    let binding: ImplBinding = serde_json::from_value(json!({
        "target":requirement.key, "obligations":[{
            "id":"limit","property":"Bound every worker.","critical":true,
            "scopes":["local"],"requires":[{
                "verifier":{"kind":"file","path":"limit.mjs"},
                "method":"node_test","argument":"Overflow is rejected."
            }]
        }]
    }))
    .unwrap();
    Graph::build_with_overlays(
        vec![requirement],
        vec![binding],
        vec![],
        BTreeSet::new(),
        vec![],
    )
    .assess("rev", "", vec![], true)
    .unwrap()
}

fn identity() -> CheckIdentity {
    CheckIdentity {
        claim: "requirement.queue".into(),
        obligation: "limit".into(),
        scope: "local".into(),
        method: "node_test".into(),
        verifier: "file:limit.mjs".into(),
    }
}

fn compare(old: &AssuranceReport, new: &AssuranceReport, reason: ReuseReason) -> EvidenceDiff {
    let execution = ExecutionDetail {
        reason,
        shared_with: None,
        executed_at_revision: None,
        changed_packages: vec![],
    };
    EvidenceDiff::between(
        old,
        new,
        ComparisonMode::Workspace,
        &BTreeSet::from([identity()]),
        BTreeMap::from([(identity(), execution)]),
    )
}

#[test]
fn retention_tracks_policy_scope_and_argument_independently_of_totals() {
    let old = inventory();
    let mut new = old.clone();
    let obligation = &mut new.claims[0].obligations[0];
    obligation.scopes[0].checks[0].independent_review = true;
    let stronger = compare(&old, &new, ReuseReason::Reusable);
    assert_eq!(stronger.changes[0].change, Change::Strengthened);
    assert_eq!(stronger.checks[0].disposition, State::NeedsReverification);
    assert_eq!(
        compare(&new, &old, ReuseReason::Reusable).changes[0].change,
        Change::Weakened
    );
    let mut next = new.clone();
    next.claims[0].obligations[0].scopes[0].checks[0].argument = "Bound both sides.".into();
    assert_eq!(
        compare(&new, &next, ReuseReason::Reusable).changes[0].change,
        Change::ArgumentChanged
    );
    next.claims[0].obligations[0].scopes[0].scope = "remote".into();
    let moved = compare(&new, &next, ReuseReason::Reusable);
    assert_eq!(
        (moved.totals.added_scopes, moved.totals.removed_scopes),
        (1, 1)
    );
    assert_eq!(
        (
            moved.totals.missing_selections,
            moved.totals.undeclared_selections
        ),
        (1, 1)
    );
    assert_eq!(moved.checks[0].disposition, State::UndeclaredSelection);
    assert_eq!(moved.checks[1].disposition, State::MissingSelection);

    next.claims[0].claim = "requirement.other".into();
    let dropped = EvidenceDiff::between(
        &new,
        &next,
        ComparisonMode::Runs,
        &BTreeSet::from([identity()]),
        BTreeMap::new(),
    );
    assert_eq!(
        (dropped.totals.added_claims, dropped.totals.removed_claims),
        (1, 1)
    );
    assert_eq!(dropped.totals.removed_selections, 1);
    assert!(
        dropped
            .checks
            .iter()
            .any(|c| c.disposition == State::Removed)
    );
}

#[test]
fn stale_reusable_and_challenged_observations_do_not_grant_support() {
    let old = inventory();
    for (reason, expected) in [
        (ReuseReason::DependencyChanged, State::Stale),
        (ReuseReason::InputsChanged, State::Stale),
        (ReuseReason::Reusable, State::Reusable),
        (ReuseReason::RunnerChanged, State::NeedsReverification),
        (ReuseReason::Retry, State::NeedsReverification),
        (ReuseReason::WorkspaceChanged, State::NeedsReverification),
        (ReuseReason::New, State::NeedsReverification),
    ] {
        let diff = compare(&old, &old, reason);
        assert_eq!(diff.checks[0].disposition, expected);
        assert!(!diff.to.passed);
    }
    let mut changed = old.clone();
    changed.claims[0]
        .declared_gaps
        .push("another platform".into());
    let limits = compare(&old, &changed, ReuseReason::Reusable);
    assert_eq!(limits.changes[0].change, Change::LimitsChanged);
    assert_eq!(limits.checks[0].disposition, State::Reusable);
    changed.claims[0].assumptions.push("bounded".into());
    changed.claims[0]
        .challenged_assumptions
        .push("bounded".into());
    let observation = |result: &str| -> EvidenceBundle {
        serde_json::from_value(json!({"version":1,"revision":"rev","records":[{
            "claim":"requirement.queue","obligation":"limit","scope":"local",
            "method":"node_test","verifier":"file:limit.mjs","producer":"ci",
            "artifact":result,"result":result
        }]}))
        .unwrap()
    };
    let challenged = changed.replay(vec![observation("supports")]).unwrap();
    let check = &challenged.claims[0].obligations[0].scopes[0].checks[0];
    assert_eq!(check.gaps, [EvidenceGap::ChallengedAssumption]);
    assert_eq!(check.status, Status::Inconclusive);
    let diff = compare(&old, &challenged, ReuseReason::Reusable);
    assert_eq!(diff.checks[0].disposition, State::NeedsReverification);
    assert!(
        diff.changes
            .iter()
            .any(|c| c.change == Change::ChallengeChanged)
    );
    assert!(
        diff.changes
            .iter()
            .any(|c| c.change == Change::AssumptionsChanged)
    );
    let conflict = old
        .replay(vec![observation("supports"), observation("refutes")])
        .unwrap();
    assert_eq!(
        compare(&old, &conflict, ReuseReason::Retry).checks[0].disposition,
        State::ConflictingEvidence
    );
    let refuted = old.replay(vec![observation("refutes")]).unwrap();
    assert_eq!(
        compare(&old, &refuted, ReuseReason::Retry).checks[0].disposition,
        State::Refuted
    );
    let supported = old.replay(vec![observation("supports")]).unwrap();
    assert!(supported.passed);
    assert_eq!(
        compare(&old, &supported, ReuseReason::Reusable).checks[0].disposition,
        State::VerifiedWithinScope
    );
}
