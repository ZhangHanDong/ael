import { test } from 'node:test';
import { runVitest } from './suites.mjs';

test('the Workbench rejects inconsistent assurance snapshots', (t) => {
  runVitest(t, {
    'src/review/assurance.test.ts': [
      'retains declared gaps on supported cases and rejects blocked phases or omitted limits',
      'rejects unknown schemas, substituted declarations, mislinked records and inconsistent counts',
      'rejects unsupported verdicts even when the reported totals agree',
      'requires review and killed mutations on the same supporting observation',
      'retains a conflicting observation pair and refuses a pass over it',
    ],
  });
});
