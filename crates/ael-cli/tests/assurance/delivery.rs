//! Cross the CLI, file publication and HTTP boundaries in a disposable worktree.
use super::http::{http_raw_request, spawn_http_server};
use super::{collect, fixture, plan};
use ael_model::assurance::delivery::{DeliveryAttempt as Attempt, DeliverySnapshot, InputMatch};
use std::ffi::OsStr;
use std::fs;
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

const FIRST: &str = ".cache/assurance/first";
const SECOND: &str = ".cache/assurance/second/evidence";
const ENDPOINT: &str = "/api/w/self/delivery";

fn read(addr: &str, ws: &str) -> DeliverySnapshot {
    let (status, headers, body) = http_raw_request(addr, "GET", &format!("/api/w/{ws}/delivery"));
    assert_eq!(status, 200);
    assert!(
        headers
            .to_ascii_lowercase()
            .contains("cache-control: no-store")
    );
    assert!(!body.contains("called.txt") && !body.contains("console.log"));
    serde_json::from_str(&body).unwrap()
}

#[test]
fn local_delivery_requires_managed_output_and_rechecks_source_plan_and_inputs() {
    let repo = fixture();
    let (_server, addr) = spawn_http_server(repo.root(), &[OsStr::new("--api-only")]);
    assert_eq!(read(&addr, "self"), DeliverySnapshot::default());
    collect(&repo, "runs/private", &[], 0);
    assert_eq!(read(&addr, "self"), DeliverySnapshot::default());
    assert!(!repo.path(".cache/assurance/latest.json").exists());
    collect(&repo, FIRST, &[], 0);
    let first = read(&addr, "self");
    assert_eq!(first.attempt, Attempt::Completed);
    assert_eq!(first.inputs, InputMatch::Matching);
    let last = first.latest.as_ref().unwrap();
    assert!(last.report.passed && last.comparison.is_none());
    assert!(last.origin.independent_approval.is_none());
    assert_eq!(
        first.current_workspace.as_ref(),
        Some(&last.origin.workspace)
    );
    assert_eq!(last.report.coverage.supported_scopes, 2);
    let original = fs::read(repo.path("called.txt")).unwrap();
    repo.write(&format!("{FIRST}/report.json"), "{}");
    assert_eq!(first, read(&addr, "self"));
    repo.write("src/lib.rs", "pub fn healthy() -> bool { false }\n");
    assert_eq!(read(&addr, "self").inputs, InputMatch::Changed);
    repo.write("src/lib.rs", "pub fn healthy() -> bool { true }\n");
    repo.write("Cargo.lock", "new");
    assert_eq!(read(&addr, "self").inputs, InputMatch::Changed);
    repo.remove("Cargo.lock");
    let mut reduced = plan();
    reduced["checks"].as_array_mut().unwrap().pop();
    repo.write("plan.json", &reduced.to_string());
    assert_eq!(read(&addr, "self").inputs, InputMatch::Changed);
    repo.write("plan.json", &plan().to_string());
    repo.write("input.txt", "updated");
    assert_eq!(read(&addr, "self").inputs, InputMatch::Changed);
    assert_eq!(original, fs::read(repo.path("called.txt")).unwrap());
    collect(&repo, SECOND, &["--reuse", FIRST], 0);
    let next = read(&addr, "self");
    assert_eq!(next.inputs, InputMatch::Matching);
    let current = next.latest.unwrap();
    let compared = current.comparison.unwrap();
    assert_eq!(compared.from, last.origin);
    assert_eq!(compared.to, current.origin);
    assert_eq!((compared.totals.reused, compared.totals.executions), (1, 1));
    repo.write("tests/endpoints.mjs", "// changed verifier\n");
    assert_eq!(read(&addr, "self").inputs, InputMatch::Blocked);
}

#[test]
fn failed_collection_corruption_and_a_foreign_pointer_never_restore_a_pass() {
    let repo = fixture();
    let other = fixture();
    let named = format!("peer={}", other.root().display());
    let (_server, addr) = spawn_http_server(
        repo.root(),
        &[
            OsStr::new("--api-only"),
            OsStr::new("--workspace"),
            OsStr::new(&named),
        ],
    );
    collect(&repo, FIRST, &[], 0);
    let saved = read(&addr, "self");
    assert_eq!(saved.attempt, Attempt::Completed);
    assert_eq!(read(&addr, "peer").attempt, Attempt::None);
    assert_eq!(
        http_raw_request(&addr, "GET", "/api/w/unknown/delivery").0,
        404
    );
    for field in ["path", "run", "trust", "plan", "command", "base"] {
        assert_eq!(
            http_raw_request(&addr, "GET", &format!("{ENDPOINT}?{field}=test")).0,
            400
        );
    }
    assert_eq!(http_raw_request(&addr, "POST", ENDPOINT).0, 405);
    let latest = ".cache/assurance/latest.json";
    let data = fs::read(repo.path(latest)).unwrap();
    other.write_bytes(latest, &data);
    assert_eq!(read(&addr, "peer").attempt, Attempt::Unavailable);
    repo.write("plan.json", "{}");
    collect(&repo, SECOND, &[], 2);
    let failed = read(&addr, "self");
    assert_eq!(failed.attempt, Attempt::Failed);
    assert!(failed.generation > saved.generation);
    assert_eq!(saved.latest, failed.latest);
    let pointer: serde_json::Value = serde_json::from_slice(&data).unwrap();
    let file = format!(
        ".cache/assurance/delivery-{}.json",
        pointer["snapshot"].as_str().unwrap()
    );
    repo.write(&file, "{}");
    let damaged = read(&addr, "self");
    assert_eq!(damaged.attempt, Attempt::Unavailable);
    assert_eq!(damaged.latest, None);
    repo.write(latest, "bad");
    assert_eq!(read(&addr, "self"), damaged);
}

