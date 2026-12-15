---
name: ael-code
description: Implement, debug, or refactor code in a repository that uses AEL.
---

# Change code with AEL

AEL models a system and the engineering work around it in `.ael/` (written in KCL). It checks declared relationships and bindings to source code and tests deterministically with zero LLM calls. An ordinary `ael check` verifies structure. Only explicit evidence collection executes project checks. Prose still needs review.

Work from the repository root. If you find only `.ael/kcl.mod` or starter files, follow `ael skill show init` for the first model. Get authorization before creating it.

## Before editing

1. Run `ael map` and `ael check`. Locate the components involved and their shared constraints. Note and report existing failures separately from any your patch introduces. Leave unrelated drift alone.
2. Run `ael contract <file>` for each path before editing, including tests and planned files. Check ownership (`owns` globs), forbidden imports, locked signatures and `@ael-label` sections, configuration conditions, and bound verifiers. Repeat as the patch grows.
3. Follow relevant IDs with `ael inspect <id>`. Use `ael history <id>` for decisions, rejected alternatives, and active changes. Distinguish descriptive context from active commitments (checked rules like `forbids`, locks, and typed bindings; normative commitments like `Invariant`, `Constraint`, and `Requirement`). A proposal or pending task alone gives no authority to change a contract; an accepted `Change`/`Waiver` only relaxes the specific rule and scope it names.
4. Read code and tests on both sides of the boundary. Identify the promise a local edit could silently break. After a timeout, for example, can the caller safely retry? Check the failure path even when the signature stays the same. For an unowned file or missing verifier, investigate directly and report the gap.

For a behavioral change, read `ael assurance --json`. Match each affected claim to a property, its required scopes and a specific assertion. Look for one failure the existing verifier would miss. A resolved test name alone supplies no behavioral evidence.

Start with the user's request. Write down a concrete forbidden outcome before reading the solution. If a source register exists, run `ael assurance intent --plan <plan.json> --intents <intents.json> --require-complete` and add `--baseline <reviewed.json>` when an independent copy is available. Report omissions in either direction, including requests absent from the register. In an isolated fixture, try a change that produces the forbidden outcome. Confirm the intended assertion fails, then check the unchanged implementation. A setup failure or a timeout leaves detection unresolved.

## Implement and verify

5. Reproduce the bug or pin the expected behavior with a focused test before changing the implementation. You may add a new unbound test. Committed `.ael/` and existing bound verifiers are read-only during routine coding. Never change the model or tests to silence failures. Do not run `ael lock` (which updates recorded hashes in `.ael/ael.lock`).
6. If the task requires changing `.ael/` (for example, adding a production file outside existing `owns` globs), a locked signature or `@ael-label` section, or an existing bound verifier, stop. Explain the conflict, affected IDs, and smallest revision needed. Ask for explicit authorization before following `ael skill show edit`.
7. After editing, run `ael check` and execute the relevant tests with the project's runner. Compare findings with the baseline. Look up `ael doc <rule>`, fix violations in your code, and recheck.
8. Exit 3 means `.ael/` differs from the protected base without human acceptance (via `ael check --yes` or its `[y/N]` prompt). Leave it for human review. Never pass `--yes` or approve the prompt. Report the check result, tests run, any new unbound tests that could close a verifier gap, and remaining uncertainty separately.

For a trusted checkout with a reviewed runner plan, use `ael assurance collect --plan <plan.json> --out <new-run>` and `ael assurance verify <new-run>`. Otherwise report the relevant test results and missing evidence separately. A skipped, filtered, stale or inconclusive observation cannot close a gap. State the verified scopes and any counterexamples, critical gaps or unplanned claims.

Use `ael doc` for the Handbook (`overview`, `workflow`) and Reference (`rules`, `languages`, `commands`). If the installed CLI differs from this file, follow `ael skill show code` from the running CLI.
