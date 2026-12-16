// The 0.2 aliases and security.Bind declarations do not compile under 0.3.
// Compare the two immutable trees with their own compilers and keep a record of
// every changed selection. Later revisions still use the normal diff and intent gates.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, realpathSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const prior = '5ca8db2c71d67d674e399fab149f7f65ab4f258c';
const upstream = '0ee06248112b6f8848597217abcb0786a64885ff';
const merge = '0fc205050705caf771fca9d99156bc926d85371b';
const registered = '3db2e1ec2f3422ba081d9c58234d2d33eefc2250';
const corrected = '232f73e2311fa0d41024fd9ed91b8d3e77ddc47a';
const migrated = '1b0260535c64dd850d326a1fa299cc6ed62bf987';
const { values } = parseArgs({
  options: {
    base: { type: 'string' },
    legacy: { type: 'string' },
    current: { type: 'string' },
  },
});
assert.equal(values.base, prior, 'not the pinned v0.2 to v0.3 transition');
const env = { ...process.env, AEL_NO_DAEMON: '1' };
for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'AEL_BASE']) delete env[k];
const options = { env, encoding: 'utf8', timeout: 300_000, maxBuffer: 32 << 20 };
const git = (...args) => execFileSync('git', args, options).trim();
const parents = (sha) => git('show', '-s', '--format=%P', sha).split(' ');
assert.deepEqual(parents(merge), [prior, upstream]);
assert.deepEqual(parents(registered), [merge]);
git('merge-base', '--is-ancestor', registered, corrected);
git('merge-base', '--is-ancestor', corrected, migrated);
git('merge-base', '--is-ancestor', migrated, 'HEAD');

function snapshot(revision, binary) {
  const cli = realpathSync(binary);
  const dir = mkdtempSync(join(tmpdir(), 'ael-transition-'));
  const cwd = join(dir, 'repo');
  git('worktree', 'add', '--quiet', '--detach', cwd, revision);
  try {
    const report = JSON.parse(
      execFileSync(cli, ['check', '--strict', '--base', 'HEAD', '--json'], { ...options, cwd }),
    );
    assert.equal(report.status, 'evaluated');
    assert.deepEqual(report.diagnostics, []);
    assert.ok(report.total_verifiers > 0);
    assert.equal(report.resolved_verifiers, report.total_verifiers);
    const read = (name) =>
      JSON.parse(readFileSync(join(cwd, 'scripts', 'assurance', name + '.json'), 'utf8'));
    return {
      checks: read('plan').checks,
      intents: read('intents').commitments,
      checklist: read('expectations').expectations,
      report,
    };
  } finally {
    git('worktree', 'remove', cwd);
    rmdirSync(dir);
  }
}

const old = snapshot(prior, values.legacy);
const next = snapshot(migrated, values.current);
// After introducing the new history obligation we found that its rstest parent
// selects zero cases. The replacement must run both concrete filename cases.
const correction = JSON.parse(execFileSync(realpathSync(values.current), [
  'diff', '--base', registered, corrected, '--json',
], options));
assert.deepEqual(correction.breaking_changes, [{
  kind: 'field_changed',
  key: { kind: 'operation', id: 'ael_engine::explain_history' },
  field: 'impl.obligations',
}]);
assert.deepEqual(correction.drift_findings, []);

// Workbench owns the views that call its navigation API. The reader still parses
// snapshots. Check the transfer in both directions and retain the rerun requests.
const ownership = JSON.parse(execFileSync(realpathSync(values.current), [
  'diff', '--base', corrected, migrated, '--json',
], options));
assert.deepEqual(ownership.breaking_changes, [{
  kind: 'field_changed',
  key: { kind: 'component', id: 'reader' },
  field: 'impl.owns',
}]);
assert.equal(ownership.changes.length, 2);
for (const name of ['reader', 'workbench']) {
  const change = ownership.changes.find(({ key }) => key.kind === 'component' && key.id === name);
  assert.equal(change.fields.length, 1);
  const [{ field, before, after }] = change.fields;
  assert.equal(field, 'impl.owns');
  const [without, withViews] = name === 'reader' ? [after, before] : [before, after];
  assert.deepEqual([...without, 'ui/src/delivery/**'].sort(), withViews.toSorted());
}
const rerun = ['lazy_wasm_worker_loading', 'selection_survives_navigation', 'strict_zod_schema_parity'];
assert.deepEqual(ownership.drift_findings.map(({ rule, entity }) => [rule, entity]),
  rerun.map(id => ['verify/rerun-required', { kind: 'invariant', id }]));
for (const id of rerun) {
  assert.ok(next.checks.some(row => row.claim === 'invariant.' + id), id);
}
assert.ok(next.checks.some(row =>
  row.claim === 'operation.ael_engine::explain_history' &&
  row.verifier === 'file:scripts/assurance/history.mjs' &&
  row.runner.tool === 'node_test'));
assert.deepEqual([old.checks.length, next.checks.length], [219, 242]);
assert.deepEqual([old.intents.length, next.intents.length], [29, 32]);
assert.deepEqual([old.checklist.length, next.checklist.length], [14, 14]);
assert.ok(Object.values(next.report.phases).every((s) => s === 'ran'));

// The migration preserves the order of the original plan and appends the new cases.
const selections = [];
for (const [i, a] of old.checks.entries()) {
  const b = next.checks[i];
  const fixed = ({ claim, verifier, share_execution, runner: { test, ...target }, ...rest }) =>
    ({ ...rest, target });
  assert.deepEqual(fixed(b), fixed(a), 'changed scope, method or target at ' + i);
  const selected = (row) => [row.claim, row.verifier, row.runner.test];
  if (JSON.stringify(selected(a)) !== JSON.stringify(selected(b)))
    selections.push({ index: i, before: selected(a), after: selected(b) });
}
const commitments = [];
for (const a of old.intents) {
  const b = next.intents.find((item) => item.id === a.id);
  assert.equal(b?.forbidden_outcome, a.forbidden_outcome, a.id);
  const required = (item) =>
    item.expectations.map(({ id, claim, obligation, scope, method, critical }) =>
      [id, claim, obligation, scope, method, critical]);
  assert.deepEqual(required(b), required(a), a.id);
  if (JSON.stringify(a) !== JSON.stringify(b)) commitments.push({ before: a, after: b });
}
for (const a of old.checklist) {
  const b = next.checklist.find((item) => item.id === a.id);
  const claim = a.claim.replace('operation.ael_wasm::build_workbench_bundle', 'operation.ael_wasm::compile_bundle');
  assert.deepEqual(b, { ...a, claim });
}

console.log(JSON.stringify({
  prior, upstream, merge, registered, corrected, migrated, correction, ownership,
  before: old.report, after: next.report,
  preserved: old.checks.length, added: next.checks.length - old.checks.length,
  selections, commitments,
}, null, 2));
