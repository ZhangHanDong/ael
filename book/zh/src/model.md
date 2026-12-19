# 用四个视角写下约定

> **定位** 把[临时仓库](start.md#workspace)里的一个函数写进规范。需要沿用上一章的终端。想知道一份最小规范应该写到什么程度时，先读这四个问题。

## 从四个问题开始 {#facets}

想象三个月后有人要给采购流程加一个「追加采购」按钮。他看见 `total - pilot`，可能认为减法是重复扣减。写注释能告诉他这行在做什么。为了让他判断能否改动，还需要知道谁提出要求、哪个组件负责、对调用方承诺了什么、当初为什么如此设计。

AEL 用 KCL 表达这些对象。读下面的文件时，可以把圆括号里的名字当成稳定的标识，把花括号里的字段当成描述。`ref` 按标识引用已有对象。这里按原顺序拆开 `order.k`，只省去了段间空行。

```kcl
{{#include ../../../scripts/book/orders/order.k:1:17}}
```

**意图**由 `Requirement` 表达，测试采购计入批准总量。**架构**由 `Component` 表达，`orders` 承担这项要求。`satisfies` 指出这层关系。下面的 `impl.Bind` 则指向仓库里的东西，`owns` 把根目录匹配 `*.mjs` 的文件交给组件管理。多组件项目还可以[约束依赖方向][component]。

```kcl
{{#include ../../../scripts/book/orders/order.k:19:32}}
```

**行为**由 `Operation` 表达。操作名要和组件合起来读，完整 ID 是 `operation.orders::remaining`。`pre` 写下对输入的假定，`post` 写下返回时的承诺。**理由**由 `Decision` 保存。它把「不要另设独立的第二批总量」背后的重复计数风险留给下一位维护者。

```mermaid
flowchart TD
  accTitle: 总量要求决定了计算方式，由订单组件的 remaining 操作实现。
  R["批准总数含首批"] --> C["orders 负责"]
  R --> D["决定保留一个总数"]
  D --> C
  C --> O["remaining 计算余额"]
```

图从需求读向实现。代码里的 `satisfies` 从组件反向指回需求。两种读法回答的是同一个归属问题。

## 同一份实现，两个观测点 {#bind}

```kcl
{{#include ../../../scripts/book/orders/order.k:34:60}}
```

先沿着第一个绑定读一遍。`include_pilot` 是验证义务，`property` 说清在什么情况下要看到什么，`four_of_64` 给这个范围取名。`requires` 里，`verifier` 指向测试文件，`method` 选执行方法，`argument` 解释为什么这条断言能支持主张。

再看第二个绑定。`code` 找的是函数符号，测试文件换成了 `full.mjs`。第一项保护业务要求，第二项保护耗尽时的操作行为。把两项标为关键，是这个练习的验收选择。任一缺少支持，我们都不愿接收这份实现。

`post` 虽然长得像公式，在这里仍是[需要审查的文字][shape]。`impl.Gap` 则把异常输入和取消订单保留为已知限制。若取消变成合同要求，就应写成有判据的义务，分配检查，并重新审阅计划。

## 装入仓库，验证你的读法 {#install}

只在刚才新建、尚未提交过规范的 `orders` 中执行。

```sh
{{#include ../../steps/model.sh}}
```

在地图中找四个实体、一个已知限制和 `pins: missing`。分别读两次 `inspect` 的输出，看看能否不查上面的代码就说出哪个文件负责哪条义务。

**练习**。需求方若改口说「赠送的样品不占额度」，应该先改哪里？先确认样品和采购是否仍指同一种输入。若输入含义变了，要重新审阅需求、决定和预期值。直接删掉减法会让另一个仍需扣减的订单失去保护。下一章我们把当前版本[固定下来](contracts.md#pin)。

---

**版本演化** · 本节依据 [AEL 3def830][baseline]。升级时请核对下列出处。

[handbook/overview.md:3][facets] · [handbook/authoring.md:46][shape] · [handbook/authoring.md:209][bind] · [handbook/authoring.md:244][obligations]

{{#include ../../SOURCES.md:links}}
