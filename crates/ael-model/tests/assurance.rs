//! Public-API cases for reviewed coverage plans and external evidence.
use std::collections::BTreeSet;

use ael_model::assurance::{
    AssuranceReport, AssuranceStatus as Status, EvidenceBundle, EvidenceGap, EvidenceValidity,
};
use ael_model::{Entity, Graph, ImplBinding, Rule};
use serde_json::{Value, json};

fn entity(value: Value) -> Entity {
    Entity::from_raw_map(value.as_object().unwrap().clone()).unwrap()
}

fn check() -> Value {
    json!({
        "verifier":{"kind":"symbol","name":"saturation","file":"tests/cap.rs"},
        "method":"test",
        "argument":"Eight workers are blocked while a ninth tries to enter."
    })
}

fn obligation() -> Value {
    json!({
        "id":"cap", "property":"At most eight workers run.",
        "scopes":["native"], "critical":true, "requires":[check()]
    })
}

fn graph(obligations: Value) -> Graph {
    let requirement = entity(json!({
        "kind":"requirement", "id":"bounded", "title":"Workers",
        "statement":"Bound evaluation and fail on timeout."
    }));
    let binding: ImplBinding = serde_json::from_value(json!({
        "target":requirement.key, "obligations":obligations,
        "verified_by":[{"kind":"symbol","name":"timeout"}]
    }))
    .unwrap();
    Graph::build_with_overlays(
        vec![requirement],
        vec![binding],
        vec![],
        BTreeSet::new(),
        vec![],
    )
}

fn record() -> Value {
    json!({
        "claim":"requirement.bounded", "obligation":"cap", "scope":"native",
        "method":"test", "verifier":"symbol:tests/cap.rs#saturation", "result":"supports",
        "artifact":"ci/run-41/saturation", "producer":"ci"
    })
}

fn bundle(revision: &str, records: Vec<Value>) -> EvidenceBundle {
    serde_json::from_value(json!({"version":1,"revision":revision,"records":records})).unwrap()
}

fn assess(graph: &Graph, records: Vec<Value>) -> AssuranceReport {
    graph
        .assess("current", "", vec![bundle("current", records)], false)
        .unwrap()
}

#[test]
fn resolving_an_anchor_does_not_cover_a_claim_or_expand_the_plan() {
    let legacy = graph(json!([]));
    let report = assess(&legacy, vec![]);
    assert_eq!(report.coverage.undeclared_claims, 1);
    assert_eq!(report.coverage.scopes, 0);
    assert_eq!(report.claims[0].status, Status::Unverified);
    assert!(!report.passed);

    let planned = graph(json!([obligation()]));
    let key = "requirement.bounded".parse().unwrap();
    assert_eq!(planned.verifier_refs(&key).len(), 2);
    assert_eq!(assess(&planned, vec![]).coverage.critical_gaps, 1);
    for (field, wrong) in [
        ("claim", "invariant.bounded"),
        ("scope", "wasm"),
        ("obligation", "deadline"),
        ("method", "review"),
        ("verifier", "symbol:timeout"),
        ("producer", " "),
        ("artifact", ""),
    ] {
        let mut evidence = record();
        evidence[field] = json!(wrong);
        assert!(
            planned
                .assess(
                    "current",
                    "",
                    vec![bundle("current", vec![evidence])],
                    false
                )
                .is_err(),
            "{field}"
        );
    }
}

#[test]
fn shared_verifiers_resolve_once_but_support_each_property_separately() {
    let mut first = obligation();
    first["requires"][0]["verifier"] = json!({
        "kind":"symbol", "name":"timeout", "purpose":"Observe admission"
    });
    let mut second = first.clone();
    second["id"] = json!("deadline");
    second["property"] = json!("Admission respects the deadline.");
    second["requires"][0]["verifier"]["purpose"] = json!("Observe elapsed time");
    let planned = graph(json!([first, second]));
    assert_eq!(
        planned
            .verifier_refs(&"requirement.bounded".parse().unwrap())
            .len(),
        1
    );
    let mut evidence = record();
    evidence["verifier"] = json!("symbol:timeout");
    let report = assess(&planned, vec![evidence]);
    assert_eq!(report.coverage.scopes, 2);
    assert_eq!(report.coverage.supported_scopes, 1);
    assert_eq!(report.coverage.critical_gaps, 1);
    assert!(!report.passed);
}

