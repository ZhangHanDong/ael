//! Public commands in a disposable, offline workspace. The keys exist only for this fixture.

use std::fs;
use std::process::{Command, Output};

use ael_engine::CheckReport;
use ael_model::assurance::AssuranceReport;
use ael_testkit::{TestRepo, kcl};
use serde_json::{Value, json};

const SPEC: &str = r#"
ael.Component("app") { title = "App", statement = "Enforce the limit." }
impl.Bind(ref.component("app")) { code = [impl.glob("**/src/**")] }
ael.Requirement("limit") { title = "Limit", statement = "No admission at eight." }
impl.Bind(ref.requirement("limit")) {
    obligations = [
        impl.Obligation("at_limit") {
            property = "Reject the ninth admission."
            critical = True
            scopes = ["busy"]
            requires = [impl.Verify {
                method = "cargo_test"
                verifier = impl.symbol("rejects_ninth", file = "app/tests/limit.rs")
                argument = "Compare the returned decision with an independent limit."
            }]
        }
    ]
}
ael.Requirement("independent") { title = "Separate", statement = "Always available." }
impl.Bind(ref.requirement("independent")) {
    obligations = [
        impl.Obligation("online") {
            property = "A healthy probe returns true."
            scopes = ["ready"]
            requires = [impl.Verify {
                method = "cargo_test"
                verifier = impl.symbol("ready", file = "probe/tests/status.rs")
                argument = "Observe the status from the public API."
            }]
        }
    ]
}
"#;

struct Demo {
    repo: TestRepo,
    external: tempfile::TempDir,
    plan: Value,
}

impl Demo {
    fn new(spec: &str) -> Self {
        let repo = TestRepo::new();
        repo.with_kcl_mod("admission", &[])
            .spec("main.k", &kcl(spec))
            .write(
                "Cargo.toml",
                "[workspace]\nresolver='2'\nmembers=['app','reader','limits','probe']\n",
            )
            .write(
                "app/src/lib.rs",
                "pub fn admits(n:u8)->bool{n<policy::limit()}\n",
            )
            .write("reader/src/lib.rs", "pub fn limit()->u8{limits::N}\n")
            .write("limits/src/lib.rs", "pub const N:u8=8;\n")
            .write("probe/src/lib.rs", "pub fn online()->bool{true}\n")
            .write(
                "app/tests/limit.rs",
                "#[test]\nfn rejects_ninth(){assert!(!app::admits(8));}\n",
            )
            .write(
                "probe/tests/status.rs",
                "#[test]\nfn ready(){assert!(probe::online());}\n",
            );
        for (name, deps) in [
            ("app", "policy={package='reader',path='../reader'}"),
            ("reader", "limits={path='../limits'}"),
            ("limits", ""),
            ("probe", ""),
        ] {
            repo.write(&format!("{name}/Cargo.toml"), &format!("[package]\nname='{name}'\nversion='0.1.0'\nedition='2021'\n[dependencies]\n{deps}\n"));
        }
        assert!(
            Command::new("cargo")
                .current_dir(repo.root())
                .args(["generate-lockfile", "--offline"])
                .status()
                .unwrap()
                .success()
        );
        let plan = json!({"version":1,"checks":[
            {"claim":"requirement.limit","obligation":"at_limit","scope":"busy","verifier":"symbol:app/tests/limit.rs#rejects_ninth","runner":{"tool":"cargo_test","package":"app","target":"test:limit","test":"rejects_ninth"}},
            {"claim":"requirement.independent","obligation":"online","scope":"ready","verifier":"symbol:probe/tests/status.rs#ready","runner":{"tool":"cargo_test","package":"probe","target":"test:status","test":"ready"}}
        ]});
        let demo = Self {
            repo,
            external: tempfile::tempdir().unwrap(),
            plan,
        };
        demo.write("plan.json", &demo.plan);
        demo.call(&["pin"], 0);
        demo
    }

    fn write(&self, name: &str, v: &Value) {
        fs::write(self.repo.path(name), serde_json::to_vec_pretty(v).unwrap()).unwrap();
    }

    fn call(&self, args: &[&str], code: i32) -> Output {
        let out = Command::new(env!("CARGO_BIN_EXE_ael"))
            .current_dir(self.repo.root())
            .env("AEL_NO_DAEMON", "1")
            .env_remove("AEL_BASE")
            .env("CARGO_NET_OFFLINE", "true")
            .env("CARGO_TARGET_DIR", self.external.path().join("target"))
            .env("GIT_CONFIG_GLOBAL", "/dev/null")
            .env("GIT_CONFIG_NOSYSTEM", "1")
            .args(args)
            .output()
            .unwrap();
        assert_eq!(
            out.status.code(),
            Some(code),
            "{args:?}\n{}\n{}",
            String::from_utf8_lossy(&out.stderr),
            String::from_utf8_lossy(&out.stdout)
        );
        out
    }

