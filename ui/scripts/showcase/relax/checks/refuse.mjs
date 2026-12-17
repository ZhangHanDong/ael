import assert from 'node:assert/strict';
import test from 'node:test';
import { buildRunner, live } from './common.mjs';

test('refuse bad edits and keep the closure usable', () => {
  buildRunner();
  const generic = live('generic_one_bad');
  assert.match(generic.session, /rung=refuse/);
  assert.match(generic.session, /v1\.rs:12:/);
  const closure = live('refuse_then_closure');
  assert.match(closure.session, /rung=refuse[\s\S]*rung=patch/);
  const [before, refused, after] = closure.outputs.slice(-3);
  assert.match(before, /^out Err\(/);
  assert.equal(refused, before);
  assert.equal(after, 'out Ok(304)');
});
