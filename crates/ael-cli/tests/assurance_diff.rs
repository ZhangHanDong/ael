//! Public, offline evidence comparison with a real checked-inventory shape.
// Keep each module segment aligned with its file so that independent
// receipt replay can identify the target and the exact test.
mod assurance {
    use super::{collect, fixture, http, plan, run};

    mod delivery;
}
#[path = "support/http.rs"]
mod http;

use std::fs;
use std::process::{Command, Output};

use ael_model::assurance::AssuranceStatus;
use ael_model::assurance::diff::{CheckDisposition, ComparisonMode, EvidenceDiff, ReuseReason};
use ael_testkit::{TestRepo, kcl};
use serde_json::{Value, json};

const SPEC: &str = r#"
ael.Component("app") { title = "App", statement = "Serve both regions." }
impl.Bind(ref.component("app")) { code = [impl.glob("src/**")] }
ael.Requirement("available") { title = "Ready", statement = "Both regions must work." }
impl.Bind(ref.requirement("available")) {
    obligations = [
        impl.Obligation("regional") {
            property = "The endpoint responds."
            critical = True
            scopes = ["left", "right"]
            requires = [impl.Verify {
                method = "node_test"
                verifier = impl.file("tests/endpoints.mjs")
                argument = "Check each named endpoint."
            }]
        }
    ]
}
"#;

fn run(repo: &TestRepo, args: &[&str], code: i32) -> Output {
    let out = Command::new(env!("CARGO_BIN_EXE_ael"))
        .current_dir(repo.root())
        .env("AEL_NO_DAEMON", "1")
        .env_remove("AEL_BASE")
        .env("GIT_CONFIG_GLOBAL", "/dev/null")
        .env("GIT_CONFIG_NOSYSTEM", "1")
        .args(args)
        .output()
        .unwrap();
    assert_eq!(
        out.status.code(),
        Some(code),
        "{args:?}: {}",
        String::from_utf8_lossy(&out.stderr)
    );
    out
}

fn fixture() -> TestRepo {
    let mut repo = TestRepo::new();
    repo.with_kcl_mod("availability", &[])
        .spec("system.k", &kcl(SPEC))
        .write("src/lib.rs", "pub fn healthy() -> bool { true }\n")
        .write(
            "tests/endpoints.mjs",
            r#"
import {test} from 'node:test';
import {appendFileSync,existsSync,writeFileSync} from 'node:fs';
if(process.env.AEL_TEST_SLOW_CAPTURE){
  writeFileSync('.cache/ready','');
  const deadline = Date.now() + 30000;
  while(!existsSync('.cache/resume') && Date.now() < deadline) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,20);
  }
}
for (const name of ['left','right']) test(name, () => appendFileSync('called.txt', name));
"#,
        )
        .write("input.txt", "0")
        .write(".gitignore", "/.cache/\n/runs/\n/called.txt\n");
    repo.write("plan.json", &plan().to_string());
    run(&repo, &["pin"], 0);
    repo.commit("own both obligations");
    repo
}

fn plan() -> Value {
    let checks = ["left", "right"].map(|name| {
        json!({
            "claim":"requirement.available","obligation":"regional","scope":name,
            "verifier":"file:tests/endpoints.mjs",
            "inputs": if name == "left" {vec!["input.txt"]} else {vec![]},
            "runner":{"tool":"node_test","file":"tests/endpoints.mjs","test":name}
        })
    });
    json!({"version":1,"checks":checks})
}

fn diff(repo: &TestRepo, extra: &[&str], expected: i32) -> EvidenceDiff {
    let mut args = vec!["assurance", "diff", "--from", "runs/first", "--json"];
    args.extend_from_slice(extra);
    serde_json::from_slice(&run(repo, &args, expected).stdout).unwrap()
}

fn collect(repo: &TestRepo, dir: &str, extra: &[&str], code: i32) {
    fs::create_dir_all(repo.path("runs")).unwrap();
    let mut args = vec![
        "assurance",
        "collect",
        "--plan",
        "plan.json",
        "--out",
        dir,
        "--require-complete",
    ];
    args.extend_from_slice(extra);
    run(repo, &args, code);
}

#[test]
fn omitted_selection_remains_visible_and_stops_the_audit() {
    let repo = fixture();
    collect(&repo, "runs/first", &[], 0);
    let mut reduced = plan();
    reduced["checks"].as_array_mut().unwrap().remove(0);
    repo.write("plan.json", &reduced.to_string());
    let before = fs::read(repo.path("called.txt")).unwrap();
    let report = diff(
        &repo,
        &[
            "--plan",
            "plan.json",
            "--require-complete",
            "--graph-base",
            "HEAD",
        ],
        1,
    );
    assert_eq!(report.mode, ComparisonMode::Workspace);
    assert_eq!(report.audit_passed, Some(false));
    assert!(!report.to.passed);
    assert!(report.graph.is_some());
    assert_eq!(report.totals.missing_selections, 1);
    assert_eq!(report.totals.removed_selections, 1);
    assert_eq!(report.totals.reused, 1);
    assert_eq!(report.checks.len(), 2);
    assert_eq!(
        report.checks[0].disposition,
        CheckDisposition::MissingSelection
    );
    assert!(report.checks[0].previously_selected);
    assert_eq!(report.checks[1].disposition, CheckDisposition::Reusable);
    assert_eq!(before, fs::read(repo.path("called.txt")).unwrap());
}

