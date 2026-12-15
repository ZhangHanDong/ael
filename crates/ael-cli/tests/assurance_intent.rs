//! Exercise the public CLI in an isolated project, with no repository credentials.
use std::fs;
use std::path::Path;
use std::process::{Command, Output};

use ael_testkit::{TestRepo, kcl};
use serde_json::{Value, json};

const SPEC: &str = r#"
ael.Component("buyer") { title = "Buyer", statement = "Purchase memory." }
impl.Bind(ref.component("buyer")) { owns = [impl.glob("src/**")] }
ael.Requirement("quantity") { title = "Order size", statement = "Trial units count toward the order." }
impl.Bind(ref.requirement("quantity")) {
    obligations = [
        impl.Obligation("total") {
            property = "The combined order equals 64 units."
            critical = True
            scopes = ["trial", "direct"]
            requires = [impl.Verify {
                method = "cargo_test"
                verifier = impl.symbol("total", file = "tests/order.rs")
                argument = "Add the trial to the remaining quantity."
            }]
        }
    ]
}
"#;

struct Project {
    repo: TestRepo,
    outside: tempfile::TempDir,
    register: Value,
    plan: Value,
}

fn save(path: &Path, value: &Value) {
    fs::write(path, serde_json::to_vec_pretty(value).unwrap()).unwrap();
}

impl Project {
    fn new() -> Self {
        let repo = TestRepo::new();
        repo.with_kcl_mod("buyer", &[])
            .spec("main.k", &kcl(SPEC))
            .write(
                "Cargo.toml",
                "[package]\nname='buyer'\nversion='0.1.0'\nedition='2021'\n",
            )
            .write(
                "Cargo.lock",
                "version = 3\n[[package]]\nname = \"buyer\"\nversion = \"0.1.0\"\n",
            )
            .write(
                "src/lib.rs",
                "pub fn balance(trial: u32) -> u32 { 64 - trial }\n",
            )
            .write(
                "tests/order.rs",
                r#"#[test]
fn total() {
    std::fs::write("executed", b"yes").unwrap();
    for trial in [0, 4] {
        assert_eq!(trial + buyer::balance(trial), 64);
    }
}
"#,
            );
        let mut checks = vec![];
        let mut commitments = vec![];
        for scope in ["trial", "direct"] {
            let mut item = json!({"claim":"requirement.quantity","obligation":"total","scope":scope,"verifier":"symbol:tests/order.rs#total"});
            let mut task = item.clone();
            task["runner"] =
                json!({"tool":"cargo_test","package":"buyer","target":"test:order","test":"total"});
            checks.push(task);
            item["method"] = json!("cargo_test");
            item["test"] = json!("total");
            item["id"] = json!(format!("order_{scope}"));
            item["property"] = json!("The combined order equals 64 units.");
            item["critical"] = json!(true);
            commitments.push(json!({
                "id":scope,
                "source":{"reference":"order-42","revision":"v1","excerpt":"64 units including the first four."},
                "forbidden_outcome":"The total increases to 68 units.",
                "assumptions":["No separate sample order."],
                "expectations":[item]
            }));
        }
        let project = Self {
            repo,
            outside: tempfile::tempdir().unwrap(),
            plan: json!({"version":1,"checks":checks}),
            register: json!({"version":1,"commitments":commitments}),
        };
        project.call(&["lock"], 0);
        save(&project.repo.path("plan.json"), &project.plan);
        save(&project.repo.path("intents.json"), &project.register);
        save(
            &project.outside.path().join("baseline.json"),
            &project.register,
        );
        project
    }

    fn call(&self, args: &[&str], code: i32) -> Output {
        let result = Command::new(env!("CARGO_BIN_EXE_ael"))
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
            result.status.code(),
            Some(code),
            "{args:?} {} {}",
            String::from_utf8_lossy(&result.stderr),
            String::from_utf8_lossy(&result.stdout)
        );
        result
    }

    fn audit(&self, value: &Value, baseline: bool, code: i32) -> Value {
        save(&self.repo.path("intents.json"), value);
        let mut args = vec![
            "assurance",
            "intent",
            "--require-complete",
            "--intents",
            "intents.json",
            "--plan",
            "plan.json",
            "--json",
        ];
        let path = self.outside.path().join("baseline.json");
        if baseline {
            args.extend(["--baseline", path.to_str().unwrap()]);
        }
        let result = self.call(&args, code);
        assert!(!self.repo.path("executed").exists());
        if code == 2 {
            Value::Null
        } else {
            serde_json::from_slice(&result.stdout).unwrap()
        }
    }
}

