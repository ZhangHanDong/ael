# 附录 B · 术语与排错

> **定位** 按终端里的原词查含义和下一步。没有前置要求。遇到一个陌生状态或退出码时，先确定它属于哪一层。

## 双语词表 {#words}

| 中文 | English | 采购例子里的含义 |
| --- | --- | --- |
| 意图 | Intent | 批准的 64 条包含首批 |
| 主张 | Claim | 要做出判断的需求或操作等对象 |
| 不变量 | Invariant | 在约定条件下总量始终守恒 |
| 假设 | Assumption | 总量没有调整，暂不处理退货 |
| 绑定 | Binding | 把规范对象接到文件、符号或测试 |
| 锚点 | Anchor | 例如 `split.mjs` 里的 `remaining` |
| 固定记录 | Pin | 先前审阅过的签名或验证器内容的记录 |
| 验证义务 | Obligation | 首批必须计入已购数量 |
| 范围 | Scope | `four_of_64`，只讨论先买四条的情况 |
| 验证器 | Verifier | `pilot.mjs` 里的断言 |
| 观察 | Observation | 带结果、来源和适用版本的一条记录 |
| 证据 | Evidence | 能用来支持或反驳具体主张的材料 |
| 覆盖范围 | Coverage | 哪些声明的场景得到了相应支持 |
| 声明的限制 | Declared gap | 尚未处理取消订单 |
| 回放 | Replay | 核对保存的材料，并在当前条件下重新判断 |
| 复用 | Reuse | 新采集沿用经核对仍然适用的旧结果 |

## 读一条状态 {#states}

先在 `assurance.claims` 找目标 ID，再看义务、范围、检查。检查引用的观察索引从零开始，指向 `assurance.observations`。如果结构检查已经阻止评估，可能根本没有 `assurance` 字段。

| `claims[].status` | 建议动作 |
| --- | --- |
| `unverified` | 查漏选、缺记录或旧记录过期 |
| `inconclusive` | 打开日志，检查是否真正完成了指定判断 |
| `partially_verified` | 列出哪些范围仍缺哪些检查 |
| `verified_within_scope` | 把结论限定在已声明且得到支持的范围 |
| `refuted` | 找到明确的反驳观察，复现实例 |
| `conflicting_evidence` | 对照同一检查的当前支持和反驳记录 |

`stale` 描述观察的有效性。`critical_gaps` 统计缺少支持的关键义务，未制定计划的关键主张也贡献一个缺口。`impl.Gap` 是作者主动写下的限制。三者可以同时出现。

## 排错顺序 {#recover}

```mermaid
flowchart TD
  accTitle: 先查版本和目录，再查结构、计划选择和证据有效性。
  A["发现意外结果"] --> B["版本和目录对吗"]
  B --> C["结构检查通过吗"]
  C --> D["选中了正确的检查吗"]
  D --> E["记录仍适用吗"]
```

| 现象 | 先检查 | 再做什么 |
| --- | --- | --- |
| 找不到 `assurance` 命令 | `command -v ael`，`ael doc assurance` | 核对[分支和构建](start.md#build) |
| `check` 通过，仍显示 0 / 2 | 是否只加载了声明 | [审计再采集](evidence.md#audit) |
| 退出 1 | 找出阻止验收的检查或缺口 | [读状态](reference.md#states)，保留失败目录 |
| 退出 2 | 核对参数、文件格式和输出路径 | 为每轮采集选新目录 |
| 退出 3 | 查看 `git diff` 和暂存区的规范改动 | [停止日常改动](contracts.md#stop)，交由负责人审阅 |
| 回放出现 `stale` | 比对版本、工具、构建条件和源文件 | [查看影响](revision.md#stale)后重新采集 |
| 浏览器不接受报告 | 核对工作区、计划、记录引用和文件大小 | 选择匹配工作区的 `report.json`，见[导入规则][use-report] |

退出码 0 只表明当前命令达到自己的成功条件。最稳妥的汇报，始终包括运行了什么、用的哪一版、观察到什么、还有什么没有检查。

回到[阅读路线](index.md#paths)，或查看[全部出处][register]。

---

**版本演化** · 本节依据 [AEL aeaf71f][baseline]。升级时请核对下列出处。

[handbook/authoring.md:280][status] · [handbook/assurance.md:3][inventory] · [handbook/workflow.md:3][review] · [handbook/workflow.md:19][pin] · [handbook/assurance.md:183][reuse] · [ui/scripts/site/delivery.md:34][use-report]

{{#include ../../SOURCES.md:links}}
