# Relax · Can a reload cross domains?

> **Use this chapter** Trace a live edit to the revision and domain it actually exercised. [Evidence freshness](revision.md#stale) is useful preparation. Watch the intermediate states when reviewing hot reload or incremental tests.

## When did the three passes happen? {#edit}

Relax can install edits while a Rust program is running. You save a file and see three passing tests. Would you tell a colleague that three tests passed on this change?

In the [per-test experiment][edits], `fresh_statics` and `chained_hook` passed this round. `independent` inherited its earlier pass. A fourth test, `value_is_one`, actually failed in this round. Read `ran` alongside the verdict. The value `ran=false` tells us only that the test did not execute this time. Check dependencies separately before accepting reuse.

Another case, `rollback_then_edit`, starts at `4 4`. The installed patch triggers a bounds error. Rolling back and rerunning yields `4 4`. The next valid edit gives `4 10`. Keep only the last line and you cannot even tell whether recovery took place. A fault and its rollback can share a `group`. Order the events by `seq` as well. A pass after recovery belongs to the restored version.

## Find the case with no observer {#plans}

Open the [original reload report][relax-en]. Choose **Basic checks** and then **Extended checks**. The task moves from 2 / 8 to 8 / 8. The project reaches only 8 / 9. The ninth case asks whether another live instance B can keep its static data while A installs a patch.

Open the separate [Relax Lab][relax-lab-en]. Choose **Compiler only** and then **With two live domains**. Here the count moves from 3 / 4 to 4 / 4. Both studies use Relax `0445481`. The new plan contains that isolation case and three compiler comparisons. Keep the denominator and verdict of the earlier archive intact.

```mermaid
flowchart TD
  accTitle: A separate experiment combines the missing observer with three compiler comparisons.
  A["Earlier project 8 / 9"] --> B["No observer for B"]
  B --> C["New two-domain test"]
  D["Three compiler checks"] --> E["Separate plan 4 / 4"]
  C --> E
```

## Two domains sharing code {#watch}

Create two program instances in one process, each with its own atomic counter. Let B start an observer thread. The foreground also reads both values at each stage.

| Stage | A | B |
| --- | ---: | ---: |
| Seed each instance | 11 | 73 |
| Original function adds 1 | 12 | 73 |
| Patch changes the increment to 10 | 22 | 73 |
| Call again after a type error is refused | 32 | 73 |
| New version hits a bounds error before writing | 32 | 73 |
| Host explicitly rolls back and calls again | 42 | 73 |
| Retry with an increment of 100 | 142 | 73 |
| Stop the observer and invoke B | 142 | 173 |

The last call matters. B executed the shared new code starting from its own 73. The fault occurred before a write. This leaves open whether a rollback could undo arbitrary business writes.

The archive recorded 615 samples by the last call on A. The observer reported zero mismatches when it stopped. In a separate process the control deliberately wrote 99 to B, waited for sampling and restored 73. The foreground saw 73 on either side. The background thread caught 15 anomalous reads. A single transient write caused multiple readings. The count depends on scheduling. Writes between samples can still escape.

## How closely did the compilers agree? {#diagnostic}

The type and borrow checks compared 20 small programs. Both compilers reported one `E0277` on line 3. Relax pointed at the function name in column 5 and rustc at the argument in column 10. This satisfies a requirement for agreement on code and primary line. An editor that depends on identical highlights would need another criterion. The code generation exercise compared 263 integer output rows across Relax JIT, a native rustc build and an independent BigInt calculation.

**Exercise.** Can we accept a floating-point optimization on another platform? The run used macOS ARM64 and integer inputs. Both changes fall outside the evidence. See the [reproduction procedure][lab-run] for pinning the source and saving a run. Then look at [how AEL challenges itself](self.md#critical).

---

**Version notes** · Based on [AEL 3def830][baseline]. Recheck these passages after an upgrade.

[ui/scripts/showcase/relax/README.md:5][relax-plan] · [ui/scripts/showcase/relax/README.md:23][rollback] · [ui/scripts/showcase/relax/README.md:38][edits] · [ui/scripts/showcase/relax/lab/README.md:5][lab] · [ui/scripts/showcase/relax/lab/README.md:16][domains] · [ui/scripts/showcase/relax/lab/checks/domain.rs:103][observer] · [ui/scripts/showcase/relax/lab/README.md:37][compilers]

{{#include ../../SOURCES.md:links}}
