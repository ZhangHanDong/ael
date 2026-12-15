import { test } from 'node:test';
import { runVitest } from './suites.mjs';

test('released WASI compiler emits a strictly typed self workspace', (t) => {
  runVitest(t, {
    'src/ael/wasm.test.ts': [
      'compiles the repository self-spec in memory and satisfies every strict Workbench schema',
    ],
  });
});
