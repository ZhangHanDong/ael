# 改代码之前，先读契约

> **定位** 在[刚装入规范](model.md#install)的仓库建立初始基线，再读一份编辑契约。沿用同一个终端。适合准备修改已有函数，或看到一行绿色检查结果时阅读。

## 在动手前留下一份可比较的记录 {#pin}

假设后来有人删除了测试里最重要的断言，却保留了测试名称。下一次，只按名字寻找测试仍能找到它。你需要一份早先认可过的内容，才能辨认这次变化。

目前这份教学仓库只有一次源码提交。现在检查两份测试，确认它们的期望值来自订单。`pilot.mjs` 已在[观察程序](start.md#observe)中展示。另一份测试全文如下。

```javascript
{{#include ../../../scripts/book/orders/full.mjs}}
```

在这份首次建模的临时仓库里生成固定记录，查看将要提交的内容。

```sh
{{#include ../../steps/baseline.sh}}
```

预期看到 `.ael/ael.pins` 中新增一份签名和两个验证器。这里固定的是 `remaining` 的函数签名和两个测试文件的内容。`.ael/.gen/` 是生成目录，应该留在提交以外。对照 `git diff --cached` 复核规范和这些条目，再提交。

```sh
{{#include ../../steps/commit.sh}}
```

现在看最后一行。`2/2 anchors resolved` 表明两处测试引用都能解析。紧跟着的 `tests not executed` 同样重要。刚才命令的工作到这里就结束了。[先前手动执行的测试](start.md#observe)不会自动变成这次检查的运行证据。

## 从一个文件找回整笔订单 {#read}

假设你接手的任务叫「简化采购计算」。先收集三个不同层次的答案。

```sh
{{#include ../../steps/contract.sh}}
```

1. **谁负责文件？** 契约把 `split.mjs` 交给 `component.orders`。`signature pinned` 说明当前签名有固定记录。操作下方还能读到输入约束、总量等式和已知限制。
2. **文件附近有什么检查？** 在本例的 **Bound tests** 下，只有 `full.mjs`。它保护已买满时返回零。再看 `requirement.order_total`，第二个命令才把 `pilot.mjs` 和首批计数的要求放在一起。
3. **为何保留这条减法？** 第三个命令沿 `decision.single_total` 找回理由和引入决定的提交。你能据此解释，把第二批当作独立总量可能让同一批货被计两次。

```mermaid
flowchart TD
  accTitle: 操作直接关联已买满的测试。首批计数测试还需要追到需求。
  A["从 split.mjs 开始"] --> B["操作 · remaining"]
  B --> C["full.mjs"]
  A --> D["经组件追到采购要求"]
  D --> E["pilot.mjs"]
```

**练习**。如果只按契约中直接列出的测试运行，哪一种错误仍能溜过去？先写下你的预测。我们会在[只改函数体](revision.md#break)时核实它。

## 什么时候应该停下 {#stop}

有了首份规范提交，普通编码任务就应把规范、固定记录和已绑定的验证器留给独立审查。默认比较基线是 `HEAD`。基线包含规范时，未经接受的规范改动会触发 `spec/readonly`，退出码为 3。验证器内容变化还可能触发 `drift/*`。看清诊断再选下一步。

如果维护者真的要改变承诺，例如允许赠品不扣减，应提交原始决定、受影响的 ID 以及预期行为变化，让有权确认的人审阅。自动更新固定记录会丢掉最有用的比较依据。

到这里，我们已经能指出两份测试为何存在。下一章从[零条观察](evidence.md#empty)开始，看看工具把哪些结果计入验收。

---

**版本演化** · 本节依据 [AEL aeaf71f][baseline]。升级时请核对下列出处。

[handbook/workflow.md:19][pin] · [handbook/overview.md:9][bindings] · [handbook/overview.md:29][guard] · [handbook/authoring.md:46][shape]

{{#include ../../SOURCES.md:links}}
