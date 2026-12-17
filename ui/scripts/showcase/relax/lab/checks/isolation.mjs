import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { build, run } from './common.mjs';

const observations = [
  ['seed', 11, 73],
  ['original', 12, 73],
  ['patch', 22, 73],
  ['refuse', 32, 73],
  ['fault', 32, 73],
  ['rollback', 42, 73],
  ['retry', 142, 73],
  ['reverse', 142, 173],
];

function verify(trace) {
  const rows = trace
    .trim()
    .split('\n')
    .map((line) => {
      const [phase, ...data] = line.split(' ');
      assert.equal(data.length, 3);
      assert.ok(data.every((n) => /^\d+$/.test(n) && Number.isSafeInteger(Number(n))));
      return [phase, ...data.map(Number)];
    });
  assert.deepEqual(
    rows.map((row) => row.slice(0, 3)),
    observations,
  );
  let count = 0;
  for (const [, , , samples] of rows.slice(0, -1)) {
    assert.ok(samples > count, 'worker must make progress across each phase');
    count = samples;
  }
  const mismatches = rows.at(-1)[3];
  assert.equal(mismatches, 0, 'B observed a transient change');
}

test('observe two live domains across edits and rollback', (t) => {
  const lib = build();
  const tmp = mkdtempSync(join(tmpdir(), 'relax-domain-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const probe = join(tmp, 'probe');
  run('rustc', [
    '--edition=2021',
    '--extern',
    `relax_compiler=${lib}`,
    '-L',
    `dependency=${dirname(lib)}`,
    'ael-checks/domain.rs',
    '-o',
    probe,
  ]);
  const normal = run(probe, []).stdout;
  console.log('live observer', normal);
  verify(normal);
  const control = run(probe, ['--contaminate']).stdout;
  console.log('transient write control', control);
  // The control must fail the same check, for the specific value mismatch.
  assert.throws(
    () => verify(control),
    (e) =>
      e.code === 'ERR_ASSERTION' &&
      e.actual > 0 &&
      e.message.startsWith('B observed a transient change'),
  );
});
