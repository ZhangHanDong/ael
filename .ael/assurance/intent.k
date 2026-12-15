import ael.impl
import ael.ref

# Each argument identifies the observable result that supports this scope.

impl.Bind(ref.requirement("agent_hook_and_cli_distribution")) {
    obligations = [
        impl.Obligation("installation") {
            property = "Setup preserves local skill changes and existing agent integrations and can install effective agent and Git hooks."
            scopes = ["existing_skills_and_hooks"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("setup_preserves_an_edited_universal_skill", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Compare a locally edited skill before and after setup."
                }
                impl.Verify {
                    verifier = impl.symbol("setup_preserves_configured_agent_integrations", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Check existing hook configuration and integration files across repeated setup."
                }
                impl.Verify {
                    verifier = impl.symbol("installed_claude_hook_commands_deliver_map_and_block_forbidden_import", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Exercise installed commands through real event payloads and observe blocked imports."
                }
                impl.Verify {
                    verifier = impl.symbol("setup_hook_checks_staged_architecture_and_allows_it_to_be_unstaged", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Try a staged rule violation with the installed hook, then unstage it."
                }
            ]
        }
        impl.Obligation("distribution") {
            property = "Four platform packages stage locally and the host launcher preserves exit and signal behavior."
            scopes = ["local_staging"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/npm-packages.mjs")
                    method = "node_test"
                    argument = "Stage fixture executables and manifests, then invoke the host wrapper without publishing."
                }
            ]
        }
    ]
}

impl.Bind(ref.requirement("deterministic_verification")) {
    # The executable selection is reviewed together with the declared obligations.
    verified_by = [impl.file("scripts/assurance/plan.json")]
    obligations = [
        impl.Obligation("diagnostics") {
            property = "The deterministic check distinguishes forbidden imports, locked signature edits and labeled critical-section edits."
            scopes = ["architecture_and_locks"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("cross_crate_rust_workspace_imports_trigger_arch_forbidden_dep_with_forbid_detail", file = "crates/ael-engine/tests/it/session_and_security.rs")
                    method = "cargo_test"
                    argument = "Match the forbidden edge to its declaring component in a real Rust fixture."
                }
                impl.Verify {
                    verifier = impl.symbol("grounding_lock_end_to_end_drift_and_readonly_lockfile", file = "crates/ael-engine/tests/it/drift_change_diff.rs")
                    method = "cargo_test"
                    argument = "Compare the verdicts for format-only, signature and label edits using a lock generated from the fixture."
                }
                impl.Verify {
                    verifier = impl.symbol("base_protected_lock_handles_test_only_edits_fake_relock_stale_restore_and_removed_verifiers", file = "crates/ael-engine/tests/it/drift_change_diff.rs")
                    method = "cargo_test"
                    argument = "Attempt to replace bound tests or their stored hashes and inspect the base-relative diagnostics."
                }
            ]
        }
        impl.Obligation("semantic_scope") {
            property = "Resolving an anchor cannot supply evidence. Repeated observations of one scope cannot cover another and changed inputs expire support."
            scopes = ["claim_method_and_revision"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("resolving_an_anchor_does_not_cover_a_claim_or_expand_the_plan", file = "crates/ael-model/tests/assurance.rs")
                    method = "cargo_test"
                    argument = "Resolve an anchor and compare the obligation and coverage counters before and after supplying evidence."
                }
                impl.Verify {
                    verifier = impl.symbol("distinct_artifacts_for_one_scope_never_cover_the_rest", file = "crates/ael-model/tests/assurance.rs")
                    method = "cargo_test"
                    argument = "Present distinct artifacts for one scope and verify the uncovered scope is still a gap."
                }
                impl.Verify {
                    verifier = impl.symbol("binding_is_structural_and_support_expires_on_context_or_body_changes", file = "crates/ael-cli/tests/assurance.rs")
                    method = "cargo_test"
                    argument = "Collect a current observation then change context or source bytes and assert stale status."
                }
            ]
        }
    ]
}

impl.Bind(ref.requirement("live_and_browser_workbench")) {
    obligations = [
        impl.Obligation("transport") {
            property = "The live daemon, exported workspace and in-browser compilation all render navigable system maps through their respective transports."
            scopes = ["local_static_and_pinned_remote"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/workbench.mjs")
                    method = "node_test"
                    argument = "Build both clients, inspect the real API and snapshot requests, then require the remote-only component from a real WASI worker."
                }
            ]
        }
        impl.Obligation("reports") {
            property = "The UI accepts current report fixtures and can resolve in-memory contexts, history and edit contracts from the WASI bundle."
            scopes = ["workbench_schemas"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/schema.mjs")
                    method = "node_test"
                    argument = "Parse live captures from self and the bundled fixtures with the generated UI schemas."
                }
                impl.Verify {
                    verifier = impl.file("scripts/assurance/compiler.mjs")
                    method = "node_test"
                    argument = "Run the release module and resolve typed entity and file endpoints from its in-memory result."
                }
            ]
        }
    ]
}

