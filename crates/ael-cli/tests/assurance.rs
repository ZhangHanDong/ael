//! Exercise the complete KCL → live revision → evidence → exit code path.
use std::io::Write as _;
use std::process::{Command, Output, Stdio};

use ael_engine::{CheckReport, ContextEnvelope};
use ael_model::Rule;
use ael_model::assurance::{AssuranceStatus, EvidenceValidity};
use ael_testkit::{TestRepo, kcl};
use serde_json::{Value, json};

const SYSTEM: &str = r#"
ael.Requirement("bounded") {
    title = "Bounded workers"
    statement = "No more than eight workers run at a time."
}
ael.Component("pool") {
    title = "Pool"
    statement = "Admit workers."
    satisfies = [ref.requirement("bounded")]
}
impl.Bind(ref.component("pool")) { owns = [impl.glob("src/**")] }
impl.Bind(ref.requirement("bounded")) {
    obligations = [
        impl.Obligation("cap") {
            property = "The ninth worker waits while eight slots are held."
            scopes = ["native"]
            critical = True
            requires = [
                impl.Verify {
                    verifier = impl.file("checks/cap.txt")
                    method = "saturation"
                    argument = "Hold eight slots and observe the ninth admission attempt."
                    independent_review = True
                    mutations = ["allow_nine"]
                }
            ]
        }
    ]
}
"#;

fn command(repo: &TestRepo) -> Command {
    let mut cmd = Command::new(env!("CARGO_BIN_EXE_ael"));
    cmd.current_dir(repo.root())
        .env("AEL_NO_DAEMON", "1")
        .env_remove("AEL_BASE")
        .env("GIT_CONFIG_GLOBAL", "/dev/null")
        .env("GIT_CONFIG_NOSYSTEM", "1");
    cmd
}

fn run(repo: &TestRepo, args: &[&str], code: i32) -> Output {
    let output = command(repo).args(args).output().unwrap();
    assert_eq!(output.status.code(), Some(code), "{args:?} {output:?}");
    output
}

fn report(repo: &TestRepo, args: &[&str], code: i32) -> CheckReport {
    let output = run(repo, args, code);
    let report: CheckReport = serde_json::from_slice(&output.stdout).unwrap();
    assert_eq!(report.passed(), code == 0);
    report
}

fn fixture() -> TestRepo {
    fixture_for(SYSTEM)
}

fn fixture_for(spec: &str) -> TestRepo {
    let mut repo = TestRepo::new();
    repo.with_kcl_mod("pool", &[])
        .spec("system.k", &kcl(spec))
        .write("src/lib.rs", "pub fn capacity() -> usize { 8 }\n")
        .write("checks/cap.txt", "Ninth admission must wait.\n");
    run(&repo, &["pin"], 0);
    repo.commit("Declare the cap and its verifier");
    repo
}

