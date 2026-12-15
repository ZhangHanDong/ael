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
  <a href="https://zhanghandong.github.io/ael/docs/">Evidence × Coverage</a> ·
  <a href="https://zhanghandong.github.io/ael/?__ael_route=w/self/assurance">Workbench</a>
</p>

This [independently maintained fork](NOTICE) extends [0xff-ai/ael](https://github.com/0xff-ai/ael) with **Evidence × Coverage**. Trace a claim to its checks, replay a run and see which obligations are still open. [Open the claim matrix](https://zhanghandong.github.io/ael/?__ael_route=w/self/assurance) · [Explore the self-check](https://zhanghandong.github.io/ael/docs/#experiment) · [Tokio cancellation](https://zhanghandong.github.io/ael/docs/tokio/) · [Agent skills](https://zhanghandong.github.io/ael/docs/skills/) · [中文导读](https://zhanghandong.github.io/ael/docs/zh/)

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
</table>
</div>

---

AEL is versioned alongside the code itself, living under `.ael/`. You can think of it as a typed [KCL](https://kcl-lang.io) overlay where components, boundaries, invariants, and design decisions bind directly to code via file globs, AST symbols, `@ael-label` sections, and test verifiers.

- **Clear system understanding:** Inspect how a codebase is put together—its system map, forbidden boundaries, health checks, and `.ael/` specs—side by side in a live, source-bound Workbench (`ael serve`), or read decision history (`ael history`) and structured contract diffs (`ael diff`).
- **Automatic drift checks:** `ael check` verifies the spec directly against syntax trees with zero LLM calls. Whenever an edit breaks a boundary, changes a locked signature, drops an anchor, or touches a bound test, the check fails and tells you what broke and why—without letting an agent quietly edit `.ael/` to make the error go away.
- **Evidence and coverage.** Declare the properties and scenarios each verifier must check. `ael check assurance --evidence run.json` reports supported cases, gaps, counterexamples and stale results against the current source tree. [Declare obligations](handbook/authoring.md#evidence-and-coverage) and [collect or replay evidence](handbook/assurance.md).
- **Per-file rules for coding agents:** Before editing, `ael contract <file>` prints the rules and prior decisions for that file, addressing the core problem with prose Markdown docs: drift, verbosity, and the fact that prose cannot fail a build.
- **Drafted with your agent, not by hand:** `ael setup` installs three skills that guide your coding agent through drafting a specification, revising it, and working within its boundaries.

Run `mise run assurance` on a reviewed checkout to compare AEL's plan with the [checklist](scripts/assurance/expectations.json) and [source commitments](scripts/assurance/intents.json), collect evidence and replay the declared scopes. Open **Intent coverage** in the Workbench to see the 29 critical obligations and their 54 required checks. **Verification quality** and **Independent approval** show what a report establishes and what still needs review.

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

   `ael setup` scans your repository, initializes `.ael/kcl.mod`, installs the agent skills, summarizes what it found, and prints a ready-to-paste prompt for your coding agent. To run `ael check` automatically, install hooks separately with `ael hook install claude-code` or `ael hook install git-pre-commit`.

2. **Hand the prompt to your coding agent.** Your agent drafts `.ael/` from the codebase, reconciles it against live imports and Git history (`ael reconcile`), and checks it (`ael check`).

3. **Open the Workbench** to inspect the system map, forbidden boundaries, and `.ael/` specs side by side, review what was drafted, and commit `.ael/`:

   ```sh
   ael serve
   ```

> Hooks invoke `ael` from `PATH`, so install it globally rather than running through `npx`.

### Agent skills

Run `ael skill list` anywhere. Use `ael skill show init` for the first meaningful specification, `ael skill show edit` to revise or review one, and `ael skill show code` to implement changes under existing contracts. Each command prints the complete workflow shipped with your CLI.

`ael skill install` refreshes all three skills under `.agents/skills/` and also under `.claude/skills/` when the project has `CLAUDE.md` or `.claude/`. Use `--all` for both. Setup accepts `--skills auto|all|none` and defaults to `auto`. Hooks are managed separately.

Preview with `ael skill install --dry-run` or `ael skill uninstall --dry-run`. Installation retires an unchanged legacy `ael` skill only after all three replacements are in place. Uninstall removes unchanged AEL-managed project copies from both directories. Edited and externally managed files stay in place. Run `ael doctor` to find conflicts or a legacy global Claude skill that needs manual review.

<details>
<summary>Upstream distribution and manual setup</summary>

The npm package `@0xff-ai/ael` and the installer at [ael.sh](https://ael.sh) follow upstream releases. Build this fork for the features described above. The fork's CLI embeds its [three agent skills](skills/).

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
    governs = [ref.component("event_loop"), ref.component("networking")]
}

impl.Bind(ref.component("event_loop")) { owns = [impl.glob("src/ae*")] }
impl.Bind(ref.component("networking")) { owns = [impl.glob("src/networking.c"), impl.glob("src/connection.*")] }
```

An edit in `src/ae.c` pulls in the networking layer:

```c
#include "connection.h"

int aeProcessEvents(void) {
    connClose();
    return 0;
}
```

`ael check` fails immediately, naming the violated boundary, the decision behind it, and the already-rejected alternative:

```console
$ ael check
ael check: 3 entities | 0 active changes | 1 errors, 0 warnings
coverage:  3/3 public C symbols covered by component ownership or explicit anchors (100%)
  [ERROR] arch/forbidden-dep: `src/ae.c` (component.event_loop) imports `connection.h` (component.networking), which is forbidden by `component.event_loop` [per: decision.threaded_io_not_execution] (src/ae.c:1)
    decision decision.threaded_io_not_execution: Use optional I/O threads only for socket reads, parsing, and reply writes behind main-loop barriers.
      rationale: Socket syscalls dominate CPU at high connection counts; keeping command execution on the main loop preserves lock-free atomicity.
      rejected_alternatives: per_thread_event_loops: Separate loops per thread would require cross-thread command handoff and locks on the client list.
    fix_in_code: Eliminate the direct `uses`, `calls`, `reads`, `writes`, or source import into the forbidden component, routing through an allowed intermediary if needed.
    escalate_hint: Escalate if the dependency is structurally required and a `forbids` edge or `Change` waiver must be revised. Do not re-propose already-rejected alternatives: per_thread_event_loops.
    doc: ael doc arch/forbidden-dep
$ echo $?
1
```

<details>
<summary>What an agent sees before editing (<code>ael contract src/ae.c</code>)</summary>

```console
$ ael contract src/ae.c
# Edit contract: src/ae.c

owner `component.event_loop` (`src/ae*`) | source | boundaries enforced

## Must not import
- `component.networking` — declared by `component.event_loop` (per decision.threaded_io_not_execution)

## Verify after editing
No verifier covers this file or its component.

Decision: `decision.threaded_io_not_execution` (via `component.event_loop`)

History: `ael history component.event_loop`
```

</details>

Editing `.ael/` to silence the error fails too. See [Trust model](#trust-model).

## How it works

The day-to-day loop is three commands:

1. **Orient before editing:** `ael contract <file>` prints the component owner, forbidden imports, governing decisions, and verifiers for that file.
2. **Verify after editing:** `ael check` validates `.ael/` and compares it against your source ASTs deterministically.
3. **Lock and review changes:** `ael lock` updates `.ael/ael.lock` when locked signatures or bound tests intentionally change; CI reports the differences for code owners to review.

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

Once `.ael/` is committed, it is read-only. Editing `.ael/` makes `ael check` exit `3` until explicitly accepted (via `[y/N]`, `ael check --yes`, or `git -c ael.architect=true commit`). Bound tests are protected the same way: changing one fails until `ael lock` rewrites `.ael/ael.lock`, which itself requires spec acceptance.

Local acceptance is self-declared—an agent with shell access can pass `--yes`. Real enforcement happens in review: run `ael check --yes --strict` in CI against the target branch's merge base, and protect `.ael/` and `.github/` with `CODEOWNERS`. Run `ael doc workflow` for the CI setup.

## Scope and limits

`ael check` covers what is declared, bound and statically observable. `ael assurance` adds an opt-in gate for results supplied by trusted producers.

- **Execution is opt-in.** `ael check` resolves and hashes bound verifiers. `ael assurance audit` finds missing selections and mismatches with reviewed intent. `ael assurance collect` executes a reviewed local plan. `ael assurance verify` replays saved results. `ael assurance gate` requires complete coverage, an approved plan and two signatures.
- **Does not prove prose.** `statement`, `pre`, and `post` are reviewed by people and agents, not formally proved.
- **Locks signatures, not bodies.** Editing a locked function's body passes unless covered by `@ael-label` or a bound test.
- **Static imports only.** Dependencies passed dynamically at runtime are not seen.
- **Evidence has a scope.** A resolved verifier alone earns no behavioral coverage. AEL checks imported records against reviewed obligations and the current revision. Your CI must authenticate the producers, reviewers and artifacts.

## Language support

Architecture modeling (`.ael/`), file-level bindings (`impl.file`, `impl.glob`), `@ael-label` sections, and Git churn/co-change work in **any language**. Built-in language support adds static import boundaries, symbol resolution, and signature locking:

| Language | Enforcement maturity |
| --- | --- |
| **Rust** | Battle-tested |
| **TypeScript / JavaScript** | Battle-tested (ESM/TS) |
| **C** | Usable (with header caveats) |
| **Python** | Experimental |
| **Go** | Experimental |

Run `ael doc languages` for per-language import resolution and anchor rules.

## Documentation

- **Built-in CLI docs:** run `ael doc` for guides and full schema, rule, command, and language references.
- [Fork handbook and command reference](https://zhanghandong.github.io/ael/docs/) generated from the CLI, with [a guide to evidence](handbook/assurance.md) and [the self-verification plan](scripts/assurance/README.md).
- [Upstream documentation](https://ael.sh/docs) for the upstream release.
- **Example specs:** [0xff-ai/ael-examples](https://github.com/0xff-ai/ael-examples).

## License

Apache-2.0. See [LICENSE](LICENSE).
