# Four extra memory modules

> **Use this chapter** Turn a request into a claim that a counterexample could overturn. Start here before reviewing a test or writing a brief. No prerequisites.

## Does the first batch count? {#included}

Suppose the buyer says, “We have approval for 64 memory modules at 3,000 yuan each. Buy four first to test compatibility. If they work, order the rest.”

The second contract on your desk lists 64 modules. The unit price is right and the invoice adds up. Lay the two orders beside the original approval and the problem becomes visible.

| Policy | First | Next | Total | Cost in yuan |
| --- | ---: | ---: | ---: | ---: |
| Order the remainder | 4 | 60 | 64 | 192,000 |
| Copy the total into the next order | 4 | 64 | 68 | 204,000 |

You can recalculate the second row as often as you like. The extra 12,000 yuan came from using one field for two different quantities. Could an invoice checker detect the mistake if it could see only the second contract?

<div class="order-demo" data-order-demo></div>

## Look for a bad outcome first {#counterexample}

Agree on units before writing a test. Let `total` be the approved number of modules and `pilot` the number already purchased against this order. Both are safe integers with `0 ≤ pilot ≤ total`. Set returns, replacements and changes of approval aside. Now we can state an acceptance condition.

> While the approval stays fixed, the number already bought plus the number in the next batch must equal the approved total.

In symbols, `pilot + remaining(total, pilot) = total`. We want this to hold for every allowed pair. Call it **preserving the total**. That gives the buyer and the engineer a name for the same promise.

```mermaid
flowchart TD
  accTitle: Four plus sixty meets the approved total. Four plus sixty-four produces sixty-eight.
  A["64 approved"] --> B["4 bought"]
  B --> C["Buy 60"]
  B --> D["Buy 64"]
  C --> E["64 total"]
  D --> F["68 total"]
```

**Exercise.** Consider a program with a single branch. If all units have been purchased, return zero. Otherwise return the original total. Find one input where the program looks perfect and another where it fails.

`(64, 64)` gives zero. `(64, 4)` gives 64. Keep the first test. It can catch an order placed after the allocation runs out. The second test puts the system in a different state, with a purchase already made and some quantity still outstanding. The tests earn their place by ruling out different mistakes.

## Ask both questions {#two-questions}

Narrow “Is this function correct?” to one claim. For example, “With four of 64 already purchased, the next order should be 60.” A call to the function with an assertion on the result gives direct evidence for that claim. Checking the signature tells us the parameter list is still there. It leaves the return value open.

Expand the claim to “Every valid input preserves the total.” The earlier observation is still useful, but it covers one point. A next round could sample three states with nothing bought, some bought and all bought. Even with an example from each state, there are many combinations left inside each class.

The multiplication sign in **Evidence × Coverage** is a reminder to check both the method of observation and its reach. We have assigned no score to a test. Covering half the cases tells us nothing about a probability of correctness. [AEL counts declared cases][inventory]. To find a missing requirement, somebody still has to compare those declarations with the original request.

## Leave a claim the next reader can check {#claim}

We will keep two kinds of records. One is a specification of what should keep holding over time. The other records what happened on a particular revision with a particular input. [Bindings to files, symbols and tests][bindings] connect them.

Give the expected result and the open question one sentence each.

> With four and 64 units already purchased, the next orders should be 60 and zero respectively. The buyer still needs to decide how to handle returns.

Notice the word *should*. [The next chapter](overview.md#system) follows the order through AEL, from what we promise to what we can report in the past tense.

---

**Version notes** · Based on [AEL aeaf71f][baseline]. Recheck these passages after an upgrade.

[handbook/overview.md:3][facets] · [handbook/overview.md:19][limits] · [handbook/assurance.md:3][inventory]

{{#include ../../SOURCES.md:links}}
