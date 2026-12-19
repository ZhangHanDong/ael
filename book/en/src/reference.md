# Appendix B · Glossary and troubleshooting

> **Use this chapter** Look up the exact term from your terminal and decide what to do next. No prerequisites. Identify the layer that produced an unfamiliar status or exit code first.

## Bilingual glossary {#words}

| English | 中文 | Meaning in the order example |
| --- | --- | --- |
| Intent | 意图 | The approved 64 includes the pilot |
| Claim | 主张 | An entity under assessment, such as a requirement or operation |
| Invariant | 不变量 | Preserve the total under the agreed conditions |
| Assumption | 假设 | Approval stays fixed and there are no returns |
| Binding | 绑定 | Connection from the spec to a file, symbol or test |
| Anchor | 锚点 | For example, `remaining` in `split.mjs` |
| Pin | 固定记录 | Record of an earlier signature or verifier content |
| Obligation | 验证义务 | The pilot must count toward units already purchased |
| Scope | 范围 | `four_of_64` covers the case of four already bought |
| Verifier | 验证器 | The assertions in `pilot.mjs` |
| Observation | 观察 | A record with an outcome, origin and applicable revision |
| Evidence | 证据 | Material that can support or refute a particular claim |
| Coverage | 覆盖范围 | Which declared cases received the required support |
| Declared gap | 声明的限制 | Cancelled orders remain open |
| Replay | 回放 | Check saved material and reassess under current conditions |
| Reuse | 复用 | Carry a revalidated earlier result into a new collection |

## Read a status {#states}

Find the ID under `assurance.claims` and follow the obligation, scope and check. Observation indices start at zero and address `assurance.observations`. If the structural check blocked evaluation, the `assurance` field can be absent.

| `claims[].status` | Suggested action |
| --- | --- |
| `unverified` | Look for missing selections, missing records or stale results |
| `inconclusive` | Check the log to see whether the intended observation completed |
| `partially_verified` | List which checks each open scope still needs |
| `verified_within_scope` | Keep the conclusion within the declared supported cases |
| `refuted` | Find the explicit refutation and reproduce the case |
| `conflicting_evidence` | Compare current supporting and refuting records on the same check |

The label `stale` describes observation validity. The count `critical_gaps` tracks critical obligations lacking support. A critical claim with no plan also contributes one gap. An `impl.Gap` is a limitation the author has explicitly recorded. All three can coexist.

## Troubleshooting order {#recover}

```mermaid
flowchart TD
  accTitle: Check version and directory before structure, test selection and record validity.
  A["Unexpected result"] --> B["Right version and directory?"]
  B --> C["Structure valid?"]
  C --> D["Right checks selected?"]
  D --> E["Records still applicable?"]
```

| Symptom | Check first | Next step |
| --- | --- | --- |
| Unknown `assurance` command | `command -v ael` and `ael doc assurance` | Check the [fork and build](start.md#build) |
| `check` passes, still 0 / 2 | Did you load declarations alone? | [Audit and collect](evidence.md#audit) |
| Exit 1 | Find the blocked check or gap | [Read the status](reference.md#states) and preserve the failed run |
| Exit 2 | Inspect arguments, formats and output path | Use a new directory for each collection |
| Exit 3 | Review working and staged spec changes | [Stop routine edits](contracts.md#stop) for owner review |
| Stale replay | Compare revisions, tools, build context and sources | [Inspect impact](revision.md#stale) before collecting again |
| Browser declines a report | Check workspace, plan, record links and size | Choose a matching `report.json` and consult the [import rules][use-report] |

Exit 0 means the command met its own success conditions. A useful handoff always says what ran, on which version, what you observed and what remains unchecked.

Return to the [reading routes](index.md#paths) or consult the [source register][register].

---

**Version notes** · Based on [AEL 3def830][baseline]. Recheck these passages after an upgrade.

[handbook/authoring.md:280][status] · [handbook/assurance.md:3][inventory] · [handbook/workflow.md:3][review] · [handbook/workflow.md:19][pin] · [handbook/assurance.md:183][reuse] · [ui/scripts/site/delivery.md:34][use-report]

{{#include ../../SOURCES.md:links}}
