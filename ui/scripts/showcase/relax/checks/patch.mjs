import assert from 'node:assert/strict';
import test from 'node:test';
import { buildRunner, live } from './common.mjs';

test('publish both changes across files', () => {
  buildRunner();
  const { outputs } = live('multi_file');
  assert.deepEqual(outputs.slice(-3), [
    'out 70 deep-v0',
    'out 77 deep-v0',
    'out 77 deep-v2 root-v2',
  ]);
});
