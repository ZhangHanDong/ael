# 凭什么相信 Agent 完成了任务？

一次测试通过，最直接的结论是那次运行满足了测试里的断言。要知道它能否支持交付，还得回答两个问题。断言观察到了我们关心的性质吗？它覆盖了哪些输入、状态和运行环境？

这就是 AEL 在这个分支中实现的 **Evidence × Coverage（证据 × 覆盖范围）**。证据强度取决于主张。覆盖范围取决于声明的验证义务。两者都无法直接换算成软件正确的概率。

## 一次取消操作能说明什么

假设我们关心的一次写入还在等待。此时取消操作，文件会不会多出半段数据？

Tokio 示例原有的两个测试检查延迟报错和写入顺序。它们都可以通过，取消时会发生什么仍然未知。我们保留了这两项测试，并为固定版本加入两个可观察的场景。

| 场景                                               | 实际检查的结果                                        |
| -------------------------------------------------- | ----------------------------------------------------- |
| 单次 `write` 在 `Pending` 时取消                   | 刷新后只看到上一次的 `OLD`。重试一次，得到 `OLDNEW`。 |
| `write_all` 已经写入一段数据，下一次写入等待时取消 | 已接受的 16 KiB 前缀仍在文件中。                      |

[查看 Tokio 案例和复现命令](../tokio/)或[打开 Tokio 工作台](../../?__ael_route=w/tokio/assurance)。这四项检查只支持 `operation.fs::file_write` 的四个范围。归档运行中，整个 Tokio 示例还有 20 个关键缺口。

## 怎样读工作台

打开[工作台的证据矩阵](../../?__ael_route=w/self/assurance)，或在 **System map** 旁选择 **Evidence × Coverage**。**Health check** 仍保留可展开的矩阵。

1. **Declared plan** 显示当前规范声明了哪些义务。只加载规范时，支持范围是零。这里还没有读入任何运行证据。
2. 在 **Claim matrix** 中选择 **Critical gaps** 查看关键缺口。搜索 `scoped_evidence_gate`，可追溯到主张、适用范围、验证器和判断依据。
3. **Open snapshot** 可以读取自己采集的 `report.json`。文件由当前浏览器解析。**Imported snapshot** 表示导入的快照。它可能来自声明相同但代码不同的版本。
4. 使用 `ael assurance verify` 在目标检出目录回放原始记录。正式验收还应使用 `ael assurance gate` 校验独立的签名、可信策略和经审阅的计划。

## 从一次自检开始

在已审阅的本仓库检出目录安装 [mise](https://mise.jdx.dev/) 和 Rust 工具链。采集会执行仓库代码，请先检查计划和工具来源。

```sh
mise install
mise run assurance
```

任务会打印证据目录。将其中的 `report.json` 导入工作台，或用下面的命令复核。把 `RUN` 替换为任务实际打印的路径。

```sh
target/debug/ael assurance verify RUN --require-complete
target/debug/ael assurance impact --from RUN --plan scripts/assurance/plan.json
```

当代码、测试、依赖或构建环境变化时，旧证据可能过期。`impact` 列出可复用的结果和需要重跑的检查。详细规则见[采集和重放手册](../assurance/#reuse-and-invalidation)。

## 如何看待 112 个范围

在 [AEL 自举实验](../#experiment) 中，80 项主张拆成了 112 个声明范围。153 次真实执行产生了 219 条观测，其中 66 条共享同一次执行。把共享记录重复计为独立实验会高估证据。

一次对照实验故意改变了 Python 函数的分类。结果仍有 111 个范围通过，关键缺口仍为零。完整门槛拒绝了这批结果，因为有一项普通义务失去了支持。

本次独立列出的意图清单覆盖 5 项主张的 14 条要求。其余主张同样有执行检查，业务意图是否齐全还需要领域人员审阅。遗漏在规范之外的需求，无法靠统计已声明范围来发现。

## 让编码 Agent 使用 AEL

[三个内置 Skill](../skills/) 分别负责初次建模、修订规范和按约束编程。先用 `ael skill show code` 查看实际内容，再用 `ael skill install --dry-run` 预览安装。
