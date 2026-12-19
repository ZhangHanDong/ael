# Read the contract before editing

> **Use this chapter** Record a baseline in the [newly modeled repository](model.md#install) and read an edit contract. Keep the same shell. Use this procedure before changing a function or interpreting a green check.

## Keep something to compare against {#pin}

Imagine somebody deletes the most important assertion in a test and keeps the name. A lookup by name will still find the test. To notice the change, you need a record of what you accepted earlier.

The lab repository has only its initial source commit. Check that the expected values in both tests came from the order. We read `pilot.mjs` when we [observed the program](start.md#observe). Here is the other test in full.

```javascript
{{#include ../../../scripts/book/orders/full.mjs}}
```

Create the first set of pins in this temporary repository and inspect what will enter the commit.

```sh
{{#include ../../steps/baseline.sh}}
```

Expect one signature and two verifiers to be added to `.ael/ael.pins`. These represent the signature of `remaining` and the contents of the two test files. The generated `.ael/.gen/` directory should stay out of the commit. Review the specification and the entries with `git diff --cached` before committing.

```sh
{{#include ../../steps/commit.sh}}
```

Read the last line carefully. `2/2 anchors resolved` says both references to tests can be found. The following words, `tests not executed`, matter just as much. That is where this command's job ends. The [earlier manual test run](start.md#observe) does not automatically become execution evidence for this check.

## Follow one file back to the whole order {#read}

Suppose the next task says “simplify the order calculation.” Look for answers at three different levels.

```sh
{{#include ../../steps/contract.sh}}
```

1. **Who owns the file?** The contract assigns `split.mjs` to `component.orders`. The signature has a pin. Under the operation you can read the input conditions, the equation for the total and the stated limit.
2. **What gets checked nearby?** In this example **Bound tests** lists only `full.mjs`. It protects the zero result for an exhausted order. Look up `requirement.order_total` as well. The second command brings `pilot.mjs` together with the commitment about the first batch.
3. **Why keep the subtraction?** The third command follows `decision.single_total` to the rationale and the commit that introduced it. You can now explain why treating the second batch as an independent total could count the first batch twice.

```mermaid
flowchart TD
  accTitle: Find the exhausted-order test on the operation and the pilot test on the requirement.
  A["Start at split.mjs"] --> B["Operation · remaining"]
  B --> C["full.mjs"]
  A --> D["Follow the owner to the requirement"]
  D --> E["pilot.mjs"]
```

**Exercise.** Which mistake could escape if you ran only the test directly listed in the contract? Write down your prediction. We will check it when we [change just the body](revision.md#break).

## Know when to stop {#stop}

After the first spec commit, leave the specification, pins and bound verifiers for separate review during routine coding. The default comparison base is `HEAD`. When the base includes a spec, an unaccepted spec edit triggers `spec/readonly` and exit code 3. Changes to verifier content can also trigger `drift/*` diagnostics. Read the diagnostic before choosing a remedy.

If the maintainer does want to change the promise, perhaps to exclude free samples, bring the original decision, the affected IDs and the proposed change in behavior to the person who can approve it. Automatically refreshing the pins would discard the most useful point of comparison.

We can now explain why both tests exist. Next we will start from [zero observations](evidence.md#empty) and see which results count toward acceptance.

---

**Version notes** · Based on [AEL aeaf71f][baseline]. Recheck these passages after an upgrade.

[handbook/workflow.md:19][pin] · [handbook/overview.md:9][bindings] · [handbook/overview.md:29][guard] · [handbook/authoring.md:46][shape]

{{#include ../../SOURCES.md:links}}
