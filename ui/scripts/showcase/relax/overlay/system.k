import ael
import ael.impl
import ael.ref

ael.Requirement("edit_and_check") {
    title = "Trust the program after an edit"
    statement = "Developers need to know which program ran, which checks executed, and when an earlier result may still be used."
}

ael.Decision("published_version") {
    title = "Keep a usable running version"
    statement = "A save is a candidate. A successful patch publishes code for subsequent calls. A refusal or rollback keeps a usable prior version."
    rationale = "A call or a suspended future may still need an earlier body. A test verdict on restored code cannot approve the saved candidate."
    governs = [ref.component("compiler"), ref.component("inspect")]
    motivated_by = [ref.requirement("edit_and_check")]
}

ael.Component("relax") {
    title = "Relax"
    statement = "A developer JIT for Rust code, from session inputs through native execution and live inspection."
    satisfies = [ref.requirement("edit_and_check")]
}
impl.Bind(ref.component("relax")) {
    owns = [impl.glob("libs/relax/*.rs"), impl.glob("libs/relax/attr/**"), impl.glob("libs/relax/native_macros/**")]
}

ael.Component("tls") {
    title = "Thread-local storage"
    statement = "Hosts the thread-local primitives used on both sides of the native API."
}
impl.Bind(ref.component("tls")) {owns = [impl.glob("libs/thread_local/**")]}

ael.Component("support") {
    title = "Makepad support libraries"
    statement = "Supplies platform, storage, threading and transport primitives carried into the standalone tree."
    uses = [ref.component("api"), ref.component("tls")]
}
impl.Bind(ref.component("support")) {
    owns = [
        impl.glob("os/**"), impl.glob("platform/**"), impl.glob("tools/fuzz/**")
        impl.glob("libs/apple_sys/**"), impl.glob("libs/base64/**"), impl.glob("libs/civil_time/**")
        impl.glob("libs/core_util/**"), impl.glob("libs/cpu_budget/**"), impl.glob("libs/error_log/**")
        impl.glob("libs/filesystem_watcher/**"), impl.glob("libs/fuzz/**"), impl.glob("libs/git_oid/**")
        impl.glob("libs/gpu_trace/**"), impl.glob("libs/live_id/**"), impl.glob("libs/loader_switch/**")
        impl.glob("libs/micro_proc_macro/**"), impl.glob("libs/micro_serde/**"), impl.glob("libs/objc-sys/**")
        impl.glob("libs/prof_stream/**"), impl.glob("libs/remote/**"), impl.glob("libs/remote_core/**")
        impl.glob("libs/strict_json/**"), impl.glob("libs/toml_parser/**"), impl.glob("libs/windows/**")
    ]
}

ael.Component("api") {
    title = "Native API"
    statement = "Connects native code to JIT calls, macros and per-thread heap routing."
    uses = [ref.component("tls")]
}
impl.Bind(ref.component("api")) {owns = [impl.glob("libs/relax_api/**")]}

ael.Component("session") {
    title = "Compilation inputs"
    statement = "Parses options and fingerprints effective target, CPU and other cache inputs."
    parent = ref.component("relax")
    uses = [ref.component("api"), ref.component("support")]
    forbids = [ael.Forbid(ref.component("compiler")) {reason = "Session keys must be available before the compiler creates a running unit."}]
}
impl.Bind(ref.component("session")) {
    owns = [impl.glob("libs/relax/session/**")]
    code = [impl.symbol("Options::fingerprint", file = "libs/relax/session/src/options.rs")]
}

ael.Component("base") {
    title = "Tokens and compiler primitives"
    statement = "Provides tokens, syntax, source mounts, hashing and arenas to the front and back ends."
    parent = ref.component("relax")
    uses = [ref.component("session"), ref.component("support")]
}
impl.Bind(ref.component("base")) {owns = [impl.glob("libs/relax/base/**"), impl.glob("libs/relax/lex/**")]}

ael.Component("front") {
    title = "Source to program graph"
    statement = "Loads modules, resolves names and expands macros."
    parent = ref.component("relax")
    uses = [ref.component("base"), ref.component("session"), ref.component("support")]
}
impl.Bind(ref.component("front")) {owns = [impl.glob("libs/relax/front/**")]}

