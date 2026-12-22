import ael.impl
import ael.ref

# Each boundary has a separate critical acceptance case and source commitment.

impl.Bind(ref.invariant("pin_preflight")) {
    obligations = [
        impl.Obligation("verifier_preflight") {
            critical = True
            property = "A missing verifier file or symbol alone prevents pin replacement in both CLI execution modes."
            scopes = ["missing_file_and_symbol"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("missing_verifier_alone_preserves_pins_locally_and_over_uds", file = "crates/ael-cli/tests/assurance_pin.rs")
                    method = "cargo_test"
                    argument = "Keep the source anchor intact, remove the verifier file then the test symbol, check the diagnostic and old bytes, and restore each before retrying."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("protected_spec")) {
    obligations = [
        impl.Obligation("single_check_base") {
            critical = True
            property = "Protection and signature drift use the same commit when a branch moves mid-check."
            scopes = ["protection_and_drift"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("protection_and_drift_keep_the_same_commit_across_a_ref_move", file = "crates/ael-engine/src/session/moving_base.rs")
                    method = "cargo_test"
                    argument = "Move a real branch after read-only verification and compare full and incremental diagnostics against the original commit and the next invocation."
                }
            ]
        }
        impl.Obligation("migration_base") {
            critical = True
            property = "An active migration naming the check base evaluates callers against the same resolved commit."
            scopes = ["moving_check_ref"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("a_migration_naming_the_check_base_observes_the_original_caller_set", file = "crates/ael-engine/src/session/moving_base.rs")
                    method = "cargo_test"
                    argument = "Move the migration branch between protection and deprecation analysis and require the new caller diagnostic until the next check."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("read_only_http")) {
    obligations = [
        impl.Obligation("workspace_isolation") {
            critical = True
            property = "Named and default HTTP workspaces isolate source reads, check verdicts and refreshed state."
            scopes = ["named_and_default"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("named_workspaces_keep_paths_and_check_caches_separate", file = "crates/ael-cli/src/daemon/router/tests/boundaries.rs")
                    method = "cargo_test"
                    argument = "Read equal paths concurrently under three roots, reverse the named verdicts and reject a cross-root link and an unknown workspace."
                }
            ]
        }
        impl.Obligation("local_controls") {
            critical = True
            property = "Every registered local control route stays unavailable over HTTP in API and Workbench modes."
            scopes = ["api_and_workbench"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("every_control_route_is_local_only_in_api_and_workbench_modes", file = "crates/ael-cli/src/daemon/router/tests/boundaries.rs")
                    method = "cargo_test"
                    argument = "Compare actual UDS methods with TCP POST refusals and GET fallbacks for every registered control path, checking pins and liveness."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("context_projection_preserves_roots_and_invariants")) {
    obligations = [
        impl.Obligation("root_kinds") {
            critical = True
            property = "Every root kind keeps its own directly scoped invariants and constraints in essential and full context."
            scopes = ["each_kind_and_combined"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("every_root_kind_keeps_its_direct_obligations_in_both_projections", file = "crates/ael-engine/tests/assurance_projection.rs")
                    method = "cargo_test"
                    argument = "Enumerate EntityKind::ALL, check independent and repeated roots in both modes, and exclude an unrelated invariant."
                }
            ]
        }
    ]
}
