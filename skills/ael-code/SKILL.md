---
name: ael-code
description: Implement, fix, test or refactor code under AEL contracts while preserving active commitments and protected verifiers.
---

# Change code under AEL contracts

For questions, audits, PR reviews and proposals, leave all files untouched across skill switches, even if `.ael/` is absent or contains only scaffold files without `.k` specs.

AEL binds intent, architecture, behavior and reasoning to code and tests through typed KCL entities in `.ael/`. For reviews, follow `ael skill show understand`.

If `.ael/` is missing or has no `.k` spec yet, report the absence. Follow `ael skill show init` only if explicitly authorized to initialize. Otherwise skip steps 1 through 9. Reproduce the issue with a focused test, implement the authorized fix using source, tests and repository conventions, run project tests, report results and stop.

## Before editing

1. From the repository root, run `ael map` and `ael check </dev/null`. If the baseline exits 3 (`spec/readonly`), report pending `.ael/` edits. Write nothing until the user resolves them or confirms work may proceed with them pending. Confirmation never authorizes acceptance. Record existing findings and leave unrelated drift alone.
2. Run `ael contract <file>` before editing each path, including tests and planned files. Repeat as the patch grows. Note ownership, forbidden imports and effects, pinned signatures, pinned `@ael-label` sections and bound verifiers. Report unbound production files.
3. `ael inspect <id>` prints the entity and its direct relations. Pass `--full` (`--scope full`) for the 2-hop neighborhood and anchors. Review the rationale and rejected alternatives. For new capabilities or changed promises, also run `ael inspect --kind requirement` and `ael inspect --kind decision`.

   Read active `Change` files in `.ael/changes/*.k` (and check `ael history <id>`). A `Waiver` relaxes only its named rule within its scope. `deprecates` blocks new callers. Proposals and pending tasks grant no authority to break active commitments.

4. Read code and test assertions on both sides of each boundary. What promise could a local edit silently break? After a timeout, can the caller safely retry? Trace failure paths even when signatures stay unchanged. Unchecked commitments still apply.

For a behavioral change, read `ael assurance --json`. Match each affected claim to a property, its required scopes and a specific assertion. Look for one failure the existing verifier would miss. A resolved test name alone supplies no behavioral evidence.

Start with the user's request. Write down a concrete forbidden outcome before reading the solution. If a source register exists, run `ael assurance intent --plan <plan.json> --intents <intents.json> --require-complete` and add `--baseline <reviewed.json>` when an independent copy is available. Report omissions in either direction, including requests absent from the register. In an isolated fixture, try a change that produces the forbidden outcome. Confirm the intended assertion fails, then check the unchanged implementation. A setup failure or a timeout leaves detection unresolved.

## Implement

5. Keep `.ael/`, its pin file, pinned signatures, `@ael-label` sections and bound verifiers read-only. Never run `ael pin` here or weaken a promise to silence a failure.

   If a protected revision is needed, including changes to `code` or `forbids`, check authorization. Without it, report the conflict, IDs and smallest necessary revision, then stop. With it, switch to `ael skill show edit`. Complete verification and handoff there without resuming routine coding.

6. Reproduce the bug or pin expected behavior with a focused test first. Check `ael contract <test-file>` before adding an unbound test. Choose a file that is not pinned as a whole-file verifier. Implement the fix in the owning component.

## Verify and report

7. Compare `ael check </dev/null` against the baseline. On a noisy base, `ael check --incremental </dev/null` isolates new findings. Still report baseline counts.
8. On exit 3, undo any unintended edit you made under `.ael/`, leave intentional spec edits intact, report pending acceptance, and stop. Every acceptance route belongs to a human, including those printed by the CLI.
9. Consult `ael doc <rule>` for new findings, fix violations and recheck. AEL checks bindings deterministically but neither runs tests nor proves prose. Run affected tests with the project's runner. Report results, new findings and coverage gaps.

If the installed CLI differs, follow `ael skill show code`.

For a trusted checkout with a reviewed runner plan, use `ael assurance collect --plan <plan.json> --out <new-run>` and `ael assurance verify <new-run>`. Otherwise report the relevant test results and missing evidence separately. A skipped, filtered, stale or inconclusive observation cannot close a gap. State the verified scopes and any counterexamples, critical gaps or unplanned claims. If a previous run exists, use `ael assurance diff --from <previous> --to <new-run> --json` to report added and removed obligations and the second run’s execution and reuse counts. Keep both run directories for replay.