#[test]
fn distinct_scopes_and_required_methods_are_conjunctive_and_order_independent() {
    let mut plan = obligation();
    plan["scopes"] = json!(["native", "linux"]);
    let mut other = check();
    other["method"] = json!("loom");
    plan["requires"] = json!([check(), other]);
    let graph = graph(json!([plan]));
    let mut model = record();
    model["method"] = json!("loom");
    let mut linux = record();
    linux["scope"] = json!("linux");
    let mut linux_model = linux.clone();
    linux_model["method"] = json!("loom");
    let partial = assess(
        &graph,
        vec![record(), record(), model.clone(), linux.clone()],
    );
    assert_eq!(partial.claims[0].status, Status::PartiallyVerified);
    assert_eq!(partial.coverage.scopes, 2);
    assert_eq!(partial.coverage.supported_scopes, 1);
    assert_eq!(partial.observations.len(), 3);
    assert!(!partial.passed);
    let complete = assess(
        &graph,
        vec![linux_model.clone(), record(), linux.clone(), model.clone()],
    );
    let split = graph
        .assess(
            "current",
            "",
            vec![
                bundle("current", vec![model, linux]),
                bundle("current", vec![record(), linux_model]),
            ],
            false,
        )
        .unwrap();
    assert_eq!(complete, split);
    assert!(complete.passed);
    assert_eq!(complete.claims[0].status, Status::VerifiedWithinScope);
    let round_trip: AssuranceReport =
        serde_json::from_value(serde_json::to_value(&complete).unwrap()).unwrap();
    assert_eq!(complete, round_trip);
}

#[test]
fn distinct_artifacts_for_one_scope_never_cover_the_rest() {
    let mut plan = obligation();
    plan["scopes"] = json!(["native", "wasm"]);
    let graph = graph(json!([plan]));
    let first = assess(&graph, vec![record()]);
    let mut runs: Vec<_> = (0..100)
        .map(|i| {
            let mut run = record();
            run["artifact"] = json!(format!("ci/{i}/saturation"));
            run
        })
        .collect();
    let repeated = assess(&graph, runs.clone());
    assert_eq!(repeated.observations.len(), 100);
    assert_eq!(repeated.coverage, first.coverage);
    assert_eq!(repeated.coverage.supported_scopes, 1);
    assert_eq!(repeated.claims[0].status, Status::PartiallyVerified);
    assert!(!repeated.passed);

    let mut missing = record();
    missing["scope"] = json!("wasm");
    missing["artifact"] = json!("ci/101/wasm");
    runs.push(missing);
    let complete = assess(&graph, runs);
    assert_eq!(complete.coverage.supported_scopes, 2);
    assert!(complete.passed);
}

#[test]
fn refutation_conflict_and_freshness_are_separate() {
    let mut plan = obligation();
    plan["critical"] = json!(false);
    let graph = graph(json!([plan]));
    let mut failed = record();
    failed["result"] = json!("refutes");
    let negative = assess(&graph, vec![failed.clone()]);
    assert_eq!(negative.coverage.refuted_scopes, 1);
    assert_eq!(negative.coverage.evaluated_scopes, 1);
    assert_eq!(negative.coverage.supported_scopes, 0);
    assert!(!negative.passed);
    let conflict = assess(&graph, vec![failed.clone(), record()]);
    assert_eq!(conflict.claims[0].status, Status::ConflictingEvidence);
    assert!(!conflict.passed);
    let old = bundle("before", vec![failed]);
    let stale = graph
        .assess("current", "", vec![old.clone()], true)
        .unwrap();
    assert_eq!(stale.coverage.stale_records, 1);
    assert_eq!(stale.observations[0].validity, EvidenceValidity::Stale);
    assert_eq!(stale.claims[0].status, Status::Unverified);
    assert!(!stale.passed);
    let repaired = graph
        .assess(
            "current",
            "",
            vec![old, bundle("current", vec![record()])],
            true,
        )
        .unwrap();
    assert!(repaired.passed);
    assert_eq!(repaired.observations.len(), 2);
    let mut uncertain = record();
    uncertain["result"] = json!("inconclusive");
    assert_eq!(
        assess(&graph, vec![uncertain]).claims[0].status,
        Status::Inconclusive
    );
}

