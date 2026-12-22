# AEL 如何工作，fork 增加了什么

> **定位** 第一次接触 AEL，可以从这里开始。读完请试着解释，同一份代码为什么能通过结构检查，却过不了交付验收。全章只需浏览器。

接手一个陌生仓库，有人请你把 `remaining` 里的减法删掉。「首批采购已经付过款，再减四条，岂不是扣了两次？」

你需要找到三样东西。谁规定首批占用总额度？哪段代码落实了这个决定？如果真的删掉减法，哪项检查会报警？

## 一笔订单怎样写进仓库 {#system}

**AEL（Agentic Engineering Language）** 用一组互相引用的声明记录软件系统的约定。团队把声明写在仓库的 `.ael/` 目录下，随代码一起提交。声明使用 KCL 这种有类型的配置语言。每个对象都有可以查询的 ID。人、Agent 和持续集成（CI）可以沿着同一组关系找答案。

从[上一章的采购单](intent.md#included)出发，打开[订单规范的前半段][order-declaration]。把它当作四个问题来读。

| 视角 | 订单里的答案 |
| --- | --- |
| 意图 · 要守住什么 | `Requirement` 规定首批计入批准总量。具体数字来自[这笔订单][order-register]，共 64 条，首批 4 条。实验假设总量固定。 |
| 架构 · 谁负责 | `Component` 把计算交给 `orders`。这个组件承担上述需求，管理相应的源文件。 |
| 行为 · 调用会怎样 | `Operation` 写出 `remaining` 的输入限制，以及返回后应满足的 `pilot + result == total`。 |
| 理由 · 为什么这么做 | `Decision` 记录当初为何只保留一个批准总量。为第二批另设总量会引入重复计数的机会。 |

这四个视角可以连起来查。本章先读命令，等[创建临时仓库](start.md#workspace)后再动手。从 `split.mjs` 出发，`ael contract split.mjs` 给出它的归属和约束。沿着 `orders` 的 `satisfies` 引用找到 `requirement.order_total`，再查 `decision.single_total`，就能回答最初的质疑。付款记录说明钱付过了，减法计算的是还缺多少条。

## 上游怎样检查一份约定 {#core}

在历史版本 `ef0849c` 中，[上游 AEL][up-core] 用 `impl.Bind` 将声明连到仓库。`owns` 指定组件管理的文件，`code` 指向实现，`verified_by` 指向验证材料。作者还可以用 `unverified` 明写遗漏。下面是[上游语法][up-bind]可以表达的一段绑定。

```kcl
{{#include ../../anchors.k:1:3}}
```

**运行当前实验时**，请用[统一后的绑定字段][pack-bind]。原先的 `owns` 与 `code` 合并到 `code` 列表，外部依赖用 `impl.package`。`verified_by` 改为 `verifiers`，`unverified` 改为 `gaps`。[设计决策的作用范围][pack-reasoning]由 `affects` 指定。相同的总量要求现在这样写。

```kcl
{{#include ../../anchors-current.k:1:3}}
```

读作「审查总量要求时，请看 `pilot.mjs`」。文件改名后，绑定可能找不到目标。假如测试从一开始就只断言「结果大于零」，60 和 64 都能通过。随书测试有[两条断言][order-assert]，既要下一批等于 60，也要两批之和等于 64。读断言，再试一个它应该拦住的错误，才能知道它有没有用。

看一次本机检查的[逻辑分工][up-pipeline]。图中的两路信息在引擎汇合，实际执行可以利用缓存。

```mermaid
flowchart TD
  accTitle: KCL 编译器读取规范，模型组织关系，源码索引找到实现和测试，引擎结合两侧信息检查约定。
  A[".ael/ 中的声明"] --> B["ael-kcl 读取 KCL"]
  B --> C["ael-model 组织关系"]
  D["仓库中的源码与测试"] --> E["ael-ast 索引符号与导入"]
  C --> F["ael-engine 核对两边"]
  E --> F
  F --> G["命令行和 Workbench 展示结果"]
```

这种检查能发现真实的架构错误。看这次同步进来的[上游回归测试][up-owner]。`modules` 禁止依赖 `vault`，而 `vault` 自己也在 `modules` 目录里。`vault/index.ts` 导入自己的 `config.ts` 是内部调用。旁边归 `modules` 管的 `feed/index.ts` 导入 `vault` 才跨过了这条边界。先认清导入方归谁管，工具才能把问题报在正确的文件上。

`ael check` 按规则做确定性检查，过程无需调用大模型。`ael pin` 可以记录绑定的签名、验证器和标签区段，供以后比较。函数体可以在签名不变时改变，`ael check` 也不会运行绑定的测试。它能找到上述等式，却不会替你证明等式成立。

## 这个 fork 增加了什么 {#fork}

本书把原项目 [0xff-ai/ael ef0849c][original] 称为上游。由它派生、独立维护的 [ZhangHanDong/ael aeaf71f][baseline] 是本书使用的 fork。这个版本已合入上述上游提交。它在原有绑定上增加了 **Evidence × Coverage（证据 × 覆盖范围）**，让团队能事先约定验收条件，事后核对执行记录。

| 使用场景 | 上游已有的能力 | 这个 fork 加入的能力 |
| --- | --- | --- |
| 写规范 | 实体、依赖边界、实现与测试绑定、已知遗漏 | [验证义务和检查方法][fork-check]，包括适用场景、关键性、独立复核和故障检测要求 |
| 改代码 | `map`、`contract`、`inspect`、`history`、`check` 和 `diff` | `ael assurance` 核对意图与计划，采集、回放和评估证据 |
| 看结果 | [Workbench][up-ui] 展示系统地图、规范、边界和诊断 | [证据矩阵][matrixlive]逐项查依据，[交付报告][self-zh]分开呈现本次任务与整个项目 |
| 交给 Agent | [四个技能][up-skills]负责理解、初始化、修订规范和按契约编码 | [补充的工作步骤][before]要求追溯原话、指出禁止结果、核对断言和报告缺口 |

两边都可以照常运行项目测试。扩展的价值在于保留「这个结果为什么能支持这项主张」的对应关系。要确认手里的可执行文件是否带有这套能力，运行 `ael assurance --help`，查找 `collect`、`verify` 和 `diff`。两个版本可以显示相同的版本号。

截至 `60a0895`，fork 已支持[证据差异][delivery-plan]。同一个验证器可能承担多项检查。要逐项对齐，必须同时核对主张、义务、场景、验证器和方法。新增一个场景又移除一个时，总数不变，仍要追查被移除的承诺。

## 一条证据怎样找到自己的主张 {#match}

回到那四条内存。「批准总数包含首批」是我们要验证的**主张**。为它写下一条**义务**，要求批准 64 条、已买 4 条时，下一批恰好是 60 条。打开[扩展后的绑定][order-scope]和[执行计划][order-plan]，可以找到下面五个值。

| 匹配字段 | 这一项的值 |
| --- | --- |
| 主张 `claim` | `requirement.order_total` |
| 义务 `obligation` | `include_pilot` |
| 范围 `scope` | `four_of_64` |
| 验证器 `verifier` | `file:pilot.mjs` |
| 方法 `method` | `node_test` |

这就是[模型匹配观察时用的五个字段][fork-key]。规范还要求解释断言为何能发现错误。执行器[运行整个测试文件][node-run]，再核对输出中[名为 `count the pilot once` 的顶层测试][node-test]是否通过。采集后，模型还会核对记录的修订标识。[过期记录][fork-stale]可以解释昨天的结果，无法支持今天的修订。

再看计划里的另一项检查。它检验 `operation.orders::remaining` 的 `stop_at_zero` 义务，用同一种 `node_test` 方法运行 `full.mjs`。范围 `all_64` 问「已经买满还会不会下单」。哪怕这项跑一万次，也没有一次让函数面对「只买了一部分」。

[覆盖率的分母][inventory]来自声明过的义务及其范围，每个范围要得到所列全部检查的支持。新增一项需求时，先问它有没有进分母。

## 同一行错误，三个不同的读数 {#experiment}

试着预测一下。把 `return total - pilot` [改成][order-fault]「买满就返回零，否则返回总数」，保持函数签名和测试文件不动。哪些检查会变红？

本次对照在独立的临时仓库里运行。上游和 fork 都检查了普通绑定，只有 fork 运行了[扩展绑定][fork-bind]对应的证据计划。各组使用相同的计算代码、两个输入和同一处改动。

| 从哪里看 | 改坏后的结果 | 可以据此做什么 |
| --- | --- | --- |
| 两个版本各自的 `ael check --strict` | `2/2 anchors resolved` | 两个测试引用都能解析。继续读断言。 |
| 单独运行两个测试 | 买满时通过。先买四条时，[实际 64，预期 60][order-failure] | 复现多买四条的错误，拒收这次改动。 |
| fork 按两项关键义务重新采集 | [1/2 个范围获支持][order-outcomes]，一个关键缺口 | 定位到未获支持的主张，保留运行日志，修复后重验。 |

这里有个容易误解的细节。人读了具体输入和断言，知道 `4 + 64 = 68` 就是反例。执行器只看到进程失败时，还要考虑依赖加载失败等原因。按照[退出码的处理规则][exit-log]，这项记为 `inconclusive`。它留下的关键缺口仍会挡住交付。[故障实验](revision.md#failure)会带你核对这两个观察。

**复现条件**。随书测试默认只运行 fork。另行编译上游，把 `AEL_UPSTREAM_BIN` 指向它的可执行文件后，测试才会加跑上游对照。

## 测试通过了，为什么看不到证据矩阵 {#sync}

再看一次方向相反的实验。在 AEL 自己的合并提交 `aeaf71f` 上，负责工作区初始化的[两项测试][setup-checks]都通过了，`ael check --strict` 却报告 `drift/verifier-modified`。

沿着 `operation.ael_cli::setup_workspace` 查下去，能发现它还绑定了[整个 `cli_e2e.rs` 文件][setup-file]。上游把 [HTTP 辅助函数][up-http]抽到公共文件，把[嵌入式 Workbench 测试][up-embedded]移到单独的测试目标。初始化测试的断言没变，但整个文件的内容变了，和[当时固定的摘要][setup-pin]不再一致。

这解释了一个跨越三层的现象。[引擎先做结构检查][setup-gate]，失败时直接返回诊断。[网站导出程序][setup-pages]请求证据清单时，拿到的结果里就没有 `assurance` 字段。此时从页面上读不到矩阵，连分母都没有，不能记成通过零项。

同步前可以用 fork 的[上游更新预览][upstream]找出受保护的文件。遇到这种变化，先检查差异和移走的测试，再由维护者决定是否接受新摘要。这个判断与采购例子互补。测试结果说明代码这次做了什么，固定记录提醒你核对验收依据有没有变。

## 在项目里从哪里开始 {#route}

从已有仓库起步，可以用 [`ael setup`][layout] 初始化工作区并安装 Agent 技能。已有规范时，用 `ael serve` 打开本机 Workbench。想先看有哪些验证义务，用 `ael assurance --json` 读取清单。它不会执行计划。没有任何范围得到支持时，命令以状态码 1 退出。

**怎样读通过条件？** 默认判定至少需要一个范围获得支持。关键缺口、反证或冲突都会阻止通过。加上 `--require-complete`，还要求每项主张都有计划，每个声明的范围都获得支持。两种判定都依赖你写下来的清单。[Tokio 的四项检查](tokio.md#prefix)和 [Relax 的两个方案](relax.md#plans)展示了选择范围如何影响结论。

- **接手仓库**。用 `ael map` 看组件，改动前读 `ael contract <file>`。看不懂某个 ID 时用 `ael inspect <id>`，想知道约定为何变动时看 `ael history <id>`。准备自己建模时，从[创建工作区](start.md#build)开始。
- **准备验收**。以下子命令都接在 `ael assurance` 之后。先用 [`intent`][intents] 对照意图登记表，再用 [`audit`][audit] 核对测试选择。对可信仓库中审阅过的计划用 [`collect`][collect] 采集。把原始运行目录交给另一人，用 `verify` 在当前工作区回放。`impact` 可以预览哪些检查需要重做，[`collect --reuse`][reuse] 只沿用符合条件的结果。
- **决定能否交付**。查看[任务与项目各自的范围](workbench.md#two-lenses)。[浏览器内的规范编译][fork-web]能列出缺口。[导入报告][matrix]能读到已有观察。要确认当前代码，回到命令行回放。需要独立批准时，另用 [`gate`][approval] 核对获批计划、外部信任策略和两方签名。

**练习**。客户今天补充一句「退货后也不能多买」。即使原来的两个范围都是绿色，你愿意签字吗？先请客户确认退货会不会恢复可用额度，再为这个场景写下预期值。回到客户的原话，才能看出一份内部完全一致的清单还少了一行。

接下来，打开[一份真实的交付报告](workbench.md#two-lenses)，从结论追到执行记录。

---

**版本演化** · 本章对照 [0xff-ai/ael ef0849c][original] 与 [AEL aeaf71f][baseline]。升级时先核对两侧的绑定字段和命令帮助。交付增补依据 `60a0895`。

[handbook/overview.md:3][up-core] · [schema/ael/impl/bind.k:111][up-bind] · [schema/ael/impl/bind.k:90][fork-check] · [crates/ael-model/src/assurance/evaluate.rs:11][fork-key]

{{#include ../../SOURCES.md:links}}
