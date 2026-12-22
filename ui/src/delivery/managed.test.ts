import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it, vi } from 'vitest';
import {
  CheckReport,
  DeliverySnapshot,
  type EvidenceDiff,
  type EvidencePoint,
  GraphReport,
} from '../ael/schema';
import { chooseStartView, prefersMap } from '../app/startView';
import { localRun } from '../review/current';
import { readComparison } from './diff';

function capture(): DeliverySnapshot {
  const raw = JSON.parse(
    gunzipSync(
      readFileSync(new URL('../../scripts/site/delivery/relax-lab.json.gz', import.meta.url)),
    ).toString(),
  );
  const data = CheckReport.parse(raw);
  if (data.status !== 'evaluated' || !data.assurance) throw new Error('Missing saved report');
  const report = data.assurance;
  const origin: EvidencePoint = {
    revision: report.revision,
    workspace: 'indexed',
    platform: 'aarch64-macos',
    plan: 'plan',
    toolchain: 'toolchain',
    commit: null,
    dirty: null,
    collected_at: null,
    independent_approval: null,
    coverage: report.coverage,
    declared_gaps: report.claims.reduce((n, c) => n + (c.declared_gaps?.length ?? 0), 0),
    require_complete: report.require_complete,
    passed: report.passed,
  };
  return DeliverySnapshot.parse({
    version: 1,
    generation: 2,
    attempt: 'completed',
    inputs: 'matching',
    current_workspace: 'indexed',
    latest: { generation: 2, origin, report, comparison: null },
  });
}

function source(data: DeliverySnapshot) {
  if (!data.latest) throw new Error('Missing completed run');
  return { ...data.latest.report, revision: 'indexed' };
}

it('shows a saved run only for matching worktree inputs, generation and declarations', () => {
  const saved = capture();
  const current = source(saved);
  expect(localRun(saved, current).state).toBe('matching');
  expect(localRun({ ...saved, current_workspace: 'changed' }, current).state).toBe('changed');
  expect(localRun({ ...saved, inputs: 'changed' }, current).state).toBe('changed');
  expect(localRun({ ...saved, inputs: 'blocked' }, current).state).toBe('blocked');
  expect(localRun({ ...saved, inputs: 'unknown' }, current).state).toBe('unknown');
  for (const attempt of ['failed', 'collecting'] as const) {
    const run = localRun({ ...saved, generation: 3, attempt }, current);
    expect(run.state).toBe(attempt);
    expect(run.latest?.generation).toEqual(2);
  }
  expect(localRun({ ...saved, generation: 3 }, current).state).toBe('unavailable');
  expect(localRun({ ...saved, latest: null }, current).state).toBe('unavailable');
  expect(localRun(saved, { ...current, claims: current.claims.slice(1) }).state).toBe(
    'unavailable',
  );
  if (!saved.latest) throw new Error('Missing saved delivery');
  saved.latest.origin.independent_approval = true;
  expect(localRun(saved, current).state).toBe('unavailable');
  saved.latest.origin.independent_approval = null;
  saved.latest.report.observations.splice(0, 1);
  expect(localRun(saved, current).state).toBe('unavailable');
});

function comparison(): EvidenceDiff {
  const last = capture().latest;
  if (!last) throw new Error('Expected delivery');
  const checks = last.report.observations.map(({ record: r }) => ({
    check: {
      claim: r.claim,
      obligation: r.obligation,
      scope: r.scope,
      verifier: r.verifier,
      method: r.method,
    },
    previously_selected: true,
    before: 'verified_within_scope' as const,
    after: 'verified_within_scope' as const,
    disposition: 'verified_within_scope' as const,
    execution: {
      reason: 'new' as const,
      executed_at_revision: last.origin.revision,
      shared_with: null,
      changed_packages: [],
    },
  }));
  return {
    version: 1,
    mode: 'runs',
    from: last.origin,
    to: last.origin,
    checks,
    changes: [],
    totals: {
      added_claims: 0,
      removed_claims: 0,
      added_scopes: 0,
      removed_scopes: 0,
      removed_selections: 0,
      missing_selections: 0,
      undeclared_selections: 0,
      reused: 0,
      shared: 0,
      executions: checks.length,
    },
    graph: null,
    intent_passed: null,
    audit_passed: null,
  };
}

it('rejects mismatched totals, duplicated identities and receipts presented as forecasts', () => {
  const valid = comparison();
  expect(readComparison(valid)).toEqual(valid);
  expect(() => readComparison({ ...valid, mode: 'workspace', audit_passed: true })).toThrow();
  expect(() => readComparison({ ...valid, totals: { ...valid.totals, reused: 1 } })).toThrow();
  const [row, ...rest] = valid.checks;
  if (!row) throw new Error('Missing check');
  expect(() => readComparison({ ...valid, checks: [row, row, ...rest] })).toThrow();
  expect(() =>
    readComparison({ ...valid, checks: [{ ...row, after: 'refuted' }, ...rest] }),
  ).toThrow();
  expect(() =>
    readComparison({
      ...valid,
      checks: [{ ...row, execution: { ...row.execution, shared_with: row.check } }, ...rest],
    }),
  ).toThrow();
});

it('requires the generated closed contracts at the delivery and comparison boundaries', () => {
  const saved = capture();
  for (const [name, value] of [
    ['version', 2],
    ['latest', undefined],
    ['attempt', 'passed'],
    ['path', 'report.json'],
  ] as const) {
    expect(DeliverySnapshot.safeParse({ ...saved, [name]: value }).success).toBe(false);
  }
  const diff = comparison();
  for (const patch of [
    { version: 0 },
    { checks: undefined },
    { approver: 'local' },
    { from: { ...diff.from, extra: true } },
    { to: { ...diff.to, plan: undefined } },
  ]) {
    expect(() => readComparison({ ...diff, ...patch })).toThrow();
  }
});

it('keeps map links and selects delivery only for actual obligations or a saved result', async () => {
  const bare = GraphReport.parse({ view: 'query', matches: [], query: '*' });
  const local = vi.fn(async () => null);
  expect(await chooseStartView(bare, local)).toBe('graph');
  expect(await chooseStartView(bare, async () => capture())).toBe('delivery');
  const graph = GraphReport.parse({
    view: 'query',
    query: '*',
    matches: [
      {
        entity: {
          key: { id: 'service', kind: 'component' },
          body: { Component: { external: false, visibility: 'public' } },
          title: 'Service',
          statement: 'Service definition.',
        },
        impl_binding: {
          obligations: [
            {
              id: 'limit',
              property: 'Bound the queue.',
              scopes: ['local'],
              critical: true,
              requires: [
                {
                  method: 'node_test',
                  independent_review: false,
                  verifier: { kind: 'file', path: 'limit.mjs' },
                  argument: 'Observe the limit.',
                },
              ],
            },
          ],
        },
      },
    ],
  });
  local.mockClear();
  expect(await chooseStartView(graph, local)).toBe('delivery');
  expect(local).not.toHaveBeenCalled();
  expect(prefersMap({ view: 'context' })).toBe(true);
  expect(prefersMap({ open: 'none' })).toBe(true);
  expect(prefersMap({ ports: false })).toBe(true);
  expect(prefersMap({ theme: 'dark' })).toBe(false);
});
