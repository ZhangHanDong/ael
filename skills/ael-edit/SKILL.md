---
name: ael-edit
description: Review an existing AEL model, propose corrections, or make an authorized revision.
---

# Revise the AEL model

AEL models a system and the engineering work around it in `.ael/` (written in KCL). It checks declared relationships and bindings to source code and tests deterministically with zero LLM calls. An ordinary `ael check` verifies structure. Only explicit evidence collection executes project checks. Prose still needs review.

Work from the repository root. If only `.ael/kcl.mod` or starter files exist, follow `ael skill show init`. During routine coding, committed `.ael/` and bound verifiers are read-only. Never change the model or tests to silence failures.

## 1. Trace the discrepancy

Before inspecting the current model or tests, extract commitments from the original request, contract or decision. Preserve a source reference, revision, excerpt, assumptions and a concrete forbidden outcome for each. Keep uncertain interpretations and missing source material visible. When independent review is required, have another reviewer compare this inventory with the source material separately.

Run `ael map` and `ael check` before editing. Read `ael contract <file>` for affected paths. Follow IDs with `ael inspect <id>` and `ael history <id>`. Trace callers, state owners, and tests across the boundary. Read each verifier's assertions and identify what remains untested.

Is a description stale, has a design decision changed, or does the implementation break a promise? Compare intent with evidence. If the implementation breaks a promise, leave the model untouched and follow `ael skill show code`. A proposal or work item can explain a direction without changing today's contract.

For a review or proposal, leave files untouched; inspect PR changes with `ael diff --base <merge-base> HEAD` when reviewing a pull request, and report discrepancies with entity IDs, file paths, evidence, and proposed corrections. Flag uncertainty.

## 2. Make the smallest authorized revision

Focus on the relationship or guarantee whose meaning changed. Update only affected relationships, conditions, and reasons. Preserve stable IDs. On rename, retain the old ID in `aliases` and repair references. Remove a claim only when evidence shows the design intent no longer applies. A failing check alone cannot establish that.

For a migration across pull requests, use a temporary `Change` in `.ael/changes/<slug>.k` (still a model edit requiring human review). Limit any `Waiver` to a waivable rule (see `ael doc rules`), its `scope`, and `reason`, and document in the `Change` when to delete the file. Remove the file when migration ends.

When a promise changes, trace it to the original intent. Keep stable `impl.Obligation` IDs, write the observable `property`, and enumerate each required `scope` in `scopes`. Split checks with different boundaries. For each `impl.Verify` state the exact verifier, method, and the fault its assertions detect in `argument`. Leave missing verification visible. Treat dropping a scope, changing the property or removing an independent review or mutation requirement as a contract change.

## 3. Verify and report

Compare ownership and dependencies against code with `ael reconcile` (read-only). Resolve targets with `ael scan --path <file> --anchors`. Run `ael check --strict --depth` (`--strict` fails on warnings; `--depth` reports non-blocking `depth/*` modeling advisories). For new bindings or intentional changes to locked signatures, `@ael-label` sections, or verifiers, run `ael lock` only with authorization to update hashes in `.ael/ael.lock`. Review every delta and recheck. Run relevant tests separately.

Exit 3 means `.ael/` differs from the protected base without human acceptance (via `ael check --yes` or its `[y/N]` prompt). Report the check as blocked pending human review. Never pass `--yes` or approve the prompt.

Run `ael diff` for working tree changes or `ael diff --base <merge-base> HEAD` for a pull request. Reread affected contracts. Highlight weakened guarantees, lost evidence, and outstanding review.

Compare `ael assurance --json` with the intended claims. Inspect critical gaps before aggregate coverage. With a reviewed plan in a trusted checkout, collect a new run and replay it with `ael assurance verify <run>`. Describe stale inputs, unresolved assumptions and unsupported scopes explicitly.

For a source register, trace each commitment to its exact scope, verifier and test. Run `ael assurance intent --plan <plan.json> --intents <intents.json> --baseline <reviewed.json> --require-complete`. Review additions as well as removals or rewrites. If no independent baseline exists, omit that option and report the limitation. Preserve the reviewed copy. Ask its owner to decide on proposed changes. Keep execution results, successful fault detection and independent approval separate.

Use `ael doc` for the Handbook (`authoring`, `workflow`) and Reference (`schema`, `rules`, `commands`). If the installed CLI differs from this file, follow `ael skill show edit` from the running CLI.
