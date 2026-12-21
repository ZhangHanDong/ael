import ael.impl
import ael.ref

# Each argument identifies the observable result that supports this scope.

impl.Bind(ref.invariant("cli_exit_code_table_parity")) {
    obligations = [
        impl.Obligation("legend") {
            property = "The CLI command tree passes its debug assertions and the help text describes every entry in the exit table."
            scopes = ["clap_help"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("clap_definition_passes_debug_assert", file = "crates/ael-cli/src/main.rs")
                    method = "cargo_test"
                    argument = "Run the debug assertions on the full Clap definition."
                }
                impl.Verify {
                    verifier = impl.symbol("exit_code_table_is_the_help_text", file = "crates/ael-cli/src/main.rs")
                    method = "cargo_test"
                    argument = "Find the exit legend and each defined meaning in the rendered help."
                }
            ]
        }
        impl.Obligation("dispatch") {
            property = "Clean checks, failed checks, unknown topics, refused spec edits, mixed batches and internal errors produce 0, 1, 2, 3, 4 and 70 respectively."
            scopes = ["process_status"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("check_spec_change_exit_codes_and_acceptance", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Run clean, signature-drift and protected-spec checks and assert their process statuses."
                }
                impl.Verify {
                    verifier = impl.symbol("doc_check_is_an_unknown_topic", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Request a removed topic and require invalid input status 2."
                }
                impl.Verify {
                    verifier = impl.symbol("contract_batch_stderr_names_first_three_failures", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Mix a valid path with escapes and require partial failure status 4."
                }
                impl.Verify {
                    verifier = impl.symbol("check_internal_error_uses_software_exit_code", file = "crates/ael-cli/tests/cli_e2e.rs")
                    method = "cargo_test"
                    argument = "Pass a missing root and require internal failure status 70."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("closed_derived_wire_schemas")) {
    obligations = [
        impl.Obligation("registry") {
            property = "Registered report objects are closed and workspace sources contain no manual schema implementations."
            scopes = ["workspace_rust"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("registry_exposes_all_registered_schemas_as_closed_objects", file = "crates/ael-engine/src/schema.rs")
                    method = "cargo_test"
                    argument = "Walk every registered document and check its object constraints."
                }
                impl.Verify {
                    verifier = impl.symbol("workspace_sources_contain_no_hand_written_schema_impls", file = "crates/ael-langs/tests/it/schema_guard.rs")
                    method = "cargo_test"
                    argument = "Scan workspace Rust sources for hand-written schema implementations."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("deterministic_model_evaluation")) {
    obligations = [
        impl.Obligation("order") {
            property = "Reversing insertion order leaves the tested taint result unchanged, and self-comparison yields no change."
            scopes = ["taint_and_diff"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("diff_self_is_empty_and_taint_is_insertion_order_independent", file = "crates/ael-model/src/tests.rs")
                    method = "cargo_test"
                    argument = "Compare taint under alternate insertion orders and assert that the self-diff is empty."
                }
            ]
        }
        impl.Obligation("diamonds") {
            property = "The diamond fixtures bound taint traversal and compute reachability through shared or cyclic paths."
            scopes = ["acyclic_and_cyclic"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("flow_taint_memoization_bounds_for_acyclic_and_cyclic_diamonds", file = "crates/ael-model/src/tests.rs")
                    method = "cargo_test"
                    argument = "Measure the traversal bound with a shared subgraph and again with a back edge."
                }
                impl.Verify {
                    verifier = impl.symbol("transitive_closure_handles_diamonds_and_cycles", file = "crates/ael-model/src/tests.rs")
                    method = "cargo_test"
                    argument = "Compare transitive closure membership with expected reachable nodes."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("deterministic_parallel_ast_indexing")) {
    obligations = [
        impl.Obligation("merge") {
            property = "Tree-sitter indexing preserves production spans, label hashes and ignored test posting order across thread counts."
            scopes = ["one_two_four_threads"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("parallel_index_preserves_order_labels_hashes_and_test_postings", file = "crates/ael-langs/tests/assurance.rs")
                    method = "cargo_test"
                    argument = "Index 64 reverse-created files using one, two and four threads and compare unsorted public spans and lookup results."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("kcl_bounded_eval_timeout")) {
    obligations = [
        impl.Obligation("deadline") {
            property = "Both a saturated admission queue and a slow evaluation yield the typed compiler timeout."
            scopes = ["native_queued_and_running"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("eight_active_compilers_block_a_ninth_until_release", file = "crates/ael-kcl/tests/assurance.rs")
                    method = "cargo_test"
                    argument = "Hold eight native calls at manifest reads, check the ninth timeout and retry after all slots are released."
                }
                impl.Verify {
                    verifier = impl.symbol("slow_kcl_evaluation_returns_a_compile_timeout", file = "crates/ael-kcl/tests/it/compiler_pipeline.rs")
                    method = "cargo_test"
                    argument = "Run a slow KCL expression with a small nonzero budget and inspect the error type."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("layer_firewall_and_sync_core")) {
    obligations = [
        impl.Obligation("direct_edges") {
            property = "Direct production dependencies follow the declared crate layers and confine KCL, Tree-sitter and async framework dependencies to their owners."
            scopes = ["production_manifests"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/platform.mjs")
                    method = "node_test"
                    argument = "Compare canonical Cargo metadata edges for all production packages, including target-specific dependencies."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("lazy_wasm_worker_loading")) {
    obligations = [
        impl.Obligation("lazy") {
            property = "The local and exported maps open with no WASI worker or module download. The pinned GitHub map starts one worker and loads one module."
            scopes = ["chromium_live_static_github"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/workbench.mjs")
                    method = "node_test"
                    argument = "Record requests and worker creation in Chromium while loading distinct local, static and remote component keys."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("ontology_rust_parity")) {
    obligations = [
        impl.Obligation("definitions") {
            property = "Embedded schema files match disk, model variants agree with KCL declarations, and module reference data includes docs."
            scopes = ["built_in_ontology"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("embedded_ontology_and_pack_files_match_disk", file = "crates/ael-kcl/tests/it/ontology_parity.rs")
                    method = "cargo_test"
                    argument = "Compare embedded ontology and security pack bytes to their source files."
                }
                impl.Verify {
                    verifier = impl.symbol("all_13_entity_schemas_overlays_and_helpers_match_ael_model", file = "crates/ael-kcl/tests/it/ontology_parity.rs")
                    method = "cargo_test"
                    argument = "Compare entity definitions and overlay fields with Rust model members."
                }
                impl.Verify {
                    verifier = impl.symbol("all_ontology_string_unions_match_ael_model_enums", file = "crates/ael-kcl/tests/it/ontology_parity.rs")
                    method = "cargo_test"
                    argument = "Compare string union alternatives with the corresponding Rust enum variants."
                }
                impl.Verify {
                    verifier = impl.symbol("extracts_all_modules_schemas_fields_checks_and_type_aliases_with_non_empty_docs", file = "crates/ael-kcl/tests/it/schema_doc.rs")
                    method = "cargo_test"
                    argument = "Parse embedded modules and check schema, field and alias documentation."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("split_cache_staleness_isolation")) {
    obligations = [
        impl.Obligation("layers") {
            property = "A warm session reloads changed layers, detects newly planted spec symlinks and follows manifest-only module changes."
            scopes = ["warm_session"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("split_invalidation_reloads_only_stale_layers", file = "crates/ael-engine/tests/it/session_and_security.rs")
                    method = "cargo_test"
                    argument = "Observe reload counters before and after isolated source and specification edits."
                }
                impl.Verify {
                    verifier = impl.symbol("warm_engine_spec_cache_invalidates_when_symlink_planted_in_ael", file = "crates/ael-engine/tests/it/session_and_security.rs")
                    method = "cargo_test"
                    argument = "Plant a spec symlink after a warm read and require a new error."
                }
                impl.Verify {
                    verifier = impl.symbol("manifest_only_esm_change_invalidates_warm_engine_and_fails_revision_diff", file = "crates/ael-engine/tests/it/drift_change_diff.rs")
                    method = "cargo_test"
                    argument = "Change only the module manifest and compare the warm verdict and revision diff."
                }
            ]
        }
        impl.Obligation("refs") {
            property = "Revision reads follow moved non-HEAD references."
            scopes = ["branches_and_tags"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("git_rev_cache_retargets_moved_non_head_branch_and_tags", file = "crates/ael-engine/tests/it/session_and_security.rs")
                    method = "cargo_test"
                    argument = "Move a cached branch and tag and observe the new comparison."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("strict_zod_schema_parity")) {
    verifiers = [impl.file("scripts/assurance/suites.mjs")]
    obligations = [
        impl.Obligation("codegen") {
            property = "Checked-in JSON and TypeScript schemas match live CLI output, rule options match the rule registry and the UI rejects extra keys."
            scopes = ["live_ui_fixtures"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/schema.mjs")
                    method = "node_test"
                    argument = "Require each named Vitest assertion to pass against newly captured reports and regenerated artifacts."
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("wasm_bundle_schema_parity")) {
    obligations = [
        impl.Obligation("reports") {
            property = "The fixture bundle satisfies the registered wire schemas and the actual WASI self bundle passes strict UI parsing."
            scopes = ["native_fixture_and_wasi_self"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("wasm_bundle_matches_every_registered_workbench_schema", file = "crates/ael-wasm/src/snapshot.rs")
                    method = "cargo_test"
                    argument = "Check the projected fixture reports against their registered schemas."
                }
                impl.Verify {
                    verifier = impl.file("scripts/assurance/compiler.mjs")
                    method = "node_test"
                    argument = "Execute the release module against the self spec and require the browser WASI case to run without skips."
                }
            ]
        }
    ]
}

impl.Bind(ref.measure("kcl_compiler_concurrency_cap")) {
    obligations = [
        impl.Obligation("capacity") {
            property = "Eight native workers are admitted concurrently. A ninth request to a missing workspace times out while they remain busy and reaches discovery after release."
            scopes = ["eight_busy_readers"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("eight_active_compilers_block_a_ninth_until_release", file = "crates/ael-kcl/tests/assurance.rs")
                    method = "cargo_test"
                    argument = "A nonblocking writer can connect only after each worker reaches its FIFO reader. Probe admission before and after releasing all eight."
                }
            ]
        }
    ]
}
