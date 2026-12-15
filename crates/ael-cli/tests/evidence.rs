//! Real command-line runs in disposable, dependency-free Cargo workspaces.

use std::fs;
use std::process::{Command, Output};

use ael_engine::CheckReport;
use ael_model::assurance::{AssuranceReport, AssuranceStatus, EvidenceBundle, EvidenceResult};
use ael_testkit::{TestRepo, kcl};
use serde_json::{Value, json};

struct Project {
    repo: TestRepo,
    outside: tempfile::TempDir,
}

impl Project {
    fn new(test_body: &str) -> Self {
        Self::with_review(test_body, false)
    }

    fn with_review(test_body: &str, review: bool) -> Self {
        let repo = TestRepo::new();
        repo.with_kcl_mod("counter", &[])
            .spec(
                "system.k",
                &kcl(r#"
ael.Component("counter") { title = "Counter", statement = "Count admissions." }
impl.Bind(ref.component("counter")) { owns = [impl.glob("src/**")] }
ael.Requirement("limit") { title = "Cap", statement = "At most eight." }
impl.Bind(ref.requirement("limit")) {
    obligations = [
        impl.Obligation("cap") {
            property = "The ninth admission waits."
            scopes = ["saturated"]
            critical = True
            requires = [impl.Verify {
                method = "cargo_test"
                independent_review = REVIEW
                verifier = impl.symbol("rejects_ninth", file = "tests/cap.rs")
                argument = "Attempt a ninth admission and observe rejection."
            }]
        }
        impl.Obligation("lint") {
            property = "Clippy completes without warnings."
            scopes = ["all_targets"]
            requires = [impl.Verify {
                method = "cargo_clippy"
                verifier = impl.file("Cargo.toml")
                argument = "Treat all lint warnings as errors on all package targets."
            }]
        }
    ]
}
"#)
                .replace("REVIEW", if review { "True" } else { "False" }),
            )
            .write(
                "Cargo.toml",
                "[package]\nname='counter'\nversion='0.1.0'\nedition='2021'\n",
            )
            .write(
                "Cargo.lock",
                "version = 3\n[[package]]\nname = \"counter\"\nversion = \"0.1.0\"\n",
            )
            .write(
                "src/lib.rs",
                "pub fn admits(previous: u8) -> bool { previous < 8 }\n",
            )
            .write("tests/cap.rs", test_body)
            .write("limits.txt", "8\n");
        let s = Self {
            repo,
            outside: tempfile::tempdir().unwrap(),
        };
        s.call(&["lock"], 0);
        s.plan(json!([Self::case(), Self::lint()]));
        s
    }

    fn case() -> Value {
        json!({"claim":"requirement.limit","obligation":"cap","scope":"saturated",
            "verifier":"symbol:tests/cap.rs#rejects_ninth",
            "runner":{"tool":"cargo_test","package":"counter","target":"test:cap","test":"rejects_ninth"}})
    }
    fn lint() -> Value {
        json!({"claim":"requirement.limit","obligation":"lint","scope":"all_targets",
            "verifier":"file:Cargo.toml",
            "runner":{"tool":"cargo_clippy","package":"counter","manifest":"Cargo.toml"}})
    }
    fn plan(&self, cases: Value) {
        self.repo.write(
            "run.json",
            &json!({"version":1,"inputs":["limits.txt"],"checks":cases}).to_string(),
        );
    }

    fn call(&self, args: &[&str], code: i32) -> Output {
        let output = Command::new(env!("CARGO_BIN_EXE_ael"))
            .current_dir(self.repo.root())
            .env("AEL_NO_DAEMON", "1")
            .env_remove("AEL_BASE")
            .env("CARGO_NET_OFFLINE", "true")
            .env("CARGO_TARGET_DIR", self.outside.path().join("target"))
            .env("GIT_CONFIG_GLOBAL", "/dev/null")
            .env("GIT_CONFIG_NOSYSTEM", "1")
            .args(args)
            .output()
            .unwrap();
        assert_eq!(
            output.status.code(),
            Some(code),
            "{args:?}\n{}\n{}",
            String::from_utf8_lossy(&output.stderr),
            String::from_utf8_lossy(&output.stdout)
        );
        output
    }
    fn collect(&self, dir: &str, code: i32) -> AssuranceReport {
        let output = self.call(
            &[
                "assurance",
                "collect",
                "--plan",
                "run.json",
                "--out",
                dir,
                "--json",
            ],
            code,
        );
        assessment(&output)
    }
}

fn assessment(output: &Output) -> AssuranceReport {
    let report: CheckReport = serde_json::from_slice(&output.stdout).unwrap();
    report.evaluated().unwrap().assurance.clone().unwrap()
}

const PASS: &str = "#[test]\nfn rejects_ninth() { assert!(!counter::admits(8)); }\n";

#[test]
fn collects_real_cargo_and_clippy_results_and_replays_content_addressed_logs() {
    let project = Project::new(PASS);
    let report = project.collect("run", 0);
    assert!(report.passed);
    assert_eq!(report.coverage.supported_scopes, 2);
    let replay = assessment(&project.call(&["check", "assurance", "verify", "run", "--json"], 0));
    assert_eq!(replay, report);
    project.call(
        &["assurance", "collect", "--plan", "run.json", "--out", "run"],
        2,
    );
    project.repo.write("limits.txt", "9\n");
    let stale = assessment(&project.call(&["assurance", "verify", "run", "--json"], 1));
    assert_eq!(stale.coverage.stale_records, 2);
    assert_eq!(stale.coverage.supported_scopes, 0);
    let bundle: EvidenceBundle =
        serde_json::from_slice(&fs::read(project.repo.path("run/evidence.json")).unwrap()).unwrap();
    fs::write(
        project.repo.path("run").join(&bundle.records[0].artifact),
        b"{}",
    )
    .unwrap();
    project.call(&["assurance", "verify", "run", "--json"], 2);
}

#[test]
fn clippy_cannot_claim_a_dependency_and_all_workspace_manifests_affect_freshness() {
    let project = Project::new(PASS);
    project.repo.spec(
        "consumer.k",
        &kcl(r#"
ael.Component("consumer") { title = "Consumer", statement = "Use the counter." }
impl.Bind(ref.component("consumer")) { owns = [impl.glob("consumer/src/**")] }
"#),
    );
    project.repo.write("Cargo.toml", "[package]\nname='counter'\nversion='0.1.0'\nedition='2021'\n[workspace]\nmembers=['consumer']\n")
        .write("consumer/Cargo.toml", "[package]\nname='consumer'\nversion='0.1.0'\nedition='2021'\n[dependencies]\ncounter={path='..'}\n")
        .write("consumer/src/lib.rs", "pub use counter::admits;\n");
    assert!(
        Command::new("cargo")
            .args(["generate-lockfile", "--offline"])
            .current_dir(project.repo.root())
            .status()
            .unwrap()
            .success()
    );
    project.call(&["lock"], 0);
    let mut lint = Project::lint();
    lint["runner"]["package"] = json!("consumer");
    project.plan(json!([Project::case(), lint]));
    project.call(
        &[
            "assurance",
            "collect",
            "--plan",
            "run.json",
            "--out",
            "wrong",
        ],
        2,
    );
    assert!(!project.repo.path("wrong").exists());
    project.plan(json!([Project::case(), Project::lint()]));
    assert!(project.collect("run", 0).passed);
    let manifest = fs::read_to_string(project.repo.path("consumer/Cargo.toml")).unwrap();
    project.repo.write(
        "consumer/Cargo.toml",
        &format!("{manifest}\n[features]\nother=[]\n"),
    );
    let stale = assessment(&project.call(&["assurance", "verify", "run", "--json"], 1));
    assert_eq!(stale.coverage.stale_records, 2);
}

#[test]
fn a_failed_optional_runner_changes_the_saved_verdict_and_replay() {
    let project = Project::new(PASS);
    project.repo.write(
        "src/lib.rs",
        "pub fn admits(previous: u8) -> bool { previous < 8 }\nfn unused() {}\n",
    );
    let collected = project.collect("run", 1);
    assert_eq!(collected.coverage.supported_scopes, 1);
    assert_eq!(collected.coverage.critical_gaps, 0);
    assert!(!collected.passed);
    let saved: CheckReport =
        serde_json::from_slice(&fs::read(project.repo.path("run/report.json")).unwrap()).unwrap();
    assert!(!saved.passed());
    assert_eq!(
        collected,
        assessment(&project.call(&["assurance", "verify", "run", "--json"], 1))
    );
}

#[test]
fn ignored_failed_and_zero_matching_tests_never_supply_positive_evidence() {
    for body in [
        "#[test]\n#[ignore]\nfn rejects_ninth() {}\n",
        "#[test]\nfn rejects_ninth() { panic!() }\n",
        "#[cfg(any())]\n#[test]\nfn rejects_ninth() {}\n",
    ] {
        let project = Project::new(body);
        project.plan(json!([Project::case()]));
        let report = project.collect("results", 1);
        assert_eq!(report.coverage.supported_scopes, 0);
        assert_eq!(
            report.observations[0].record.result,
            EvidenceResult::Inconclusive
        );
        assert!(
            report
                .claims
                .iter()
                .all(|item| item.status != AssuranceStatus::VerifiedWithinScope)
        );
    }
}

#[test]
fn invalid_bindings_or_readonly_conflicts_stop_before_execution() {
    let mut project = Project::new(PASS);
    let mut case = Project::case();
    case["scope"] = json!("other");
    project.plan(json!([case]));
    let args = [
        "assurance",
        "collect",
        "--plan",
        "run.json",
        "--out",
        "results",
        "--json",
    ];
    project.call(&args, 2);
    let mut case = Project::case();
    case["runner"]["test"] = json!("another_test");
    project.plan(json!([case]));
    project.call(&args, 2);
    let case = Project::case();
    project.plan(json!([case, case]));
    project.call(&args, 2);
    project.plan(json!([Project::case()]));
    project.repo.commit("Lock the fixture");
    project.repo.spec("extra.k", "# Not reviewed\n");
    project.call(&args, 3);
    assert!(!project.repo.path("results").exists());
}

#[test]
fn changes_made_during_execution_do_not_publish_a_bundle() {
    let project = Project::new(
        "#[test]\nfn rejects_ninth() { std::fs::write(\"src/lib.rs\", \"// changed\").unwrap(); }\n",
    );
    project.plan(json!([Project::case()]));
    project.call(
        &[
            "assurance",
            "collect",
            "--plan",
            "run.json",
            "--out",
            "run",
            "--json",
        ],
        2,
    );
    assert!(!project.repo.path("run/evidence.json").exists());
}

#[test]
fn a_passing_namesake_in_a_different_target_cannot_support_the_bound_test() {
    let project = Project::new("#[test]\nfn rejects_ninth() { panic!() }\n");
    project.repo.write("tests/unrelated.rs", PASS);
    let mut case = Project::case();
    case["runner"]["target"] = json!("test:unrelated");
    project.plan(json!([case]));
    let report = project.collect("wrong_target", 1);
    assert_eq!(report.coverage.supported_scopes, 0);
    assert_eq!(
        report.observations[0].record.result,
        EvidenceResult::Inconclusive
    );
}

#[test]
fn sharing_preserves_each_case_and_rejects_forged_execution_origins() {
    let project = Project::new(
        r#"#[test]
fn rejects_ninth() {
    use std::io::Write;
    let mut calls = std::fs::OpenOptions::new().append(true).create(true).open("calls.txt").unwrap();
    writeln!(calls, "run").unwrap();
    assert!(!counter::admits(8));
}
"#,
    );
    let spec = fs::read_to_string(project.repo.path(".ael/system.k")).unwrap();
    project.repo.spec(
        "system.k",
        &spec.replace(
            r#"scopes = ["saturated"]"#,
            r#"scopes = ["saturated", "also_saturated", "different_input", "separate"]"#,
        ),
    );
    project.call(&["lock"], 0);
    let mut cases = Vec::new();
    for scope in ["saturated", "also_saturated", "different_input", "separate"] {
        let mut case = Project::case();
        case["scope"] = json!(scope);
        if scope != "separate" {
            case["share_execution"] = json!(true);
        }
        if scope == "different_input" {
            case["inputs"] = json!(["limits.txt"]);
        }
        cases.push(case);
    }
    project.plan(json!(cases));
    let report = project.collect("run", 0);
    assert_eq!(report.coverage.supported_scopes, 4);
    let replay = ["assurance", "verify", "run", "--json"];
    assert_eq!(assessment(&project.call(&replay, 0)), report);
    assert_eq!(
        fs::read_to_string(project.repo.path("calls.txt"))
            .unwrap()
            .lines()
            .count(),
        3
    );
    let path = project.repo.path("run/receipts.json");
    let mut receipts: Value = serde_json::from_slice(&fs::read(&path).unwrap()).unwrap();
    assert_eq!(receipts[1]["shared_with"], 0);
    for i in [0, 2, 3] {
        assert!(receipts[i].get("shared_with").is_none());
    }
    receipts[1]["shared_with"] = json!(2);
    fs::write(path, serde_json::to_vec(&receipts).unwrap()).unwrap();
    project.call(&replay, 2);
}

#[test]
fn reuse_matches_dependencies_and_replays_only_supported_observations() {
    let project = Project::new(
        r#"#[test]
fn rejects_ninth() {
    use std::io::Write;
    let mut file = std::fs::OpenOptions::new().append(true).create(true).open("invocations.txt").unwrap();
    writeln!(file, "run").unwrap();
    assert!(!counter::admits(8));
}
"#,
    );
    project.repo.write("clippy-input.txt", "lint-v1");
    let mut lint = Project::lint();
    lint["inputs"] = json!(["clippy-input.txt"]);
    project.plan(json!([Project::case(), lint]));
    fs::create_dir(project.repo.path("runs")).unwrap();
    let first = project.collect("runs/1", 0);
    let impact = |from: &str| -> Value {
        serde_json::from_slice(
            &project
                .call(
                    &[
                        "assurance",
                        "impact",
                        "--from",
                        from,
                        "--plan",
                        "run.json",
                        "--json",
                    ],
                    0,
                )
                .stdout,
        )
        .unwrap()
    };
    let replay = |from: &str, to: &str| {
        assessment(&project.call(
            &[
                "assurance",
                "collect",
                "--plan",
                "run.json",
                "--out",
                to,
                "--reuse",
                from,
                "--json",
            ],
            0,
        ))
    };
    let calls = || {
        fs::read_to_string(project.repo.path("invocations.txt"))
            .unwrap()
            .lines()
            .count()
    };
    assert_eq!(impact("runs/1")[0]["reason"], "reusable");
    project.repo.write("clippy-input.txt", "lint-v2");
    let changes = impact("runs/1");
    assert_eq!(changes[0]["reason"], "reusable");
    assert_eq!(changes[1]["reason"], "inputs_changed");
    let second = replay("runs/1", "runs/2");
    assert_ne!(first.revision, second.revision);
    assert_eq!(calls(), 1);
    let receipts: Value =
        serde_json::from_slice(&fs::read(project.repo.path("runs/2/receipts.json")).unwrap())
            .unwrap();
    assert_eq!(receipts[0]["executed_at_revision"], first.revision);
    assert_eq!(receipts[1]["executed_at_revision"], second.revision);
    assert_eq!(
        second,
        assessment(&project.call(&["assurance", "verify", "runs/2", "--json"], 0))
    );
    project.repo.write(
        "src/lib.rs",
        "pub fn admits(previous: u8) -> bool { previous <= 7 }\n",
    );
    assert_eq!(impact("runs/2")[0]["reason"], "workspace_changed");
    replay("runs/2", "runs/3");
    assert_eq!(calls(), 2);
    let listing: Value = serde_json::from_slice(
        &project
            .call(&["assurance", "history", "runs", "--json"], 0)
            .stdout,
    )
    .unwrap();
    assert_eq!(listing.as_array().unwrap().len(), 3);
    assert_eq!(listing[1]["reused"], 1);
    assert_eq!(listing[2]["reused"], 0);
    fs::write(project.repo.path("runs/3/receipts.json"), "[]").unwrap();
    project.call(&["assurance", "history", "runs", "--json"], 1);
    project.call(&["assurance", "verify", "runs/3", "--json"], 2);
}

#[test]
fn trusted_replay_binds_two_distinct_keys_to_roles_cases_and_execution_origins() {
    let project = Project::with_review(PASS, true);
    project.plan(json!([Project::case()]));
    let initial = project.collect("run", 1);
    assert_eq!(initial.coverage.critical_gaps, 1);
    let dir = project.outside.path();
    for role in ["producer", "reviewer"] {
        let key = dir.join(role);
        let status = Command::new("ssh-keygen")
            .args(["-q", "-t", "ed25519", "-N", "", "-f"])
            .arg(&key)
            .status()
            .unwrap();
        assert!(status.success());
        let message = project.call(&["assurance", "statement", "run", "--role", role], 0);
        let statement: Value = serde_json::from_slice(&message.stdout).unwrap();
        assert_eq!(statement["role"], role);
        assert_eq!(statement["evidence"]["revision"], initial.revision);
        let path = project.repo.path(&format!("run/{role}"));
        fs::write(&path, &message.stdout).unwrap();
        let status = Command::new("ssh-keygen")
            .args(["-q", "-Y", "sign", "-n", "ael-assurance-v1", "-f"])
            .arg(&key)
            .arg(path)
            .status()
            .unwrap();
        assert!(status.success());
    }
    let policy = dir.join("policy.json");
    let public_key = |name: &str| fs::read_to_string(dir.join(format!("{name}.pub"))).unwrap();
    let make_policy = |reviewer: &str| {
        let value = json!({"version":1,
            "producer":{"id":"ci","public_key":public_key("producer")},
            "reviewer":{"id":"auditor","public_key":public_key(reviewer)}
        });
        fs::write(&policy, serde_json::to_vec(&value).unwrap()).unwrap();
    };
    let verify = |code| {
        project.call(
            &[
                "assurance",
                "verify",
                "run",
                "--trust",
                policy.to_str().unwrap(),
                "--json",
            ],
            code,
        )
    };
    make_policy("producer");
    verify(2);
    make_policy("reviewer");
    let report = assessment(&verify(0));
    let record = &report.observations[0].record;
    assert_eq!(record.producer, "ssh:ci");
    assert_eq!(record.reviewer.as_deref(), Some("ssh:auditor"));
    assert_eq!(report.coverage.critical_gaps, 0);
    assert_eq!(
        initial,
        assessment(&project.call(&["assurance", "verify", "run", "--json"], 1))
    );
    let receipts = project.repo.path("run/receipts.json");
    let bytes = fs::read(&receipts).unwrap();
    let mut forged: Value = serde_json::from_slice(&bytes).unwrap();
    forged[0]["reason"] = json!("reusable");
    fs::write(&receipts, serde_json::to_vec(&forged).unwrap()).unwrap();
    verify(2);
    fs::write(receipts, bytes).unwrap();
    fs::copy(
        project.repo.path("run/producer.sig"),
        project.repo.path("run/reviewer.sig"),
    )
    .unwrap();
    verify(2);
}
