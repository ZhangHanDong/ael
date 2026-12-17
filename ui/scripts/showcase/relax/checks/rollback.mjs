import assert from 'node:assert/strict';
import test from 'node:test';
import { buildRunner, live } from './common.mjs';

test('restore the pair before a later patch', () => {
  buildRunner();
  const { session, outputs } = live('rollback_then_edit');
  assert.match(
    session,
    /panic[\s\S]*rolled back patch [\s\S]*out 4 4[\s\S]*rung=patch[\s\S]*out 4 10/,
  );
  assert.deepEqual(outputs.slice(-3), ['out 4 4', 'out 4 4', 'out 4 10']);
});
