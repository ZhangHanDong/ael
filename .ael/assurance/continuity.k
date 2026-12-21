import ael.impl
import ael.ref

# The two perspectives use the host's navigation and controls. Snapshot parsing stays in reader.
impl.Bind(ref.component("workbench")) {code = [impl.glob("ui/src/delivery/**")]}

impl.Bind(ref.interface("workspace_format")) {
    code = [
        impl.symbol("ONTOLOGY_FILES", file = "crates/ael-kcl/src/codegen.rs")
        impl.symbol("PACK_FILES", file = "crates/ael-kcl/src/codegen.rs")
    ]
}

impl.Bind(ref.interface("pin_format")) {
    code = [
        impl.symbol("Pinfile", file = "crates/ael-model/src/pin.rs")
    ]
}

impl.Bind(ref.interface("workbench_json_schema_registry")) {
    code = [
        impl.symbol("schema_registry", file = "crates/ael-engine/src/schema.rs")
    ]
    verifiers = [
        impl.symbol("workspace_sources_contain_no_hand_written_schema_impls", file = "crates/ael-langs/tests/it/schema_guard.rs")
    ]
}

impl.Bind(ref.interface("workbench_wasm_bundle")) {
    code = [
        impl.symbol("WorkbenchBundle", file = "crates/ael-wasm/src/snapshot.rs")
    ]
    verifiers = [
        impl.symbol("wasm_bundle_compiles_repo_self_model_cleanly", file = "crates/ael-wasm/src/snapshot.rs")
        impl.symbol("wasm_bundle_matches_every_registered_workbench_schema", file = "crates/ael-wasm/src/snapshot.rs")
    ]
}

impl.Bind(ref.invariant("daemon_runtime_dir_isolation")) {
    verifiers = [
        impl.symbol("uds_accepts_json_bodies_above_the_default_axum_limit", file = "crates/ael-cli/tests/cli_e2e.rs")
    ]
}

impl.Bind(ref.invariant("deterministic_parallel_ast_indexing")) {
    verifiers = [
        impl.symbol("verification_index_and_scoped_labels_work_across_ignored_paths", file = "crates/ael-langs/tests/ast_suite.rs")
    ]
}

impl.Bind(ref.invariant("kcl_plugins_disabled_in_wasm")) {
    verifiers = [
        impl.file("ui/src/ael/wasm.test.ts")
    ]
}

impl.Bind(ref.invariant("lazy_wasm_worker_loading")) {
    verifiers = [
        impl.file("ui/src/ael/wasm.test.ts")
    ]
}

impl.Bind(ref.invariant("npm_wrapper_signal_and_exit_fidelity")) {
    verifiers = [
        impl.file("npm/scripts/npm-wrapper.test.mjs")
    ]
}

impl.Bind(ref.invariant("static_demo_host_path_redaction")) {
    verifiers = [
        impl.file("ui/e2e/pages.spec.ts")
    ]
}

impl.Bind(ref.invariant("strict_zod_schema_parity")) {
    verifiers = [
        impl.file("scripts/assurance/suites.mjs")
        impl.file("ui/src/ael/schema.test.ts")
    ]
}

impl.Bind(ref.measure("kcl_compiler_concurrency_cap")) {
    verifiers = [
        impl.symbol("slow_kcl_evaluation_returns_a_compile_timeout", file = "crates/ael-kcl/tests/it/compiler_pipeline.rs")
    ]
}

impl.Bind(ref.component("ael_ast").operation("extract_labels_and_symbols")) {
    code = [
        impl.symbol("Registry::extract_labels", file = "crates/ael-ast/src/core/registry.rs")
        impl.symbol("Registry::extract_symbols", file = "crates/ael-ast/src/core/registry.rs")
    ]
}

impl.Bind(ref.component("ael_ast").operation("resolve_language_imports")) {
    code = [
        impl.symbol("SymbolIndex::resolve_import_outcome", file = "crates/ael-ast/src/index.rs")
    ]
    verifiers = [
        impl.symbol("rust_inline_mod_imports_and_cfg_test_isolation", file = "crates/ael-lang-rust/tests/cargo.rs")
    ]
}

impl.Bind(ref.component("ael_cli").operation("dispatch_cli")) {
    verifiers = [
        impl.symbol("clap_definition_passes_debug_assert", file = "crates/ael-cli/src/main.rs")
        impl.symbol("exit_code_table_is_the_help_text", file = "crates/ael-cli/src/main.rs")
        impl.symbol("workflow_guide_and_source_changes_require_updated_pins", file = "crates/ael-cli/tests/doc_examples.rs")
    ]
}