#[test]
fn forecast_and_recorded_execution_have_separate_provenance() {
    let repo = fixture();
    collect(&repo, "runs/first", &[], 0);
    let args = ["--plan", "plan.json", "--require-complete"];
    let initial = diff(&repo, &args, 0);
    assert!(initial.to.passed);
    assert_eq!(initial.to.coverage.supported_scopes, 2);
    repo.write("input.txt", "1");
    let forecast = diff(&repo, &args, 0);
    assert!(forecast.from.passed);
    assert!(!forecast.to.passed);
    assert_eq!(forecast.to.coverage.stale_records, 2);
    assert_eq!(forecast.totals.reused, 1);
    assert_eq!(forecast.totals.executions, 1);
    let changed = &forecast.checks[0];
    assert_eq!(changed.disposition, CheckDisposition::Stale);
    assert_eq!(
        changed.execution.as_ref().unwrap().reason,
        ReuseReason::InputsChanged
    );
    assert_eq!(forecast.checks[1].disposition, CheckDisposition::Reusable);
    assert_eq!(forecast.checks[1].after, Some(AssuranceStatus::Unverified));
    collect(&repo, "runs/second", &["--reuse", "runs/first"], 0);
    let before = fs::read(repo.path("called.txt")).unwrap();
    repo.remove("runs/first/report.json");
    repo.write("runs/second/report.json", "{}");
    repo.remove("tests/endpoints.mjs");
    let recorded = diff(&repo, &["--to", "runs/second"], 0);
    assert_eq!(recorded.mode, ComparisonMode::Runs);
    assert_eq!(recorded.totals, forecast.totals);
    assert_eq!(recorded.from.independent_approval, None);
    assert!(recorded.from.commit.is_some());
    assert_eq!(recorded.from.dirty, Some(false));
    assert_eq!(recorded.to.dirty, Some(true));
    assert_eq!(recorded.from.commit, recorded.to.commit);
    assert!(recorded.from.collected_at.is_some());
    assert_eq!(recorded.to.toolchain, recorded.from.toolchain);
    assert_eq!(recorded.to.revision, forecast.to.revision);
    assert!(recorded.from.passed && recorded.to.passed);
    assert_eq!(
        recorded.checks[1]
            .execution
            .as_ref()
            .unwrap()
            .executed_at_revision
            .as_ref(),
        Some(&recorded.from.revision)
    );
    assert!(
        recorded
            .checks
            .iter()
            .all(|d| d.disposition == CheckDisposition::VerifiedWithinScope)
    );
    assert_eq!(before, fs::read(repo.path("called.txt")).unwrap());
    repo.remove("runs/first/capture.json");
    let legacy = diff(&repo, &["--to", "runs/second"], 0);
    assert!(legacy.from.commit.is_none() && legacy.from.collected_at.is_none());
    assert!(legacy.to.commit.is_some() && legacy.from.passed);
    repo.write("runs/second/receipts.json", "[]");
    run(
        &repo,
        &[
            "assurance",
            "diff",
            "--from",
            "runs/first",
            "--to",
            "runs/second",
        ],
        2,
    );
}

#[test]
fn shared_execution_is_counted_once_and_corrupt_logs_block_comparison() {
    let repo = fixture();
    collect(&repo, "runs/first", &[], 0);
    let mut shared = plan();
    for check in shared["checks"].as_array_mut().unwrap() {
        check["inputs"] = json!([]);
        check["runner"]["test"] = json!("right");
        check["share_execution"] = json!(true);
    }
    repo.write("plan.json", &shared.to_string());
    let forecast = diff(
        &repo,
        &[
            "--plan",
            "plan.json",
            "--graph-base",
            "HEAD",
            "--require-complete",
        ],
        0,
    );
    assert!(forecast.graph.is_some());
    assert_eq!(forecast.totals.shared, 1);
    assert_eq!(forecast.totals.executions, 1);
    assert_eq!(
        forecast.checks[0].execution.as_ref().unwrap().reason,
        ReuseReason::RunnerChanged
    );
    collect(&repo, "runs/second", &["--reuse", "runs/first"], 0);
    let diff = diff(&repo, &["--to", "runs/second"], 0);
    assert_eq!(diff.totals, forecast.totals);
    assert_eq!(
        diff.checks[1]
            .execution
            .as_ref()
            .unwrap()
            .shared_with
            .as_ref(),
        Some(&diff.checks[0].check)
    );
    let ledger: Value =
        serde_json::from_slice(&fs::read(repo.path("runs/second/evidence.json")).unwrap()).unwrap();
    repo.write(
        &format!(
            "runs/second/{}",
            ledger["records"][0]["artifact"].as_str().unwrap()
        ),
        "corrupt",
    );
    run(
        &repo,
        &[
            "assurance",
            "diff",
            "--from",
            "runs/first",
            "--to",
            "runs/second",
            "--json",
        ],
        2,
    );
}
