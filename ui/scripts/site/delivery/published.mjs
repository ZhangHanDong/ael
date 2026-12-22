import assert from 'node:assert/strict';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { CheckReport, EvidenceDiff } from '../../../src/ael/schema.generated.ts';
import { PublishedDelivery } from '../../../src/delivery/published.ts';
import { checkedExample } from './runs.mjs';

const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const identity = ({ claim, obligation, scope, verifier, method }) =>
  JSON.stringify([claim, obligation, scope, verifier, method]);

function inventory(input) {
  const result = CheckReport.parse(input);
  assert.equal(result.status, 'evaluated');
  const report = result.assurance;
  assert(report?.passed && report.require_complete);
  const claims = new Set();
  const scopes = new Set();
  let declared_gaps = 0;
  for (const c of report.claims) {
    claims.add(c.claim);
    declared_gaps += c.declared_gaps?.length ?? 0;
    for (const o of c.obligations) {
      for (const s of o.scopes) scopes.add(JSON.stringify([c.claim, o.id, s.scope]));
    }
  }
  assert.equal(claims.size, report.coverage.claims);
  assert.equal(scopes.size, report.coverage.scopes);
  return { claims, scopes, declared_gaps, report };
}

export function validate(summary, env) {
  const parsed = PublishedDelivery.parse(summary);
  assert.equal(env.GITHUB_REPOSITORY, 'ZhangHanDong/ael');
  assert.equal(parsed.origin.commit, env.GITHUB_SHA);
  assert.equal(parsed.run, env.RUN_ID);
  assert.equal(String(parsed.attempt), env.RUN_ATTEMPT);
  return parsed;
}

export function prepare(replay, receipt, env) {
  const current = inventory(replay);
  const { report } = current;
  // Reading the same evidence directory on both sides authenticates the
  // selection and receipts with the CLI. No browser-provided data is used.
  const { mode, from, to, changes, checks, totals } = EvidenceDiff.parse(receipt);
  assert.equal(mode, 'runs');
  assert.deepEqual(from, to);
  assert.deepEqual(changes, []);
  assert.equal(to.revision, report.revision);
  assert.deepEqual(to.coverage, report.coverage);
  assert.equal(to.declared_gaps, current.declared_gaps);
  assert.equal(
    totals.removed_selections + totals.missing_selections + totals.undeclared_selections,
    0,
  );
  assert.deepEqual(
    checks.map((c) => identity(c.check)).sort(),
    report.observations.map((o) => identity(o.record)).sort(),
  );
  assert(
    checks.every(
      (c) =>
        c.execution?.executed_at_revision === to.revision &&
        c.disposition === 'verified_within_scope',
    ),
  );
  assert.equal(totals.reused, 0);
  assert.equal(totals.shared, checks.filter((c) => c.execution.shared_with).length);
  assert.equal(totals.executions + totals.shared, checks.length);
  const base = inventory(JSON.parse(checkedExample('ael')));
  return validate(
    {
      version: 1,
      run: env.RUN_ID,
      attempt: Number(env.RUN_ATTEMPT),
      origin: to,
      baseline: {
        commit: 'cedf818e3cd69dcd26fe5e38798d0b168eed792e',
        claims: base.claims.size,
        scopes: base.scopes.size,
        declared_gaps: base.declared_gaps,
      },
      added_claims: current.claims.difference(base.claims).size,
      removed_claims: base.claims.difference(current.claims).size,
      added_scopes: current.scopes.difference(base.scopes).size,
      removed_scopes: base.scopes.difference(current.scopes).size,
      executions: totals.executions,
      shared: totals.shared,
      reused: totals.reused,
    },
    env,
  );
}

if (import.meta.main) {
  const [, , mode, file, receipt, output] = process.argv;
  if (mode === 'prepare') {
    const env = {
      ...process.env,
      RUN_ID: process.env.GITHUB_RUN_ID,
      RUN_ATTEMPT: process.env.GITHUB_RUN_ATTEMPT,
    };
    writeFileSync(output, JSON.stringify(prepare(read(file), read(receipt), env)), { flag: 'wx' });
  } else if (mode === 'attach') {
    const summary = validate(read(file), process.env);
    appendFileSync(process.env.GITHUB_ENV, `VITE_AEL_DELIVERY=${JSON.stringify(summary)}\n`);
  } else {
    throw new Error('Expected prepare or attach');
  }
}
