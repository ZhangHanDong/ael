import ael.impl
import ael.ref

impl.Bind(ref.component("ael_cli").operation("collect_and_replay_evidence")) {
    code = [
        impl.symbol("Authority::authenticate", file = "crates/ael-cli/src/evidence/trust.rs")
        impl.symbol("Dependencies::capture", file = "crates/ael-cli/src/evidence/dependencies.rs")
        impl.symbol("inspect", file = "crates/ael-cli/src/evidence/audit.rs")
    ]
    verified_by = [impl.file("scripts/assurance/expectations.json")]
    obligations = [
        impl.Obligation("independent_delivery") {
            property = "Delivery requires a complete current run, the approved selection and distinct producer and reviewer signatures from an external policy."
            critical = True
            scopes = ["signed_run"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("independent_gate_binds_reviewed_selection_and_detached_signers", file = "crates/ael-cli/tests/assurance_delivery.rs")
                    method = "cargo_test"
                    argument = "Use disposable keys. Change the policy, selection, intent or sources, then remove one signature. Check rejection and ensure a failed authenticated reuse writes nothing."
                }
                impl.Verify {
                    verifier = impl.symbol("signed_partial_selection_cannot_clear_the_complete_gate", file = "crates/ael-cli/tests/assurance_delivery.rs")
                    method = "cargo_test"
                    argument = "Obtain two valid signatures over a passing partial selection and require the gate to reject its missing scope."
                }
            ]
        }
        impl.Obligation("selective_revalidation") {
            property = "A change to a transitive dependency or bound package invalidates its checks. Reuse of unaffected results preserves their execution origins."
            critical = True
            scopes = ["cargo_members"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("cargo_dependency_reuse_tracks_transitive_changes_and_preserves_origins", file = "crates/ael-cli/tests/assurance_delivery.rs")
                    method = "cargo_test"
                    argument = "Change a limit behind a renamed dependency, require a real failing rerun and check that the separate probe keeps its original revision."
                }
                impl.Verify {
                    verifier = impl.symbol("bound_code_and_unscoped_checks_remain_conservative", file = "crates/ael-cli/tests/assurance_delivery.rs")
                    method = "cargo_test"
                    argument = "Exercise a verifier in another package, an unowned Rust input and a spec edit. Require affected and default checks to run again."
                }
            ]
        }
        impl.Obligation("intent_audit") {
            property = "A plan audit must expose omitted or weakened intent before execution and enforce any explicit requirement for distinct tests."
            critical = True
            scopes = ["reviewed_checklist"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("audit_catches_removed_intent_even_if_all_remaining_tests_pass", file = "crates/ael-cli/tests/assurance_delivery.rs")
                    method = "cargo_test"
                    argument = "Keep the entire selection green while changing the property or removing a required claim. Check the independent expectation identifier."
                }
                impl.Verify {
                    verifier = impl.symbol("audit_distinguishes_a_missing_selection_from_an_incompatible_verifier_without_running_code", file = "crates/ael-cli/tests/assurance_delivery.rs")
                    method = "cargo_test"
                    argument = "Remove a selection, change a verifier and check a side-effect sentinel to detect test execution during audit."
                }
                impl.Verify {
                    verifier = impl.symbol("audit_reports_empty_obligations_and_downgraded_acceptance_conditions", file = "crates/ael-cli/tests/assurance_delivery.rs")
                    method = "cargo_test"
                    argument = "Leave a required scope without a verifier, then vary criticality, facts, mutation and review requirements, exact selection and scope."
                }
                impl.Verify {
                    verifier = impl.symbol("one_test_repeated_across_scopes_needs_an_explicit_distinction_when_required", file = "crates/ael-cli/tests/assurance_delivery.rs")
                    method = "cargo_test"
                    argument = "Reuse one test for two scopes and require an advisory by default and rejection for explicitly distinct cases."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_engine").operation("assess_workspace")) {
    code = [impl.symbol("Engine::assurance_sources", file = "crates/ael-engine/src/session/mod.rs")]
}

impl.Bind(ref.component("ael_wasm").operation("build_workbench_bundle")) {
    verified_by = [impl.file("ui/src/ael/assurance-wasm.test.ts")]
    obligations = [
        impl.Obligation("inventory_counts") {
            property = "Two unobserved scopes of one critical obligation stay separate and count as one critical gap."
            scopes = ["pending_write_fixture"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/inventory.mjs")
                    method = "node_test"
                    argument = "Compile a spec with a known inventory in WASI. Check both scope names, the missing verifier evidence, zero observations and the exact gap count."
                }
            ]
        }
    ]
}
