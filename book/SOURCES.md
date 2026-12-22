# Sources · 资料索引

The implementation baseline is [ZhangHanDong/ael at aeaf71f][baseline].
The `up-` rows cite [0xff-ai/ael at ef0849c][original], the upstream parent of that merge.
The `pack-` rows cite the language-pack revision 4601933 used by the current lab.
The reading guide, archive and checklist (`reader`, `buttons`, `older`, `selection`, `archive` and `checklist`) cite the report update at `64cec35`. The self-check ran on `cedf818`.
The `delivery-` rows cite the managed-run and comparison implementation at `60a0895`. The revised exercise ships with this edition.
Each **Verified** row has been checked at the indicated revision.
That label applies to the cited passage only. Archived runs have their own
source revisions and environments. They do not certify this checkout.

键名以 `up-` 开头的引用指向历史上游版本，`pack-` 指向实验采用的上游版本 4601933，读者导览、归档和清单的六段引用取自 `64cec35`，对应的自检运行基于 `cedf818`。`delivery-` 行引用 `60a0895` 的交付和差异实现。其余源码行指向本书的 fork 基线。
本表的 **Verified** 表示已核对所引版本的原文。归档实验保留自己的版本和运行环境。
[采购练习][kit]和交互算例是本书新写的教学材料，随本书交付。
操作建议与读者练习不代表项目的强制政策。

