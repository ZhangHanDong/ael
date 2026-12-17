# Relax 热重载验证

保存代码后，测试面板显示三项通过。其中有几项是本轮执行并通过的？

在 Relax 的一个实验中，答案是两项。第三项沿用上轮结果。另一次修改让程序发生故障，Relax 自动回滚，又跑了一轮测试。即使这一轮全部通过，结论也只适用于恢复后的代码。

这个案例用 AEL 的 Evidence × Coverage 追踪从保存、安装、拒绝到回滚的过程。打开 [Relax 中文交付报告](https://zhanghandong.github.io/ael/?__ael_route=w/relax%3Fview%3Ddelivery%23zh)，先选 **基础检查**，再选 **扩展检查**。两份报告来自[同一份 Relax 源码](https://github.com/makepad/relax/commit/044548143c2c52f8a9b96765ab65a630052bb6fc)，改变的是检查范围。

| 读取位置         | 基础检查            | 扩展检查                |
| ---------------- | ------------------- | ----------------------- |
| 本次任务         | 2 / 8 个场景有证据  | 8 / 8 个场景有证据      |
| 项目             | 2 / 9，七个关键缺口 | 8 / 9，仍有一个关键缺口 |
| 项目能否通过验收 | 不能                | 不能                    |

一共六项主张。四项操作对应八个任务场景。一个不变量要求两个运行域互不影响，对应第九个场景。运行域指同一进程中各自持有静态数据的程序实例。这里还缺少能在热重载期间观察另一个实例的验证器，所以项目保留一个关键缺口。

另有一条总需求 `requirement.edit_and_check` 用于追溯意图，没有单独定义场景。覆盖分母只统计已声明的义务和范围组合，不含这条总需求，也不代表全仓库测试数。

报告中的 **2 已知未覆盖项** 指运行域隔离和其他平台的 C ABI。前者也是那个关键缺口，后者说明本机结果的适用边界。两个数字不能相加。

> **后续实验已完成。** [Relax Lab](lab/README.md) 在同一份源码上增加了双域观察、类型检查、借用检查和生成代码对照。它单独归档四个场景。这里的两份历史报告仍按原检查范围展示。

## 先看一次失败的修改

Relax 是面向开发阶段的 Rust 代码 JIT。它能在程序运行时安装修改。[在线更新入口](https://github.com/makepad/relax/blob/044548143c2c52f8a9b96765ab65a630052bb6fc/libs/relax/compiler/src/reload/transaction.rs#L236)会处理同一次保存涉及的多个文件，已有调用也可能继续使用旧代码。

在 [rollback_then_edit](https://github.com/makepad/relax/blob/044548143c2c52f8a9b96765ab65a630052bb6fc/libs/relax/compiler/tests/live/rollback_then_edit/v0.rs) 中，两个函数分别返回 `4` 和 `4`。第一个补丁修改了函数和常量，运行时触发越界 panic。恢复后，第二个补丁只修改另一个函数。

| 时点           | 观察结果                       | 能回答的问题                     |
| -------------- | ------------------------------ | -------------------------------- |
| 初始版本       | `4 4`                          | 更新前两个函数的基准值是什么     |
| 第一次修改     | 安装后发生 panic，出现回滚记录 | 是否真的走到了故障恢复路径       |
| 回滚重跑       | `4 4`                          | 两个观察值是否恢复               |
| 下一次有效修改 | `4 10`                         | 是否还能在恢复后的版本上继续更新 |

[回滚检查](checks/rollback.mjs)同时要求事件顺序和输出值符合预期。只比较最后一行会漏掉中间的异常状态。这个测试能支持“故障后恢复并继续修改”，无法支持“失败的补丁可以交付”。

## 一次编辑如何对应一份证据

下文的复现脚本会自动启动独立会话。若要手动观察[实时测试协议](https://github.com/makepad/relax/blob/044548143c2c52f8a9b96765ab65a630052bb6fc/libs/relax/CONTRIBUTING.md#L86)，先把 `pid` 设为运行中的 `relax test --live` 进程号。用 `events` 读取已有事件，记录最新的 `seq`。用 `watch` 等待编辑结果，收到 `testverdict` 后立即用它的 `group` 查询明细。

```sh
relax inspect "$pid" events on=testverdict since=0 --json
relax inspect "$pid" watch on=testverdict,patchrefused,patchfailed,patchreverted "since=$seq" --json
relax inspect "$pid" test-results "group=$group" --json
```

每次收到事件都更新游标，包括拒绝和失败事件。会话只保留最新完成的一轮，旧批次查询被拒绝时应保留缺口。

[协议测试](https://github.com/makepad/relax/blob/044548143c2c52f8a9b96765ab65a630052bb6fc/libs/relax/compiler/tests/live_test_results/run.py#L123)故意把返回值从 1 改成 2。逐项读取 [TestResult](https://github.com/makepad/relax/blob/044548143c2c52f8a9b96765ab65a630052bb6fc/libs/relax/compiler/src/harness_live.rs#L136)，可以把六条记录分开。

| 测试                            | 状态              | 本轮运行 | 对当前修改的含义             |
| ------------------------------- | ----------------- | -------- | ---------------------------- |
| `value_is_one`                  | failed            | 是       | 按实验预期暴露修改造成的错误 |
| `fresh_statics`、`chained_hook` | passed            | 是       | 本轮实际通过两项             |
| `independent`                   | passed            | 否       | 上轮通过，本轮未执行         |
| `ignored`、`filtered`           | ignored、filtered | 否       | 没有执行证据                 |

本轮共执行三项，两项通过，一项按预期失败。历史结果能否复用，还需检查输入依赖。`ran=false` 只说明本轮没跑。后续故障和回滚的两个事件共享同一 `group`，`seq` 递增。[协议检查](checks/verdict.mjs)核对逐项结果、顺序以及 `faulted` 和 `reverted` 指向的批次。通过这项检查说明协议如实报告了故障。

## 八个场景具体检查什么

[规范](overlay/system.k)把操作绑定到源码符号，给每个场景写明可观察的性质。[验收清单](expectations.json)另存要求，运行前与计划和规范一起核对。每行计一个场景，即使内部运行了多个测试。

| 操作     | 场景                                  | 通过条件                                                                                    |
| -------- | ------------------------------------- | ------------------------------------------------------------------------------------------- |
| 热重载   | [多文件发布](checks/patch.mjs) · 基础 | 两次修改与重新启动时的输出一致，最后得到 `77 deep-v2 root-v2`                               |
| 增量检查 | [只改函数体](checks/reuse.mjs) · 基础 | 依赖的函数体变化时复用未受影响的调用方，诊断和退出码与全量检查一致                          |
| 热重载   | [拒绝错误修改](checks/refuse.mjs)     | 拒绝有问题的泛型与闭包修改，后续有效修改得到 `Ok(304)`                                      |
| 热重载   | [故障回滚](checks/rollback.mjs)       | 恢复到 `4 4`，下一次得到 `4 10`                                                             |
| 热重载   | [栈帧和异步恢复](checks/async.mjs)    | 栈上调用和新调用分别得到 31 和 4100。异步状态布局改变后，挂起任务恢复得到 72，新调用得到 43 |
| 结果查询 | [本轮与继承结果](checks/verdict.mjs)  | 区分实际执行、继承、过滤与回滚后的结果                                                      |
| 增量检查 | [输入失效](checks/refresh.mjs)        | 公共签名、宏、Feature 和环境值四项变化都触发相应重查                                        |
| C ABI    | [与 rustc 对照](checks/abi.mjs)       | 按测试名逐一比较五个测试的十三行输出                                                        |

[增量检查](https://github.com/makepad/relax/blob/044548143c2c52f8a9b96765ab65a630052bb6fc/libs/relax/compiler/src/check_reuse.rs#L941)按输入决定能否复用结果。上游的[对照方法](https://github.com/makepad/relax/blob/044548143c2c52f8a9b96765ab65a630052bb6fc/libs/relax/compiler/src/check_reuse_tests.rs#L135)会重新检查所有 crate，比较诊断与退出码，并检查复用数量。它能同时发现“该重查却复用”和“本应复用却全量重查”。

[C ABI 样例](https://github.com/makepad/relax/blob/044548143c2c52f8a9b96765ab65a630052bb6fc/libs/relax/compiler/tests/cabi.rs#L150)主要打印结果。两个进程都正常退出，仍可能算出不同的值。因此检查器还要比较回调、结构体返回、浮点数、窄整数和变长参数的输出。归档运行环境是 macOS ARM64，不能据此推断 Windows 或 Linux 的调用约定也已验证。

## 在本机复现

在 AEL 仓库根目录执行。需要 Git、仓库指定的 Node、Python 3、Rust 工具链及本机链接器。以下命令会编译并运行固定提交中的程序，请在可信环境使用。构建 AEL 和编译 Relax 分别使用各自的工具链。

```sh
cargo build --locked --release --bin ael
export AEL_BIN="$PWD/target/release/ael" AEL_NO_DAEMON=1
export RUSTUP_TOOLCHAIN=stable
mkdir -p .cache/showcase
demo=$(mktemp -d "$PWD/.cache/showcase/relax.XXXXXXXX")
# 可选，已有本地克隆时取消下一行注释，并填入它的路径
# export AEL_RELAX_SOURCE="$HOME/src/relax"
bash ui/scripts/hydrate-pages-demo.sh "$demo" relax
"$AEL_BIN" --root "$demo/relax" check --strict
"$AEL_BIN" --root "$demo/relax" vet
node ui/scripts/showcase/relax/verify.mjs "$demo/relax" "$demo/results"
```

默认从 GitHub 提取[登记的提交](../../showcase-registry.json)。指定本地克隆时，脚本从 Git 对象库提取同一提交，不读取工作区中未提交的修改。两种方式都只在新副本放置 `.ael/` 和 `ael-checks/`。第二次运行请换一个新的结果目录。

想先看绑定关系，可以在准备好副本后单独执行以下命令。第一条列出 14 个组件。第二条从热重载操作找到四项检查。第三条从实现文件反查约束。

```sh
"$AEL_BIN" --root "$demo/relax" map
"$AEL_BIN" --root "$demo/relax" inspect operation.compiler::live_update
"$AEL_BIN" --root "$demo/relax" contract libs/relax/compiler/src/reload/transaction.rs
```

结构检查只确认声明可以解析并指向相应文件和符号。[索引设置](overlay/kcl.mod)排除了两个生成代码目录。即使所有已索引符号都能找到归属，也不能从中推出任何场景已通过。

Relax [要求 release 构建](https://github.com/makepad/relax/blob/044548143c2c52f8a9b96765ab65a630052bb6fc/libs/relax/CONTRIBUTING.md#L9)，并忽略 `Cargo.lock`。[验证入口](verify.mjs)在副本中离线生成锁文件，使用 AEL 的 `node_test` 调用原有脚本和 `cargo test --release --locked --offline`。它把工具版本、锁文件和场景输入纳入计划，保存命名检查的日志与执行记录。第二轮请求复用符合条件的基础检查，再补齐六项。

| `$demo/results/` 下的文件                      | 如何阅读                                                                                               |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `original-audit.json`、`full-audit.json`       | 先看要求和实际选择是否一致。严格审计也会保留隔离场景缺验证器和总需求未单列场景的提示                   |
| `original-delivery.json`、`full-delivery.json` | 在 Relax 工作区点 **交付报告 → 打开报告**。两份文件都带有四项操作的任务范围，可直接比较 2 / 8 与 8 / 8 |
| `original/report.json`、`full/report.json`     | 未附任务说明的原始项目报告，含全部主张、证据和缺口                                                     |
| `controls.json`                                | 查看点名不存在的用例，以及一个有效用例加一个不存在的用例                                               |
| `full/evidence.json`                           | 按 `records[].artifact` 定位同目录中的 `<摘要>.log`，查看命令、测试名及输出。日志可能含本机信息        |
| `full/receipts.json`                           | 前两条回执标记为 `reusable`，保留首次执行的版本，后六条标记为 `new`。这与 Relax 内部的增量缓存是两件事 |
| `tools.json`                                   | 确认上游版本、平台、Rust、Node 和 Python                                                               |

[热重载脚本](https://github.com/makepad/relax/blob/044548143c2c52f8a9b96765ab65a630052bb6fc/libs/relax/compiler/tests/live/run_cases.py#L295)在这两组反向检查中都返回 0，实际分别只执行了零个和一个用例。检查器要求每个指定名称恰好通过一次，漏跑、重复、跳过或出现额外用例都不能计为支持。

验证入口返回 0 表示成功复现了两份预期报告和反向检查。下方单独回放项目报告时**预期退出码为 1**，仍需核对 `assurance.coverage.critical_gaps` 为 1，且缺口确实是 `invariant.domain_statics`。

```sh
"$AEL_BIN" --root "$demo/relax" assurance verify "$demo/results/full" --json
```

回放校验记录并探测 Node 版本，不重新执行测试，也不提供独立签名。嵌套使用的 Rust、Cargo 和 Python 版本取自 `target/ael-relax-tools.json` 快照，工具链变化后请重新运行验证入口。

## 在本地 Workbench 里加入 Relax

在同一终端中用仓库指定的 Bun 构建界面，把 AEL 和刚才准备的 Relax 副本放在同一台本地服务器上。

```sh
bun install --cwd ui --frozen-lockfile
bun run --cwd ui build
"$AEL_BIN" serve --port 0 --ui-dir "$PWD/ui/dist" --workspace "relax=$demo/relax"
```

打开终端打印的地址，在 **Workspace** 中选 **relax**。先看 **System map** 中的 `compiler`，再进入 **Delivery report**，选择中文，点 **打开报告** 导入 `full-delivery.json`。展开本轮测试结果，再在 **待处理** 中查看运行域隔离。网页上的两份示例由站点提供，本地模式读取你选择的文件。

## 这些模块是怎样选出来的

初次调查在完整历史的 Relax 克隆上运行 `ael scan --group-by unit --symbols --tests --limit 0 --git-window 120 --json`。按文件行数和变更次数计算的热点榜上，`compiler/src/cache.rs` 位居首位。它在窗口内涉及 7 次提交。AEL 识别出 15 个构建单元，Cargo 元数据给出了更大的工作区成员集合。准备脚本只取一个提交，不能用那个浅克隆复现历史排名。

选题时还在独立副本抽测了 34 个原生 Rust 测试、6 个热重载场景，并让 Relax 和 rustc 对照执行 4 个文件中的 8 个测试。它们帮助确定优先级，原始抽测未导入本次报告。这里的八个验收场景有自己的分母，只有本次运行及其可追溯的复用记录计入。

## 接下来验证哪些模块

Relax 的[同步约定](https://github.com/makepad/relax/blob/044548143c2c52f8a9b96765ab65a630052bb6fc/AGENTS.md#L3)要求核心代码先在 Makepad 的 `work` 分支修改。案例将规则和测试入口放在 AEL，原项目无需安装依赖。升级时应一起审查提交、符号、场景和预期输出，重新收集报告。

| 优先级 | 模块                                | 下一条可验证的主张                                                                                                                                                 |
| ------ | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| P0     | `domain`、`owner`、`sandbox`        | 在双域采样基础上增加指向静态区的指针、不同布局和运行域销毁后再创建的场景                                                                                           |
| P0     | `session`、`cache`、`check_reuse`   | 加入同一时间窗口的文件修改、目标 CPU 切换和并发读取尚未发布的缓存                                                                                                  |
| P1     | `front`、`types/borrowck`、`layout` | 用[已知差异](https://github.com/makepad/relax/blob/044548143c2c52f8a9b96765ab65a630052bb6fc/libs/relax/KNOWN_GAPS.md)中的最小程序对照 rustc 的接受、拒绝与布局结果 |
| P1     | `codegen`、`backend`、`relax_api`   | 对照优化级别和操作系统，分别记录各目标上的行为与 ABI                                                                                                               |
| P1     | `inspect`、`runner`、基础库         | 在同步时核对 Cargo 依赖闭包与需携带目录，防止漏带新依赖                                                                                                            |

[后续实验](lab/README.md) 沿用 `invariant.domain_statics`、`isolation` 和 `two_live_domains_during_reload`。实验让第二个域持续采样，另用一次故意串写确认观察方法能捕获变化。要更新这份热重载报告，仍需在同一套声明下重新核对所有场景和执行记录。

初次分析中，AEL 从 `compiler/tests` 顶层识别出 478 个含测试符号的文件。该 crate [关闭了自动测试发现](https://github.com/makepad/relax/blob/044548143c2c52f8a9b96765ab65a630052bb6fc/libs/relax/compiler/Cargo.toml#L8)，只显式注册两个集成测试目标。扫描结果不能直接充当执行结果。类似地，Cargo 的 44 个工作区成员中有 9 个目录未列入[同步清单](https://github.com/makepad/relax/blob/044548143c2c52f8a9b96765ab65a630052bb6fc/AGENTS.md#L26)，包括 `libs/thread_local` 和 `platform/network_api`。它们在此版本均已存在，待补的检查是下一次同步是否仍然完整。

在这个副本中，`ael vet` 的两个导入提示需结合 Cargo 图阅读。`base` 里的 [compiler](https://github.com/makepad/relax/blob/044548143c2c52f8a9b96765ab65a630052bb6fc/libs/relax/base/src/zone_alloc.rs#L65) 和类型求解器里的 [inspect](https://github.com/makepad/relax/blob/044548143c2c52f8a9b96765ab65a630052bb6fc/libs/relax/types/src/next_solver/mod.rs#L327) 都是局部模块。只靠同名路径就认定依赖方向，会把它们误当作两个上层 crate。另有两条提示指出协议和 ABI 分别依赖一个检查文件，适合独立审阅。
