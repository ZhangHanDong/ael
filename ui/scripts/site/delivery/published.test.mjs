import assert from 'node:assert/strict';
import { test } from 'node:test';
import { publishedDelivery } from '../../../src/delivery/published.ts';
import { prepare, validate } from './published.mjs';
import { checkedExample } from './runs.mjs';

const env = {
  GITHUB_REPOSITORY: 'ZhangHanDong/ael',
  GITHUB_SHA: 'a'.repeat(40),
  RUN_ID: '321',
  RUN_ATTEMPT: '2',
};

function fixture() {
  const replay = JSON.parse(checkedExample('ael'));
  const { revision, coverage, observations } = replay.assurance;
  const point = {
    revision,
    coverage,
    workspace: 'b'.repeat(64),
    plan: 'c'.repeat(64),
    toolchain: 'd'.repeat(64),
    commit: env.GITHUB_SHA,
    collected_at: 1797888000,
    platform: 'x86_64-linux',
    declared_gaps: 29,
    dirty: false,
    independent_approval: null,
    require_complete: true,
    passed: true,
  };
  const checks = observations.map(({ record: { claim, obligation, scope, verifier, method } }) => ({
    check: { claim, obligation, scope, verifier, method },
    before: 'verified_within_scope',
    after: 'verified_within_scope',
    previously_selected: true,
    disposition: 'verified_within_scope',
    execution: {
      reason: 'new',
      shared_with: null,
      executed_at_revision: revision,
      changed_packages: [],
    },
  }));
  const totals = {
    added_claims: 0,
    removed_claims: 0,
    added_scopes: 0,
    removed_scopes: 0,
    missing_selections: 0,
    removed_selections: 0,
    undeclared_selections: 0,
    reused: 0,
    executions: checks.length,
    shared: 0,
  };
  const receipt = {
    version: 1,
    mode: 'runs',
    from: point,
    to: point,
    totals,
    checks,
    graph: null,
    audit_passed: null,
    intent_passed: null,
    changes: [],
  };
  return { replay, receipt };
}

test('a same-size scope replacement is both a removal and an addition and sends no raw evidence', () => {
  const { replay, receipt } = fixture();
  const c = replay.assurance.claims[0];
  const o = c.obligations[0];
  const s = o.scopes[0];
  const matches = (r) => r.claim === c.claim && r.obligation === o.id && r.scope === s.scope;
  for (const { record } of replay.assurance.observations)
    if (matches(record)) record.scope = 'changed_scope';
  for (const { check } of receipt.checks) if (matches(check)) check.scope = 'changed_scope';
  s.scope = 'changed_scope';
  c.statement = '/home/private/secret';
  const summary = prepare(replay, receipt, env);
  assert.equal(summary.added_scopes, 1);
  assert.equal(summary.removed_scopes, 1);
  assert.equal(summary.origin.independent_approval, null);
  const body = JSON.stringify(summary);
  assert.doesNotMatch(body, /changed_scope|private|verifier|\.log|artifact|statement/);
  assert.deepEqual(publishedDelivery(body, env.GITHUB_SHA), summary);
  assert.equal(publishedDelivery(body, 'b'.repeat(40)), null);
  assert.equal(publishedDelivery('malformed', env.GITHUB_SHA), null);
});

test('a published summary is bound to one clean commit and one CI attempt, without approval', () => {
  const { replay, receipt } = fixture();
  const summary = prepare(replay, receipt, env);
  for (const bad of [
    { RUN_ID: '123' },
    { RUN_ATTEMPT: '1' },
    { GITHUB_REPOSITORY: 'someone/other' },
    { GITHUB_SHA: 'b'.repeat(40) },
  ]) {
    assert.throws(() => validate(summary, { ...env, ...bad }));
  }
  for (const bad of [
    { dirty: true },
    { platform: '/private/tmp' },
    { revision: 'not-a-digest' },
    { independent_approval: true },
    { passed: false },
    { coverage: { ...summary.origin.coverage, stale_records: 1 } },
  ]) {
    assert.throws(() => validate({ ...summary, origin: { ...summary.origin, ...bad } }, env));
  }
  assert.throws(() => validate({ ...summary, logs: [] }, env));
  assert.throws(() => validate({ ...summary, added_scopes: 1 }, env));
  receipt.checks[0].check.scope = 'missing';
  assert.throws(() => prepare(replay, receipt, env));
});
