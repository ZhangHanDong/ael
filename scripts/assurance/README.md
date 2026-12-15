# AEL self-verification

From a trusted, reviewed checkout with the pinned tools installed, run

```sh
mise run assurance
```

The task checks the spec and bindings, audits the plan, fetches locked host dependencies, builds the release WASI compiler, installs the pinned Chromium shell, then collects and replays the plan with `--require-complete`. The first run needs the Rust target and the OS libraries required by Chromium. The verification fixtures also use Git, a Unix shell with `mkfifo`, and OpenSSH's `ssh-keygen`. They create disposable signing keys. The collection itself carries no independent endorsement.

## Check the plan before execution

```sh
target/debug/ael assurance audit --plan scripts/assurance/plan.json \
  --expect scripts/assurance/expectations.json --require-complete --json
```

The [checklist](expectations.json) preserves selected commitments independently of plan generation. Review changes to it against the original requirements, including any removed expectations. The audit checks the rest of the plan against all declared cases. It reports one shared WASI selector for the real self-spec. The same browser test covers bundle parsing and the absence of evidence. A separate [WASI test](../../ui/src/ael/assurance-wasm.test.ts) checks exact counts against a two-scope fixture. The checklist requires different tests for those two workloads.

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

## Maintain a check

1. Locate the claim with `ael inspect` and read the edit contracts for its implementation and verifier. Follow the repository's review rules for protected files.
2. In `.ael/assurance/`, state the falsifiable property, its observation boundary and the reason each assertion supports it. `critical.k` covers the original safety and security invariants. `invariants.k`, `intent.k`, `interfaces.k` and `behavior.k` cover the other original claims. `protocol.k` and `delivery.k` cover the evidence system, independent approval and invalidation rules.
3. Add the exact Cargo target and test name or the exact Node test name to the reviewed plan. Include relevant files outside the source index as global or per-task inputs. The plan and the shared Vitest result checker have their own locked file bindings.
4. Demonstrate an expected failure, inspect each intentional lock delta and rerun the complete gate on the reviewed version. Review a new property for omissions even when the gate is green.

## Observation boundaries

The KCL test holds eight real workers at Unix FIFO reads, then compares the ninth request during saturation and after release. The parallel index test compares ordered spans, label hashes and lookup results across one, two and four threads. The npm tests stage temporary executables for four package targets and run the host launcher without publishing.

Browser checks build both Workbench clients, start a local server, export a disposable workspace and serve the static snapshot. Only the GitHub tree and raw file responses are simulated. Chromium executes the release WASI module. The larger five-workspace Pages suite requires its own hydrated showcase data and runs separately. Vitest checks require explicit passing assertions, including the conditional WASI case.

CI first compares the pull request against its trusted base. Collection and replay then use the checked-out commit as the baseline for further changes. The browser suite reads the resulting report through `AEL_ASSURANCE_REPORT`. A plan with no evidence, an unsupported required scope or a missing execution cannot satisfy the complete gate. The gate covers only the declared scenarios and assumptions on the executing host.