#[test]
fn a_single_missing_scope_does_not_cover_the_critical_obligation() {
    let p = Project::new();
    let complete = p.audit(&p.register, true, 0);
    assert_eq!(
        complete["coverage"],
        json!({
            "critical_obligations":1,"linked_obligations":1,
            "critical_scopes":2,"linked_scopes":2,"critical_checks":2,"linked_checks":2
        })
    );
    assert_eq!(complete["changes"], json!([]));
    assert_eq!(complete["passed"], true);
    let mut partial = p.register.clone();
    partial["commitments"].as_array_mut().unwrap().pop();
    let report = p.audit(&partial, false, 1);
    assert_eq!(report["coverage"]["linked_obligations"], 0);
    assert_eq!(report["coverage"]["linked_scopes"], 1);
    assert_eq!(report["unlinked"][0]["scope"], "direct");
    assert_eq!(
        p.audit(&partial, true, 1)["changes"][0],
        json!({"id":"direct","change":"removed"})
    );
    let mut bad = p.register.clone();
    bad["commitments"][0]["expectations"][0]["test"] = json!("unrelated");
    let report = p.audit(&bad, false, 1);
    assert_eq!(report["coverage"]["linked_scopes"], 1);
    assert!(
        report["audit"]["findings"]
            .as_array()
            .unwrap()
            .iter()
            .any(|f| f["rule"] == "test_changed")
    );
    bad["commitments"][0]["expectations"][0]["test"] = Value::Null;
    let report = p.audit(&bad, false, 1);
    assert_eq!(report["coverage"]["linked_checks"], 1);
    bad["commitments"][0]["expectations"][0]["critical"] = json!(false);
    assert_eq!(p.audit(&bad, false, 1)["passed"], false);
}

#[test]
fn a_green_selection_cannot_hide_a_rewritten_source_or_a_removed_commitment() {
    let p = Project::new();
    let mut reordered = p.register.clone();
    reordered["commitments"].as_array_mut().unwrap().reverse();
    assert_eq!(p.audit(&reordered, true, 0)["changes"], json!([]));
    let mut bad = p.register.clone();
    bad["commitments"][0]["source"]["excerpt"] = json!("64 additional units.");
    assert_eq!(p.audit(&bad, false, 0)["audit"]["matched_expectations"], 2);
    let report = p.audit(&bad, true, 1);
    assert_eq!(
        report["changes"],
        json!([{"id":"trial","change":"changed"}])
    );
    bad["commitments"][0]["id"] = json!("direct");
    p.audit(&bad, false, 2);
    for name in ["id", "forbidden_outcome"] {
        let mut bad = p.register.clone();
        bad["commitments"][0][name] = json!("  ");
        p.audit(&bad, false, 2);
    }
    let mut bad = p.register.clone();
    bad["commitments"][0]["approved"] = json!(true);
    p.audit(&bad, false, 2);
    bad = p.register.clone();
    bad["commitments"][0]["expectations"] = json!([]);
    p.audit(&bad, false, 2);
    bad = p.register.clone();
    bad["commitments"][0]["expectations"][0]["id"] = json!("order_direct");
    p.audit(&bad, false, 2);
}

fn disposable_signatures(p: &Project, register: &Path) -> Value {
    let mut policy = json!({"version":2});
    let outside = p.outside.path();
    for role in ["producer", "reviewer"] {
        let key = outside.join(format!("fixture-{role}"));
        assert!(
            Command::new("ssh-keygen")
                .args(["-q", "-t", "ed25519", "-N", "", "-f"])
                .arg(&key)
                .status()
                .unwrap()
                .success()
        );
        policy[role] =
            json!({"id":role,"public_key":fs::read_to_string(key.with_extension("pub")).unwrap()});
        let statement = p.call(
            &[
                "assurance",
                "statement",
                "run",
                "--role",
                role,
                "--intents",
                register.to_str().unwrap(),
            ],
            0,
        );
        let value: Value = serde_json::from_slice(&statement.stdout).unwrap();
        assert_eq!(value["version"], 2);
        let requested: Value = serde_json::from_slice(&fs::read(register).unwrap()).unwrap();
        let mut ids: Vec<_> = requested["commitments"]
            .as_array()
            .unwrap()
            .iter()
            .map(|c| c["id"].as_str().unwrap())
            .collect();
        ids.sort();
        assert_eq!(
            value["intents"]["commitments"]
                .as_array()
                .unwrap()
                .iter()
                .map(|c| c["id"].as_str().unwrap())
                .collect::<Vec<_>>(),
            ids
        );
        let file = outside.join(role);
        fs::write(&file, statement.stdout).unwrap();
        assert!(
            Command::new("ssh-keygen")
                .args(["-q", "-Y", "sign", "-n", "ael-assurance-v2", "-f"])
                .arg(key)
                .arg(file)
                .status()
                .unwrap()
                .success()
        );
    }
    policy
}

