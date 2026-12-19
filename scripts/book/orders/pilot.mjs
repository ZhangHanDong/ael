import assert from 'node:assert/strict';
import test from 'node:test';
import { remaining } from './split.mjs';

test('count the pilot once', () => {
  const next = remaining(64, 4);
  assert.equal(next, 60);
  assert.equal(4 + next, 64);
});