ael.Component("backend") {
    title = "Native code and C ABI"
    statement = "Plans calls, allocates registers and emits machine code for x86-64 and AArch64."
    parent = ref.component("relax")
    uses = [ref.component("base"), ref.component("session"), ref.component("support")]
    forbids = [ael.Forbid(ref.component("compiler")) {reason = "Machine code planning must work without an active JIT runtime."}]
}
impl.Bind(ref.component("backend")) {owns = [impl.glob("libs/relax/backend/**")]}

ael.Component("codegen") {
    title = "RIR execution and optimization"
    statement = "Runs and optimizes Relax IR using the back end's representation."
    parent = ref.component("relax")
    uses = [ref.component("backend"), ref.component("base"), ref.component("session"), ref.component("support")]
}
impl.Bind(ref.component("codegen")) {owns = [impl.glob("libs/relax/codegen/**")]}

ael.Component("types") {
    title = "Type checks and layout"
    statement = "Checks types, traits and borrows and computes layouts and constants."
    parent = ref.component("relax")
    uses = [ref.component("front"), ref.component("codegen"), ref.component("backend"), ref.component("session"), ref.component("support")]
}
impl.Bind(ref.component("types")) {owns = [impl.glob("libs/relax/types/**")]}

ael.Component("compiler") {
    title = "Live compiler and runtime"
    statement = "Tracks input dependencies, installs patches, runs tests and publishes per-edit verdicts."
    parent = ref.component("relax")
    uses = [
        ref.component("session"), ref.component("base"), ref.component("front"), ref.component("types")
        ref.component("codegen"), ref.component("backend"), ref.component("api"), ref.component("support")
    ]
    preserves = [ref.invariant("domain_statics")]
}
impl.Bind(ref.component("compiler")) {owns = [impl.glob("libs/relax/compiler/**")]}

ael.Component("inspect") {
    title = "Live inspection"
    statement = "Reads events and individual test results from a running process."
    parent = ref.component("relax")
    uses = [ref.component("compiler"), ref.component("backend"), ref.component("session"), ref.component("codegen"), ref.component("support")]
}
impl.Bind(ref.component("inspect")) {owns = [impl.glob("libs/relax/inspect/**")]}

ael.Component("runner") {
    title = "Relax CLI"
    statement = "Dispatches build, test, live and inspect commands."
    uses = [ref.component("compiler"), ref.component("inspect"), ref.component("api"), ref.component("base"), ref.component("support")]
}
impl.Bind(ref.component("runner")) {owns = [impl.glob("tools/run/**")]}

ael.Component("evidence") {
    title = "Showcase checks"
    statement = "Runs the pinned upstream harnesses and checks named results for this example."
    uses = [ref.component("runner")]
}
impl.Bind(ref.component("evidence")) {owns = [impl.glob("ael-checks/**")]}

ael.Operation(ref.component("compiler"), "live_update") {
    title = "Apply a live edit"
    statement = "Publish a successful change and keep a working program after a rejected or rolled-back edit."
    post = ["Later calls observe the installed version. Existing frames may finish using older code."]
    errors = {Refused = "Keep the last executable version.", RolledBack = "Restore the prior program after a fault."}
    satisfies = [ref.requirement("edit_and_check")]
}
impl.Bind(ref.component("compiler").operation("live_update")) {
    code = [impl.symbol("apply_update", file = "libs/relax/compiler/src/reload/transaction.rs")]
    obligations = [
        impl.Obligation("publish") {
            property = "Both edits across the root and nested module produce the fresh program's output."
            scopes = ["multi_file"]
            requires = [impl.Verify {
                verifier = impl.file("ael-checks/patch.mjs", purpose = "Observe both changed modules on the second save.")
                method = "node_test"
                argument = "Require both patch transitions and compare the root and deep outputs with fresh runs."
            }]
        }
        impl.Obligation("reject") {
            property = "A bad generic edit is refused and a rejected closure edit leaves the next valid edit usable."
            scopes = ["generic_and_closure"]
            critical = True
            requires = [impl.Verify {
                verifier = impl.file("ael-checks/refuse.mjs", purpose = "Require refusal and a subsequent successful closure edit.")
                method = "node_test"
                argument = "Require both refusal cases, the expected generic diagnostic and the closure's subsequent successful patch."
            }]
        }
        impl.Obligation("recover") {
            property = "A panicking edit restores both original results before a later valid edit changes only the second result."
            scopes = ["rollback_then_edit"]
            critical = True
            requires = [impl.Verify {
                verifier = impl.file("ael-checks/rollback.mjs", purpose = "Compare the two outputs before and after a panic.")
                method = "node_test"
                argument = "Observe the rollback, then compare the restored pair and the next patched pair with 4 4 and 4 10."
            }]
        }
        impl.Obligation("resume") {
            property = "Stacked calls and suspended futures yield the expected values across a body edit and an async layout change."
            scopes = ["stack_and_future"]
            critical = True
            requires = [impl.Verify {
                verifier = impl.file("ael-checks/async.mjs", purpose = "Separate old frames from new calls after edits.")
                method = "node_test"
                argument = "Match the stacked and fresh results, then both resumed and fresh outputs of the async fixture."
            }]
        }
    ]
}
ael.Operation(ref.component("compiler"), "read_verdict") {
    title = "Read results for one edited version"
    statement = "Expose executed and inherited results separately and distinguish a reverted version from its failed candidate."
    satisfies = [ref.requirement("edit_and_check")]
}
impl.Bind(ref.component("compiler").operation("read_verdict")) {
    code = [impl.symbol("cmd_results", file = "libs/relax/compiler/src/harness_live.rs")]
    obligations = [impl.Obligation("freshness") {
        property = "The live session distinguishes an inherited pass from fresh passes and labels a rerun on restored code."
        scopes = ["one_edit_then_fault"]
        critical = True
        requires = [impl.Verify {
            verifier = impl.file("ael-checks/verdict.mjs", purpose = "Read each row's ran flag and the rollback event sequence.")
            method = "node_test"
            argument = "Query the six test rows after an edit, reject an obsolete group and compare the fault and rollback events in sequence."
        }]
    }]
}

