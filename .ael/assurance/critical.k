import ael.impl
import ael.ref

# Maintain the observation boundary beside each assertion. Older structural anchors stay pinned.

impl.Bind(ref.invariant("context_projection_preserves_roots_and_invariants")) {
    obligations = [
        impl.Obligation("roots") {
            critical = True
            property = "Requested roots, constraints and invariants survive projection."
            scopes = ["full_and_essential"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("context_projection_preserves_roots_and_invariants", file = "crates/ael-engine/tests/it/context_history_scan.rs")
                    method = "cargo_test"
                    argument = "Compare projected keys with both requested roots and their governing invariant and constraint."
                }
                impl.Verify {
                    verifier = impl.symbol("hub_context_skips_uses_peer_internals_and_protects_root_owned_states", file = "crates/ael-engine/tests/it/context_history_scan.rs")
                    method = "cargo_test"
                    argument = "Check that a hub keeps root-owned states without disclosing peer internals."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("daemon_runtime_dir_isolation")) {
    obligations = [
        impl.Obligation("permissions") {
            property = "Without XDG_RUNTIME_DIR the socket lives under a UID-named parent and a private worktree directory."
            scopes = ["unix_tmp_fallback"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("runtime_dir_uses_uid_scoped_tmp_fallback_with_0700_permissions", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Start the daemon under a temporary directory, read the actual socket path and assert mode 0700 on both directories."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("hook_state_and_config_safety")) {
    obligations = [
        impl.Obligation("session") {
            property = "A worktree alias cannot become the persistent session directory."
            scopes = ["symlink_alias"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("hook_state_rejects_worktree_through_symlink", file = "crates/ael-cli/src/hook.rs")
                    method = "cargo_test"
                    argument = "Redirect the session path through a symlink and assert no file is created inside the checkout."
                }
            ]
        }
        impl.Obligation("installation") {
            property = "Installation leaves an external Git hooks directory intact."
            scopes = ["shared_hooks_path"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("hooks_path_outside_the_repository_is_left_intact", file = "crates/ael-cli/tests/hook_safety.rs")
                    method = "cargo_test"
                    argument = "Point core.hooksPath outside the repository and compare the existing hook bytes after setup."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("http_localhost_and_path_guard")) {
    obligations = [
        impl.Obligation("request") {
            property = "The local API rejects untrusted Host headers and POST requests."
            scopes = ["loopback_http"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("http_serve_rejects_untrusted_hosts", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Compare valid IPv4, IPv6 and localhost requests with malformed and unrelated hosts."
                }
                impl.Verify {
                    verifier = impl.symbol("ael_ui_http_api_serves_reports_relativizes_paths_and_enforces_boundaries", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Assert GET responses and a 405 for POST, then exercise a source path outside the workspace."
                }
            ]
        }
        impl.Obligation("paths") {
            property = "Contract and UI reads cannot follow paths outside their respective roots."
            scopes = ["contract_and_static_files"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("http_router_rejects_contract_paths_outside_the_workspace", file = "crates/ael-cli/src/daemon/router.rs")
                    method = "cargo_test"
                    argument = "Reject both parent traversal and a symlinked directory in a prospective file path."
                }
                impl.Verify {
                    verifier = impl.symbol("in_process_http_router_blocks_symlink_escape_under_ui_dir", file = "crates/ael-cli/src/daemon/router.rs")
                    method = "cargo_test"
                    argument = "Compare a valid UI asset with a symlink escape and ensure the latter returns 403 without its contents."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("import_resolution_confined_to_repo")) {
    obligations = [
        impl.Obligation("resolution") {
            property = "Parent imports resolve up to the repository root and stop above it."
            scopes = ["ts_c_python"]
            requires = [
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
        impl.Obligation("members") {
            property = "Rust crate-relative imports stay in the requesting package."
            scopes = ["cargo_workspace"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("cargo_workspace_crate_isolation_and_cross_crate_imports", file = "crates/ael-lang-rust/tests/cargo.rs")
                    method = "cargo_test"
                    argument = "Resolve identical module paths from adjacent Cargo workspace members and compare target files."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("kcl_gen_and_cache_symlink_safety")) {
    obligations = [
        impl.Obligation("inputs") {
            property = "The compiler rejects symlinks in the authored and generated trees."
            scopes = ["unix_symlinks"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("symlinked_gen_dir_and_gen_subdirs_are_rejected_without_writing_outside", file = "crates/ael-kcl/tests/it/compiler_pipeline.rs")
                    method = "cargo_test"
                    argument = "Place symlinks at the generated root and nested directories and check that outside files remain unchanged."
                }
                impl.Verify {
                    verifier = impl.symbol("symlinked_kcl_file_inside_ael_dir_is_rejected", file = "crates/ael-kcl/tests/it/compiler_pipeline.rs")
                    method = "cargo_test"
                    argument = "Load a linked KCL input and require a symlink error."
                }
                impl.Verify {
                    verifier = impl.symbol("warm_engine_spec_cache_invalidates_when_symlink_planted_in_ael", file = "crates/ael-engine/tests/it/session_and_security.rs")
                    method = "cargo_test"
                    argument = "Add a symlink after warming the engine and require the previously usable snapshot to be invalidated."
                }
            ]
        }
        impl.Obligation("pruning") {
            property = "Unexpected generated package files cannot affect the compiled graph."
            scopes = ["generated_package"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("planted_files_in_gen_dir_are_pruned_and_never_compiled", file = "crates/ael-kcl/tests/it/compiler_pipeline.rs")
                    method = "cargo_test"
                    argument = "Plant a KCL entity, reload the workspace and compare the graph and remaining files."
                }
            ]
        }
        impl.Obligation("cache") {
            property = "A cached compilation tracks authored files, manifests and local dependencies."
            scopes = ["local_dependency"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("cache_invalidates_on_sources_manifests_and_local_dependencies", file = "crates/ael-kcl/tests/it/compile_cache.rs")
                    method = "cargo_test"
                    argument = "Change each input and compare cache entries and compiled output with uncached results."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("kcl_import_isolation")) {
    obligations = [
        impl.Obligation("rejections") {
            property = "The importer diagnoses forbidden cross-subsystem, change and escaping imports."
            scopes = ["root_sibling_change_parent"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("multilevel_extension_inheritance_and_root_import_isolation", file = "crates/ael-kcl/tests/it/compiler_pipeline.rs")
                    method = "cargo_test"
                    argument = "Check root-to-subsystem rejection alongside valid multi-level extensions."
                }
                impl.Verify {
                    verifier = impl.symbol("compiler_diagnostics_and_rejections", file = "crates/ael-kcl/tests/it/compiler_pipeline.rs")
                    method = "cargo_test"
                    argument = "Require typed import-isolation diagnostics for sibling, change and parent escapes."
                }
                impl.Verify {
                    verifier = impl.symbol("resolve_internal_rejects_out_of_bounds_relative_imports", file = "crates/ael-kcl/src/isolation.rs")
                    method = "cargo_test"
                    argument = "Probe relative resolution at the workspace boundary."
                }
            ]
        }
        impl.Obligation("allowlist") {
            property = "Allowed extensions and deterministic math imports continue to compile."
            scopes = ["extensions_and_math"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("ext_and_stdlib_imports_are_permitted", file = "crates/ael-kcl/tests/it/compiler_pipeline.rs")
                    method = "cargo_test"
                    argument = "Instantiate extended entities with math imported and compare the resulting graph."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("kcl_plugins_disabled_in_wasm")) {
    obligations = [
        impl.Obligation("refusal") {
            property = "Empty and populated plugin calls return a structured refusal without host execution."
            scopes = ["wasip1_release"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/wasm-plugin.mjs")
                    method = "node_test"
                    argument = "Instantiate the release module with throwing host imports and decode both C-string responses."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("non_waivable_trust_rules")) {
    obligations = [
        impl.Obligation("waivers") {
            property = "Pin drift cannot be waived in check or diff and waiver selectors must be explicit."
            scopes = ["lock_drift"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("pin_drift_rules_are_non_waivable_and_guidance_never_suggests_waivers", file = "crates/ael-model/src/tests.rs")
                    method = "cargo_test"
                    argument = "Check the pin rules and ensure their guidance never recommends a waiver."
                }
                impl.Verify {
                    verifier = impl.symbol("non_waivable_pin_waiver_fails_check_and_diff_while_waivable_drift_waiver_applies_in_both", file = "crates/ael-cli/src/render/tests/diff.rs")
                    method = "cargo_test"
                    argument = "Compare check and diff with an invalid pin waiver and a valid scoped drift waiver."
                }
                impl.Verify {
                    verifier = impl.symbol("waiver_rule_is_strict_explicit_slug_only", file = "crates/ael-model/src/tests.rs")
                    method = "cargo_test"
                    argument = "Compare explicit rule slugs with wildcard and unknown selectors."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("npm_wrapper_signal_and_exit_fidelity")) {
    obligations = [
        impl.Obligation("process") {
            property = "The wrapper preserves native exit codes and propagates termination to both processes."
            scopes = ["native_child"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/npm-signals.mjs")
                    method = "node_test"
                    argument = "Run a disposable native child for exits 0, 1, 2, 3 and 37 and SIGINT, SIGTERM and SIGHUP. Check that no child survives."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("readonly_spec_fail_closed")) {
    obligations = [
        impl.Obligation("baseline") {
            property = "Changes to a committed spec block ordinary checks even with invalid inputs or hidden index entries."
            scopes = ["tracked_and_untracked"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("a_spec_change_that_cannot_load_blocks_the_check_until_accepted", file = "crates/ael-engine/tests/it/session_and_security.rs")
                    method = "cargo_test"
                    argument = "Break the manifest and require ReadonlySpecBlocked before compilation."
                }
                impl.Verify {
                    verifier = impl.symbol("readonly_spec_cannot_be_bypassed_by_git_index_flags_or_untracked_config", file = "crates/ael-engine/tests/it/session_and_security.rs")
                    method = "cargo_test"
                    argument = "Exercise Git index flags and configuration changes against a known clean baseline."
                }
                impl.Verify {
                    verifier = impl.symbol("spec_changes_against_a_base_with_ael_need_acceptance", file = "crates/ael-engine/tests/it/session_and_security.rs")
                    method = "cargo_test"
                    argument = "Edit, add and remove files and compare unaccepted changes with the base."
                }
            ]
        }
        impl.Obligation("isolation") {
            property = "Accepting a spec edit preserves unrelated failures."
            scopes = ["other_errors"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("accepting_a_spec_change_downgrades_nothing_else", file = "crates/ael-engine/tests/it/session_and_security.rs")
                    method = "cargo_test"
                    argument = "Compare diagnostics with only the read-only rule removed and require the other error to survive."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("semantic_diff_separates_breaking_from_prose")) {
    obligations = [
        impl.Obligation("classification") {
            property = "Text changes reach review while weakened structure and security contracts break compatibility."
            scopes = ["prose_and_structure"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("diff_renames_deprecations_and_security_axis_breaking_cases", file = "crates/ael-model/src/tests.rs")
                    method = "cargo_test"
                    argument = "Exercise rename, deprecation and security-axis cases and compare structured diff fields."
                }
                impl.Verify {
                    verifier = impl.symbol("statement_edits_route_to_contract_text_changes_while_structural_weakening_breaks", file = "crates/ael-model/src/tests.rs")
                    method = "cargo_test"
                    argument = "Compare statement-only edits with scope narrowing and changes to structural fields."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("spec_fs_symlink_containment")) {
    obligations = [
        impl.Obligation("containment") {
            property = "Spec reads and writes reject symlinks, FIFOs and directory traversal in the tested paths."
            scopes = ["unix_filesystem"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("read_pins_rejects_symlinked_ael_dir_and_pinfile", file = "crates/ael-engine/tests/it/drift_change_diff.rs")
                    method = "cargo_test"
                    argument = "Read a pin through a linked spec directory or final file and require a rejection."
                }
                impl.Verify {
                    verifier = impl.symbol("spec_dir_rejects_symlinked_ael_dir_and_fifo_target", file = "crates/ael-engine/tests/it/session_and_security.rs")
                    method = "cargo_test"
                    argument = "Check a symlinked root and a FIFO target through the public spec directory API."
                }
                impl.Verify {
                    verifier = impl.symbol("spec_fs_containment_and_spec_mutations", file = "crates/ael-engine/tests/it/session_and_security.rs")
                    method = "cargo_test"
                    argument = "Reject invalid relative paths and compare the external file before and after rejected writes and deletes."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("staged_index_hook_enforcement")) {
    obligations = [
        impl.Obligation("index") {
            property = "The pre-commit verdict follows the staged files, including when filters or the worktree disagree."
            scopes = ["divergent_worktree"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("checkout_filters_cannot_hide_a_staged_violation", file = "crates/ael-cli/tests/hook_safety.rs")
                    method = "cargo_test"
                    argument = "Install a checkout filter and require the original staged violation to block the commit."
                }
                impl.Verify {
                    verifier = impl.symbol("commit_accepts_clean_index_with_unstaged_violation", file = "crates/ael-cli/tests/hook_safety.rs")
                    method = "cargo_test"
                    argument = "Leave a violation unstaged and require the clean staged snapshot to commit."
                }
                impl.Verify {
                    verifier = impl.symbol("commit_rejects_staged_violation_with_clean_worktree", file = "crates/ael-cli/tests/hook_safety.rs")
                    method = "cargo_test"
                    argument = "Restore a clean worktree and require a staged violation to leave HEAD unchanged."
                }
            ]
        }
        impl.Obligation("edges") {
            property = "First commits and accepted spec edits still enforce independent errors."
            scopes = ["initial_and_spec_commit"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("accepting_a_spec_commit_still_blocks_other_errors", file = "crates/ael-cli/tests/hook_safety.rs")
                    method = "cargo_test"
                    argument = "Exercise an accepted spec change alongside a staged violation and require the commit to fail."
                }
                impl.Verify {
                    verifier = impl.symbol("first_commit_checks_staged_sources_and_cleans_up_an_empty_index", file = "crates/ael-cli/tests/hook_safety.rs")
                    method = "cargo_test"
                    argument = "Probe the empty and first-commit index paths and check cleanup of the temporary snapshot."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("static_demo_host_path_redaction")) {
    obligations = [
        impl.Obligation("redaction") {
            property = "Pages preserves repository-relative links and redacts absolute host paths in exported data."
            scopes = ["public_snapshot"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/page-paths.mjs")
                    method = "node_test"
                    argument = "Export a disposable real workspace containing path canaries. Inspect the compiled statement and every JSON response."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("structural_hash_ignores_formatting_catches_tokens")) {
    obligations = [
        impl.Obligation("hashes") {
            property = "Formatting-only edits keep structural hashes while semantic token edits change them."
            scopes = ["symbols_and_labels"]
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
                    verifier = impl.symbol("c_body_hash_tracks_tokens", file = "crates/ael-lang-c/tests/c.rs")
                    method = "cargo_test"
                    argument = "Compare C body hashes across comment, whitespace and semantic token edits."
                }
            ]
        }
    ]
}
