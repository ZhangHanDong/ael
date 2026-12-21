import ael.impl
import ael.ref

# The unverified reasons in the upstream packages remain visible after these cases pass.

impl.Bind(ref.constraint("static_evidence")) {
    obligations = [
        impl.Obligation("scope_limits") {
            property = "Resolving a verifier does not substantiate a claim. A supported case does not erase a declared gap."
            scopes = ["bindings_and_gaps"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("binding_is_structural_and_support_expires_on_context_or_body_changes", file = "crates/ael-cli/tests/assurance.rs")
                    method = "cargo_test"
                    argument = "Resolve a file without importing evidence and check that support is absent."
                }
                impl.Verify {
                    verifier = impl.symbol("a_passing_scope_keeps_declared_gaps_visible", file = "crates/ael-cli/tests/assurance.rs")
                    method = "cargo_test"
                    argument = "Supply a valid observation for the ninth worker. Check that the untested crash case stays visible."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("honest_snapshot")) {
    obligations = [
        impl.Obligation("no_native_credit") {
            property = "Browser reports distinguish unavailable native checks and leave source resolution unclaimed."
            scopes = ["browser_bundle"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("wasm_bundle_matches_every_registered_workbench_schema", file = "crates/ael-wasm/src/snapshot.rs")
                    method = "cargo_test"
                    argument = "Validate the projected reports against the registry and inspect the drift phase."
                }
                impl.Verify {
                    verifier = impl.symbol("file_contract_keeps_explicit_symbol_bindings_without_claiming_source_resolution", file = "crates/ael-wasm/src/snapshot.rs")
                    method = "cargo_test"
                    argument = "Compare the explicit symbol with the absence of source resolution."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("local_hooks")) {
    obligations = [
        impl.Obligation("no_spawn") {
            property = "A disabled daemon or missing spec does not start a daemon during the tested Claude events."
            scopes = ["claude"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("claude_hook_no_daemon_and_missing_spec_never_spawn_daemon", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Invoke the hook with each condition and inspect the daemon state."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("package_isolation")) {
    obligations = [
        impl.Obligation("subsystem_boundary") {
            property = "Multi-level extensions are supported while root imports of a subsystem are refused."
            scopes = ["extension_and_root"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("multilevel_extension_inheritance_and_root_import_isolation", file = "crates/ael-kcl/tests/it/compiler_pipeline.rs")
                    method = "cargo_test"
                    argument = "Compile both an allowed extension chain and a disallowed cross-package import."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("pin_preflight")) {
    obligations = [
        impl.Obligation("pin_refusal") {
            property = "A failed compilation or missing code anchor leaves the previous pin file byte-identical."
            scopes = ["broken_input"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("refused_pin_exits_1_and_leaves_the_pin_alone", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Check the error status and compare saved bytes after each refused pin."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("protected_spec")) {
    obligations = [
        impl.Obligation("edit_authority") {
            property = "Protection follows the base and survives index flags. Acceptance cannot clear unrelated failures."
            scopes = ["tracked_and_hidden"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("spec_changes_against_a_base_with_ael_need_acceptance", file = "crates/ael-engine/tests/it/session_and_security.rs")
                    method = "cargo_test"
                    argument = "Compare ordinary checks for an unchanged and an edited protected workspace."
                }
                impl.Verify {
                    verifier = impl.symbol("readonly_spec_cannot_be_bypassed_by_git_index_flags_or_untracked_config", file = "crates/ael-engine/tests/it/session_and_security.rs")
                    method = "cargo_test"
                    argument = "Verify that hidden changes still trigger the read-only outcome."
                }
                impl.Verify {
                    verifier = impl.symbol("accepting_a_spec_change_downgrades_nothing_else", file = "crates/ael-engine/tests/it/session_and_security.rs")
                    method = "cargo_test"
                    argument = "Retain the independent error after the protection objection clears."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("read_only_http")) {
    obligations = [
        impl.Obligation("read_boundary") {
            property = "The local Workbench rejects invalid hosts, control requests and source reads that escape the selected workspace."
            scopes = ["local_http"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("ael_ui_http_api_serves_reports_relativizes_paths_and_enforces_boundaries", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Serve the fixture and verify rejected outside reads and unavailable control paths."
                }
                impl.Verify {
                    verifier = impl.symbol("http_serve_rejects_untrusted_hosts", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Send a disallowed Host header and require rejection."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("selection_survives_navigation")) {
    obligations = [
        impl.Obligation("selection") {
            property = "The selected entity survives a switch between system views."
            scopes = ["chromium"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/navigation.mjs")
                    method = "node_test"
                    argument = "Inspect the at parameter in Chromium after switching views."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_engine").operation("evaluate_changes")) {
    obligations = [
        impl.Obligation("change_scope") {
            property = "An active change applies a freeze and scoped waivers to the fixture."
            scopes = ["active_change"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("engine_check_evaluates_active_change_freeze_and_waivers_end_to_end", file = "crates/ael-engine/tests/it/session_and_security.rs")
                    method = "cargo_test"
                    argument = "Compare the reported scoped diagnostics with the fixture change and its frozen declarations."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_engine").operation("explain_history")) {
    obligations = [
        impl.Obligation("identity") {
            property = "History follows explicit renames and does not invent a match for an ambiguous replacement."
            scopes = ["rename_and_ambiguity"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/history.mjs")
                    method = "node_test"
                    argument = "Require both ASCII and UTF-8 filename cases to retain prior identity, governing decisions and assumptions after a rename."
                }
                impl.Verify {
                    verifier = impl.symbol("history_leaves_ambiguous_replacements_unmatched", file = "crates/ael-cli/src/render/tests/context_history_scan.rs")
                    method = "cargo_test"
                    argument = "Replace the entity with multiple candidates and require no inferred predecessor."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_engine").operation("refresh_inputs")) {
    obligations = [
        impl.Obligation("refresh") {
            property = "A warm engine reloads only the stale layers after separate input edits."
            scopes = ["warm_session"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("split_invalidation_reloads_only_stale_layers", file = "crates/ael-engine/tests/it/session_and_security.rs")
                    method = "cargo_test"
                    argument = "Observe cache counters across independent spec and source edits."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_engine").operation("survey_repository")) {
    obligations = [
        impl.Obligation("anchor_paths") {
            property = "Suggested paths escape special characters and identify file anchors."
            scopes = ["glob_metacharacters"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("scan_escapes_globs_and_emits_file_anchors", file = "crates/ael-engine/tests/it/context_history_scan.rs")
                    method = "cargo_test"
                    argument = "Compare the scan output with the escaped path fixture and inspect anchor kinds."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("workbench").operation("navigate")) {
    obligations = [
        impl.Obligation("route") {
            property = "The active workspace follows the requested route independently of the page location."
            scopes = ["workspace_switch"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/navigation.mjs")
                    method = "node_test"
                    argument = "Use a route that disagrees with the served pathname and check the active workspace."
                }
            ]
        }
    ]
}

impl.Bind(ref.requirement("interactive_queries")) {
    obligations = [
        impl.Obligation("repeat") {
            property = "The worktree daemon can serve CLI queries and stop without keeping the invoking pipe open."
            scopes = ["worktree_daemon"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("per_worktree_daemon_auto_starts_serves_cli_and_stops_cleanly", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Observe automatic startup, a successful request and termination."
                }
                impl.Verify {
                    verifier = impl.symbol("auto_start_releases_extra_output_descriptors_before_the_client_exits", file = "crates/ael-cli/tests/daemon_pipes.rs")
                    method = "cargo_test"
                    argument = "Pass an extra writer and require EOF while the daemon is still running."
                }
            ]
        }
    ]
}

impl.Bind(ref.requirement("review_changes")) {
    obligations = [
        impl.Obligation("review_boundary") {
            property = "Revision comparison distinguishes reviewable repins from drift and contract text from structural weakening."
            scopes = ["repin_and_weakening"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("diff_lists_a_repinned_signature_as_review_required_and_an_unpinned_one_as_a_blocker", file = "crates/ael-engine/tests/it/drift_change_diff.rs")
                    method = "cargo_test"
                    argument = "Compare the change classifications before and after pinning the new signature."
                }
                impl.Verify {
                    verifier = impl.symbol("statement_edits_route_to_contract_text_changes_while_structural_weakening_breaks", file = "crates/ael-model/src/tests.rs")
                    method = "cargo_test"
                    argument = "Check prose and structural changes separately."
                }
            ]
        }
    ]
}


impl.Bind(ref.invariant("language_pack_isolation")) {
    obligations = [
        impl.Obligation("pack_boundaries") {
            property = "The shared AST core stays grammar-free and language packs do not depend on sibling packs."
            scopes = ["production_rust_and_cargo_manifests"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("language_boundaries_and_pack_crate_isolation", file = "crates/ael-langs/tests/architecture_guard.rs")
                    method = "cargo_test"
                    argument = "Inspect production tokens and the dependency declarations of the core, registry, engine and each language pack."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_cli").config("worker_threads")) {
    obligations = [
        impl.Obligation("default_limits") {
            property = "Without an override the CLI caps the pool at eight and the daemon uses half the available threads clamped to one through four."
            scopes = ["sampled_cli_and_daemon_defaults"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("default_rayon_threads_caps_cli_and_daemon_parallelism", file = "crates/ael-cli/src/runtime.rs")
                    method = "cargo_test"
                    argument = "Check the default thread counts at the lower bound, below each cap and on a 24-thread host. This does not exercise a user override."
                }
            ]
        }
    ]
}
