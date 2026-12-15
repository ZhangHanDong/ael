// Operator entry point. Use a reviewed copy of this script and a pinned binary on
// a separate runner. No signing keys, candidate build or candidate scripts required.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { isAbsolute, join, relative, sep } from 'node:path';
import { parseArgs } from 'node:util';

const names = ['root', 'authority', 'reference', 'sha256', 'commit', 'run'];
const { values } = parseArgs({
  options: Object.fromEntries(names.map((name) => [name, { type: 'string' }])),
});
for (const name of names) assert.ok(values[name], 'missing --' + name);
assert.match(values.sha256, /^[a-f0-9]{64}$/);
assert.match(values.commit, /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/);
const root = realpathSync(values.root);
const run = realpathSync(values.run);
const authority = realpathSync(values.authority);
const reference = realpathSync(values.reference);
const hash = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const outside = (dir, file) => {
  const path = relative(dir, file);
  return path === '..' || path.startsWith('..' + sep) || isAbsolute(path);
};
function independent(path) {
  assert.ok(
    outside(root, path) && outside(run, path),
    'operator inputs must be outside the checkout and run',
  );
}
independent(authority);
independent(reference);
const approvals = [
  'producer.sig',
  'reviewer.sig',
  'plan.json',
  'intents.json',
  'policy.json',
  'expectations.json',
];
function approvalDigests() {
  return approvals.map((name) => {
    const path = join(authority, name);
    assert.ok(lstatSync(path).isFile(), 'expected a regular approval input');
    return hash(path);
  });
}
const approved = approvalDigests();
const env = {
  ...process.env,
  AEL_NO_DAEMON: '1',
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_CONFIG_GLOBAL: '/dev/null',
};
for (const name of ['AEL_BASE', 'GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']) delete env[name];
const options = { cwd: root, env, encoding: 'utf8', maxBuffer: 64 << 20, timeout: 300_000 };
const git = (...args) => execFileSync('git', args, options).trim();
function verifyInputs() {
  assert.deepEqual(approvalDigests(), approved, 'approval inputs changed during replay');
  assert.equal(hash(reference), values.sha256, 'unexpected verifier build');
  assert.equal(
    realpathSync(git('rev-parse', '--show-toplevel')),
    root,
    'expected the checkout root',
  );
  assert.equal(git('rev-parse', 'HEAD'), values.commit, 'wrong release revision');
  assert.equal(
    git('status', '--porcelain', '--untracked-files=all'),
    '',
    'release checkout must be clean',
  );
  for (const name of ['plan.json', 'intents.json', 'expectations.json']) {
    const local = join(root, 'scripts', 'assurance', name);
    assert.ok(
      lstatSync(local).isFile() && !outside(root, realpathSync(local)),
      'expected a local declaration',
    );
    assert.equal(
      hash(local),
      hash(join(authority, name)),
      'approval differs from checkout for ' + name,
    );
  }
}
verifyInputs();
const bytes = execFileSync(
  reference,
  [
    '--root',
    root,
    'assurance',
    'gate',
    run,
    '--base',
    values.commit,
    '--plan',
    join(authority, 'plan.json'),
    '--intents',
    join(authority, 'intents.json'),
    '--expect',
    join(authority, 'expectations.json'),
    '--trust',
    join(authority, 'policy.json'),
    '--signatures',
    authority,
    '--json',
  ],
  options,
);
const result = JSON.parse(bytes);
assert.equal(result.status, 'evaluated');
const report = result.assurance;
assert.equal(report.passed, true);
assert.equal(report.require_complete, true);
assert.equal(report.coverage.critical_gaps, 0);
assert.equal(report.coverage.undeclared_claims, 0);
assert.ok(report.coverage.scopes > 0);
assert.equal(report.coverage.supported_scopes, report.coverage.scopes);
assert.ok(report.observations.length > 0);
const policy = JSON.parse(readFileSync(join(authority, 'policy.json'), 'utf8'));
assert.equal(policy.version, 2);
assert.notEqual(policy.producer.id, policy.reviewer.id);
for (const { record, validity } of report.observations) {
  assert.equal(validity, 'current');
  assert.equal(record.producer, 'ssh:' + policy.producer.id);
  assert.equal(record.reviewer, 'ssh:' + policy.reviewer.id);
  assert.equal(record.result, 'supports');
}
verifyInputs();
process.stdout.write(bytes);
