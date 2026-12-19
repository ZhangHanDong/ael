# Adopt AEL in a team

> **Use this chapter** Bring the [acceptance rule](self.md#critical) into an existing project. Use this when planning a pilot, designing a merge check or maintaining a long-lived fork. The process below is a recommendation. Project owners decide who has authority.

## Choose one costly change {#slice}

If you could protect only one place tomorrow, where would you start? Look at recent rework for an action that is expensive to undo. Consider a duplicate order, a retried write or a patch rollback. Each looks like an ordinary call until something fails and you need to know what already happened.

For the order, I would ask the buyer what must remain true when two batches appear in separate contracts. Have the buyer record that the total includes the pilot. Ask a developer for an executable example. Reviewers now have two accounts from different roles to compare.

Start by reading any existing specification in a trusted checkout. For a project without one, use `ael scan` to inspect entry points, files and imports. [Choose depth by risk][risk]. Once modeling begins, use `ael vet` to examine ownership and questionable dependencies. For an import hint, decide what relationship the components ought to have. Copying every current dependency could endorse the coupling you hope to remove.

## Give each decision an owner {#roles}

| Stage | What the person responsible should supply |
| --- | --- |
| Request | Original words, source revision, forbidden outcome and exceptions |
| Model | Stable IDs, applicability, owner and specific verifiers |
| Implementation | Change, affected contracts and execution records |
| Review | Omissions, fault controls and a bounded acceptance decision |

A small team can combine roles. For critical work, find another person who can question the original assumption. When one agent writes the specification, generates the implementation and derives expected values, all three can inherit one error. Even if all three say 68, the buyer approved 64.

## Check the right merge candidate {#merge}

```mermaid
flowchart TD
  accTitle: Combine the candidate and current target, audit, collect, replay and request review.
  A["Current target tip"] --> B["Proposed merge tree"]
  C["Candidate change"] --> B
  B --> D["Contract and plan audit"]
  D --> E["Collect and replay"]
  E --> F["Independent review"]
```

Pin the verifier. Apply the candidate to the latest target branch and follow the [merge workflow][merge] to compare the spec, pins and boundaries. Comparing only with a fork point from weeks ago can miss a constraint the target added later. Assign reviewers to the gate scripts and approval rules themselves.

Audit the plan against the original commitments before collection and replay. The default gate requires support for at least one case and no critical gaps, counterexamples or conflicts. With `--require-complete` every claim under review also needs a plan and every declared scope needs support. During collection or replay a selected check that fails to supply support can also block delivery. Even the complete gate leaves unrecorded requirements for human comparison.

On this fork, preview an upstream update with `node scripts/upstream/sync.mjs --list`. A `clean` result makes it eligible for an isolated trial. Examine the contracts, runners and documentation examples affected before adopting the change. For `review` or `conflicts`, inspect the paths and changes on both sides first.

## State what you can stand behind {#verdict}

Try reading this result aloud at a review.

> With four and 64 units already purchased, the order function returned 60 and zero respectively. The faulty version that counted the pilot twice was blocked. Both cases ran and passed again after restoration. I recommend accepting the calculation for these two cases. Contracts involving returns or changed totals still need a decision from the buyer.

Send the reviewer `$runs/fixed` and the `assurance.revision` from its `report.json` to identify the repair. For formal approval, use `ael assurance gate` as described in the [independent gate procedure][approval]. Keep a reviewed plan and trust policy under separate control outside the candidate repository. Check the producer and reviewer roles and their respective signatures. This fork's [release process][roles] also checks the intent register and checklist. If required material is missing, retain the technical finding and withhold approval.

**Exercise.** Rewrite your team's last “all tests passed” message in that form. Which sentence was hardest? If you cannot name a counterexample, revisit the [fault controls](tokio.md#controls). If you cannot name the applicable revision, revisit [replay](revision.md#stale). You can follow both paths in the [complete walkthroughs](traces.md#order).

---

**Version notes** · Based on [AEL 3def830][baseline]. Recheck these passages after an upgrade.

[handbook/onboarding.md:21][vet] · [handbook/onboarding.md:48][risk] · [handbook/workflow.md:48][merge] · [.github/workflows/ci.yml:181][reviewbase] · [handbook/assurance.md:230][approval] · [scripts/upstream/README.md:5][upstream] · [scripts/upstream/README.md:29][trial]

{{#include ../../SOURCES.md:links}}
