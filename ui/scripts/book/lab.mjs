import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkBook, read, root } from './check.mjs';

const steps = [...checkBook().values()]
  .flatMap((page) => page.includes)
  .filter((p) => p.startsWith('../../steps/'))
  .map((p) => p.slice('../../steps/'.length));
assert.deepEqual([...steps].sort(), readdirSync(join(root, 'book/steps')).sort());
const scratch = mkdtempSync(join(tmpdir(), 'ael-book-'));
const env = {
  ...process.env,
  TMPDIR: scratch,
  AEL_NO_DAEMON: '1',
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
};
for (const key of [
  'GIT_DIR',
  'GIT_WORK_TREE',
  'GIT_INDEX_FILE',
  'AEL_BASE',
  'AEL_ROOT',
  'AEL_ALLOW_SPEC_EDIT',
])
  delete env[key];
const binary = join(root, 'target/release/ael');

// Use the exact reader commands in one shell. Record the individual statuses even
// when a failing gate is deliberately allowed by the teaching example.
const commands =
  String.raw`
ael() {
  local code=0
  command ael "$@" || code=$?
  local second=''
  if (( $# > 1 )); then second=$2; fi
  printf '%s %s %s %s\n' "$step" "$1" "$second" "$code" >> "$TMPDIR/status"
  return "$code"
}
` +
  steps.map((f) => `step=${f}\nprintf '\\n> %s\\n' "$step"\n${read(`book/steps/${f}`)}`).join('\n');
try {
  const shell = spawnSync('bash', ['-eu', '-c', commands], {
    cwd: root,
    env,
    encoding: 'utf8',
    timeout: 120000,
  });
  if (shell.error) throw shell.error;
  assert.equal(shell.status, 0, shell.stdout.slice(-1800) + shell.stderr.slice(-1200));
  const exits = readFileSync(join(scratch, 'status'), 'utf8').trim().split('\n');
  assert.deepEqual(
    exits.filter((line) => !line.endsWith(' 0')),
    [
      'empty.sh assurance --json 1',
      'partial.sh assurance audit 1',
      'partial.sh assurance collect 1',
      'impact.sh assurance verify 1',
      'red.sh assurance collect 1',
      'challenge.sh assurance intent 1',
    ],
  );
  const lab = join(
    scratch,
    readdirSync(scratch).find((p) => p.startsWith('ael-order.')),
  );
  const cwd = join(lab, 'orders');
  const json = (file) => JSON.parse(readFileSync(join(lab, file), 'utf8'));
  const invoke = (args, status) => {
    const result = spawnSync(binary, ['assurance', ...args, '--require-complete', '--json'], {
      cwd,
      env,
      encoding: 'utf8',
      timeout: 30000,
    });
    assert.equal(result.status, status, result.stderr);
    return JSON.parse(result.stdout);
  };
  const report = (file, supported, gaps, stale = 0) => {
    const { assurance: r } = json(file);
    assert.equal(r.passed, supported === 2, file);
    assert.deepEqual(
      r.coverage,
      {
        claims: 2,
        undeclared_claims: 0,
        obligations: 2,
        scopes: 2,
        evaluated_scopes: supported,
        supported_scopes: supported,
        critical_gaps: gaps,
        refuted_scopes: 0,
        conflicting_scopes: 0,
        stale_records: stale,
      },
      file,
    );
    return r;
  };
  report('empty.json', 0, 2);
  const short = invoke(
    ['audit', '--plan', join(lab, 'partial.json'), '--expect', 'expectations.json'],
    1,
  );
  assert.deepEqual(
    short.findings.map((f) => [f.rule, f.expectation]),
    [['missing_selection', 'full']],
  );
  const pilot = report('runs/pilot/report.json', 1, 1);
  const both = report('runs/both/report.json', 2, 0);
  const stale = report('stale.json', 0, 2, 2);
  const bad = report('runs/bad/report.json', 1, 1);
  const fixed = report('runs/fixed/report.json', 2, 0);
  const statuses = (r) => Object.fromEntries(r.claims.map((c) => [c.claim, c.status]));
  const requirement = 'requirement.order_total';
  const operation = 'operation.orders::remaining';
  const verified = 'verified_within_scope';
  assert.deepEqual(statuses(pilot), { [requirement]: verified, [operation]: 'unverified' });
  assert.deepEqual(statuses(stale), { [requirement]: 'unverified', [operation]: 'unverified' });
  assert.deepEqual(statuses(bad), { [requirement]: 'inconclusive', [operation]: verified });
  assert.deepEqual(statuses(fixed), { [requirement]: verified, [operation]: verified });
  assert.equal(stale.observations.length, 2);
  for (const o of stale.observations) {
    assert.equal(o.validity, 'stale');
    assert.equal(o.record.result, 'supports');
    assert.equal(o.revision, both.revision);
  }
  assert.equal(fixed.revision, both.revision);
  assert.notEqual(bad.revision, both.revision);
  assert.deepEqual(
    json('runs/both/receipts.json').map((r) => [r.reason, r.executed_at_revision]),
    [
      ['reusable', pilot.revision],
      ['new', both.revision],
    ],
  );
  assert.deepEqual(
    json('runs/fixed/receipts.json').map((r) => r.reason),
    ['new', 'new'],
  );
  const check = bad.observations.find((o) => o.record.claim === requirement);
  const log = json(`runs/bad/${check.record.artifact}`);
  assert.equal(log.exit, 1);
  assert.match(log.stdout, /ERR_ASSERTION/);
  assert.match(log.stdout, /actual: 64/);
  assert.match(log.stdout, /expected: 60/);
  const compare = ['intent', '--plan', 'plan.json', '--intents', join(lab, 'candidate.json')];
  assert.equal(invoke(compare, 0).passed, true);
  const drift = invoke([...compare, '--baseline', join(lab, 'reviewed.json')], 1);
  assert.equal(drift.audit.passed, true);
  assert.equal(drift.passed, false);
  assert.deepEqual(drift.changes, [{ id: 'one_order', change: 'changed' }]);
  execFileSync('git', ['diff', '--exit-code', 'HEAD'], { cwd, env });
  console.log(
    steps.length,
    'lab steps passed. Supported cases 0 → 1 → 2 → 0 stale → 1 faulty → 2 restored. Intent drift blocked.',
  );
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
