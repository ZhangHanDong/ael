import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// Vitest can exit successfully with a conditional test skipped. Require the
// reviewed assertions by file and title, and a fresh report for each execution.
export function runVitest(t, cases) {
  const dir = mkdtempSync(join(tmpdir(), 'ael-vitest-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const report = join(dir, 'result.json');
  const files = Object.keys(cases);
  execFileSync(process.execPath, [
    'node_modules/vitest/vitest.mjs', 'run', '--maxWorkers=2', '--reporter=default',
    '--reporter=json', '--outputFile.json=' + report, ...files,
  ], { cwd: 'ui', timeout: 240_000, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  const result = JSON.parse(readFileSync(report, 'utf8'));
  assert.equal(result.success, true);
  assert.equal(result.numTotalTests, result.numPassedTests);
  assert.equal(result.testResults.length, files.length);
  for (const [file, titles] of Object.entries(cases)) {
    const suite = result.testResults.find((entry) => entry.name === resolve('ui', file));
    assert.equal(suite?.status, 'passed', file);
    for (const check of suite.assertionResults) assert.equal(check.status, 'passed', check.fullName);
    for (const title of titles) {
      assert.equal(suite.assertionResults.filter((item) => item.title === title).length, 1, title);
    }
    t.diagnostic(JSON.stringify({ file, passed: suite.assertionResults.length, required: titles }));
  }
}
