# Evidence and coverage

A verifier can resolve to a real test and still check the wrong behavior. For example, a test that confirms the order of two writes never observes cancellation. To check a pending write, observe `Pending`, drop the future, flush previously accepted data and compare the resulting bytes. Keep the case for a multi-call `write_all` separate because an earlier call may already have accepted a prefix.

## Read the inventory

`ael assurance --json`, also available as `ael check assurance --json`, runs the structural gate first. It never executes a runner plan. A blocked check has no `assurance` field. Otherwise read `assurance.claims`, following a claim through its obligations, scopes, checks and observation indices. Each index refers to `assurance.observations`. An initial run without observations exits 1.

The coverage denominator is the declared set of obligation and scope pairs. Each pair needs all its checks. A critical claim without obligations contributes one gap. Once planned, each unsupported critical obligation contributes one gap, even when several of its scopes fail. Changing the plan can change the denominator. Neither a scope ratio nor a count of test runs is a probability of correctness.

The default gate requires at least one supported scope, no critical gaps, no refuted scopes and no conflicting evidence. Safety and security invariants always count as critical. `--require-complete` additionally requires a plan for every claim and support for every scope. Collection and replay also fail if a selected runner cannot produce supporting evidence. An inconclusive run leaves a gap. A counterexample needs a specific observation that refutes the property.

## Declare what should fail

For a package called `counter` with an integration test in `tests/cap.rs`, a minimal spec can include this binding.

```kcl
import ael
import ael.impl
import ael.ref

ael.Requirement("limit") {
    title = "Admission limit"
    statement = "At most eight admissions can be active."
}
impl.Bind(ref.requirement("limit")) {
    obligations = [
        impl.Obligation("cap") {
            property = "The ninth admission is rejected while eight are active."
            scopes = ["saturated"]
            critical = True
            requires = [impl.Verify {
                method = "cargo_test"
                verifier = impl.symbol("rejects_ninth", file = "tests/cap.rs")
                argument = "Hold eight admissions and assert that the next request is refused."
            }]
        }
    ]
}
```

Use `ael doc authoring` for locking and review. Keep missing cases visible. For example, this test alone leaves concurrent admission, cancellation and configuration changes open.

## Run a reviewed plan

The plan selects checks already declared in the spec. Save the following as `plan.json`.

```json
{
  "version": 1,
  "inputs": ["Cargo.toml"],
  "checks": [{
    "claim": "requirement.limit",
    "obligation": "cap",
    "scope": "saturated",
    "verifier": "symbol:tests/cap.rs#rejects_ninth",
    "runner": {
      "tool": "cargo_test",
      "package": "counter",
      "target": "test:cap",
      "test": "rejects_ninth"
    }
  }]
}
```

### Audit the selection before running it

Compare the plan with the declarations and a separately reviewed record of intent. Keep the checklist independent of plan generation. A checklist can preserve a commitment even if someone deletes both the declaration and its test selection. For the admission example, save this as `expectations.json`.

```json
{
  "version": 1,
  "expectations": [{
    "id": "ninth_admission",
    "claim": "requirement.limit",
    "obligation": "cap",
    "scope": "saturated",
    "property": "The ninth admission is rejected while eight are active.",
    "critical": true,
    "method": "cargo_test",
    "verifier": "symbol:tests/cap.rs#rejects_ninth",
    "test": "rejects_ninth"
  }]
}
```

```sh
ael assurance audit --plan plan.json --expect expectations.json --require-complete --json
```

The audit reads the spec, source bindings and plan without probing Cargo or starting a test. It reports declared and selected checks separately from matched expectations. Empty obligations and missing selections block critical cases and produce warnings for other cases. `--require-complete` makes every such gap an error. An empty `checks` array is useful for enumerating omissions during audit. Collection requires at least one check.

Each expectation needs a unique `id` and the exact `claim`, `obligation`, `scope`, `property`, `method` and `verifier`. Optional fields add restrictions.

| Field | Condition |
| --- | --- |
| `test` | Exact test name, harness or fuzz target. |
| `critical`, `independent_review` | A value of `true` preserves the corresponding requirement. |
| `mutations` | Each named fault must still be required by the verifier. |
| `extra` | Each entry must equal the corresponding JSON value on the entity, for example `{"cancel_safe":"yes"}`. |
| `distinct_from` | References to other expectation IDs that must select different bound tests. Node tests can have distinct titles in one file. |