impl.Bind(ref.component("ael_cli").operation("enforce_agent_and_git_hooks")) {
    code = [
        impl.symbol("handle_post_tool_use", file = "crates/ael-cli/src/hook.rs")
    ]
    verifiers = [
        impl.symbol("ael_allow_spec_edit_commit_accepts_a_valid_policy_edit", file = "crates/ael-cli/tests/hook_safety.rs")
        impl.symbol("managing_a_shared_hook_preserves_the_other_repository", file = "crates/ael-cli/tests/hook_safety.rs")
    ]
}

impl.Bind(ref.component("ael_cli").operation("setup_workspace")) {
    verifiers = [
        impl.file("crates/ael-cli/tests/cli_e2e.rs")
    ]
}

impl.Bind(ref.component("ael_cli").operation("serve_workbench_http")) {
    code = [
        impl.symbol("guard_http_host", file = "crates/ael-cli/src/daemon/router.rs")
    ]
}

impl.Bind(ref.component("ael_engine").operation("compare_revisions")) {
    verifiers = [
        impl.symbol("diff_emits_verify_rerun_required_with_source_loc_repinned_label_and_gate_banner", file = "crates/ael-cli/src/render/tests/diff.rs")
        impl.symbol("pr_comment_breaking_and_drift_details_escape_pr_content", file = "crates/ael-cli/src/render/tests/pr_comment.rs")
    ]
}

impl.Bind(ref.component("ael_engine").operation("edit_contracts")) {
    code = [
        impl.symbol("ContractWorkspace::project", file = "crates/ael-engine/src/contract.rs")
    ]
    verifiers = [
        impl.symbol("barrel_shadowing", file = "crates/ael-engine/tests/it/external_forbids.rs")
        impl.symbol("typescript_reexports_keep_external_origins_for_runtime_requests", file = "crates/ael-engine/tests/it/external_forbids.rs")
    ]
}

impl.Bind(ref.component("ael_engine").operation("vet_boundaries")) {
    code = [
        impl.symbol("VetReport::build", file = "crates/ael-engine/src/vet.rs")
    ]
    verifiers = [
        impl.symbol("build_ignore_summary_truncates_long_configured_ignore_lists", file = "crates/ael-engine/src/scan.rs")
        impl.symbol("scan_escapes_globs_and_emits_file_anchors", file = "crates/ael-engine/tests/it/context_history_scan.rs")
    ]
}

impl.Bind(ref.component("ael_engine").operation("run_check")) {
    verifiers = [
        impl.symbol("readonly_spec_cannot_be_bypassed_by_git_index_flags_or_untracked_config", file = "crates/ael-engine/tests/it/session_and_security.rs")
        impl.symbol("spec_changes_against_a_base_with_ael_need_acceptance", file = "crates/ael-engine/tests/it/session_and_security.rs")
    ]
}

impl.Bind(ref.component("ael_kcl").operation("check_import_isolation")) {
    code = [
        impl.symbol("WorkspaceLayout::check_import_isolation", file = "crates/ael-kcl/src/isolation.rs")
    ]
}

impl.Bind(ref.component("ael_kcl").operation("extract_ontology_reference")) {
    code = [
        impl.symbol("load_ontology_reference", file = "crates/ael-kcl/src/schema_doc.rs")
    ]
}

impl.Bind(ref.component("ael_kcl").operation("load_workspace")) {
    code = [
        impl.symbol("load_workspace_with_timeout", file = "crates/ael-kcl/src/compiler.rs")
    ]
    verifiers = [
        impl.symbol("concurrent_compiles_of_same_ael_dir_do_not_collide_in_gen", file = "crates/ael-kcl/tests/it/compiler_pipeline.rs")
        impl.symbol("slow_kcl_evaluation_returns_a_compile_timeout", file = "crates/ael-kcl/tests/it/compiler_pipeline.rs")
    ]
}

impl.Bind(ref.component("ael_kcl").operation("materialize_embedded_ontology")) {
    code = [
        impl.symbol("materialize_ontology", file = "crates/ael-kcl/src/codegen.rs")
    ]
    verifiers = [
        impl.symbol("pack_materialization_never_writes_outside_gen_packs", file = "crates/ael-kcl/tests/it/compiler_pipeline.rs")
    ]
}

impl.Bind(ref.component("ael_model").operation("apply_change_waivers")) {
    code = [
        impl.symbol("Workspace::apply_waivers", file = "crates/ael-model/src/change.rs")
    ]
}

impl.Bind(ref.component("ael_model").operation("build_and_check_graph")) {
    verifiers = [
        impl.symbol("rule_registry_parsing_waivability_severity_and_guidance", file = "crates/ael-model/src/tests.rs")
    ]
}

impl.Bind(ref.component("ael_model").operation("diff_graphs")) {
    code = [
        impl.symbol("GraphDiffer::diff", file = "crates/ael-model/src/diff.rs")
    ]
}

