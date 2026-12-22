import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it, vi } from 'vitest';
import { CheckReport } from '../ael/schema';
import { readSnapshot } from '../review/assurance';
import { assess } from './assessment';
import { comparisons, examples, exampleTask, loadExample } from './examples';
import { summaryText } from './summary';
import { copy } from './words';

function archive(name: 'relax' | 'relax-lab' | 'relax-lab-before') {
  const file = new URL(`../../scripts/site/delivery/${name}.json.gz`, import.meta.url);
  const data: unknown = JSON.parse(gunzipSync(readFileSync(file)).toString());
  const parsed = CheckReport.parse(data);
  if (parsed.status !== 'evaluated' || !parsed.assurance) throw new Error(name);
  const report = readSnapshot(data, parsed.assurance);
  expect(report.revision).toBe(examples[name].run);
  const isolation = report.claims.find((item) => item.claim === 'invariant.domain_statics');
  if (!isolation) throw new Error('Missing isolation claim');
  return { data, report, isolation };
}

it('preserves the original isolation property and separates the two declaration sets', () => {
  const old = archive('relax');
  const first = archive('relax-lab-before');
  const last = archive('relax-lab');
  const obligation = old.isolation.obligations[0];
  const scope = obligation?.scopes[0];
  if (!obligation || !scope) throw new Error('Missing original isolation scope');
  expect(old.isolation.status).toBe('unverified');
  expect(old.report.coverage.supported_scopes).toBe(8);
  expect(old.report.coverage.scopes).toBe(9);
  for (const run of [first, last]) {
    expect(run.isolation).toMatchObject({
      statement: old.isolation.statement,
      critical: true,
      obligations: [
        {
          id: obligation.id,
          critical: true,
          property: obligation.property,
          scopes: [
            {
              scope: scope.scope,
              checks: [{ verifier: 'file:ael-checks/isolation.mjs', method: 'node_test' }],
            },
          ],
        },
      ],
    });
    expect(() => readSnapshot(old.data, run.report)).toThrow();
    expect(() => readSnapshot(run.data, old.report)).toThrow();
  }
  expect(readSnapshot(first.data, last.report)).toEqual(first.report);
  expect(first.isolation.status).toBe('unverified');
  expect(last.isolation.status).toBe('verified_within_scope');
  expect(last.report.revision).not.toBe(first.report.revision);
});

it.each(['relax-lab-before', 'relax-lab'] as const)('shows only observed results for %s', (key) => {
  const { report } = archive(key);
  const full = key === 'relax-lab';
  const words = copy('zh');
  expect(comparisons('relax-lab', words).map(([id]) => id)).toEqual([
    'relax-lab-before',
    'relax-lab',
  ]);
  expect(report.require_complete).toBe(true);
  expect(report.coverage).toMatchObject({
    claims: 4,
    scopes: 4,
    supported_scopes: full ? 4 : 3,
    critical_gaps: full ? 0 : 1,
  });
  const task = exampleTask(key, report, words);
  const review = assess(report, true, task);
  expect(review.outcome).toBe(full ? 'complete' : 'incomplete');
  expect(review.task).toEqual(review.project);
  const summary = summaryText(report, review, task, key, words);
  expect(summary.includes('短暂改成 99')).toBe(full);
  expect(summary).toContain('E0277');
  expect(summary).toContain('263 行');
  expect(summary).toContain('两次读取之间');
  expect(summary).toContain('独立发布审批未经认证');
});

it('pins the complete archive across plan changes and keeps local imports strict', async () => {
  const bytes = gunzipSync(
    readFileSync(new URL('../../scripts/site/delivery/ael.json.gz', import.meta.url)),
  );
  const input = JSON.parse(bytes.toString());
  const parsed = CheckReport.parse(input);
  if (parsed.status !== 'evaluated' || !parsed.assurance) throw new Error('Missing archive');
  const current = parsed.assurance;
  for (const claim of current.claims) {
    if (claim.critical) delete claim.declared_gaps;
  }
  expect(() => readSnapshot(input, current)).toThrow('Different assurance plan');
  const signal = new AbortController().signal;
  const fetch = vi.spyOn(globalThis, 'fetch');
  try {
    await expect(loadExample('tokio', 'ael', signal)).rejects.toThrow('Different workspace');
    expect(fetch).not.toHaveBeenCalled();
    fetch.mockResolvedValueOnce(new Response(bytes.toString()));
    const archived = await loadExample('self', 'ael', signal);
    expect(archived.claims.flatMap((c) => c.declared_gaps ?? [])).toHaveLength(29);
    expect(current.claims.flatMap((c) => c.declared_gaps ?? [])).toHaveLength(25);
    // Keep the expected revision and substitute only the declarations.
    fetch.mockResolvedValueOnce(new Response(JSON.stringify(parsed)));
    await expect(loadExample('self', 'ael', signal)).rejects.toThrow('Different archived content');
  } finally {
    fetch.mockRestore();
  }
});
