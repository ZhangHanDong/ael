import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';

test('history retains decisions and assumptions for ASCII and UTF-8 filenames', (t) => {
  // rstest exposes the two generated cases to libtest, not the function itself.
  const base = 'render::tests::context_history_scan::history_walks_renames_decisions_assumptions_and_spec_filenames';
  const cases = [base + '::case_1_ascii_spec_file', base + '::case_2_utf8_spec_file'];
  const stdout = execFileSync('cargo', [
    'test', '--locked', '--package', 'ael-cli', '--bin', 'ael',
    '--', '--exact', '--format', 'pretty', '--color', 'never', ...cases,
  ], {
    encoding: 'utf8',
    timeout: 240_000,
    env: { ...process.env, AEL_NO_DAEMON: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const passed = stdout.split(/\r?\n/).filter((line) => line.startsWith('test ' + base));
  assert.deepEqual(passed.sort(), cases.map((name) => 'test ' + name + ' ... ok'));
  assert.match(stdout, /^test result: ok\. 2 passed; 0 failed; 0 ignored;/m);
  for (const name of cases) t.diagnostic(name);
});
