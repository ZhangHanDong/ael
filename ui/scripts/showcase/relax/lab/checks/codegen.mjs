import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { build, project, run, runner } from './common.mjs';

// Independent fixed-width arithmetic, with rotation expressed by splitting
// the value at a power of two. Inputs include every shift count and both signs.
function reference(input) {
  const x = BigInt(input);
  const width = 2n ** 32n;
  const y = (x * 1664525n + 1013904223n) % width;
  const shift = x % 32n;
  const cut = 2n ** (x % 2n === 0n ? 32n - shift : shift);
  const bits = (y % cut) * (width / cut) + y / cut;
  const sum =
    [x, y, bits, width - 1n - x].slice(0, 1 + (input % 4)).reduce((a, b) => a + b) % width;
  const signed = BigInt.asIntN(32, x) >> shift;
  return [x, y, bits, sum, signed].join(' ');
}

test('compare 263 native and JIT rows with a BigInt reference', (t) => {
  build();
  const source = readFileSync('ael-checks/codegen.rs', 'utf8');
  const cwd = project(t, source);
  const inputs = [
    ...Array.from({ length: 256 }, (_, i) => i),
    256,
    65535,
    65536,
    2147483647,
    2147483648,
    4294967294,
    4294967295,
  ];
  assert.equal(new Set(inputs).size, 263);
  const expected = `${inputs.map(reference).join('\n')}\n`;
  const binary = join(cwd, 'native');
  run('rustc', ['--edition=2021', '-O', 'src/main.rs', '-o', binary], { cwd });
  const native = run(binary, ['256'], { cwd }).stdout;
  const jit = run(runner, ['run', '--no-live', '--quiet', 'paired', '--', '256'], { cwd }).stdout;
  assert.equal(native, expected);
  assert.equal(jit, expected);
  console.log('rustc, Relax and independent reference agree', inputs.length, 'rows');
});
