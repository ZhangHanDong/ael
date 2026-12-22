# Create your first workspace

> **Use this chapter** Set up a lab where a deliberate mistake is safe. You need basic Git and shell skills and the [order scenario](intent.md#included). Start here for your first local run of this fork.

## Build the CLI {#build}

Open a new terminal on macOS or Linux. Run `bash --noprofile --norc` on its own to start a dedicated shell for the lab. This edition uses Git, Rust 1.100.1, Bun 1.4.5 and Node 26.15.0. Rust and Bun build AEL. Node runs the example. Compare the [Rust channel][rust] and [frontend tools][tools] in your checkout if the project has moved on.

Start somewhere without an existing `ael` subdirectory. If you already have this fork with the [teaching files][kit], enter its root and skip the first two lines.

```sh
git clone https://github.com/ZhangHanDong/ael.git
cd ael
bun install --cwd ui --frozen-lockfile
bun run --cwd ui build
cargo build --locked --release --bin ael --target-dir target
```

Build the Workbench first so the native CLI can use its assets. The next block changes only the environment of this shell. It puts the newly built binary ahead of other installations, disables the daemon and clears inherited Git workspace settings and the comparison base. The `set -eu` line exits this shell on unexpected errors or unset variables. A failed directory change must stop the lab before a commit in the wrong place.

```sh
{{#include ../../steps/setup.sh}}
```

Confirm that `assurance diff` lists `--from`, `--plan` and `--to` and that `Evidence and coverage` opens. Two forks can share the same version number. The reference to `aeaf71f` at the end of each chapter identifies the implementation we studied. The examples arrived with the book. Use a checkout that contains the book to build and copy them.

## Keep the experiment separate {#workspace}

Through the [register comparison](agents.md#baseline), run the shell blocks in order in the same Bash session. Stop on unexpected errors. `kit` points at the teaching files, `lab` is a fresh temporary directory and `runs` keeps the results of each collection.

```sh
{{#include ../../steps/start.sh}}
```

```mermaid
flowchart TD
  accTitle: The temporary directory holds the order repository and run records side by side.
  A["Temporary lab"] --> B["orders · Git workspace"]
  A --> C["runs · evidence"]
  B --> D["Code and .ael"]
```

The first commit holds just three JavaScript files. The author settings apply to that commit alone. Then `ael init` creates `.ael/kcl.mod` and an ignore file. Notice the decision it leaves to us. Which order do the first four units belong to? We will specify that when we [model the purchase](model.md#facets).

Keeping `runs` beside `orders` lets us save several results while comparing a single workspace. If you lose the shell variables, the simplest recovery is to return to the fork root in a new terminal, repeat the setup and create another temporary workspace.

## Meet the program under test {#observe}

Here is the whole of `split.mjs`. The JavaScript here and the KCL later are for reading. The kit contains the files.

```javascript
{{#include ../../../scripts/book/orders/split.mjs}}
```

The last line expresses the business decision. The preceding checks define acceptable inputs. Reading those lines might already convince you the answer is 60. Make the observation anyway.

```sh
{{#include ../../steps/observe.sh}}
```

The first command should print `60 0`. The second runs two tests. Look at `pilot.mjs` to see how it checks the first result.

```javascript
{{#include ../../../scripts/book/orders/pilot.mjs}}
```

The expected values 60 and 64 come straight from the agreement with the buyer. Imagine calling `remaining` to generate the expected quantity, then comparing it with its own result. The double count would appear on both sides of the assertion. Keeping an expected value derived from the request avoids that mistake.

**Checkpoint.** You can now say, “Both tests just passed.” You still lack an AEL record connecting those results to a claim and a revision. Next, tell the tool [what each test is responsible for](model.md#bind).

---

**Version notes** · Based on [AEL aeaf71f][baseline]. Recheck these passages after an upgrade.

[README.md:96][install] · [mise.toml:3][tools] · [rust-toolchain.toml:1][rust] · [handbook/overview.md:35][layout]

{{#include ../../SOURCES.md:links}}