#[test]
fn a_surviving_mutant_or_self_review_cannot_establish_support() {
    let mut plan = obligation();
    plan["requires"][0]["independent_review"] = json!(true);
    plan["requires"][0]["mutations"] = json!(["cap_to_nine"]);
    let graph = graph(json!([plan]));
    let mut same = record();
    same["reviewer"] = json!("ci");
    same["mutations"] = json!({"cap_to_nine":"killed"});
    let report = assess(&graph, vec![same.clone()]);
    let check = &report.claims[0].obligations[0].scopes[0].checks[0];
    assert_eq!(check.gaps, [EvidenceGap::IndependentReviewRequired]);
    let mut other = record();
    other["reviewer"] = json!("reviewer");
    assert!(!assess(&graph, vec![same.clone(), other.clone()]).passed);
    other["mutations"] = json!({"cap_to_nine":"survived"});
    let report = assess(&graph, vec![other.clone()]);
    assert_eq!(report.claims[0].status, Status::Inconclusive);
    assert_eq!(report.coverage.refuted_scopes, 0);
    assert!(!report.passed);
    same["reviewer"] = json!("independent");
    assert!(assess(&graph, vec![same.clone()]).passed);
    assert!(!assess(&graph, vec![same, other]).passed);
}

#[test]
fn duplicate_obligations_scopes_and_checks_are_invalid_bindings() {
    let mut scopes = obligation();
    scopes["scopes"] = json!(["native", "native"]);
    let mut checks = obligation();
    checks["requires"] = json!([check(), check()]);
    for plan in [
        json!([obligation(), obligation()]),
        json!([scopes]),
        json!([checks]),
    ] {
        let graph = graph(plan);
        assert!(
            graph
                .diagnostics
                .iter()
                .any(|d| d.rule == Rule::ModelInvalidBind)
        );
        assert!(graph.assess("current", "", vec![], false).is_err());
    }
}

#[test]
fn import_rejects_ambiguous_mutations_and_cannot_override_the_plan() {
    let mut evidence = record();
    evidence["mutations"] = json!({"cap_to_nine":"survived"});
    let source = serde_json::to_string(&bundle("current", vec![evidence])).unwrap();
    let ambiguous = source.replace(
        r#""cap_to_nine":"survived""#,
        r#""cap_to_nine":"survived","cap_to_nine":"killed""#,
    );
    assert!(serde_json::from_str::<EvidenceBundle>(&ambiguous).is_err());
    let plan = graph(json!([obligation()]));
    let extra = serde_json::from_str(&source).unwrap();
    assert!(plan.assess("current", "", vec![extra], false).is_err());
    let mut forged = serde_json::to_value(bundle("current", vec![record()])).unwrap();
    forged["records"][0]["critical"] = json!(false);
    assert!(serde_json::from_value::<EvidenceBundle>(forged).is_err());
}

#[test]
fn a_single_critical_gap_blocks_delivery_despite_many_supported_cases() {
    let mut routine = obligation();
    routine["id"] = json!("deadline");
    routine["critical"] = json!(false);
    routine["scopes"] = json!((0..100).map(|i| i.to_string()).collect::<Vec<_>>());
    let graph = graph(json!([routine, obligation()]));
    let records = (0..100)
        .map(|i| {
            let mut evidence = record();
            evidence["obligation"] = json!("deadline");
            evidence["scope"] = json!(i.to_string());
            evidence
        })
        .collect();
    let report = assess(&graph, records);
    assert_eq!(report.coverage.scopes, 101);
    assert_eq!(report.coverage.supported_scopes, 100);
    assert_eq!(report.coverage.critical_gaps, 1);
    assert!(!report.passed);
}

