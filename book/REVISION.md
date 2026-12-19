# First edition review · 初版复核

[中文目录](zh/src/SUMMARY.md) · [English contents](en/src/SUMMARY.md) · [Sources](SOURCES.md)

本版核对的 AEL 实现是 [`3def830`](https://github.com/ZhangHanDong/ael/tree/3def830f3295a8b105d12d995abcb0b0a13d11af)。
采购练习随书新增。案例中的 Tokio、Relax 和 AEL 自检数字取自各自的归档运行。
编写本书时重跑了采购练习，核对了归档记录，没有重新采集整套 Tokio 或 Relax 证据。
本书的审读记录与正式发布签名分开保存。

The book describes the implementation at `3def830`. The lab files are new teaching
material. The Tokio, Relax and AEL examples keep their own source revisions. The book
checks read those archives and execute the order lab. They do not rerun the entire
Tokio or Relax experiment or grant release approval.

## Decision record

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

## Repeat the checks

Use the [build instructions](README.md#build-and-verify) from a checkout that contains
the cited commit. The source checker tests invalid references and headings in memory.
The order lab reads the same shell steps displayed in both editions. Its expected
failures include the short plan, stale replay, broken implementation and changed intent.
The browser suite visits both tables of contents and every chapter at 360 pixels.

For an offline check, extract the ZIP, disconnect the browser and open `index.html`.
Search for `OLDNEW`, switch languages at the pending-write section and try the slider
in the first chapter. The landing page, search, figures and controls are local.
External sources and the hosted Workbench require a connection.
