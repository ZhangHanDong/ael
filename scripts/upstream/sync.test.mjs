import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

function fixture(t, manifest = 'ael.pins') {
  const temp = realpathSync(mkdtempSync(join(tmpdir(), 'ael-fork-')));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const cwd = join(temp, 'fork');
  const out = join(temp, 'review');
  mkdirSync(cwd);
  const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
  for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']) delete env[key];
  const opts = { cwd, env, encoding: 'utf8', timeout: 30000 };
  const git = (...args) => execFileSync('git', args, opts).trim();
  const file = (name, text) => {
    mkdirSync(dirname(join(cwd, name)), { recursive: true });
    writeFileSync(join(cwd, name), text);
  };
  const commit = (name) => {
    git('add', '.');
    git('commit', '-qm', name);
    return git('rev-parse', 'HEAD');
  };
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.invalid');
  file(
    `.ael/${manifest}`,
    JSON.stringify({
      entities: {
        rule: {
          verifier_symbols: { bound: { file: 'unit.rs' } },
          verifier_files: { 'run.sh': {} },
        },
      },
    }),
  );
  file('unit.rs', 'test');
  file('run.sh', 'check');
  file('editor', 'initial');
  const base = commit('base');
  git('switch', '-qc', 'source');
  const finish = () => {
    const upstream = commit('upstream');
    git('update-ref', 'refs/remotes/upstream/main', upstream);
    git('switch', '-q', 'main');
    file('editor', 'my work');
    const fork = commit('fork');
    file('draft', 'keep');
    return { upstream, fork };
  };
  const check = (status, ...args) => {
    const result = spawnSync(
      process.execPath,
      [fileURLToPath(new URL('./sync.mjs', import.meta.url)), '--offline', '--json', ...args],
      opts,
    );
    assert.equal(result.status, status, result.stderr);
    assert.equal(git('status', '--porcelain'), '?? draft');
    assert.equal(git('branch', '--show-current'), 'main');
    return status === 2 ? result.stderr : JSON.parse(result.stdout);
  };
  return { out, git, file, commit, base, finish, check };
}

test('a clean upstream merge stages the inspected tree outside a dirty fork', (t) => {
  const f = fixture(t);
  f.file('upstream', 'new');
  const { fork, upstream } = f.finish();
  const preview = f.check(0);
  assert.equal(preview.status, 'clean');
  assert.equal(preview.base, f.base);
  assert.equal(preview.upstream, upstream);
  assert.equal(preview.behind, 1);
  assert.equal(preview.ahead, 1);
  assert.equal(f.check(0, '--prepare', f.out).tree, preview.tree);
  assert.equal(f.git('-C', f.out, 'write-tree'), preview.tree);
  assert.equal(f.git('-C', f.out, 'rev-parse', 'MERGE_HEAD'), upstream);
  assert.equal(f.git('rev-parse', 'HEAD'), fork);
  assert.equal(readFileSync(join(f.out, 'editor'), 'utf8'), 'my work');
  assert.equal(readFileSync(join(f.out, 'upstream'), 'utf8'), 'new');
});

test('a single improvement can be staged while the full merge conflicts', (t) => {
  const f = fixture(t);
  f.file('editor', 'upstream change');
  f.commit('conflict');
  f.file('a file', 'change');
  const { fork, upstream } = f.finish();
  const preview = f.check(1, '--prepare', f.out);
  assert.deepEqual(preview.conflicts, ['editor']);
  assert.equal(preview.tree, null);
  assert.equal(existsSync(f.out), false);
  f.check(2, '--pick', fork);
  f.check(2, '--pick', 'HEAD');
  const picked = f.check(0, '--pick', upstream, '--prepare', f.out);
  assert.equal(picked.files, 1);
  assert.equal(f.git('-C', f.out, 'diff', '--cached', '--name-only'), 'a file');
  assert.equal(f.git('rev-parse', 'HEAD'), fork);
});

for (const manifest of ['ael.lock', 'ael.pins']) {
  test(`${manifest} refuses unattended changes to bound files, specs and workflows`, (t) => {
    const f = fixture(t, manifest);
    for (const name of ['unit.rs', 'run.sh', '.github/workflows/check.yml', '.ael/tasks.k'])
      f.file(name, 'updated');
    f.finish();
    const result = f.check(1, '--prepare', f.out);
    assert.equal(result.status, 'review');
    assert.deepEqual(result.protected, ['.ael/tasks.k', 'run.sh', 'unit.rs']);
    assert.deepEqual(result.workflows, ['.github/workflows/check.yml']);
    assert.equal(existsSync(f.out), false);
  });
}

test('a review cannot replace an existing directory or land inside the checkout', (t) => {
  const f = fixture(t);
  f.file('notes', 'new');
  f.finish();
  f.check(2, '--prepare', 'local');
  mkdirSync(f.out);
  f.check(2, '--prepare', f.out);
  assert.equal(f.git('branch', '--list', 'sync/*'), '');
  f.git('update-ref', 'refs/remotes/upstream/main', f.base);
  assert.equal(f.check(0).status, 'current');
  assert.deepEqual(f.check(0, '--list').picks, []);
});

test('individual previews distinguish unrelated patches, reviewer-only files and conflicts', (t) => {
  const f = fixture(t);
  f.file('editor', 'conflict');
  f.commit('conflicting');
  f.file('run.sh', 'replace');
  f.commit('bound');
  f.file('ui/src/delivery/new.ts', 'new');
  f.file('ui/src/Workbench.tsx', 'host');
  f.file('ui/src/app/subjects/Check.tsx', 'entry point');
  f.file('ui/src/review/inspection.ts', 'reader');
  f.file('ui/src/review/unrelated.ts', 'other');
  const { upstream } = f.finish();
  const result = f.check(1, '--list');
  assert.deepEqual(
    result.picks.map((p) => [p.status, p.title]),
    [
      ['conflicts', 'conflicting'],
      ['review', 'bound'],
      ['clean', 'upstream'],
    ],
  );
  assert.deepEqual(result.delivery, [
    'ui/src/Workbench.tsx',
    'ui/src/app/subjects/Check.tsx',
    'ui/src/delivery/new.ts',
    'ui/src/review/inspection.ts',
  ]);
  assert.equal(result.picks[2].target, upstream);
  f.check(2, '--list', '--prepare', f.out);
  f.check(2, '--list', '--pick', upstream);
  assert.equal(existsSync(f.out), false);
});
