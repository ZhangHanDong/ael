# Read a delivery report

> **Use this chapter** Read a saved run at three levels, from project to task to check. The [order example](intent.md#counterexample) is useful context. You can also follow these steps directly when reviewing somebody else's report.

## Name the denominator {#two-lenses}

Open the [delivery report][self-en]. Check the commit, platform and time on the [CI self-check][delivery-ci]. Expand [Compare with archive][delivery-origin]. A missing summary leaves the CI verdict open. The aggregate supplies neither individual observations nor approval.

Choose **Open self-check example**. This is an [archived macOS run][archive] of AEL checking itself at `cedf818`. Read [**Project cases verified**][labels] first, then **Task**. This task selects nine cases to ask which checks block delivery when evidence is missing. You can follow one through to a [model test](self.md#critical).

| What you see | What it answers |
| --- | --- |
| 129 / 129 | How many cases declared in this specification received all required support? |
| 9 / 9 | Which cases in the task author's selection received support? |
| 29 [Declared limits][risks] | What else did the authors explicitly leave open? |

The project already includes those nine cases. Adding the two fractions would count them twice. Another tempting answer is `129 / 158`. A limit could say “other platforms have yet to be tried.” Nobody has decided how many platforms to add or which configurations to use. A limit and a case with a defined acceptance condition have different units.

```mermaid
flowchart TD
  accTitle: Nine task cases are part of the 129 project cases. There are 29 separate limits.
  A["One archived run"] --> B["Project 129 / 129"]
  B --> C["Task subset 9 / 9"]
  A --> D["29 separate limits"]
```

## Trace a sentence to a record {#drill}

Choose **Needs attention**. Expand a requirement marked **Not covered**. Read the limitation and decide whether it matters today. A platform limit changes the decision if a customer asked for another architecture. The request is the place to check whether the selection is complete.

Expand a case with a result. Under **Check and records**, find the verifier name and why that check was chosen. Use **Inspect in matrix** to follow the same data to the claim, obligation and check. For a passing check ask, “If the error really happened, which assertion would fail?”

Back in the report, open **Basis and limits**. The page lists 261 records current at evaluation and 174 distinct artifact references. To count executions, consult the [archived receipt summary][archive]. Of 261 observations, 174 correspond to distinct executions. The remaining 87 share existing executions. Keep both references when one test supports two requirements and count that execution once.

## Why a different page gives a different number {#which-run}

Open the [matrix][matrixlive] in another tab. Look for **Declared plan** or **Imported snapshot**. The first can list obligations with no observations at all. The second displays a saved result. Viewing a report cannot establish that the files you just edited match its source.

You may also see 112 scopes in an [earlier self-check experiment][older]. Its 80 claims and the 97 in the report above belong to different inventories. Both versions can reach full coverage of their own declarations. Before drawing a trend, compare the entries added, removed and rewritten.

## Find the local run {#local}

Optional exercise in a practice checkout with a managed run. Start `ael serve` in a second terminal. The [default view][delivery-start] opens delivery for workspaces with obligations or a local report. Architecture-only workspaces open the map.

Collect into [managed directories][delivery-location] under `.cache/assurance/<name>` or its `evidence` child. **Since the previous delivery** compares two completed collections. Pages uses the fixed `cedf818` baseline.

Edit a source file and click **Refresh results**. A [checkout mismatch][delivery-local] leaves the old verdict historical. CLI replay still needs to check the toolchain. The order lab stores runs outside its checkout. Once you finish it, use **Open evidence diff** to load [`$lab/forecast.json`](revision.md#stale) and [`$lab/recorded.json`](revision.md#repair) manually. Keep `receipts.json` for replay. Clear **Needs attention only** to see successful or reusable checks.

## Leave a reviewable handoff {#save}

Once you have [your own result](evidence.md#artifacts), run `ael serve` in the matching workspace. Go to **Delivery report**, choose **Open report** and select `report.json`. Use **Add task details** to record the original request, the change and the related requirements. Ask a colleague to compare your selection with the request, especially the requirements left out.

**Save summary** gives you text for a meeting. **Save task and report** lets you reopen both together. Save before refreshing and review paths and task details before sharing. To check the current code, keep the original run directory and follow the [replay procedure](revision.md#stale).

**Exercise.** Can we say the release was approved based on this self-check? No. The example has no release signatures. Give “all declared cases have support” and “who approved delivery” separate lines in your review.

---

**Version notes** · Based on [AEL aeaf71f][baseline]. The self-check example uses [a separate run at `cedf818`][archive]. Recheck these passages after an upgrade. Delivery updates use `60a0895`.

[ui/scripts/site/zh.md:9][reader] · [ui/scripts/site/delivery.md:5][selection] · [ui/scripts/site/delivery/README.md:3][archive] · [ui/scripts/site/zh.md:50][buttons] · [ui/scripts/site/zh.md:77][older]

{{#include ../../SOURCES.md:links}}
