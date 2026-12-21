import ael
import ael.ref

ael.Assumption("unix_host_enforces_nofollow_and_uid_mode") {
    title = "Host OS kernel honors O_NOFOLLOW and 0o700 permissions"
    statement = "Unix kernels honor `O_NOFOLLOW`, `openat`/`renameat`, `flock`, and `0o700` directory modes used by `SpecDir`, KCL cache, hook config writers, and daemon runtime directories."
    if_broken = "Symlink races or same-host local users could escape `.ael/`, tamper with hook config, or hijack the per-worktree daemon Unix socket."
    status = "active"
}

ael.Constraint("rust_ui_schema_lockstep") {
    title = "Rust-to-UI JSON and Rule schema lockstep"
    statement = "Serialized Workbench report structs, ael-wasm WorkbenchBundle, ael doc rules --json, and ui/src/ael/schema.generated.ts must remain in strict Draft 2020-12 closed-object parity."
    category = "compatibility"
    scope = [
        ref.component("ael_model")
        ref.component("ael_engine")
        ref.component("ael_wasm")
        ref.component("workbench")
        ref.component("ui_tooling")
    ]
}

ael.Constraint("unix_native_paths") {
    title = "Private native paths on Unix"
    statement = "On Unix, AEL uses descriptor-relative access, private runtime directories, Unix sockets and no-follow flags. Windows has separate transports and file handling."
    category = "platform"
    scope = [ref.component("ael_kcl"), ref.component("ael_engine"), ref.component("ael_cli")]
}

ael.Interface("pin_format") {
    title = "Pinned signature and verifier format"
    statement = "The pin file records symbol signatures, verifier bodies, files and label hashes with stable entity keys."
    mechanism = "format"
}

ael.Interface("workbench_json_schema_registry") {
    title = "Closed Draft 2020-12 Report Schema Registry"
    statement = "Registry of derived JSON Schemas for every Workbench API and CLI JSON report (`ael dev json-schema --all`), enforcing `additionalProperties: false` with zero hand-written JsonSchema impls."
    mechanism = "format"
}

ael.Interface("workbench_wasm_bundle") {
    title = "WASI WorkbenchBundle JSON Format"
    statement = "Single self-contained JSON bundle written to stdout by `ael-wasm.wasm` carrying GraphReport, MapReport, CheckReport, RepoScan, entity contexts/histories, file contracts, and `.ael/` sources."
    mechanism = "format"
}

ael.Invariant("cli_exit_code_table_parity") {
    title = "CLI help text matches actual exit-code constants"
    statement = "`EXIT_CODES` table printed in CLI help matches the exact numeric exit codes returned by `dispatch` and validated by `clap` debug assertions."
    category = "consistency"
    scope = [ref.component("ael_cli")]
}

ael.Invariant("closed_derived_wire_schemas") {
    title = "All registered Workbench schemas are closed and macro-derived"
    statement = "Every schema in `schema::ENTRIES` is derived via `schemars::JsonSchema` (zero hand-written impls in workspace sources) and constrained to closed objects matching live reports."
    category = "consistency"
    scope = [ref.component("ael_engine")]
}

ael.Invariant("daemon_runtime_dir_isolation") {
    title = "Daemon runtime files stay outside worktree with 0o700 permissions"
    statement = "On Unix, the daemon isolates worktrees below a private user runtime directory and rejects cross-user access."
    category = "security"
    scope = [ref.component("ael_cli")]
    assumes = [ref.assumption("unix_host_enforces_nofollow_and_uid_mode")]
}

ael.Invariant("deterministic_model_evaluation") {
    title = "Insertion-order-independent graph, taint, and diff evaluation"
    statement = "Graph construction, security/taint memoization (even on cyclic diamonds), and rename-aware GraphDiff produce identical results regardless of entity insertion order."
    category = "consistency"
    scope = [ref.component("ael_model")]
}

ael.Invariant("deterministic_parallel_ast_indexing") {
    title = "Parallel Tree-sitter indexing matches sequential output"
    statement = "Multi-threaded per-file Tree-sitter parsing merges results in sorted repo-relative path order so SymbolIndex postings, labels, and hashes are byte-for-byte deterministic."
    category = "consistency"
    scope = [ref.component("ael_ast")]
}

