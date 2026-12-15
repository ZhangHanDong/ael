import ael
import ael.impl
import ael.ref
import ext

ael.Invariant("scoped_evidence_gate") {
    title = "Evidence stays within its reviewed scope"
    statement = "Only matching current observations can support a declared check. Missing critical support, counterexamples and conflicts block delivery."
    rationale = "A valid anchor or a large number of passing checks elsewhere cannot discharge a missing verification obligation."
    category = "safety"
    scope = [
        ref.component("ael_model")
        ref.component("ael_engine")
        ref.component("ael_cli")
        ref.component("workbench_ui")
    ]
}

ext.AelOp(ref.component("ael_model"), "assess_claims") {
    title = "Assess declared claims"
    statement = "Match observations by claim, obligation, scope, verifier and method. Combine required checks, retain counterevidence, and compute the gate from declared obligations."
    interface = ref.interface("domain_model_ir")
    runtime_context = "pure_sync"
    determinism = "deterministic"
    wasi_compatible = True
    reads = [ref.component("ael_model").state("semantic_graph")]
    effects = { forbids = ["io", "blocking", "unsafe"] }
    preserves = [ref.invariant("scoped_evidence_gate")]
}

ext.AelOp(ref.component("ael_engine"), "assess_workspace") {
    title = "Assess evidence against the checked workspace"
    statement = "Check the repository first, derive the revision from workspace and execution inputs, then evaluate imported observations against that revision."
    interface = ref.interface("engine_session_api")
    runtime_context = "git_io"
    determinism = "io_bounded"
    trust_boundary = "spec_readonly"
    fail_closed_behavior = "A protected edit or invalid binding stops the assessment before any evidence can grant support."
    reads = [ref.component("ael_engine").state("engine_session")]
    effects = { has = ["io"] }
    preserves = [ref.invariant("scoped_evidence_gate"), ref.invariant("readonly_spec_fail_closed")]
}

ext.AelOp(ref.component("ael_cli"), "collect_and_replay_evidence") {
    title = "Collect and replay verification results"
    statement = "Execute a reviewed plan explicitly, persist logs and per-check receipts, then replay against current inputs with optional signature checks."
    interface = ref.interface("cli_exit_code_contract")
    runtime_context = "cli_wrapper"
    determinism = "external_state"
    trust_boundary = "spec_readonly"
    fail_closed_behavior = "Invalid bindings block execution. Stale results, damaged artifacts and unsupported selected checks cannot pass replay."
    exit_codes = [0, 1, 2, 3, 70]
    effects = { has = ["io"] }
    preserves = [ref.invariant("scoped_evidence_gate"), ref.invariant("readonly_spec_fail_closed")]
}

ext.AelOp(ref.component("workbench_ui"), "inspect_assurance_snapshot") {
    title = "Inspect a local evidence snapshot"
    statement = "Compare imported declarations with the live plan and validate links, verdicts and counts before displaying the snapshot separately from live results."
    runtime_context = "wasi_browser"
    determinism = "deterministic"
    post = ["A local report cannot change the live gate or establish a signer identity."]
    preserves = [ref.invariant("scoped_evidence_gate"), ref.invariant("strict_zod_schema_parity")]
}

