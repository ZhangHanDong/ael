//! Pin preflight must fail independently of compilation and source resolution.
use std::fs;
use std::path::Path;
use std::process::{Command, Output};

use ael_engine::CheckReport;
use ael_model::Rule;
use ael_testkit::{TestRepo, kcl};

const TEST: &str = "#[test]\nfn checks_tick() { assert_eq!(clock::tick(), 1); }\n";
const FILE: &str = "tests/clock.rs";

struct Client<'a>(&'a Path);

impl Client<'_> {
    fn run(&self, daemon: bool, args: &[&str], code: i32) -> Output {
        let mut cmd = Command::new(env!("CARGO_BIN_EXE_ael"));
        cmd.current_dir(self.0)
            .env_remove("AEL_BASE")
            .env("GIT_CONFIG_GLOBAL", "/dev/null")
            .env("GIT_CONFIG_NOSYSTEM", "1");
        if daemon {
            cmd.env_remove("AEL_NO_DAEMON");
        } else {
            cmd.env("AEL_NO_DAEMON", "1");
        }
        let output = cmd.args(args).output().unwrap();
        assert_eq!(
            output.status.code(),
            Some(code),
            "daemon={daemon} {args:?}: {output:?}"
        );
        output
    }
}

impl Drop for Client<'_> {
    fn drop(&mut self) {
        let _ = Command::new(env!("CARGO_BIN_EXE_ael"))
            .current_dir(self.0)
            .env_remove("AEL_NO_DAEMON")
            .env_remove("AEL_BASE")
            .args(["serve", "--stop"])
            .output();
    }
}

#[test]
fn missing_verifier_alone_preserves_pins_locally_and_over_uds() {
    let mut repo = TestRepo::new();
    repo.with_kcl_mod("clock", &[])
        .spec(
            "system.k",
            &kcl(r#"
ael.Component("clock") { title = "Clock", statement = "Read the counter." }
ael.Operation(ref.component("clock"), "tick") { title = "Tick", statement = "Return one." }
impl.Bind(ref.component("clock")) { code = [impl.glob("src/**")] }
impl.Bind(ref.component("clock").operation("tick")) {
    code = [impl.symbol("tick", file = "src/lib.rs")]
    verifiers = [impl.symbol("checks_tick", file = "tests/clock.rs")]
}
"#),
        )
        .write(
            "Cargo.toml",
            "[package]\nname = \"clock\"\nversion = \"0.1.0\"\nedition = \"2024\"\n",
        )
        .write("src/lib.rs", "pub fn tick() -> u32 { 1 }\n")
        .write(FILE, TEST);
    let pin = repo.path(".ael/ael.pins");
    let root = repo.root().to_owned();
    let cli = Client(&root);
    cli.run(false, &["pin"], 0);
    repo.commit("pin a test separately from its implementation");
    let before = fs::read(&pin).unwrap();
    cli.run(true, &["check", "--strict"], 0);
    cli.run(true, &["serve", "--status"], 0);

    for missing_file in [true, false] {
        if missing_file {
            repo.remove(FILE);
        } else {
            repo.write(FILE, &TEST.replace("checks_tick", "another_test"));
        }
        for daemon in [false, true] {
            let check = cli.run(daemon, &["check", "--json"], 1);
            let report: CheckReport = serde_json::from_slice(&check.stdout).unwrap();
            assert!(report.evaluated().is_some());
            assert!(
                report
                    .diagnostics()
                    .iter()
                    .any(|d| d.rule == Rule::BindMissingVerifier)
            );
            assert!(
                report
                    .diagnostics()
                    .iter()
                    .all(|d| d.rule != Rule::BindBrokenAnchor)
            );
            cli.run(daemon, &["pin", "--json"], 1);
            assert_eq!(fs::read(&pin).unwrap(), before);
        }
        repo.write(FILE, TEST);
        for daemon in [true, false] {
            cli.run(daemon, &["pin", "--json"], 0);
            assert_eq!(fs::read(&pin).unwrap(), before);
            cli.run(daemon, &["check", "--strict"], 0);
        }
    }
}