| Key | What to check | Pinned source | Status |
| --- | --- | --- | --- |
| delivery-start | Default map or delivery view | [ui/src/app/startView.ts:4–26][delivery-start] | Verified |
| delivery-location | Managed run directories | [crates/ael-cli/src/evidence/delivery/store.rs:117–137][delivery-location] | Verified |
| delivery-local | Comparing a past capture with the live checkout | [crates/ael-cli/src/evidence/delivery.rs:173–208][delivery-local] | Verified |
| delivery-origin | Same-attempt publication and pinned historical baseline | [ui/scripts/site/delivery/published.mjs:31–91][delivery-origin] | Verified |
| delivery-ci | Published metrics and independent approval | [ui/src/delivery/CiResults.tsx:7–78][delivery-ci] | Verified |
| delivery-plan | Exact check identity and recorded versus projected executions | [crates/ael-model/src/assurance/diff.rs:80–147][delivery-plan] | Verified |
| delivery-states | Current support, policy changes and scoped invalidation | [crates/ael-model/src/assurance/diff.rs:386–421][delivery-states] | Verified |
| delivery-diff | Historical comparison and worktree forecast | [crates/ael-cli/src/evidence/diff.rs:134–200][delivery-diff] | Verified |
| delivery-bounds | Four invariant boundaries, six scenarios | [.ael/assurance/boundaries.k:6–96][delivery-bounds] | Verified |
| delivery-claims | Evidence comparison and local and public readers | [.ael/assurance/comparison.k:6–183][delivery-claims] | Verified |
| up-core | The four facets, static scope and verification limits | [handbook/overview.md:3–23][up-core] | Verified |
| up-ui | Native Workbench, review, setup and file contracts | [README.md:63–68][up-ui] | Verified |
| up-skills | Agent workflows shipped upstream | [README.md:108–114][up-skills] | Verified |
| up-bind | Original binding fields and typed gaps | [schema/ael/impl/bind.k:111–122][up-bind] | Verified |
| pack-bind | Unified implementation references, verifiers and limits | [schema/ael/impl/bind.k:117–135][pack-bind] | Verified |
| pack-reasoning | Decision targets | [schema/ael/reasoning.k:13–24][pack-reasoning] | Verified |
| up-pipeline | KCL, graph, source index and native engine | [.ael/engine/engine.k:134–147][up-pipeline] | Verified |
| up-owner | Nested components and forbidden dependencies | [crates/ael-engine/tests/it/external_forbids.rs:1039–1086][up-owner] | Verified |
| up-http | CLI tests now import shared HTTP helpers | [crates/ael-cli/tests/cli_e2e.rs:1–15][up-http] | Verified |
| up-embedded | The embedded Workbench test in its own target | [crates/ael-cli/tests/embedded_ui.rs:1–27][up-embedded] | Verified |
| setup-file | Setup also binds the entire CLI test file | [.ael/assurance/continuity.k:122–126][setup-file] | Verified |
| setup-checks | The two named checks on the setup obligation | [.ael/assurance/behavior.k:190–209][setup-checks] | Verified |
| setup-pin | File fingerprint at the time of the merge | [.ael/ael.pins:1401–1416][setup-pin] | Verified |
| setup-gate | A blocked structural check stops the inventory | [crates/ael-engine/src/session/mod.rs:270–308][setup-gate] | Verified |
| setup-pages | Request the inventory when exporting the Workbench | [ui/scripts/export-static-demo.mjs:140–142][setup-pages] | Verified |
| fork-check | Checks, review requirements, mutations and scopes | [schema/ael/impl/bind.k:90–116][fork-check] | Verified |
| fork-bind | Obligations extend the original Bind fields | [schema/ael/impl/bind.k:140–146][fork-bind] | Verified |
| fork-key | Five fields identify a matching check | [crates/ael-model/src/assurance/evaluate.rs:11–23][fork-key] | Verified |
| fork-stale | Old observations do not count as current support | [crates/ael-model/src/assurance/evaluate.rs:105–110][fork-stale] | Verified |
| fork-web | Spec-only projection in the browser | [crates/ael-wasm/src/snapshot.rs:353–364][fork-web] | Verified |
| order-declaration | The requirement, owner, operation and decision | [scripts/book/orders/order.k:5–32][order-declaration] | Verified |
| order-scope | Pilot scope and method in the example | [scripts/book/orders/order.k:34–45][order-scope] | Verified |
| order-register | Approved figures and the fixed-total assumption | [scripts/book/orders/intents.json:6–14][order-register] | Verified |
| order-assert | Both the second batch and total are checked | [scripts/book/orders/pilot.mjs:5–9][order-assert] | Verified |
| order-plan | The two checks use different claims, scopes and files | [scripts/book/orders/plan.json:4–25][order-plan] | Verified |
| order-fault | A body edit that leaves the full-order case green | [book/steps/change.sh:1–13][order-fault] | Verified |
| order-outcomes | Lab assertions for partial, stale and faulty results | [ui/scripts/book/lab.mjs:113–130][order-outcomes] | Verified |
| order-failure | The pilot assertion checks 64 against 60 | [ui/scripts/book/lab.mjs:145–150][order-failure] | Verified |
| exit-log | Classify nonzero exits as inconclusive | [crates/ael-cli/src/evidence/adapter.rs:412–421][exit-log] | Verified |
| no-plan | Critical claims with no obligations | [crates/ael-model/tests/assurance.rs:358–393][no-plan] | Verified |
| run-files | Load saved run inputs | [crates/ael-cli/src/evidence/history.rs:84–96][run-files] | Verified |
| wasm-test | Browser WASI compiler assertions | [ui/src/ael/wasm.test.ts:78–107][wasm-test] | Verified |
| wasm-run | Invoke the selected Vitest case | [scripts/assurance/compiler.mjs:4–10][wasm-run] | Verified |
| count-gaps | Count critical claims with no plan | [crates/ael-model/src/assurance/evaluate.rs:263–276][count-gaps] | Verified |
| run-origin | Fields of an execution receipt | [crates/ael-cli/src/evidence/incremental.rs:30–36][run-origin] | Verified |
| protocol | CLI, engine and model roles | [.ael/assurance/protocol.k:18–41][protocol] | Verified |
| labels | Project results, approval and artifact references | [ui/src/delivery/Delivery.tsx:73–115][labels] | Verified |
| risks | Names of remaining risks | [ui/src/delivery/summary.ts:12–27][risks] | Verified |
| pending | Poll, drop, flush and retry | [ui/scripts/showcase/tokio/overlay.patch:143–163][pending] | Verified |
| prefix | Verify the accepted prefix | [ui/scripts/showcase/tokio/overlay.patch:168–184][prefix] | Verified |
| challenge | Require the intended assertion | [ui/scripts/showcase/tokio/challenge.mjs:91–110][challenge] | Verified |
| hundred | One missing critical case out of 101 | [crates/ael-model/tests/assurance.rs:312–331][hundred] | Verified |
| reviewbase | Source register comparison | [.github/workflows/ci.yml:181–196][reviewbase] | Verified |
| use-report | Saving a task and a local report | [ui/scripts/site/delivery.md:34–44][use-report] | Verified |
| fork | This fork and the delivery examples | [README.md:26–28][fork] | Verified |
| goal | Repository intent and deterministic checks | [README.md:70–80][goal] | Verified |
| install | Building the UI and installing skills | [README.md:96–113][install] | Verified |
| skills | Four workflows and project copies | [README.md:129–137][skills] | Verified |
| tools | Node and Bun | [mise.toml:3–6][tools] | Verified |
| rust | Rust channel | [rust-toolchain.toml:1–4][rust] | Verified |
| facets | Four facets and the scope of check | [handbook/overview.md:3–5][facets] | Verified |
| bindings | Owners, symbols, tests and contracts | [handbook/overview.md:9–17][bindings] | Verified |
| limits | Obligations, gaps and the reach of pins | [handbook/overview.md:19–27][limits] | Verified |
| guard | Default base and protected edits | [handbook/overview.md:29–33][guard] | Verified |
| layout | KCL package layout | [handbook/overview.md:35–48][layout] | Verified |
| vet | Ownership and import hints | [handbook/onboarding.md:21–31][vet] | Verified |
| risk | Start from costly changes | [handbook/onboarding.md:48–61][risk] | Verified |
| size | Sizing an initial spec | [handbook/authoring.md:12–25][size] | Verified |
| shape | Checking, pinning and review | [handbook/authoring.md:46–58][shape] | Verified |
| component | Components and dependencies | [handbook/authoring.md:111–120][component] | Verified |
| operation | Operation fields | [handbook/authoring.md:167–179][operation] | Verified |
| decision | Decision and rationale | [handbook/authoring.md:193–200][decision] | Verified |
| bind | Anchoring code and tests | [handbook/authoring.md:209–229][bind] | Verified |
| obligations | Properties and required checks | [handbook/authoring.md:244–255][obligations] | Verified |
| status | Status and coverage | [handbook/authoring.md:280–294][status] | Verified |
| review | Keep routine edits separate from acceptance | [handbook/workflow.md:3–9][review] | Verified |
| pin | Inspect pin badges and review deltas | [handbook/workflow.md:19–31][pin] | Verified |
| merge | Compare a merge candidate with the target tip | [handbook/workflow.md:48–68][merge] | Verified |
| upgrade | CLI upgrades and gradual migration | [handbook/workflow.md:68–78][upgrade] | Verified |
| inventory | Denominator, gate and empty inventory | [handbook/assurance.md:3–11][inventory] | Verified |
| audit | Review the plan and expected selection | [handbook/assurance.md:67–104][audit] | Verified |
| intents | Sources, assumptions and challenges | [handbook/assurance.md:106–147][intents] | Verified |
| collect | Records and replay | [handbook/assurance.md:150–164][collect] | Verified |
| adapters | Runner-specific requirements | [handbook/assurance.md:165–181][adapters] | Verified |
| reuse | Shared execution and reuse boundaries | [handbook/assurance.md:183–200][reuse] | Verified |
| auth | Claims by producers | [handbook/assurance.md:202–210][auth] | Verified |
| approval | Independent approval | [handbook/assurance.md:230–242][approval] | Verified |
| signed | Approved intent register | [handbook/assurance.md:243–259][signed] | Verified |
| matrix | Matrix, intent coverage and approval | [handbook/assurance.md:261–265][matrix] | Verified |
| node-run | Node runs a file | [crates/ael-cli/src/evidence/adapter.rs:353–359][node-run] | Verified |
| node-test | Match a top-level TAP success | [crates/ael-cli/src/evidence/adapter.rs:439–459][node-test] | Verified |
| logs | Replay and log integrity | [crates/ael-cli/src/evidence/history.rs:110–150][logs] | Verified |
| before | Find the forbidden outcome | [skills/ael-code/SKILL.md:14–26][before] | Verified |
| handoff | Protect commitments and report results | [skills/ael-code/SKILL.md:28–43][handoff] | Verified |
| reader | Reading a task and saving a report | [ui/scripts/site/zh.md:9–17][reader] | Verified |
| buttons | Inspecting the matrix | [ui/scripts/site/zh.md:50–57][buttons] | Verified |
| older | Distinguishing archived experiments | [ui/scripts/site/zh.md:77–91][older] | Verified |
| selection | Cases, limits and shared executions | [ui/scripts/site/delivery.md:5–12][selection] | Verified |
| cancel | Tokio local and global verdicts | [ui/scripts/site/delivery.md:13–23][cancel] | Verified |
| reload | Compare two selections on Relax | [ui/scripts/site/delivery.md:24–32][reload] | Verified |
| archive | Origin of each archived report | [ui/scripts/site/delivery/README.md:3–15][archive] | Verified |
| overlay | What the local patch changes | [ui/scripts/showcase/tokio/README.md:3–7][overlay] | Verified |
| tokio-plan | Audit and replay of four cases | [ui/scripts/showcase/tokio/README.md:22–37][tokio-plan] | Verified |
| bytes | Two different cancellation points | [ui/scripts/showcase/tokio/README.md:39–45][bytes] | Verified |
| faults | Four distinct file-content controls | [ui/scripts/showcase/tokio/README.md:47–61][faults] | Verified |
| relax-plan | The eight-case task | [ui/scripts/showcase/relax/README.md:5–21][relax-plan] | Verified |
| rollback | Two values across rollback | [ui/scripts/showcase/relax/README.md:23–36][rollback] | Verified |
| edits | Reused results and edit identity | [ui/scripts/showcase/relax/README.md:38–60][edits] | Verified |
| lab | A separate four-case plan | [ui/scripts/showcase/relax/lab/README.md:5–14][lab] | Verified |
| domains | Sampled values and a transient control | [ui/scripts/showcase/relax/lab/README.md:16–35][domains] | Verified |
| compilers | Twenty programs and 263 output rows | [ui/scripts/showcase/relax/lab/README.md:37–56][compilers] | Verified |
| dependencies | Cargo members and dependency boundaries | [ui/scripts/showcase/relax/lab/README.md:58–64][dependencies] | Verified |
| lab-run | Reproduction in a disposable copy | [ui/scripts/showcase/relax/lab/README.md:66–85][lab-run] | Verified |
| observer | Host operations and observations | [ui/scripts/showcase/relax/lab/checks/domain.rs:103–150][observer] | Verified |
| pipeline | Logical stages of the check flow | [.ael/engine/engine.k:134–147][pipeline] | Verified |
| invariant | Safety invariant for current evidence | [.ael/assurance/protocol.k:5–12][invariant] | Verified |
| admission | Two tests on one admission scope | [.ael/assurance/protocol.k:50–69][admission] | Verified |
| self | Build and self-verify | [scripts/assurance/README.md:1–9][self] | Verified |
| delivery | Carry task context outside a saved run | [scripts/assurance/README.md:11–24][delivery] | Verified |
| checklist | Selection checklist and intent register | [scripts/assurance/README.md:28–39][checklist] | Verified |
| control | Challenge omitted and changed rows | [scripts/assurance/README.md:41–52][control] | Verified |
| receipts | Run directory and invalidation | [scripts/assurance/README.md:54–71][receipts] | Verified |
| roles | Two operators and a separate verifier | [scripts/assurance/README.md:73–85][roles] | Verified |
| upstream | Preview an update | [scripts/upstream/README.md:5–23][upstream] | Verified |
| trial | Try a merge in isolation | [scripts/upstream/README.md:29–42][trial] | Verified |
| ci | Collect once and compare two unsigned replays byte for byte | [.github/workflows/ci.yml:197–223][ci] | Verified |

