# Authoring

Help a reader answer four questions. What outcome do callers depend on (intent)? Which boundaries protect it (architecture)? How does a request succeed or fail (behavior)? Why did the team choose this design (reasoning)?

**The four facets set breadth. Risk sets depth.**

At every tier, write a `Requirement` for each outcome callers rely on. Link the component, operation or flow that delivers it with `satisfies`. Record a consequential choice as a `Decision`. Name what it `governs` and use `rejected_alternatives` for options the team considered and the cost that ruled each one out.

- **The contract test.** Run `ael contract <file>` where a mistake would be costly. Can a newcomer identify the owner, forbidden dependencies, guarantees and their conditions, failure behavior and the test that guards each claim?
- **The deletion test.** Delete an entity that changes no check result, answers none of the reader's questions, states no purpose or reason a reader needs, and anchors no symbol.

## Depth by risk

Choose the depth of each component by the cost of a wrong edit. A small storage engine can warrant deeper contracts than a much larger web service.

| Risk | Examples | What to specify |
| --- | --- | --- |
| **R0** Thin utility | Stateless helpers | Ownership and a stable entry point. |
| **R1** Pure library | Data structures, codecs | Dependencies and effects that would break purity. |
| **R2** Stateful subsystem | Cache, scheduler | State ownership and an operation for each distinct caller contract. |
| **R3** Concurrency, durability or security | Replication, locks, authentication | Transitions, conditional invariants, assumptions, forbidden effects and recovery paths. |
| **R4** Lasting compatibility commitment | Disk format, wire protocol, plugin ABI | A named interface, compatibility rules and behavior on corruption or abort. |

## Choose entities and fields

Give a `Component` a distinct responsibility or dependency boundary. A logical parent can leave ownership to its children. They inherit its `forbids` and can use `visibility = "internal"` to stay private to that parent. A broad glob like `src/plugins/**` suits a subsystem that grows by adding siblings. A catch-all owner for leftover files hides missing boundaries.

Group operations that share preconditions, effects, failure behavior and ordering. Split them when a difference changes a caller's response or the test you would write. Describe `State` when its ownership, lifecycle, derivation or consistency affects a correct edit.

Use optional fields where they change a check or explain a consequence. Omit parameter types the signature already gives you.

- Name the interface a dependency crosses in `Use.via` and the target's operations, state or settings it relies on in `Use.parts`. An import alone establishes neither.
- Link a prohibition to its governing constraint, invariant or decision with `Forbid.per`. Use `reason` for a local explanation. Check whether pure foundation or primitive components intentionally forbid upward imports into application or runtime layers, especially where an umbrella header or flat package could otherwise pull higher layers in silently.
- Declare `effects = { forbids = ["blocking", "io"] }` alongside positive `effects` when an event-loop, async or real-time hot-path operation must stay free of synchronous I/O or blocking calls.
- Trace a `Flow` when ordering across operations matters. Point `Step.on_error` to the operation or flow that handles failure.

## Conditions and failure

Trace a request from acceptance through scheduling, visibility, persistence and acknowledgment. At each step ask what the caller can observe if the process stops here.

- Put `when` on the narrowest guarantee that changes with configuration. Each `ConfigGate.any_of` matches exact strings. For example, `2-128` matches only that literal value. Keep runtime exceptions such as recovery in the description beside the claim.
- Use `assumes` for external premises. A device honoring a completed sync is a premise. The writer waiting for that sync is an obligation. Record the consequence of a false premise in `if_broken`.
- Give each distinct caller response an entry in `errors`. A validation failure can leave storage unchanged. A sync failure can leave a complete append on disk. Explain how to check for that append before retrying.
- Separate claims that can fail independently. Link an operation to each invariant it protects with `preserves`. A conditional invariant repeated as an unconditional `post` would promise too much.

## Checked, pinned or reviewed

- **Checked.** `ael doc rules` lists everything the engine compares with the code. Schema `check:` blocks, including those in `.ael/ext/`, validate declarations without reading source code.
- **Pinned.** AEL knows that an anchored signature, a verifier or a labeled section exists and has not changed. It does not know that a test passes. When you report on a change, say whether the verifiers ran.
- **Reviewed.** Ordering, partial failure, retries, idempotency, and every `pre`, `post` and `statement` are prose. Confirm them against the source.

## Binding claims to code and tests

- Anchor each guard, state mutation or synchronization point that an entity names. There is no quota.
- In `verified_by`, bind the smallest existing test that would fail if the claim broke. Do not bind a whole test directory when one test or one `@ael-label` section does the work.
- Read the assertion before writing `purpose`. “Tests settlement” says little. “Submits unequal totals and asserts that the journal length stays unchanged” names a regression the test catches. Even a passing restart test can miss acknowledgment before sync. That needs a test that holds sync pending and checks that no confirmation escapes.
- For a requirement, constraint, invariant or operation, put an `impl.Gap` in `impl.Bind.unverified` to name an untested regression. Keep any `verified_by` entries that cover other parts of the claim.
- To track an observable property with no assigned verifier, declare its `impl.Obligation`, list the scopes and leave `requires` empty.