    fn json(&self, args: &[&str], code: i32) -> Value {
        serde_json::from_slice(&self.call(args, code).stdout).unwrap()
    }

    fn collect(&self, dir: &str, code: i32) -> AssuranceReport {
        report(&self.call(
            &[
                "assurance",
                "collect",
                "--plan",
                "plan.json",
                "--out",
                dir,
                "--json",
            ],
            code,
        ))
    }

    fn sign(&self, run: &str) -> Value {
        let outside = self.external.path();
        let mut policy = json!({"version":1});
        for role in ["producer", "reviewer"] {
            let key = outside.join(format!("{role}-key"));
            assert!(
                Command::new("ssh-keygen")
                    .args(["-q", "-t", "ed25519", "-N", "", "-f"])
                    .arg(&key)
                    .status()
                    .unwrap()
                    .success()
            );
            let statement = self.call(&["assurance", "statement", run, "--role", role], 0);
            let file = outside.join(role);
            fs::write(&file, statement.stdout).unwrap();
            assert!(
                Command::new("ssh-keygen")
                    .args(["-q", "-Y", "sign", "-n", "ael-assurance-v1", "-f"])
                    .arg(&key)
                    .arg(&file)
                    .status()
                    .unwrap()
                    .success()
            );
            policy[role] = json!({"id":format!("test-{role}"),"public_key":fs::read_to_string(key.with_extension("pub")).unwrap()});
        }
        policy
    }
}

fn report(out: &Output) -> AssuranceReport {
    serde_json::from_slice::<CheckReport>(&out.stdout)
        .unwrap()
        .evaluated()
        .unwrap()
        .assurance
        .clone()
        .unwrap()
}

#[test]
fn independent_gate_binds_reviewed_selection_and_detached_signers() {
    let demo = Demo::new(SPEC);
    let active = demo.collect("run", 0);
    let outside = demo.external.path();
    let sig = outside.to_str().unwrap();
    let policy_file = outside.join("team.json");
    let policy = policy_file.to_str().unwrap();
    let config = demo.sign("run");
    let install = |v: &Value| fs::write(&policy_file, serde_json::to_vec(v).unwrap()).unwrap();
    let gate = |trust: &str, code| {
        demo.call(
            &[
                "assurance",
                "gate",
                "run",
                "--plan",
                "plan.json",
                "--trust",
                trust,
                "--signatures",
                sig,
                "--json",
            ],
            code,
        )
    };
    install(&config);
    let signed = report(&gate(policy, 0));
    assert!(signed.passed && signed.require_complete);
    assert_eq!(signed.revision, active.revision);
    assert_eq!(signed.observations.len(), 2);
    for o in &signed.observations {
        assert_eq!(o.record.producer, "ssh:test-producer");
        assert_eq!(o.record.reviewer.as_deref(), Some("ssh:test-reviewer"));
    }
    assert_eq!(
        active,
        report(&demo.call(&["assurance", "verify", "run", "--json"], 0))
    );
    let with_intent = |code| {
        demo.call(
            &[
                "assurance",
                "gate",
                "run",
                "--plan",
                "plan.json",
                "--trust",
                policy,
                "--signatures",
                sig,
                "--expect",
                "expect.json",
                "--json",
            ],
            code,
        )
    };
    let mut intent = expectations();
    demo.write("expect.json", &intent);
    assert_eq!(report(&with_intent(0)), signed);
    intent["expectations"][0]["property"] = json!("Reject the seventeenth admission.");
    demo.write("expect.json", &intent);
    let drift: Value = serde_json::from_slice(&with_intent(1).stdout).unwrap();
    assert_eq!(drift["findings"][0]["rule"], "property_changed");
    assert_eq!(drift["passed"], false);
    demo.write("local.json", &config);
    gate("local.json", 2);
    let mut single = config.clone();
    single.as_object_mut().unwrap().remove("reviewer");
    install(&single);
    gate(policy, 2);
    let mut duplicate = config.clone();
    duplicate["reviewer"]["id"] = config["producer"]["id"].clone();
    install(&duplicate);
    gate(policy, 2);
    let mut duplicate = config.clone();
    duplicate["reviewer"]["public_key"] = config["producer"]["public_key"].clone();
    install(&duplicate);
    gate(policy, 2);
    install(&config);
    let mut changed = demo.plan.clone();
    changed["checks"][0]["runner"]["features"] = json!(["other"]);
    demo.write("plan.json", &changed);
    gate(policy, 2);
    demo.write("plan.json", &demo.plan);
    let trusted = [
        "assurance",
        "impact",
        "--from",
        "run",
        "--plan",
        "plan.json",
        "--trust",
        policy,
        "--signatures",
        sig,
        "--json",
    ];
    let impact = demo.json(&trusted, 0);
    assert_eq!(impact[0]["reason"], "reusable");
    let reuse = |out, code| {
        demo.call(
            &[
                "assurance",
                "collect",
                "--reuse",
                "run",
                "--out",
                out,
                "--plan",
                "plan.json",
                "--trust",
                policy,
                "--signatures",
                sig,
                "--json",
            ],
            code,
        )
    };
    let fresh = report(&reuse("new", 0));
    assert!(
        fresh
            .observations
            .iter()
            .all(|o| o.record.reviewer.is_none())
    );
    demo.repo.write("limits/src/lib.rs", "pub const N:u8=9;\n");
    let stale = report(&gate(policy, 1));
    assert_eq!(stale.coverage.stale_records, 2);
    assert_eq!(stale.coverage.supported_scopes, 0);
    assert!(!stale.passed);
    demo.repo.write("limits/src/lib.rs", "pub const N:u8=8;\n");
    fs::remove_file(outside.join("reviewer.sig")).unwrap();
    gate(policy, 2);
    demo.call(&trusted, 2);
    reuse("blocked", 2);
    assert!(!demo.repo.path("blocked").exists());
}

