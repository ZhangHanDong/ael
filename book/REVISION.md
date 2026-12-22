# Review record · 书稿复核

[中文目录](zh/src/SUMMARY.md) · [English contents](en/src/SUMMARY.md) · [Sources](SOURCES.md)

## Delivery and evidence diff · 交付与证据差异

The source registry pins the new implementation passages to `60a0895`. Both languages run the same procurement commands. The example at `cedf818` stays historical. The editorial review covered both languages, the CLI handbook and the public reading guides.

| Decision | Owning section | How to verify |
| --- | --- | --- |
| D1 · Check the installed command set before the lab. | [Setup](en/src/start.md#build) | Run `ael assurance diff --help` with the executable that will run the lab. |
| D2 · Keep exported files outside tracked and untracked project inputs. | [Local run](zh/src/workbench.md#local) | Compare Git status before and after export. A new untracked file can change the local verdict. |
| D3 · Distinguish imported evidence, automatic local reports and the aggregate for a Pages build. | [Workbench](en/src/workbench.md#local) | Close an import to return to the available source. Clear the attention filter to inspect successful checks. |
| D4 · Compare expected work with recorded receipts. | [Replay](zh/src/revision.md#stale) | Check two missing execution revisions in the forecast and two actual executions in the later run. |
| D5 · Keep the historical case readings distinct from intent links to the current plan. | [Published reader](../ui/scripts/site/zh.md) | Open the archive and compare the run's cases with the separate register. |

## Workbench self-check · 自检示例

本轮同步保留了第二章中的历史对照。第三章改用 [`cedf818` 的自检结果](https://github.com/ZhangHanDong/ael/commit/cedf818e3cd69dcd26fe5e38798d0b168eed792e)，
并单独固定[归档说明](../ui/scripts/site/delivery/README.md)和读者导览的版本。
97 项主张覆盖 129 个声明场景，另有 29 项已知限制。两套验证器重放的报告逐字节一致。
报告未附发布签名。

The walkthrough uses the self-check collected at `cedf818`. Its 261 observations
refer to 174 distinct executions. The remaining 87 observations share an execution.
The implementation chapter retains its historical comparison. Review the [source
registry](SOURCES.md) for each passage's revision.

## Chapter 2 · AEL 与 fork 的分工

新增[中文第 2 章](zh/src/overview.md)与[对应英文版](en/src/overview.md)，比较
[上游 ef0849c](https://github.com/0xff-ai/ael/tree/ef0849c288663d8b48f5d5e0448cccb51a74fe92)
和[合并版本 aeaf71f](https://github.com/ZhangHanDong/ael/tree/aeaf71fff1173b7cb91d1069d6044428726c9131)。
原有 88 段引文在新版本中逐行核对，7 段移到了新的行号。两版实操现在从第 4 章延续到第 9 章。
本章的[合并案例](zh/src/overview.md#sync)记录了这一版的[结构检查](https://github.com/ZhangHanDong/ael/actions/runs/50506245119)
和 [Pages 构建](https://github.com/ZhangHanDong/ael/actions/runs/50506245066)遇到的问题。

Both executables reported `0.3.0`. We built each checkout separately and ran the
ordinary binding experiment with both. Only the fork ran the assurance plan.
The checkout at `aeaf71f` has a separate self-check failure. The upstream split
of `cli_e2e.rs` changed a whole-file verifier covered by the fork's pins.
We reproduced the diagnostic in a clean checkout of that commit. The exported
`check.json` retained the diagnostic and had no `assurance` field. The temporary
order repositories exercise their own specs and their own pins.

The factual, technical and bilingual reviews agreed on the following changes.
All recommendations were accepted after checking the cited sources.

| Decision | Owning section | How to verify |
| --- | --- | --- |
| O1 · Introduce KCL and fork, then show what the two versions share. Move hands-on work to chapters 4–9. | [System](en/src/overview.md#system) | Follow the preface and the transition into [modeling](en/src/model.md#facets). |
| O2 · Distinguish the rule from the purchase figures and fixed-total assumption. | [Order](en/src/overview.md#system) | Read [the declaration](../scripts/book/orders/order.k#L5-L8) against [the register](../scripts/book/orders/intents.json#L6-L14). |
| O3 · Treat a weak initial assertion separately from edits to a pinned file. | [Bindings](en/src/overview.md#core) | Check the [two assertions](../scripts/book/orders/pilot.mjs#L5-L9) and [pinning](en/src/contracts.md#pin). |
| O4 · Identify each case by all five fields. The Node runner checks the selected name after running the file. | [Matching](en/src/overview.md#match) | Compare both [plan entries](../scripts/book/orders/plan.json) and the [adapter](../crates/ael-cli/src/evidence/adapter.rs#L439-L451). |
| O5 · Specify which build and fixture ran, reject a fork binary passed as the upstream comparison, and explain inconclusive exits. | [Experiment](en/src/overview.md#experiment) | Repeat [the control](README.md#build-and-verify) with each CLI and inspect [the failure](en/src/revision.md#failure). |
| O6 · Start the report walkthrough at the example loader. | [Route](en/src/overview.md#route) | Open [the two views](en/src/workbench.md#two-lenses) before following a check. |

## First edition · 初版复核

本版核对的 AEL 实现是 [`3def830`](https://github.com/ZhangHanDong/ael/tree/3def830f3295a8b105d12d995abcb0b0a13d11af)。
采购练习随书新增。案例中的 Tokio、Relax 和 AEL 自检数字取自各自的归档运行。
编写本书时重跑了采购练习，核对了归档记录，没有重新采集整套 Tokio 或 Relax 证据。
本书的审读记录与正式发布签名分开保存。

The book describes the implementation at `3def830`. The lab files are new teaching
material. The Tokio, Relax and AEL examples keep their own source revisions. The book
checks read those archives and execute the order lab. They do not rerun the entire
Tokio or Relax experiment or grant release approval.

### Decision record

Three review passes covered both manuscripts. Each row below consolidates overlapping
findings after checking the implementation, a saved result or the reader's command.
All findings were accepted. No rejected or partial findings remain.

| Review | Major | Recommendations | Applied |
| --- | ---: | ---: | ---: |
| Facts and source attribution | 2 | 5 | 7 |
| Technical behavior and reproducibility | 2 | 4 | 6 |
| Structure and bilingual editing | 2 | 6 | 8 |

| Decision | Evidence and change in both editions |
| --- | --- |
| D1 · Tokio | The full [archive](../ui/scripts/site/delivery/README.md) has four supported obligations. The remaining 20 gaps come from critical invariants without obligations. [Counting rule](../crates/ael-model/src/assurance/evaluate.rs#L263-L276). |
| D2 · Order | [The failing assertion](../scripts/book/orders/pilot.mjs#L5-L9) shows 64 against 60. The [separate call](steps/red.sh) shows 68. [Receipts](../crates/ael-cli/src/evidence/incremental.rs#L30-L36) record execution origins. The walkthrough now requests both runs and checks the target. |
| D3 · Workbench | Use the exact [project and record labels](../ui/src/delivery/Delivery.tsx#L73-L115). The 163 distinct log references and 163 executions are backed by different records. Shared observations are part of the 242. |
| D4 · Sources | The CI citation describes the two replays. The adapter citation covers the nonzero exit path. Point to the Relax readings table and explain when the six Tokio logs become available. |
| D5 · Shell | [Setup](steps/setup.sh) uses a dedicated fail-fast shell with inherited repository settings cleared. [The first commit](steps/start.sh) and [the second](steps/commit.sh) use command-local identity and signing settings. A missing temporary parent stopped the run before it wrote anything in the starting directory. |
| D6 · Self-check | Name the model tests explicitly. The CLI can order them differently from their declaration. Distinguish `RepeatedSelection` from the JSON spelling and identify the [WASI compiler test](../ui/src/ael/wasm.test.ts#L78-L107). |
| D7 · Protocol | Trace a saved observation through the [CLI, engine and model](../.ael/assurance/protocol.k#L18-L41). Connect shared executions to the report and separate them from reuse across runs. |
| D8 · Approval | Identify the revision and run path in the handoff. State what [independent approval](../scripts/assurance/README.md#require-independent-delivery-approval) checks and when to withhold it. |
| D9 · Lab path | Start at tool setup. Keep one shell through chapter 8. Replay at two versions of the same workspace. |
| D10 · Review path | Start the Tokio reading path at the report selection. Link the nine self-check cases to a concrete model test. |
| D11 · Intent | Quote the original [forbidden outcome](../scripts/book/orders/intents.json#L14) before changing it. Ask readers to predict the result with and without a baseline. |
| D12 · Copy | Identify the earlier manual run, separate the open question from the expected result and use consistent language for the two observations. |

### Repeat the checks

Use the [build instructions](README.md#build-and-verify) from a checkout that contains
the cited commit. The source checker tests invalid references and headings in memory.
The order lab reads the same shell steps displayed in both editions. Its expected
failures include the short plan, stale replay, broken implementation and changed intent.
The browser suite visits both tables of contents and every chapter at 360 pixels.

For an offline check, extract the ZIP, disconnect the browser and open `index.html`.
Search for `OLDNEW`, switch languages at the pending-write section and try the slider
in the first chapter. The landing page, search, figures and controls are local.
External sources and the hosted Workbench require a connection.
