# AEL self-verification

From a trusted, reviewed checkout with the pinned tools installed, run

```sh
mise run assurance
```

The task builds the Workbench before compiling the CLI so each Cargo test can reuse the embedded assets. It checks the spec and bindings, audits the plan, fetches locked host dependencies, builds the release WASI compiler, installs the pinned Chromium shell, then collects and replays the plan with `--require-complete`. The first run needs the Rust target and the OS libraries required by Chromium. The verification fixtures also use Git, a Unix shell with `mkfifo`, and OpenSSH's `ssh-keygen`. They create disposable signing keys. The collection itself carries no independent endorsement.

## Read a delivery report

Run `target/debug/ael serve` from a second terminal in the same worktree. **Delivery report** reads the last managed collection when its inputs match. The server does not run tests or probe the toolchain. A missing or changed input, a different checkout or an incomplete attempt can withhold the verdict. For a manual review, choose **Open report** with the matching `report.json`. Select **Add task details** to describe the original request, record the change and choose the relevant requirements. **Save summary** exports a short text file. **Save task and report** keeps the original report and the note in a JSON file that the same view can open again.

Set `run` to the printed run directory. An agent can attach the same context after a run. Write to a new file outside the run directory. The input must contain the selected claim IDs.

```sh
node scripts/assurance/delivery.mjs --run "$run" \
  --request 'Will one missing critical check prevent delivery?' \
  --changes 'Checked the gate and the handling of opposing records.' \
  --claim invariant.scoped_evidence_gate > .cache/assurance/delivery.json
```

The [packaging script](delivery.mjs) accepts repeated `--claim` flags and emits `ael-delivery/1`. It copies the run revision and preserves the entire result, including failures. Task notes and selections are supplied context and carry no authority. The reader checks the declarations against the open workspace. Use **Full evidence matrix** to inspect the same file, and replay the original run to check it against the checkout.

For [maintaining this fork](../upstream/README.md), preview upstream changes before updating the checkout. Recheck the plan and collect again when its inputs change.

## Compare a run with new work

Use actual paths for `first` and `second`. Keep exports under the ignored `.cache/assurance/` directory so they do not make a clean checkout dirty. The first command forecasts a trusted worktree change. The second reads the recorded executions from the later collection. Open either JSON with **Open evidence diff**. A forecast cannot supply evidence for the new code.

```sh
target/debug/ael assurance diff --from "$first" --plan scripts/assurance/plan.json \
  --graph-base HEAD --require-complete --expect scripts/assurance/expectations.json \
  --intents scripts/assurance/intents.json --json > .cache/assurance/forecast.json
target/debug/ael assurance diff --from "$first" --to "$second" --json > .cache/assurance/recorded.json
```

For automatic comparison, keep the two complete run directories in the same worktree under `.cache/assurance/<name>` or `.cache/assurance/<name>/evidence`. Only the collector advances `latest.json`. The Workbench does not guess from folder timestamps. A newer failed attempt remains visible even when the earlier report passed.

The plan now maps 97 claims to 144 scopes and 282 required checks. The 25 explicit limits remain separate from unsupported scopes. Tests cover moving Git refs, preflight failures with missing verifiers, projection over all entity kinds and separation of HTTP workspaces and control routes. Read the [boundaries](../../.ael/assurance/boundaries.k) and [comparison obligations](../../.ael/assurance/comparison.k) for their actual scope.

## Check the plan before execution

```sh
target/debug/ael assurance audit --plan scripts/assurance/plan.json \
  --expect scripts/assurance/expectations.json --require-complete --json
```

The [checklist](expectations.json) preserves selected commitments independently of plan generation. Review changes to it against the original requirements, including any removed expectations. The audit checks the rest of the plan against all declared cases. It reports one shared WASI selector for the real self-spec. The same browser test covers bundle parsing and the absence of evidence. A separate [WASI test](../../ui/src/ael/assurance-wasm.test.ts) checks exact counts against a two-scope fixture. The checklist requires different tests for those two workloads.

## Check the critical commitments

[The register](intents.json) links source statements at `115d079`, `0ee0624`, `0fc2050` and `93fc82b` to assumptions, forbidden outcomes and exact selections for 47 critical obligations across 22 claims. All 87 critical checks have links. The [original checklist](expectations.json) still protects its 14 selections, including three outside those critical obligations. These are complementary audits. Both inventories are engineering proposals until the responsible people review them.