#[test]
fn signed_partial_selection_cannot_clear_the_complete_gate() {
    let demo = Demo::new(SPEC);
    let mut first = demo.plan.clone();
    first["checks"].as_array_mut().unwrap().pop();
    demo.write("plan.json", &first);
    let initial = demo.collect("partial", 0);
    assert!(initial.passed);
    assert_eq!(initial.coverage.supported_scopes, 1);
    let config = demo.sign("partial");
    let policy_file = demo.external.path().join("policy.json");
    fs::write(&policy_file, serde_json::to_vec(&config).unwrap()).unwrap();
    let checked = report(&demo.call(
        &[
            "assurance",
            "gate",
            "partial",
            "--plan",
            "plan.json",
            "--trust",
            policy_file.to_str().unwrap(),
            "--signatures",
            demo.external.path().to_str().unwrap(),
            "--json",
        ],
        1,
    ));
    assert!(!checked.passed && checked.require_complete);
    assert_eq!(checked.coverage.supported_scopes, 1);
}

fn scoped_plan(demo: &Demo) -> Value {
    let mut plan = demo.plan.clone();
    for case in plan["checks"].as_array_mut().unwrap() {
        case["reuse_scope"] = json!("cargo_dependencies");
    }
    plan
}
fn changes(demo: &Demo) -> Value {
    demo.json(
        &[
            "assurance",
            "impact",
            "--from",
            "initial",
            "--plan",
            "plan.json",
            "--json",
        ],
        0,
    )
}

