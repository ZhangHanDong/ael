# Keeping the fork in sync

在仓库根目录运行 `node scripts/upstream/sync.mjs --list`，查看整个上游和逐个提交的试合并结果。命令只更新上游跟踪分支。它不会切换当前分支、覆盖手头的工作、自动提交或推送。完整升级有冲突时，可以先选一个独立改进，在新工作目录中验证。

## Check for changes

Use the repository's Node and a recent Git with `merge-tree --write-tree --merge-base`. Run at the fork root. The script compares **committed HEAD** to `0xff-ai/ael` on `main`. Commit the fork features you want included in a trial before evaluating them.

```sh
node scripts/upstream/sync.mjs
node scripts/upstream/sync.mjs --offline --list
node scripts/upstream/sync.mjs --offline --json
```

The first online check adds a missing `upstream` remote with a disabled push URL, verifies the fetch URL and fetches only `main` without tags. An existing remote with another URL stops the check. `origin` remains the fork. Offline checks use the last fetched commit. Git may write merge objects during previews. The current index and working files stay untouched.

The report includes the fork commit, upstream commit, common base, distance in each direction and changed file counts. The JSON fields `conflicts`, `protected`, `workflows` and `delivery` name paths to inspect. Categories can overlap. The delivery list highlights the reader and its integration points.

| Status | Exit | Next step |
| --- | ---: | --- |
| `current` | 0 | No tree change for this selection. |
| `clean` | 0 | Eligible for an isolated trial. Check dependencies and behavior before adopting it. |
| `conflicts` | 1 | Inspect both sides and plan a migration. No worktree is created. |
| `review` | 1 | A specification, a verifier file or a GitHub workflow needs review. No worktree is created. |
| Command error | 2 | Check arguments, Git, remote access and the committed manifest. |

`--list` simulates each new single-parent commit independently against the same fork. Its exit code still describes the **whole** update. Review earlier dependencies before picking a seemingly clean patch. A file with a pinned test symbol counts as protected in its entirety. Both `.ael/ael.lock` and `.ael/ael.pins` are recognized. Follow [AGENTS.md](../../AGENTS.md) before a migration that needs specification or bound test changes.

## Try one update

Pick **one** of the following commands. Use a new sibling directory. To try one commit, set `sha` to a hash shown by `--list`.

```sh
node scripts/upstream/sync.mjs --offline --prepare ../ael-next
node scripts/upstream/sync.mjs --offline --pick "$sha" --prepare ../ael-one
```

A clean trial creates a `sync/main-…` or `sync/pick-…` branch from the previewed fork commit and stages the merge or cherry-pick there. The tool checks that the staged tree matches the preview. If Git fails during preparation, inspect the new worktree before continuing. It is retained for review.

In the new directory, read `git status` and `git diff --cached` before executing changed code. Follow the repository instructions for `ael map` and `ael contract`. Run the relevant tests, `ael check --strict`, the self-verification plan and both Workbench variants for affected UI work. Keep separate results for the fork and the trial.

After reviewing and committing a successful full update in the trial, fast-forward the original branch to the printed sync branch with `git merge --ff-only <branch>` from a clean checkout. A full merge records the upstream parent for the next sync. For a selected patch preserve the upstream author and commit reference. If the fork has moved, redo the preview against its new tip.

## The v0.3 transition

The fork integrated upstream `0ee0624` through a two-parent merge. The older compiler understood `ael.lock` and binding forms that v0.3 no longer accepts. The Workbench now reads phase results and keeps explicit `impl.Gap` entries visible even when every declared scope has passed.

For the one push from `5ca8db2`, [migration.mjs](../assurance/migration.mjs) verifies the exact ancestry, runs strict checks on both snapshots with their corresponding binaries, compares the first 219 plan entries and 14 checklist items, and checks all 29 existing critical commitments. The review artifact records changed selections and the added cases. Inspect those changes against the original requirements. Matching counts alone cannot show that the renamed tests still observe the same behavior. The comparison also records two changes specific to this transition. A parameterized history verifier now requires both concrete filename cases to run. Ownership of the views moved to the Workbench, which triggers fresh checks for WASI loading, navigation and schema parity.