ael.Invariant("hook_state_and_config_safety") {
    title = "Hook state and config installation defend against symlinks and in-repo tampering"
    statement = "Hook session state rejects paths inside the worktree (even through symlinks), and hook installation writes `.claude/` and `.git/hooks/` using directory-fd `O_NOFOLLOW` + atomic `renameat`."
    category = "security"
    scope = [ref.component("ael_cli")]
    assumes = [ref.assumption("unix_host_enforces_nofollow_and_uid_mode")]
}

ael.Invariant("http_localhost_and_path_guard") {
    title = "Workbench HTTP server rejects non-localhost Host headers, writes, and path escapes"
    statement = "HTTP `/api/*` routes accept GET only, enforce localhost/`127.0.0.1`/`[::1]` Host headers (DNS-rebinding defense), reject contract/source paths escaping the workspace, and block symlink escapes under `--ui-dir`."
    category = "security"
    scope = [ref.component("ael_cli")]
    assumes = [ref.assumption("unix_host_enforces_nofollow_and_uid_mode")]
}

ael.Invariant("import_resolution_confined_to_repo") {
    title = "Relative import resolution never escapes repo root"
    statement = "Language import resolvers normalize paths lexically and reject relative imports walking above repository root while keeping Cargo workspace crates isolated per member."
    category = "safety"
    scope = [ref.component("ael_ast")]
}

ael.Invariant("kcl_bounded_eval_timeout") {
    title = "Bounded native KCL evaluation concurrency and timeout"
    statement = "Native KCL compilations acquire a bounded CompilerSlot (<= MAX_COMPILERS) and fail closed with KclError::CompileTimeout if admission plus evaluation exceeds the caller deadline."
    category = "liveness"
    scope = [ref.component("ael_kcl")]
}

ael.Invariant("kcl_gen_and_cache_symlink_safety") {
    title = "Symlink-safe `.ael/.gen/` materialization and compile cache"
    statement = "Compiler rejects symlinked `.ael/` files, symlinked `.gen/` directories, and planted files in `.gen/` (pruning extras without writing outside `.gen/`), and stages private input snapshots before caching."
    category = "security"
    scope = [ref.component("ael_kcl")]
    assumes = [ref.assumption("unix_host_enforces_nofollow_and_uid_mode")]
}

ael.Invariant("kcl_import_isolation") {
    title = "Strict subsystem and workspace import isolation"
    statement = "No `.ael/` file may import a sibling subsystem, root files may not import subsystems, live files may not import `changes/`, and relative imports may never escape `.ael/`; only `ext`, `kcl.mod` deps, and pure deterministic KCL stdlib (`base64`, `math`, `net`, `regex`, `units`) are permitted."
    category = "security"
    scope = [ref.component("ael_kcl")]
}

ael.Invariant("kcl_plugins_disabled_in_wasm") {
    title = "KCL external plugins stay disabled in wasm32-wasip1"
    statement = "The exported `kcl_plugin_invoke_json_wasm` host stub always returns a structured error payload and never executes arbitrary host plugins."
    category = "security"
    scope = [ref.component("ael_wasm")]
}

ael.Invariant("layer_firewall_and_sync_core") {
    title = "Runtime and language pack dependencies"
    statement = "Production dependencies follow the declared crate layers. Only ael-kcl uses KCL. Only ael-ast and language packs use Tree-sitter, and each grammar belongs to its own pack. Only ael-cli uses Tokio and Axum."
    category = "consistency"
    scope = [
        ref.component("ael_model")
        ref.component("ael_ast")
        ref.component("ael_langs")
        ref.component("ael_project_npm")
        ref.component("ael_lang_c")
        ref.component("ael_lang_csharp")
        ref.component("ael_lang_cuda")
        ref.component("ael_lang_gdscript")
        ref.component("ael_lang_go")
        ref.component("ael_lang_java")
        ref.component("ael_lang_luau")
        ref.component("ael_lang_python")
        ref.component("ael_lang_rust")
        ref.component("ael_lang_solidity")
        ref.component("ael_lang_typescript")
        ref.component("ael_kcl")
        ref.component("ael_engine")
        ref.component("ael_cli")
        ref.component("ael_wasm")
    ]
}