#[test]
fn a_passing_scope_keeps_declared_gaps_visible() {
    let spec = SYSTEM.replace(
        "    obligations = [",
        r#"    unverified = [impl.Gap {reason = "Recovery after a worker crash is untested."}]
    obligations = ["#,
    );
    let repo = fixture_for(&spec);
    let inventory = report(&repo, &["assurance", "--json"], 1);
    let before = inventory.evaluated().unwrap().assurance.as_ref().unwrap();
    assert_eq!(before.coverage.critical_gaps, 1);
    assert_eq!(
        before.claims[0].declared_gaps,
        ["Recovery after a worker crash is untested."]
    );
    repo.write("results.json", &bundle(&before.revision).to_string());
    let assessed = report(
        &repo,
        &[
            "assurance",
            "--json",
            "--require-complete",
            "--evidence",
            "results.json",
        ],
        0,
    );
    let run = assessed.evaluated().unwrap().assurance.as_ref().unwrap();
    assert_eq!(run.coverage.supported_scopes, 1);
    assert_eq!(run.claims[0].status, AssuranceStatus::VerifiedWithinScope);
    assert_eq!(run.claims[0].declared_gaps, before.claims[0].declared_gaps);
}

fn bundle(revision: &str) -> Value {
    json!({"version":1,"revision":revision,"records":[{
        "claim":"requirement.bounded", "obligation":"cap", "scope":"native",
        "verifier":"file:checks/cap.txt", "method":"saturation", "result":"supports",
        "producer":"worker", "reviewer":"reviewer", "artifact":"run/42",
        "mutations":{"allow_nine":"killed"}
    }]})
}

#[test]
fn input_schema_is_derived_and_available_without_a_spec() {
    let repo = TestRepo::non_git();
    let output = run(&repo, &["check", "assurance", "--evidence-schema"], 0);
    let schema: Value = serde_json::from_slice(&output.stdout).unwrap();
    assert_eq!(schema["title"], "EvidenceBundle");
    assert_eq!(schema["additionalProperties"], false);
    assert_eq!(
        schema["$defs"]["EvidenceRecord"]["additionalProperties"],
        false
    );
    let version = &schema["properties"]["version"];
    assert_eq!(version["minimum"].as_f64(), Some(1.0));
    assert_eq!(version["maximum"].as_f64(), Some(1.0));
}

#[test]
fn assurance_check_and_shorthand_share_results_and_reject_mixed_flags() {
    let empty = TestRepo::non_git();
    for args in [&["check", "assurance"][..], &["assurance"]] {
        run(&empty, args, 2);
    }
    let repo = fixture();
    let direct = run(&repo, &["assurance", "--json", "--base", "HEAD"], 1);
    let nested = command(&repo)
        .env("AEL_BASE", "HEAD")
        .args(["check", "assurance", "--json"])
        .output()
        .unwrap();
    assert_eq!(nested.status.code(), Some(1), "{nested:?}");
    assert_eq!(nested.stdout, direct.stdout);
    run(&repo, &["check", "--only-new", "assurance"], 2);
}

#[test]
fn an_invalid_plan_or_missing_verifier_stops_before_assessment() {
    for (invalid, rule) in [
        (SYSTEM.replace(r#"["native"]"#, "[]"), Rule::SpecSchema),
        (
            SYSTEM.replace(r#"["native"]"#, r#"["native", "native"]"#),
            Rule::SpecInvalidBind,
        ),
    ] {
        let repo = TestRepo::non_git();
        repo.with_kcl_mod("pool", &[])
            .spec("system.k", &kcl(&invalid));
        let blocked = report(&repo, &["assurance", "--json"], 1);
        assert!(blocked.diagnostics().iter().any(|d| d.rule == rule));
        assert!(blocked.evaluated().unwrap().assurance.is_none());
    }

    let repo = fixture();
    let initial = report(&repo, &["assurance", "--json"], 1);
    let plan = initial.evaluated().unwrap().assurance.as_ref().unwrap();
    repo.write("positive.json", &bundle(&plan.revision).to_string());
    repo.remove("checks/cap.txt");
    let blocked = report(
        &repo,
        &["assurance", "--evidence", "positive.json", "--json"],
        1,
    );
    assert!(
        blocked
            .diagnostics()
            .iter()
            .any(|d| d.rule == Rule::BindMissingVerifier)
    );
    assert!(blocked.evaluated().unwrap().assurance.is_none());
}

#[test]
fn binding_is_structural_and_support_expires_on_context_or_body_changes() {
    let repo = fixture();
    let ordinary = report(&repo, &["check", "--json"], 0);
    let checked = ordinary.evaluated().unwrap();
    assert_eq!(
        (checked.resolved_verifiers, checked.total_verifiers),
        (1, 1)
    );
    assert!(checked.assurance.is_none());
    let inspected = run(&repo, &["inspect", "requirement.bounded", "--json"], 0);
    let context: ContextEnvelope = serde_json::from_slice(&inspected.stdout).unwrap();
    let binding = &context.impl_bindings[&context.roots[0]];
    assert_eq!(binding.obligations.len(), 1);
    assert_eq!(binding.obligations[0].requires[0].mutations, ["allow_nine"]);
    assert_eq!(binding.verified_by.len(), 1);
    let initial = report(&repo, &["assurance", "--json"], 1);
    let plan = initial.evaluated().unwrap().assurance.as_ref().unwrap();
    assert_eq!(plan.coverage.critical_gaps, 1);
    assert_eq!(plan.coverage.supported_scopes, 0);
    repo.write("result.json", &bundle(&plan.revision).to_string());
    let args = [
        "check",
        "assurance",
        "--json",
        "--require-complete",
        "--evidence",
        "result.json",
    ];
    let supported = report(&repo, &args, 0);
    let current = supported.evaluated().unwrap().assurance.as_ref().unwrap();
    assert_eq!(current.coverage.supported_scopes, 1);
    assert_eq!(
        current.claims[0].status,
        AssuranceStatus::VerifiedWithinScope
    );

    for changed in [
        report(
            &repo,
            &[&args[..], &["--context", "new-runtime"]].concat(),
            1,
        ),
        report(
            repo.write("src/lib.rs", "pub fn capacity() -> usize { 9 }\n"),
            &args,
            1,
        ),
    ] {
        let stale = changed.evaluated().unwrap().assurance.as_ref().unwrap();
        assert_ne!(stale.revision, current.revision);
        assert_eq!(stale.observations[0].validity, EvidenceValidity::Stale);
        assert_eq!(stale.coverage.critical_gaps, 1);
        assert_eq!(stale.coverage.supported_scopes, 0);
    }
}

#[test]
fn stdin_and_multiple_files_respect_conflicts_input_errors_and_readonly_checks() {
    let repo = fixture();
    let initial = report(&repo, &["assurance", "--json"], 1);
    let plan = initial.evaluated().unwrap().assurance.as_ref().unwrap();
    let mut evidence = bundle(&plan.revision);
    repo.write("positive.json", &evidence.to_string());
    evidence["records"][0]["result"] = json!("refutes");
    evidence["records"][0]["artifact"] = json!("run/43");
    let mut child = command(&repo)
        .args([
            "assurance",
            "--json",
            "--evidence",
            "positive.json",
            "--evidence",
            "-",
        ])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()
        .unwrap();
    child
        .stdin
        .take()
        .unwrap()
        .write_all(evidence.to_string().as_bytes())
        .unwrap();
    let output = child.wait_with_output().unwrap();
    assert_eq!(output.status.code(), Some(1), "{output:?}");
    let conflict: CheckReport = serde_json::from_slice(&output.stdout).unwrap();
    let assessment = conflict.evaluated().unwrap().assurance.as_ref().unwrap();
    assert_eq!(assessment.coverage.conflicting_scopes, 1);
    assert!(!conflict.passed());

    evidence["records"][0]["scope"] = json!("undeclared");
    repo.write("wrong.json", &evidence.to_string());
    run(&repo, &["assurance", "--evidence", "wrong.json"], 2);
    repo.spec("unexpected.k", "# Unaccepted change\n");
    let blocked = report(
        &repo,
        &["assurance", "--json", "--evidence", "positive.json"],
        3,
    );
    assert!(blocked.is_readonly_spec_violation());
    assert!(blocked.evaluated().is_none_or(|e| e.assurance.is_none()));
}
