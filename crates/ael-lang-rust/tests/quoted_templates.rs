use std::sync::LazyLock;

use ael_ast::{Registry, RegistryBuilder, SymbolIndex};

fn imports(source: &str) -> Vec<String> {
    static REGISTRY: LazyLock<Registry> = LazyLock::new(|| {
        let mut registry = RegistryBuilder::new();
        ael_lang_rust::register(&mut registry);
        registry.build()
    });
    let mut index = SymbolIndex::new(&REGISTRY);
    index.insert("src/lib.rs", source);
    index
        .file_imports("src/lib.rs")
        .map(|span| span.qualified.to_string())
        .collect()
}

#[test]
fn quotation_templates_do_not_import_the_code_they_emit() {
    let paths = imports(
        r"
        use quote::{quote, quote_spanned};
        use quote::quote as tokens;
        fn generate() {
            let span = host::site();
            quote_spanned! { span => generated::Runtime::start() }
            quote_spanned! { host::other_site() => generated::Runtime::stop() }
            quote! { generated::Tokens }
            tokens! { generated::Aliased }
            quote::quote! { generated::Qualified }
            ::quote::quote_spanned! { span => generated::Other }
            host::run();
        }
    ",
    );
    for path in [
        "quote::quote",
        "quote::quote_spanned",
        "host::site",
        "host::other_site",
        "host::run",
    ] {
        assert!(
            paths.iter().any(|item| item == path),
            "{path} absent from {paths:?}"
        );
    }
    assert!(
        !paths.iter().any(|path| path.contains("generated::")),
        "{paths:?}"
    );
}

#[test]
fn unrelated_macros_and_runtime_imports_remain_visible() {
    let paths = imports(
        r"
        mod generator {
            use quote::quote;
            fn build() { quote! { out::Template } }
        }
        fn caller() {
            quote! { live::Local }
            quote_spanned! { span => live::Other }
            custom::quote! { live::Qualified }
            vec![live::Runtime::new()];
        }
    ",
    );
    for path in [
        "live::Local",
        "live::Other",
        "live::Qualified",
        "live::Runtime::new",
    ] {
        assert!(
            paths.iter().any(|item| item == path),
            "{path} absent from {paths:?}"
        );
    }
    assert!(
        !paths.iter().any(|path| path.contains("out::Template")),
        "{paths:?}"
    );
}
