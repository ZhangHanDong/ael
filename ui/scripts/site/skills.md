# Agent skills

The CLI embeds three workflows. Each one connects an agent's task to the repository's contracts and verification obligations.

| Task                                  | Built-in skill           | How to inspect it     |
| ------------------------------------- | ------------------------ | --------------------- |
| Model a repository for the first time | [ael-init](../ael-init/) | `ael skill show init` |
| Review or revise the model            | [ael-edit](../ael-edit/) | `ael skill show edit` |
| Implement, debug or refactor          | [ael-code](../ael-code/) | `ael skill show code` |

## Install in a project

Use the CLI built from [this fork](https://github.com/ZhangHanDong/ael#quick-start) for the evidence-aware workflows. In the target repository, inspect the planned changes first.

```sh
ael skill list
ael skill install --dry-run
ael skill install
```

The default destination is `.agents/skills/`. A project with `CLAUDE.md` or `.claude/` also gets copies in `.claude/skills/`. To include both locations explicitly, run `ael skill install --all`. Run `ael doctor` to diagnose conflicting local edits.

## Walk through a behavioral change

1. Use `ael map` to find the owning component, then `ael contract <file>` to inspect its boundaries.
2. Run `ael assurance --json` to locate the affected claim. Check its property, scopes and verifier arguments. A plan without evidence may initially exit 1.
3. Use `ael check` after the edit. For an approved runner plan in a trusted checkout, [collect and replay evidence](../assurance/#collect-and-replay).
4. Describe what the evidence supports and which cases are still open. A green test can leave a requirement uncovered.

## Remove project copies

```sh
ael skill uninstall --dry-run
ael skill uninstall
```

Only unchanged, managed copies are removed. Project hooks have their own lifecycle under `ael hook`.