#[test]
fn both_roles_must_sign_the_same_external_register_and_selection() {
    let p = Project::new();
    let outside = p.outside.path();
    let register = outside.join("baseline.json");
    let plan = outside.join("plan.json");
    let policy = outside.join("policy.json");
    save(&plan, &p.plan);
    p.call(
        &[
            "assurance",
            "collect",
            "--out",
            "run",
            "--plan",
            "plan.json",
            "--require-complete",
        ],
        0,
    );
    let mut keys = disposable_signatures(&p, &register);
    save(&policy, &keys);
    let gate = |intents: Option<&Path>, selection: &Path, code: i32| {
        let mut args = vec![
            "assurance",
            "gate",
            "run",
            "--plan",
            selection.to_str().unwrap(),
            "--trust",
            policy.to_str().unwrap(),
            "--signatures",
            outside.to_str().unwrap(),
            "--json",
        ];
        if let Some(i) = intents {
            args.extend(["--intents", i.to_str().unwrap()]);
        }
        p.call(&args, code)
    };
    let accepted: Value = serde_json::from_slice(&gate(Some(&register), &plan, 0).stdout).unwrap();
    assert_eq!(accepted["assurance"]["passed"], true);
    assert_eq!(
        accepted["assurance"]["observations"][0]["record"]["reviewer"],
        "ssh:reviewer"
    );
    gate(None, &plan, 2);
    gate(Some(&register), &p.repo.path("plan.json"), 2);
    gate(Some(&p.repo.path("intents.json")), &plan, 2);
    let mut changed = p.register.clone();
    changed["commitments"][0]["forbidden_outcome"] = json!("A different forbidden outcome.");
    save(&register, &changed);
    gate(Some(&register), &plan, 2);
    save(&register, &p.register);
    keys["version"] = json!(1);
    save(&policy, &keys);
    gate(Some(&register), &plan, 2);
    keys["version"] = json!(2);
    save(&policy, &keys);
    fs::remove_file(outside.join("reviewer.sig")).unwrap();
    gate(Some(&register), &plan, 2);
}

#[test]
fn signed_intents_cannot_omit_one_of_two_critical_scopes() {
    let p = Project::new();
    let outside = p.outside.path();
    let register = outside.join("baseline.json");
    let mut incomplete = p.register.clone();
    incomplete["commitments"].as_array_mut().unwrap().pop();
    save(&register, &incomplete);
    save(&outside.join("plan.json"), &p.plan);
    p.call(
        &[
            "assurance",
            "collect",
            "--out",
            "run",
            "--plan",
            "plan.json",
            "--require-complete",
        ],
        0,
    );
    save(
        &outside.join("policy.json"),
        &disposable_signatures(&p, &register),
    );
    let output = p.call(
        &[
            "assurance",
            "gate",
            "run",
            "--plan",
            outside.join("plan.json").to_str().unwrap(),
            "--trust",
            outside.join("policy.json").to_str().unwrap(),
            "--signatures",
            outside.to_str().unwrap(),
            "--intents",
            register.to_str().unwrap(),
            "--json",
        ],
        1,
    );
    let result: Value = serde_json::from_slice(&output.stdout).unwrap();
    assert_eq!(result["coverage"]["linked_obligations"], 0);
    assert_eq!(result["unlinked"][0]["scope"], "direct");
}

#[test]
fn a_source_claim_is_compared_even_when_every_runner_still_matches() {
    let p = Project::new();
    let mut register = p.register.clone();
    register["commitments"][0]["source"]["claim"] = json!("requirement.quantity");
    let report = p.audit(&register, false, 1);
    assert_eq!(report["audit"]["matched_expectations"], 2);
    assert_eq!(report["source_mismatches"], json!(["trial"]));
    register["commitments"][0]["source"]["excerpt"] = json!("Trial units count toward the order.");
    register["commitments"][0]["assumptions"] = json!([]);
    assert_eq!(p.audit(&register, false, 0)["source_mismatches"], json!([]));
    register["commitments"][0]["assumptions"] = json!(["assumption.manual_override"]);
    assert_eq!(
        p.audit(&register, false, 1)["source_mismatches"],
        json!(["trial"])
    );
}
