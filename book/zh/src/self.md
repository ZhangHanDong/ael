# AEL 如何验证自己

> **定位** 从一项关键验收规则追进 AEL 自己的实现。读过[选择与执行](evidence.md#audit)后，可以用本章复查一个验证器是否值得信任。以下命令回到 AEL 分支根目录执行。

## 用 AEL 找到 AEL 的检查路径 {#pipeline}

```sh
ael map
ael inspect flow.check_pipeline
ael inspect invariant.scoped_evidence_gate
```

第一份详细输出给出四个逻辑阶段。用它定位问题比从命令行入口逐行跟踪更快。例如，引用的组件明明存在，为什么查不到一个测试符号？前半段负责规范对象，后半段还要在实际仓库中找到证据。

```mermaid
flowchart TD
  accTitle: 加载工作区、核对关系图、索引源码，最后执行结构检查。
  A["ael_kcl · 加载工作区"] --> B["ael_model · 核对关系图"]
  B --> C["ael_ast · 索引源代码"]
  C --> D["ael_engine · 执行检查"]
```

这张图是规范给出的逻辑顺序。实际执行会先处理保护条件，也可以使用缓存或并发读取源码。这里得到的是结构检查结果。要判断行为证据是否足够，沿第二个 ID 看验收规则。

同一次验收，下面三层[各有分工][protocol]。沿着一条旧观察往下走，就能找到它在哪一步失去效力。

1. CLI 的 `collect_and_replay_evidence` 负责按计划执行、保存日志与收据，在回放时核对材料。这里能发现一份日志与摘要不符。
2. 引擎的 `assess_workspace` 先检查仓库，再用工作区和执行输入确定修订标识。这里能发现当前函数体已经变化。
3. 模型的 `assess_claims` 根据主张、义务、范围、验证器和方法匹配观察，保留反证，再判断哪些范围满足条件。这里能解释为什么别处的成功填不上本项缺口。

再看[交付报告里的共享记录](workbench.md#drill)。同一轮多个检查共用一次执行叫 `shared`，新一轮采集沿用旧收据叫 `reused`。两种情况都要保留执行来源，才能算清楚这次究竟新跑了什么。

## 100 次成功，能抵消一次遗漏吗 {#critical}

`invariant.scoped_evidence_gate` 要求只有匹配且仍适用的观察才能支持声明。打开它的 `admission` 义务，找到 `critical_and_full_coverage` 范围。这里要求两项不同的检查。找到 `a_single_critical_gap_blocks_delivery_despite_many_supported_cases`，猜猜它会怎样准备输入。

[实际测试][hundred]生成 100 个普通范围，给每个范围填入支持记录，再留出一个缺少支持的关键范围。它同时断言四件事。

| 检查的字段 | 预期 |
| --- | ---: |
| `scopes` | 101 |
| `supported_scopes` | 100 |
| `critical_gaps` | 1 |
| `passed` | `false` |

假如维护者把逻辑改成「通过率超过 95% 就放行」，前三项仍能成立，最后一项会失败。再看[同一义务][admission]里的 [`a_missing_plan_is_counted_separately_and_safety_always_blocks`][no-plan]。没有计划的安全不变量不会进入范围分母，但会单独贡献一个关键缺口，照样阻止交付。

## 谁来检查测试选得对不对 {#inventory}

回到仓库，先运行 `ael check --strict`。如果检出的是本书用来对照源码的合并提交 `aeaf71f`，会看到[验证器文件已变化](overview.md#sync)。请先查看差异。下列命令要在结构检查通过的版本上运行。它们做静态比较，不会运行计划中的测试。

```sh
ael assurance audit --plan scripts/assurance/plan.json \
  --expect scripts/assurance/expectations.json --require-complete
ael assurance intent --plan scripts/assurance/plan.json \
  --intents scripts/assurance/intents.json --require-complete
```

第一份清单保留了 14 个重点选择，其中三项在关键义务以外。在[自检示例][archive]中，登记表覆盖 21 项主张下的 32 项关键义务，关联 66 项检查。本书原始基线关联了 60 项检查。两份清单有交集，各自防范的问题不同。

留意审计中 `operation.ael_wasm::compile_bundle` 的 `RepeatedSelection` 提示，JSON 里写作 `repeated_selection`。[Node 调用 Vitest][wasm-run] 执行的同一项[浏览器版 WASI 编译器测试][wasm-test]既检查包能否解析，也检查尚无证据的状态。读到这条提示，应该核对两处断言能否分别失败。清单还为另一份双场景样例指定了不同的测试。

[对照脚本][control]会在副本中改写禁止结果、替换测试名、分批移除关联，要求被改动的条目逐项出现诊断。它考的是登记表能否发现遗漏。若要检验实现出错时测试能否察觉，需要像 [Tokio 的四种故障](tokio.md#controls)那样挑战断言本身。

截至 `60a0895`，已有六个新增场景覆盖[四项不变量][delivery-bounds]。以 HTTP 隔离为例，测试既要在不同工作区之间核对结果，还要逐条确认本地控制路由没有在 HTTP 暴露。算上[交付与差异检查][delivery-claims]，计划共 144 个场景，仍有 25 条已知限制。登记数要和实际运行结果分开读。

## 两个程序算出了同一份结果 {#replay}

在已审阅且备齐工具的仓库运行 [`mise run assurance`][self]，会真正执行项目代码，留下可回放目录。CI 还用候选程序和另一份固定的参考程序回放同一次采集，逐字节比较未签名的结果。它能暴露两个版本的分歧，也可能漏掉双方共同继承的错误。

**练习**。这时能用参考程序替发布负责人签字吗？[正式批准][roles]仍需要独立控制的材料、角色和签名。下一章把这些条件放回[团队的合并流程](adoption.md#merge)。

---

**版本演化** · 本节依据 [AEL aeaf71f][baseline]。升级时请核对下列出处。交付增补依据 `60a0895`。

[.ael/engine/engine.k:134][pipeline] · [.ael/assurance/protocol.k:5][invariant] · [.ael/assurance/protocol.k:50][admission] · [crates/ael-model/tests/assurance.rs:312][hundred] · [scripts/assurance/README.md:28][checklist] · [scripts/assurance/README.md:41][control] · [.github/workflows/ci.yml:197][ci]

{{#include ../../SOURCES.md:links}}
