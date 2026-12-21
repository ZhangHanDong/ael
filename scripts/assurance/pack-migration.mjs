// Only this exact merge changes the KCL binding vocabulary, pin scheme and
// language-pack selections together. Later edits still face the usual baseline.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const prior = '9c3dc69c32aa979dd66fb5a4944e28461e6740fe';
const upstream = '4601933ebd962638d8a6786d136166516876c675';
const merge = '517a48eed3081ef5232eb2d0751df2f9449935a0';
const { values } = parseArgs({
  options: { base: { type: 'string' }, previous: { type: 'string' }, current: { type: 'string' } },
});
assert.equal(values.base, prior, 'unexpected base for the language-pack migration');
const env = { ...process.env, AEL_NO_DAEMON: '1' };
for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'AEL_BASE']) delete env[k];
const options = { env, encoding: 'utf8', timeout: 300_000, maxBuffer: 32 << 20 };
const git = (...args) => execFileSync('git', args, options).trim();
assert.equal(git('show', '-s', '--format=%P', merge), prior + ' ' + upstream);
git('merge-base', '--is-ancestor', merge, 'HEAD');

const read = (sha, path) => JSON.parse(git('show', sha + ':' + path));
const load = (sha) => ({
  plan: read(sha, 'scripts/assurance/plan.json'),
  register: read(sha, 'scripts/assurance/intents.json'),
  checklist: read(sha, 'scripts/assurance/expectations.json'),
  pins: read(sha, '.ael/ael.pins'),
});
const old = load(prior);
const next = load(merge);
assert.deepEqual(next.checklist, old.checklist);
assert.equal(next.checklist.expectations.length, 14);
assert.deepEqual([old.pins.scheme ?? 1, next.pins.scheme], [1, 2]);
const added = ['config.ael_cli::worker_threads', 'invariant.language_pack_isolation'];
assert.deepEqual(Object.keys(next.pins.entities).sort(), [...Object.keys(old.pins.entities), ...added].sort());

// Account for every upstream pin, including the one verifier that now compiles
// the fork's model in a private directory and also checks its obligations.
const replacedPins = [];
let upstreamPins = 0;
for (const [entity, groups] of Object.entries(read(upstream, '.ael/ael.pins').entities)) {
  for (const [kind, entries] of Object.entries(groups)) {
    for (const [name, pin] of Object.entries(entries)) {
      const saved = next.pins.entities[entity][kind][name];
      assert.ok(saved, name);
      if (JSON.stringify(saved) !== JSON.stringify(pin)) replacedPins.push([entity, kind, name]);
      upstreamPins++;
    }
  }
}
assert.equal(upstreamPins, 102);
assert.deepEqual(replacedPins, [[
  'operation.ael_wasm::compile_bundle', 'verifier_symbols',
  'crates::ael-wasm::src::snapshot::tests::wasm_bundle_compiles_repo_self_model_cleanly',
]]);

// Each original row consumes its replacements in order. An unlisted row must
// match in full. The split rows keep the same claim, obligation and scope.
const imports = ['typescript', 'c', 'python'];
const labels = ['c', 'go', 'python', 'rust', 'typescript'];
const moved = new Map([
  [9, imports], [10, ['rust']], [40, labels], [41, ['c']],
  [49, ['ael-langs']], [53, ['ael-langs']], [81, ['c']],
  [82, ['typescript', 'go', 'python']], [83, ['ael-langs']], [84, ['ael-langs']],
  [85, labels], [86, ['ael-langs']], [87, ['c']], [88, ['rust']],
  [89, ['typescript', 'go', 'python', 'rust']], [90, imports],
  [167, ['ael-engine']], [188, ['ael-cli']],
]);
assert.equal(next.plan.version, old.plan.version);
assert.deepEqual([old.plan.checks.length, next.plan.checks.length], [242, 261]);
const removedInputs = old.plan.inputs.filter(path => !next.plan.inputs.includes(path));
assert.deepEqual(removedInputs.sort(), labels.map(lang => 'crates/ael-ast/queries/' + lang + '/symbols.scm'));
for (const path of git('ls-tree', '-r', '--name-only', merge, 'crates').split('\n')) {
  if (/^crates\/ael-lang[\w-]+\/(Cargo\.toml|src\/symbols\.scm)$/.test(path))
    assert.ok(next.plan.inputs.includes(path), path);
}
const changes = [];
let offset = 0;
for (const [index, before] of old.plan.checks.entries()) {
  if (!moved.has(index)) {
    assert.deepEqual(next.plan.checks[offset++], before, 'unexpected change at row ' + index);
    continue;
  }
  const after = moved.get(index).map((pack) => {
    const row = next.plan.checks[offset++];
    const name = pack.startsWith('ael-') ? pack : 'ael-lang-' + pack;
    const fixed = ({ runner, verifier, share_execution, ...rest }) => ({ ...rest, tool: runner.tool });
    assert.deepEqual(fixed(row), fixed(before), before.verifier);
    assert.equal(row.runner.package, name);
    assert.ok(row.verifier.startsWith('symbol:crates/' + name + '/'));
    assert.equal(row.verifier.split('#')[1], row.runner.test.split('::').at(-1));
    return row;
  });
  changes.push({ index, before, after });
}
const additions = next.plan.checks.slice(offset);
assert.deepEqual(additions.map(row => row.claim).sort(), added);

