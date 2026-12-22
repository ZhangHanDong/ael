# Read a delivery report

[Open the report](../../?__ael_route=w/self%3Fview%3Ddelivery) and check the commit, collection time and platform under **CI self-check**. **Compare with archive** uses `cedf818` as a fixed baseline. The CI summary contains no individual observations or independent approval. When the site has no matching summary, it shows no CI verdict.

Choose **Open self-check example** for the archived macOS run at `cedf818`. **Close report** returns to the site’s own version.

## Start with the decision

Read the whole-project verdict first. A counterexample calls for reproducing the failure. Missing or outdated results call for another check. A complete run still needs a comparison with the original request and separate release approval.

In the AEL example, all 129 declared cases have support in a saved macOS run. The report still shows 29 explicit limits. For example, the language pack checks inspect dependencies and source code. Runtime downcasts still need separate evidence. Expand a requirement under **Needs attention** to see what its checks leave open. The question about blocking unsupported deliveries uses nine of those cases. Selecting a task leaves the project verdict intact.

Open **Basis and limits** for the run fingerprint and reviewer information. This example has 261 observations from 174 executions. The other 87 observations share a log with another check. Count a single test that supports two requirements only once when comparing how many tests actually ran.

## Compare two runs of one task

[Open the Tokio comparison](../../?__ael_route=w/tokio%3Fview%3Ddelivery). Both examples used the same Tokio source. The difference is which tests ran.

| Selection               | Task cases verified | Project critical gaps |
| ----------------------- | ------------------: | --------------------: |
| Original tests          |               2 / 4 |                    21 |
| With cancellation tests |               4 / 4 |                    20 |

The original tests checked write order and delayed errors. They did not observe a pending write being cancelled. Of the two added checks, only the single pending write is marked critical. The other checks what remains after a multi-call write is cancelled. See [the experiment](../tokio/) for the exact file contents and the independent fault injections.

## Compare two runs after a live edit

[Open the Relax comparison](../../?__ael_route=w/relax%3Fview%3Ddelivery). Choose **Basic checks** and then **Extended checks**. The task moves from 2 / 8 to 8 / 8 on the same checkout. The project still lacks evidence that a reload in one domain preserves another domain's static data.

Under **Fresh and inherited verdicts**, one of three passes came from an earlier run. A later fault and its rollback shared a group. Their event sequence numbers show which run exercised the restored version. See [the Chinese walkthrough](../relax/) for reproduction commands and limits.

## Follow one result

Expand a requirement to see the cases. **Check and records** shows the original property, method, verifier and observations. **Inspect in matrix** opens the same run at that requirement in **Evidence × Coverage**. The matrix also shows intent links, verification quality and approval information. The Health check page has its own separate snapshot.

## Use your own run

Run `ael serve` in the same worktree. Workspaces with obligations or a saved run open **Delivery report**. A collector writing to `.cache/assurance/<run>` or `.cache/assurance/<run>/evidence` records the latest attempt. The local reader checks the selected inputs against the checkout. It leaves toolchain checks to CLI replay. A newer pending or failed attempt withholds the old verdict.

After a second managed run, close any imported diff, refresh and expand **Since the previous delivery** to see the actual receipts. **Open evidence diff** accepts the JSON from [either comparison](../assurance/#compare-evidence). A workspace forecast lists checks to rerun or reuse. Only a completed collection records what ran. Clear **Needs attention only** to see successful and reusable checks.

For a manual review, use **Open report** with the run's `report.json`. Files up to 16 MiB are parsed locally. A file with a different plan, broken record links or inconsistent counts cannot supply a verdict.

**Add task details** lets you attach the request, changes and related requirements. A person or an agent chooses this scope. Check it against the request. Unselected requirements still affect the project.

- **Save summary** produces plain text with the task, its checks and up to five priority items across the project.
- **Save task and report** keeps the note and full snapshot together for later use. The file may contain private descriptions or paths. Review it before sharing.
- **Close report** restores the matching local run, the published summary or the plan, depending on availability. Reloading the page discards unsaved work.

The browser cannot authenticate a saved run or establish that its source matches your checkout. Follow [the self-verification steps](../self-check/) for replay and independent approval. [中文导读](../zh/) covers the same examples.