Unmet expectations always block. Without `--expect`, the audit can flag a repeated selector within a claim or a missing verifier but cannot detect the removal of an entire commitment. With `--claim ID`, all expectations must concern that claim. A repeated selector is advisory unless the checklist requires distinct tests. Multiple assertions in one execution can be useful. Inspect them to decide whether each case really exercises the stated behavior. A matching string or a green audit supplies no runtime evidence.

### Trace source commitments

Start from the original request before looking at the implementation. Record a stable reference, its revision, an excerpt and one observable outcome that must never happen. Have a reviewer compare that inventory with the proposed model. Keep the reviewed copy outside the candidate checkout. AEL can detect the disappearance of a recorded promise. It cannot infer a promise omitted from both inventories.

For example, this register ties the admission limit to the earlier plan.

```json
{
  "version": 1,
  "commitments": [{
    "id": "capacity",
    "source": {
      "reference": "admission-contract",
      "revision": "v1",
      "excerpt": "At most eight active workers."
    },
    "assumptions": ["A worker holds its slot until release."],
    "forbidden_outcome": "A ninth worker enters before any slot is released.",
    "expectations": [{
      "id": "ninth_admission",
      "claim": "requirement.limit",
      "obligation": "cap",
      "scope": "saturated",
      "property": "The ninth admission is rejected while eight are active.",
      "critical": true,
      "method": "cargo_test",
      "verifier": "symbol:tests/cap.rs#rejects_ninth",
      "test": "rejects_ninth"
    }]
  }]
}
```

```sh
ael assurance intent --plan plan.json --intents intents.json --require-complete --json
ael assurance intent --plan plan.json --intents intents.json --baseline "$REVIEWED_REGISTER" --require-complete
```

Every commitment needs at least one expectation. Commitment IDs and expectation IDs are each globally unique within the file. Use the same fields as the checklist. For an AEL claim as the source, also set `source.claim` to the claim ID, `source.excerpt` to its statement and `assumptions` to its ordered assumption IDs. This pins both the source statement and the assumption list. An external reference remains text for the reviewer to check. AEL does not fetch it.

The command checks both directions. Each explicit expectation must match. Each critical obligation needs links for **every check in every scope**, including its exact test when named, critical flag, required mutations and review policy. One missing link leaves that obligation open. `--require-complete` also enforces the ordinary complete plan audit. The JSON separates missing links, source mismatches, baseline changes and plan findings.

With `--baseline`, removing or rewriting a commitment fails even if all selected tests still match. Adding a commitment appears as `added`. Sort order of commitments and expectations does not matter. Review all differences, including additions, before promoting a baseline. No approval is inferred from an ordinary comparison. A human-approved revision of an old promise requires a separately reviewed baseline.

### Collect and replay

Run collection only in a trusted checkout. Cargo builds, procedural macros, tests and Node files can execute project code. Use a fresh output directory under an existing private parent outside the indexed inputs.

```sh
runs=$(mktemp -d)
ael assurance collect --plan plan.json --out "$runs/first" --json
ael assurance verify "$runs/first" --json
ael assurance history "$runs" --json
```

The run stores the selected plan, build context, initial inventory, content-addressed logs, per-check receipts, the final report and the evidence bundle. Logs may contain machine paths or test output. Review them before sharing. A missing `evidence.json` means publication did not finish. Replay checks the BLAKE3 log names, selected commands, tool-specific results and execution receipts, then evaluates the records against the current checkout. It probes tool versions without rerunning tests. History validates saved observations without deciding whether the current checkout passes.

Use `ael assurance --evidence-schema` for the separate raw bundle format. `--evidence` trusts the producer-supplied claims about artifacts and identities. Use signed replay when those claims need authentication.

## Runner contracts

The `tool` selects an adapter. Its method must match the declared `impl.Verify`. Runner fields are JSON data. There is no shell-command field.

Run package-based Cargo plans at the Cargo workspace root. AEL uses offline Cargo metadata to match a bound verifier to its package and includes all member manifests in the build fingerprint. A dependency appearing in another package's compiler output cannot supply its Clippy result.