impl.Bind(ref.invariant("scoped_evidence_gate")) {
    obligations = [
        impl.Obligation("admission") {
            property = "A missing critical case blocks delivery even when other cases pass. A complete gate also requires a plan for every selected claim."
            scopes = ["critical_and_full_coverage"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("a_single_critical_gap_blocks_delivery_despite_many_supported_cases", file = "crates/ael-model/tests/assurance.rs")
                    method = "cargo_test"
                    argument = "Leave one critical case unsupported among many supported cases and inspect the verdict."
                }
                impl.Verify {
                    verifier = impl.symbol("a_missing_plan_is_counted_separately_and_safety_always_blocks", file = "crates/ael-model/tests/assurance.rs")
                    method = "cargo_test"
                    argument = "Compare the ordinary and complete gates on undeclared claims and an unplanned safety invariant."
                }
            ]
        }
        impl.Obligation("contradictions") {
            property = "Conflicting current results and refutations cannot pass. Old records stay separate from current support."
            scopes = ["current_and_historical_records"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("refutation_conflict_and_freshness_are_separate", file = "crates/ael-model/tests/assurance.rs")
                    method = "cargo_test"
                    argument = "Exercise opposing observations and revision changes and inspect the separate statuses."
                }
                impl.Verify {
                    verifier = impl.symbol("challenged_assumptions_prevent_support_without_erasing_counterevidence", file = "crates/ael-model/tests/assurance.rs")
                    method = "cargo_test"
                    argument = "Challenge an assumption and check both the support gap and the retained counterexample."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_model").operation("assess_claims")) {
    code = [
        impl.symbol("Graph::assess", file = "crates/ael-model/src/assurance/evaluate.rs")
    ]
    obligations = [
        impl.Obligation("join") {
            property = "Every required method and scope is evaluated separately regardless of evidence ordering."
            scopes = ["required_methods_and_scopes"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("distinct_scopes_and_required_methods_are_conjunctive_and_order_independent", file = "crates/ael-model/tests/assurance.rs")
                    method = "cargo_test"
                    argument = "Permute supplied observations, omit a method and verify the scope-level conjunction."
                }
                impl.Verify {
                    verifier = impl.symbol("shared_verifiers_resolve_once_but_support_each_property_separately", file = "crates/ael-model/tests/assurance.rs")
                    method = "cargo_test"
                    argument = "Share an anchor across properties and confirm that a result for one does not fill the other."
                }
            ]
        }
        impl.Obligation("review") {
            property = "Self-review or a surviving required mutant cannot establish the reviewed property."
            scopes = ["independence_and_mutations"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("a_surviving_mutant_or_self_review_cannot_establish_support", file = "crates/ael-model/tests/assurance.rs")
                    method = "cargo_test"
                    argument = "Vary reviewer identity and mutation outcomes and inspect the reported gaps."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_engine").operation("assess_workspace")) {
    code = [
        impl.symbol("Engine::assurance", file = "crates/ael-engine/src/session/mod.rs")
        impl.symbol("Engine::assurance_inventory", file = "crates/ael-engine/src/session/mod.rs")
    ]
    obligations = [
        impl.Obligation("structure") {
            property = "Invalid plans, missing verifiers and protected edits prevent a favorable assessment."
            scopes = ["unresolved_and_protected_inputs"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("an_invalid_plan_or_missing_verifier_stops_before_assessment", file = "crates/ael-cli/tests/assurance.rs")
                    method = "cargo_test"
                    argument = "Exercise public assessment commands on an invalid binding and an unresolved anchor."
                }
                impl.Verify {
                    verifier = impl.symbol("stdin_and_multiple_files_respect_conflicts_input_errors_and_readonly_checks", file = "crates/ael-cli/tests/assurance.rs")
                    method = "cargo_test"
                    argument = "Compare conflicting file and stdin inputs, malformed records and a protected edit."
                }
            ]
        }
        impl.Obligation("freshness") {
            property = "Changing the checked body or execution context expires old support."
            scopes = ["body_and_build_context"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("binding_is_structural_and_support_expires_on_context_or_body_changes", file = "crates/ael-cli/tests/assurance.rs")
                    method = "cargo_test"
                    argument = "Replay saved evidence before and after changing source and build context."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_cli").operation("collect_and_replay_evidence")) {
    code = [
        impl.symbol("collect", file = "crates/ael-cli/src/evidence/mod.rs")
        impl.symbol("open", file = "crates/ael-cli/src/evidence/history.rs")
        impl.symbol("decisions", file = "crates/ael-cli/src/evidence/incremental.rs")
    ]
    obligations = [
        impl.Obligation("runner") {
            property = "A namesake in another target, a filtered test, a skip or a failure cannot provide a successful execution record."
            scopes = ["exact_test_identity"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("a_passing_namesake_in_a_different_target_cannot_support_the_bound_test", file = "crates/ael-cli/tests/evidence.rs")
                    method = "cargo_test"
                    argument = "Bind one target and try to substitute another target with the same test name."
                }
                impl.Verify {
                    verifier = impl.symbol("ignored_failed_and_zero_matching_tests_never_supply_positive_evidence", file = "crates/ael-cli/tests/evidence.rs")
                    method = "cargo_test"
                    argument = "Execute each non-successful harness state and check the resulting evidence."
                }
            ]
        }
        impl.Obligation("provenance") {
            property = "Replay checks the log bytes and execution origins, including shared executions and incremental reuse."
            scopes = ["collection_reuse_and_replay"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("collects_real_cargo_and_clippy_results_and_replays_content_addressed_logs", file = "crates/ael-cli/tests/evidence.rs")
                    method = "cargo_test"
                    argument = "Collect and replay real results, alter input bytes and then damage a saved log."
                }
                impl.Verify {
                    verifier = impl.symbol("sharing_preserves_each_case_and_rejects_forged_execution_origins", file = "crates/ael-cli/tests/evidence.rs")
                    method = "cargo_test"
                    argument = "Count actual invocations with shared, separate and distinct-input tasks, then corrupt a source index."
                }
                impl.Verify {
                    verifier = impl.symbol("reuse_matches_dependencies_and_replays_only_supported_observations", file = "crates/ael-cli/tests/evidence.rs")
                    method = "cargo_test"
                    argument = "Trace supplemental and source input changes through impact, reuse, history and replay."
                }
            ]
        }
        impl.Obligation("authenticity") {
            property = "With trust enabled, separately authorized keys must sign the expected role, claims and execution origins."
            scopes = ["ephemeral_signing_keys"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("trusted_replay_binds_two_distinct_keys_to_roles_cases_and_execution_origins", file = "crates/ael-cli/tests/evidence.rs")
                    method = "cargo_test"
                    argument = "Use disposable OpenSSH keys and reject swapped roles, altered receipts and unauthorized endorsements."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("workbench_ui").operation("inspect_assurance_snapshot")) {
    code = [
        impl.symbol("readSnapshot", file = "ui/src/review/assurance.ts")
        impl.symbol("filterClaims", file = "ui/src/review/assurance.ts")
    ]
    verified_by = [impl.file("ui/src/review/assurance.test.ts"), impl.file("ui/e2e/assurance.spec.ts")]
    obligations = [
        impl.Obligation("snapshot") {
            property = "The importer rejects inconsistent totals, substituted claims, unsupported verdicts and invalid links while preserving genuine conflict states."
            scopes = ["local_json"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/review.mjs")
                    method = "node_test"
                    argument = "Run the snapshot parser against fixtures with incorrect case references, self-review, split mutations, stale records and opposing results."
                }
            ]
        }
    ]
}
