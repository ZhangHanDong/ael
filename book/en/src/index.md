# Preface · What earns our trust?

> **Use this chapter** Start here when a delivery report lands on your desk or you are about to delegate a change. No programming experience required.

<div class="book-mark" aria-hidden="true">THE AEL BOOK<span>English</span></div>

The purchase order says 64 memory modules.
An engineer buys four first to try them in the server.
The trial goes well. An agent drafts the next contract.
Finance checks the multiplication, the totals and the payment schedule. Everything adds up.

The warehouse receives 68 modules.

Go back to the first email. The key word was *first*.
Those four already used part of the approved quantity.
If you can make an acceptance check catch that mistake before anyone signs,
you have learned the central lesson of this book.

## What you will be able to do {#promise}

We will turn that email into a commitment, connect it to code and deliberately break the code.
Then we will replay one run directory before and after an edit in the same workspace and see why the verdict changes.

AEL stands for Agentic Engineering Language.
It records intent, architecture, behavior and reasoning in a repository's `.ael/` directory.
These relationships let you trace a file back to its promises.
[The structural checker verifies the bindings deterministically][facets].

This book uses the [fork maintained by ZhangHanDong][fork].
Its Evidence × Coverage model gives us two questions to ask.

- **Evidence.** What could I observe that would make me change my mind?
- **Coverage.** To which revision, inputs and conditions does that observation apply?

By the end, you should be able to explain to a colleague outside the project
which part you can accept, what is still missing and where to check your reasoning.

## Reading preparation {#prepare}

### What to have on hand {#needs}

A browser is enough for the case studies.
Open the [delivery report][self-en] to follow along.
The examples use archived runs, so reading them does not require executing the projects.

For the lab, you should be comfortable reading a small function and committing files with Git.
Use a macOS or Linux machine that can build the fork.
[Build the CLI](start.md#build) lists the tools and commands.
You can pick up the Rust and KCL vocabulary as you go.

### Choose a route {#paths}

**I want to understand AEL first.**

Follow [one order through the repository](overview.md#system), then see
[what the fork adds to upstream AEL](overview.md#fork).
Explain how both tests can be found while delivery remains blocked.

**I need to decide what to accept today.**

Read [the two views of a report](workbench.md#two-lenses).
Then examine [the original Tokio tests](tokio.md#question).
Once you can explain the 20 remaining critical gaps,
try writing a [bounded delivery decision](adoption.md#verdict).

**I want to try AEL on code.**

Start with the [four modules](intent.md#included), then
[build the CLI](start.md#build).
Follow chapters 4 through 9 in order.
Keep the same terminal and temporary directory while you
[verify the repair](revision.md#repair) and
[compare the registers](agents.md#baseline).

**I want an agent to make a change.**

Find the restrictions in a [file contract](contracts.md#read).
Read the [handoff example](agents.md#handoff).
Use the [two observers in Relax](relax.md#watch) to see whether
your instructions would distinguish two outcomes that look identical at first glance.

## Map of the book {#map}

```mermaid
flowchart TD
  accTitle: Read a verdict, write the contract, collect and replay, then examine a real case.
  A["I　Read a verdict"] --> B["II　Write a contract"]
  B --> C["III　Collect and replay"]
  A --> D["IV　Review real projects"]
  C --> D
```

Chapter 7 is the turning point.
Up to then you will know which tests should exist.
[Your first collection](evidence.md#collect) tells you which results you can use.
If you go straight to the cases, keep the
[bilingual glossary](reference.md#words) nearby.

## Reading diagrams, commands and citations {#notation}

| Mark | How to read it |
| --- | --- |
| Arrow | A reading path, a dependency or a sequence of observations, as described alongside the diagram |
| `requirement.order_total` | An entity ID you can give to `ael inspect` |
| `4 / 4` | A count within the declaration set named in the passage |
| **Exercise** | Make a prediction before looking at the outcome |

The end of each chapter links to specific lines in the version we studied.
The [source register][register] collects those references.
The order is a teaching example with [complete files][kit] in this edition.
Tokio, Relax and AEL itself have separate [archived runs][archive].
Sample counts, digests and paths can vary when you repeat them.

## Switching editions {#editions}

In the web edition, **中文** opens the matching page in Chinese.
Follow a section heading link before switching to keep your place.
Concepts are translated. Commands, filenames and JSON keys keep their original spelling.
If the output differs, use the [recovery table](reference.md#recover)
to check the version and working directory.

One prediction before we start.
Suppose we test only that no more modules are ordered once all 64 have been purchased.
Will that prevent the warehouse from receiving 68?

[Start with the four modules →](intent.md#included)

---

**Version notes** · Based on [AEL aeaf71f][baseline]. Recheck these passages after an upgrade.

[README.md:26][fork] · [handbook/overview.md:3][facets] · [handbook/assurance.md:3][inventory]

{{#include ../../SOURCES.md:links}}