// Each old expectation must retain its exact business property, criticality,
// source, assumptions and rejection condition. Bind it to the reviewed plan,
// allowing only the four splits/moves and the six named extra selections.
const bindings = new Map([
  ['members_1', [10, ['']]], ['resolution_1', [9, ['', '_c', '_python']]],
  ['hashes_1', [40, ['', '_go', '_python', '_rust', '_typescript']]], ['hashes_2', [41, ['']]],
]);
const commitments = old.register.commitments.map(item => ({
  ...item,
  expectations: item.expectations.flatMap(expectation => {
    if (!bindings.has(expectation.id)) return [expectation];
    const [index, suffixes] = bindings.get(expectation.id);
    const { before, after } = changes.find(change => change.index === index);
    assert.equal(expectation.verifier, before.verifier);
    assert.equal(expectation.test, before.runner.test);
    assert.equal(after.length, suffixes.length);
    return after.map(({ verifier, runner }, i) => ({
      ...expectation, id: expectation.id + suffixes[i], verifier, test: runner.test,
    }));
  }),
}));
assert.deepEqual(next.register, { ...old.register, commitments });
assert.equal(commitments.length, 32);
assert.equal(commitments.flatMap(row => row.expectations).length, 66);

function snapshot(sha, path) {
  const cli = realpathSync(path);
  const dir = mkdtempSync(join(tmpdir(), 'ael-packs-'));
  const cwd = join(dir, 'repo');
  git('worktree', 'add', '--quiet', '--detach', cwd, sha);
  try {
    const result = spawnSync(cli, ['check', '--strict', '--base', 'HEAD', '--json'], { ...options, cwd });
    if (result.error) throw result.error;
    assert.equal(result.status, sha === prior ? 1 : 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.status, 'evaluated');
    assert.ok(Object.values(report.phases).every(phase => phase === 'ran'));
    assert.equal(report.resolved_verifiers, report.total_verifiers);
    assert.equal(report.total_verifiers, sha === prior ? 338 : 359);
    if (sha === prior) {
      // The old main already had one stale file. Match the precise finding
      // on that immutable tree and require zero findings on the repaired tree.
      assert.deepEqual(report.diagnostics.map(d => [d.rule, d.severity, d.entity, d.loc.file]), [[
        'drift/verifier-modified', 'error', { kind: 'operation', id: 'ael_cli::setup_workspace' },
        'crates/ael-cli/tests/cli_e2e.rs',
      ]]);
      return { report };
    }
    assert.deepEqual(report.diagnostics, []);
    const inspect = (command, flag, filename) => JSON.parse(execFileSync(cli, [
      'assurance', command, '--require-complete', '--base', 'HEAD', '--json',
      '--plan', 'scripts/assurance/plan.json', flag, 'scripts/assurance/' + filename,
    ], { ...options, cwd }));
    const audit = inspect('audit', '--expect', 'expectations.json');
    const intent = inspect('intent', '--intents', 'intents.json');
    assert.ok(audit.passed && intent.passed);
    assert.deepEqual([audit.claims, audit.selected_checks, audit.matched_expectations], [97, 261, 14]);
    assert.deepEqual([intent.coverage.linked_obligations, intent.coverage.linked_checks], [32, 66]);
    return { report, audit, intent };
  } finally {
    git('worktree', 'remove', cwd);
    rmdirSync(dir);
  }
}
const before = snapshot(prior, values.previous);
const after = snapshot(merge, values.current);
console.log(JSON.stringify({
  prior, upstream, merge, before, after, upstreamPins, replacedPins, changes, additions,
}, null, 2));
