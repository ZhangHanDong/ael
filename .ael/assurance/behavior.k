import ael.impl
import ael.ref

# Each argument identifies the observable result that supports this scope.

impl.Bind(ref.component("ael_kcl").state("portable_compile_cache")) {
    obligations = [
        impl.Obligation("reuse") {
            property = "Cached reads match cold workspace results, including changes with waivers, and a relocated identical input can reuse the entry."
            scopes = ["warm_cold_and_relocated"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("cache_preserves_clean_workspace_and_changes_with_waivers", file = "crates/ael-kcl/tests/it/compile_cache.rs")
                    method = "cargo_test"
                    argument = "Compare bypassed, cold and warm projections in a disposable workspace with and without a change."
                }
                impl.Verify {
                    verifier = impl.symbol("cache_reuses_relative_workspaces_across_directories", file = "crates/ael-kcl/tests/it/compile_cache.rs")
                    method = "cargo_test"
                    argument = "Move equivalent portable inputs under another root and inspect the resulting cache entries."
                }
            ]
        }
        impl.Obligation("miss") {
            property = "Changing sources, manifests or local dependencies invalidates cache entries. Corrupt entries do not replace correct compilation."
            scopes = ["edited_inputs_and_corruption"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("cache_invalidates_on_sources_manifests_and_local_dependencies", file = "crates/ael-kcl/tests/it/compile_cache.rs")
                    method = "cargo_test"
                    argument = "Vary declared input classes separately and observe misses and result changes."
                }
                impl.Verify {
                    verifier = impl.symbol("cache_recovers_from_corruption_and_unwritable_paths", file = "crates/ael-kcl/tests/it/compile_cache.rs")
                    method = "cargo_test"
                    argument = "Break the stored entry and exercise failed writes while comparing the compile result."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_ast").operation("extract_and_index")) {
    obligations = [
        impl.Obligation("languages") {
            property = "The language fixtures yield expected declarations and C includes through their syntax adapters."
            scopes = ["c_typescript_go_python"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("extracts_c_modules_functions_types_values_and_includes", file = "crates/ael-lang-c/tests/c.rs")
                    method = "cargo_test"
                    argument = "Assert declaration kinds, names and includes from a C translation unit."
                }
                impl.Verify {
                    verifier = impl.symbol("extracts_ts_enriched_kinds_classes_getters_and_vitest_names", file = "crates/ael-lang-typescript/tests/typescript.rs")
                    method = "cargo_test"
                    argument = "Check TypeScript classes, getters, exported declarations and test names."
                }
                impl.Verify {
                    verifier = impl.symbol("extracts_go_enriched_kinds_and_blocks", file = "crates/ael-lang-go/tests/go.rs")
                    method = "cargo_test"
                    argument = "Inspect Go declarations in blocks and distinguish tests from public functions."
                }
                impl.Verify {
                    verifier = impl.symbol("extracts_python_enriched_kinds_and_relative_imports", file = "crates/ael-lang-python/tests/python.rs")
                    method = "cargo_test"
                    argument = "Check Python declaration kinds and the targets of relative imports."
                }
            ]
        }
        impl.Obligation("partition") {
            property = "Ignored tests remain verifiable while label lookups respect production file scope."
            scopes = ["production_and_tests"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("verification_index_and_scoped_labels_work_across_ignored_paths", file = "crates/ael-langs/tests/ast_suite.rs")
                    method = "cargo_test"
                    argument = "Resolve C and Rust test symbols and select one of two labels by file."
                }
                impl.Verify {
                    verifier = impl.symbol("parallel_index_preserves_order_labels_hashes_and_test_postings", file = "crates/ael-langs/tests/assurance.rs")
                    method = "cargo_test"
                    argument = "Compare ordered production and verifier spans across the parallel build configurations."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_ast").operation("extract_labels_and_symbols")) {
    obligations = [
        impl.Obligation("token_hash") {
            property = "Labels in strings are ignored, Rust signature normalization preserves meaningful qualifiers, and body digests distinguish token changes."
            scopes = ["labels_and_rust_signatures"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("c_labels_ignore_strings_and_scope_hash_tracks_tokens", file = "crates/ael-lang-c/tests/c.rs")
                    method = "cargo_test"
                    argument = "Check C labels against string decoys, formatting and changes to the tagged scope."
                }
                impl.Verify {
                    verifier = impl.symbol("go_labels_and_body_hash_track_tokens", file = "crates/ael-lang-go/tests/go.rs")
                    method = "cargo_test"
                    argument = "Check Go labels and compare scope and body hashes after formatting and token edits."
                }
                impl.Verify {
                    verifier = impl.symbol("python_labels_and_body_hash", file = "crates/ael-lang-python/tests/python.rs")
                    method = "cargo_test"
                    argument = "Check Python labels and compare scope and body hashes after formatting and token edits."
                }
                impl.Verify {
                    verifier = impl.symbol("rust_labels_body_hash_and_notes", file = "crates/ael-lang-rust/tests/cargo.rs")
                    method = "cargo_test"
                    argument = "Check Rust labels and compare scope and body hashes after formatting and token edits."
                }
                impl.Verify {
                    verifier = impl.symbol("ts_labels_and_body_hash_track_tokens", file = "crates/ael-lang-typescript/tests/typescript.rs")
                    method = "cargo_test"
                    argument = "Check TypeScript labels and compare scope and body hashes after formatting and token edits."
                }
                impl.Verify {
                    verifier = impl.symbol("rust_signature_strips_by_value_mut_bindings_but_preserves_ref_and_pointer_mut", file = "crates/ael-langs/tests/assurance.rs")
                    method = "cargo_test"
                    argument = "Compare normalized signatures for by-value, reference and pointer mutations."
                }
                impl.Verify {
                    verifier = impl.symbol("c_body_hash_tracks_tokens", file = "crates/ael-lang-c/tests/c.rs")
                    method = "cargo_test"
                    argument = "Compare C body hashes across comment, whitespace and semantic token edits."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_ast").operation("resolve_language_imports")) {
    obligations = [
        impl.Obligation("routing") {
            property = "Workspace member imports remain isolated and the multilingual fixtures resolve re-exports and relative paths within repository bounds."
            scopes = ["workspace_and_barrels"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("cargo_workspace_crate_isolation_and_cross_crate_imports", file = "crates/ael-lang-rust/tests/cargo.rs")
                    method = "cargo_test"
                    argument = "Check that crate-relative imports select the correct Cargo member."
                }
                impl.Verify {
                    verifier = impl.symbol("typescript_workspace_barrels_type_only_and_vitest_blocks", file = "crates/ael-lang-typescript/tests/typescript.rs")
                    method = "cargo_test"
                    argument = "Follow TypeScript re-exports to the declaring file and distinguish type-only imports."
                }
                impl.Verify {
                    verifier = impl.symbol("extracts_go_enriched_kinds_and_blocks", file = "crates/ael-lang-go/tests/go.rs")
                    method = "cargo_test"
                    argument = "Check Go declaration blocks and test visibility in the package fixture."
                }
                impl.Verify {
                    verifier = impl.symbol("extracts_python_enriched_kinds_and_relative_imports", file = "crates/ael-lang-python/tests/python.rs")
                    method = "cargo_test"
                    argument = "Resolve Python sibling and package-relative imports within the fixture."
                }
                impl.Verify {
                    verifier = impl.symbol("rust_inline_mod_imports_and_cfg_test_isolation", file = "crates/ael-lang-rust/tests/cargo.rs")
                    method = "cargo_test"
                    argument = "Resolve inline-module imports and retain test symbols outside production import edges."
                }
                impl.Verify {
                    verifier = impl.symbol("ts_rejects_out_of_repo_imports_and_resolves_root_and_dot_barrel", file = "crates/ael-lang-typescript/tests/typescript.rs")
                    method = "cargo_test"
                    argument = "Resolve the in-repository TypeScript index and reject traversal above the root."
                }
                impl.Verify {
                    verifier = impl.symbol("c_rejects_out_of_repo_relative_includes", file = "crates/ael-lang-c/tests/c.rs")
                    method = "cargo_test"
                    argument = "Reject C includes above the root while resolving the local header."
                }
                impl.Verify {
                    verifier = impl.symbol("python_rejects_out_of_repo_relative_imports", file = "crates/ael-lang-python/tests/python.rs")
                    method = "cargo_test"
                    argument = "Reject Python relative imports above the root while resolving the local package."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_cli").operation("dispatch_cli")) {
    obligations = [
        impl.Obligation("routing") {
            property = "Local and daemon execution agree on the selected check verdicts, including the protected-spec response."
            scopes = ["local_and_daemon"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("cli_and_daemon_verdict_parity_with_and_without_acceptance", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Compare public command verdicts with and without daemon routing under both acceptance states."
                }
                impl.Verify {
                    verifier = impl.symbol("check_spec_change_exit_codes_and_acceptance", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Assert exact exit codes for clean, drifted and unaccepted edits."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_cli").operation("enforce_agent_and_git_hooks")) {
    obligations = [
        impl.Obligation("agent") {
            property = "Installed agent hooks deliver workspace context and block forbidden additions without treating unrelated existing errors as new failures."
            scopes = ["claude_session_and_edit"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("installed_claude_hook_commands_deliver_map_and_block_forbidden_import", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Invoke the installed event commands against clean and violating changes."
                }
                impl.Verify {
                    verifier = impl.symbol("claude_hook_ignores_preexisting_head_errors_on_unrelated_edit", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Edit an unrelated path when HEAD already contains a finding and check the hook verdict."
                }
            ]
        }
        impl.Obligation("commit") {
            property = "The pre-commit hook distinguishes clean staged content from an unstaged fix or violation."
            scopes = ["staged_snapshot"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("commit_rejects_staged_violation_with_clean_worktree", file = "crates/ael-cli/tests/hook_safety.rs")
                    method = "cargo_test"
                    argument = "Stage the violation, restore only the working tree and require the commit to fail."
                }
                impl.Verify {
                    verifier = impl.symbol("commit_accepts_clean_index_with_unstaged_violation", file = "crates/ael-cli/tests/hook_safety.rs")
                    method = "cargo_test"
                    argument = "Keep the index clean and require the commit to succeed despite the unstaged violation."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_cli").operation("setup_workspace")) {
    obligations = [
        impl.Obligation("preview") {
            property = "Declining the proposed integration writes nothing. Initialization failure preserves preexisting files and permits a retry."
            scopes = ["decline_and_rollback"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("setup_previews_integrations_and_declining_apply_writes_nothing", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Read the interactive preview, decline and inspect the repository for unexpected writes."
                }
                impl.Verify {
                    verifier = impl.symbol("setup_rolls_back_init_writes_in_a_preexisting_directory", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Block initialization with an existing file, verify rollback preserves its bytes and retry after removing the obstruction."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_cli").operation("serve_uds_daemon")) {
    obligations = [
        impl.Obligation("socket") {
            property = "A worktree daemon can start, handle an oversized JSON request and stop without relying on a global socket."
            scopes = ["native_worktree"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("per_worktree_daemon_auto_starts_serves_cli_and_stops_cleanly", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Exercise automatic startup, a real CLI round trip and local shutdown."
                }
                impl.Verify {
                    verifier = impl.symbol("uds_accepts_json_bodies_above_the_default_axum_limit", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Submit a request exceeding the default Axum body limit to the UDS service."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_cli").operation("serve_workbench_http")) {
    obligations = [
        impl.Obligation("api") {
            property = "The HTTP router serves existing and prospective contracts and rejects contract escapes and UI symlink escapes."
            scopes = ["contracts_and_ui_files"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("http_router_serves_existing_and_prospective_edit_contracts", file = "crates/ael-cli/src/daemon/router.rs")
                    method = "cargo_test"
                    argument = "Parse contracts for an existing and a prospective file through the router."
                }
                impl.Verify {
                    verifier = impl.symbol("http_router_rejects_contract_paths_outside_the_workspace", file = "crates/ael-cli/src/daemon/router.rs")
                    method = "cargo_test"
                    argument = "Request an out-of-workspace contract and assert rejection."
                }
                impl.Verify {
                    verifier = impl.symbol("in_process_http_router_blocks_symlink_escape_under_ui_dir", file = "crates/ael-cli/src/daemon/router.rs")
                    method = "cargo_test"
                    argument = "Request a static file through an escaping UI symlink and require denial."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_engine").operation("project_context")) {
    obligations = [
        impl.Obligation("content") {
            property = "Both projections keep requested roots and governance. The fuller projection includes transitive footprints and bounded snippets."
            scopes = ["full_and_essential"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("context_projection_preserves_roots_and_invariants", file = "crates/ael-engine/tests/it/context_history_scan.rs")
                    method = "cargo_test"
                    argument = "Check roots, constraints and invariant keys for both projections."
                }
                impl.Verify {
                    verifier = impl.symbol("context_builds_transitive_footprints_snippets", file = "crates/ael-engine/tests/it/context_history_scan.rs")
                    method = "cargo_test"
                    argument = "Follow an operation into transitive reads and verify source snippet bounds."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_engine").operation("compare_revisions")) {
    obligations = [
        impl.Obligation("revisions") {
            property = "Git revision comparisons handle renamed entities, changed contract fields and lost label scopes."
            scopes = ["aliases_and_drift"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("diff_handles_renames_layer3_extra_fields_granularity_and_git_revisions", file = "crates/ael-engine/tests/it/drift_change_diff.rs")
                    method = "cargo_test"
                    argument = "Diff renamed entities and extra fields, including the revision-backed comparisons."
                }
                impl.Verify {
                    verifier = impl.symbol("label_partial_and_complete_deletion_drift_and_flow_scoping", file = "crates/ael-engine/tests/it/drift_change_diff.rs")
                    method = "cargo_test"
                    argument = "Delete one and then all labeled guards and assert the affected flow and drift."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_engine").operation("edit_contracts")) {
    obligations = [
        impl.Obligation("projection") {
            property = "Edit contracts resolve ownership before creation and keep operations, tests and forbidden subtrees scoped to the path."
            scopes = ["owned_and_prospective_paths"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("glob_ownership_resolves_prospective_ignored_and_directory_paths", file = "crates/ael-engine/tests/it/drift_change_diff.rs")
                    method = "cargo_test"
                    argument = "Project globs onto ignored, directory and prospective paths."
                }
                impl.Verify {
                    verifier = impl.symbol("contract_keeps_only_file_local_operations_and_verifiers", file = "crates/ael-engine/src/contract/tests.rs")
                    method = "cargo_test"
                    argument = "Check that a sibling file does not contribute its operations or verifiers."
                }
                impl.Verify {
                    verifier = impl.symbol("contract_forbid_reports_the_declared_subtree_once", file = "crates/ael-engine/src/contract/tests.rs")
                    method = "cargo_test"
                    argument = "Check the declared forbidden subtree and deduplication in the resulting contract."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_engine").operation("vet_boundaries")) {
    obligations = [
        impl.Obligation("edges") {
            property = "The vet report separates direct dependencies from transitive forbidden imports and pages scoped draft results."
            scopes = ["c_umbrella_and_draft"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("vet_distinguishes_c_direct_includes_from_transitive_while_preserving_forbids_parity", file = "crates/ael-engine/src/vet.rs")
                    method = "cargo_test"
                    argument = "Check exact agreements and the transitive failing edge before and after editing the spec."
                }
                impl.Verify {
                    verifier = impl.symbol("vet_supports_partial_draft_component_focus_and_section_paging", file = "crates/ael-engine/src/vet.rs")
                    method = "cargo_test"
                    argument = "Request a draft report for one component and assert focused sections and paging."
                }
            ]
        }
        impl.Obligation("waivers") {
            property = "A scoped active change affects the corresponding failing forbid in the vet report."
            scopes = ["active_change"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("vet_honors_active_change_waivers_on_failing_forbids", file = "crates/ael-engine/src/vet.rs")
                    method = "cargo_test"
                    argument = "Reconcile the changed workspace and inspect the remaining failing forbids."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_engine").operation("run_check")) {
    obligations = [
        impl.Obligation("protection") {
            property = "Committed checks and pinned critical sections survive attempts to hide or repin unauthorized changes."
            scopes = ["base_and_drift"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("base_protected_pin_handles_test_only_edits_fake_repin_stale_restore_and_removed_verifiers", file = "crates/ael-engine/tests/it/drift_change_diff.rs")
                    method = "cargo_test"
                    argument = "Change only a bound test, attempt a repin, restore stale content and remove bindings against a fixed base."
                }
                impl.Verify {
                    verifier = impl.symbol("guard_critical_section_drift_blocks_bypass_and_ignores_unrelated_edits", file = "crates/ael-engine/tests/it/session_and_security.rs")
                    method = "cargo_test"
                    argument = "Modify a labeled guard and compare the verdict with an unrelated edit."
                }
            ]
        }
        impl.Obligation("source") {
            property = "A cross-crate import that violates the architecture is reported with its declared edge."
            scopes = ["rust_crate_edges"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("cross_crate_rust_workspace_imports_trigger_arch_forbidden_dep_with_forbid_detail", file = "crates/ael-engine/tests/it/session_and_security.rs")
                    method = "cargo_test"
                    argument = "Compile a Rust workspace graph, index imports and inspect the forbidden dependency diagnostic."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_engine").operation("record_pins")) {
    obligations = [
        impl.Obligation("persistence") {
            property = "Pinning persists symbol and scope digests, and a read-only currency probe distinguishes missing, current and stale lockfiles."
            scopes = ["locked_symbols_and_labels"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("grounding_pin_end_to_end_drift_and_readonly_pinfile", file = "crates/ael-engine/tests/it/drift_change_diff.rs")
                    method = "cargo_test"
                    argument = "Inspect the pin-backed checks after signature and guard edits and verify protected pin behavior."
                }
                impl.Verify {
                    verifier = impl.symbol("pins_are_current_tracks_missing_current_and_stale_pinfile_without_writing", file = "crates/ael-engine/tests/it/session_and_security.rs")
                    method = "cargo_test"
                    argument = "Probe all three pin states and check the on-disk file is unchanged."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_kcl").operation("check_import_isolation")) {
    obligations = [
        impl.Obligation("imports") {
            property = "Extension boundaries, relative path bounds and the deterministic standard library allowlist govern KCL imports."
            scopes = ["extensions_and_standard_library"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("multilevel_extension_inheritance_and_root_import_isolation", file = "crates/ael-kcl/tests/it/compiler_pipeline.rs")
                    method = "cargo_test"
                    argument = "Exercise multilevel inheritance and a forbidden root import."
                }
                impl.Verify {
                    verifier = impl.symbol("resolve_internal_rejects_out_of_bounds_relative_imports", file = "crates/ael-kcl/src/isolation.rs")
                    method = "cargo_test"
                    argument = "Attempt an escaping relative import and require rejection."
                }
                impl.Verify {
                    verifier = impl.symbol("stdlib_allowlist_only_permits_pure_deterministic_packages", file = "crates/ael-kcl/src/isolation.rs")
                    method = "cargo_test"
                    argument = "Contrast permitted deterministic modules with forbidden standard packages."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_kcl").operation("extract_ontology_reference")) {
    obligations = [
        impl.Obligation("reference") {
            property = "The extracted reference includes documented schema fields, checks and aliases and renders deterministically."
            scopes = ["shipped_kcl_modules"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("extracts_all_modules_schemas_fields_checks_and_type_aliases_with_non_empty_docs", file = "crates/ael-kcl/tests/it/schema_doc.rs")
                    method = "cargo_test"
                    argument = "Verify the structured module inventory and documentation fields."
                }
                impl.Verify {
                    verifier = impl.symbol("render_markdown_is_deterministic_and_free_of_broken_placeholders", file = "crates/ael-kcl/tests/it/schema_doc.rs")
                    method = "cargo_test"
                    argument = "Render the reference twice and check equality and placeholder removal."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_kcl").operation("load_workspace")) {
    obligations = [
        impl.Obligation("passes") {
            property = "The compiler separates live and change bundles, respects manifest ignores and preserves useful schema failure locations."
            scopes = ["live_extensions_and_changes"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("three_pass_compiler_isolates_changes_ext_dir_and_manifest_ignores", file = "crates/ael-kcl/tests/it/compiler_pipeline.rs")
                    method = "cargo_test"
                    argument = "Inspect loaded live entities, extension declarations, changes and ignores in the three-pass fixture."
                }
                impl.Verify {
                    verifier = impl.symbol("kcl_schema_error_isolates_directory_preserves_spans_and_suppresses_cascade", file = "crates/ael-kcl/tests/it/compiler_pipeline.rs")
                    method = "cargo_test"
                    argument = "Check the failed directory and locations without reporting cascaded failures."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_kcl").operation("materialize_embedded_ontology")) {
    obligations = [
        impl.Obligation("gen") {
            property = "Generation prunes planted content, rejects escaping links and tolerates concurrent compilation of one fixture."
            scopes = ["shared_directory_and_symlinks"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("concurrent_compiles_of_same_ael_dir_do_not_collide_in_gen", file = "crates/ael-kcl/tests/it/compiler_pipeline.rs")
                    method = "cargo_test"
                    argument = "Run simultaneous compilers against one disposable directory and check for collisions."
                }
                impl.Verify {
                    verifier = impl.symbol("planted_files_in_gen_dir_are_pruned_and_never_compiled", file = "crates/ael-kcl/tests/it/compiler_pipeline.rs")
                    method = "cargo_test"
                    argument = "Place a foreign module in generated content and inspect the clean result."
                }
                impl.Verify {
                    verifier = impl.symbol("symlinked_gen_dir_and_gen_subdirs_are_rejected_without_writing_outside", file = "crates/ael-kcl/tests/it/compiler_pipeline.rs")
                    method = "cargo_test"
                    argument = "Probe links at both directory levels and check that external paths are untouched."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_model").operation("apply_change_waivers")) {
    obligations = [
        impl.Obligation("scope") {
            property = "Waivers require explicit rule slugs, apply to matching scopes and cannot waive pin drift."
            scopes = ["explicit_rules"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("waiver_rule_is_strict_explicit_slug_only", file = "crates/ael-model/src/tests.rs")
                    method = "cargo_test"
                    argument = "Parse valid and invalid waiver forms and inspect admission."
                }
                impl.Verify {
                    verifier = impl.symbol("challenged_assumptions_and_apply_waivers", file = "crates/ael-model/src/tests.rs")
                    method = "cargo_test"
                    argument = "Check the applied waiver and challenged assumptions in the model fixture."
                }
                impl.Verify {
                    verifier = impl.symbol("pin_drift_rules_are_non_waivable_and_guidance_never_suggests_waivers", file = "crates/ael-model/src/tests.rs")
                    method = "cargo_test"
                    argument = "Check rule metadata and guidance for protected drift diagnostics."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_model").operation("build_and_check_graph")) {
    obligations = [
        impl.Obligation("static_rules") {
            property = "Graph checks diagnose the fixture architecture, invariant coverage and security flow violations with the expected visibility propagation."
            scopes = ["architecture_and_security"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("arch_forbids_effects_and_invariant_coverage_cases", file = "crates/ael-model/src/tests.rs")
                    method = "cargo_test"
                    argument = "Exercise forbidden edges, effects and missing invariant coverage on constructed graphs."
                }
                impl.Verify {
                    verifier = impl.symbol("security_taint_cases", file = "crates/ael-model/src/tests.rs")
                    method = "cargo_test"
                    argument = "Compare tainted, sanitized and blocked flow cases."
                }
                impl.Verify {
                    verifier = impl.symbol("visibility_propagation_cases", file = "crates/ael-model/src/tests.rs")
                    method = "cargo_test"
                    argument = "Assert visibility propagation on the configured fixture edges."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_model").operation("diff_graphs")) {
    obligations = [
        impl.Obligation("semantics") {
            property = "Graph differences separate text review from structural weakening, classify bound changes and honor tested renames."
            scopes = ["text_bounds_and_aliases"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("statement_edits_route_to_contract_text_changes_while_structural_weakening_breaks", file = "crates/ael-model/src/tests.rs")
                    method = "cargo_test"
                    argument = "Compare statement-only edits with an actual contract weakening."
                }
                impl.Verify {
                    verifier = impl.symbol("diff_bounds_loosening_and_tightening", file = "crates/ael-model/src/tests.rs")
                    method = "cargo_test"
                    argument = "Change the bound in each direction and inspect breaking classifications."
                }
                impl.Verify {
                    verifier = impl.symbol("diff_renames_deprecations_and_security_axis_breaking_cases", file = "crates/ael-model/src/tests.rs")
                    method = "cargo_test"
                    argument = "Compare renamed, deprecated and security-relevant graph elements."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_wasm").operation("compile_bundle")) {
    obligations = [
        impl.Obligation("spec_inventory") {
            property = "A spec-only compilation lists declared cases and critical gaps but cannot award support or claim to have resolved source verifiers."
            scopes = ["isolated_self_spec"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("wasm_bundle_compiles_repo_self_model_cleanly", file = "crates/ael-wasm/src/snapshot.rs")
                    method = "cargo_test"
                    argument = "Copy only the self spec into a disposable directory. Require a populated inventory with zero observations, zero resolved verifiers and a failing gate."
                }
                impl.Verify {
                    verifier = impl.file("scripts/assurance/compiler.mjs")
                    method = "node_test"
                    argument = "Run the release WASI module and check the same zero-support boundary through the browser endpoint adapter."
                }
            ]
        }
        impl.Obligation("bundle") {
            property = "The fixture bundle projects schema-valid reports and the browser host resolves the real self workspace from WASI output."
            scopes = ["portable_workspaces"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("wasm_bundle_matches_every_registered_workbench_schema", file = "crates/ael-wasm/src/snapshot.rs")
                    method = "cargo_test"
                    argument = "Validate representative graph, context, contract and file reports with the registry."
                }
                impl.Verify {
                    verifier = impl.file("scripts/assurance/compiler.mjs")
                    method = "node_test"
                    argument = "Parse the release artifact result and exercise browser-side endpoint resolution."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_wasm").operation("reject_kcl_wasm_plugin")) {
    obligations = [
        impl.Obligation("ffi") {
            property = "The exported WASI plugin hook returns the disabled-plugin payload for empty and populated requests without a host callback."
            scopes = ["empty_and_nonempty_calls"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/wasm-plugin.mjs")
                    method = "node_test"
                    argument = "Invoke the exported symbol directly on the real module, decode returned memory and reject any host import call."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("npm_launcher").operation("launch_platform_binary")) {
    obligations = [
        impl.Obligation("dispatch") {
            property = "The selected host binary receives the arguments and propagates exit and termination. A missing package is diagnosed."
            scopes = ["current_npm_host"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/npm-packages.mjs")
                    method = "node_test"
                    argument = "Stage all platform packages with executable probes and exercise host selection, arguments, absence and termination."
                }
                impl.Verify {
                    verifier = impl.file("scripts/assurance/npm-signals.mjs")
                    method = "node_test"
                    argument = "Observe exit status and termination of the wrapper and spawned probe."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("delivery").operation("stage_npm_release_packages")) {
    obligations = [
        impl.Obligation("staging") {
            property = "Staging prepares the platform packages with pinned version metadata and publishable documentation."
            scopes = ["four_platform_fixtures"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/npm-packages.mjs")
                    method = "node_test"
                    argument = "Inspect the staged manifests, executable layout, README links and license files in an isolated release tree."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ui_tooling").operation("export_static_demo")) {
    obligations = [
        impl.Obligation("snapshot") {
            property = "Exported graph, check and entity data retain relative links, exclude host paths and render without calling a live API."
            scopes = ["disposable_repo"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/page-paths.mjs")
                    method = "node_test"
                    argument = "Export known absolute path canaries and inspect every produced JSON file."
                }
                impl.Verify {
                    verifier = impl.file("scripts/assurance/workbench.mjs")
                    method = "node_test"
                    argument = "Open the fresh static export in Chromium and require its component with no API requests."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ui_tooling").operation("generate_zod_schemas")) {
    obligations = [
        impl.Obligation("generation") {
            property = "Generating the two schema artifacts from the current CLI reproduces the checked-in bytes."
            scopes = ["live_native_cli"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/schema.mjs")
                    method = "node_test"
                    argument = "Run the actual generator in memory and compare both outputs to disk, including rule option parity."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("workspace_data").operation("fetch_workbench_query")) {
    obligations = [
        impl.Obligation("transport") {
            property = "Map queries resolve via local API, exported JSON and a compiled GitHub workspace without a live API fallback in static mode."
            scopes = ["live_export_and_github"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/workbench.mjs")
                    method = "node_test"
                    argument = "Record the URLs and assert that each route renders its specific component, including the remote-only key."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("atlas").operation("layout_system_map")) {
    obligations = [
        impl.Obligation("layout") {
            property = "Projection preserves the fixture entities and layout routes edges orthogonally with deterministic placement on reordered input."
            scopes = ["self_and_atlas_fixtures"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/atlas.mjs")
                    method = "node_test"
                    argument = "Require the entity partition, system edge, layout validity, input order and fallback routing assertions in both Vitest files."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("workspace_data").operation("load_github_workspace")) {
    obligations = [
        impl.Obligation("download") {
            property = "A pinned two-file remote spec produces a rendered component via one WASI worker, excluding the unrelated source blob."
            scopes = ["pinned_tree"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/workbench.mjs")
                    method = "node_test"
                    argument = "Fulfill only the pinned GitHub tree and two raw spec responses, then assert the exact remote requests, worker and rendered key."
                }
            ]
        }
    ]
}