#[test]
fn an_unassigned_obligation_cannot_disappear_from_coverage() {
    let mut gap = obligation();
    gap["id"] = json!("deadline");
    gap["requires"] = json!([]);
    gap["critical"] = json!(false);
    let graph = graph(json!([obligation(), gap]));
    let report = assess(&graph, vec![record()]);
    assert!(report.passed);
    // The summary flags the claim, but a critical obligation does not promote its siblings.
    assert!(report.claims[0].critical);
    assert!(!report.claims[0].obligations[1].critical);
    assert_eq!(report.coverage.critical_gaps, 0);
    assert_eq!(report.coverage.obligations, 2);
    assert_eq!(report.coverage.supported_scopes, 1);
    assert_eq!(report.claims[0].status, Status::PartiallyVerified);
    assert!(
        !graph
            .assess("current", "", vec![bundle("current", vec![record()])], true)
            .unwrap()
            .passed
    );
}

#[test]
fn a_missing_plan_is_counted_separately_and_safety_always_blocks() {
    let requirement = entity(json!({
        "kind":"requirement", "id":"bounded", "title":"Workers", "statement":"Bound evaluation."
    }));
    for (category, expected_pass) in [("consistency", true), ("safety", false)] {
        let inv = entity(json!({
            "kind":"invariant","id":"recovery","title":"Recovery","category":category,
            "scope":[{"kind":"component","id":"pool"}],"statement":"Release slots on exit."
        }));
        let pool = entity(json!({
            "kind":"component","id":"pool","title":"Pool","statement":"Admit workers.",
            "preserves":[inv.key],"satisfies":[requirement.key]
        }));
        let binding = serde_json::from_value(json!({
            "target":requirement.key, "obligations":[obligation()]
        }))
        .unwrap();
        let graph = Graph::build_with_overlays(
            vec![requirement.clone(), pool, inv],
            vec![binding],
            vec![],
            BTreeSet::new(),
            vec![],
        );
        let report = assess(&graph, vec![record()]);
        assert_eq!(report.coverage.claims, 2);
        assert_eq!(report.coverage.undeclared_claims, 1);
        assert_eq!(report.coverage.supported_scopes, 1);
        assert_eq!(report.coverage.critical_gaps, usize::from(!expected_pass));
        assert_eq!(report.passed, expected_pass);
        let strict = graph
            .assess("current", "", vec![bundle("current", vec![record()])], true)
            .unwrap();
        assert!(!strict.passed);
    }
}

#[test]
fn current_evidence_for_a_removed_check_is_rejected_but_old_history_remains_auditable() {
    let planned = graph(json!([obligation()]));
    let mut removed = record();
    removed["verifier"] = json!("symbol:old_timeout");
    removed["result"] = json!("refutes");
    let history = planned
        .assess(
            "current",
            "",
            vec![
                bundle("old", vec![removed.clone()]),
                bundle("current", vec![record()]),
            ],
            true,
        )
        .unwrap();
    assert!(history.passed);
    assert_eq!(history.observations.len(), 2);
    assert_eq!(history.coverage.stale_records, 1);
    assert_eq!(history.coverage.refuted_scopes, 0);
    assert!(
        planned
            .assess("current", "", vec![bundle("current", vec![removed])], false)
            .is_err()
    );
}

