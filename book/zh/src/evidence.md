# 采集第一份证据

> **定位** 把[已经固定的两项测试](contracts.md#pin)变成可回放的证据。沿用实验终端。准备评审执行计划，或发现测试数量与覆盖数字不一致时，先走完这一轮。

## 从零条观察开始 {#empty}

不提供任何外部结果，先问 AEL 手里有哪些可用证据。

```sh
{{#include ../../steps/empty.sh}}
```

这里预期 `ael assurance` 退出 1。示例中的 `|| test "$?" -eq 1` 允许这个预期结果，以便继续阅读。还要检查输出字段。出现参数错误或只读保护时，应当停下来排查。

| 字段 | 读数 | 单位 |
| --- | ---: | --- |
| `claims` | 2 | 本次要验收的主张 |
| `obligations` | 2 | 需要验证的性质 |
| `scopes` | 2 | 义务下分别命名的范围 |
| `supported_scopes` | 0 | 已得到所有必要支持的范围 |
| `critical_gaps` | 2 | 缺少支持的关键义务 |

地图上有四个实体，验收清单里却只有两项主张。这里的组件和决定提供上下文，需求与操作承担验证义务。如果一条义务有三个范围，分母就要分别计入这三个范围。某个范围要求两项检查时，两项都满足才算它通过。

## 故意漏选一次 {#audit}

现在阅读完整计划。先定位 `claim`、`obligation` 和 `scope`，再沿 `verifier` 找到 `runner` 里的文件与测试名。

```json
{{#include ../../../scripts/book/orders/plan.json}}
```

`node_test` 会运行[整个文件][node-run]，再找[指定名称的顶层通过记录][node-test]。所以「进程正常退出」还不够。跳过测试也不能交账。

`expectations.json` 是另一份清单，列出应该保留的性质和精确测试。里面的 `distinct_from` 要求第二项不能沿用第一项的测试。这里两份文件都随练习给出，真实项目应让负责验收的人独立对照原始需求审阅清单。

```sh
{{#include ../../steps/plan.sh}}
```

上面的命令只给临时副本留了第一项。下一段先做静态审计，再采集这份有意残缺的计划。**两次都应返回 1**。真实交付应在审计失败时先修正计划。这里继续执行，是为了亲眼看到漏选的代价。

```sh
{{#include ../../steps/partial.sh}}
```

审计应该指出 `full` 缺少选择。采集时 `four_of_64` 有了支持，`all_64` 仍缺证据。缺口落在不同的义务上，多执行十次首批测试也填不上。

## 补上缺的检查 {#collect}

先读过两个测试文件再运行采集。采集会执行仓库里的代码。输出目录每次都取新名字，旧材料留作比较。

```sh
{{#include ../../steps/collect.sh}}
```

预期审计匹配两个条目，完整验收得到 2 / 2，关键缺口为零。收据里的 `reusable` 指回首批测试原来执行的版本，`new` 来自本轮执行的另一项。`impl.Gap` 仍提醒我们没有检查异常输入和取消。

```mermaid
flowchart TD
  accTitle: 从零条证据开始，先采集第一项，再复核旧收据并执行第二项。
  A["未采集 0 / 2"] --> B["只选首批 1 / 2"]
  B --> C["复核旧结果"]
  C --> D["补测已买满 2 / 2"]
```

## 应该把哪个文件交给别人 {#artifacts}

```sh
{{#include ../../steps/verify.sh}}
```

最后一行打印报告的实际路径。想看结论，在对应工作区打开 `report.json`。想核对计划，读 `plan.json`。想知道哪些结果来自以前的执行，看 `receipts.json`。要回放，请保留整个目录，包括 `evidence.json`、构建信息和日志。日志可能含有机器路径，发出前需要检查。

**练习**。在 `history` 里找 `pilot`。它显示 `1/1 supporting checks`，为什么门槛仍然拒绝了它？历史列表在数当次选中的检查，验收报告在数声明的范围。第一个数字回答跑过的那项有没有支持，第二个数字把遗漏也算了进去。

现在请保留 `both` 目录。下一章[改坏实现](revision.md#break)时，我们需要它来区分「以前通过」和「现在仍然适用」。

---

**版本演化** · 本节依据 [AEL 3def830][baseline]。升级时请核对下列出处。

[handbook/assurance.md:3][inventory] · [handbook/assurance.md:67][audit] · [crates/ael-cli/src/evidence/adapter.rs:353][node-run] · [crates/ael-cli/src/evidence/adapter.rs:439][node-test] · [handbook/assurance.md:150][collect] · [handbook/assurance.md:183][reuse]

{{#include ../../SOURCES.md:links}}