#[test]
fn cargo_dependency_reuse_tracks_transitive_changes_and_preserves_origins() {
    let demo = Demo::new(SPEC);
    let scoped = scoped_plan(&demo);
    demo.write("plan.json", &scoped);
    let first = demo.collect("initial", 0);
    let stable = changes(&demo);
    assert_eq!(
        stable[0]["dependencies"],
        json!(["app", "limits", "reader"])
    );
    assert_eq!(stable[1]["dependencies"], json!(["probe"]));
    assert_eq!(stable[0]["reason"], "reusable");
    demo.repo.write("limits/src/lib.rs", "pub const N:u8=9;\n");
    let impact = changes(&demo);
    assert_eq!(impact[0]["reason"], "dependency_changed");
    assert_eq!(impact[0]["changed_packages"], json!(["limits"]));
    assert_eq!(impact[1]["reason"], "reusable");
    let stale = report(&demo.call(&["assurance", "verify", "initial", "--json"], 1));
    assert_eq!(stale.coverage.stale_records, 2);
    let second = report(&demo.call(
        &[
            "assurance",
            "collect",
            "--plan",
            "plan.json",
            "--out",
            "next",
            "--reuse",
            "initial",
            "--require-complete",
            "--json",
        ],
        1,
    ));
    assert_eq!(second.coverage.critical_gaps, 1);
    assert_eq!(second.coverage.supported_scopes, 1);
    assert_ne!(first.revision, second.revision);
    let receipts: Value =
        serde_json::from_slice(&fs::read(demo.repo.path("next/receipts.json")).unwrap()).unwrap();
    assert_eq!(receipts[0]["executed_at_revision"], second.revision);
    assert_eq!(receipts[1]["executed_at_revision"], first.revision);
    assert_eq!(receipts[1]["reason"], "reusable");
    assert_eq!(
        second,
        report(&demo.call(
            &[
                "assurance",
                "verify",
                "next",
                "--require-complete",
                "--json"
            ],
            1
        ))
    );
    // Changes in membership, aliases and build configuration are global inputs.
    demo.repo.write("limits/src/lib.rs", "pub const N:u8=8;\n");
    demo.repo.write("probe/src/new.rs", "pub fn other(){}\n");
    let added = changes(&demo);
    assert_eq!(added[0]["reason"], "reusable");
    assert_eq!(added[1]["changed_packages"], json!(["probe"]));
    fs::remove_file(demo.repo.path("probe/src/new.rs")).unwrap();
    demo.repo.write(
        "probe/Cargo.toml",
        "[package]\nname='probe'\nversion='0.1.0'\nedition='2021'\ndescription='updated'\n",
    );
    let manifest = changes(&demo);
    assert!(
        manifest
            .as_array()
            .unwrap()
            .iter()
            .all(|r| r["reason"] != "reusable")
    );
}

#[test]
fn bound_code_and_unscoped_checks_remain_conservative() {
    let spec=SPEC.replace("impl.Bind(ref.requirement(\"limit\")) {",
        "impl.Bind(ref.requirement(\"limit\")) {\n    verifiers = [impl.symbol(\"ready\", file = \"probe/tests/status.rs\")]");
    let demo = Demo::new(&spec);
    let mut plan = demo.plan.clone();
    plan["checks"][0]["reuse_scope"] = json!("cargo_dependencies");
    demo.write("plan.json", &plan);
    demo.collect("initial", 0);
    demo.repo
        .write("probe/src/lib.rs", "pub fn online()->bool{2>1}\n");
    let delta = changes(&demo);
    assert_eq!(delta[0]["changed_packages"], json!(["probe"]));
    assert_eq!(delta[1]["reason"], "workspace_changed");
    demo.repo
        .write("probe/src/lib.rs", "pub fn online()->bool{true}\n");
    demo.repo
        .write("extra/src/other.rs", "pub fn unowned(){}\n");
    let root_change = changes(&demo);
    assert!(
        root_change
            .as_array()
            .unwrap()
            .iter()
            .all(|d| d["reason"] != "reusable")
    );
    fs::remove_file(demo.repo.path("extra/src/other.rs")).unwrap();
    demo.repo.spec(
        "main.k",
        &kcl(&spec.replace("Reject the ninth admission.", "Reject at exactly eight.")),
    );
    let changed_spec = changes(&demo);
    assert!(
        changed_spec
            .as_array()
            .unwrap()
            .iter()
            .all(|d| d["reason"] != "reusable")
    );
}

fn expectations() -> Value {
    json!({"version":1,"expectations":[{
        "id":"admission_limit","claim":"requirement.limit","obligation":"at_limit","scope":"busy",
        "property":"Reject the ninth admission.","critical":true,"method":"cargo_test",
        "verifier":"symbol:app/tests/limit.rs#rejects_ninth","test":"rejects_ninth"
    }]})
}

fn audit(demo: &Demo, code: i32) -> Value {
    demo.json(
        &[
            "assurance",
            "audit",
            "--plan",
            "plan.json",
            "--expect",
            "expect.json",
            "--require-complete",
            "--json",
        ],
        code,
    )
}

#[test]
fn audit_catches_removed_intent_even_if_all_remaining_tests_pass() {
    // The repository and its plan agree with each other after an omission.
    // A second, independently supplied list still demands the original condition.
    let demo = Demo::new(
        SPEC.replace("Reject the ninth admission.", "Accept a normal admission.")
            .as_str(),
    );
    demo.write("expect.json", &expectations());
    let passing = demo.collect("run", 0);
    assert!(passing.passed);
    assert_eq!(passing.coverage.supported_scopes, 2);
    let review = audit(&demo, 1);
    assert_eq!(review["matched_expectations"], 0);
    assert_eq!(review["findings"][0]["rule"], "property_changed");
    assert_eq!(review["findings"][0]["expectation"], "admission_limit");
    let mut missing = expectations();
    missing["expectations"][0]["claim"] = json!("requirement.recovery");
    demo.write("expect.json", &missing);
    let review = audit(&demo, 1);
    assert_eq!(review["findings"][0]["rule"], "missing_claim");
}

