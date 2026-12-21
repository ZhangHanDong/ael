import { test } from 'node:test';
import { runVitest } from './suites.mjs';

test('projection and ELK preserve entities and route the system map', (t) => {
  runVitest(t, {
    'src/atlas/projection.test.ts': [
      'self: drops nothing (expanded system, rail and the interiors cover every entity)',
      'self: every system entity stands for a drawn node or a rail entry',
      'self: system edges join drawn nodes, uses and forbids between components',
    ],
    'src/atlas/elk.test.ts': [
      'self: the default system level is sound',
      'self: the whole system, every container open, is sound',
      'draws the same layout whatever order its input comes in',
      'routes an unrouted edge orthogonally from one box to the other',
    ],
  });
});
