import { test } from 'node:test';
import { runVitest } from './suites.mjs';

test('released WASI compiler accounts for missing evidence by obligation and scope', (t) => {
  runVitest(t, {
    'src/ael/assurance-wasm.test.ts': [
      'counts one missing critical obligation across two named scopes without inventing support',
    ],
  });
});
