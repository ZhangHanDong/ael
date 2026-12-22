# How AEL checks itself

> **Use this chapter** Trace one critical acceptance rule through AEL itself. After [selection and execution](evidence.md#audit), use this chapter to review the verifier. Run the following commands back at the root of the AEL fork.

## Ask AEL where its checks happen {#pipeline}

```sh
ael map
ael inspect flow.check_pipeline
ael inspect invariant.scoped_evidence_gate
```

The first detailed result gives four logical stages. Use them to locate a question before tracing the CLI entry point line by line. For example, how can a component exist while a test symbol fails to resolve? The earlier stages deal with objects in the specification. The later stages also need evidence in the actual repository.

```mermaid
flowchart TD
  accTitle: Load the workspace, check the graph, index source and run the structural check.
  A["ael_kcl · Load workspace"] --> B["ael_model · Check graph"]
  B --> C["ael_ast · Index source"]
  C --> D["ael_engine · Run checks"]
```

This is the logical sequence in the spec. Actual execution handles protection first and can reuse cached stages or read source concurrently. The result here is structural. Follow the second ID to examine the rule for sufficient behavioral evidence.

[Three layers][protocol] divide the work of an assurance decision. Follow an old observation down the list to see where it can lose its force.

1. The CLI's `collect_and_replay_evidence` executes the plan, saves logs and receipts and checks the material on replay. It can catch a log that fails its digest check.
2. The engine's `assess_workspace` checks the repository, then derives a revision from workspace and execution inputs. A change to a function body matters here.
3. The model's `assess_claims` matches observations by claim, obligation, scope, verifier and method, retains counterevidence and decides which cases have support. This explains why a pass elsewhere cannot fill a gap here.

Revisit the [shared records in the report](workbench.md#drill). Several checks using one execution in a collection are `shared`. A new collection carrying forward a receipt is `reused`. Keeping the execution origin in both cases lets you tell what actually ran this time.

## Can 100 successes outweigh one omission? {#critical}

The invariant `invariant.scoped_evidence_gate` requires a matching current observation to support a declaration. Find the `admission` obligation and its `critical_and_full_coverage` scope. It requires two different checks. Find `a_single_critical_gap_blocks_delivery_despite_many_supported_cases` and predict how it constructs its input.

The [actual test][hundred] creates 100 ordinary scopes, supplies support for every one and leaves one critical case unsupported. It asserts four things together.

| Field under test | Expected |
| --- | ---: |
| `scopes` | 101 |
| `supported_scopes` | 100 |
| `critical_gaps` | 1 |
| `passed` | `false` |

Imagine a maintainer deciding to accept anything above 95% coverage. The first three assertions could still hold. The last would fail. Under the [same obligation][admission], find [`a_missing_plan_is_counted_separately_and_safety_always_blocks`][no-plan]. An unplanned safety invariant stays outside the scope denominator. It contributes a critical gap separately and still blocks delivery.

## Who checks the choice of tests? {#inventory}

Run `ael check --strict` in the repository first. If you checked out the source reference commit `aeaf71f`, expect a [changed verifier file](overview.md#sync). Review the diff. Run the following commands on a revision that passes the structural check. They compare declarations without executing the tests in the plan.

```sh
ael assurance audit --plan scripts/assurance/plan.json \
  --expect scripts/assurance/expectations.json --require-complete
ael assurance intent --plan scripts/assurance/plan.json \
  --intents scripts/assurance/intents.json --require-complete
```

The first checklist preserves 14 test selections. Three lie outside the critical obligations. In the [self-check example][archive], the register links 66 checks to 32 critical obligations under 21 claims. The book's original baseline linked 60 checks. The inventories overlap and guard against different omissions.

Notice the `RepeatedSelection` warning (`repeated_selection` in JSON) on `operation.ael_wasm::compile_bundle`. [Node invokes Vitest][wasm-run] to run one [browser WASI compiler test][wasm-test] that checks both bundle parsing and the initial absence of evidence. Read its assertions to see whether each can fail separately. The checklist also calls for a different test on a separate two-scope fixture.

A [control script][control] rewrites forbidden outcomes, substitutes test names and removes links in batches from disposable copies. It demands an individual diagnostic for every affected entry. This measures omission detection in the register. To find out whether a test notices faulty code, challenge the assertion itself as in the [four Tokio faults](tokio.md#controls).

At `60a0895`, six cases cover [four invariant boundaries][delivery-bounds]. HTTP tests check both workspace isolation and every local control route. Including the [delivery checks][delivery-claims], the plan has 144 cases and 25 declared limits. Check actual execution separately.

## When two programs agree {#replay}

On a reviewed checkout with the required tools, [`mise run assurance`][self] executes project code and leaves a replayable run. CI also replays one collection using the candidate and a separately pinned reference binary. It compares the entire unsigned results byte for byte. This can expose differences between the programs. A mistake they inherited together could still escape.

**Exercise.** Can the reference binary sign on behalf of the release owner? [Formal approval][roles] still requires separately controlled inputs, roles and signatures. Next we put these conditions into [a team's merge process](adoption.md#merge).

---

**Version notes** · Based on [AEL aeaf71f][baseline]. Recheck these passages after an upgrade. Delivery updates use `60a0895`.

[.ael/engine/engine.k:134][pipeline] · [.ael/assurance/protocol.k:5][invariant] · [.ael/assurance/protocol.k:50][admission] · [crates/ael-model/tests/assurance.rs:312][hundred] · [scripts/assurance/README.md:28][checklist] · [scripts/assurance/README.md:41][control] · [.github/workflows/ci.yml:197][ci]

{{#include ../../SOURCES.md:links}}
