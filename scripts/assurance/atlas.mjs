import { test } from 'node:test';
import { runVitest } from './suites.mjs';

test('projection and ELK preserve entities and route the system map', (t) => {
  runVitest(t, {
    'src/atlas/projection.test.ts': [
      'self: drops nothing (system, rail and the interiors cover every entity)',
      'self: system edges join drawn nodes, uses and forbids between components',
    ],
    'src/atlas/elk.test.ts': [
      'self: the default system level is sound',
      'draws the same layout whatever order its input comes in',
      'routes an unrouted edge orthogonally from one box to the other',
    ],
  });
});