ael.Invariant("lazy_wasm_worker_loading") {
    title = "Browser WASM compiler loads lazily only for GitHub workspaces"
    statement = "Local `ael serve` and static showcase workspaces never spawn the WASI Web Worker or download `ael-wasm.wasm`; the worker initializes only when navigating to a GitHub workspace."
    category = "consistency"
    scope = [ref.component("workbench")]
}

ael.Invariant("non_waivable_trust_rules") {
    title = "Non-waivable trust rules"
    statement = "Trust checks for specifications, pins, changes, protected verifiers and labels, ownership and deprecated callers cannot be waived in either check or diff."
    category = "security"
    scope = [ref.component("ael_model"), ref.component("ael_engine")]
}

ael.Invariant("npm_wrapper_signal_and_exit_fidelity") {
    title = "npm wrapper preserves native exit codes and termination signals"
    statement = "`npm/ael/bin/ael.js` forwards `SIGINT`, `SIGTERM`, and `SIGHUP` to the spawned native binary without orphaning it, re-raises terminating child signals on itself, and propagates exact numeric exit codes (including 0, 1, 2, 3)."
    category = "safety"
    scope = [ref.component("npm_launcher")]
}

ael.Invariant("ontology_rust_parity") {
    title = "Ontology and model parity"
    statement = "Embedded schema/ael/*.k and schema/packs/**/*.k files match disk byte-for-byte, match every ael-model entity/enum variant, and carry parseable docstrings."
    category = "consistency"
    scope = [ref.component("ael_model"), ref.component("ael_kcl")]
}

ael.Invariant("readonly_spec_fail_closed") {
    title = "Unaccepted `.ael/` edits fail closed before normal check pass"
    statement = "Whenever the Git base contains `.ael/**/*.k`, any tracked diff or untracked file under `.ael/` (outside `.ael/.gen/`) returns `CheckOutcome::ReadonlySpecBlocked` unless explicitly accepted—and accepting a spec edit never downgrades any other error."
    category = "security"
    scope = [ref.component("ael_engine")]
    assumes = [ref.assumption("trusted_base")]
}

ael.Invariant("semantic_diff_separates_breaking_from_prose") {
    title = "Semantic diff separates structural weakenings from prose edits"
    statement = "GraphDiff classifies removed/weakened invariants, forbids, bounds, and security axes as breaking while routing statement/rationale edits to contract-text review without false breaking failures."
    category = "safety"
    scope = [ref.component("ael_model")]
}

ael.Invariant("spec_fs_symlink_containment") {
    title = "Directory-fd O_NOFOLLOW containment on `.ael/` I/O"
    statement = "Spec and pin access rejects symlinks, special files and parent traversal. Unix writes stay within the trusted directory during atomic replacement."
    category = "security"
    scope = [ref.component("ael_engine")]
    assumes = [ref.assumption("unix_host_enforces_nofollow_and_uid_mode")]
}

ael.Invariant("split_cache_staleness_isolation") {
    title = "Split cache invalidation never serves stale specs, symlinks, or moved refs"
    statement = "Warm `Engine` sessions invalidate spec caches when `.ael/` bytes or symlinks change, invalidate source caches when manifests or source files change, and re-resolve moved Git branches/tags by OID."
    category = "consistency"
    scope = [ref.component("ael_engine")]
}

ael.Invariant("staged_index_hook_enforcement") {
    title = "Git pre-commit hook checks staged index snapshots, not dirty worktree"
    statement = "The Git pre-commit hook materializes and checks the exact staged Git index (blocking staged violations even with a clean worktree, passing clean index with unstaged violations, and defeating checkout-filter hides)."
    category = "safety"
    scope = [ref.component("ael_cli")]
}

ael.Invariant("static_demo_host_path_redaction") {
    title = "Static Workbench demo exports redact all local host filesystem paths"
    statement = "`export-static-demo.mjs` strips repo roots, home/data/temp directory prefixes, and temporary revision checkout paths before writing public Pages JSON snapshots."
    category = "security"
    scope = [ref.component("ui_tooling")]
}

ael.Invariant("strict_zod_schema_parity") {
    title = "UI Zod schemas stay in strict lockstep with Rust reports and Rules"
    statement = "`ui/src/ael/schema.generated.ts` and `ui/src/ael/schemas.generated.json` match fresh `ael dev json-schema --all` and `ael doc rules --json` output, and live API/WASM responses pass strict Zod parsing."
    category = "consistency"
    scope = [ref.component("workbench"), ref.component("ui_tooling")]
}

