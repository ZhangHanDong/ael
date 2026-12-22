//! Deterministically move a real ref after read-only verification, without
//! depending on scheduling or adding a production hook to the public API.
use std::cell::Cell;
use std::path::Path;

use ael_model::Rule;
use ael_testkit::{TestRepo, git_cmd, kcl};

use super::{CheckOptions, Engine, EngineConfig, GitRev};

thread_local! {
    static MOVE: Cell<bool> = const { Cell::new(false) };
}

pub(super) fn after_protection(root: &Path) {
    if MOVE.replace(false) {
        git_cmd(root, &["branch", "-f", "moving", "HEAD"]);
    }
}

fn check_across_move(repo: &TestRepo, old: &str, expected: &[Rule]) {
    let mut engine = Engine::new(EngineConfig::new(repo.root())).unwrap();
    for incremental in [false, true] {
        repo.git(&["branch", "-f", "moving", old]);
        let options = |base| CheckOptions {
            base: Some(GitRev::parse(base).unwrap()),
            incremental,
            ..CheckOptions::default()
        };
        let control = engine.check(&options(old)).unwrap();
        MOVE.set(true);
        let concurrent = engine.check(&options("moving")).unwrap();
        assert!(!MOVE.get(), "protection did not run");
        let next = engine.check(&options("moving")).unwrap();
        for rule in expected {
            for report in [&control, &concurrent] {
                assert!(
                    report.diagnostics().iter().any(|d| d.rule == *rule),
                    "incremental={incremental}, missing {rule:?}: {report:?}"
                );
            }
            assert!(
                next.diagnostics().iter().all(|d| d.rule != *rule),
                "{next:?}"
            );
        }
    }
}

#[test]
fn protection_and_drift_keep_the_same_commit_across_a_ref_move() {
    let mut repo = TestRepo::new();
    let source = kcl(r#"
ael.Component("core") { title = "Core", statement = "Own the counter." }
ael.Operation(ref.component("core"), "read") { title = "Read", statement = "Read the counter." }
impl.Bind(ref.component("core")) { code = [impl.glob("src/**")] }
impl.Bind(ref.component("core").operation("read")) {
    code = [impl.symbol("counter", file = "src/lib.rs")]
}
"#);
    repo.with_kcl_mod("repo", &[])
        .spec("system.k", &source)
        .write("src/lib.rs", "pub fn counter() -> u32 { 0 }\n");
    let old = repo.commit("original contract and signature");
    repo.spec(
        "system.k",
        &source.replace("Read the counter.", "Read a named counter."),
    )
    .write(
        "src/lib.rs",
        "pub fn counter(index: u32) -> u32 { index }\n",
    );
    repo.commit("change both the contract and signature");
    check_across_move(
        &repo,
        &old,
        &[Rule::SpecReadonly, Rule::DriftSignatureChanged],
    );
}

#[test]
fn a_migration_naming_the_check_base_observes_the_original_caller_set() {
    let mut repo = TestRepo::new();
    repo.with_kcl_mod("repo", &[]).spec(
        "legacy.k",
        &kcl(r#"
ael.Component("legacy") { title = "Legacy", statement = "Old API.", external = True }
"#),
    );
    let old = repo.commit("no caller");
    repo.spec(
        "caller.k",
        &kcl(r#"
ael.Component("caller") {
    title = "Caller", statement = "Calls the old API.", uses = [ref.component("legacy")]
}
impl.Bind(ref.component("caller")) { code = [impl.glob("src/**")] }
"#),
    )
    .write("src/lib.rs", "pub fn call() {}\n")
    .spec(
        "changes/migration.k",
        r#"import ael.change
import ael.ref
change.Change("migration") {
    title = "Freeze", statement = "Migrate callers.", rationale = "Prevent new callers."
    base = "moving"
    deprecates = [ref.component("legacy")]
}
"#,
    );
    repo.commit("new caller");
    check_across_move(
        &repo,
        &old,
        &[Rule::SpecReadonly, Rule::ArchDeprecatedCaller],
    );
}