#[test]
fn audit_distinguishes_a_missing_selection_from_an_incompatible_verifier_without_running_code() {
    let demo = Demo::new(SPEC);
    demo.repo.write(
        "app/tests/limit.rs",
        "#[test]\nfn rejects_ninth(){std::fs::write(\"ran\", \"yes\").unwrap();}\n",
    );
    demo.call(&["pin"], 0);
    let mut expected = expectations();
    demo.write("expect.json", &expected);
    let complete = audit(&demo, 0);
    assert_eq!(complete["matched_expectations"], 1);
    assert_eq!(complete["selected_checks"], 2);
    assert!(complete["passed"].as_bool().unwrap());
    assert!(!demo.repo.path("app/ran").exists());
    let mut missing = demo.plan.clone();
    missing["checks"].as_array_mut().unwrap().remove(0);
    demo.write("plan.json", &missing);
    let absent = audit(&demo, 1);
    assert_eq!(absent["matched_expectations"], 0);
    assert_eq!(absent["errors"], 1);
    assert!(
        absent["findings"]
            .as_array()
            .unwrap()
            .iter()
            .any(|f| f["rule"] == "missing_selection" && f["claim"] == "requirement.limit")
    );
    demo.write("plan.json", &demo.plan);
    expected["expectations"][0]["verifier"] = demo.plan["checks"][1]["verifier"].clone();
    demo.write("expect.json", &expected);
    assert_eq!(audit(&demo, 1)["findings"][0]["rule"], "verifier_changed");
    demo.write("expect.json", &json!({"version":1,"expectations":[]}));
    demo.call(
        &[
            "assurance",
            "audit",
            "--plan",
            "plan.json",
            "--expect",
            "expect.json",
            "--json",
        ],
        2,
    );
}

#[test]
fn audit_reports_empty_obligations_and_downgraded_acceptance_conditions() {
    let extra = r#"
impl.Bind(ref.requirement("limit")) {
    obligations = [
        impl.Obligation("recovery") {
            property = "Restore the limit after restart."
            critical = True
            scopes = ["restart"]
        }
    ]
}
"#;
    let demo = Demo::new(&format!("{SPEC}{extra}"));
    let mut expected = expectations();
    demo.write("expect.json", &expected);
    let incomplete = audit(&demo, 1);
    assert_eq!(incomplete["declared_checks"], 2);
    assert_eq!(incomplete["selected_checks"], 2);
    assert_eq!(incomplete["errors"], 1);
    assert_eq!(incomplete["findings"][0]["rule"], "missing_verifier");
    let noncritical = json!({
        "id":"availability", "claim":"requirement.independent", "scope":"ready",
        "obligation":"online", "property":"A healthy probe returns true.",
        "verifier":"symbol:probe/tests/status.rs#ready", "method":"cargo_test"
    });
    for (field, value, rule) in [
        ("critical", json!(true), "criticality_reduced"),
        ("extra", json!({"cancel_safe": "yes"}), "fact_changed"),
        ("independent_review", json!(true), "review_removed"),
        ("mutations", json!(["wrong_limit"]), "mutation_removed"),
        ("test", json!("other"), "test_changed"),
        ("scope", json!("other"), "missing_scope"),
        ("obligation", json!("other"), "missing_obligation"),
    ] {
        expected["expectations"][0] = noncritical.clone();
        expected["expectations"][0][field] = value;
        demo.write("expect.json", &expected);
        let review = audit(&demo, 1);
        assert_eq!(review["matched_expectations"], 0);
        assert_eq!(review["errors"], 2);
        assert!(
            review["findings"]
                .as_array()
                .unwrap()
                .iter()
                .any(|f| f["expectation"] == "availability" && f["rule"] == rule)
        );
    }
    demo.write("plan.json", &json!({"version":1,"checks":[]}));
    let empty = demo.json(&["assurance", "audit", "--plan", "plan.json", "--json"], 1);
    assert_eq!(empty["selected_checks"], 0);
    assert_eq!(empty["errors"], 2);
    assert_eq!(empty["warnings"], 1);
    demo.call(
        &[
            "assurance",
            "collect",
            "--plan",
            "plan.json",
            "--out",
            "empty",
        ],
        2,
    );
    assert!(!demo.repo.path("empty").exists());
}