impl.Bind(ref.requirement("meet_in_the_middle_onboarding")) {
    obligations = [
        impl.Obligation("scan") {
            property = "Scan reports preserve escaped paths, identify build units and summarize co-change without treating bulk commits as ordinary evidence."
            scopes = ["source_and_history"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("scan_escapes_globs_and_emits_file_anchors", file = "crates/ael-engine/tests/it/context_history_scan.rs")
                    method = "cargo_test"
                    argument = "Use metacharacters in paths and inspect the resulting anchors."
                }
                impl.Verify {
                    verifier = impl.symbol("scan_makes_each_nested_go_module_and_named_python_project_a_build_unit", file = "crates/ael-engine/tests/it/context_history_scan.rs")
                    method = "cargo_test"
                    argument = "Compare discovered units with the nested Go and Python fixture manifests."
                }
                impl.Verify {
                    verifier = impl.symbol("analyze_behavior_handles_non_git_bulk_skip_cochange_and_shallow_clone", file = "crates/ael-engine/src/git.rs")
                    method = "cargo_test"
                    argument = "Compare behavior summaries across a non-repository, ordinary history, a bulk commit and a shallow clone."
                }
            ]
        }
        impl.Obligation("reconciliation") {
            property = "Reconciliation distinguishes transitive forbidden edges, overlapping ownership and per-edge precision in the selected drafts."
            scopes = ["unmatched_edges"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("reconcile_distinguishes_c_direct_includes_from_transitive_while_preserving_forbids_parity", file = "crates/ael-engine/src/reconcile.rs")
                    method = "cargo_test"
                    argument = "Use an indirect C include to check that forbidden dependency semantics agree with check."
                }
                impl.Verify {
                    verifier = impl.symbol("reconcile_flags_sibling_catchall_overlap_and_uses_per_edge_precision", file = "crates/ael-engine/src/reconcile.rs")
                    method = "cargo_test"
                    argument = "Introduce competing ownership and inspect precision and overlap results."
                }
            ]
        }
    ]
}

impl.Bind(ref.requirement("per_file_edit_contracts")) {
    obligations = [
        impl.Obligation("file") {
            property = "A prospective file resolves ownership. Operations and verifiers are scoped to the requested file and its anchor purpose remains visible."
            scopes = ["existing_and_prospective"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("glob_ownership_resolves_prospective_ignored_and_directory_paths", file = "crates/ael-engine/tests/it/drift_change_diff.rs")
                    method = "cargo_test"
                    argument = "Check ownership for uncreated, ignored and directory paths."
                }
                impl.Verify {
                    verifier = impl.symbol("contract_keeps_only_file_local_operations_and_verifiers", file = "crates/ael-engine/src/contract/tests.rs")
                    method = "cargo_test"
                    argument = "Verify that the contract only lists the operations and tests bound to the chosen file."
                }
                impl.Verify {
                    verifier = impl.symbol("bind_anchor_purpose_surfaces_in_edit_contract_and_context", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Inspect the authored purpose through both edit-contract and context commands."
                }
            ]
        }
        impl.Obligation("governance") {
            property = "Full and essential contexts contain the requested roots and their governing invariants and constraints."
            scopes = ["root_context"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("context_projection_preserves_roots_and_invariants", file = "crates/ael-engine/tests/it/context_history_scan.rs")
                    method = "cargo_test"
                    argument = "Compare the projected roots and governing keys across both detail levels."
                }
            ]
        }
    ]
}

impl.Bind(ref.requirement("read_only_spec_trust_model")) {
    obligations = [
        impl.Obligation("base") {
            property = "Routine unaccepted spec edits yield status 3 and base-protected verifiers cannot be bypassed with index flags or a fake relock."
            scopes = ["committed_spec_and_tests"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("check_spec_change_exit_codes_and_acceptance", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Check refusal through public CLI text and structured output with and without an explicit base."
                }
                impl.Verify {
                    verifier = impl.symbol("readonly_spec_cannot_be_bypassed_by_git_index_flags_or_untracked_config", file = "crates/ael-engine/tests/it/session_and_security.rs")
                    method = "cargo_test"
                    argument = "Exercise hidden worktree changes and untracked configuration against the committed baseline."
                }
                impl.Verify {
                    verifier = impl.symbol("base_protected_lock_handles_test_only_edits_fake_relock_stale_restore_and_removed_verifiers", file = "crates/ael-engine/tests/it/drift_change_diff.rs")
                    method = "cargo_test"
                    argument = "Modify a protected verifier and try to mask it by replacing its lock entry."
                }
            ]
        }
    ]
}

impl.Bind(ref.constraint("rust_ui_schema_lockstep")) {
    obligations = [
        impl.Obligation("parity") {
            property = "Native report schemas and rule names match the checked-in UI artifacts, which also accept the released WASI bundle."
            scopes = ["native_and_wasi"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/schema.mjs")
                    method = "node_test"
                    argument = "Compare both generated artifacts and the rule enum directly with fresh CLI output."
                }
                impl.Verify {
                    verifier = impl.file("scripts/assurance/compiler.mjs")
                    method = "node_test"
                    argument = "Parse the actual WASI self bundle and its projected responses with strict UI schemas."
                }
                impl.Verify {
                    verifier = impl.symbol("registry_exposes_all_registered_schemas_as_closed_objects", file = "crates/ael-engine/src/schema.rs")
                    method = "cargo_test"
                    argument = "Walk all exported schema definitions and check their closed object constraints."
                }
            ]
        }
    ]
}

