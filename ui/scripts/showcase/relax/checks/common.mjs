import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';

export const fixtures = 'libs/relax/compiler/tests';
const target = resolve('target');
export const runner = join(target, 'release/relax');

// In particular, RELAX_CHECK_REUSE_CHILD makes the parent tests return immediately.
const clean = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith('RELAX_')),
);
export function run(command, ...args) {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    maxBuffer: 8 << 20,
    env: {
      ...clean,
      CARGO_TARGET_DIR: target,
      CARGO_NET_OFFLINE: 'true',
      RELAX_OFFLINE: '1',
      RELAX_STD: resolve('libs/relax/compiler/std'),
      PYTHONDONTWRITEBYTECODE: '1',
    },
  });
  if (result.error) throw result.error;
  const text = result.stdout + result.stderr;
  assert.equal(result.status, 0, `${[command, ...args].join(' ')}\n${text.slice(-4000)}`);
  return text;
}

export function buildRunner() {
  run(
    'cargo',
    'build',
    '--release',
    '--locked',
    '--offline',
    '-p',
    'relax-runner',
    '--bin',
    'relax',
  );
}

export function requireCases(text, expected) {
  const matches = [...text.matchAll(/^(PASS|FAIL|XFAIL|XPASS)\s+(\S+)/gm)];
  assert.ok(expected.length > 0 && new Set(expected).size === expected.length);
  assert.deepEqual(
    matches.map((m) => [m[1], m[2]]).sort(),
    expected.map((s) => ['PASS', s]).sort(),
    'Every requested case must pass exactly once',
  );
  assert.deepEqual(text.match(/^live cases: .*$/gm), [
    `live cases: ${expected.length} pass, 0 fail, 0 xfail, 0 xpass`,
  ]);
}

export function live(name) {
  const text = run(
    'python3',
    `${fixtures}/live/run_cases.py`,
    '--makepad',
    runner,
    '--only',
    name,
    '--verbose',
    '--timeout',
    '180',
  );
  requireCases(text, [name]);
  const session = text.split(`---- ${name} live (exit 0)\n`)[1]?.split('\n----')[0];
  assert.ok(session, `Missing live session for ${name}`);
  const outputs = session.match(/^out .+$/gm) ?? [];
  const edits = session.match(/^(?:edit .*rung=| +rolled back patch ).*$/gm) ?? [];
  console.log(
    name,
    outputs,
    edits.map((s) => s.match(/rung=(\w+)/)?.[1] ?? 'rollback'),
  );
  return { session, outputs };
}

export function cacheTests(names) {
  const expected = names.map((name) => `check_reuse_tests::${name}`);
  const text = run(
    'cargo',
    'test',
    '--release',
    '--locked',
    '--offline',
    '-p',
    'relax-compiler',
    '--lib',
    '--',
    '--exact',
    '--test-threads=1',
    '--color',
    'never',
    ...expected,
  );
  const passed = [...text.matchAll(/^test (\S+) \.\.\. ok$/gm)].map((m) => m[1]);
  assert.deepEqual(passed.sort(), expected.sort());
  assert.ok(text.includes(`test result: ok. ${names.length} passed; 0 failed; 0 ignored;`));
  console.log('release libtest', passed);
}
