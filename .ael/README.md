# AEL self-specification (`.ael/`)

The fork starts with upstream v0.3 and adds the declarations in [assurance/](assurance/). The migrated inventory has 145 entities, including 95 claims with 127 named cases. The [execution plan](../scripts/assurance/plan.json) binds 242 checks. A plan records what to verify. Use the [self-verification workflow](../scripts/assurance/README.md) to obtain a run.

All 28 upstream `impl.Gap` entries remain visible as limits. Even a passing report covers only its named cases. [The critical register](../scripts/assurance/intents.json) records the forbidden outcomes and source excerpts for 32 critical obligations.

The migration adds CLI dependency prohibitions in [system.k](system.k) and models the remaining topics below in [commitments.k](assurance/commitments.k). Inspect `spec_fs_symlink_containment`, `hook_state_and_config_safety`, `non_waivable_trust_rules` and `cli_exit_code_table_parity` with `ael inspect invariant.<name>`. The scope of a particular test, especially a platform-specific one, still applies.

## Upstream v0.3 baseline before the fork additions

The upstream specification was generated from scratch by a coding agent running the v0.3 `ael-init` skill against a clean checkout with prior `.ael/` history removed, and committed without manual edits to the generated `.k` files or `.ael/ael.pins`.

- **87 entities** across intent (`18`), architecture (`33`), behavior (`25`), and reasoning (`11`).
- **25 components** owning all `302` indexed production files (`0` unowned, `0` multi-owned, `0` boundary divergences).
- **47 pinned signatures**, **51 pinned verifiers**, and **28 declared `impl.Gap` entries**.

### Original post-init audit findings

Comparing the original clean-room specification against the source identified the following five omissions at the time (also see [#101](https://github.com/0xff-ai/ael/issues/101) for first-class `impl.Unmodeled` territory support):

1. **CLI dependency prohibitions (`component.ael_cli`):** `crates/ael-cli/Cargo.toml` omits direct dependencies on `ael-ast`, `ael-kcl`, `gix`, `tree-sitter`, `kcl-runner`, and `ui/`, while `.ael/system.k` does not yet declare explicit `Component.forbids` edges from `ael_cli` to `ael_ast`, `ael_kcl`, or `workbench`.
2. **Specification containment against symlinks and junctions (`component.ael_kcl`, `component.ael_engine`):** Rejection of symlinks and Windows junctions inside `.ael/` inputs and `.ael/.gen` materialization (`crates/ael-kcl/src/layout.rs`, `crates/ael-kcl/src/compiler.rs`, `crates/ael-engine/src/spec_fs.rs`) is enforced by code and tests without a dedicated `Invariant` entity.
3. **Hook session-state containment (`component.ael_cli`):** Worktree-escape rejection on agent hook session-state paths (`crates/ael-cli/src/hook.rs`, `crates/ael-cli/src/hook/install.rs`) is not modeled separately from `operation.ael_cli::enforce_agent_and_git_hooks`.
4. **Non-waivable trust-rule partition (`component.ael_model`):** The partition between waivable structural rules and non-waivable trust rules (`spec/*`, `pin/*`, `change/*`, `drift/verifier-modified`, `drift/label-modified`, `bind/unowned-file`, `arch/deprecated-caller` in `crates/ael-model/src/rule.rs`) is enforced by `Rule::is_waivable` without a dedicated `Constraint` entity.
5. **CLI exit-code table parity (`component.ael_cli`):** `crates/ael-cli/src/main.rs` tests that `--help` renders the exit-code table descriptions, while mechanical parity between the help table and `ErrorCode::exit_code()` remains unverified and unmodeled.
