import { describe, expect, it } from 'vitest';
import type { AssuranceReport } from '../ael/schema';
import { evidenceQuality, readIntents } from './intent';

const check = {
  verifier: 'file:test.mjs',
  method: 'node_test',
  argument: 'Compare both totals.',
  mutations: ['extra'],
  independent_review: true,
  gaps: [],
  observations: [],
  status: 'unverified' as const,
};
const claim = {
  claim: 'requirement.order',
  statement: '64 units',
  critical: true,
  status: 'unverified' as const,
  assumptions: [],
  challenged_assumptions: [],
  obligations: [
    {
      id: 'sum',
      property: 'Total is 64',
      critical: true,
      status: 'unverified' as const,
      scopes: ['split', 'direct'].map((scope) => ({
        scope,
        status: 'unverified' as const,
        checks: [check],
      })),
    },
  ],
};
const report: Pick<AssuranceReport, 'claims'> = { claims: [claim] };
const entry = {
  id: 'split-order',
  claim: claim.claim,
  obligation: 'sum',
  scope: 'split',
  property: 'Total is 64',
  critical: true,
  method: check.method,
  verifier: check.verifier,
  test: 'order',
  independent_review: true,
  mutations: ['extra'],
};
const commitment = {
  id: 'quantity',
  source: { reference: 'request-1', revision: 'rev-1', excerpt: 'Includes the first four.' },
  forbidden_outcome: 'Purchasing 68.',
  expectations: [entry],
};
const register = (row: unknown) => ({ version: 1, commitments: [row] });

describe('intent links', () => {
  it('counts a critical obligation only after every scope and check is linked', () => {
    const partial = readIntents(register(commitment), report);
    expect(partial.critical).toBe(1);
    expect(partial.linked).toBe(0);
    expect(partial.gaps).toEqual([{ claim: claim.claim, obligation: 'sum', scope: 'direct' }]);
    const both = register({
      ...commitment,
      expectations: [entry, { ...entry, id: 'other', scope: 'direct' }],
    });
    expect(readIntents(both, report).linked).toBe(1);
    expect(readIntents(both, report).gaps).toEqual([]);
  });
  it('rejects substituted declarations, claimed approvals and ambiguous identities', () => {
    for (const change of [
      { property: 'Total is 68' },
      { verifier: 'file:else.mjs' },
      { scope: 'missing' },
      { method: 'cargo_test' },
      { claim: 'wrong' },
      { obligation: 'wrong' },
      { distinct_from: ['unknown'] },
    ]) {
      expect(() =>
        readIntents(register({ ...commitment, expectations: [{ ...entry, ...change }] }), report),
      ).toThrow();
    }
    for (const change of [
      { approved: true },
      { expectations: [entry, entry] },
      { source: { ...commitment.source, excerpt: ' ' } },
    ]) {
      expect(() => readIntents(register({ ...commitment, ...change }), report)).toThrow();
    }
    expect(() =>
      readIntents({ version: 1, commitments: [commitment, commitment] }, report),
    ).toThrow();
  });
  it('does not fill a gap with weaker review, method selection or fault requirements', () => {
    for (const change of [
      { critical: false },
      { test: undefined },
      { independent_review: false },
      { mutations: [] },
    ]) {
      expect(
        readIntents(register({ ...commitment, expectations: [{ ...entry, ...change }] }), report)
          .gaps,
      ).toHaveLength(2);
    }
  });
});

it('separates current reviewer claims from stale records, reuse and self-review', () => {
  const record = {
    ...entry,
    producer: 'same',
    reviewer: 'same',
    artifact: 'log',
    result: 'supports' as const,
    mutations: { extra: 'survived' as const },
  };
  const current = { validity: 'current' as const, revision: 'now', record };
  const stats = evidenceQuality({
    claims: [claim],
    observations: [
      current,
      { ...current, record: { ...record, reviewer: 'peer', mutations: { extra: 'killed' } } },
      { ...current, record: { ...record, reviewer: null, mutations: { extra: 'inconclusive' } } },
      { ...current, validity: 'stale', revision: 'then', record: { ...record, reviewer: 'old' } },
    ],
  });
  expect(stats).toMatchObject({
    current: 3,
    artifacts: 1,
    selfReviewed: 1,
    separate: 1,
    reviewers: ['peer', 'same'],
    unreviewed: 1,
    requiredReviews: 2,
    killed: 1,
    survived: 1,
    inconclusive: 1,
  });
});

it('does not link a source with changed meaning or assumptions', () => {
  const source = { ...commitment.source, claim: claim.claim, excerpt: claim.statement };
  expect(readIntents(register({ ...commitment, source }), report).commitments).toHaveLength(1);
  expect(() =>
    readIntents(register({ ...commitment, source: { ...source, excerpt: 'Replacement' } }), report),
  ).toThrow();
  expect(() =>
    readIntents(register({ ...commitment, source, assumptions: ['unexpected'] }), report),
  ).toThrow();
});
