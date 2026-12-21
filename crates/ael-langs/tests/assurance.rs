use ael_ast::SymbolKind as K;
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
    // Test files now have an explicit role. The ignore list excludes entire inputs.
    repo.write("generated/ignored.rs", "#[test]\nfn boundary() {}\n");
    let index = |threads| {
        ThreadPoolBuilder::new()
            .num_threads(threads)
            .build()
            .unwrap()
            .install(|| {
                ael_langs::builtins().build_index(repo.root(), &["generated/**".to_owned()])
            })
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

// Keep one exact cargo-test target covering all eight receiver and parameter cases
// with the same registry used by the CLI, alongside the Rust pack’s parameterized tests.
#[test]
fn rust_signature_strips_by_value_mut_bindings_but_preserves_ref_and_pointer_mut() {
    let sig_of = |src: &str, kind: K, qualified: &str| {
        let syms = ael_langs::builtins().extract_symbols("src/batch.rs".as_ref(), src);
        syms.iter()
            .find(|s| s.kind() == kind && s.qualified == qualified)
            .unwrap_or_else(|| panic!("missing ({kind:?}, {qualified}) in {syms:?}"))
            .signature()
            .expect("declaration signature")
            .to_string()
    };

    // By-value `mut self` vs `self` are API-identical.
    let mut_self = sig_of(
        "pub struct WriteBatch;\nimpl WriteBatch { pub fn commit(mut self) -> u8 { 0 } }",
        K::Method,
        "WriteBatch::commit",
    );
    let plain_self = sig_of(
        "pub struct WriteBatch;\nimpl WriteBatch { pub fn commit(self) -> u8 { 0 } }",
        K::Method,
        "WriteBatch::commit",
    );
    assert_eq!(mut_self, plain_self);
    assert_eq!(mut_self, "pub fn commit(self) -> u8");

    // Boxed receiver `mut self: Box<Self>` vs `self: Box<Self>` are API-identical.
    let mut_boxed = sig_of(
        "pub struct WriteBatch;\nimpl WriteBatch { pub fn commit(mut self: Box<Self>) {} }",
        K::Method,
        "WriteBatch::commit",
    );
    let plain_boxed = sig_of(
        "pub struct WriteBatch;\nimpl WriteBatch { pub fn commit(self: Box<Self>) {} }",
        K::Method,
        "WriteBatch::commit",
    );
    assert_eq!(mut_boxed, plain_boxed);

    // By-value `mut` parameter bindings (simple, tuple, struct, ref mut, and mixed with `&mut` type).
    let with_mut_bindings = sig_of(
        "pub fn apply(mut count: usize, (mut a, mut b): (i32, i32), mut buf: &mut [u8], ref mut tag: String) {}",
        K::Function,
        "apply",
    );
    let without_mut_bindings = sig_of(
        "pub fn apply(count: usize, (a, b): (i32, i32), buf: &mut [u8], ref tag: String) {}",
        K::Function,
        "apply",
    );
    assert_eq!(with_mut_bindings, without_mut_bindings);
    assert_eq!(
        with_mut_bindings,
        "pub fn apply(count: usize, (a, b): (i32, i32), buf: &mut [u8], ref tag: String)"
    );

    // Trait method signature item (`function_signature_item`) also strips by-value `mut`.
    let trait_mut = sig_of(
        "pub trait Batch { fn commit(mut self, mut n: usize) -> u8; }",
        K::Method,
        "Batch::commit",
    );
    let trait_plain = sig_of(
        "pub trait Batch { fn commit(self, n: usize) -> u8; }",
        K::Method,
        "Batch::commit",
    );
    assert_eq!(trait_mut, trait_plain);

    // Reference & pointer mutability ARE part of the public API and must stay distinct.
    let ref_mut_self = sig_of(
        "pub struct WriteBatch;\nimpl WriteBatch { pub fn flush(&mut self) {} }",
        K::Method,
        "WriteBatch::flush",
    );
    let ref_self = sig_of(
        "pub struct WriteBatch;\nimpl WriteBatch { pub fn flush(&self) {} }",
        K::Method,
        "WriteBatch::flush",
    );
    assert_ne!(ref_mut_self, ref_self);
    assert_eq!(ref_mut_self, "pub fn flush(&mut self)");

    let lt_ref_mut = sig_of(
        "pub struct WriteBatch;\nimpl WriteBatch { pub fn view<'a>(&'a mut self) {} }",
        K::Method,
        "WriteBatch::view",
    );
    let lt_ref = sig_of(
        "pub struct WriteBatch;\nimpl WriteBatch { pub fn view<'a>(&'a self) {} }",
        K::Method,
        "WriteBatch::view",
    );
    assert_ne!(lt_ref_mut, lt_ref);
    assert_eq!(lt_ref_mut, "pub fn view<'a>(&'a mut self)");

    let param_ref_mut = sig_of("pub fn touch(buf: &mut [u8]) {}", K::Function, "touch");
    let param_ref = sig_of("pub fn touch(buf: &[u8]) {}", K::Function, "touch");
    assert_ne!(param_ref_mut, param_ref);

    let param_ptr_mut = sig_of("pub fn raw(ptr: *mut u8) {}", K::Function, "raw");
    let param_ptr_const = sig_of("pub fn raw(ptr: *const u8) {}", K::Function, "raw");
    assert_ne!(param_ptr_mut, param_ptr_const);
}
