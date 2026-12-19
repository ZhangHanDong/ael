# Hand a task to an agent

> **Use this chapter** Hand the [repaired order](revision.md#repair) to another reviewer. This is the last chapter that uses the lab shell. You can also reuse the brief for a routine coding task.

## Choose the kind of work {#skills}

“Fix this” could refer to a defect in the implementation or a mistake in the requirement. When the person doing the work can choose which side to change, weakening acceptance can be the cheapest route. Decide what you are delegating first.

```sh
ael skill list
ael skill show code
```

| Your goal | Workflow to read |
| --- | --- |
| Locate an architectural boundary and assess impact | `ael skill show understand` |
| Create the first spec for a project | `ael skill show init` |
| Audit a promise or prepare an authorized revision | `ael skill show edit` |
| Implement, repair or refactor under existing contracts | `ael skill show code` |

The `show` command prints the workflow shipped with your CLI. In your own project, preview affected files with `ael skill install --dry-run`. See the [installation instructions][skills] for initial setup. After giving an agent a procedure, somebody still needs to decide who can change the terms of acceptance.

## Change a single sentence {#baseline}

The order checklist specifies which checks to select. A separate intent register preserves why they matter. The `one_order` entry names the source, revision, excerpt, assumptions, forbidden outcome and two expectations.

Read the original field. It rules out both double counting and another order after the allocation runs out.

```json
{{#include ../../../scripts/book/orders/intents.json:14}}
```

Copy the supplied register outside the candidate workspace to simulate keeping a reviewed copy. This teaching copy carries no independent reviewer's signature.

```sh
{{#include ../../steps/intent.sh}}
```

Expect both critical obligations to have matching checks. Now keep every test selection and quietly change the forbidden outcome to “The invoice is empty.” Compare the candidate register with the plan first. Then include the earlier copy. Which comparison do you expect to reject the change?

```sh
{{#include ../../steps/challenge.sh}}
```

The first comparison still passes because both checks can be found. The last command should exit 1 and report `changed · one_order`. Notice that the link count is still 2 / 2. Keeping the earlier draft exposed a change of wording. Someone still needs to compare both sentences with the buyer's request.

```mermaid
flowchart TD
  accTitle: Compare the proposed register with both the selected tests and the retained baseline.
  A["Original request"] --> B["Retained copy"]
  A --> C["Candidate register"]
  C --> D["Check test selection"]
  C --> E["Compare commitments"]
  B --> E
```

If both copies omitted the same promise from the start, the comparison cannot find it. An external reference in the register is text. The tool does not retrieve the buyer's email for you. This is a good place to spend independent review time.

## A brief someone can act on {#handoff}

Use the following in a **fresh lab copy**. Give the agent the faulty version and the two reviewed tests first.

> The approved total includes the pilot. Repair the follow-up order. Reproduce the total of 68, identify the component responsible and find the test that protects the original request. Preserve the spec, signature and bound tests. If the contract must change, report the conflict and affected IDs for review. After the repair check both four purchased and all 64 purchased. Return the observed quantities, report path and remaining gaps.

When the result comes back, check that the faulty case actually reached the intended assertion. Check that the repair preserved the other case. Finally, probe the boundary with a new question. What should happen if the fourth module is returned? A candid answer will identify the missing rule and test.

This ends the lab. Keep `$lab` for review and print its location with `printf '%s\n' "$lab"`. Run `exit` to leave the dedicated lab shell. Next we will apply the same questions to [a pending write](tokio.md#pending).

---

**Version notes** · Based on [AEL aeaf71f][baseline]. Recheck these passages after an upgrade.

[README.md:129][skills] · [skills/ael-code/SKILL.md:14][before] · [skills/ael-code/SKILL.md:28][handoff] · [handbook/assurance.md:106][intents]

{{#include ../../SOURCES.md:links}}
