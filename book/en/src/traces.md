# Appendix A · Two complete walkthroughs

> **Use this chapter** Connect separate commands into two reviews. Start with the [coverage denominator](evidence.md#empty) and the [run directory](evidence.md#artifacts). When you inherit a report you can trace backward from any stage.

## Walkthrough one · Accept a repaired order {#order}

**What arrives.** A colleague says, “I fixed the duplicate purchase. Both cases passed,” and sends `fixed/report.json`. You have to decide whether to accept the repair.

```mermaid
sequenceDiagram
  accTitle: The reviewer traces two bindings, compares faulty and repaired runs and replays on the target.
  participant R as Reviewer
  participant W as Workspace
  participant E as Run files
  R->>W: Trace bindings
  W-->>R: Pilot and full
  R->>E: Compare bad and fixed
  E-->>R: Logs and values
  R->>W: Replay at target
  W-->>R: Support and limits
```

1. **Recover the question.** Return to [preserving the total](intent.md#counterexample) and translate the request into `4 + remaining(64, 4) = 64`. If the report lacks the approved quantity, find the original order. A function can calculate very accurately from the wrong total.
2. **Find both checks.** Use the [file contract](contracts.md#read) to find `full.mjs`, then follow the [requirement binding][bindings] to `pilot.mjs`. Check names and assertions. If the handoff mentions only the former, ask for the pilot case.
3. **Compare the fault with the repair.** Request both complete directories, `bad` and `fixed`. The [failure log](revision.md#failure) shows an actual 64 against an expected 60. Add the pilot of four to infer a total of 68. The same assertion passes after the repair, supporting a next batch of 60. Inspect the [receipts][run-origin] to confirm both tests ran afresh.
4. **Return to the target revision.** With only `report.json` you can read the earlier decision. Replay the [saved run files][run-files] from the repair on the target checkout. Replay checks [receipts, log contents and classification][logs]. Replaying the faulty run on the repaired checkout should yield stale evidence.

**Decision.** Accept these two inputs once the repaired run passes replay on the target revision. If the buyer changes the total to 80, revisit the inputs and criteria. That case falls outside the earlier decision.

## Walkthrough two · Review a live edit {#reload}

**What arrives.** A report says 8 / 8. The customer wants to know if updating A can briefly overwrite data in B in the same process.

```mermaid
sequenceDiagram
  accTitle: Follow the project gap to the two-domain run at the same source revision and limit the verdict.
  participant R as Reviewer
  participant W as Report
  participant L as Lab
  R->>W: Read whole project
  W-->>R: 8 / 9, isolation open
  R->>L: Match the source
  L-->>R: Normal and fault samples
  R->>R: Bound the verdict
```

1. **Check the selection.** Use the [two views](workbench.md#two-lenses) on the [earlier report][relax-en]. All eight task cases passed. The ninth case is precisely the customer's question. Record the project verdict and source revision.
2. **Check the timing.** Use [edit events](relax.md#edit) to distinguish installation, refusal and rollback. Read `ran` and `seq`, then compare the [new experiment][relax-lab-en] with the A and B columns in the [readings table](relax.md#watch). The final B value of 173 came from a deliberate increment after the observer stopped.
3. **Try to defeat the observation.** As in the [cancellation experiment](tokio.md#controls), ask which assertion must fire. The [host][observer] briefly writes 99 between foreground checks and restores 73. The background observer catches it. A handoff containing only the final readings loses the point of the control.
4. **Record the limits.** Follow the [decision format](adoption.md#verdict) to identify the target, environment and limits. Archive the new 4 / 4 separately. A release still requires [approval][roles].

**Decision.** The normal counter run showed no cross-domain writes at the sample points. The control detected the injected transient. Nothing here rules out a write between samples. If the customer requires all interleavings to be covered, the evidence is still insufficient.

---

**Version notes** · Based on [AEL aeaf71f][baseline]. Recheck these passages after an upgrade.

[handbook/overview.md:9][bindings] · [handbook/assurance.md:3][inventory] · [crates/ael-cli/src/evidence/history.rs:110][logs] · [ui/scripts/site/delivery/README.md:3][archive] · [ui/scripts/showcase/relax/lab/checks/domain.rs:103][observer] · [scripts/assurance/README.md:73][roles]

{{#include ../../SOURCES.md:links}}
