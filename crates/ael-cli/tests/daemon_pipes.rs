//! A daemon must never extend the lifetime of a build or test runner's pipe.
#![cfg(any(target_os = "linux", target_os = "macos"))]

use std::io::Read;
use std::process::{Command, Stdio};

use ael_testkit::{TestRepo, kcl};
use rustix::fs::{OFlags, fcntl_getfl, fcntl_setfl};
use serde_json::Value;

#[test]
fn auto_start_releases_extra_output_descriptors_before_the_client_exits() {
    let repo = TestRepo::new();
    repo.with_kcl_mod("pipes", &[])
        .write("src/lib.rs", "pub fn tick() {}\n")
        .spec(
            "model.k",
            &kcl(r#"
ael.Component("demo") { title = "Demo", statement = "Run a check." }
impl.Bind(ref.component("demo")) { owns = [impl.glob("src/**")] }
"#),
        );
    let runtime = tempfile::tempdir_in("/tmp").unwrap();
    let cli = env!("CARGO_BIN_EXE_ael");
    let command = |program: &str| {
        let mut cmd = Command::new(program);
        cmd.current_dir(repo.root())
            .env("XDG_RUNTIME_DIR", runtime.path())
            .env_remove("AEL_BASE")
            .env_remove("AEL_NO_DAEMON");
        cmd
    };
    let lock = command(cli)
        .env("AEL_NO_DAEMON", "1")
        .arg("lock")
        .output()
        .unwrap();
    assert!(lock.status.success(), "{lock:?}");

    // A concurrent launcher may accidentally pass an extra writer into a client.
    // Duplicate it deliberately so the regression does not depend on timing.
    let mut child = command("/bin/sh")
        .args(["-c", r#"exec 9>&1; exec "$1" check --json"#, "test", cli])
        .stdout(Stdio::piped())
        .spawn()
        .unwrap();
    let status = child.wait().unwrap();
    let mut pipe = child.stdout.take().unwrap();
    fcntl_setfl(&pipe, fcntl_getfl(&pipe).unwrap() | OFlags::NONBLOCK).unwrap();
    let mut output = vec![];
    let read = pipe.read_to_end(&mut output);
    let server = command(cli).args(["serve", "--status", "--json"]).output();
    let stopped = command(cli).args(["serve", "--stop"]).output().unwrap();

    assert!(status.success());
    let state: Value = serde_json::from_slice(&server.unwrap().stdout).unwrap();
    assert_eq!(state["running"], true);
    assert!(stopped.status.success());
    read.expect("daemon kept an inherited pipe open after the client exited");
    let check: Value = serde_json::from_slice(&output).unwrap();
    assert_eq!(check["status"], "evaluated");
}