## A worked slice

The slice below adds a `ledger` component to a spec that already declares `accounts` and `api` and owns their files. See the scratch project in `ael doc onboarding` for those declarations. The code defines `posting::Ledger` and `balance::read_balance`, and the tests define `settlement::rejects_unbalanced_entry`. Save this slice in `.ael/ledger/ledger.k`.

```kcl
import ael
import ael.impl
import ael.ref

ael.Requirement("offline_posting") {
    title = "Offline posting"
    statement = "Importers can post balanced entries without linking or running the HTTP server."
}

ael.Interface("posting_api") {
    mechanism = "api"
    compatibility = "backward-compatible within v1"
    title = "Posting API"
    statement = "Accepts balanced double-entry posting batches and exposes read-only balance queries."
}

ael.Config(ref.component("ledger"), "sync_mode") {
    set_at = "boot"
    values = ["off", "full"]
    default = "full"
    title = "Sync mode"
    statement = "Sync mode controls whether the ledger waits for fsync before confirming a posting."
}

ael.Assumption("fsync_persists_to_media") {
    title = "fsync persists to media"
    statement = "The filesystem preserves data across power loss after fsync returns successfully."
    if_broken = "Acknowledged ledger entries can vanish after an unexpected reboot."
}

ael.Invariant("balanced_double_entry") {
    category = "safety"
    title = "Balanced double entry"
    statement = "Debits and credits balance in every entry the ledger accepts."
    scope = [ref.component("ledger"), ref.component("accounts")]
}

ael.Invariant("durable_before_ack") {
    category = "consistency"
    title = "Durable before ack"
    statement = "In full sync mode, the ledger waits for fsync to succeed before acknowledging a posting."
    scope = [ref.component("ledger")]
    when = [ael.ConfigGate { config = ref.component("ledger").config("sync_mode"), any_of = ["full"] }]
    assumes = [ref.assumption("fsync_persists_to_media")]
}

ael.Component("ledger") {
    runtime = "single_writer_service"
    title = "Ledger"
    statement = "Validates and appends immutable double-entry postings before updating account views."
    implements = [ref.interface("posting_api")]
    satisfies = [ref.requirement("offline_posting")]
    uses = [ael.Use(ref.component("accounts")) { parts = [ref.component("accounts").operation("apply_posting")] }]
    forbids = [ael.Forbid(ref.component("api")) { per = [ref.decision("transport_independence")] }]
    preserves = [ref.invariant("balanced_double_entry"), ref.invariant("durable_before_ack")]
}

ael.State(ref.component("ledger"), "journal") {
    form = "log"
    persistence = "disk"
    access = "owner_only"
    concurrency = "append_only"
    phases = ["open", "flushing"]
    transitions = [
        ael.Transition {
            from = "open"
            to = "flushing"
            via = [ref.component("ledger").operation("post_entry")]
            condition = "batch debits equal credits"
        }
        ael.Transition {
            from = "flushing"
            to = "open"
            via = [ref.component("ledger").operation("post_entry")]
            condition = "append and optional fsync complete"
        }
    ]
    title = "Journal"
    statement = "The journal retains every committed posting in the order the ledger accepts it."
    preserves = [ref.invariant("balanced_double_entry")]
}

ael.State(ref.component("accounts"), "balance_cache") {
    form = "cache"
    persistence = "memory"
    access = "owner_only"
    derived_from = ref.component("ledger").state("journal")
    consistency = "read-after-commit"
    invalidation = "The cache updates synchronously after append and rebuilds from the journal on boot."
    title = "Balance cache"
    statement = "The cache holds account balances derived from committed journal entries."
}

ael.Operation(ref.component("accounts"), "apply_posting") {
    title = "Apply posting"
    statement = "Applies a committed zero-sum ledger entry's leg deltas to the in-memory balance cache."
    writes = [ref.component("accounts").state("balance_cache")]
    pre = ["Entry has already been appended to ledger::journal."]
    post = ["Cached balances reflect every leg of the committed entry."]
    preserves = [ref.invariant("balanced_double_entry")]
}

ael.Operation(ref.component("ledger"), "post_entry") {
    interface = ref.interface("posting_api")
    title = "Post entry"
    statement = "The ledger posts balanced entries and rejects unequal totals before writing."
    calls = [ref.component("accounts").operation("apply_posting")]
    reads = [ref.component("ledger").state("journal")]
    writes = [ref.component("ledger").state("journal")]
    effects = ["io"]
    pre = ["Entry contains at least two legs."]
    post = ["Successful confirmation follows publication of the updated balances."]
    errors = {
        UnbalancedEntry = "Unequal totals fail before I/O and leave state unchanged."
        JournalIoError = "Append or fsync failed. The entry may already exist on disk. Look up its ID before retrying."
    }
    preserves = [ref.invariant("balanced_double_entry"), ref.invariant("durable_before_ack")]
}

ael.Operation(ref.component("accounts"), "read_balance") {
    interface = ref.interface("posting_api")
    title = "Read balance"
    statement = "Serves point-in-time account balances from memory without blocking or disk I/O."
    reads = [ref.component("accounts").state("balance_cache")]
    effects = { forbids = ["blocking", "io"] }
}

ael.Decision("transport_independence") {
    title = "Transport independence"
    statement = "The ledger validates every posting independently of the transport that submits it."
    rationale = "Offline imports need the same checks as HTTP requests."
    motivated_by = [ref.requirement("offline_posting")]
    governs = [ref.component("ledger")]
    rejected_alternatives = { http_validation = "Offline callers would have to duplicate the checks or link the server." }
}

ael.Decision("append_only_ledger") {
    title = "Append-only ledger"
    statement = "The ledger records corrections as reversing entries and preserves the original rows."
    rationale = "Immutable postings keep audit trails and balance replay deterministic."
    governs = [ref.component("ledger")]
    rejected_alternatives = { in_place_updates = "Overwriting historical rows breaks audit reconciliation." }
}

impl.Bind(ref.component("ledger")) {
    owns = [impl.glob("src/ledger/**")]
    code = [impl.symbol("posting::Ledger")]
}

impl.Bind(ref.component("accounts").operation("read_balance")) {
    code = [impl.symbol("balance::read_balance")]
}

impl.Bind(ref.invariant("balanced_double_entry")) {
    verified_by = [impl.symbol("settlement::rejects_unbalanced_entry", purpose = "Submits unequal totals and asserts that the journal length stays unchanged.")]
    obligations = [
        impl.Obligation("reject_imbalance") {
            property = "An unbalanced posting is rejected before any balance changes."
            scopes = ["two_legs", "many_legs"]
            requires = [
                impl.Verify {
                    verifier = impl.symbol("settlement::rejects_unbalanced_entry")
                    method = "integration_test"
                    argument = "Compare balances before and after rejection to catch partial updates."
                    independent_review = True
                    mutations = ["apply_before_reject"]
                }
            ]
        }
    ]
}

impl.Bind(ref.invariant("durable_before_ack")) {
    unverified = [impl.Gap { reason = "No test holds fsync pending to catch an early acknowledgment." }]
}
```