ael.Operation(ref.component("compiler"), "reuse_check") {
    title = "Reuse a check after an edit"
    statement = "Reuse unaffected work while matching diagnostics and exit status from a check of all crates."
    satisfies = [ref.requirement("edit_and_check")]
}
impl.Bind(ref.component("compiler").operation("reuse_check")) {
    code = [impl.symbol("Reuse::open_in", file = "libs/relax/compiler/src/check_reuse.rs")]
    obligations = [
        impl.Obligation("body") {
            property = "Changing only the dependency body preserves the unaffected caller's verdict."
            scopes = ["body_only"]
            requires = [impl.Verify {
                verifier = impl.file("ael-checks/reuse.mjs", purpose = "Check the reuse count after a body edit.")
                method = "node_test"
                argument = "Compare cache hits, diagnostics and exit status with the verification run after changing the body."
            }]
        }
        impl.Obligation("invalidate") {
            property = "Public signature, macro, feature and environment changes recheck the affected crates."
            scopes = ["four_input_changes"]
            critical = True
            requires = [impl.Verify {
                verifier = impl.file("ael-checks/refresh.mjs", purpose = "Match the exact four invalidation tests.")
                method = "node_test"
                argument = "Require all four exact tests to compare diagnostic output, exit status and expected cache hits."
            }]
        }
    ]
}

ael.Operation(ref.component("backend"), "c_abi") {
    title = "Pass values across the host C ABI"
    statement = "On this host the selected C calls produce the same observations under Relax and rustc."
    satisfies = [ref.requirement("edit_and_check")]
}
impl.Bind(ref.component("backend").operation("c_abi")) {
    code = [impl.symbol("plan", file = "libs/relax/backend/src/cabi.rs")]
    obligations = [impl.Obligation("compare") {
        property = "Five C ABI tests emit the same thirteen result lines under Relax and rustc, grouped by test."
        scopes = ["host_cabi"]
        critical = True
        requires = [impl.Verify {
            verifier = impl.file("ael-checks/abi.mjs", purpose = "Check all thirteen observations against the native reference.")
            method = "node_test"
            argument = "Compare callbacks, struct returns, floating point, narrow arguments and variadic calls with the host rustc executable."
        }]
    }]
    unverified = [impl.Gap {reason = "An agreement on one host cannot establish behavior on other OS and CPU combinations."}]
}

ael.Invariant("domain_statics") {
    title = "Domain-local static isolation"
    statement = "Concurrent domains retain their own mutable statics when one domain reloads."
    category = "safety"
    scope = [ref.component("compiler")]
}
impl.Bind(ref.invariant("domain_statics")) {
    obligations = [impl.Obligation("isolation") {
        property = "A reload in one live domain leaves the other domain's mutable statics unchanged."
        scopes = ["two_live_domains_during_reload"]
        critical = True
    }]
    unverified = [impl.Gap {reason = "This example does not observe a second domain while the first reloads. A cross-domain write could go unnoticed."}]
}
