# Sources · 资料索引

The implementation baseline is [ZhangHanDong/ael at 3def830][baseline].
Every row marked **Verified** points to a passage checked at that revision.
That label applies to the cited passage only. Archived runs have their own
source revisions and environments. They do not certify this checkout.

本表的 **Verified** 表示已核对所引版本的原文。归档实验保留自己的版本和运行环境。
[采购练习][kit]和交互算例是本书新写的教学材料，随本书交付。
操作建议与读者练习不代表项目的强制政策。

| Key | What to check | Pinned source | Status |
| --- | --- | --- | --- |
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
| fork | This fork and the delivery examples | [README.md:25–27][fork] | Verified |
| goal | Repository intent and deterministic checks | [README.md:67–77][goal] | Verified |
| install | Building the UI and installing skills | [README.md:93–110][install] | Verified |
| skills | Four workflows and project copies | [README.md:126–134][skills] | Verified |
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
| reader | Reading a task and saving a report | [ui/scripts/site/zh.md:7–15][reader] | Verified |
| buttons | Inspecting the matrix | [ui/scripts/site/zh.md:48–55][buttons] | Verified |
| older | Distinguishing archived experiments | [ui/scripts/site/zh.md:75–89][older] | Verified |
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
[exit-log]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/crates/ael-cli/src/evidence/adapter.rs#L412-L421
[no-plan]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/crates/ael-model/tests/assurance.rs#L358-L393
[run-files]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/crates/ael-cli/src/evidence/history.rs#L84-L96
[wasm-test]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/src/ael/wasm.test.ts#L78-L107
[wasm-run]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/scripts/assurance/compiler.mjs#L4-L10
[count-gaps]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/crates/ael-model/src/assurance/evaluate.rs#L263-L276
[run-origin]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/crates/ael-cli/src/evidence/incremental.rs#L30-L36
[protocol]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/.ael/assurance/protocol.k#L18-L41
[labels]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/src/delivery/Delivery.tsx#L73-L115
[risks]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/src/delivery/summary.ts#L12-L27
[pending]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/showcase/tokio/overlay.patch#L143-L163
[prefix]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/showcase/tokio/overlay.patch#L168-L184
[challenge]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/showcase/tokio/challenge.mjs#L91-L110
[hundred]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/crates/ael-model/tests/assurance.rs#L312-L331
[reviewbase]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/.github/workflows/ci.yml#L181-L196
[use-report]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/site/delivery.md#L34-L44
[fork]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/README.md#L25-L27
[goal]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/README.md#L67-L77
[install]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/README.md#L93-L110
[skills]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/README.md#L126-L134
[tools]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/mise.toml#L3-L6
[rust]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/rust-toolchain.toml#L1-L4
[facets]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/overview.md#L3-L5
[bindings]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/overview.md#L9-L17
[limits]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/overview.md#L19-L27
[guard]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/overview.md#L29-L33
[layout]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/overview.md#L35-L48
[vet]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/onboarding.md#L21-L31
[risk]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/onboarding.md#L48-L61
[size]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/authoring.md#L12-L25
[shape]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/authoring.md#L46-L58
[component]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/authoring.md#L111-L120
[operation]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/authoring.md#L167-L179
[decision]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/authoring.md#L193-L200
[bind]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/authoring.md#L209-L229
[obligations]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/authoring.md#L244-L255
[status]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/authoring.md#L280-L294
[review]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/workflow.md#L3-L9
[pin]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/workflow.md#L19-L31
[merge]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/workflow.md#L48-L68
[upgrade]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/workflow.md#L68-L78
[inventory]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/assurance.md#L3-L11
[audit]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/assurance.md#L67-L104
[intents]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/assurance.md#L106-L147
[collect]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/assurance.md#L150-L164
[adapters]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/assurance.md#L165-L181
[reuse]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/assurance.md#L183-L200
[auth]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/assurance.md#L202-L210
[approval]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/assurance.md#L230-L242
[signed]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/assurance.md#L243-L259
[matrix]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/handbook/assurance.md#L261-L265
[node-run]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/crates/ael-cli/src/evidence/adapter.rs#L353-L359
[node-test]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/crates/ael-cli/src/evidence/adapter.rs#L439-L459
[logs]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/crates/ael-cli/src/evidence/history.rs#L110-L150
[before]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/skills/ael-code/SKILL.md#L14-L26
[handoff]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/skills/ael-code/SKILL.md#L28-L43
[reader]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/site/zh.md#L7-L15
[buttons]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/site/zh.md#L48-L55
[older]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/site/zh.md#L75-L89
[selection]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/site/delivery.md#L5-L12
[cancel]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/site/delivery.md#L13-L23
[reload]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/site/delivery.md#L24-L32
[archive]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/site/delivery/README.md#L3-L15
[overlay]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/showcase/tokio/README.md#L3-L7
[tokio-plan]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/showcase/tokio/README.md#L22-L37
[bytes]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/showcase/tokio/README.md#L39-L45
[faults]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/showcase/tokio/README.md#L47-L61
[relax-plan]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/showcase/relax/README.md#L5-L21
[rollback]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/showcase/relax/README.md#L23-L36
[edits]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/showcase/relax/README.md#L38-L60
[lab]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/showcase/relax/lab/README.md#L5-L14
[domains]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/showcase/relax/lab/README.md#L16-L35
[compilers]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/showcase/relax/lab/README.md#L37-L56
[dependencies]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/showcase/relax/lab/README.md#L58-L64
[lab-run]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/showcase/relax/lab/README.md#L66-L85
[observer]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/ui/scripts/showcase/relax/lab/checks/domain.rs#L103-L150
[pipeline]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/.ael/engine/engine.k#L134-L147
[invariant]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/.ael/assurance/protocol.k#L5-L12
[admission]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/.ael/assurance/protocol.k#L50-L69
[self]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/scripts/assurance/README.md#L1-L9
[delivery]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/scripts/assurance/README.md#L11-L24
[checklist]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/scripts/assurance/README.md#L28-L39
[control]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/scripts/assurance/README.md#L41-L52
[receipts]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/scripts/assurance/README.md#L54-L71
[roles]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/scripts/assurance/README.md#L73-L85
[upstream]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/scripts/upstream/README.md#L5-L23
[trial]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/scripts/upstream/README.md#L29-L42
[ci]: https://github.com/ZhangHanDong/ael/blob/3def830f3295a8b105d12d995abcb0b0a13d11af/.github/workflows/ci.yml#L197-L223
[baseline]: https://github.com/ZhangHanDong/ael/tree/3def830f3295a8b105d12d995abcb0b0a13d11af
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
