import ael
import ael.impl
import ael.ref

# A focused second workspace at the same source revision. The original showcase
# owns the full architecture, live-edit history and its own frozen reports.
ael.Component("support") {
    title = "Compiler inputs and platform libraries"
    statement = "Supply the program graph, session, target back ends and operating system adapters."
}
impl.Bind(ref.component("support")) {
    owns = [
        impl.glob("os/**"), impl.glob("platform/**"), impl.glob("tools/fuzz/**")
        # The compiler depends directly on this library under tools/run.
        impl.glob("tools/run/light_http/**")
        impl.glob("libs/apple_sys/**"), impl.glob("libs/base64/**"), impl.glob("libs/civil_time/**")
        impl.glob("libs/core_util/**"), impl.glob("libs/cpu_budget/**"), impl.glob("libs/error_log/**")
        impl.glob("libs/filesystem_watcher/**"), impl.glob("libs/fuzz/**"), impl.glob("libs/git_oid/**")
        impl.glob("libs/gpu_trace/**"), impl.glob("libs/live_id/**"), impl.glob("libs/loader_switch/**")
        impl.glob("libs/micro_proc_macro/**"), impl.glob("libs/micro_serde/**"), impl.glob("libs/objc-sys/**")
        impl.glob("libs/prof_stream/**"), impl.glob("libs/remote/**"), impl.glob("libs/remote_core/**")
        impl.glob("libs/strict_json/**"), impl.glob("libs/toml_parser/**"), impl.glob("libs/windows/**")
        impl.glob("libs/relax_api/**"), impl.glob("libs/thread_local/**"), impl.glob("libs/relax/*.rs")
        impl.glob("libs/relax/attr/**"), impl.glob("libs/relax/native_macros/**"), impl.glob("libs/relax/backend/**")
        impl.glob("libs/relax/base/**"), impl.glob("libs/relax/lex/**"), impl.glob("libs/relax/session/**")
        impl.glob("libs/relax/front/**")
    ]
}

ael.Component("codegen") {
    title = "Native code generation"
    statement = "Optimizes and lowers Relax IR for execution on the host."
    uses = [ref.component("support")]
}
impl.Bind(ref.component("codegen")) {owns = [impl.glob("libs/relax/codegen/**")]}

ael.Component("types") {
    title = "Type and borrow checks"
    statement = "Checks types, trait bounds, ownership and loans before execution."
    uses = [ref.component("codegen"), ref.component("support")]
}
impl.Bind(ref.component("types")) {owns = [impl.glob("libs/relax/types/**")]}

ael.Component("compiler") {
    title = "Live compiler and runtime"
    statement = "Installs shared code and routes calls to each domain's static block."
    uses = [ref.component("types"), ref.component("codegen"), ref.component("support")]
    preserves = [ref.invariant("domain_statics")]
}
impl.Bind(ref.component("compiler")) {
    owns = [impl.glob("libs/relax/compiler/**")]
    code = [
        impl.symbol("create", file = "libs/relax/compiler/src/domain.rs")
        impl.symbol("call_jit_in", file = "libs/relax/compiler/src/jit/runtime.rs")
        impl.symbol("apply_update", file = "libs/relax/compiler/src/reload/transaction.rs")
        impl.symbol("rollback", file = "libs/relax/compiler/src/reload/undo.rs")
    ]
}

ael.Component("runner") {
    title = "CLI and inspection"
    statement = "Dispatches commands and reports diagnostics."
    uses = [ref.component("compiler"), ref.component("codegen"), ref.component("support")]
}
impl.Bind(ref.component("runner")) {owns = [impl.glob("tools/run/runner/**"), impl.glob("libs/relax/inspect/**")]}

ael.Component("evidence") {
    title = "Domain probe and compiler comparisons"
    statement = "Drives one live compiler unit and compares independent observations of small Rust programs."
    uses = [ref.component("runner"), ref.component("compiler")]
}
impl.Bind(ref.component("evidence")) {owns = [impl.glob("ael-checks/**")]}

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
        requires = [impl.Verify {
            verifier = impl.file("ael-checks/isolation.mjs", purpose = "Watch B while A patches, rejects, faults, rolls back and retries.")
            method = "node_test"
            argument = "Check both counters and a joined worker on B. Require detection of a transient write restored before the next foreground check."
        }]
    }]
    unverified = [impl.Gap {reason = "One sampled atomic counter and one schedule cannot exclude shorter writes between reads, other static layouts or other schedules."}]
}

ael.Operation(ref.component("types"), "check_types") {
    title = "Compare type decisions"
    statement = "The selected type checks agree with rustc and the expected verdicts."
}
impl.Bind(ref.component("types").operation("check_types")) {
    code = [impl.symbol("checked_body", file = "libs/relax/types/src/typeck.rs")]
    obligations = [impl.Obligation("types") {
        property = "Five type pairs agree on acceptance and on the error code and primary line of each rejection."
        scopes = ["five_type_pairs"]
        critical = True
        requires = [impl.Verify {
            verifier = impl.file("ael-checks/types.mjs", purpose = "Check scalar types, arity, a trait bound, branches and array length.")
            method = "node_test"
            argument = "Check one valid and one invalid program per pair against the expected outcome, rustc and Relax."
        }]
    }]
    unverified = [impl.Gap {reason = "Primary columns and diagnostic wording are outside this check. A Copy bound can point at the call or the argument."}]
}

ael.Operation(ref.component("types"), "check_borrows") {
    title = "Compare borrow decisions"
    statement = "The selected ownership checks agree with rustc and the expected verdicts."
}
impl.Bind(ref.component("types").operation("check_borrows")) {
    code = [impl.symbol("check_body", file = "libs/relax/types/src/borrowck/mod.rs")]
    obligations = [impl.Obligation("borrows") {
        property = "Five borrow pairs agree on acceptance and on the error code and primary line of each rejection."
        scopes = ["five_borrow_pairs"]
        critical = True
        requires = [impl.Verify {
            verifier = impl.file("ael-checks/borrows.mjs", purpose = "Check moves, exclusive loans, reassignment, shared loans and lifetimes.")
            method = "node_test"
            argument = "Require both compilers to accept each valid program and reject its one-line variant at the expected source line."
        }]
    }]
    unverified = [impl.Gap {reason = "These pairs do not exercise unsafe code, complex lifetime inference or suspension across await."}]
}

ael.Operation(ref.component("codegen"), "execute") {
    title = "Compare generated code"
    statement = "The selected integer operations give the expected output under native rustc and the Relax JIT."
}
impl.Bind(ref.component("codegen").operation("execute")) {
    code = [impl.symbol("compile", file = "libs/relax/codegen/src/native.rs")]
    obligations = [impl.Obligation("output") {
        property = "All 263 ordered rows match the independent arithmetic reference under both compilers."
        scopes = ["host_integer_rows"]
        critical = True
        requires = [impl.Verify {
            verifier = impl.file("ael-checks/codegen.mjs", purpose = "Exercise wrapping, signed shifts, enum dispatch, rotates and slice iteration.")
            method = "node_test"
            argument = "Compare every line of both executables with a BigInt computation, including zero and signed and unsigned boundaries."
        }]
    }]
    unverified = [impl.Gap {reason = "Integer observations on this host do not cover floating point, other targets or all optimizations."}]
}
