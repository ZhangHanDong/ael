import { test } from 'node:test';
import { runVitest } from './suites.mjs';

test('live reports match the strict generated schema and rule registry', (t) => {
  runVitest(t, {
    'src/ael/schema.test.ts': [
      'exist for every workspace',
      'rejects a key the engine does not emit',
      'Rule enum matches live `ael doc rules --json` registry',
      'generated artifacts match live `ael dev json-schema --all`',
    ],
  });
});
