use ael_ast::SymbolIndex;
use ael_testkit::TestRepo;
use rayon::ThreadPoolBuilder;

#[test]
fn parallel_index_preserves_order_labels_hashes_and_test_postings() {
    let repo = TestRepo::non_git();
    // Creation order is deliberately the reverse of path order. Repeated names make
    // posting order observable, and distinct bodies prevent a trivial equality.
    for i in (0..32).rev() {
        repo.write(
            &format!("src/item_{i:02}.rs"),
            &format!("// @ael-label limit\npub fn limit() -> usize {{ {i} }}\n"),
        )
        .write(
            &format!("tests/check_{i:02}.rs"),
            &format!("#[test]\nfn boundary() {{ assert_eq!(limit(), {i}); }}\n"),
        );
    }
    let index = |threads| {
        ThreadPoolBuilder::new()
            .num_threads(threads)
            .build()
            .unwrap()
            .install(|| SymbolIndex::build(repo.root(), &["tests/**".to_owned()]))
    };
    let serial = index(1);
    let hashes = serial
        .spans()
        .iter()
        .filter(|span| span.name == "limit")
        .map(|span| span.body_hash().unwrap())
        .collect::<std::collections::BTreeSet<_>>();
    assert_eq!(hashes.len(), 32);
    assert_eq!(serial.labels().len(), 32);
    let tests = serial.resolve_verification_target_in(None, "boundary");
    assert_eq!(tests.len(), 32);
    for (i, (label, test)) in serial.labels().iter().zip(&tests).enumerate() {
        assert_eq!(label.file.as_str(), format!("src/item_{i:02}.rs"));
        assert!(label.scope_hash.is_some());
        assert_eq!(test.file.as_str(), format!("tests/check_{i:02}.rs"));
        assert!(test.is_test());
    }
    for threads in [2, 4, 4] {
        let parallel = index(threads);
        assert_eq!(serial.spans(), parallel.spans());
        assert_eq!(serial.labels(), parallel.labels());
        assert_eq!(serial.verification_spans(), parallel.verification_spans());
        assert_eq!(
            tests,
            parallel.resolve_verification_target_in(None, "boundary")
        );
    }
}