```sh
target/debug/ael assurance intent --plan scripts/assurance/plan.json \
  --intents scripts/assurance/intents.json --require-complete --json
node --test scripts/assurance/controls.mjs
node scripts/assurance/challenge.mjs
```

The last command needs the Git history for the cited revisions. It looks up each excerpt in its original file, then runs the public CLI against disposable copies of the register. One batch rewrites the 47 forbidden outcomes. Another substitutes every named test. Two complementary subsets omit each of the 87 checks once. The script requires an individual finding for every affected row, followed by a clean comparison of the original. This measures omission detection in the register. To measure how a test handles an implementation fault, see the [Tokio cancellation experiment](../../ui/scripts/showcase/tokio/README.md#challenge-the-two-tests).

Review the source excerpt and ask which assertion would fail for the forbidden outcome. A listed outcome describes a challenge to try. Only an actual failed assertion under the intended fault demonstrates detection. Run `mise run assurance-bootstrap` with `AEL_REFERENCE_BIN` and `AEL_REFERENCE_SHA256` to compare seven control cases against a pinned earlier binary. CI builds the legacy control from `115d079` and uses the legacy mode for the changed report format. A comparison on the same runner is regression evidence and cannot grant independent approval.

CI compares the register against the merge base or previous main commit. The initial addition has no previous register. Later modifications and removals block until reviewers have explicitly updated the baseline. The [v0.3 migration](../upstream/README.md#the-v03-transition) and the [language-pack migration](../upstream/README.md#the-language-pack-transition) each compare two immutable trees with their respective compilers. After collection the reference built from `517a48e` and the candidate each replay the full run. CI compares their unsigned JSON reports byte for byte. A change to the report protocol needs a reviewed update of the reference. CI keeps both replays, the comparison, control results, unsigned version 2 statements and the exact WASI input in `ael-review`. The `ael-assurance` artifact retains the run for seven days.

## Read a result

The task prints a new directory under `.cache/assurance/`. Substitute its path for `$run` below. Keep the same Rust, Node, profile and target settings for replay.

```sh
target/debug/ael assurance verify "$run" --require-complete --json
target/debug/ael assurance impact --from "$run" --plan scripts/assurance/plan.json --json
target/debug/ael assurance history .cache/assurance
```

Select **Evidence × Coverage** beside **System map** in the Workbench. Choose **Open snapshot** and select `report.json`. The same panel is available in **Health check**. The declared plan stays separate from imported snapshots. A local snapshot may describe another revision with the same declarations. The UI checks consistency. Use CLI replay to verify artifact hashes, checked inputs and any required signatures.

- `before.json` contains declarations with no observations. All critical obligations lack support at that point.
- `plan.json` selects named tests. Each task must match the corresponding verifier and method in the spec.
- `receipts.json` identifies execution origins. Entries opting into `share_execution` share a single run only when verifier, runner and supplemental inputs agree. Follow `shared_with` to the first plan entry. The index starts at zero.
- `evidence.json` links each case to a content-addressed log. Its presence indicates the collection finished. Inspect the report and exit status to determine whether it passed.

The Rust checks for the model, AST, KCL and engine opt into `cargo_dependencies`. Review Cargo edges, code and verifier anchors, and supplemental inputs before enabling it elsewhere. Collector sources, syntax queries, the checklist, schema and test support are global inputs. CLI, WASI and Node checks retain whole-workspace invalidation. Compare `impact` output before using `collect --reuse`. A direct replay always evaluates the entire revision.

## Require independent delivery approval

Use the reviewed checkout, built WASI artifact and toolchain from collection. The two role statements are unsigned until the respective operators review and sign them. Follow [Authenticate a run](../../handbook/assurance.md#authenticate-a-run) for the statement format, signing commands and public key policy. The policy must reside outside both the repository and the run. Each role needs its own identity and Ed25519 key.

```sh
AEL_EVIDENCE_RUN="$run" AEL_TRUST_POLICY="$policy" AEL_SIGNATURES="$signatures" mise run assurance-gate
```

The optional `AEL_SIGNATURES` directory defaults to the run. It must contain `producer.sig` and `reviewer.sig`. The gate compares the approved plan, checks the checklist and requires complete current coverage. It never signs. For authenticated reuse, supply `--trust "$policy" --signatures "$signatures"` on both `impact` and `collect --reuse`. Obtain new signatures on the resulting run.

## Release with a separately controlled verifier

For the fork's versioned releases, prepare an operator-owned directory outside the checkout and evidence run. Review the plan, the two inventories, the evidence and the two role statements. The approved directory contains `policy.json` with version 2 public keys, `plan.json`, `intents.json`, `expectations.json`, `producer.sig` and `reviewer.sig`. The last three JSON inputs other than the policy must match the checkout byte-for-byte. Keep private keys off this runner. Use a pinned, previously reviewed build with version 2 support. The pre-intent reference is suitable only for regression tests.

```sh
node "$approved_tools/scripts/assurance/independent.mjs" \
  --root "$checkout" --commit "$approved_commit" --run "$run" \
  --reference "$approved_binary" --sha256 "$approved_sha256" \
  --authority "$approved_inputs" > reviewed-report.json
```

Run from outside the candidate checkout and keep the output outside it. The wrapper checks the commit, clean tree, byte identity of the reviewed inputs and verifier digest before and after replay. It uses only the supplied verifier. Require its successful exit. A local convenience task, `mise run assurance-release`, accepts `AEL_EVIDENCE_RUN`, `AEL_APPROVED_COMMIT`, `AEL_REFERENCE_BIN`, `AEL_REFERENCE_SHA256` and `AEL_AUTHORITY`. Run a trusted copy of the wrapper in a separate environment to establish the actual trust boundary.

The fork's release workflow reads four repository variables managed by the release operator.

| Variable | Required input |
| --- | --- |
| `AEL_VERIFIER_REVISION` | Full commit ID of a separately approved verifier and wrapper in the fork, distinct from the tagged commit. |
| `AEL_AUTHORITY_REPOSITORY` | A separately controlled, readable GitHub repository in owner/name form. The default workflow uses read-only public checkout. |
| `AEL_AUTHORITY_REVISION` | Full commit ID containing the six files in `approvals/<release-commit>/`. |
| `AEL_EVIDENCE_RUN_ID` | Successful main push CI run for the exact commit with both unexpired artifacts. |

The approval job has read-only permissions. It restores the WASI input and the run, then uses the wrapper from the approved verifier revision. Missing pins, signatures, mismatches or stale evidence block GitHub Release publication. The initial promotion of a trusted version 2 verifier needs a separate human review. Protect the release workflow, approval repository, variables and tags independently. Ordinary CI and Pages do not grant approval. The gate covers source and the stated execution environment. It does not attest every cross-compiled release binary.

## Maintain a check

1. Locate the claim with `ael inspect` and read the edit contracts for its implementation and verifier. Follow the repository's review rules for protected files.
2. In `.ael/assurance/`, state the falsifiable property, its observation boundary and the reason each assertion supports it. `critical.k` covers the original safety and security invariants. `invariants.k`, `intent.k`, `interfaces.k` and `behavior.k` cover the other original claims. `protocol.k` and `delivery.k` cover the evidence system, independent approval and invalidation rules. `boundaries.k` and `comparison.k` cover the newly exercised invariants, receipt comparisons and reader checks.
3. Add the exact Cargo target and test name or the exact Node test name to the reviewed plan. Include relevant files outside the source index as global or per-task inputs. The plan and the shared Vitest result checker have their own locked file bindings.
4. Demonstrate an expected failure, inspect each intentional lock delta and rerun the complete gate on the reviewed version. Review a new property for omissions even when the gate is green.

## Observation boundaries

The KCL test holds eight real workers at Unix FIFO reads, then compares the ninth request during saturation and after release. The parallel index test compares ordered spans, label hashes and lookup results across one, two and four threads. The npm tests stage temporary executables for four package targets and run the host launcher without publishing.

Browser checks build both Workbench clients, start a local server, export a disposable workspace and serve the static snapshot. Only the GitHub tree and raw file responses are simulated. Chromium executes the release WASI module. The larger five-workspace Pages suite requires its own hydrated showcase data and runs separately. Vitest checks require explicit passing assertions, including the conditional WASI case.

CI first compares the pull request against its trusted base. Collection and replay then use the checked-out commit as the baseline for further changes. The browser suite reads the resulting report through `AEL_ASSURANCE_REPORT`. A plan with no evidence, an unsupported required scope or a missing execution cannot satisfy the complete gate. The gate covers only the declared scenarios and assumptions on the executing host.
