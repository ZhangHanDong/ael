import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';

test('all five native npm packages stage and the host wrapper runs the selected executable', () => {
  // The distribution suite stages fake executables in a fresh directory and exercises
  // both success and failure paths. It neither publishes packages nor uses a registry.
  const output = execFileSync(process.execPath, ['npm/scripts/npm-wrapper.test.mjs'], {
    encoding: 'utf8',
    timeout: 60_000,
  });
  assert.match(output, /^npm staging, docs, binary resolution, argument forwarding, exit status, and signal forwarding passed$/m);
});
