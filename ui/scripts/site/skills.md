# Agent skills

Choose a workflow for the task. Start with `ael-understand` to explore a project or assess a change without editing source. For a delivery review, give the agent the original request and the saved report. Ask which cases passed and which risks remain open across the project.

| Task                                  | Built-in skill                       | How to inspect it           |
| ------------------------------------- | ------------------------------------ | --------------------------- |
| Explore a system or review a change   | [ael-understand](../ael-understand/) | `ael skill show understand` |
| Model a repository for the first time | [ael-init](../ael-init/)             | `ael skill show init`       |
| Review or revise the model            | [ael-edit](../ael-edit/)             | `ael skill show edit`       |
| Implement, debug or refactor          | [ael-code](../ael-code/)             | `ael skill show code`       |

## Install in a project

Use the CLI built from [this fork](https://github.com/ZhangHanDong/ael#quick-start) for the evidence-aware workflows. In the target repository, inspect the planned changes first.

```sh
ael skill list
ael skill install --dry-run
ael skill install
```

The default destination is `.agents/skills/`. A project with `CLAUDE.md` or `.claude/` also gets copies in `.claude/skills/`. To include both locations explicitly, run `ael skill install --all`. Run `ael doctor` to diagnose conflicting local edits.

## Walk through a behavioral change

1. Record the original request and one observable violation. If the first four units belong to an order of 64, an invoice for 68 is a counterexample.
2. Use `ael map` and `ael contract <file>` to inspect boundaries. Run `ael assurance --json` to locate the affected claim and [compare commitments](../assurance/#trace-source-commitments) with `ael assurance intent`. Report requests that have no corresponding claim.
3. Check that the intended assertion detects the violation in an isolated fixture. Use `ael check` after the edit. For an approved runner plan in a trusted checkout, [collect and replay evidence](../assurance/#collect-and-replay).
4. Report what the evidence supports, which cases are still open and whether independent approval exists. A green test can leave a requirement uncovered.

## Remove project copies

```sh
ael skill uninstall --dry-run
ael skill uninstall
```

Only unchanged, managed copies are removed. Project hooks have their own lifecycle under `ael hook`.