ael.Invariant("structural_hash_ignores_formatting_catches_tokens") {
    title = "AST body and @ael-label hashes ignore comments/whitespace but catch token edits"
    statement = "BLAKE3 structural hashes over bound symbols and @ael-label AST scopes normalize insignificant whitespace and comments while hashing every semantic token."
    category = "safety"
    scope = [ref.component("ael_ast")]
}

ael.Invariant("wasm_bundle_schema_parity") {
    title = "WorkbenchBundle sub-reports match registered engine JSON schemas"
    statement = "Every report emitted by `ael-wasm` (`graph`, `map`, `check`, `scan`, `revisions`, `git`, `context`, `history`, `contract`) validates against the exact closed schemas registered in `ael-engine::schema`."
    category = "consistency"
    scope = [ref.component("ael_wasm")]
}

ael.Measure("kcl_compiler_concurrency_cap") {
    title = "Concurrent KCL compiler thread cap"
    statement = "Maximum concurrent native KCL evaluation worker threads permitted in a single process (MAX_COMPILERS = 8)."
    scope = [ref.component("ael_kcl")]
    unit = "threads"
}

ael.Operation(ref.component("ael_ast"), "extract_labels_and_symbols") {
    title = "Single-pass symbol and @ael-label extraction"
    statement = "Parses one file's syntax tree once to extract declarations, normalized signatures, token body hashes, and @ael-label attached AST scopes."
    post = [
        "Comments inside string literals are never misclassified as @ael-label markers."
        "Rust by-value `mut` bindings are normalized out of signatures while preserving `&mut` and `*mut`."
    ]
}

ael.Operation(ref.component("ael_ast"), "resolve_language_imports") {
    title = "Resolve language-specific imports and barrel forwarding"
    statement = "Maps each parsed ImportRef to indexed internal files (including TypeScript and Python re-exports and C umbrella headers) or structured external package targets."
    post = [
        "Out-of-repo relative paths are rejected cleanly."
        "Rust #[cfg(test)] imports are skipped for production boundary checks while keeping test functions resolvable."
    ]
}

ael.Operation(ref.component("ael_kcl"), "check_import_isolation") {
    title = "Enforce KCL import isolation"
    statement = "Parses all `.ael/` import statements in Pass 1 and emits non-waivable `spec/import-isolation` diagnostics for escaping, cross-subsystem, or disallowed external imports."
}

ael.Operation(ref.component("ael_kcl"), "extract_ontology_reference") {
    title = "Extract live ontology docstrings"
    statement = "Parses embedded `ONTOLOGY_FILES` and `PACK_FILES` with `kcl-parser` to build the deterministic `OntologyReference` served by `ael doc`."
}

ael.Operation(ref.component("ael_kcl"), "materialize_embedded_ontology") {
    title = "Materialize embedded ontology and packs"
    statement = "Writes embedded `ONTOLOGY_FILES` and enabled `PACK_FILES` into `.ael/.gen/`, pruning planted foreign files and rejecting symlinks."
}

ael.Operation(ref.component("ael_model"), "apply_change_waivers") {
    title = "Validate and apply scoped Change waivers"
    statement = "Applies active, scoped waivers while preserving diagnostics for non-waivable rules."
    post = [
        "Wildcard or non-waivable rule slugs fail with model/invalid-waiver."
        "Unused waivers are reported so stale exemptions expire cleanly."
    ]
}

ael.Operation(ref.component("ael_model"), "diff_graphs") {
    title = "Compute rename-aware semantic diff"
    statement = "Compares base and head Graphs across entity renames, classifying breaking contract weakenings, contract-text edits, and deprecated-caller additions."
    post = [
        "Entities matched via declared renames are reported as renames rather than spurious delete+add pairs."
        "Weakened bounds, removed forbids, and downgraded security axes are emitted as BreakingChange entries."
    ]
}

ael.Operation(ref.component("ael_wasm"), "reject_kcl_wasm_plugin") {
    title = "Reject KCL plugin host calls in WASI"
    statement = "Satisfies KCL's `wasm32-wasip1` `kcl_plugin_invoke_json_wasm` FFI import by immediately returning a static panic-info JSON payload disabling plugins."
}

