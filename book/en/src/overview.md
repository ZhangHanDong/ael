# How AEL works and what the fork adds

> **Use this chapter** Start here if you are new to AEL. By the end, you should be able to explain why code can pass a structural check and still fail acceptance. A browser is enough.

On your first day in a repository, someone asks you to remove the subtraction in `remaining`. “We already paid for the first four modules. Aren’t we subtracting them twice?”

You need three things. Who decided that the first batch counts toward the total? Where does the code implement that decision? Which check would catch the mistake if you removed the subtraction?

## Follow one order through the repository {#system}

**AEL (Agentic Engineering Language)** records a system’s commitments as declarations that refer to one another. The team keeps them in `.ael/` and commits them alongside the code. The declarations use KCL, a typed configuration language. Each object has an ID you can look up. People, agents and continuous integration (CI) jobs can follow the same relationships.

Take the [purchase order](intent.md#included) and open [the first half of its specification][order-declaration]. Read it as four questions.

| Facet | What the order says |
| --- | --- |
| Intent · What must hold? | A `Requirement` says the first batch counts toward the approved total. [This order][order-register] specifies 64 in total and four in the first batch. The lab assumes the total stays fixed. |
| Architecture · Who owns it? | The `orders` component (`Component`) takes responsibility for the requirement and owns the relevant source files. |
| Behavior · What happens on a call? | An `Operation` gives the input conditions for `remaining` and the promise `pilot + result == total` on return. |
| Reasoning · Why this design? | A `Decision` records why there is one approved total. Giving the second batch its own total invites double counting. |

You can follow those relationships in either direction. Read the commands for now. You will run them after [creating a temporary repository](start.md#workspace). Start at `split.mjs`. The command `ael contract split.mjs` gives you its owner and restrictions. Follow the `satisfies` reference on `orders` to `requirement.order_total`, then look up `decision.single_total`. Now you can answer your colleague. The payment record tells you what you paid for. The subtraction tells you how many modules you still need.

## How upstream AEL checks a commitment {#core}

At `ef0849c`, [upstream AEL][up-core] connects declarations to a repository through `impl.Bind`. The `owns` field assigns files to a component, `code` locates the implementation and `verified_by` points to verification material. Authors can also record omissions in `unverified`. Here is a binding expressed in the [upstream schema][up-bind].

```kcl
{{#include ../../anchors.k:1:3}}
```

**For the current lab**, use the [unified binding fields][pack-bind]. Combine the old `owns` and `code` lists in `code` and name external packages with `impl.package`. Use `verifiers` for `verified_by` and `gaps` for `unverified`. A decision names [the entities it affects][pack-reasoning] in `affects`. The same total has this binding today.

```kcl
{{#include ../../anchors-current.k:1:3}}
```

Read it as “When reviewing the total, look at `pilot.mjs`.” Rename the file and the reference can break. Suppose the only assertion from the start was “the result is positive.” Both 60 and 64 would pass. The lab uses [two assertions][order-assert]. The next order must be 60 and the two batches must add up to 64. Read the assertions and try a fault they ought to catch.

The diagram shows the [logical stages][up-pipeline] of a native check. Two sources of information meet in the engine. An actual run can use cached results.

```mermaid
flowchart TD
  accTitle: KCL loads the spec, the model connects it, the index finds code and tests, and the engine checks the two together.
  A["Declarations in .ael/"] --> B["ael-kcl loads KCL"]
  B --> C["ael-model builds a graph"]
  D["Source and tests"] --> E["ael-ast indexes symbols and imports"]
  C --> F["ael-engine checks both"]
  E --> F
  F --> G["CLI and Workbench show results"]
```

Consider an [upstream regression test][up-owner] included in this merge. The `modules` component forbids a dependency on `vault`, yet the `vault` directory sits inside `modules`. When `vault/index.ts` imports its own `config.ts`, the import stays inside the component. When the neighboring `feed/index.ts`, owned by `modules`, imports `vault`, it crosses the boundary. Identifying the primary owner of the importing file puts the diagnostic in the right place.

`ael check` applies deterministic rules with no language model calls. `ael pin` can record anchored signatures, verifiers and labeled sections for later comparison. A function body can change under the same signature. `ael check` does not run the bound tests or prove the equation written in the specification.

## What this fork adds {#fork}

We call the original project, [0xff-ai/ael ef0849c][original], upstream. This book uses [ZhangHanDong/ael aeaf71f][baseline], a fork maintained separately from the original. This revision includes the upstream commit above. The fork adds **Evidence × Coverage** to the binding model so a team can declare acceptance criteria in advance and evaluate execution records later.

| Task | Already in upstream AEL | Added in this fork |
| --- | --- | --- |
| Write a spec | Entities, dependency boundaries, code and test bindings, known omissions | [Obligations and checks][fork-check] with scopes, criticality, independent review and fault detection requirements |
| Change code | `map`, `contract`, `inspect`, `history`, `check` and `diff` | `ael assurance` to check intent and selection, collect evidence, replay it and evaluate support |
| Review results | The [Workbench][up-ui] shows the system map, specs, boundaries and diagnostics | The [claim matrix][matrixlive] explains individual checks. The [delivery report][self-en] separates the task from the project. |
| Delegate to an agent | [Four skills][up-skills] for understanding, initializing, revising and coding within a spec | [Additional instructions][before] to trace the request, identify a forbidden outcome, inspect assertions and report gaps |

Both versions let you run your usual project tests. The extension preserves the relationship between a particular result and the claim it supports. To check which capabilities your executable offers, run `ael assurance --help` and look for `collect`, `verify` and `diff`. The two builds can display the same version number.

The later [evidence diff][delivery-plan] at `60a0895` matches claim, obligation, scope, verifier and method together. Replacing one case with another preserves the count. Inspect the removed commitment.

## How an observation finds its claim {#match}

Go back to the four modules. “The approved total includes the first batch” is our **claim**. To test it, we write an **obligation**. With 64 approved and four already purchased, the next order must be exactly 60. Follow the [extended binding][order-scope] into the [runner plan][order-plan] and find these values.

| Matching field | Value for this check |
| --- | --- |
| Claim `claim` | `requirement.order_total` |
| Obligation `obligation` | `include_pilot` |
| Scope `scope` | `four_of_64` |
| Verifier `verifier` | `file:pilot.mjs` |
| Method `method` | `node_test` |

These are the [five fields used to match observations][fork-key]. The spec also asks why the assertion would detect a fault. The runner [executes the whole test file][node-run], then checks the output for [a passing top-level test named `count the pilot once`][node-test]. After collection, the model checks the revision of each record. [Stale records][fork-stale] can explain yesterday’s result but cannot support today’s revision.

Look at the other check in the plan. It tests the `stop_at_zero` obligation on `operation.orders::remaining`, running `full.mjs` with the same `node_test` method. The `all_64` case asks whether we stop ordering once we have all 64. Ten thousand repetitions would still leave the partial order untested.

[The denominator][inventory] counts the declared obligation and scope pairs. Each scope needs support from every required check. When a new request comes in, ask first whether it made it into the denominator.

## One faulty line, three readings {#experiment}

Make a prediction. [Replace][order-fault] `return total - pilot` with “return zero for a full order, otherwise return the total.” Leave the signature and test files untouched. Which checks will turn red?

We used separate temporary repositories. Both upstream and the fork checked ordinary bindings. Only the fork ran the evidence plan for the [extended bindings][fork-bind]. Each run used the same calculation, two inputs and one edit.

| What you inspect | After the edit | What you can conclude |
| --- | --- | --- |
| `ael check --strict` on each build | `2/2 anchors resolved` | Both test references resolve. Read the assertions next. |
| The two tests run separately | The full order passes. For the pilot, [actual 64, expected 60][order-failure]. | You can reproduce the excess order and reject the change. |
| A fresh fork collection for two critical obligations | [1/2 scopes supported][order-outcomes], one critical gap | Identify the unsupported claim, retain the logs and check again after the repair. |

One subtlety matters here. You can see the input and assertion and recognize `4 + 64 = 68` as a counterexample. A process can also fail because a dependency failed to load. Given a failed exit alone, the [adapter’s exit rules][exit-log] yield `inconclusive`. The critical gap still blocks delivery. The [fault experiment](revision.md#failure) lets you inspect both observations.

**Reproducing the comparison.** The book tests run the fork by default. Build upstream separately and set `AEL_UPSTREAM_BIN` to its executable to include the upstream control.

## Why can passing tests leave the matrix empty? {#sync}

Now reverse the experiment. At AEL’s own merge commit `aeaf71f`, the [two tests for workspace setup][setup-checks] passed, yet `ael check --strict` reported `drift/verifier-modified`.

Look up `operation.ael_cli::setup_workspace`. It also binds [the entire `cli_e2e.rs` file][setup-file]. Upstream moved [HTTP helpers][up-http] into a shared file and the [embedded Workbench test][up-embedded] into its own test target. The setup assertions stayed the same, but the contents of the whole file no longer matched [the recorded digest][setup-pin].

That difference reaches the browser. [The engine checks structure first][setup-gate] and returns the diagnostics immediately on failure. When the [site exporter][setup-pages] requested the inventory, the response had no `assurance` field. There was no denominator to display. It would be misleading to report zero cases passed.

Before a merge, the fork’s [upstream preview][upstream] can identify protected files. Inspect the diff and the relocated tests before a maintainer decides whether to accept a new digest. This complements the order example. Test results tell you what the code did on this run. Pins alert you to changes in the basis for acceptance.

## Where to start on your project {#route}

To introduce AEL to a repository, use [`ael setup`][layout] to initialize a workspace and install agent skills. Once you have a spec, open the local Workbench with `ael serve`. Use `ael assurance --json` to read the inventory. It does not execute the plan. If no scope has support, the command exits with status 1.

**What counts as a pass?** The default assessment needs at least one supported scope. A critical gap, a refutation or conflicting evidence blocks it. Add `--require-complete` to require a plan for every claim and support for every declared scope. Both decisions depend on what you wrote down. Compare [the four Tokio checks](tokio.md#prefix) and [the two Relax plans](relax.md#plans) to see how scope affects the conclusion.

- **Get oriented.** Run `ael map` to find the components and `ael contract <file>` before editing. Use `ael inspect <id>` to unpack an unfamiliar ID and `ael history <id>` to trace changes to a commitment. To build your own model, start with [a new workspace](start.md#build).
- **Prepare for acceptance.** The following commands are subcommands of `ael assurance`. Check the source register with [`intent`][intents] and the selection with [`audit`][audit]. Use [`collect`][collect] on a reviewed plan in a trusted checkout. Give the original run directory to another person to replay with `verify` against the current workspace. Preview what needs to run again with `impact`. [`collect --reuse`][reuse] carries forward only eligible results.
- **Decide on delivery.** Compare [the task and project scopes](workbench.md#two-lenses). [In-browser compilation][fork-web] can expose gaps in the spec. An [imported report][matrix] can show saved observations. Return to the CLI for replay against the current code. When independent approval is required, use [`gate`][approval] to check the approved plan, external trust policy and both signatures.

**Exercise.** The buyer adds “We must also avoid over-ordering after returns.” Would two green cases be enough to sign off? Find out whether a return restores the available allocation, then give that case an expected value. Going back to the request can expose a missing row in an otherwise consistent checklist.

Next, open [a real delivery report](workbench.md#two-lenses) and trace the verdict to an execution record.

---

**Version notes** · This chapter compares [0xff-ai/ael ef0849c][original] with [AEL aeaf71f][baseline]. Recheck both binding schemas and command help after an upgrade. Delivery updates use `60a0895`.

[handbook/overview.md:3][up-core] · [schema/ael/impl/bind.k:111][up-bind] · [schema/ael/impl/bind.k:90][fork-check] · [crates/ael-model/src/assurance/evaluate.rs:11][fork-key]

{{#include ../../SOURCES.md:links}}
