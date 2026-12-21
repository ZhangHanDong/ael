import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { CheckReport } from '../ael/schema';
import type { Example } from '../review/inspection';
import { assess, visibleClaims } from './assessment';
import { exampleCase, examples, exampleTask } from './examples';
import { outstanding, summaryText } from './summary';
import { checkTask, readDelivery, taskFile } from './task';
import { copy } from './words';

const zh = copy('zh');
const en = copy('en');
function saved(key: Example) {
  const data = gunzipSync(
    readFileSync(new URL(`../../scripts/site/delivery/${key}.json.gz`, import.meta.url)),
  );
  const input = CheckReport.parse(JSON.parse(data.toString()));
  if (input.status !== 'evaluated' || !input.assurance) throw new Error('No saved run');
  return { input, report: input.assurance };
}

describe('delivery report', () => {
  it.each(['ael', 'tokio-before', 'tokio'] as const)(
    'keeps the boundaries of the real %s example',
    (key) => {
      const { input, report } = saved(key);
      const { report: run } = readDelivery(input, report);
      expect(run.revision).toBe(examples[key].run);
      const task = exampleTask(key, run, zh);
      const review = assess(run, true, task);
      expect(review.outcome).toBe(key === 'ael' ? 'complete' : 'incomplete');
      expect(review.task?.supported).toBe(key === 'ael' ? 9 : key === 'tokio' ? 4 : 2);
      expect(review.task?.complete).toBe(key !== 'tokio-before');
      expect(review.project.supported).toBe(key === 'ael' ? 129 : key === 'tokio' ? 4 : 2);
      expect(outstanding(run, review, zh).find(([, label]) => label === '关键缺口')?.[0] ?? 0).toBe(
        key === 'ael' ? 0 : key === 'tokio' ? 20 : 21,
      );
      const summary = summaryText(run, review, task, key, zh);
      expect(summary).toContain(run.revision);
      expect(summary).toContain(zh.verdict[review.outcome]);
      expect(summary.includes('OLDNEW')).toBe(key === 'tokio');
      expect(summary.split('\n').length).toBeLessThan(45);
      expect(assess(run, false).outcome).toBe('plan');
    },
  );

  it('keeps declared limits searchable and printable even when all cases pass', () => {
    const { report } = saved('ael');
    const review = assess(report, true);
    expect(review.outcome).toBe('complete');
    expect(report.coverage.critical_gaps).toBe(0);
    expect(report.coverage).toMatchObject({
      claims: 97,
      scopes: 129,
      supported_scopes: 129,
      undeclared_claims: 0,
    });
    expect(report.observations).toHaveLength(261);
    expect(new Set(report.observations.map(({ record }) => record.artifact)).size).toBe(174);
    const open = visibleClaims(report, undefined, 'attention', '', (claim) => claim.statement);
    expect(open.map(({ claim }) => claim)).toContain('invariant.language_pack_isolation');
    const limits = open.flatMap((claim) => claim.declared_gaps ?? []);
    expect(limits).toHaveLength(29);
    expect(open.every((claim) => claim.status === 'verified_within_scope')).toBe(true);
    const first = limits[0];
    if (!first) throw new Error('Missing declared limits');
    expect(visibleClaims(report, undefined, 'attention', first, () => '')).toContain(open[0]);
    const summary = summaryText(report, review, undefined, 'ael', en);
    expect(summary).toContain('Declared limits · 29');
    expect(summary).toContain(first);
  });

  it('preserves a failed run and all structural errors even if every declared scope has support', async () => {
    const { input, report } = saved('ael');
    report.passed = false;
    expect(assess(readDelivery(input, report).report, true).outcome).toBe('rejected');
    report.passed = true;
    input.diagnostics.push({
      rule: 'spec/schema',
      severity: 'error',
      loc: null,
      entity: null,
      escalate_hint: '',
      fix_in_code: '',
      message: 'unexpected shape',
    });
    const note = exampleTask('ael', report, en);
    const bundle = JSON.parse(await taskFile(input, note).text());
    const data = readDelivery(bundle, report);
    expect(data.errors).toBe(1);
    expect(data.source).toEqual(input);
    expect(data.task).toEqual(note);
    const result = assess(data.report, true, data.task, data.errors);
    expect(result.outcome).toBe('structural');
    expect(result.task?.complete).toBe(true);
    expect(summaryText(data.report, result, note, undefined, en)).toContain(
      'Structural errors · 1',
    );
  });

  it('does not mistake missing or outdated records for an observed failure', () => {
    const { report } = saved('tokio-before');
    report.observations = [];
    expect(assess(report, true).outcome).toBe('empty');
    const stale = saved('tokio-before').report;
    for (const entry of stale.observations) entry.validity = 'stale';
    stale.coverage.stale_records = stale.observations.length;
    expect(assess(stale, true).outcome).toBe('expired');
    stale.coverage.refuted_scopes = 1;
    expect(assess(stale, true).outcome).toBe('refuted');
    stale.coverage.conflicting_scopes = 1;
    expect(assess(stale, true).outcome).toBe('conflict');
  });

  it('never lets a pass on a partial plan decide delivery', () => {
    const { report } = saved('tokio');
    report.require_complete = false;
    report.passed = true;
    report.coverage.critical_gaps = 0;
    for (const c of report.claims) c.critical = false;
    expect(assess(report, true).outcome).toBe('incomplete');
    const missing = report.claims.find((c) => !c.obligations.length);
    if (!missing) throw new Error('Missing unplanned requirement');
    const note = checkTask(
      { ...exampleTask('tokio', report, en), claims: [missing.claim] },
      report,
    );
    const result = assess(report, true, note);
    expect(result.task).toMatchObject({ unplanned: 1, scopes: 0, complete: false });
  });

  it('rejects a different plan, substituted verdict, mismatched task and invented authority', () => {
    const { input, report } = saved('tokio');
    const task = exampleTask('tokio', report, zh);
    const bundle = { format: 'ael-delivery/1', report: input, task };
    for (const bad of [
      { claims: [] },
      { claims: ['missing'] },
      { claims: [...task.claims, ...task.claims] },
      { revision: 'another run' },
      { changes: '  ' },
      { request: 'x'.repeat(8001) },
      { approved: true },
    ]) {
      expect(() => readDelivery({ ...bundle, task: { ...task, ...bad } }, report)).toThrow();
    }
    expect(() => readDelivery({ ...bundle, format: 'unsupported' }, report)).toThrow();
    expect(() => readDelivery(bundle, saved('ael').report)).toThrow();
    report.passed = true;
    expect(() => readDelivery(bundle, report)).toThrow();
  });

  it('searches within the selected scope and never applies sample wording to other files', () => {
    const { report } = saved('tokio-before');
    const note = exampleTask('tokio-before', report, zh);
    const title = () => '文件写入';
    const selected = visibleClaims(report, note, 'task', '文件', title);
    expect(selected.map((c) => c.claim)).toEqual(note.claims);
    expect(visibleClaims(report, note, 'supported', 'file_write', title)).toHaveLength(0);
    expect(visibleClaims(report, note, 'attention', 'cancel_pending_write', title)).toEqual(
      selected,
    );
    expect(
      exampleCase(undefined, 'operation.fs::file_write', 'accepted_prefix', zh),
    ).toBeUndefined();
    expect(exampleCase('ael', 'operation.fs::file_write', 'accepted_prefix', en)).toBeUndefined();
    expect(exampleCase('ael', 'invariant.scoped_evidence_gate', 'snapshot', zh)).toBeUndefined();
  });
});
