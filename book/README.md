# The AEL Book

[中文](https://zhanghandong.github.io/ael/book/zh/) · [English](https://zhanghandong.github.io/ael/book/en/) · [双语入口 / Editions](https://zhanghandong.github.io/ael/book/)

**第 2 章** [AEL 如何工作，fork 增加了什么](https://zhanghandong.github.io/ael/book/zh/overview.html) · [How AEL works and what the fork adds](https://zhanghandong.github.io/ael/book/en/overview.html)

This practical guide follows one order through a real Git workspace. It covers the
AEL language, this fork's assurance commands and the Workbench. The existing
[handbook](../handbook/overview.md) remains the short reference shipped with the CLI.

下载[双语离线版](https://zhanghandong.github.io/ael/book/ael-book.zip)，解压后打开 `index.html`。
切换语言后可继续阅读同一小节。用 `/` 搜索当前语言的正文和代码。外部源码、归档报告和安装工具需要联网。

For offline reading, extract the [bilingual ZIP](https://zhanghandong.github.io/ael/book/ael-book.zip)
and open `index.html`. Diagrams and search work locally. External citations, Workbench
reports and tool downloads still require a connection.

## Build and verify

Use a clone containing the merge and its upstream parent so the checker can read
both sets of pinned sources. No separate upstream remote is required.
The [mdBook configuration](https://rust-lang.github.io/mdBook/format/configuration/general.html)
and [summary files](https://rust-lang.github.io/mdBook/format/summary.html) are separate
for each language. For a quick check of one manuscript, run `mdbook build book/zh` or
`mdbook build book/en` at the repository root. This leaves diagram source as code blocks.

For the full reading experience on macOS or Linux use mdBook 0.4.52,
mdbook-mermaid 0.16.2, Git, Bash, `zip` and the repository toolchain.
The [Pages workflow](../.github/workflows/pages.yml) pins the Linux binaries and checksums.
From a reviewed checkout, run the following at the repository root.

```sh
bun install --cwd ui --frozen-lockfile
bun run --cwd ui playwright install chromium
bun run --cwd ui build:book
```

Open `.cache/ael-book/index.html` or extract `.cache/ael-book/ael-book.zip`.
The builder checks chapter order, headings, links, source ranges, cited versions and
shared commands. It uses a temporary mdbook-mermaid installation to render the diagrams
in Chromium. Neither the renderer nor a network dependency is needed at reading time.
For the walkthrough and local Pages tests, also run

```sh
bun run --cwd ui build
cargo build --locked --release --bin ael --target-dir target
bun run --cwd ui test:book
```

The last step executes the lab in a temporary Git repository. A second temporary repository
combines the same four declarations with [ordinary bindings](anchors.k). The test
checks the faulty function with both test files unchanged. Both references resolve
while the pilot assertion fails. The test removes its temporary copies.
The reader's manual run keeps the run files.

To run that ordinary binding fixture with the upstream CLI as well, build the
upstream revision listed below in a separate checkout. Set `AEL_UPSTREAM_BIN` to
the absolute path of its trusted executable and repeat `bun run --cwd ui test:book`.
The lab reads the binding schema before choosing the chapter’s example. Version `ef0849c` uses `verified_by`. The current CLI and upstream `4601933` use `verifiers`, `code`, `gaps` and `affects`. Only the fork runs the evidence plan. The default Pages job tests the fork alone.

To test the integrated site, first export the showcase workspaces as in the Pages
workflow. Use a checkout that passes `ael check --strict`. The [merge case](en/src/overview.md#sync)
shows why a failing structural check leaves the published workspace without its inventory.
Then run

```sh
VITE_BASE_PATH=/ael/ bun run --cwd ui build:pages
bun run --cwd ui playwright test -c playwright.pages.config.ts
```

See the [review record](REVISION.md) for the scope of each edition's checks.

## Edition plan

The two manuscripts use the same slugs, section IDs, example files and lab commands.
Each chapter starts with a reader's question, explains the mechanism and ends with
a decision the reader can justify. Use the three levels of observation, explanation
and a check that could fail. Explicitly bound every claim. Plan for 12,000–18,000
Chinese characters and 7,000–11,000 English words across the core book, excluding code.
Use the range as a guide to depth. Translate the reasoning, keeping literal test names,
JSON keys and controls in their actual language.

| Parameter | Value |
| --- | --- |
| SOURCE_REPO | This checkout of ZhangHanDong/ael |
| BASELINE_COMMIT | `aeaf71fff1173b7cb91d1069d6044428726c9131` |
| UPSTREAM_COMMIT | `ef0849c288663d8b48f5d5e0448cccb51a74fe92` |
| SOURCE_ROOT | `.ael/`, `.github/`, `book/steps/`, `crates/`, `handbook/`, `schema/`, `skills/`, `scripts/`, `ui/`, the README and toolchain files |
| BOOK_SRC | `book/{zh,en}/src/` |
| OUTLINE | [中文目录](zh/src/SUMMARY.md) and [English contents](en/src/SUMMARY.md) |
| SPEC_DIR and STYLE_GUIDE | This edition plan in `book/README.md` |
| SOURCE_REGISTRY | [Sources and evidence levels](SOURCES.md) |
| PATTERN_REGISTRY | The table below assigns each idea to one chapter |

| Chapter | Concept and acceptance check |
| --- | --- |
| 1 · intent | The requested quantity includes the pilot. Show an arithmetically correct counterexample. |
| 2 · overview | Connect the upstream model to the fork's evidence workflow. Explain why both anchors resolve for a faulty implementation. |
| 3 · workbench | Distinguish a task selection from all declared cases using an archived result. |
| 4 · start | A fresh Git workspace contains executable examples and a KCL package. |
| 5 · model | Bind the requirement and the operation to two separate test files. |
| 6 · contracts | Inspect the owner, rationale, pins and static limits before editing. |
| 7 · evidence | Audit a deliberately short selection, then collect and replay a complete run. |
| 8 · revision | Show a stale run, a failing implementation, a repair and the scope of reuse. |
| 9 · agents | Choose skills, preserve the acceptance test and hand over explicit evidence. |
| 10 · tokio | Separate a pending write from an accepted prefix using a fault control. |
| 11 · relax | Compare live edits, a second observer and diagnostic differences. |
| 12 · self | Trace one gate across the Rust layers. Distinguish observations from executions. |
| 13 · adoption | Choose a project boundary, a trusted baseline and an approval process. |
| Appendices | Two end-to-end investigations, a bilingual vocabulary and a recovery table. |

Use named heading IDs for links between chapters. Keep the chapter filenames and IDs
identical across languages so a reader can switch at the same section. Cite the pinned
version. Update both editions, the source registry, examples and checks together when
the CLI changes. Never run a lab in a reader's existing repository.
