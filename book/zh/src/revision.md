# 改一行代码，再看旧证据

> **定位** 用[上一轮的运行目录](evidence.md#artifacts)区分过期、失败和反例。请只在随书临时仓库操作。遇到「昨天全通过，今天为什么还要跑」时可以复现这段实验。

## 只改函数体 {#break}

实验开始前，确认当前目录是 `$lab/orders`，`git status --short` 里只有前一章放进去的计划和清单未跟踪。下面只替换函数的最后一行。没有买满时，错误版本会把批准的总量再买一遍。

```sh
{{#include ../../steps/change.sh}}
```

`ael check --strict` 应当通过，`full.mjs` 也应当通过。签名和测试文件都没变，输入 `(64, 64)` 仍然返回零。想起[文件契约](contracts.md#read)里的预测了吗？我们刚好做完了那份契约直接列出的测试。

## 拿昨天的结果验今天的代码 {#stale}

先别执行另一项测试。把原来成功的运行目录交给回放命令。

```sh
{{#include ../../steps/impact.sh}}
```

回放预期退出 1。原先的两条观察仍留在 `assurance.observations` 中。分别看其中的 `record.result` 和 `validity`。前者还是 `supports`，后者成了 `stale`。当前主张回到 `unverified`，两个范围都失去支持。旧记录保留了历史事实，把它们用于当前验收的资格变了。

`impact` 给两个选择都列出 `WorkspaceChanged`。直接回放会核对整个修订。默认复用策略下，改动已索引的源文件也会让两个检查都需要重做。这里即便测试代码完全没动，执行测试时导入的函数也已经不同了。

再看 `forecast.json`。[工作区比较][delivery-diff]把原来的两条记录都计入整体版本过期，又按[逐项判据][delivery-states]将两项全仓检查列为 `needs_reverification`。预计执行两次，执行版本仍为空。若检查只依赖未改动的包，预测也可能允许复用，仍需采集器核对。

```mermaid
flowchart TD
  accTitle: 旧报告过期后重新采集只通过一项。恢复后两项通过。
  A["原版 2 / 2"] --> B["只改函数体"]
  B --> C["回放旧记录 0 / 2"]
  B --> D["重新采集 1 / 2"]
  D --> E["恢复再采集 2 / 2"]
```

## 失败能告诉我们多少 {#failure}

现在实际计算总量，再对错误版本做一次独立采集。采集预期退出 1。

```sh
{{#include ../../steps/red.sh}}
```

把终端和 `bad/report.json` 放在一起读。

| 从哪里看 | 能说到哪一步 |
| --- | --- |
| 第一行打印 68 | 对 `(64, 4)`，总量守恒已经有反例 |
| `pilot.mjs` 执行日志 | 期望再买 60，函数给出 64 |
| `requirement.order_total` | 适配器记录 `inconclusive` |
| `operation.orders::remaining` | 买满的范围依然是 `verified_within_scope` |

为什么报告里的 `refuted_scopes` 仍是零？进程失败还可能来自环境损坏、加载错误或执行器崩溃。[适配器的分类规则][exit-log]无法从退出码单独推断业务命题为假。它保守地不给支持。要在数据里判成反驳，需要明确指向这项性质的 `refutes` 观察。关键缺口仍然足以挡住交付。

## 恢复，再独立跑一次 {#repair}

确认本文件只有本章故意引入的一行变化，再从随书文件恢复。保存前面所有运行目录。

```sh
{{#include ../../steps/fix.sh}}
```

`git diff` 应当为空。此时旧的 `both` 又可以通过回放，因为实验的输入和构建条件恢复了。最后的 `fixed` 则是一次没有请求复用的新采集。核对两行历史，前者复用一项，后者复用零项。

打开 `recorded.json`。从 `bad` 到 `fixed`，有支持的场景从一个恢复到两个。两项检查都记录了执行版本。对比命令成功只说明它读完了这两份记录，其中的 `bad` 依然没有通过。

**练习**。如果只保存了截图，以上哪一步最先做不了？第一次回放就做不了。截图没有原始记录和关联日志。写交接时，请同时给出当前结论、被拒绝的坏例子和可复核材料的位置。下一章把它整理成[一段给 Agent 的任务说明](agents.md#handoff)。

---

**版本演化** · 本节依据 [AEL aeaf71f][baseline]。升级时请核对下列出处。交付增补依据 `60a0895`。

[handbook/authoring.md:280][status] · [handbook/assurance.md:183][reuse] · [crates/ael-cli/src/evidence/adapter.rs:439][node-test] · [crates/ael-cli/src/evidence/history.rs:110][logs]

{{#include ../../SOURCES.md:links}}