impl.Bind(ref.constraint("unix_only_native_workspace")) {
    obligations = [
        impl.Obligation("native") {
            property = "On the executing Unix host the native paths enforce private socket directories and reject symlink and FIFO spec targets."
            scopes = ["current_unix_host"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("runtime_dir_uses_uid_scoped_tmp_fallback_with_0700_permissions", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Inspect the UID-specific socket path and both parent modes."
                }
                impl.Verify {
                    verifier = impl.symbol("spec_dir_rejects_symlinked_ael_dir_and_fifo_target", file = "crates/ael-engine/tests/it/session_and_security.rs")
                    method = "cargo_test"
                    argument = "Use the public directory API on linked and nonregular targets."
                }
                impl.Verify {
                    verifier = impl.symbol("per_worktree_daemon_auto_starts_serves_cli_and_stops_cleanly", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Start, query and stop the worktree daemon using the native socket."
                }
            ]
        }
    ]
}

impl.Bind(ref.constraint("wasi_pure_rust_boundary")) {
    obligations = [
        impl.Obligation("dependencies") {
            property = "The resolved WASI production tree excludes native AST, Git and async server packages and the release module has no socket imports."
            scopes = ["wasm32_wasip1_normal_edges"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/wasm-boundary.mjs")
                    method = "node_test"
                    argument = "Inspect the target-specific Cargo graph plus actual WebAssembly imports and require a runnable WASI entry point."
                }
            ]
        }
    ]
}

impl.Bind(ref.flow("check_pipeline")) {
    obligations = [
        impl.Obligation("pipeline") {
            property = "Compiled fixture checks report architecture, signature, critical label and verifier drift at their corresponding boundaries."
            scopes = ["fixture_checks"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("cross_crate_rust_workspace_imports_trigger_arch_forbidden_dep_with_forbid_detail", file = "crates/ael-engine/tests/it/session_and_security.rs")
                    method = "cargo_test"
                    argument = "Follow a Rust cross-crate import from parsed source to a forbidden edge diagnostic."
                }
                impl.Verify {
                    verifier = impl.symbol("grounding_lock_end_to_end_drift_and_readonly_lockfile", file = "crates/ael-engine/tests/it/drift_change_diff.rs")
                    method = "cargo_test"
                    argument = "Run grounding and check through signature, label and formatting changes."
                }
                impl.Verify {
                    verifier = impl.symbol("base_protected_lock_handles_test_only_edits_fake_relock_stale_restore_and_removed_verifiers", file = "crates/ael-engine/tests/it/drift_change_diff.rs")
                    method = "cargo_test"
                    argument = "Exercise the protected verifier baseline before evaluating test-only edits."
                }
            ]
        }
    ]
}

impl.Bind(ref.flow("spec_lock_and_diff_flow")) {
    obligations = [
        impl.Obligation("relock") {
            property = "A changed anchored signature fails until relocked and the revision comparison then reports a reviewable change."
            scopes = ["signature_review"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("changed_signature_of_an_anchored_symbol_fails_until_it_is_locked", file = "crates/ael-cli/tests/doc_examples.rs")
                    method = "cargo_test"
                    argument = "Exercise the documented CLI sequence of signature edit, failed check, lock and successful check."
                }
                impl.Verify {
                    verifier = impl.symbol("diff_lists_a_relocked_signature_as_review_required_and_an_unlocked_one_as_a_blocker", file = "crates/ael-engine/tests/it/drift_change_diff.rs")
                    method = "cargo_test"
                    argument = "Compare revision results for the unlocked and deliberately relocked versions."
                }
            ]
        }
        impl.Obligation("classification") {
            property = "Text-only edits and structural weakening receive different classifications."
            scopes = ["prose_and_structure"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("statement_edits_route_to_contract_text_changes_while_structural_weakening_breaks", file = "crates/ael-model/src/tests.rs")
                    method = "cargo_test"
                    argument = "Compare model diffs for rewritten statements and weakened structure."
                }
            ]
        }
    ]
}

impl.Bind(ref.flow("workbench_browser_compile_flow")) {
    obligations = [
        impl.Obligation("end_to_end") {
            property = "A pinned tree and raw file responses yield a validated in-memory bundle and a rendered remote component without live workspace requests."
            scopes = ["offline_github_protocol"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/workbench.mjs")
                    method = "node_test"
                    argument = "Stub only GitHub responses, assert exact fetched files and observe the generated map after real worker compilation."
                }
                impl.Verify {
                    verifier = impl.file("scripts/assurance/compiler.mjs")
                    method = "node_test"
                    argument = "Compile the larger self spec using the same browser-side WASI host and validate the projected endpoint types."
                }
            ]
        }
    ]
}
