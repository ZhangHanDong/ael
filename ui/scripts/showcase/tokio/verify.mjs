// Run the generic collector on the original tests, then extend the plan with
// the two cancellation cases. The broader Tokio gate remains a separate verdict.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { aelBin, repoRoot, runAel } from '../../engine.ts';

assert.equal(process.argv.length, 4, 'usage: verify.mjs <hydrated-tokio> <new-report-dir>');
const root = realpathSync(process.argv[2]);
const out = resolve(process.argv[3]);
const claim = 'operation.fs::file_write';
const intent = fileURLToPath(new URL('./expectations.json', import.meta.url));
const inspection = await runAel(root, ['inspect', claim, '--json']);
assert.equal(inspection.code, 0, inspection.stderr);
const operation = JSON.parse(inspection.stdout).entities.find((e) => e.key.id === 'fs::file_write');
assert.equal(operation.extra.cancel_safe, 'yes');
mkdirSync(out);
if (!existsSync(join(root, 'Cargo.lock')))
  execFileSync('cargo', ['generate-lockfile'], { cwd: root });

function check(obligation, scope, test, kind) {
  const unit = kind === 'unit_test';
  const source = unit ? 'tokio/src/fs/file/tests.rs' : 'tokio/tests/fs_write_cancel.rs';
  return {
    claim,
    obligation,
    scope,
    verifier: `symbol:${source}#${test.split('::').at(-1)}`,
    runner: {
      tool: 'cargo_test',
      kind,
      package: 'tokio',
      features: ['full'],
      target: unit ? 'lib' : 'test:fs_write_cancel',
      test,
    },
  };
}
const { AEL_BASE: _, ...env } = process.env;
function invoke(args) {
  const result = spawnSync(aelBin(repoRoot()), ['--root', root, 'assurance', ...args, '--json'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 32 << 20,
    env: { ...env, AEL_NO_DAEMON: '1' },
  });
  if (result.error) throw result.error;
  assert.ok(result.status === 0 || result.status === 1, result.stderr);
  return { value: JSON.parse(result.stdout), code: result.status };
}

function assess(args) {
  const {
    value: { assurance: report },
    code,
  } = invoke(args);
  assert.ok(report);
  assert.equal(code, report.passed ? 0 : 1);
  return report;
}

function collect(name, checks, previous) {
  const plan = join(out, `${name}-plan.json`);
  const directory = join(out, name);
  writeFileSync(
    plan,
    JSON.stringify({ version: 1, inputs: ['tokio/Cargo.toml'], checks }, null, 2),
  );
  const { value: audit, code } = invoke([
    'audit',
    '--claim',
    claim,
    '--plan',
    plan,
    '--expect',
    intent,
    '--require-complete',
  ]);
  writeFileSync(join(out, `${name}-audit.json`), JSON.stringify(audit, null, 2));
  const full = name === 'full';
  assert.equal(code, full ? 0 : 1);
  assert.equal(audit.passed, full);
  assert.equal(audit.claims, 1);
  assert.equal(audit.declared_checks, 4);
  assert.equal(audit.selected_checks, checks.length);
  assert.equal(audit.expectations, 2);
  assert.equal(audit.matched_expectations, full ? 2 : 0);
  assert.deepEqual(
    audit.findings.map((f) => [f.rule, f.expectation]).sort(),
    full
      ? []
      : [
          ['missing_selection', 'accepted_prefix'],
          ['missing_selection', 'single_pending'],
        ],
  );
  // Collect both sides deliberately. The incomplete plan is the negative control.
  const run = assess([
    'collect',
    '--plan',
    plan,
    '--out',
    directory,
    ...(previous ? ['--reuse', join(out, previous)] : []),
  ]);
  assert.deepEqual(assess(['verify', directory]), run);
  assert.equal(run.observations.length, checks.length);
  for (const observation of run.observations) {
    assert.equal(observation.validity, 'current');
    assert.equal(observation.record.result, 'supports', observation.record.artifact);
  }
  const item = run.claims.find((c) => c.claim === claim);
  console.log(name, item.status, { projectPassed: run.passed, ...run.coverage });
  return item;
}

const existing = [
  check('deferred_error', 'previous_write_failed', 'fs::file::tests::write_write_err', 'unit_test'),
  check(
    'write_order',
    'two_writes_without_cancellation',
    'fs::file::tests::write_twice_before_dispatch',
    'unit_test',
  ),
];
const original = collect('original', existing);
assert.equal(original.status, 'partially_verified');
const cancellation = original.obligations.find((o) => o.id === 'cancel_pending_write');
assert.equal(cancellation.critical, true);
assert.equal(cancellation.status, 'unverified');

const complete = collect(
  'full',
  [
    ...existing,
    check(
      'cancel_pending_write',
      'previous_write_in_flight',
      'cancel_pending_write',
      'integration_test',
    ),
    check(
      'accepted_prefix',
      'write_all_16_kib_plus_one',
      'cancel_pending_write_all_keeps_accepted_prefix',
      'integration_test',
    ),
  ],
  'original',
);
assert.equal(complete.status, 'verified_within_scope');
