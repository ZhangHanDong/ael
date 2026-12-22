# Change one line and replay

> **Use this chapter** Use the [previous run directory](evidence.md#artifacts) to separate stale evidence, a failed check and a counterexample. Work only in the temporary lab. Try this when somebody asks why yesterday's green run needs attention today.

## Change just the body {#break}

Confirm that you are in `$lab/orders`. The only untracked files in `git status --short` should be the plan and checklist from the previous chapter. We will replace just the last line of the function. Until the allocation runs out, this faulty version orders the approved total all over again.

```sh
{{#include ../../steps/change.sh}}
```

Expect `ael check --strict` and `full.mjs` both to pass. The signature and test files are unchanged. `(64, 64)` still returns zero. Remember the prediction you made while [reading the contract](contracts.md#read)? We have just run the test it listed directly.

## Apply yesterday's results to today's code {#stale}

Before executing the other test, give the earlier successful run directory to the replay command.

```sh
{{#include ../../steps/impact.sh}}
```

Expect replay to exit 1. Both observations remain in `assurance.observations`. Read `record.result` and `validity` separately. The former still says `supports`. The latter now says `stale`. The current claims return to `unverified` and neither scope has support. The earlier observation survives as a historical fact. What changed is its eligibility for today's decision.

Expect `impact` to list `WorkspaceChanged` for both selections. Direct replay checks the full revision. Under the default reuse policy, changing an indexed source file also means both checks need to run again. Even though the tests themselves are unchanged, the function they import has changed.

In `forecast.json`, [workspace comparison][delivery-diff] counts two stale records. The [per-check rules][delivery-states] classify both workspace-wide checks as `needs_reverification`. Two executions are forecast. Neither has an execution revision. A dependency-scoped check may instead qualify for reuse, subject to collection.

```mermaid
flowchart TD
  accTitle: After the edit, both old results expire. One case passes on the fault and both pass after repair.
  A["Original 2 / 2"] --> B["Edit the body"]
  B --> C["Replay old records 0 / 2"]
  B --> D["Collect again 1 / 2"]
  D --> E["Restore and run 2 / 2"]
```

## How much can a failure tell us? {#failure}

Compute the total directly and make a separate collection on the faulty version. Expect collection to exit 1.

```sh
{{#include ../../steps/red.sh}}
```

Read the terminal together with `bad/report.json`.

| Where to look | What it establishes |
| --- | --- |
| The first command prints 68 | We have a counterexample to preservation of the total for `(64, 4)` |
| Execution log for `pilot.mjs` | The function gave 64 when we expected another 60 |
| `requirement.order_total` | The adapter recorded `inconclusive` |
| `operation.orders::remaining` | The exhausted-order case remains `verified_within_scope` |

Why is `refuted_scopes` still zero? A broken environment, a load error or a crashed runner can also cause a process failure. The [adapter’s classification rule][exit-log] cannot infer that the business property is false from the exit code alone. It withholds support. A recorded refutation needs a `refutes` observation tied to that property. The critical gap is enough to block delivery.

## Restore and run independently {#repair}

Check that the only change to this file is the line introduced above. Restore the file from the teaching kit and preserve the earlier run directories.

```sh
{{#include ../../steps/fix.sh}}
```

Expect an empty `git diff`. The old `both` directory passes replay again because the experiment's inputs and build conditions are back in place. The last run, `fixed`, is a fresh collection with no request for reuse. Compare their history entries. The former reused one check, the latter zero.

In `recorded.json`, support rises from one case in `bad` to two in `fixed`. Both checks have execution revisions. Successful comparison does not turn `bad` into a pass.

**Exercise.** If all you kept was a screenshot, which step would first become impossible? The first replay. The screenshot lacks the original records and linked logs. In a handoff, include the current conclusion, the rejected example and a location for the review materials. Next we will turn that into [a brief for an agent](agents.md#handoff).

---

**Version notes** · Based on [AEL aeaf71f][baseline]. Recheck these passages after an upgrade. Delivery updates use `60a0895`.

[handbook/authoring.md:280][status] · [handbook/assurance.md:183][reuse] · [crates/ael-cli/src/evidence/adapter.rs:439][node-test] · [crates/ael-cli/src/evidence/history.rs:110][logs]

{{#include ../../SOURCES.md:links}}