#[test]
fn withdrawal_of_an_acceptance_condition_is_breaking_but_extra_coverage_is_not() {
    let mut plan = obligation();
    plan["requires"][0]["independent_review"] = json!(true);
    plan["requires"][0]["mutations"] = json!(["cap_to_nine"]);
    plan["scopes"] = json!(["native", "wasm"]);
    let before = graph(json!([plan]));
    let mut changes = Vec::new();
    for (pointer, value) in [
        ("/scopes", json!(["native"])),
        ("/requires/0/independent_review", json!(false)),
        ("/requires/0/mutations", json!([])),
        ("/requires/0/method", json!("review")),
        ("/requires", json!([])),
        ("/critical", json!(false)),
    ] {
        let mut weaker = plan.clone();
        *weaker.pointer_mut(pointer).unwrap() = value;
        changes.push(graph(json!([weaker])));
    }
    changes.push(graph(json!([])));
    for after in changes {
        let diff = before.diff(&after, &[]);
        assert!(matches!(diff.breaking_changes.as_slice(),
            [ael_model::BreakingChange::FieldChanged { field, .. }] if field == "impl.obligations"));
    }
    let mut stronger = plan.clone();
    stronger["scopes"] = json!(["wasm", "native", "other"]);
    stronger["requires"][0]["mutations"] = json!(["cap_to_nine", "early_release"]);
    let added = before.diff(&graph(json!([stronger])), &[]);
    assert!(added.breaking_changes.is_empty());
    assert_eq!(added.changes.len(), 1);
    plan["scopes"] = json!(["wasm", "native"]);
    assert!(before.diff(&graph(json!([plan])), &[]).changes.is_empty());
}

#[test]
fn safety_and_security_have_mandatory_gates_even_without_an_explicit_critical_flag() {
    for category in ["security", "safety"] {
        let inv = entity(json!({
            "kind":"invariant", "id":"slots","category":category, "title":"Slots",
            "statement":"Workers acquire a slot.", "scope":[{"kind":"component","id":"pool"}]
        }));
        let pool = entity(json!({
            "kind":"component","id":"pool","title":"Pool","statement":"Admit workers.",
            "preserves":[inv.key]
        }));
        let mut plan = obligation();
        plan["critical"] = json!(false);
        let binding: ImplBinding =
            serde_json::from_value(json!({"target":inv.key,"obligations":[plan]})).unwrap();
        let graph = Graph::build_with_overlays(
            vec![inv, pool],
            vec![binding],
            vec![],
            BTreeSet::new(),
            vec![],
        );
        let report = assess(&graph, vec![]);
        assert_eq!(report.coverage.critical_gaps, 1);
        assert!(report.claims[0].critical);
        assert!(!report.passed);
    }
}

#[test]
fn challenged_assumptions_prevent_support_without_erasing_counterevidence() {
    let assumption = entity(json!({
        "kind":"assumption","id":"native","title":"Native runtime","statement":"Native threads are available.",
        "if_broken":"No compiler can run.","status":"challenged"
    }));
    let inv = entity(json!({
        "kind":"invariant", "id":"slots", "title":"Slots","category":"safety",
        "statement":"Workers acquire a slot.", "scope":[{"kind":"component","id":"pool"}],
        "assumes":[assumption.key]
    }));
    let pool = entity(json!({
        "kind":"component","id":"pool","title":"Pool","statement":"Admit workers.",
        "preserves":[inv.key]
    }));
    let binding: ImplBinding =
        serde_json::from_value(json!({"target":inv.key,"obligations":[obligation()]})).unwrap();
    let graph = Graph::build_with_overlays(
        vec![inv, pool, assumption],
        vec![binding],
        vec![],
        BTreeSet::new(),
        vec![],
    );
    let mut evidence = record();
    evidence["claim"] = json!("invariant.slots");
    let report = assess(&graph, vec![evidence.clone()]);
    assert_eq!(
        report.claims[0].challenged_assumptions,
        ["assumption.native"]
    );
    assert_eq!(report.claims[0].status, Status::Inconclusive);
    assert!(!report.passed);
    evidence["result"] = json!("refutes");
    assert_eq!(
        assess(&graph, vec![evidence]).claims[0].status,
        Status::Refuted
    );
}
