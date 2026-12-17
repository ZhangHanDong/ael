# Relax 双域隔离与编译器对照

把两个程序实例放进同一个进程，让它们共享代码，各自保存一个计数器。更新 A 以后，B 还能读到原来的 73 吗？

**这次运行中，B 的所有采样值都是 73。** 为了确认观察方法有效，我们在另一次运行里把 B 短暂改成 99，再恢复为 73。前台逐步检查没有发现变化，B 的后台线程捕获了这次改写。

打开 [Relax Lab 中文交付报告](https://zhanghandong.github.io/ael/?__ael_route=w/relax-lab%3Fview%3Ddelivery%23zh)，先选 **仅编译器对照**，再选 **加入双域观察**。展开 **运行域间的静态数据隔离**，可以对照两次结论。

| 同一份实验计划 | 有证据的场景 | 关键缺口 | 严格验收                 |
| -------------- | -----------: | -------: | ------------------------ |
| 仅编译器对照   |        3 / 4 |        1 | 双域隔离还没有执行记录   |
| 加入双域观察   |        4 / 4 |        0 | 四个声明范围均有支持证据 |

这两份报告和[早期热重载案例](../README.md)都使用 [Relax 0445481](https://github.com/makepad/relax/commit/044548143c2c52f8a9b96765ab65a630052bb6fc)。早期的扩展报告保留了 8 / 9。新实验沿用同一个隔离主张、验收条件和适用范围，另加三项编译器对照。两套计划的分母不同，不能相加或把旧报告改写成 9 / 9。

## 把两份静态数据分开看

[宿主程序](checks/domain.rs)用一个编译单元创建两个同时存活的[运行域](https://github.com/makepad/relax/blob/044548143c2c52f8a9b96765ab65a630052bb6fc/libs/relax/compiler/src/domain.rs#L619)。[被测程序](checks/guest.rs)中的 `STATE` 是一个初始值为 5 的原子计数器。宿主把 A 写成 11，把 B 写成 73，让 B 自己启动线程反复读取。之后每个阶段都检查两个域还在、B 的读取次数仍然增加、A 自己的采样次数仍为零。

| 操作                           |   A |   B | 这一步检查什么                       |
| ------------------------------ | --: | --: | ------------------------------------ |
| 分别写入初值                   |  11 |  73 | 两个域能够持有不同的值               |
| A 执行原函数                   |  12 |  73 | 原函数加 1                           |
| A 发起补丁并执行               |  22 |  73 | 新函数加 10                          |
| 拒绝类型错误，再执行 A         |  32 |  73 | 拒绝后仍使用加 10 的版本             |
| 安装会越界的版本，调用 A       |  32 |  73 | 写入前发生越界，宿主收到预期的 panic |
| 宿主回滚该补丁，再执行 A       |  42 |  73 | 原先加 10 的代码再次生效             |
| 再次更新并执行 A               | 142 |  73 | 新版本加 100，B 的计数未变           |
| 停止并等待观察线程结束，执行 B | 142 | 173 | B 用共享的新代码加 100，A 保持不变   |

**代码可以共享，静态值应当分开。** 最后一行尤其重要。B 也执行了加 100 的新版本，却从自己的 73 开始计算。这里由宿主显式调用回滚，故障发生在写入之前，实验没有验证任意业务写入能否撤销。

归档运行到最后一次 A 调用时累计采样 615 次，观察线程结束时报告 0 次异常。另一个进程执行[反向对照](checks/isolation.mjs)，在补丁成功和拒绝错误修改之间插入临时写入。等待 B 确实采样后再恢复，观察线程报告 15 次异常读取。故意写入前后的前台读数都是 73。对照实验必须触发同一条异常值断言，崩溃、超时、少一行或停止采样都会使检查失败。

采样次数取决于调度。此实验覆盖一个原子计数器，仍可能漏掉两次采样之间的改写。其他静态数据布局、指针重定位、运行域销毁重建和更多线程交错有待验证。

## 两个编译器分别给出了什么结果

| 检查                           | 输入                                                                           | 判定                                                                     |
| ------------------------------ | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| [类型检查](checks/types.mjs)   | 标量、参数个数、Copy 约束、分支、数组长度，每项一对                            | 5 个有效程序均通过，5 个错误版本均在预期行报出预期错误码                 |
| [借用检查](checks/borrows.mjs) | 移动后使用、两次可变借用、借用期间赋值、共享与可变借用冲突、生命周期，每项一对 | 同样为 5 个通过和 5 个拒绝，错误码与主行号均符合预期                     |
| [生成代码](checks/codegen.mjs) | 0 到 255 和 7 个整数边界值                                                     | Relax JIT、rustc 优化后的原生程序、独立 BigInt 计算的 263 行输出完全一致 |

前两项一共 20 个小程序。每对只改一行。两个编译器分别与[预先写定的判据](checks/common.mjs)比较。错误版本只做编译检查，不执行。最后一项让[同一份 Rust 程序](checks/codegen.rs)运行回绕运算、枚举分支、位旋转、切片迭代和有符号右移，逐行检查值、顺序和行数。

**实际发现一处定位差异。** 下面第 3 行把 `String` 传给要求 `Copy` 的函数。Relax 报 `E0277`，主位置在第 5 列的函数名。rustc 也报 `E0277`，主位置在第 10 列的参数。错误码和行号一致，列号不同。

```rust
fn main() {
    fn only<T: Copy>(_: T) {}
    only(String::new());
}
```

归档环境是 macOS ARM64、rustc 1.97.1 和 Node 26.15.0。诊断措辞、复杂生命周期、跨 await 的借用、浮点运算和其他目标平台均在这次验收范围之外。

## 模块归属怎样核对

一个容易误判的例子是 `tools/run/light_http`。它和命令行入口放在一起，[编译器的 Cargo.toml](https://github.com/makepad/relax/blob/044548143c2c52f8a9b96765ab65a630052bb6fc/libs/relax/compiler/Cargo.toml#L70) 也直接依赖它。把整个 `tools/run` 归给命令行组件，会让依赖图多出一条编译器指向命令行组件的边。实验把这个库归到 `support`，命令行入口和检查工具归到 `runner`。

[依赖检查](dependencies.mjs)从 `ael inspect --all --json` 取得归属和 `uses`，再用 `cargo metadata` 核对工作区成员之间声明的直接路径依赖。44 个成员的清单各有一个归属，合并到组件层后共有 9 个不同的依赖方向。结果包含不同平台和可选功能的声明，不能据此推断所有组合都已编译。这项结构检查单独记录，不计入四个行为场景。

`ael vet` 还会提示单文件证据和文件级导入关系。四项检查各有一个 Node 入口，即便内部有多种对照，仍值得独立审查。导入提示中的 [compiler](https://github.com/makepad/relax/blob/044548143c2c52f8a9b96765ab65a630052bb6fc/libs/relax/base/src/zone_alloc.rs#L65) 和 [inspect](https://github.com/makepad/relax/blob/044548143c2c52f8a9b96765ab65a630052bb6fc/libs/relax/types/src/next_solver/mod.rs#L327) 是同名局部模块。Cargo 图能帮助区分它们和单独的 crate。

## 怎样复现

在 AEL 仓库根目录执行。需要 Git、仓库指定的 Node、Rust 工具链和原生链接器。脚本会编译并运行指定版本的 Relax，在可信环境使用。默认从 GitHub 提取[固定提交](../../../showcase-registry.json)。也可以通过 `AEL_RELAX_SOURCE` 指定包含该提交的本地克隆。脚本只从 Git 对象库取出该提交，在单独的目录运行。

```sh
cargo build --locked --release --bin ael
export AEL_BIN="$PWD/target/release/ael" AEL_NO_DAEMON=1
export RUSTUP_TOOLCHAIN=stable
mkdir -p .cache/showcase
demo=$(mktemp -d "$PWD/.cache/showcase/relax-lab.XXXXXXXX")
# 可选
# export AEL_RELAX_SOURCE="$HOME/Work/Projects/fw/relax"
bash ui/scripts/hydrate-pages-demo.sh "$demo" relax-lab
lab="$demo/relax-lab"
"$AEL_BIN" --root "$lab" check --strict
node ui/scripts/showcase/relax/lab/verify.mjs "$lab" "$demo/results"
"$AEL_BIN" --root "$lab" assurance verify "$demo/results/full" --require-complete
```

[运行脚本](verify.mjs)先核对源码、[声明](overlay/system.k)、检查文件和[验收清单](expectations.json)。第一次故意不选双域检查，严格审计只能报告这一项缺失。第二次重新核对前三份执行记录，复用仍适用的证据，执行双域实验，再回放结果。初次构建可能需要十几分钟。再次收集请使用新的结果目录。

| 在 `$demo/results` 下打开                      | 可以看到什么                                   |
| ---------------------------------------------- | ---------------------------------------------- |
| `dependencies.json`                            | 工作区成员数、组件依赖和对应的包名             |
| `original-audit.json`、`full-audit.json`       | 哪项检查被选中，验收清单是否完整               |
| `original-delivery.json`、`full-delivery.json` | 可导入工作台的任务说明和报告                   |
| `full/report.json`、`full/receipts.json`       | 四个场景的状态，哪些记录来自之前的运行         |
| `full/*.log`、`tools.json`                     | 实际执行命令、诊断位置、逐阶段读数和工具链版本 |

如需在本机打开工作台，继续在同一终端运行以下命令。选择 **relax-lab**，进入 **Delivery report**，切换到中文，点 **打开报告**，选择 `full-delivery.json`。在 **Evidence × Coverage** 中可以继续查到检查文件和声明的范围。

```sh
bun install --cwd ui --frozen-lockfile
bun run --cwd ui build
"$AEL_BIN" serve --port 0 --ui-dir "$PWD/ui/dist" --workspace "relax-lab=$lab"
```

## 已有完整结果目录时怎样回放

网站提供[仅编译器对照报告](https://zhanghandong.github.io/ael/docs/runs/relax-lab-before.json)和[加入双域观察的报告](https://zhanghandong.github.io/ael/docs/runs/relax-lab.json)。网页只读取这两份报告。要检查执行记录，还需要保留包含 `original/`、`full/`、工具版本、计划和审计结果的完整目录。

在上面的步骤中准备好 `$lab` 后，已有结果的读者可以跳过采集。将第二个参数指向已有的结果目录，例如本次证据包解压后的 `final`。请使用与采集时相同的平台和工具链。

```sh
node ui/scripts/showcase/relax/lab/verify.mjs "$lab" "$demo/results" --replay
```

回放会核对源码与声明，重新计算依赖关系、计划和审计结果，通过 AEL 检查执行记录及日志摘要，逐项比较两份报告和任务说明。该命令不编译或运行 Relax，也不改写结果目录。回放成功表明记录与当前输入相符，不能代替新的运行或独立审批。
