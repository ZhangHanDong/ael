import { describe, expect, it } from 'vitest';
import type { AssuranceReport, CheckReport } from '../ael/schema';
import { criticalGap, filterClaims, readSnapshot } from './assurance';

function firstOf<T>(rows: T[]): T {
  const item = rows[0];
  if (!item) throw new Error('Missing row in fixture');
  return item;
}

function fixture(): AssuranceReport {
  return {
    revision: 'current',
    context: '',
    require_complete: false,
    passed: true,
    coverage: {
      claims: 2,
      undeclared_claims: 1,
      obligations: 1,
      scopes: 1,
      supported_scopes: 1,
      evaluated_scopes: 1,
      refuted_scopes: 0,
      conflicting_scopes: 0,
      critical_gaps: 0,
      stale_records: 0,
    },
    observations: [
      {
        validity: 'current',
        revision: 'current',
        record: {
          claim: 'operation.queue::push',
          scope: 'full',
          obligation: 'cap',
          method: 'cargo_test',
          verifier: 'symbol:tests/queue.rs#attempt',
          producer: 'runner',
          artifact: 'abc.log',
          result: 'supports',
        },
      },
    ],
    claims: [
      {
        claim: 'operation.queue::push',
        statement: 'Bounded writes',
        critical: false,
        assumptions: [],
        challenged_assumptions: [],
        status: 'verified_within_scope',
        obligations: [
          {
            critical: true,
            id: 'cap',
            property: 'Reject ninth item',
            status: 'verified_within_scope',
            scopes: [
              {
                scope: 'full',
                status: 'verified_within_scope',
                checks: [
                  {
                    method: 'cargo_test',
                    verifier: 'symbol:tests/queue.rs#attempt',
                    status: 'verified_within_scope',
                    argument: 'Observe refusal',
                    gaps: [],
                    independent_review: false,
                    mutations: [],
                    observations: [0],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        claim: 'requirement.docs',
        statement: 'Help',
        critical: false,
        assumptions: [],
        challenged_assumptions: [],
        status: 'unverified',
        obligations: [],
      },
    ],
  };
}
const checked = (assurance: AssuranceReport): CheckReport => ({
  status: 'evaluated',
  phases: {
    spec_compile: 'ran',
    static_graph: 'ran',
    code_boundaries: 'ran',
    drift_and_pins: 'ran',
  },
  strict: false,
  entities: 2,
  active_changes: [],
  diagnostics: [],
  coverage: { modeled_public_symbols: 0, total_public_symbols: 0 },
  resolved_verifiers: 1,
  total_verifiers: 1,
  assurance,
});

function subject(report: AssuranceReport) {
  const claim = firstOf(report.claims);
  const obligation = firstOf(claim.obligations);
  const scope = firstOf(obligation.scopes);
  const check = firstOf(scope.checks);
  const observation = firstOf(report.observations);
  return { claim, obligation, scope, check, observation };
}

describe('assurance matrix', () => {
  it('retains declared gaps on supported cases and rejects blocked phases or omitted limits', () => {
    const live = fixture();
    const { claim } = subject(live);
    claim.declared_gaps = ['Restart after a crash'];
    const input = checked(live);
    expect(readSnapshot(input, live)).toEqual(live);
    expect(filterClaims(live, 'All gaps', 'restart')).toEqual([claim]);
    expect(() => readSnapshot(checked(fixture()), live)).toThrow(/Different assurance plan/);
    if (input.status !== 'evaluated') throw new Error('Expected an evaluated report');
    input.phases.drift_and_pins = 'blocked';
    expect(() => readSnapshot(input, live)).toThrow(/blocked/);
  });
  it('filters by individual critical obligations and searches properties, scopes and verifiers', () => {
    const report = fixture();
    for (const query of ['ninth', 'FULL', 'attempt', 'cargo_test']) {
      expect(filterClaims(report, 'Supported', query).map((c) => c.claim)).toEqual([
        'operation.queue::push',
      ]);
    }
    expect(filterClaims(report, 'All gaps', '')).toEqual([report.claims[1]]);
    expect(filterClaims(report, 'Critical gaps', '')).toEqual([]);
    const first = report.claims[0];
    const obligation = first?.obligations[0];
    if (!first || !obligation) throw new Error('Missing fixture');
    obligation.status = 'inconclusive';
    expect(criticalGap(first)).toBe(true);
    expect(criticalGap({ ...first, critical: true, obligations: [] })).toBe(true);
  });
  it('allows a changed revision with the same obligations and marks historical observations separately', () => {
    const report = fixture();
    report.observations.push({
      ...firstOf(report.observations),
      validity: 'stale',
      revision: 'old',
    });
    report.coverage.stale_records = 1;
    expect(readSnapshot(checked(report), { ...fixture(), revision: 'newer' })).toEqual(report);
  });
  it('rejects unknown schemas, substituted declarations, mislinked records and inconsistent counts', () => {
    const report = fixture();
    expect(() => readSnapshot({ status: 'evaluated', assurance: report }, report)).toThrow();
    for (const mutate of [
      (r: AssuranceReport) => {
        firstOf(r.claims).statement = 'Changed';
      },
      (r: AssuranceReport) => {
        firstOf(r.observations).record.scope = 'empty';
      },
      (r: AssuranceReport) => {
        firstOf(r.observations).revision = 'old';
      },
      (r: AssuranceReport) => {
        r.coverage.supported_scopes = 99;
      },
      (r: AssuranceReport) => {
        r.observations = [];
      },
    ]) {
      const copy = fixture();
      mutate(copy);
      expect(() => readSnapshot(checked(copy), report)).toThrow();
    }
  });

  it('rejects unsupported verdicts even when the reported totals agree', () => {
    for (const change of [
      (r: AssuranceReport) => {
        subject(r).check.observations = [];
        r.observations = [];
      },
      (r: AssuranceReport) => {
        const { observation } = subject(r);
        observation.validity = 'stale';
        observation.revision = 'old';
        r.coverage.stale_records = 1;
      },
      (r: AssuranceReport) => {
        subject(r).observation.record.result = 'refutes';
      },
      (r: AssuranceReport) => {
        subject(r).observation.record.artifact = ' ';
      },
      (r: AssuranceReport) => {
        subject(r).observation.record.reviewer = ' ';
      },
      (r: AssuranceReport) => {
        subject(r).check.gaps = ['missing_evidence'];
      },
      (r: AssuranceReport) => {
        subject(r).claim.status = 'unverified';
      },
      (r: AssuranceReport) => {
        r.require_complete = true;
      },
    ]) {
      const report = fixture();
      change(report);
      expect(() => readSnapshot(checked(report), fixture())).toThrow();
    }
  });

  it('requires review and killed mutations on the same supporting observation', () => {
    const report = fixture();
    const { check, observation } = subject(report);
    check.independent_review = true;
    check.mutations = ['overflow'];
    observation.record.reviewer = 'runner';
    observation.record.mutations = { overflow: 'killed' };
    const reviewed = structuredClone(observation);
    reviewed.record.reviewer = 'reviewer';
    reviewed.record.mutations = { overflow: 'inconclusive' };
    report.observations.push(reviewed);
    check.observations.push(1);
    expect(() => readSnapshot(checked(report), report)).toThrow();
    reviewed.record.mutations = { overflow: 'killed' };
    expect(readSnapshot(checked(report), report)).toEqual(report);
    observation.record.mutations = { overflow: 'survived' };
    expect(() => readSnapshot(checked(report), report)).toThrow();
  });

  it('retains a conflicting observation pair and refuses a pass over it', () => {
    const report = fixture();
    const { claim, obligation, scope, check, observation } = subject(report);
    report.observations.push({
      ...observation,
      record: { ...observation.record, result: 'refutes', artifact: 'counterexample.log' },
    });
    check.observations.push(1);
    for (const row of [claim, obligation, scope, check]) row.status = 'conflicting_evidence';
    report.coverage.conflicting_scopes = 1;
    report.coverage.supported_scopes = 0;
    report.coverage.critical_gaps = 1;
    expect(() => readSnapshot(checked(report), fixture())).toThrow();
    report.passed = false;
    expect(readSnapshot(checked(report), fixture())).toEqual(report);
  });
});
