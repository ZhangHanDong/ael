# Read a delivery report

[Open the report](../../?__ael_route=w/self%3Fview%3Ddelivery) and choose **Open self-check example**. The plan shows which checks the project expects. A saved run adds the results.

## Start with the decision

Read the whole-project verdict first. A counterexample calls for reproducing the failure. Missing or outdated results call for another check. A complete run still needs a comparison with the original request and separate release approval.

In the AEL example, all 112 declared cases have support in a saved Linux run. The question about blocking unsupported deliveries uses nine of those cases. Selecting a task leaves the project verdict intact. Open **Basis and limits** for the run fingerprint and reviewer information. Multiple checks can reference the same log.

## Compare two runs of one task

[Open the Tokio comparison](../../?__ael_route=w/tokio%3Fview%3Ddelivery). Both examples used the same Tokio source. The difference is which tests ran.

| Selection               | Task cases verified | Project critical gaps |
| ----------------------- | ------------------: | --------------------: |
| Original tests          |               2 / 4 |                    21 |
| With cancellation tests |               4 / 4 |                    20 |

The original tests checked write order and delayed errors. They did not observe a pending write being cancelled. Of the two added checks, only the single pending write is marked critical. The other checks what remains after a multi-call write is cancelled. See [the experiment](../tokio/) for the exact file contents and the independent fault injections.

## Follow one result

Expand a requirement to see the cases. **Check and records** shows the original property, method, verifier and observations. **Inspect in matrix** opens the same run at that requirement in **Evidence × Coverage**. The matrix also shows intent links, verification quality and approval information. The Health check page has its own separate snapshot.

## Use your own run

Open the matching workspace in your local Workbench. Select **Delivery report** and use **Open report** with the run's `report.json`. Files up to 16 MiB are parsed locally. A file with a different plan, broken record links or inconsistent counts cannot supply a verdict.

**Add task details** lets you attach the request, changes and related requirements. A person or an agent chooses this scope. Check it against the request. Unselected requirements still affect the project.

- **Save summary** produces plain text with the task, its checks and up to five priority items across the project.
- **Save task and report** keeps the note and full snapshot together for later use. The file may contain private descriptions or paths. Review it before sharing.
- **Close report** returns to the plan. Reloading the page discards unsaved work.

The browser cannot authenticate a saved run or establish that its source matches your checkout. Follow [the self-verification steps](../self-check/) for replay and independent approval. [中文导读](../zh/) covers the same examples.
