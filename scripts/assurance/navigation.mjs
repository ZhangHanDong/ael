import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { test } from 'node:test';
import { runVitest } from './suites.mjs';

test('the active workspace follows the selected route', (t) => {
  runVitest(t, {
    'src/ael/api.test.ts': ['derives the active workspace from the route, not the served pathname'],
  });
});

test('switching system views preserves the selected entity in Chromium', (t) => {
  const name = 'at= selection survives switching between system views';
  const dir = mkdtempSync(join(tmpdir(), 'ael-navigation-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const report = join(dir, 'playwright.json');
  execFileSync(process.execPath, [
    'node_modules/@playwright/test/cli.js', 'test', 'journeys.spec.ts', '--grep', name + '$',
    '--project=chromium', '--workers=1', '--retries=0', '--reporter=json', '--trace=off',
    '--output', join(dir, 'artifacts'),
  ], {
    cwd: 'ui',
    timeout: 220_000,
    env: {
      ...process.env,
      // Direct Node execution does not add the UI's Vite binary to the server path.
      PATH: [resolve('ui/node_modules/.bin'), process.env.PATH].join(delimiter),
      AEL_NO_DAEMON: '1',
      PLAYWRIGHT_JSON_OUTPUT_FILE: report,
    },
  });
  const { stats, errors, suites } = JSON.parse(readFileSync(report, 'utf8'));
  assert.deepEqual(errors, []);
  assert.equal(stats.expected, 1);
  assert.equal(stats.skipped + stats.unexpected + stats.flaky, 0);
  const collect = (nodes) => nodes.flatMap((s) => [...(s.specs ?? []), ...collect(s.suites ?? [])]);
  const specs = collect(suites);
  assert.equal(specs.length, 1);
  assert.equal(specs[0].title, name);
  assert.equal(specs[0].tests[0].results[0].status, 'passed');
  t.diagnostic(name);
});
