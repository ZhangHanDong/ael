import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, type Page, test } from '@playwright/test';
import { CheckReport } from '../src/ael/schema';
import { withoutManagedRun } from './delivery/empty';

test.beforeEach(async ({ page }) => {
  await withoutManagedRun(page);
});

const requirement = 'invariant.scoped_evidence_gate';
const request = 'Check one missing critical case';
const change = 'Keep the task scope distinct from the project';
const file = (value: unknown) => ({
  name: 'report.json',
  mimeType: 'application/json',
  buffer: Buffer.from(JSON.stringify(value)),
});
function run() {
  const path = process.env.AEL_ASSURANCE_REPORT;
  const bytes = path
    ? readFileSync(path)
    : gunzipSync(readFileSync(new URL('../scripts/site/delivery/ael.json.gz', import.meta.url)));
  const raw = JSON.parse(bytes.toString());
  const parsed = CheckReport.parse(raw);
  if (parsed.status !== 'evaluated' || !parsed.assurance)
    throw new Error('Missing self-verification');
  return { raw, report: parsed.assurance };
}
// The local fallback exercises an explicitly historical reader. CI supplies
// its real newly collected run and always uses the live workspace declarations.
async function matchArchivedPlan(page: Page) {
  if (process.env.AEL_ASSURANCE_REPORT) return;
  const { raw } = run();
  await page.route('**/api/w/self/check?assurance=true', (route) => route.fulfill({ json: raw }));
}

async function download(page: Page, name: string) {
  const result = page.waitForEvent('download');
  await page.getByRole('button', { name, exact: true }).click();
  const saved = await result;
  return readFileSync(await saved.path(), 'utf8');
}

test('the built-in perspective keeps the original plan, matrix and local task distinct', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const { raw, report } = run();
  await matchArchivedPlan(page);
  await page.goto('/w/self?view=delivery');
  const view = page.getByRole('region', { name: 'Project verdict' });
  await expect(view).toContainText('No results loaded', { timeout: 20_000 });
  await expect(page.getByRole('button', { name: 'Open self-check example' })).toHaveCount(0);
  const rows = page.getByRole('region', { name: 'Requirements', exact: true });
  const count = await rows.getByRole('article').count();
  await rows.getByRole('button', { name: 'Show more requirements' }).click();
  await expect.poll(() => rows.getByRole('article').count()).toBeGreaterThan(count);
  const input = page.getByLabel('Delivery file');
  await input.setInputFiles(file(raw));
  await expect(view).toContainText('All declared cases passed');
  await expect(view).toContainText(`${report.coverage.scopes} / ${report.coverage.scopes}`);
  await page.getByRole('button', { name: 'Add task details' }).click();
  const form = page.getByRole('form', { name: 'Task details' });
  await form.getByLabel('Original request').fill(request);
  await form.getByLabel('What changed').fill(change);
  await form.getByRole('button', { name: 'Apply task' }).click();
  await expect(form.getByRole('alert')).toBeVisible();
  await form.getByRole('searchbox').fill(requirement);
  await form.getByRole('checkbox').check();
  await form.getByRole('button', { name: 'Apply task' }).click();
  await expect(page.getByText(request)).toBeVisible();
  await expect(rows.getByRole('article')).toHaveCount(1);
  const link = rows.getByRole('button', { name: /Inspect in matrix/ });
  await link.click();
  const matrix = page.getByRole('region', { name: 'Evidence × Coverage' });
  await expect(matrix.getByText('Imported snapshot')).toBeVisible();
  await expect(matrix.getByLabel('Filter claims')).toHaveValue(requirement);
  await expect(
    matrix.locator('details[open] > summary').filter({ hasText: requirement }),
  ).toHaveCount(1);
  await matrix.getByRole('link', { name: 'Delivery report' }).click();
  await expect(page.getByText(request)).toBeVisible();
  await page.setViewportSize({ width: 360, height: 820 });
  await page.getByRole('button', { name: '中文' }).click();
  await expect(page.getByText(request)).toBeVisible();
  await expect(page.getByText('浏览器未认证签名')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  const result = await download(page, '导出摘要');
  expect(result).toContain(request);
  expect(result).toContain(report.revision);
  const bundle = JSON.parse(await download(page, '保存任务与原报告'));
  expect(bundle.report).toEqual(raw);
  expect(bundle.task).toEqual({
    request,
    changes: change,
    revision: report.revision,
    claims: [requirement],
  });
  await page.getByRole('button', { name: '关闭报告' }).click();
  await expect(page.getByText(request)).toHaveCount(0);
  const local = page.getByLabel('验证报告文件');
  await local.setInputFiles(file(bundle));
  await expect(page.getByText(request)).toBeVisible();
  await page.getByRole('button', { name: '移除任务说明' }).click();
  await expect(page.getByText(request)).toHaveCount(0);
  await expect(page.getByText('声明的场景全部通过')).toBeVisible();
  await local.setInputFiles(file({ ...bundle, task: { ...bundle.task, revision: 'stale' } }));
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByText('尚未载入验证结果')).toBeVisible();
  await expect(page.getByText('声明的场景全部通过')).toHaveCount(0);
});

test('an imported plan has no evidence and a failed structural check survives the matrix link', async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);
  const plan = await (await request.get('/api/w/self/check?assurance=true')).json();
  await page.goto('/w/self?view=delivery');
  await page.getByLabel('Delivery file').setInputFiles(file(plan));
  await expect(page.getByText('No execution records in this report')).toBeVisible();
  await page.getByRole('button', { name: 'Close report' }).click();
  if (!process.env.AEL_ASSURANCE_REPORT) {
    // Switch to the archived plan only for the matching historical file.
    await matchArchivedPlan(page);
    await page.reload();
  }
  const { raw } = run();
  raw.diagnostics.push({
    rule: 'spec/schema',
    severity: 'error',
    entity: null,
    loc: null,
    message: 'test finding',
    escalate_hint: '',
    fix_in_code: '',
  });
  await page.getByRole('link', { name: 'Full evidence matrix' }).click();
  const matrix = page.getByRole('region', { name: 'Evidence × Coverage' });
  await matrix.getByLabel('Assurance report').setInputFiles(file(raw));
  await expect(matrix).toContainText('Structural errors');
  await matrix.getByRole('link', { name: 'Delivery report' }).click();
  await expect(page.getByText('Structural checks failed')).toBeVisible();
  await expect(page.getByText('All declared cases passed')).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('No results loaded')).toBeVisible({ timeout: 20_000 });
});

test('a previous plan cannot replace the current declarations by file import', async ({ page }) => {
  const archived = JSON.parse(
    gunzipSync(
      readFileSync(new URL('../scripts/site/delivery/ael.json.gz', import.meta.url)),
    ).toString(),
  );
  await page.goto('/w/self?view=delivery');
  await page.getByLabel('Delivery file').setInputFiles(file(archived));
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByText('All declared cases passed')).toHaveCount(0);
});
