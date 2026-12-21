# AEL self-specification

The fork combines the upstream language packs and symbol ownership model with [verification obligations](assurance/), a [reviewed intent register](../scripts/assurance/intents.json) and an [execution plan](../scripts/assurance/plan.json). Follow the [self-verification workflow](../scripts/assurance/README.md) to obtain a run.

The upstream workspace description covers 20 Rust crates, the built-in KCL schemas, the Workbench and the distribution packages. The CLI dependency prohibitions in [system.k](system.k) use the layered workspace decision. The fork also records the four obligations identified in the upstream audit in [commitments.k](assurance/commitments.k). Inspect `spec_fs_symlink_containment`, `hook_state_and_config_safety`, `non_waivable_trust_rules` and `cli_exit_code_table_parity` with `ael inspect invariant.<name>`.

A resolved verifier identifies a check. Only evidence for a named case at the checked revision can support that case. All declared gaps remain limits on what can be concluded, even after a successful run.