CI then checks subsequent changes against the migrated v0.3 snapshot, including the complete intent register and the ordinary breaking-change gate. The legacy binary exercises the shared controls. A second v0.3 build replays the collected evidence. Each archived CLI needs its own temporary Cargo target directory. Two snapshots can share a crate name and version while exposing different APIs. Keep the checkout's `target/` and its CI cache for the current build alone. Both builds run in the same CI job, so a matching replay provides regression evidence only. Future syncs use the fork's main branch as their comparison base.

## The language-pack transition

Merge `517a48e` joins the fork at `9c3dc69` with upstream `4601933`. The CLI now reads `code`, `verifiers`, `gaps` and `affects` in KCL bindings and writes pin scheme 2. Keep archived examples at the revisions they describe. The Pages build adapts copies of older workspaces for the current reader.

For the push from `9c3dc69`, [pack-migration.mjs](../assurance/pack-migration.mjs) checks the two parents and runs both compilers on detached snapshots. It records the one stale `cli_e2e.rs` pin inherited from the previous main and requires a clean strict check on the merge. It accounts for each upstream pin, including the adjusted WASI self-model test.

The migration preserves all 127 earlier scopes. Of the 242 earlier checks, 224 remain unchanged and 18 move or split into 35 selections. The new pack isolation and worker thread checks bring the plan to 261 checks across 129 scopes and 97 claims. Four critical selections now require ten concrete tests. The register keeps all 32 original commitments, their sources, assumptions and forbidden outcomes. The 14 independent checklist items stay unchanged.

CI saves both snapshots and every moved selection in `ael-review/pack-migration.json`. It then compares later edits with the checked merge. Future pushes follow the ordinary base comparison.

The showcase snapshots still include scheme 1 pins. The reader checks each previously recorded component signature against the corresponding symbol. New component symbols describe ownership and do not add signature pins. Removing a recorded binding still triggers a diagnostic. Before moving a snapshot to scheme 2, review these commitments and attach any required signatures to behavioral entities. `ael pin --migrate` refuses a migration that would drop a recorded signature.

When refreshing [the pinned examples](../../ui/scripts/showcase-registry.json), check the include paths against the source revision. The [SQLite overlay](../../ui/scripts/showcase/sqlite/overlay.patch) follows `main.mk` and looks in `src`. The [Redis overlay](../../ui/scripts/showcase/redis/overlay.patch) binds `<sds.h>` to hiredis for the CLI tools. Redis also ships a different `src/sds.h` for quoted includes. Adding `src` as a global Redis search root would point the CLI tools at the wrong header. The [Pages tests](../../ui/e2e/pages.spec.ts) exercise the exported check reports, including the intentional Preact findings.

## Keep future merges small

The [delivery perspective](../../ui/src/delivery/) uses the Workbench's public `definePerspective` API. Registration lives in [main.tsx](../../ui/src/main.tsx). Both this view and the [matrix](../../ui/src/delivery/AssurancePanel.tsx) use the Workbench's navigation and controls. They share [snapshot parsing](../../ui/src/review/inspection.ts) in the reader. The reader has no dependency on host navigation. The public examples live under [site/delivery](../../ui/scripts/site/delivery/). The task envelope wraps a normal run at the edge, leaving the engine's report format intact.

Keep the fork's default route in [startView.ts](../../ui/src/app/startView.ts) and the root redirect in [router.tsx](../../ui/src/app/router.tsx). Preserve explicit map and entity links when merging navigation changes. In [Perspectives.tsx](../../ui/src/chrome/Perspectives.tsx), keep the registered delivery tab next to Evidence × Coverage. The [Pages tests](../../ui/e2e/docs/pages.spec.ts) check that both and System map fit at 360px. For the HTTP integration, retain the single read-only `/api/w/{ws}/delivery` route, [control route tests](../../crates/ael-cli/src/daemon/router/tests/boundaries.rs) and [managed snapshots](../../crates/ael-cli/src/evidence/delivery.rs). The engine does not depend on CLI collection code. Update the model and generated browser schemas together.

Review the four removed invariant gaps against [their new checks](../../.ael/assurance/boundaries.k) after an upstream spec merge. Keep other limits intact. The fork's Pages job waits for CI on the same main commit. Preserve upstream's normal push path, the fork's SHA and attempt checks and the pinned archive manifest when merging either workflow.

Run the isolated Git tests with `node --test scripts/upstream/sync.test.mjs`. They use temporary repositories and never contact GitHub.
