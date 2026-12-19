# Collect your first evidence

> **Use this chapter** Turn the [two pinned tests](contracts.md#pin) into replayable evidence. Stay in the lab shell. Use this exercise to review a runner plan or reconcile test counts with coverage.

## Begin with zero observations {#empty}

Ask AEL what support it has without supplying any results.

```sh
{{#include ../../steps/empty.sh}}
```

Expect `ael assurance` to exit 1. The example uses `|| test "$?" -eq 1` to allow that expected outcome so you can continue reading. Check the output fields as well. Stop on argument errors or a read-only violation.

| Field | Reading | Unit |
| --- | ---: | --- |
| `claims` | 2 | Claims under review |
| `obligations` | 2 | Properties to establish |
| `scopes` | 2 | Named cases under those obligations |
| `supported_scopes` | 0 | Cases with all required support |
| `critical_gaps` | 2 | Critical obligations missing support |

The map has four entities. The assurance inventory has two claims. The component and decision supply context here, while the requirement and operation carry the obligations. If an obligation has three scopes, all three enter the denominator separately. If one scope requires two checks, both must be satisfied to count it as supported.

## Leave out a check on purpose {#audit}

Read the full plan. Locate `claim`, `obligation` and `scope`. Follow the `verifier` to the file and test name inside `runner`.

```json
{{#include ../../../scripts/book/orders/plan.json}}
```

The `node_test` adapter runs [the whole file][node-run] and looks for [a top-level success with the requested name][node-test]. A clean process exit alone is insufficient. A skipped test cannot supply the observation.

A separate checklist, `expectations.json`, preserves properties and exact test selections. Its `distinct_from` rule requires the second entry to select a different test from the first. The lab supplies both files. In a project, have the person responsible for acceptance review the checklist independently against the original request.

```sh
{{#include ../../steps/plan.sh}}
```

This keeps just the first entry in a temporary copy. Next we audit the selection statically and then collect the deliberately incomplete plan. **Both commands should exit 1.** In a real delivery, correct the plan at the failed audit. Here we continue so we can see what the omission costs.

```sh
{{#include ../../steps/partial.sh}}
```

The audit should report a missing selection for `full`. After collection, `four_of_64` has support. `all_64` still lacks evidence. The gap belongs to a different obligation. Ten more runs of the pilot test would leave it open.

## Supply the missing check {#collect}

Read both test files before collecting. The collector executes project code. Use a new output name for each collection so the previous run remains available for comparison.

```sh
{{#include ../../steps/collect.sh}}
```

Expect the audit to match two entries and the complete gate to reach 2 / 2 with zero critical gaps. In the receipts, `reusable` points back to the revision where the pilot check ran. The entry marked `new` comes from executing the other check this time. The `impl.Gap` still reminds us about invalid inputs and cancellations.

```mermaid
flowchart TD
  accTitle: Collect the first case, recheck its receipt and run the missing case.
  A["No run 0 / 2"] --> B["Pilot only 1 / 2"]
  B --> C["Recheck receipt"]
  C --> D["Run full case 2 / 2"]
```

## Which file should you hand over? {#artifacts}

```sh
{{#include ../../steps/verify.sh}}
```

The final line prints the report path. For the verdict, open `report.json` in the matching workspace. To examine the selection, read `plan.json`. For execution origins, inspect `receipts.json`. For replay, retain the whole directory including `evidence.json`, build information and logs. Check for machine paths in the logs before sharing.

**Exercise.** Find `pilot` in `history`. It says `1/1 supporting checks`. Why did the gate block it? History counts the checks selected in that run. The report counts the declared cases. The first number tells us how the selected check fared. The second includes the omission.

Keep the `both` directory. When we [break the implementation](revision.md#break), we will need it to distinguish “passed before” from “still applies today.”

---

**Version notes** · Based on [AEL 3def830][baseline]. Recheck these passages after an upgrade.

[handbook/assurance.md:3][inventory] · [handbook/assurance.md:67][audit] · [crates/ael-cli/src/evidence/adapter.rs:353][node-run] · [crates/ael-cli/src/evidence/adapter.rs:439][node-test] · [handbook/assurance.md:150][collect] · [handbook/assurance.md:183][reuse]

{{#include ../../SOURCES.md:links}}
