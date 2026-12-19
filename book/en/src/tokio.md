# Tokio · Can you cancel a write?

> **Use this chapter** Use file contents to decide what cancellation left behind. The [two views of a report](workbench.md#two-lenses) are enough preparation. Try this reasoning when reviewing async code, retries or a test whose name promises more than its assertions.

## Narrow the question to a call {#question}

“Can I cancel a file write?” leaves out two conditions. Did the caller request a single write or ask to write the entire buffer? How many bytes had already been accepted when cancellation happened?

Open the [Tokio report][tokio-en] and choose **Original tests**. The subject is `operation.fs::file_write` at Tokio `553cc3b`. A [local patch][overlay] revises the AEL description and bindings and adds tests. Tokio's production implementation stays the same.

One earlier test checks when an error from a previous write surfaces. The other checks ordering. The ordering test even encounters a wait. The crucial detail is that it keeps polling until the write succeeds. We want to know what happens if we abandon that wait.

## Keep the old bytes and cancel the new ones {#pending}

The test `cancel_pending_write` holds the only blocking worker. That separates two moments we want to observe, acceptance and visibility in the file.

| Action | Observation | Why it matters |
| --- | --- | --- |
| Write `OLD` | Three bytes accepted, file length still zero | Acceptance can precede the file write |
| Poll the write of `NEW` once | `Pending` | Establish the cancellation point |
| Drop the second future, release the worker and flush | Exactly `OLD` | Old bytes survive and new bytes stay out |
| Retry just once and flush | Exactly `OLDNEW` | No duplicate `NEW` after retry |

```mermaid
flowchart TD
  accTitle: Accept OLD, cancel pending NEW and flush to read OLD. Retrying once yields OLDNEW.
  A["OLD accepted"] --> B["NEW pending"]
  B --> C["Drop the future for NEW"]
  C --> D["Flush gives OLD"]
  D --> E["One retry gives OLDNEW"]
```

If you checked only the length after the first flush, three incorrect bytes could pass. Comparing the sequence checks both contents and order. The flush here makes the file observable. The experiment says nothing about durability after a power loss.

## Replace one call with a series of calls {#prefix}

Ask `write_all` to write 16 KiB plus one byte. On this pinned implementation a single `poll_write` accepts at most 16 KiB. The first chunk has been accepted when the operation waits on the last byte. Drop the outer future, release the worker and flush. The file retains the accepted 16 KiB prefix.

Both experiments observed `Pending`. In the first it belonged to a single call that had yet to accept the new input. In the second the outer operation was unfinished but an inner call had already succeeded. A retry strategy that resends the whole buffer has to account for that prefix.

## What can the two tests catch? {#controls}

Choose **With cancellation tests**. The task moves from 2 / 4 to 4 / 4. Project critical gaps move from 21 to 20. Of the two additional cases, the single pending write was marked critical. All four declared obligations now have support. The remaining 20 gaps come from 20 critical invariants with no obligations declared. [The model counts those gaps separately][count-gaps]. The next step is to define observations and scopes for those invariants.

The [fault experiment][faults] introduces four defects one at a time in isolation. A pending write leaks bytes, earlier data disappears, a retry duplicates data or the accepted prefix vanishes. Each must reach the [intended file-content assertion][challenge] in the selected test. A timeout, build error or unrelated panic would leave the test's ability to detect that defect unresolved.

**Exercise.** If you removed the last comparison after retry, which fault would most easily escape? The duplicate write. Run the controls in the [reproduction guide][tokiorecipe] to find six logs in the output directory. Next we will look at [two live program instances](relax.md#watch) to see what can escape even when the final contents look correct.

---

**Version notes** · Based on [AEL aeaf71f][baseline]. Recheck these passages after an upgrade.

[ui/scripts/showcase/tokio/README.md:3][overlay] · [ui/scripts/showcase/tokio/README.md:22][tokio-plan] · [ui/scripts/showcase/tokio/overlay.patch:143][pending] · [ui/scripts/showcase/tokio/overlay.patch:168][prefix] · [ui/scripts/showcase/tokio/challenge.mjs:91][challenge] · [ui/scripts/site/delivery.md:13][cancel]

{{#include ../../SOURCES.md:links}}