## Reading links · 阅读入口

The source check confirms that these URLs are registered. Browser checks cover the
page routes separately. Published examples can change as the site changes.

- [baseline][baseline]
- [original][original]
- [kit][kit]
- [manual][manual]
- [guide][guide]
- [matrixlive][matrixlive]
- [clone][clone]
- [register][register]
- [tokiorecipe][tokiorecipe]
- [relaxrecipe][relaxrecipe]
- [labrecipe][labrecipe]
- [mdb][mdb]
- [mdconfig][mdconfig]
- [tokio-zh][tokio-zh]
- [tokio-en][tokio-en]
- [self-zh][self-zh]
- [self-en][self-en]
- [relax-zh][relax-zh]
- [relax-en][relax-en]
- [relax-lab-zh][relax-lab-zh]
- [relax-lab-en][relax-lab-en]

<!-- ANCHOR: links -->
[up-core]: https://github.com/0xff-ai/ael/blob/ef0849c288663d8b48f5d5e0448cccb51a74fe92/handbook/overview.md#L3-L23
[up-ui]: https://github.com/0xff-ai/ael/blob/ef0849c288663d8b48f5d5e0448cccb51a74fe92/README.md#L63-L68
[up-skills]: https://github.com/0xff-ai/ael/blob/ef0849c288663d8b48f5d5e0448cccb51a74fe92/README.md#L108-L114
[up-bind]: https://github.com/0xff-ai/ael/blob/ef0849c288663d8b48f5d5e0448cccb51a74fe92/schema/ael/impl/bind.k#L111-L122
[pack-bind]: https://github.com/0xff-ai/ael/blob/4601933ebd962638d8a6786d136166516876c675/schema/ael/impl/bind.k#L117-L135
[pack-reasoning]: https://github.com/0xff-ai/ael/blob/4601933ebd962638d8a6786d136166516876c675/schema/ael/reasoning.k#L13-L24
[up-pipeline]: https://github.com/0xff-ai/ael/blob/ef0849c288663d8b48f5d5e0448cccb51a74fe92/.ael/engine/engine.k#L134-L147
[up-owner]: https://github.com/0xff-ai/ael/blob/ef0849c288663d8b48f5d5e0448cccb51a74fe92/crates/ael-engine/tests/it/external_forbids.rs#L1039-L1086
[up-http]: https://github.com/0xff-ai/ael/blob/ef0849c288663d8b48f5d5e0448cccb51a74fe92/crates/ael-cli/tests/cli_e2e.rs#L1-L15
[up-embedded]: https://github.com/0xff-ai/ael/blob/ef0849c288663d8b48f5d5e0448cccb51a74fe92/crates/ael-cli/tests/embedded_ui.rs#L1-L27
[setup-file]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/.ael/assurance/continuity.k#L122-L126
[setup-checks]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/.ael/assurance/behavior.k#L190-L209
[setup-pin]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/.ael/ael.pins#L1401-L1416
[setup-gate]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/crates/ael-engine/src/session/mod.rs#L270-L308
[setup-pages]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/scripts/export-static-demo.mjs#L140-L142
[fork-check]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/schema/ael/impl/bind.k#L90-L116
[fork-bind]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/schema/ael/impl/bind.k#L140-L146
[fork-key]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/crates/ael-model/src/assurance/evaluate.rs#L11-L23
[fork-stale]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/crates/ael-model/src/assurance/evaluate.rs#L105-L110
[fork-web]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/crates/ael-wasm/src/snapshot.rs#L353-L364
[order-declaration]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/scripts/book/orders/order.k#L5-L32
[order-scope]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/scripts/book/orders/order.k#L34-L45
[order-register]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/scripts/book/orders/intents.json#L6-L14
[order-assert]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/scripts/book/orders/pilot.mjs#L5-L9
[order-plan]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/scripts/book/orders/plan.json#L4-L25
[order-fault]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/book/steps/change.sh#L1-L13
[order-outcomes]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/scripts/book/lab.mjs#L113-L130
[order-failure]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/scripts/book/lab.mjs#L145-L150
[exit-log]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/crates/ael-cli/src/evidence/adapter.rs#L412-L421
[no-plan]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/crates/ael-model/tests/assurance.rs#L358-L393
[run-files]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/crates/ael-cli/src/evidence/history.rs#L84-L96
[wasm-test]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/src/ael/wasm.test.ts#L78-L107
[wasm-run]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/scripts/assurance/compiler.mjs#L4-L10
[count-gaps]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/crates/ael-model/src/assurance/evaluate.rs#L263-L276
[run-origin]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/crates/ael-cli/src/evidence/incremental.rs#L30-L36
[protocol]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/.ael/assurance/protocol.k#L18-L41
[labels]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/src/delivery/Delivery.tsx#L73-L115
[risks]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/src/delivery/summary.ts#L12-L27
[pending]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/scripts/showcase/tokio/overlay.patch#L143-L163
[prefix]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/scripts/showcase/tokio/overlay.patch#L168-L184
[challenge]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/scripts/showcase/tokio/challenge.mjs#L91-L110
[hundred]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/crates/ael-model/tests/assurance.rs#L312-L331
[reviewbase]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/.github/workflows/ci.yml#L181-L196
[use-report]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/scripts/site/delivery.md#L34-L44
[fork]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/README.md#L26-L28
[goal]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/README.md#L70-L80
[install]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/README.md#L96-L113
[skills]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/README.md#L129-L137
[tools]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/mise.toml#L3-L6
[rust]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/rust-toolchain.toml#L1-L4
[facets]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/overview.md#L3-L5
[bindings]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/overview.md#L9-L17
[limits]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/overview.md#L19-L27
[guard]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/overview.md#L29-L33
[layout]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/overview.md#L35-L48
[vet]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/onboarding.md#L21-L31
[risk]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/onboarding.md#L48-L61
[size]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/authoring.md#L12-L25
[shape]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/authoring.md#L46-L58
[component]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/authoring.md#L111-L120
[operation]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/authoring.md#L167-L179
[decision]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/authoring.md#L193-L200
[bind]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/authoring.md#L209-L229
[obligations]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/authoring.md#L244-L255
[status]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/authoring.md#L280-L294
[review]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/workflow.md#L3-L9
[pin]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/workflow.md#L19-L31
[merge]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/workflow.md#L48-L68
[upgrade]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/workflow.md#L68-L78
[inventory]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/assurance.md#L3-L11
[audit]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/assurance.md#L67-L104
[intents]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/assurance.md#L106-L147
[collect]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/assurance.md#L150-L164
[adapters]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/assurance.md#L165-L181
[reuse]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/assurance.md#L183-L200
[auth]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/assurance.md#L202-L210
[approval]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/assurance.md#L230-L242
[signed]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/assurance.md#L243-L259
[matrix]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/handbook/assurance.md#L261-L265
[node-run]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/crates/ael-cli/src/evidence/adapter.rs#L353-L359
[node-test]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/crates/ael-cli/src/evidence/adapter.rs#L439-L459
[logs]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/crates/ael-cli/src/evidence/history.rs#L110-L150
[before]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/skills/ael-code/SKILL.md#L14-L26
[handoff]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/skills/ael-code/SKILL.md#L28-L43
[reader]: https://github.com/ZhangHanDong/ael/blob/64cec35a1bf48a89de4899681abcbec7a9f609eb/ui/scripts/site/zh.md#L9-L17
[buttons]: https://github.com/ZhangHanDong/ael/blob/64cec35a1bf48a89de4899681abcbec7a9f609eb/ui/scripts/site/zh.md#L50-L57
[older]: https://github.com/ZhangHanDong/ael/blob/64cec35a1bf48a89de4899681abcbec7a9f609eb/ui/scripts/site/zh.md#L77-L91
[selection]: https://github.com/ZhangHanDong/ael/blob/64cec35a1bf48a89de4899681abcbec7a9f609eb/ui/scripts/site/delivery.md#L5-L12
[cancel]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/scripts/site/delivery.md#L13-L23
[reload]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/scripts/site/delivery.md#L24-L32
[archive]: https://github.com/ZhangHanDong/ael/blob/64cec35a1bf48a89de4899681abcbec7a9f609eb/ui/scripts/site/delivery/README.md#L3-L15
[overlay]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/scripts/showcase/tokio/README.md#L3-L7
[tokio-plan]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/scripts/showcase/tokio/README.md#L22-L37
[bytes]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/scripts/showcase/tokio/README.md#L39-L45
[faults]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/scripts/showcase/tokio/README.md#L47-L61
[relax-plan]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/scripts/showcase/relax/README.md#L5-L21
[rollback]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/scripts/showcase/relax/README.md#L23-L36
[edits]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/scripts/showcase/relax/README.md#L38-L60
[lab]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/scripts/showcase/relax/lab/README.md#L5-L14
[domains]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/scripts/showcase/relax/lab/README.md#L16-L35
[compilers]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/scripts/showcase/relax/lab/README.md#L37-L56
[dependencies]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/scripts/showcase/relax/lab/README.md#L58-L64
[lab-run]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/scripts/showcase/relax/lab/README.md#L66-L85
[observer]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/ui/scripts/showcase/relax/lab/checks/domain.rs#L103-L150
[pipeline]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/.ael/engine/engine.k#L134-L147
[invariant]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/.ael/assurance/protocol.k#L5-L12
[admission]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/.ael/assurance/protocol.k#L50-L69
[self]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/scripts/assurance/README.md#L1-L9
[delivery]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/scripts/assurance/README.md#L11-L24
[checklist]: https://github.com/ZhangHanDong/ael/blob/64cec35a1bf48a89de4899681abcbec7a9f609eb/scripts/assurance/README.md#L28-L39
[control]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/scripts/assurance/README.md#L41-L52
[receipts]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/scripts/assurance/README.md#L54-L71
[roles]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/scripts/assurance/README.md#L73-L85
[upstream]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/scripts/upstream/README.md#L5-L23
[trial]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/scripts/upstream/README.md#L29-L42
[ci]: https://github.com/ZhangHanDong/ael/blob/aeaf71fff1173b7cb91d1069d6044428726c9131/.github/workflows/ci.yml#L197-L223
[original]: https://github.com/0xff-ai/ael/tree/ef0849c288663d8b48f5d5e0448cccb51a74fe92
[delivery-start]: https://github.com/ZhangHanDong/ael/blob/60a0895f42f9738e0d9f5ebe47c659adc56c922e/ui/src/app/startView.ts#L4-L26
[delivery-location]: https://github.com/ZhangHanDong/ael/blob/60a0895f42f9738e0d9f5ebe47c659adc56c922e/crates/ael-cli/src/evidence/delivery/store.rs#L117-L137
[delivery-local]: https://github.com/ZhangHanDong/ael/blob/60a0895f42f9738e0d9f5ebe47c659adc56c922e/crates/ael-cli/src/evidence/delivery.rs#L173-L208
[delivery-origin]: https://github.com/ZhangHanDong/ael/blob/60a0895f42f9738e0d9f5ebe47c659adc56c922e/ui/scripts/site/delivery/published.mjs#L31-L91
[delivery-ci]: https://github.com/ZhangHanDong/ael/blob/60a0895f42f9738e0d9f5ebe47c659adc56c922e/ui/src/delivery/CiResults.tsx#L7-L78
[delivery-plan]: https://github.com/ZhangHanDong/ael/blob/60a0895f42f9738e0d9f5ebe47c659adc56c922e/crates/ael-model/src/assurance/diff.rs#L80-L147
[delivery-states]: https://github.com/ZhangHanDong/ael/blob/60a0895f42f9738e0d9f5ebe47c659adc56c922e/crates/ael-model/src/assurance/diff.rs#L386-L421
[delivery-diff]: https://github.com/ZhangHanDong/ael/blob/60a0895f42f9738e0d9f5ebe47c659adc56c922e/crates/ael-cli/src/evidence/diff.rs#L134-L200
[delivery-bounds]: https://github.com/ZhangHanDong/ael/blob/60a0895f42f9738e0d9f5ebe47c659adc56c922e/.ael/assurance/boundaries.k#L6-L96
[delivery-claims]: https://github.com/ZhangHanDong/ael/blob/60a0895f42f9738e0d9f5ebe47c659adc56c922e/.ael/assurance/comparison.k#L6-L183
[baseline]: https://github.com/ZhangHanDong/ael/tree/aeaf71fff1173b7cb91d1069d6044428726c9131
[kit]: https://github.com/ZhangHanDong/ael/tree/main/scripts/book/orders
[manual]: https://zhanghandong.github.io/ael/docs/
[guide]: https://zhanghandong.github.io/ael/docs/zh/
[matrixlive]: https://zhanghandong.github.io/ael/?__ael_route=w/self/assurance
[clone]: https://github.com/ZhangHanDong/ael.git
[register]: https://github.com/ZhangHanDong/ael/blob/main/book/SOURCES.md
[tokiorecipe]: https://zhanghandong.github.io/ael/docs/tokio/
[relaxrecipe]: https://zhanghandong.github.io/ael/docs/relax/
[labrecipe]: https://zhanghandong.github.io/ael/docs/relax-lab/
[mdb]: https://rust-lang.github.io/mdBook/format/summary.html
[mdconfig]: https://rust-lang.github.io/mdBook/format/configuration/general.html
[tokio-zh]: https://zhanghandong.github.io/ael/?__ael_route=w/tokio%3Fview%3Ddelivery%23zh
[tokio-en]: https://zhanghandong.github.io/ael/?__ael_route=w/tokio%3Fview%3Ddelivery
[self-zh]: https://zhanghandong.github.io/ael/?__ael_route=w/self%3Fview%3Ddelivery%23zh
[self-en]: https://zhanghandong.github.io/ael/?__ael_route=w/self%3Fview%3Ddelivery
[relax-zh]: https://zhanghandong.github.io/ael/?__ael_route=w/relax%3Fview%3Ddelivery%23zh
[relax-en]: https://zhanghandong.github.io/ael/?__ael_route=w/relax%3Fview%3Ddelivery
[relax-lab-zh]: https://zhanghandong.github.io/ael/?__ael_route=w/relax-lab%3Fview%3Ddelivery%23zh
[relax-lab-en]: https://zhanghandong.github.io/ael/?__ael_route=w/relax-lab%3Fview%3Ddelivery
<!-- ANCHOR_END: links -->
