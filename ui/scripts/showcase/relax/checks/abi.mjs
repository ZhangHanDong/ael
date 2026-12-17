import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { buildRunner, fixtures, run, runner } from './common.mjs';

const cases = {
  callbacks_from_c: ['sorted', 'bsearch'],
  extern_c_bodies: ['big', 'hfa', 'mixed', 'rect', 'many'],
  floats_and_narrow: ['floats', 'narrow'],
  struct_returns_from_c: ['div', 'cabs', 'inet_ntoa'],
  variadic_stack: ['snprintf'],
};

// Running one name at a time avoids using the interleaving of stdout and
// stderr to attribute values to a test.
test('compare thirteen C ABI outputs with rustc', (t) => {
  buildRunner();
  const temp = mkdtempSync(join(tmpdir(), 'relax-abi-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const reference = join(temp, 'cabi');
  const file = `${fixtures}/cabi.rs`;
  run('rustc', '--edition', '2021', '-O', '--test', file, '-o', reference);
  for (const [name, labels] of Object.entries(cases)) {
    const oracle = run(reference, '--exact', '--show-output', name);
    const jit = run(runner, 'test', file, name);
    assert.ok(oracle.includes(`test ${name} ... ok\n`));
    assert.ok(oracle.includes('test result: ok. 1 passed; 0 failed; 0 ignored;'));
    assert.ok(jit.includes(`test test_crate::${name} ... ok `));
    assert.ok(jit.includes('test result: 1 passed; 0 failed.'));
    const observed = (text) =>
      text.split('\n').filter((line) => labels.includes(line.split(' ')[0]));
    const expected = observed(oracle);
    assert.deepEqual(
      expected.map((line) => line.split(' ')[0]),
      labels,
    );
    assert.deepEqual(observed(jit), expected);
    console.log(name, expected);
  }
});