#[cfg(unix)]
#[test]
fn links_in_the_cache_and_declared_input_paths_are_not_followed() {
    use std::os::unix::fs::symlink;
    let repo = fixture();
    let outside = fixture();
    collect(&repo, FIRST, &[], 0);
    let (_server, addr) = spawn_http_server(repo.root(), &[OsStr::new("--api-only")]);
    assert_eq!(read(&addr, "self").inputs, InputMatch::Matching);
    repo.remove("input.txt");
    symlink(outside.path("input.txt"), repo.path("input.txt")).unwrap();
    assert_ne!(read(&addr, "self").inputs, InputMatch::Matching);
    let pointer = ".cache/assurance/latest.json";
    fs::rename(repo.path(pointer), outside.path("outside.json")).unwrap();
    symlink(outside.path("outside.json"), repo.path(pointer)).unwrap();
    assert_eq!(read(&addr, "self").attempt, Attempt::Unavailable);
    fs::rename(repo.path(".cache/assurance"), outside.path("cache")).unwrap();
    symlink(outside.path("cache"), repo.path(".cache/assurance")).unwrap();
    assert_eq!(read(&addr, "self").attempt, Attempt::Unavailable);
    collect(&repo, SECOND, &[], 2);
    assert!(!outside.path("cache/second").exists());
}

#[test]
fn a_late_completion_cannot_replace_a_newer_attempt() {
    let repo = fixture();
    let (_server, addr) = spawn_http_server(repo.root(), &[OsStr::new("--api-only")]);
    let slow = Command::new(env!("CARGO_BIN_EXE_ael"))
        .current_dir(repo.root())
        .env("AEL_NO_DAEMON", "1")
        .env_remove("AEL_BASE")
        .env("AEL_TEST_SLOW_CAPTURE", "1")
        .args([
            "assurance",
            "collect",
            "--out",
            FIRST,
            "--plan",
            "plan.json",
            "--require-complete",
        ])
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    let start = Instant::now();
    while !repo.path(".cache/ready").is_file() {
        assert!(start.elapsed() < Duration::from_secs(20));
        std::thread::sleep(Duration::from_millis(20));
    }
    let pending = read(&addr, "self");
    assert_eq!(pending.attempt, Attempt::Collecting);
    assert!(pending.latest.is_none());
    collect(&repo, SECOND, &[], 0);
    let newest = read(&addr, "self");
    assert_eq!(newest.attempt, Attempt::Completed);
    assert!(newest.generation > pending.generation);
    repo.write(".cache/resume", "");
    let late = slow.wait_with_output().unwrap();
    assert!(
        late.status.success(),
        "{}",
        String::from_utf8_lossy(&late.stderr)
    );
    assert_eq!(read(&addr, "self"), newest);
}

#[cfg(unix)]
#[test]
fn an_alias_of_the_worktree_does_not_hide_a_managed_collection() {
    let repo = fixture();
    let tmp = tempfile::tempdir().unwrap();
    let alias = tmp.path().join("alias");
    std::os::unix::fs::symlink(repo.root(), &alias).unwrap();
    let out = alias.join(SECOND);
    let plan = alias.join("plan.json");
    super::run(
        &repo,
        &[
            "assurance",
            "collect",
            "--plan",
            plan.to_str().unwrap(),
            "--out",
            out.to_str().unwrap(),
            "--require-complete",
        ],
        0,
    );
    let (_server, addr) = spawn_http_server(repo.root(), &[OsStr::new("--api-only")]);
    let visible = read(&addr, "self");
    assert_eq!(visible.attempt, Attempt::Completed);
    assert_eq!(visible.inputs, InputMatch::Matching);
}

#[test]
fn dirty_or_moved_checkout_cannot_inherit_a_clean_snapshot() {
    let mut repo = fixture();
    let (_server, addr) = spawn_http_server(repo.root(), &[OsStr::new("--api-only")]);
    collect(&repo, FIRST, &[], 0);
    let clean = read(&addr, "self");
    assert_eq!(clean.inputs, InputMatch::Matching);
    let origin = &clean.latest.as_ref().unwrap().origin;
    assert_eq!(origin.dirty, Some(false));
    // This file does not change the set of indexed source files.
    repo.write("release-notes.txt", "This is an unverified edit.\n");
    let dirty = read(&addr, "self");
    assert_eq!(dirty.current_workspace, clean.current_workspace);
    assert_eq!(dirty.inputs, InputMatch::Changed);
    repo.remove("release-notes.txt");
    assert_eq!(read(&addr, "self").inputs, InputMatch::Matching);
    repo.write("release-notes.txt", "A new checkout.\n");
    assert_ne!(Some(repo.commit("advance checkout")), origin.commit);
    let advanced = read(&addr, "self");
    assert_eq!(advanced.current_workspace, clean.current_workspace);
    assert_eq!(advanced.inputs, InputMatch::Changed);
    assert_eq!(advanced.latest, clean.latest);
}
