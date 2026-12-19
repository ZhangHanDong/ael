# 附录 A · 两次完整走查

> **定位** 把零散的命令串成两次复核。需要熟悉[场景分母](evidence.md#empty)和[运行目录](evidence.md#artifacts)。接手别人的报告时，可以从任一步向前追溯。

## 走查一　批准一笔修复后的订单 {#order}

**收到的材料**。同事说「我已经修复重复采购，报告里两项都通过了」，发来了 `fixed/report.json`。你的决定是能否接受这次修复。

```mermaid
sequenceDiagram
  accTitle: 评审人从绑定找到两项测试，对照故障和修复的记录，再在目标版本回放。
  participant R as 评审人
  participant W as 工作区
  participant E as 运行目录
  R->>W: 查原要求和绑定
  W-->>R: 首批与已买满
  R->>E: 比较 bad 与 fixed
  E-->>R: 日志和实际读数
  R->>W: 对目标版本回放
  W-->>R: 支持范围与限制
```

1. **恢复问题**。回到[总量守恒](intent.md#counterexample)，把原话化为 `4 + remaining(64, 4) = 64`。手上的报告若没有采购负责人批准的总量，请先找到原始订单。一个函数可以对错误的总量计算得很准确。
2. **找出两个检查**。按[文件契约](contracts.md#read)找到 `full.mjs`，再沿[需求绑定][bindings]找到 `pilot.mjs`。逐项核对测试名和断言。若交接里只出现了前者，先要求补充首批场景。
3. **对照故障与修复**。向同事索取 `bad` 和 `fixed` 两个完整目录。读[失败日志](revision.md#failure)，函数实得 64，期望 60。加上首批 4 条，便能推算出总量 68。修复版里，同一项断言通过，支持下一批 60 条的结论。对照[执行收据][run-origin]，确认两个测试都是本轮新执行的。
4. **回到要收货的版本**。只有 `report.json` 时，可读当时的结论。在目标检出目录回放修复版的[原始材料][run-files]。回放会核对[收据、日志内容和分类][logs]。在修复版上直接回放坏版本的报告，过期是合理结果。

**决定**。在目标版本回放修复记录通过后，接受这两个输入下的计算。若采购负责人把总量临时改成 80，需要重新确认输入及其判据。原决定里没有这个范围。

## 走查二　评审一次热更新 {#reload}

**收到的材料**。报告写着 8 / 8，客户想知道更新 A 会不会短暂改写同进程里 B 的数据。

```mermaid
sequenceDiagram
  accTitle: 先核对项目缺口，再追到同一版源码的双域实验，最后限定结论。
  participant R as 评审人
  participant W as 交付报告
  participant L as 双域实验
  R->>W: 查看整个项目
  W-->>R: 8 / 9，缺隔离观察
  R->>L: 对照同一版源码
  L-->>R: 正常与故障采样
  R->>R: 限定结论
```

1. **先查选择**。沿[项目与任务](workbench.md#two-lenses)打开[旧报告][relax-zh]。任务选中的八个场景都通过，第九个场景恰好是客户的问题。记录项目结论和源码版本。
2. **查观察时机**。沿[热更新事件](relax.md#edit)区分安装成功、拒绝修改和回滚。先看 `ran` 和 `seq`，再把[新实验][relax-lab-zh]的结果和[读数表](relax.md#watch)中的 A、B 两列比较。最后一个 B 值 173 来自观察线程结束后主动执行的加法。
3. **尝试让它漏报**。像[取消实验](tokio.md#controls)那样，先问需要触发哪条断言。[宿主代码][observer]在两个前台检查之间暂写 99，再恢复 73。后台观察抓到了它。若只交出最终读数，控制实验就失去了意义。
4. **交代边界**。按[验收结论](adoption.md#verdict)的写法记录目标、环境和限制。新的 4 / 4 单独归档。要发布，还需走[批准流程][roles]。

**决定**。在这次计数器实验的采样点，正常运行未观察到串写，反向对照能识别注入的短暂改写。没有证据排除任意两次采样之间的改写。客户若要求覆盖所有交错，当前材料仍不足。

---

**版本演化** · 本节依据 [AEL aeaf71f][baseline]。升级时请核对下列出处。

[handbook/overview.md:9][bindings] · [handbook/assurance.md:3][inventory] · [crates/ael-cli/src/evidence/history.rs:110][logs] · [ui/scripts/site/delivery/README.md:3][archive] · [ui/scripts/showcase/relax/lab/checks/domain.rs:103][observer] · [scripts/assurance/README.md:73][roles]

{{#include ../../SOURCES.md:links}}
