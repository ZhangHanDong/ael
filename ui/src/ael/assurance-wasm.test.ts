import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { wasmBundleChunks } from './chunks';
import { CheckReport } from './schema';
import { resolveFromChunks } from './transport';
import { runWasmCompiler } from './wasiRunner';
import { WasmBundle } from './wasm';

const wasmPath = resolve(
  import.meta.dirname,
  '../../../target/wasm32-wasip1/wasm-release/ael-wasm.wasm',
);

it.runIf(existsSync(wasmPath))(
  'counts one missing critical obligation across two named scopes without inventing support',
  async () => {
    const module = await WebAssembly.compile(readFileSync(wasmPath));
    const encode = (s: string) => new TextEncoder().encode(s);
    const files = {
      '.ael/kcl.mod': encode(`[package]
name = "pending"
edition = "v0.13.3"
version = "0.1.0"
[dependencies]
ael = { path = ".gen/ael" }
`),
      '.ael/system.k': encode(`import ael
import ael.impl
import ael.ref

ael.Requirement("cancel") { title = "Cancellation", statement = "A pending write commits no data." }
ael.Component("writer") {
    title = "Writer"
    statement = "Write only after readiness."
    satisfies = [ref.requirement("cancel")]
}
impl.Bind(ref.requirement("cancel")) {
    obligations = [
        impl.Obligation("no_commit") {
            property = "Cancelling before readiness leaves bytes unchanged."
            critical = True
            scopes = ["slow", "busy"]
            requires = [impl.Verify {
                method = "cargo_test"
                verifier = impl.symbol("pending", file = "tests/cancel.rs")
                argument = "Inspect bytes after cancelling a pending write."
            }]
        }
    ]
}
`),
    };
    const raw = await runWasmCompiler(module, files, { branch: 'main', sha: 'a'.repeat(40) });
    const bundle = WasmBundle.parse(raw);
    const check = CheckReport.parse(
      await resolveFromChunks(wasmBundleChunks(bundle), { kind: 'check' }),
    );
    if (check.status !== 'evaluated' || !check.assurance) {
      throw new Error(`Missing WASI inventory in ${JSON.stringify(check)}`);
    }
    expect(check.resolved_verifiers).toBe(0);
    expect(check.assurance).toMatchObject({
      revision: 'spec-only',
      passed: false,
      observations: [],
      coverage: { claims: 1, obligations: 1, scopes: 2, critical_gaps: 1, supported_scopes: 0 },
      claims: [
        {
          claim: 'requirement.cancel',
          obligations: [
            {
              id: 'no_commit',
              critical: true,
              scopes: ['busy', 'slow'].map((scope) => ({
                scope,
                status: 'unverified',
                checks: [
                  {
                    verifier: 'symbol:tests/cancel.rs#pending',
                    gaps: ['missing_evidence'],
                    observations: [],
                  },
                ],
              })),
            },
          ],
        },
      ],
    });
  },
);
