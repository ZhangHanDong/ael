import assert from 'node:assert/strict';
import test from 'node:test';
import { buildRunner, live } from './common.mjs';

test('distinguish stacked and resumed calls from fresh calls', () => {
  buildRunner();
  assert.deepEqual(live('body_on_stack').outputs.slice(-2), ['out stacked 31', 'out fresh 4100']);
  assert.deepEqual(live('async_body').outputs.slice(-6), [
    'out resumed 71',
    'out fresh 41',
    'out resumed 72',
    'out fresh 42',
    'out resumed 72',
    'out fresh 43',
  ]);
});