Compare `ael contract src/ledger/posting.rs` with `ael inspect operation.ledger::post_entry` to see which claims are bound to code.

## Evidence and coverage

Run `ael check assurance` to evaluate verification results. The examples use its shorthand `ael assurance`.

The ledger example separates the claim (`invariant.balanced_double_entry`) from an observable property (`reject_imbalance`). A test that only checks the return code can miss a partial update. The argument explains which observation matters. The mutation asks whether the same check would catch a deliberately early update. Review both against the original intent.

Declare one scope for each required combination of inputs, states or configurations. Every check in `requires` must support every named scope. Split the obligation if different cases need different methods. Each verifier participates in ordinary anchor resolution, locking and drift checks. A standalone `verified_by` still works for those checks and contributes no assurance by itself. `ael diff` treats removal of a property, scope, check, required review or mutation, and lowering criticality, as breaking.

1. Run `ael assurance --json` in a clean, reviewed checkout. It runs the normal structural and read-only checks first. The initial gate exits 1 without evidence. Read `.assurance.revision` and the exact check keys from `.assurance.claims`. If `.assurance` is absent, resolve the structural failure first.
2. Run the declared checks against that snapshot. Have the producer record only cases it actually exercised. A runner failure, a skipped test, or an inconclusive observation cannot establish support. Attach an immutable artifact reference. Keep evidence outside `.ael/` and outside indexed inputs.
3. Import one or more bundles with `ael assurance --evidence two.json --evidence many.json --json`. Use `--evidence -` once for stdin. Pass the same `--context DIGEST` in both invocations to include build flags, dependency versions or other external inputs in the revision.

Run `ael assurance --evidence-schema` to get the input JSON Schema without a checkout. For the first ledger scope, a producer might emit the following bundle. Replace the placeholder with the revision captured **before** the run. Never relabel an old run with a new revision.

```json
{
  "version": 1,
  "revision": "<captured revision>",
  "records": [
    {
      "claim": "invariant.balanced_double_entry",
      "obligation": "reject_imbalance",
      "scope": "two_legs",
      "verifier": "symbol:settlement::rejects_unbalanced_entry",
      "method": "integration_test",
      "result": "supports",
      "artifact": "ci/42/settlement/two_legs",
      "producer": "ci/ledger",
      "reviewer": "review/finance",
      "mutations": { "apply_before_reject": "killed" }
    }
  ]
}
```

