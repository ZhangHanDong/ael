import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

function setup(t) {
  const path = mkdtempSync(join(tmpdir(), 'ael-delivery-'));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  const source = gunzipSync(
    readFileSync(new URL('../../ui/scripts/site/delivery/tokio-before.json.gz', import.meta.url)),
  );
  const report = JSON.parse(source);
  const file = join(path, 'report.json');
  writeFileSync(file, source);
  const run = (...args) =>
    spawnSync(
      process.execPath,
      [fileURLToPath(new URL('./delivery.mjs', import.meta.url)), '--run', path, ...args],
      { encoding: 'utf8', timeout: 30000 },
    );
  return { report, file, run };
}
const task = ['--request', '取消写入会留下数据吗？', '--changes', '核对已有测试'];
const claim = ['--claim', 'operation.fs::file_write'];

test('packing a task preserves the full failed project and uses its own revision', (t) => {
  const { report, file, run } = setup(t);
  const before = readFileSync(file);
  const result = run(
    ...task,
    ...claim,
    '--claim',
    report.assurance.claims.find((c) => c.claim !== claim[1]).claim,
  );
  assert.equal(result.status, 0, result.stderr);
  const output = JSON.parse(result.stdout);
  assert.equal(output.format, 'ael-delivery/1');
  assert.deepEqual(output.report, report);
  assert.equal(output.report.assurance.passed, false);
  assert.equal(output.task.revision, report.assurance.revision);
  assert.equal(output.task.request, task[1]);
  assert.equal(output.task.claims.length, 2);
  assert.equal(output.task.claims[0], claim[1]);
  assert.deepEqual(readFileSync(file), before);
});

test('reject invalid scopes, empty task fields and incomplete reports without emitting a bundle', (t) => {
  const { file, run } = setup(t);
  for (const args of [
    task,
    [...task, ...claim, ...claim],
    [...task, '--claim', 'unknown'],
    ['--request', ' ', '--changes', 'x', ...claim],
    ['--request', 'x'.repeat(8001), '--changes', 'x', ...claim],
  ]) {
    const result = run(...args);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
  }
  writeFileSync(file, '{}');
  assert.equal(run(...task, ...claim).status, 2);
});
