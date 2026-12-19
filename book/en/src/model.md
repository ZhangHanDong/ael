# Model a decision in four facets

> **Use this chapter** Model one function in the [temporary repository](start.md#workspace). Keep the terminal from the previous chapter. Use these four questions when deciding how much specification a small change needs.

## Begin with four questions {#facets}

Three months from now, somebody adds a button for a follow-up order. They see `total - pilot` and suspect the first batch is being deducted twice. A comment can describe the subtraction. To decide whether to change it they need to know who asked for it, which component is responsible, what callers can expect and why the design took this shape.

AEL represents those objects in KCL. Read a name in parentheses as an identifier and the fields in braces as its description. `ref` refers to an object by ID. Here is `order.k` in order, split only at blank lines.

```kcl
{{#include ../../../scripts/book/orders/order.k:1:17}}
```

**Intent** lives in a `Requirement`. The pilot counts toward the approved total. **Architecture** assigns the requirement to the `orders` component through `satisfies`. The following `impl.Bind` connects to the repository. Its `owns` assigns files matching `*.mjs` at the root to this component. A larger project can also [constrain dependency directions][component].

```kcl
{{#include ../../../scripts/book/orders/order.k:19:32}}
```

**Behavior** lives in an `Operation`. Read the operation name together with its component. Its full ID is `operation.orders::remaining`. The `pre` field describes assumptions about inputs, while `post` records the promise on return. **Reasoning** lives in a `Decision`. It preserves the reason to avoid a second independent total for the next maintainer, who might otherwise miss the risk of double counting.

```mermaid
flowchart TD
  accTitle: The approved total motivates the design implemented by the remaining operation.
  R["Pilot counts toward total"] --> C["orders is responsible"]
  R --> D["Keep one total"]
  D --> C
  C --> O["remaining computes the balance"]
```

The diagram reads from the requirement toward the implementation. In the code, `satisfies` goes from the component back to the requirement. Both readings answer the same question about responsibility.

## One implementation, two observations {#bind}

```kcl
{{#include ../../../scripts/book/orders/order.k:34:60}}
```

Follow the first binding. `include_pilot` is an obligation. Its `property` tells us what we expect to see under which conditions. The scope gets the name `four_of_64`. Inside `requires`, the `verifier` points to a test file, the `method` selects a way to run it and the `argument` explains why that assertion is relevant.

Now read the second binding. `code` locates a function symbol. The test file changes to `full.mjs`. The first case protects the buyer's requirement. The second protects the operation when the allocation is exhausted. Marking both critical is a decision made for this lab. We would decline the implementation if either lacked support.

Although `post` looks like a formula, it is [prose for review][shape]. The `impl.Gap` names invalid inputs and cancelled orders as known limits. If cancellation becomes a contractual requirement, give it an obligation with an observable condition, assign a check and review the plan again.

## Install the model and check your reading {#install}

Run this only in the new `orders` repository where no specification has been committed yet.

```sh
{{#include ../../steps/model.sh}}
```

Look for four entities, one stated gap and `pins: missing` on the map. Read the two `inspect` results. Can you now name the file responsible for each obligation without looking back at the code?

**Exercise.** The buyer now says, “Free samples do not count against the order.” Where would you start? Find out whether samples and purchases are still the same input. If the meaning changed, review the requirement, decision and expected values together. Deleting the subtraction could break another order in which the pilot really was paid for. Next, [record the baseline](contracts.md#pin).

---

**Version notes** · Based on [AEL 3def830][baseline]. Recheck these passages after an upgrade.

[handbook/overview.md:3][facets] · [handbook/authoring.md:46][shape] · [handbook/authoring.md:209][bind] · [handbook/authoring.md:244][obligations]

{{#include ../../SOURCES.md:links}}
