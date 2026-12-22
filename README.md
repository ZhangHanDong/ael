<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/og-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="assets/og-light.png">
    <img alt="The AEL wordmark above the words Agentic Engineering Language, with bars in four colours labelled Intent, Architecture, Behavior, and Reasoning" src="assets/og-light.png" width="100%">
  </picture>
</p>

<h1 align="center">Agentic Engineering Language (AEL)</h1>

<p align="center">
  AEL is an open, machine-checked representation of a repository's intent, architecture, behavior, and reasoning that binds coding agents, so people and agents can work on fast-moving codebases with clarity and rigor.
</p>

<p align="center">
  <a href="#live-examples">Live examples</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#example">Example</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#trust-model">Trust model</a> ·
  <a href="https://zhanghandong.github.io/ael/book/">The AEL Book</a> ·
  <a href="https://zhanghandong.github.io/ael/docs/">Evidence × Coverage</a> ·
  <a href="https://zhanghandong.github.io/ael/?__ael_route=w/self/assurance">Workbench</a>
</p>

This [independently maintained fork](NOTICE) extends [0xff-ai/ael](https://github.com/0xff-ai/ael) with **Evidence × Coverage**. Open the [delivery report](https://zhanghandong.github.io/ael/?__ael_route=w/self%3Fview%3Ddelivery), check the commit on the CI summary when available, then choose **Open self-check example** for the archived `cedf818` task and project verdicts. Follow a case into the [evidence matrix](https://zhanghandong.github.io/ael/?__ael_route=w/self/assurance) to inspect its checks.

[中文导读](https://zhanghandong.github.io/ael/docs/zh/) · [中文交付报告](https://zhanghandong.github.io/ael/?__ael_route=w/self%3Fview%3Ddelivery%23zh) · [Tokio cancellation](https://zhanghandong.github.io/ael/docs/tokio/) · [Relax 热重载验证](ui/scripts/showcase/relax/README.md) · [Self-check experiment](https://zhanghandong.github.io/ael/docs/#experiment) · [Agent skills](https://zhanghandong.github.io/ael/docs/skills/)

**[The AEL Book](book/README.md)** · [中文阅读](https://zhanghandong.github.io/ael/book/zh/) · [Read in English](https://zhanghandong.github.io/ael/book/en/). Follow a purchase order through an executable lab, then review the Tokio, Relax and AEL self-check reports.

<a id="live-examples"></a>

---

<p align="center"><b>Live examples</b></p>

<div align="center">
<table>
  <tr>
    <td align="center" width="25%">
      <h3><a href="https://zhanghandong.github.io/ael/?__ael_route=w/sqlite">SQLite ↗</a></h3>
      <a href="https://github.com/0xff-ai/ael-examples/tree/main/sqlite/.ael">spec</a><br><br>
    </td>
    <td align="center" width="25%">
      <h3><a href="https://zhanghandong.github.io/ael/?__ael_route=w/redis">Redis ↗</a></h3>
      <a href="https://github.com/0xff-ai/ael-examples/tree/main/redis/.ael">spec</a><br><br>
    </td>
    <td align="center" width="25%">
      <h3><a href="https://zhanghandong.github.io/ael/?__ael_route=w/tokio">Tokio ↗</a></h3>
      <a href="ui/scripts/showcase/tokio/overlay.patch">spec patch</a> · <a href="ui/scripts/showcase/tokio/README.md">verify locally</a><br><br>
    </td>
    <td align="center" width="25%">
      <h3><a href="https://zhanghandong.github.io/ael/?__ael_route=w/preact">Preact ↗</a></h3>
      <a href="https://github.com/0xff-ai/ael-examples/tree/main/preact/.ael">spec</a><br><br>
    </td>
  </tr>
  <tr>
    <td colspan="4" align="center">
      <h3><a href="https://zhanghandong.github.io/ael/?__ael_route=w/relax%3Fview%3Ddelivery%23zh">Relax ↗</a></h3>
      <a href="ui/scripts/showcase/relax/overlay/system.k">spec</a> · <a href="ui/scripts/showcase/relax/README.md">verify locally</a> · <a href="https://zhanghandong.github.io/ael/docs/relax/">中文案例</a><br>
      <a href="https://zhanghandong.github.io/ael/?__ael_route=w/relax-lab%3Fview%3Ddelivery%23zh">Relax Lab ↗</a> · <a href="ui/scripts/showcase/relax/lab/README.md">two live domains and rustc comparisons</a> · <a href="https://zhanghandong.github.io/ael/docs/relax-lab/">双域隔离与编译器对照</a><br><br>
    </td>
  </tr>
</table>
</div>

---

AEL is versioned alongside the code itself, living under `.ael/`. You can think of it as a typed [KCL](https://kcl-lang.io) overlay where components, boundaries, invariants, and design decisions bind directly to code via file globs, AST symbols, `@ael-label` sections, and test verifiers.

- **Explore the system.** Open the Workbench (`ael serve`) to see the system map, forbidden dependencies, health checks, and spec side by side. Read decision history with `ael history` and review contract changes with `ael diff`.
- **Check for drift.** `ael check` compares the spec with syntax trees using zero LLM calls. It reports broken boundaries, changed signatures, missing anchors, and changes to bound tests.
- **Before an edit**, `ael contract <file>` shows your agent the rules and decisions that apply to that file.
- **Draft a spec with your agent.** `ael setup` installs guidance for drafting, revising, and working within a specification.
- **Evidence and coverage.** Declare the properties and scenarios each verifier must check. `ael check assurance --evidence run.json` reports supported cases, gaps, counterexamples and stale results against the current source tree. [Declare obligations](handbook/authoring.md#evidence-and-coverage) and [collect or replay evidence](handbook/assurance.md).

Run `mise run assurance` on a reviewed checkout to compare AEL's plan with the [checklist](scripts/assurance/expectations.json) and [source commitments](scripts/assurance/intents.json), collect evidence and replay the declared scopes. Open **Intent coverage** in the Workbench to review the 47 critical obligations and their 87 required checks. On a local server, choose **Open intents** and select `scripts/assurance/intents.json`. Pages loads the register for the self workspace. **Verification quality** and **Independent approval** show what a report establishes and what still needs review.

With a managed run under `.cache/assurance/`, `ael serve` shows the last local result and checks for changed inputs. Workspaces with obligations or a saved run open **Delivery report**. Others start on **System map**. Use [Evidence diff](handbook/assurance.md#compare-evidence) to compare recorded executions or forecast which checks need rerunning.

Use `ael assurance intent --plan scripts/assurance/plan.json --intents scripts/assurance/intents.json --require-complete` for a read-only comparison. Add `--baseline <reviewed-register>` to detect removed or rewritten commitments. The fork's release process requires a separately pinned verifier and two external signatures. [How to review and approve a run](scripts/assurance/README.md#release-with-a-separately-controlled-verifier).

<p>
  <a href="https://zhanghandong.github.io/ael/?__ael_route=w/self">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="assets/workbench-dark.png">
      <source media="(prefers-color-scheme: light)" srcset="assets/workbench-light.png">
      <img alt="AEL Workbench showing AEL's own system map, forbidden boundaries, and .ael/system.k" src="assets/workbench-light.png" width="100%">
    </picture>
  </a>
</p>

## Quick start

<a id="install"></a>

1. **Build this fork** on macOS or Linux with Rust and Bun. The pinned versions are in `rust-toolchain.toml` and `mise.toml`. From a fresh checkout, run the following commands.

   ```sh
   git clone https://github.com/ZhangHanDong/ael.git
   cd ael
   bun install --cwd ui --frozen-lockfile
   bun run --cwd ui build
   cargo install --locked --path crates/ael-cli
   ael doc assurance
   ```

   To initialize another Git repository, run the next command from that repository.

   ```sh
   ael setup
   ```

   `ael setup` scans your repository, initializes `.ael/kcl.mod`, installs the agent skills, summarizes what it found, and prints a ready-to-paste prompt for your coding agent. To run `ael check` automatically, install hooks separately with `ael hook install claude-code` or `ael hook install git-pre-commit`. For Pi, run `ael hook install pi` in the project or `ael hook install pi --global` for all sessions. Pi is opt-in and excluded from `ael hook install all`.

2. **Hand the prompt to your coding agent.** Your agent drafts `.ael/` from the codebase, reconciles it against live imports and Git history (`ael vet`), and checks it (`ael check`).

3. **Open the Workbench** to inspect the system map, forbidden boundaries, and `.ael/` specs side by side, review what was drafted, and commit `.ael/`:

   ```sh
   ael serve
   ```

> Hooks invoke `ael` from `PATH`. Run `ael doc assurance` to check which CLI they will find. [Upstream releases](https://github.com/0xff-ai/ael/releases) distribute the original project. Build this fork from source for its verification commands and delivery report.

### Syncing this fork

Run `node scripts/upstream/sync.mjs --list` at the fork root to fetch and preview upstream changes against committed HEAD. It leaves the current worktree and index alone. Follow the [sync guide](scripts/upstream/README.md) to stage a clean update in a separate worktree or inspect conflicts and protected files.

### Agent skills

Start with `ael setup`. If your CLI predates the `ael skill` command, setup installs the bundled skill automatically. Run `ael doc` for your installed version.

On builds with skill management, run `ael skill list` anywhere. Use `ael skill show understand` to explore a repository, `ael skill show init` for the first meaningful specification, `ael skill show edit` to revise or review one, and `ael skill show code` to implement changes under existing contracts. Each command prints the complete workflow shipped with your CLI.

`ael skill install` refreshes all four skills under `.agents/skills/` and also under `.claude/skills/` when the project has `CLAUDE.md` or `.claude/`. Use `--all` for both. Interactive `ael setup` prompts for skill targets; pass `--skills auto|all|none` to skip the prompt (`--non-interactive` defaults to `auto`). Hooks are managed separately.

Review changes with `ael skill install --dry-run` or `ael skill uninstall --dry-run`. Installation retires an unchanged legacy `ael` skill only after all four replacements are in place. Uninstall removes only unchanged AEL-managed project copies. Edited and externally managed files stay in place. Run `ael doctor` to find conflicts or a legacy global Claude skill that needs manual review.

<details>
<summary>Install upstream AEL with the shell installer, Homebrew or Docker</summary>

These commands install or run [upstream AEL](https://github.com/0xff-ai/ael). To use Evidence × Coverage, the delivery report and this fork's [bundled skills](skills/), build this fork using the [quick start](#install) above.

| Shell installer | [Homebrew](https://github.com/0xff-ai/homebrew-tap) | Docker |
| --- | --- | --- |
| `curl -fsSL https://ael.sh \| sh` | `brew install 0xff-ai/tap/ael` | `docker run --rm ghcr.io/0xff-ai/ael --version` |

On Windows, download `ael-x86_64-pc-windows-msvc.zip` from [upstream releases](https://github.com/0xff-ai/ael/releases).

The Docker image supports Linux on amd64 and arm64. Use `ghcr.io/0xff-ai/ael` for the latest stable release and `ghcr.io/0xff-ai/ael:next` for pre-releases. Mount only trusted repositories. The image disables the daemon and accepts Git repositories owned by any user.

**Build upstream AEL from source** (requires Rust 1.95+ and [Bun](https://bun.sh) for the embedded Workbench UI):

```sh
git clone https://github.com/0xff-ai/ael.git && cd ael
bun install --cwd ui && bun run --cwd ui build
cargo install --path crates/ael-cli
```

**Manual setup:** run `ael doc onboarding` for the manual workflow and `ael doc authoring` for risk tiers and entity sizing.

</details>

## Example

A minimal slice from [Redis's spec](https://zhanghandong.github.io/ael/?__ael_route=w/redis) in `.ael/system.k` keeps the `ae` event loop strictly below the networking layer and records why:

```kcl
import ael
import ael.impl
import ael.ref

ael.Component("event_loop") {
    title = "AE event loop"
    statement = "Portable epoll/kqueue/select reactor driving all file and timer events."
    forbids = [
        ael.Forbid(ref.component("networking")) { per = [ref.decision("threaded_io_not_execution")] }
    ]
}

ael.Component("networking") {
    title = "Networking & I/O threads"
    statement = "Owns client lifecycle, RESP parsing, reply buffering, and I/O-thread barriers."
    uses = [ael.Use(ref.component("event_loop")) { purpose = "Registers read/write callbacks on the reactor." }]
}

ael.Decision("threaded_io_not_execution") {
    title = "Threaded I/O without parallel execution"
    statement = "Use optional I/O threads only for socket reads, parsing, and reply writes behind main-loop barriers."
    rationale = "Socket syscalls dominate CPU at high connection counts; keeping command execution on the main loop preserves lock-free atomicity."
    rejected_alternatives = {
        per_thread_event_loops = "Separate loops per thread would require cross-thread command handoff and locks on the client list."
    }
    affects = [ref.component("event_loop"), ref.component("networking")]
}

impl.Bind(ref.component("event_loop")) { code = [impl.glob("src/ae*")] }
impl.Bind(ref.component("networking")) { code = [impl.glob("src/networking.c"), impl.glob("src/connection.*")] }
```

An edit in `src/ae.c` pulls in the networking layer:

```c
#include "connection.h"

int aeProcessEvents(void) {
    connClose();
    return 0;
}
```

`ael check` names the violated boundary, explains the decision behind it, and suggests a fix.

```console
$ ael check
ael check: 3 entities | 0 active changes | 1 error, 0 warnings
coverage:  3/3 public C symbols covered by component ownership or explicit anchors
[ERROR] arch/forbidden-dep  src/ae.c:1: `src/ae.c` (component.event_loop) imports `connection.h` (component.networking), which is forbidden by `component.event_loop` [per: decision.threaded_io_not_execution]
  fix: Eliminate the direct `uses`, `calls`, `reads`, `writes`, or source import into the forbidden component, routing through an allowed intermediary if needed.
  ask: Escalate if the dependency is structurally required and a `forbids` edge or `Change` waiver must be revised.
why: decision.threaded_io_not_execution — Use optional I/O threads only for socket reads, parsing, and reply writes behind main-loop barriers. Socket syscalls dominate CPU at high connection counts; keeping command execution on the main loop preserves lock-free atomicity.
Explain a rule with ael doc <rule>.
$ echo $?
1
```

<details>
<summary>What an agent sees before editing (<code>ael contract src/ae.c</code>)</summary>

```console
$ ael contract src/ae.c
# Edit contract: src/ae.c

owner `component.event_loop` (`src/ae*`) | source | boundaries enforced

## This file
No file-local bindings.

## Its component
- Must not import `component.networking` (per decision.threaded_io_not_execution)

**Decisions** `decision.threaded_io_not_execution`. See `ael history <id>`.

Expand an ID with `ael inspect <id>`. Run bound tests separately, then `ael check`.
```

</details>

Editing `.ael/` to silence the error fails too. See [Trust model](#trust-model).

## How it works

The day-to-day loop is three commands:

1. **Orient before editing:** `ael contract <file>` prints the component owner, forbidden imports, governing decisions, and verifiers for that file.
2. **Verify after editing:** `ael check` validates `.ael/` and compares it against your source ASTs deterministically.
3. **Pin and review changes:** `ael pin` updates `.ael/ael.pins` when pinned signatures or bound tests intentionally change; CI reports the differences for code owners to review.

### Spec layers

Layers import strictly downward, keeping the core small while letting any repository add domain rules without forking AEL:

```text
┌────────────────────────────────────────────────────────────────────────────┐
│  Extensions   .ael/ext/*.k                                                 │
│  Repo-local subclasses of core kinds with compile-time `check:` rules      │
└────────────────────────────────────────────────────────────────────────────┘
┌───────────────────────┐ ┌───────────────────────┐ ┌────────────────────────┐
│  Packs                │ │  Bindings             │ │  Change                │
│  packs.security       │ │  ael.impl             │ │  ael.change            │
│  Opt-in domain        │ │  Globs, AST symbols,  │ │  Multi-PR migrations,  │
│  modules in kcl.mod   │ │  labels & verifiers   │ │  deprecations, waivers │
└───────────────────────┘ └───────────────────────┘ └────────────────────────┘
┌────────────────────────────────────────────────────────────────────────────┐
│  Core   ael                                                                │
│  13 core kinds across Intent, Architecture, Behavior, and Reasoning        │
└────────────────────────────────────────────────────────────────────────────┘
┌────────────────────────────────────────────────────────────────────────────┐
│  Base   ael.base                                                           │
│  Shared fields (Documented, Entity), typed Refs, ConfigGate, and Bound     │
└────────────────────────────────────────────────────────────────────────────┘
```

| Facet | Primitives | Role |
| --- | --- | --- |
| **Intent** | `Requirement`, `Constraint`, `Invariant`, `Measure` | What the system delivers, external limits, invariants, measured bounds. |
| **Architecture** | `Component`, `Interface`, `State` | Subsystems, dependency boundaries (`uses`, `forbids`), APIs, owned state. |
| **Behavior** | `Operation`, `Flow`, `Config` | Entry points, `pre`/`post`/`errors`, runtime effects, flows, feature gates. |
| **Reasoning** | `Decision`, `Tradeoff`, `Assumption` | Why the design exists, rejected alternatives, tensions, premises. |

See `ael doc overview` for `.ael/` directory layout and multi-file subsystem splitting.

## Trust model

Once `.ael/` is committed, it is read-only. Editing `.ael/` makes `ael check` exit `3` until explicitly accepted (via `[y/N]`, `ael check --allow-spec-edit`, or `git -c ael.allowSpecEdit=true commit`). Bound tests are protected the same way: changing one fails until `ael pin` rewrites `.ael/ael.pins`, which itself requires spec acceptance.

Local acceptance is self-declared. An agent with shell access can pass `--allow-spec-edit`. Real enforcement happens in review: run `ael check --allow-spec-edit --strict` in CI against the target branch's merge base, and protect `.ael/` and `.github/` with `CODEOWNERS`. Run `ael doc workflow` for the CI setup.

## Scope and limits

`ael check` covers what is declared, bound and statically observable. `ael assurance` adds an opt-in gate for results supplied by trusted producers.

- **Execution is opt-in.** `ael check` resolves and hashes bound verifiers. `ael assurance audit` finds missing selections and mismatches with reviewed intent. `ael assurance collect` executes a reviewed local plan. `ael assurance verify` replays saved results. `ael assurance gate` requires complete coverage, an approved plan and two signatures.
- **Does not prove prose.** `statement`, `pre`, and `post` are reviewed by people and agents, not formally proved.
- **AEL pins function signatures.** Editing the body alone passes unless covered by `@ael-label` or a bound test.
- **Static imports only.** Dependencies passed dynamically at runtime are not seen.
- **Evidence has a scope.** A resolved verifier alone earns no behavioral coverage. AEL checks imported records against reviewed obligations and the current revision. Your CI must authenticate the producers, reviewers and artifacts.
- **Anything unbound is unchecked.** An invariant with no `verifiers` binding is a sentence.

## Language support

Architecture modeling (`.ael/`), file-level bindings (`impl.file`, `impl.glob`), `@ael-label` sections, and Git churn/co-change work in **any language**. Built-in language support adds static import boundaries, symbol resolution, and signature pinning:

| Language | Coverage | Notes |
| --- | --- | --- |
| **Rust** | Symbols, signatures, static imports | Macro-generated items may need file anchors |
| **TypeScript / JavaScript** | Symbols, signatures, static imports | ESM and workspace resolution |
| **C** | Symbols, signatures, static imports | Header and macro limitations |
| **Python** | Symbols, signatures, static imports | Experimental, enabled by default |
| **Go** | Symbols, signatures, static imports | Experimental, enabled by default |

Run `ael doc languages` for per-language import resolution and anchor rules.

## Documentation

- **Built-in CLI docs:** run `ael doc` for guides and full schema, rule, command, and language references.
- [Fork handbook and command reference](https://zhanghandong.github.io/ael/docs/) generated from the CLI, with [a guide to evidence](handbook/assurance.md) and [the self-verification plan](scripts/assurance/README.md).
- [Upstream documentation](https://ael.sh/docs) for the upstream release.
- **Example specs:** [0xff-ai/ael-examples](https://github.com/0xff-ai/ael-examples).

## License

Apache-2.0. See [LICENSE](LICENSE).