This covers **one of two** cases. Repeating the record leaves `many_legs` open. The safety invariant blocks delivery until both cases have support. A successful gate applies only to the declared cases and assumptions.

| Report field | How to read it |
| --- | --- |
| `coverage.scopes` | Distinct claim, obligation and scope combinations. Claims with no plan appear separately in `undeclared_claims`. |
| `coverage.evaluated_scopes` | Cases with support, a counterexample or a conflict. Only `supported_scopes` count toward acceptance. |
| `claims[].status` | `unverified`, `inconclusive`, `partially_verified`, `verified_within_scope`, `refuted` or `conflicting_evidence`. Drill down to the scope and check to see gaps. |
| `claims[].critical` | The claim is a safety or security invariant, or it contains at least one critical obligation. Check each obligation's `critical` flag to see which gaps block delivery. |
| `observations` | Sorted, deduplicated records. Each check references zero-based indices. Stale records remain visible even if the plan changed. |

The revision covers the spec, pins, indexed inputs (including test sources), bound files and optional context. A body-only change invalidates prior evidence even if a signature still matches. The revision covers the workspace as a whole, so unrelated indexed edits also expire evidence.

Use `supports` for positive observations, `refutes` for counterexamples and `inconclusive` when the check cannot decide. Current positive and negative observations for the same check conflict. A challenged direct assumption prevents support. When required, a reviewer distinct from the producer and all mutation outcomes of `killed` must appear on one supporting record. A `survived` mutation exposes a gap in the verifier. A missing or `inconclusive` mutation cannot satisfy the requirement.

The default gate needs at least one supported case, no current refutations or conflicts, and full support for every critical obligation. Safety and security invariants are always critical, including those with no plan. Use `critical = True` to protect any other obligation. `--require-complete` also requires every case and a plan for each requirement, constraint, invariant, measure, operation, flow and any other entity with verifiers. Exit codes are 0 for pass, 1 for a failed gate or check, 2 for invalid input and 3 for read-only violations.

**Trust boundary.** The raw bundle importer accepts producer declarations. See `ael doc assurance` for explicit execution, replay of local artifacts and optional OpenSSH signature verification. Retain the complete results, including failures. Review the scope list, argument and fault model separately. A passing report cannot discover an omitted business requirement.

## Repo-local extensions

Use `.ael/ext/*.k` for rules specific to your repository. Subclass a core kind, add typed fields and constrain them with a `check:` block. For example, an idempotent endpoint must name its retry header.

A top-level kind takes `[slug: str]` and sets `id = slug`. A kind owned by a component (`State`, `Operation`, `Config`) takes `[comp: ael.ComponentRef, slug: str]` and sets both `id` and `component`. Save this schema in `.ael/ext/endpoint.k`.

```kcl
import ael

schema Endpoint[comp: ael.ComponentRef, slug: str](ael.Operation):
    id = "${comp.id}::${slug}" if (comp and len(slug) > 0) else ""
    component: ael.ComponentRef = comp
    subtype = "endpoint"
    idempotent: bool = False
    idempotency_header?: str
    check:
        (idempotency_header and len(idempotency_header) > 0) if idempotent, "idempotent endpoints must declare idempotency_header"
```

In a `check:` block, `expr if cond` tests `expr` only when `cond` holds. Do not add `else`.

Use the new kind in `.ael/api/endpoints.k` alongside the existing `component.api` declaration.

```kcl
import ael.ref
import ext

ext.Endpoint(ref.component("api"), "put") {
    title = "Put"
    statement = "Accepts a client write and identifies retries by their key."
    idempotent = True
    idempotency_header = "Idempotency-Key"
}
```

Remove `idempotency_header` and run `ael check`. The schema should reject the endpoint. Restore the header and check again. This rule protects declarations of `ext.Endpoint` only. Inspect the handler and its tests to confirm that repeated keys actually suppress duplicate writes. Bind the operation to the handler so `ael contract` shows the extension fields.

## Several authors

One person owns `[ael] ignore`, `.ael/system.k` and the final review. Each other author writes one subsystem directory. A subsystem file cannot import another subsystem's files, so the directories do not conflict. Any author can run `ael check` at any time.

## When to stop

Stop when all of these hold.

1. `ael check --strict` passes, and you have addressed actionable advisories from `ael vet`.
2. The contracts for risky edits pass the contract test.
3. For each risky operation, a reader can trace failure and recovery and identify any gaps in verification.
4. One more entity would change no check result, contract or recorded reason.
5. `ael inspect --kind requirement` and `ael inspect --kind decision` tell a newcomer what the system is for and why its main boundaries exist.
