import assert from 'node:assert/strict';
import test from 'node:test';
import { buildRunner, fixtures, run, runner } from './common.mjs';

// The pinned protocol test drives a private live process and checks all six
// rows, a stale group query, the two verdicts and an included file edit.
// Retain the observed rows and event identifiers in the TAP log as well.
test('distinguish inherited passes and the reverted run', () => {
  buildRunner();
  const text = run(
    'python3',
    '-c',
    `
import json, runpy, sys
script = sys.argv.pop(1)
g = runpy.run_path(script, run_name="__main__")
print(json.dumps({
    "rows": g["got"],
    "events": [{k:g[name][k] for k in ("seq","group","faulted","reverted") if k in g[name]}
               for name in ("edited","faulted","undone")],
}))
`,
    `${fixtures}/live_test_results/run.py`,
    runner,
  );
  const [result, json] = text.trim().split('\n');
  assert.equal(result, 'live_test_results: ok');
  const { rows, events } = JSON.parse(json);
  console.log({ rows, events });
  assert.deepEqual(rows, {
    value_is_one: ['failed', true],
    independent: ['passed', false],
    fresh_statics: ['passed', true],
    chained_hook: ['passed', true],
    filtered: ['filtered', false],
    ignored: ['ignored', false],
  });
  const [edit, fault, undo] = events;
  assert.ok(edit.seq < fault.seq && fault.seq < undo.seq && edit.group < fault.group);
  assert.equal(undo.group, fault.group);
  assert.deepEqual(fault.faulted, [fault.group]);
  assert.deepEqual(undo.reverted, [fault.group]);
});
