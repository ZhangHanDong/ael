# 创建第一个工作区

> **定位** 准备一间可以放心改坏的实验室。需要基本的 Git 和终端操作，场景取自[采购练习](intent.md#included)。本章适合第一次在本机运行这个分支的读者。

## 准备命令行工具 {#build}

请在 macOS 或 Linux 新开一个终端，先单独运行 `bash --noprofile --norc`，在这个专用会话中做练习。使用 Git、Rust 1.100.1、Bun 1.4.5 和 Node 26.15.0。Rust 和 Bun 用于构建，Node 负责执行采购例子。采用本书对应检出目录里的 [Rust 版本][rust]和[前端工具版本][tools]。如果仓库以后升级了工具，优先核对你手里那一版。

从一个没有名为 `ael` 的子目录的位置开始。已经有含[随书文件][kit]的本分支检出时，可以直接进入根目录，跳过前两行。

```sh
git clone https://github.com/ZhangHanDong/ael.git
cd ael
bun install --cwd ui --frozen-lockfile
bun run --cwd ui build
cargo build --locked --release --bin ael --target-dir target
```

先构建 Workbench，因为本机 CLI 会使用它的资源。下一段只更改当前终端的环境。让刚构建的程序排在其他安装版本前，禁用后台服务，清空继承的 Git 工作区设置和比较基线。`set -eu` 让这个 Bash 会话遇到意外错误或未设置的变量时退出，避免切换目录失败后在错误的位置提交文件。

```sh
{{#include ../../steps/setup.sh}}
```

确认 `assurance diff` 的帮助包含 `--from`、`--plan` 和 `--to`，且能打开 `Evidence and coverage`。只有版本号相同还不够，不同分支可能同号。页尾标明的 `aeaf71f` 用来查阅本书分析的实现。采购样例随书加入，构建和取样都用带本书的检出目录。

## 把试验和项目隔开 {#workspace}

接下来直到[登记表对照](agents.md#baseline)，请在同一个 Bash 会话中依次运行标为命令的代码块。遇到意外错误先停下。`kit` 指向教学文件，`lab` 是新建的临时目录，`runs` 保存每次执行留下的材料。

```sh
{{#include ../../steps/start.sh}}
```

```mermaid
flowchart TD
  accTitle: 临时目录中，订单仓库与运行记录分开保存。
  A["临时目录 lab"] --> B["orders · Git 工作区"]
  A --> C["runs · 验证记录"]
  B --> D["代码与 .ael"]
```

第一笔提交只收录三个 JavaScript 文件。作者名只对这次提交有效。`ael init` 随后创建 `.ael/kcl.mod` 和忽略文件。先留意它没有替我们决定「四条算在哪一批」。我们将在[写下约定](model.md#facets)时亲自作出这个决定。

`runs` 和 `orders` 并列，方便留下多次运行、只比较一个工作区。万一丢了环境变量，最简单的恢复办法是在新终端从根目录重新执行本章的准备步骤，再建一个临时目录。

## 先认识被测程序 {#observe}

这是 `split.mjs` 的完整代码。下面的 JavaScript 和后文的 KCL 供阅读，对应文件已经随书提供。

```javascript
{{#include ../../../scripts/book/orders/split.mjs}}
```

末行表达了业务决定。前面的检查限定了它能接收的值。仅看这几行，也许你已经相信例子会得到 60。先实际观察一次。

```sh
{{#include ../../steps/observe.sh}}
```

第一条命令应打印 `60 0`。第二条会运行两项测试。打开 `pilot.mjs`，看看第一项结果如何得到验证。

```javascript
{{#include ../../../scripts/book/orders/pilot.mjs}}
```

断言中的 60 和 64 直接来自采购约定。假设我们把预期数量也交给 `remaining` 算，再和它自己的返回值比较，双计错误就会被重复两次。保留来自原始要求的期望值，可以避开这个问题。

**检查点**。现在能说「两个测试刚刚都通过」了。你还拿不出一份把结果、主张和当前版本连在一起的 AEL 记录。下一步是让工具知道[测试各自负责什么](model.md#bind)。

---

**版本演化** · 本节依据 [AEL aeaf71f][baseline]。升级时请核对下列出处。

[README.md:96][install] · [mise.toml:3][tools] · [rust-toolchain.toml:1][rust] · [handbook/overview.md:35][layout]

{{#include ../../SOURCES.md:links}}