ael.Operation(ref.component("npm_launcher"), "launch_platform_binary") {
    title = "Resolve and exec platform native binary"
    statement = "Selects the native macOS, glibc Linux or Windows package, spawns its binary and forwards supported signals and exit status."
}

ael.Operation(ref.component("delivery"), "stage_npm_release_packages") {
    title = "Stage platform npm packages and rewrite README assets"
    statement = "Stages the versioned launcher and all supported platform packages for publication."
}

ael.Operation(ref.component("ui_tooling"), "export_static_demo") {
    title = "Export sanitized static Workbench demo snapshots"
    statement = "Boots `ael serve --api-only`, captures graph/map/check/context/contract/source endpoints for showcase workspaces, redacts all local host paths via `sanitize`, and stages static Pages JSON."
}

ael.Operation(ref.component("ui_tooling"), "generate_zod_schemas") {
    title = "Generate strict TypeScript Zod schemas from `ael dev json-schema`"
    statement = "Invokes the freshly built `ael` binary (`ael dev json-schema --all`), verifies the binary is newer than Rust sources, and writes `ui/src/ael/schema.generated.ts` and `schemas.generated.json`."
}

ael.Operation(ref.component("workspace_data"), "fetch_workbench_query") {
    title = "Fetch Workbench query"
    statement = "Dispatches TanStack Query requests across live `/api/w/*` HTTP, pre-exported static demo JSON, or compiled in-memory GitHub `WasmBundle` snapshots and validates every payload with strict Zod schemas."
}

ael.Operation(ref.component("atlas"), "layout_system_map") {
    title = "Compute compound System Map layout via ELK"
    statement = "Projects the compiled semantic graph into component/scope hierarchy and computes non-overlapping layered coordinates and orthogonal routed edges using `elkjs`."
}

ael.State(ref.component("ael_ast"), "symbol_and_verification_index") {
    title = "Symbol and verification indices"
    statement = "The source index retains production declarations, labels and imports alongside per-file verification spans. Language packs classify tests separately. Explicitly ignored files are excluded from indexing."
    form = "cache"
    invalidation = "Updated per modified RepoPath or rebuilt when effective ignore globs or language manifests change."
    persistence = "memory"
    access = "shared_read"
}

ael.State(ref.component("ael_cli"), "daemon_runtime_dir") {
    title = "Per-worktree daemon runtime state"
    statement = "UID-scoped `0o700` directory outside the repository (`$XDG_RUNTIME_DIR/ael/<hash>` or `$TMPDIR/ael-<uid>/<hash>`) holding `ael.sock`, `daemon.json`, and `daemon.lock`."
    form = "store"
    persistence = "disk"
    access = "owner_only"
}

ael.State(ref.component("ael_cli"), "hook_session_state") {
    title = "Claude Code hook session tracker"
    statement = "Per-session JSON file under `$XDG_STATE_HOME/ael/sessions/` tracking open `FindingId` error counts and `last_stop_blocked` across `PostToolUse` and `Stop` turns."
    form = "store"
    persistence = "disk"
    access = "owner_only"
}

ael.State(ref.component("ael_kcl"), "compiler_slot_pool") {
    title = "Bounded native KCL compiler thread pool"
    statement = "Process-wide semaphore (MAX_COMPILERS = 8) bounding native KCL evaluation worker threads that cannot be interrupted mid-evaluation."
    form = "pool"
    persistence = "memory"
    access = "owner_only"
}

ael.State(ref.component("ael_kcl"), "portable_compile_cache") {
    title = "Portable on-disk KCL compile cache"
    statement = "Content-addressed cache (`ael-kcl-workspace-v2`) storing serialized Workspace snapshots keyed by BLAKE3 hash of staged input bytes."
    form = "cache"
    invalidation = "Content-addressed by BLAKE3 digest of FORMAT version, embedded ontology/pack bytes, kcl.mod, and all staged .ael/**/*.k bytes."
    persistence = "disk"
    access = "owner_only"
}

ael.State(ref.component("ael_model"), "semantic_graph") {
    title = "Compiled semantic graph"
    statement = "Immutable in-memory BTreeMap entity store with reverse indices, rename mappings, merged impl/security bindings, and computed static diagnostics."
    form = "model"
    persistence = "memory"
    access = "shared_read"
}
