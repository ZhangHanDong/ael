import { test } from 'node:test';
import { runVitest } from './suites.mjs';

test('the Workbench keeps managed deliveries and evidence forecasts separate', (t) => {
  runVitest(t, {
    'src/delivery/managed.test.ts': [
      'shows a saved run only for matching worktree inputs, generation and declarations',
      'rejects mismatched totals, duplicated identities and receipts presented as forecasts',
      'requires the generated closed contracts at the delivery and comparison boundaries',
      'keeps map links and selects delivery only for actual obligations or a saved result',
    ],
  });
});