| Tool | Required runner fields | Observation boundary |
| --- | --- | --- |
| `cargo_test` | `package`, `target`, `test` | One exact libtest success from the bound target or conventional Rust module. Use `lib`, `bin:NAME` or `test:NAME`. Optional `features` is an array. Optional `kind` selects the declared `unit_test` or `integration_test` method with a matching target. |
| `cargo_clippy` | `package`, `manifest` | Bind `impl.file` to the package manifest. Require its compiler artifact and a successful all-targets build with warnings denied. |
| `node_test` | `file`, `test` | Bind the same file. Require a single named top-level TAP success with no skip directive. |
| `loom` | `package`, `target`, `test`, `preemptions`, `branches` | Run the exact test with `cfg(loom)`. Enable Loom's `checkpoint` feature. Require a nonempty schedule checkpoint with the selected preemption bound. Optional `features` works as for Cargo tests. |
| `kani` | `manifest`, `harness`, `unwind` | Use an exact proof harness in the bound source. Require matching Kani metadata, a nonempty check set and one successful verification. The result depends on the harness assumptions and unwind bound. |
| `cargo_fuzz` | `target`, `seed`, `runs`, `max_len` | Bind `fuzz/fuzz_targets/NAME.rs`. Use nightly and a fresh temporary corpus. Require the target source, seed and completed run count. A finite run samples inputs. |
| `cargo_mutants` | `package`, `target`, `test`, `file`, `mutations` | Use one `test:NAME` integration test. Map each declared fault ID to an exact `cargo mutants --list` name for the selected source file. Require the original test to pass and the same test to fail for each caught mutation. |

For example, a fault map can contain `{"off_by_one":"src/lib.rs:1:48: replace < with <= in admits"}`. Declare `mutations = ["off_by_one"]` on the corresponding check. A survivor indicates a blind spot in the test. Missing tools, unrecognized formats, zero matches and skipped tests cannot establish support.

## Reuse and invalidation

To use a single fresh execution for several reviewed checks, set `"share_execution": true` beside `runner` on **each** participating plan entry. The verifier, all runner settings, reuse scope and ordered list of supplemental inputs must match. Collection still produces a separate record for every claim, obligation, and scope. Each additional receipt has a zero-based `shared_with` index pointing to the first execution. Replay checks the index and the shared artifact. Leave the option out when separate executions are required.

Shared checks describe one observation. Counting them as independent trials would overstate the evidence. History reports `shared` within this collection separately from `reused` across collections. A check reused from an earlier run cannot seed a fresh execution group.

```sh
ael assurance impact --from "$runs/first" --plan plan.json --json
ael assurance collect --reuse "$runs/first" --plan plan.json --out "$runs/second"
```

Direct replay always checks the full revision. By default, changes to any indexed source, including tests, invalidate every cached check. All checks also depend on the spec, lock, member manifests, global `inputs`, tool versions, platform and selected build environment. Include configuration and other relevant files outside the language index in `inputs`. Each check can also have its own `inputs` array beside `runner`. A change to a check-specific input invalidates that check.

For a reviewed `cargo_test` check, set `"reuse_scope": "cargo_dependencies"` beside `runner` to limit Rust source invalidation to the selected package, the claim's code and verifier packages and their transitive dependencies. Non-Rust and unowned inputs stay global. An anchor without a file conservatively includes every package. `impact --json` lists `dependencies` and `changed_packages` for scoped checks. A change to an unrelated member can allow a previously supported result to be reused by `collect --reuse`. Verifying the old run directly still shows stale records.

This mode uses locked, offline Cargo metadata with all features on the host, plus local path edges. Fetch the locked dependencies first. Local packages must be workspace members. Cargo cannot describe arbitrary file reads by tests, build scripts or macros. List such inputs explicitly or keep the default `workspace` scope. Start a fresh run after changes to untracked external state, services or undeclared environment variables. Use a reliable build cache or a clean build when restoring source snapshots with preserved timestamps.

Reuse requires matching fingerprints and a supporting observation whose log still replays. The receipt keeps the original execution revision. A new evaluation never reuses a signature. A stale observation remains available for inspection and contributes no current support.

## Authenticate a run

For independent review, declare `independent_review = True` on the relevant check. A producer and reviewer inspect the output of separate statements. Each statement includes the original claims, arguments, scenarios, runner selections, execution origins and log digests. The reviewer should inspect the assertions and logs, challenge a plausible fault and refuse to sign a mismatched claim.

```sh
ael assurance statement "$runs/first" --role producer > "$runs/first/producer"
ael assurance statement "$runs/first" --role reviewer > "$runs/first/reviewer"
```

