import ael.impl
import ael.ref

# Each argument identifies the observable result that supports this scope.

impl.Bind(ref.interface("kcl_ontology_schema")) {
    obligations = [
        impl.Obligation("source") {
            property = "The materialized ontology is sourced from the shipped modules and its checks reject the negative declaration fixtures."
            scopes = ["shipped_modules"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("embedded_ontology_and_pack_files_match_disk", file = "crates/ael-kcl/tests/it/ontology_parity.rs")
                    method = "cargo_test"
                    argument = "Match the embedded module and pack corpus to disk byte for byte."
                }
                impl.Verify {
                    verifier = impl.symbol("ontology_kcl_checks_reject_invalid_declarations", file = "crates/ael-kcl/tests/it/compiler_pipeline.rs")
                    method = "cargo_test"
                    argument = "Feed invalid declarations to the compiler and require schema rejection."
                }
            ]
        }
    ]
}

impl.Bind(ref.interface("lockfile_format")) {
    obligations = [
        impl.Obligation("wire") {
            property = "Lock entries preserve signature, verifier body and file hashes through JSON. Labeled scope changes cause drift in a real locked workspace."
            scopes = ["signature_and_verifier_hashes"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("ael_lock_json_round_trip", file = "crates/ael-model/src/tests.rs")
                    method = "cargo_test"
                    argument = "Round-trip typed lock entries and check the exact signature representation."
                }
                impl.Verify {
                    verifier = impl.symbol("grounding_lock_end_to_end_drift_and_readonly_lockfile", file = "crates/ael-engine/tests/it/drift_change_diff.rs")
                    method = "cargo_test"
                    argument = "Lock actual symbols and labels, then exercise formatting, token changes and protected lock edits."
                }
            ]
        }
    ]
}

impl.Bind(ref.interface("workbench_json_schema_registry")) {
    obligations = [
        impl.Obligation("wire") {
            property = "The registry exposes closed schemas that accept matching live reports."
            scopes = ["registered_reports"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("registry_exposes_all_registered_schemas_as_closed_objects", file = "crates/ael-engine/src/schema.rs")
                    method = "cargo_test"
                    argument = "Check the registered schema set and closed object definitions."
                }
                impl.Verify {
                    verifier = impl.symbol("schemas_match_live_workbench_reports", file = "crates/ael-engine/src/schema.rs")
                    method = "cargo_test"
                    argument = "Validate concrete engine reports with the registry entries."
                }
            ]
        }
    ]
}

impl.Bind(ref.interface("workbench_wasm_bundle")) {
    obligations = [
        impl.Obligation("wire") {
            property = "The self workspace produces a single typed bundle containing the reports and per-entity projections consumed by the browser."
            scopes = ["browser_wasi_self"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/compiler.mjs")
                    method = "node_test"
                    argument = "Load the optimized WASI module, parse its output and resolve endpoints using the actual browser-side adapter."
                }
            ]
        }
    ]
}
