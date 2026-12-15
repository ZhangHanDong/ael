//! The collector may itself be an output of the project being tested.

use std::fs;
use std::process::Command;

use ael_engine::CheckReport;
use ael_testkit::{TestRepo, kcl};
use serde_json::json;

#[test]
fn a_runner_can_start_the_collecting_cli_during_a_self_build() {
    let repo = TestRepo::new();
    let outside = tempfile::tempdir().unwrap();
    let collector = outside.path().join("ael");
    fs::copy(env!("CARGO_BIN_EXE_ael"), &collector).unwrap();
    repo.with_kcl_mod("bootstrap", &[])
        .spec(
            "main.k",
            &kcl(r#"
ael.Component("bootstrap") { title = "Build", statement = "Run local checks." }
impl.Bind(ref.component("bootstrap")) { owns = [impl.glob("src/**")] }
ael.Requirement("available") { title = "Collector", statement = "A runner can start AEL." }
impl.Bind(ref.requirement("available")) {
    obligations = [impl.Obligation("cli") {
        property = "The collector remains executable during a build."
        critical = True
        scopes = ["child"]
        requires = [impl.Verify {
            method = "cargo_test"
            verifier = impl.symbol("run_collector", file = "tests/rebuild.rs")
            argument = "Invoke AEL from the child after unlinking the Linux build output."
        }]
    }]
}
"#),
        )
        .write(
            "Cargo.toml",
            "[package]\nname='bootstrap'\nversion='0.1.0'\nedition='2021'\n",
        )
        .write(
            "Cargo.lock",
            "version = 3\n[[package]]\nname = \"bootstrap\"\nversion = \"0.1.0\"\n",
        )
        .write("src/lib.rs", "")
        .write(
            "tests/rebuild.rs",
            r#"
#[test]
fn run_collector() {
    // Simulate Cargo replacing only the disposable build output.
    #[cfg(target_os = "linux")]
    std::fs::remove_file(std::env::var_os("COLLECTOR_COPY").unwrap()).unwrap();
    let output = std::process::Command::new(std::env::var_os("AEL_BIN").unwrap())
        .arg("--version").output().unwrap();
    assert!(output.status.success());
    assert!(!output.stdout.is_empty());
}
"#,
        )
        .write(
            "plan.json",
            &json!({"version":1,"checks":[{
                "claim":"requirement.available","obligation":"cli","scope":"child",
                "verifier":"symbol:tests/rebuild.rs#run_collector",
                "runner":{"tool":"cargo_test","package":"bootstrap","target":"test:rebuild",
                          "test":"run_collector"}
            }]})
            .to_string(),
        );
    let invoke = |args: &[&str]| {
        let output = Command::new(&collector)
            .current_dir(repo.root())
            .env("AEL_NO_DAEMON", "1")
            .env_remove("AEL_BASE")
            .env("CARGO_NET_OFFLINE", "true")
            .env("CARGO_TARGET_DIR", outside.path().join("target"))
            .env("COLLECTOR_COPY", &collector)
            .args(args)
            .output()
            .unwrap();
        assert_eq!(
            output.status.code(),
            Some(0),
            "{}",
            String::from_utf8_lossy(&output.stderr)
        );
        output.stdout
    };
    invoke(&["lock"]);
    let result = invoke(&[
        "assurance",
        "collect",
        "--plan",
        "plan.json",
        "--out",
        "run",
        "--require-complete",
        "--json",
    ]);
    let report: CheckReport = serde_json::from_slice(&result).unwrap();
    let assurance = report.evaluated().unwrap().assurance.as_ref().unwrap();
    assert!(assurance.passed);
    assert_eq!(assurance.coverage.supported_scopes, 1);
}
