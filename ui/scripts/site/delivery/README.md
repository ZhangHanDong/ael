# Archived examples for the delivery report

These are complete CheckReport files. The Pages builder expands only the files listed in [runs.mjs](runs.mjs), checks each uncompressed SHA-256 and writes them under `docs/runs/`. The browser requests an example only after an explicit selection in its own workspace.

| File                   | Origin                                                                                                                                                                      | Scope                                                                    |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `ael.json.gz`          | [Linux verification, commit 6ea6679](https://github.com/ZhangHanDong/ael/actions/runs/49597787539), artifact `ael-assurance/report.json`                                    | 112 supported cases, 219 observations, no independent release signatures |
| `tokio-before.json.gz` | [Tokio 553cc3b](https://github.com/tokio-rs/tokio/commit/553cc3b194df875cac8736473e1f01cf3e40a660), macOS, [runner](../../showcase/tokio/README.md), `original/report.json` | Delay and order only, 2 of 4 cases                                       |
| `tokio.json.gz`        | Same Tokio revision and overlay, `full/report.json`                                                                                                                         | Two extra cancellation tests, 4 of 4 cases, 20 remaining critical gaps   |

The AEL task highlights nine cases in that run. The Tokio reports share a declaration set. Only the test selection changes. The editorial questions in [examples.ts](../../../src/delivery/examples.ts) are scoped to these archives. Local reports retain their own wording. No fault injection or human approval is inferred from this annotation.

To refresh an example, collect and replay the relevant run, inspect its full report for sensitive information, then compress the approved public report with `gzip -n -c report.json > name.json.gz`. Update its source reference, digest, run fingerprint, selected questions, and assertions together. Keep logs, private run directories and signing material out of this folder. Hashes guard the build against accidental substitution. A report alone cannot establish independent approval.
