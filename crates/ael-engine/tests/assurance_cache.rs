use ael_engine::{Engine, EngineConfig, SharedEngineCache};
use ael_model::assurance::{EvidenceBundle, EvidenceRecord, EvidenceResult};
use ael_testkit::{TestRepo, kcl};

#[test]
fn shared_sessions_reject_evidence_after_an_implementation_edit() {
    let mut repo = TestRepo::new();
    repo.with_kcl_mod("orders", &[])
        .spec(
            "system.k",
            &kcl(r#"
ael.Component("store") {
    title = "Store"
    statement = "Order units."
    satisfies = [ref.requirement("quantity")]
}
impl.Bind(ref.component("store")) { code = [impl.glob("src/**")] }
ael.Requirement("quantity") { title = "Order size", statement = "The pilot counts toward 64." }
impl.Bind(ref.requirement("quantity")) {
    obligations = [impl.Obligation("total") {
        property = "Pilot plus remaining units equals 64."
        scopes = ["split"]
        critical = True
        requires = [impl.Verify {
            method = "review"
            verifier = impl.file("checks/total.txt")
            argument = "Check both quantities against the approved total."
        }]
    }]
}
"#),
        )
        .write(
            "src/lib.rs",
            "pub fn remaining(pilot: u32) -> u32 { 64 - pilot }\n",
        )
        .write(
            "checks/total.txt",
            "Four pilot units leave sixty to order.\n",
        );
    let shared = SharedEngineCache::new();
    let config = || EngineConfig::new(repo.root());
    let mut first = Engine::with_shared_cache(config(), shared.clone()).unwrap();
    let mut second = Engine::with_shared_cache(config(), shared).unwrap();
    first.pin().unwrap();
    repo.commit("record the reviewed order");

    let inventory = first.assurance_inventory(true, None).unwrap();
    let initial = inventory.evaluated().unwrap().assurance.as_ref().unwrap();
    assert_eq!(initial.coverage.supported_scopes, 0);
    let inputs = first.assurance_sources().unwrap();
    assert_eq!(inputs.revision, initial.revision);
    assert!(inputs.files.contains_key("src/lib.rs"));
    assert!(inputs.files.contains_key("checks/total.txt"));
    let evidence = EvidenceBundle {
        version: 1,
        revision: inputs.revision.clone(),
        records: vec![EvidenceRecord {
            claim: "requirement.quantity".into(),
            obligation: "total".into(),
            scope: "split".into(),
            verifier: "file:checks/total.txt".into(),
            method: "review".into(),
            result: EvidenceResult::Supports,
            artifact: "review/total".into(),
            producer: "reviewer".into(),
            reviewer: None,
            mutations: Default::default(),
        }],
    };
    let before = second.assurance("", vec![evidence.clone()], true).unwrap();
    assert!(before.passed(), "{before:#?}");

    repo.write(
        "src/lib.rs",
        "pub fn remaining(_pilot: u32) -> u32 { 64 }\n",
    );
    let mut cold = Engine::new(EngineConfig::new(repo.root())).unwrap();
    let mut revisions = Vec::new();
    for session in [&mut first, &mut second, &mut cold] {
        let report = session.assurance("", vec![evidence.clone()], true).unwrap();
        let result = report.evaluated().unwrap().assurance.as_ref().unwrap();
        assert!(!report.passed());
        assert_eq!(result.coverage.stale_records, 1);
        assert_eq!(result.coverage.supported_scopes, 0);
        let current = session.assurance_sources().unwrap();
        assert_eq!(result.revision, current.revision);
        assert_ne!(current.revision, inputs.revision);
        assert_eq!(current.definition, inputs.definition);
        revisions.push(current.revision);
    }
    assert!(revisions.windows(2).all(|v| v[0] == v[1]));
}