#[test]
fn one_test_repeated_across_scopes_needs_an_explicit_distinction_when_required() {
    let demo = Demo::new(&SPEC.replace("[\"busy\"]", "[\"busy\",\"after_restart\"]"));
    let mut plan = demo.plan.clone();
    let mut extra = plan["checks"][0].clone();
    extra["scope"] = json!("after_restart");
    plan["checks"].as_array_mut().unwrap().push(extra);
    demo.write("plan.json", &plan);
    let mut expected = expectations();
    demo.write("expect.json", &expected);
    let advisory = audit(&demo, 0);
    assert!(
        advisory["findings"]
            .as_array()
            .unwrap()
            .iter()
            .any(|f| f["rule"] == "repeated_selection" && f["severity"] == "warning")
    );
    let mut restart = expected["expectations"][0].clone();
    restart["id"] = json!("on_restart");
    restart["scope"] = json!("after_restart");
    restart["distinct_from"] = json!(["admission_limit"]);
    expected["expectations"]
        .as_array_mut()
        .unwrap()
        .push(restart);
    demo.write("expect.json", &expected);
    let blocked = audit(&demo, 1);
    assert!(
        blocked["findings"]
            .as_array()
            .unwrap()
            .iter()
            .any(|f| f["rule"] == "distinct_test_required" && f["expectation"] == "on_restart")
    );
    assert_eq!(blocked["matched_expectations"], 1);
}

#[test]
fn forecast_retains_unaffected_dependency_evidence_and_requires_signer_proof() {
    use ael_model::assurance::diff::{CheckDisposition, EvidenceDiff, ReuseReason};
    let demo = Demo::new(SPEC);
    demo.write("plan.json", &scoped_plan(&demo));
    let start = demo.collect("initial", 0);
    let outside = demo.external.path();
    let policy = outside.join("operator.json");
    let config = demo.sign("initial");
    fs::write(&policy, serde_json::to_vec(&config).unwrap()).unwrap();
    for role in ["producer.sig", "reviewer.sig"] {
        fs::copy(
            outside.join(role),
            demo.repo.path(&format!("initial/{role}")),
        )
        .unwrap();
    }
    let compare = |extra: &[&str], code| {
        let mut args = vec!["assurance", "diff", "--from", "initial", "--json"];
        args.extend_from_slice(extra);
        demo.call(&args, code)
    };
    let signed = ["--to", "initial", "--trust", policy.to_str().unwrap()];
    let both: EvidenceDiff = serde_json::from_slice(&compare(&signed, 0).stdout).unwrap();
    assert_eq!(both.from.independent_approval, Some(true));
    assert_eq!(both.to.independent_approval, Some(true));
    let plain: EvidenceDiff =
        serde_json::from_slice(&compare(&["--to", "initial"], 0).stdout).unwrap();
    assert_eq!(plain.from.independent_approval, None);
    assert_eq!(plain.to.independent_approval, None);
    demo.repo.write("limits/src/lib.rs", "pub const N:u8=9;\n");
    let now: EvidenceDiff = serde_json::from_slice(
        &compare(
            &[
                "--plan",
                "plan.json",
                "--require-complete",
                "--trust",
                policy.to_str().unwrap(),
            ],
            0,
        )
        .stdout,
    )
    .unwrap();
    assert_eq!(now.from.revision, start.revision);
    assert_eq!(now.from.independent_approval, Some(true));
    assert_eq!(now.to.independent_approval, None);
    assert!(!now.to.passed);
    assert_eq!(now.to.coverage.stale_records, 2);
    assert_eq!((now.totals.reused, now.totals.executions), (1, 1));
    let dependent = now
        .checks
        .iter()
        .find(|c| c.check.claim == "requirement.limit")
        .unwrap();
    let execution = dependent.execution.as_ref().unwrap();
    assert_eq!(execution.reason, ReuseReason::DependencyChanged);
    assert_eq!(execution.changed_packages, ["limits"]);
    assert_eq!(dependent.disposition, CheckDisposition::Stale);
    assert!(
        now.checks
            .iter()
            .any(|c| c.check.claim == "requirement.independent"
                && c.disposition == CheckDisposition::Reusable)
    );
    fs::remove_file(demo.repo.path("initial/reviewer.sig")).unwrap();
    compare(&signed, 2);
}