impl.Bind(ref.component("ael_wasm").operation("compile_bundle")) {
    verifiers = [
        impl.file("ui/src/ael/assurance-wasm.test.ts")
    ]
}

impl.Bind(ref.component("ael_wasm").operation("reject_kcl_wasm_plugin")) {
    verifiers = [
        impl.symbol("wasm_bundle_compiles_repo_self_model_cleanly", file = "crates/ael-wasm/src/snapshot.rs")
    ]
}

impl.Bind(ref.component("npm_launcher").operation("launch_platform_binary")) {
    verifiers = [
        impl.file("npm/scripts/npm-wrapper.test.mjs")
    ]
}

impl.Bind(ref.component("delivery").operation("stage_npm_release_packages")) {
    code = [
        impl.symbol("stage", file = "npm/scripts/stage-packages.mjs")
    ]
    verifiers = [
        impl.file("npm/scripts/npm-wrapper.test.mjs")
    ]
}

impl.Bind(ref.component("ui_tooling").operation("export_static_demo")) {
    code = [
        impl.symbol("exportWorkspace", file = "ui/scripts/export-static-demo.mjs")
        impl.symbol("sanitize", file = "ui/scripts/export-static-demo.mjs")
    ]
    verifiers = [
        impl.file("ui/e2e/pages.spec.ts")
    ]
}

impl.Bind(ref.component("ui_tooling").operation("generate_zod_schemas")) {
    code = [
        impl.symbol("generateSchemas", file = "ui/scripts/gen-schema.ts")
    ]
    verifiers = [
        impl.file("ui/src/ael/schema.test.ts")
    ]
}

impl.Bind(ref.component("workspace_data").operation("fetch_workbench_query")) {
    code = [
        impl.symbol("getJson", file = "ui/src/ael/api.ts")
    ]
    verifiers = [
        impl.file("ui/e2e/app.spec.ts")
        impl.file("ui/e2e/smoke.spec.ts")
        impl.file("ui/src/ael/schema.test.ts")
    ]
}

impl.Bind(ref.component("atlas").operation("layout_system_map")) {
    code = [
        impl.symbol("layoutAtlas", file = "ui/src/atlas/elk.ts")
    ]
    verifiers = [
        impl.file("ui/src/atlas/elk.test.ts")
        impl.file("ui/src/atlas/projection.test.ts")
    ]
}

impl.Bind(ref.component("workspace_data").operation("load_github_workspace")) {
    code = [
        impl.symbol("runWasmCompiler", file = "ui/src/ael/wasiRunner.ts")
    ]
    verifiers = [
        impl.file("ui/src/ael/wasm.test.ts")
    ]
}

impl.Bind(ref.requirement("deterministic_verification")) {
    verifiers = [
        impl.file("scripts/assurance/plan.json")
    ]
}

impl.Bind(ref.component("ael_ast").state("symbol_and_verification_index")) {
    code = [
        impl.symbol("SymbolIndex", file = "crates/ael-ast/src/index.rs")
        impl.symbol("SymbolIndex::verification_spans", file = "crates/ael-ast/src/index.rs")
    ]
}

impl.Bind(ref.component("ael_cli").state("daemon_runtime_dir")) {
    code = [
        impl.symbol("ensure_runtime_dir", file = "crates/ael-cli/src/daemon/client.rs")
        impl.symbol("runtime_dir_for", file = "crates/ael-cli/src/daemon/client.rs")
    ]
}

impl.Bind(ref.component("ael_cli").state("hook_session_state")) {
    code = [
        impl.symbol("HookSessionState", file = "crates/ael-cli/src/hook.rs")
        impl.symbol("session_state_path", file = "crates/ael-cli/src/hook.rs")
    ]
}

impl.Bind(ref.component("ael_engine").state("pins")) {
    code = [
        impl.symbol("SpecDir", file = "crates/ael-engine/src/spec_fs.rs")
    ]
}

impl.Bind(ref.component("ael_kcl").state("compiler_slot_pool")) {
    code = [
        impl.symbol("CompilerSlot", file = "crates/ael-kcl/src/timeout.rs")
    ]
}

impl.Bind(ref.component("ael_kcl").state("portable_compile_cache")) {
    code = [
        impl.symbol("CachedWorkspace", file = "crates/ael-kcl/src/cache.rs")
    ]
}

impl.Bind(ref.component("ael_model").state("semantic_graph")) {
    code = [
        impl.symbol("Graph", file = "crates/ael-model/src/graph.rs")
    ]
}

impl.Bind(ref.component("workspace_data").state("bundle_cache")) {
    code = [
        impl.symbol("compiledBundle", file = "ui/src/ael/wasm.ts")
    ]
}
