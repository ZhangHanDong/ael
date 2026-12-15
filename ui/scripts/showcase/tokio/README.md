# Verify Tokio file write cancellation

The [registry](../../showcase-registry.json) pins Tokio and its example spec.
[The local patch](overlay.patch) corrects `operation.fs::file_write`, adds two
integration tests and locks their symbols. It leaves Tokio's implementation
unchanged. Recheck the patch when either pin moves.

Run from the AEL repository root with the repository toolchain.

```sh
cargo build --locked --bin ael
export AEL_BIN="$PWD/target/debug/ael" AEL_NO_DAEMON=1
mkdir -p .cache
demo=$(mktemp -d "$PWD/.cache/tokio-demo.XXXXXX")
bash ui/scripts/hydrate-pages-demo.sh "$demo" tokio
"$AEL_BIN" --root "$demo/tokio" check --strict --depth
node ui/scripts/showcase/tokio/verify.mjs "$demo/tokio" "$demo/results"
```

The [runner](verify.mjs) checks that the compiled spec declares
`cancel_safe = "yes"`. Before execution, it compares both plans with the
[two cancellation expectations](expectations.json) using `assurance audit`
scoped to `operation.fs::file_write`. The `original-audit.json` control must
identify both missing selections. The `full-audit.json` result must match
both properties, the cancellation flag and two distinct tests. The audit
checks the selection only. The runner then captures the AEL revision
and requires an explicit pass for each test name. Each report directory
contains a runner plan, build context, BLAKE3-addressed logs, execution
receipts and an evidence bundle. The second run revalidates the original two
checks before reusing them. Both results are replayed against the checkout.

| Report                 | What the evidence establishes                                                                                                                            |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `original/report.json` | The two upstream tests cover deferred errors and write ordering. Cancellation remains unverified and blocks acceptance.                                  |
| `full/report.json`     | The two additional tests cover a pending single write and the accepted prefix of a multi-call write. The operation is verified within these four scopes. |

With the only blocking worker held, the first `write` accepts `OLD` and the
next returns `Pending`. Dropping the second future and flushing leaves `OLD`.
Retrying once yields `OLDNEW`. The control uses `write_all` with 16 KiB plus
one byte. Cancelling it leaves the 16 KiB already accepted by the first call
to `poll_write`. See Tokio's pinned contracts for
[`write`](https://github.com/tokio-rs/tokio/blob/553cc3b194df875cac8736473e1f01cf3e40a660/tokio/src/io/util/async_write_ext.rs#L101-L106)
and [`write_all`](https://github.com/tokio-rs/tokio/blob/553cc3b194df875cac8736473e1f01cf3e40a660/tokio/src/io/util/async_write_ext.rs#L336-L342).

The runner checks this operation only. The full Tokio showcase still has
critical invariants without evidence, so the following project-wide check
returns exit code 1. Its JSON keeps the local result and the remaining gaps
separate. Rerun the tests in a new report directory if the build changes.

```sh
"$AEL_BIN" --root "$demo/tokio" assurance verify "$demo/results/full" --json
```
