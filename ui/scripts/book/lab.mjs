import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { baseline, checkBook, read, root } from './check.mjs';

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
  'GIT_COMMON_DIR',
  'AEL_BASE',
  'AEL_ROOT',
  'AEL_ALLOW_SPEC_EDIT',
])
  delete env[key];
const binary = resolve(env.AEL_BIN ?? join(root, 'target/release/ael'));
env.BOOK_CLI = binary;

// Run the chapter’s two-anchor example in a new workspace. Pair each CLI with
// the binding syntax it actually accepts, including the historical upstream CLI.
function checkAnchors(cli, upstream = false) {
  const label = upstream ? 'Upstream' : 'Fork';
  const help = spawnSync(cli, ['assurance', '--help'], { cwd: scratch, env, timeout: 10000 });
  if (help.error) throw help.error;
  assert.equal(
    help.status,
    upstream ? 2 : 0,
    upstream
      ? 'AEL_UPSTREAM_BIN must be the upstream CLI without the assurance command'
      : 'The book requires the fork CLI with the assurance command',
  );
  const schema = JSON.parse(
    execFileSync(cli, ['dev', 'json-schema', 'ContextEnvelope'], {
      cwd: scratch,
      env,
      encoding: 'utf8',
    }),
  );
  const fields = schema.$defs.MergedImplBinding.properties;
  const current = Object.hasOwn(fields, 'verifiers');
  if (!current) assert.ok(upstream && Object.hasOwn(fields, 'verified_by'));
  const order = 'scripts/book/orders/order.k';
  const declaration = current
    ? read(order)
    : execFileSync('git', ['show', `${baseline}:${order}`], { cwd: root, env, encoding: 'utf8' });
  const common = declaration.split('impl.Bind(ref.requirement(');
  assert.equal(common.length, 2);
  const control = [
    'ael() { "$BOOK_CLI" "$@"; }',
    read('book/steps/start.sh'),
    "cat > .ael/system.k <<'KCL'",
    common[0] + read(current ? 'book/anchors-current.k' : 'book/anchors.k'),
    'KCL',
    read('book/steps/baseline.sh'),
    read('book/steps/commit.sh'),
    'node --test pilot.mjs full.mjs',
    read('book/steps/change.sh'),
    'ael check --strict --json > "$lab/anchors.json"',
    'pwd',
  ].join('\n');
  const lines = execFileSync('bash', ['-eu', '-c', control], {
    cwd: root,
    env: { ...env, BOOK_CLI: cli },
    encoding: 'utf8',
    timeout: 60000,
  });
  const cwd = lines.trim().split('\n').at(-1);
  const report = JSON.parse(readFileSync(join(cwd, '../anchors.json'), 'utf8'));
  assert.equal(report.resolved_verifiers, 2);
  assert.equal(report.total_verifiers, 2);
  const pilot = spawnSync(process.execPath, ['--test', '--test-reporter=tap', 'pilot.mjs'], {
    cwd,
    env,
    encoding: 'utf8',
    timeout: 30000,
  });
  assert.equal(pilot.status, 1, pilot.stderr);
  assert.match(pilot.stdout, /ERR_ASSERTION/);
  assert.match(pilot.stdout, /actual: 64/);
  assert.match(pilot.stdout, /expected: 60/);
  console.log(
    `${label}: 2/2 anchors resolved. The full order passes and the pilot assertion fails.`,
  );
}

// Use the exact reader commands in one shell. Record the individual statuses even
// when a failing gate is deliberately allowed by the teaching example.
const commands =
  String.raw`
ael() {
  local code=0
  "$BOOK_CLI" "$@" || code=$?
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
  const forecast = json('forecast.json');
  assert.equal(forecast.mode, 'workspace');
  assert.equal(forecast.from.revision, both.revision);
  assert.equal(forecast.to.revision, stale.revision);
  assert.equal(forecast.to.passed, false);
  assert.equal(forecast.to.coverage.stale_records, 2);
  assert(forecast.graph);
  assert.equal(forecast.audit_passed, true);
  assert.equal(forecast.totals.executions, 2);
  assert.deepEqual(
    forecast.checks.map((row) => [
      row.disposition,
      row.execution.reason,
      row.execution.executed_at_revision,
    ]),
    Array(2).fill(['needs_reverification', 'workspace_changed', null]),
  );
  const recorded = json('recorded.json');
  assert.equal(recorded.mode, 'runs');
  assert.equal(recorded.from.revision, bad.revision);
  assert.equal(recorded.to.revision, fixed.revision);
  assert.equal(recorded.from.coverage.supported_scopes, 1);
  assert.equal(recorded.to.coverage.supported_scopes, 2);
  assert.equal(recorded.totals.executions, 2);
  assert.equal(recorded.totals.reused, 0);
  assert.equal(recorded.to.independent_approval, null);
  assert.deepEqual(
    recorded.checks.map((row) => [row.disposition, row.execution.executed_at_revision]),
    Array(2).fill(['verified_within_scope', fixed.revision]),
  );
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
  checkAnchors(binary);
  if (env.AEL_UPSTREAM_BIN) checkAnchors(resolve(env.AEL_UPSTREAM_BIN), true);
  console.log(
    steps.length,
    'lab steps passed. Supported cases 0 → 1 → 2 → 0 stale → 1 faulty → 2 restored. Forecast and receipts checked. Intent drift blocked.',
  );
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
