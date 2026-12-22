import ael.impl
import ael.ref

# Keep comparisons and Workbench snapshots behind the same evidence gate.

impl.Bind(ref.invariant("scoped_evidence_gate")) {
    obligations = [
        impl.Obligation("comparison_policy") {
            property = "Changing the policy, assumptions or selection remains visible even when totals stay constant and no observation is reusable as current support."
            critical = True
            scopes = ["commitments_and_outcomes"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("retention_tracks_policy_scope_and_argument_independently_of_totals", file = "crates/ael-model/tests/evidence_diff.rs")
                    method = "cargo_test"
                    argument = "Compare strengthened and weakened review requirements and replace scopes and claims without changing the number of entries."
                }
                impl.Verify {
                    verifier = impl.symbol("stale_reusable_and_challenged_observations_do_not_grant_support", file = "crates/ael-model/tests/evidence_diff.rs")
                    method = "cargo_test"
                    argument = "Separate all reuse reasons, change a premise, introduce a conflict and preserve the contrary observation."
                }
            ]
        }
        impl.Obligation("comparison_receipts") {
            property = "A comparison preserves missing checks and counts only fresh executions, selected reuse and explicit sharing backed by intact logs."
            critical = True
            scopes = ["selection_and_shared_execution"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("omitted_selection_remains_visible_and_stops_the_audit", file = "crates/ael-cli/tests/assurance_diff.rs")
                    method = "cargo_test"
                    argument = "Remove one task without changing the declarations and require a visible missing selection and a nonzero audit status."
                }
                impl.Verify {
                    verifier = impl.symbol("shared_execution_is_counted_once_and_corrupt_logs_block_comparison", file = "crates/ael-cli/tests/assurance_diff.rs")
                    method = "cargo_test"
                    argument = "Compare one shared and one fresh observation with the forecast and damage the content-addressed log."
                }
            ]
        }
        impl.Obligation("published_identity") {
            property = "The public summary requires the same clean commit, repository, attempt, complete replay and receipt identities, without claiming signature approval."
            critical = True
            scopes = ["matching_ci_attempt"]
            requires = [
                impl.Verify {
                    verifier = impl.file("ui/scripts/site/delivery/published.test.mjs")
                    method = "node_test"
                    argument = "Challenge the commit, repository, attempt, coverage, check identity, platform and approval in a typed fixture."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_cli").operation("collect_and_replay_evidence")) {
    code = [
        impl.symbol("compare_workspace", file = "crates/ael-cli/src/evidence/diff.rs")
        impl.symbol("compare_recorded", file = "crates/ael-cli/src/evidence/diff.rs")
        impl.symbol("Attempt::complete", file = "crates/ael-cli/src/evidence/delivery.rs")
    ]
    obligations = [
        impl.Obligation("revalidation_forecast") {
            property = "A forecast separates valid receipts from reusable work, stale inputs and new work. Signing status requires a checked policy."
            critical = True
            scopes = ["incremental_and_historical"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("forecast_and_recorded_execution_have_separate_provenance", file = "crates/ael-cli/tests/assurance_diff.rs")
                    method = "cargo_test"
                    argument = "Change one supplemental input, inspect old origins, substitute the display file and corrupt a receipt without executing the historical tests."
                }
                impl.Verify {
                    verifier = impl.symbol("forecast_retains_unaffected_dependency_evidence_and_requires_signer_proof", file = "crates/ael-cli/tests/assurance_delivery.rs")
                    method = "cargo_test"
                    argument = "Change a transitive dependency behind a renamed package, preserve the unrelated selection and remove a detached test signature."
                }
            ]
        }
        impl.Obligation("publication_order") {
            property = "The newest attempt owns publication even when an earlier command finishes later."
            critical = True
            scopes = ["overlapping_collectors"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("a_late_completion_cannot_replace_a_newer_attempt", file = "crates/ael-cli/tests/assurance/delivery.rs")
                    method = "cargo_test"
                    argument = "Hold one real runner, finish the newer run and confirm that releasing the old one cannot roll back the visible delivery."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_cli").operation("serve_workbench_http")) {
    code = [
        impl.symbol("api_delivery", file = "crates/ael-cli/src/daemon/router.rs")
        impl.symbol("read", file = "crates/ael-cli/src/evidence/delivery.rs")
    ]
}

impl.Bind(ref.invariant("read_only_http")) {
    obligations = [
        impl.Obligation("managed_delivery") {
            property = "The read-only endpoint accepts no request paths, follows no cache links and checks the selected worktree before showing a saved observation."
            critical = True
            scopes = ["selected_worktree"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("local_delivery_requires_managed_output_and_rechecks_source_plan_and_inputs", file = "crates/ael-cli/tests/assurance/delivery.rs")
                    method = "cargo_test"
                    argument = "Exercise private and managed runs, the original report, source edits, a new lock file, changed task inputs and a blocked verifier."
                }
                impl.Verify {
                    verifier = impl.symbol("failed_collection_corruption_and_a_foreign_pointer_never_restore_a_pass", file = "crates/ael-cli/tests/assurance/delivery.rs")
                    method = "cargo_test"
                    argument = "Try another worktree, unsupported requests, a failed collection and damage to both the published data and pointer."
                }
                impl.Verify {
                    verifier = impl.symbol("links_in_the_cache_and_declared_input_paths_are_not_followed", file = "crates/ael-cli/tests/assurance/delivery.rs")
                    method = "cargo_test"
                    argument = "Substitute external links for a declared input, the pointer and the managed directory on a Unix host."
                }
            ]
        }
        impl.Obligation("checkout_identity") {
            property = "The same worktree reached through a root alias can publish a result. A clean capture cannot authorize a dirty checkout or a different commit."
            critical = True
            scopes = ["worktree_alias_and_drift"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("an_alias_of_the_worktree_does_not_hide_a_managed_collection", file = "crates/ael-cli/tests/assurance/delivery.rs")
                    method = "cargo_test"
                    argument = "Collect through a symlink to the root and read through its canonical HTTP workspace on Unix."
                }
                impl.Verify {
                    verifier = impl.symbol("dirty_or_moved_checkout_cannot_inherit_a_clean_snapshot", file = "crates/ael-cli/tests/assurance/delivery.rs")
                    method = "cargo_test"
                    argument = "Keep the indexed revision constant while adding, removing and committing an unrelated file. The old result must remain historical."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("reader").operation("inspect_assurance_snapshot")) {
    code = [impl.symbol("localRun", file = "ui/src/review/current.ts")]
    verifiers = [impl.file("ui/src/delivery/managed.test.ts"), impl.file("ui/e2e/delivery/managed.spec.ts")]
    obligations = [
        impl.Obligation("delivery_reader") {
            property = "Only matching generations, inputs and plans can load local evidence. A comparison file cannot replace an assessment."
            critical = True
            scopes = ["managed_snapshot_and_forecast"]
            requires = [
                impl.Verify {
                    verifier = impl.file("scripts/assurance/compare.mjs")
                    method = "node_test"
                    argument = "Compare typed snapshots, forged counts, generation changes and incomplete records, then check the default landing view."
                }
            ]
        }
        impl.Obligation("published_scope") {
            property = "The static reader distinguishes equal-size scenario replacements and rejects summaries for a different site commit."
            critical = True
            scopes = ["equal_size_replacement"]
            requires = [
                impl.Verify {
                    verifier = impl.file("ui/scripts/site/delivery/published.test.mjs")
                    method = "node_test"
                    argument = "Replace one scope in a replay and receipt, compare against the pinned archive, and check the public projection and reader."
                }
            ]
        }
    ]
}

impl.Bind(ref.component("ael_model").operation("assess_claims")) {
    code = [
        impl.symbol("AssuranceReport::replay", file = "crates/ael-model/src/assurance/evaluate.rs")
        impl.symbol("EvidenceDiff::between", file = "crates/ael-model/src/assurance/diff.rs")
    ]
}
