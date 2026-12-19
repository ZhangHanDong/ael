import assert from 'node:assert/strict';
import test from 'node:test';
import { remaining } from './split.mjs';

test('stop when all units are ordered', () => {
  assert.equal(remaining(64, 64), 0);
});