Each signer uses their own private key, outside AEL, after reviewing their statement. OpenSSH writes a detached `.sig` next to the signed file.

```sh
ssh-keygen -Y sign -n ael-assurance-v1 -f "$PRODUCER_KEY" "$runs/first/producer"
ssh-keygen -Y sign -n ael-assurance-v1 -f "$REVIEWER_KEY" "$runs/first/reviewer"
```

The verifier controls a policy file outside the run directory. Replace both placeholders with the respective public keys.

```json
{
  "version": 1,
  "producer": {"id": "ci", "public_key": "ssh-ed25519 PRODUCER_PUBLIC_KEY"},
  "reviewer": {"id": "peer", "public_key": "ssh-ed25519 REVIEWER_PUBLIC_KEY"}
}
```

Run `ael assurance verify "$runs/first" --trust policy.json --json`. A producer signature is mandatory under this policy. Including a reviewer requires a second signature with a different identity and key. Omitting the reviewer leaves independent-review obligations without that support. Protect policy changes separately from runner and evidence changes. A signature establishes key use. Organizational independence and the quality of the review still depend on the people and systems controlling those keys.

### Require independent approval for delivery

Keep the policy outside the checkout and run. Supply an approved plan and, when needed, an approved checklist separately from the saved run. The public keys and principal IDs must both differ. The signatures can be stored separately using `--signatures`, or next to the evidence by default.

```sh
ael assurance gate "$runs/first" --plan plan.json --expect expectations.json \
  --trust "$POLICY" --signatures "$SIGNATURES" --json
```

`gate` compares the parsed plan, verifies both role statements, checks the optional expectations and always requires complete coverage on the current checkout. Either missing signature, a substituted plan or an invalid policy stops verification before tool probes. A mismatched expectation returns an audit finding. A stale or incomplete signed run fails the evidence assessment. Check the exit code before consuming the JSON. Structural rejection can also return the ordinary check report.

To authenticate a cache read, add `--trust "$POLICY" --signatures "$SIGNATURES"` to `impact` or `collect --reuse`. Both roles must endorse the previous run. Every new collection requires fresh signatures for delivery, including a collection made entirely from reused results.

### Sign an intent register

Use a version 2 trust policy for intent-bound delivery. Use the two public identities shown above with `"version": 2`. Keep the policy, reviewed plan and register outside the checkout and the run. Approval requires independent control of those files and the verifier itself. A second key controlled by the implementer does not provide that independence.

```sh
ael assurance statement "$run" --role producer --intents "$authority/intents.json" > producer.json
ael assurance statement "$run" --role reviewer --intents "$authority/intents.json" > reviewer.json
```

Each role inspects the corresponding statement independently. Sign the **unmodified bytes** with OpenSSH in namespace `ael-assurance-v2` and deliver the detached signatures as `producer.sig` and `reviewer.sig`. The register, plan, inventory, context, receipts and observations all participate in the signed statements. Both roles must sign the same register. The CLI never reads signing keys.

```sh
ael assurance gate "$run" --plan "$authority/plan.json" --intents "$authority/intents.json" \
  --trust "$authority/policy.json" --signatures "$authority" --json
```

Version 1 signatures remain valid for the original protocol. A version 2 policy refuses a gate that omits `--intents`. The two protocols cannot exchange signatures. For a version 2 run always use the complete gate to authenticate it. Ordinary verification and cache reuse do not grant version 2 approval.

## Inspect the result

In the Workbench, open **Evidence × Coverage** beside **System map**. The claim matrix opens immediately at `/w/self/assurance`. The same panel is available in **Health check**. Both views request `GET /api/w/self/check?assurance=true` from a live server for the declared plan. The static site reads the exported plan. **Claim matrix** filters gaps and expands each claim down to its verifier arguments. **Open snapshot** reads a matching `report.json` locally, including observations and artifacts. For authenticated results, save the JSON from signed replay. Snapshots are labeled separately and do not change the live gate. The browser does not authenticate signatures or execute a runner.

Use **Intent coverage** to open a local register with **Open intents**. The published self workspace includes its own register. Expand a commitment to see its source, forbidden outcome and tests. The ratio counts declaration links. The CLI also checks runner selections, facts, distinct tests and the reviewed baseline. **Verification quality** distinguishes referenced artifacts from records and shows mutation outcomes. **Independent approval** separates reviewer names from actual signature authentication. Even a file containing two different names cannot establish delivery approval in the browser.
