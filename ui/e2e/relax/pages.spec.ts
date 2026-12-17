import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('the Relax workspace links a live edit to its Rust implementation', async ({ page }) => {
  await page.goto('./w/relax/e/operation.compiler%3A%3Alive_update');
  await expect(page.getByRole('combobox', { name: 'Workspace' })).toHaveText('relax');
  const doc = page.getByTestId('document');
  await doc.getByRole('button', { name: /^code/i }).click();
  await doc.getByRole('button', { name: 'Source', exact: true }).first().click();
  await expect(doc.locator('pre code').first()).toContainText('fn apply_update(');
});

test('a baseline report cannot stand in for the extended run', async ({ page }) => {
  // The two reports have identical declarations. Only the run ID distinguishes them here.
  const baseline = await page.request.get('./docs/runs/relax-before.json');
  expect(baseline.ok()).toBe(true);
  await page.route('**/docs/runs/relax.json', (route) => route.fulfill({ response: baseline }));
  await page.goto('./?__ael_route=w/relax%3Fview%3Ddelivery%23zh');
  await page.getByRole('button', { name: '扩展检查', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('示例无法载入');
  await expect(page.getByText('尚未载入验证结果')).toBeVisible();

  // The same file is a valid local project report without an editorial task note.
  await page.getByLabel('验证报告文件', { exact: true }).setInputFiles({
    name: 'report.json',
    mimeType: 'application/json',
    buffer: await baseline.body(),
  });
  await expect(page.getByText('导入的报告', { exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: '项目结论' })).toContainText('2 / 9');
  await expect(page.getByText(/任务仍需核对 ·/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: /热重载与回滚/ })).toHaveCount(0);
});

test('Relax distinguishes archived runs, inherited results and an open project gap', async ({
  page,
}) => {
  const reports: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.includes('/docs/runs/')) reports.push(path.split('/').at(-1) ?? '');
  });
  await page.goto('./docs/relax/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
  await page.getByRole('link', { name: '对照两份 Relax 交付报告' }).click();
  await expect(page.getByText('尚未载入验证结果')).toBeVisible();
  expect(reports).toEqual([]);
  await expect(page.getByRole('button', { name: '加入取消测试' })).toHaveCount(0);

  const project = page.getByRole('region', { name: '项目结论' });
  await page.getByRole('button', { name: '基础检查', exact: true }).click();
  await expect(project).toContainText('2 / 9');
  await expect(project).toContainText('7 关键缺口');
  await expect(page.getByText('任务仍需核对 · 2 / 8')).toBeVisible();
  await expect(page.getByText(/回滚后恢复到 4 4/)).toHaveCount(0);
  await page.getByRole('button', { name: '扩展检查', exact: true }).click();
  await expect(page.getByText('任务内场景全部通过 · 8 / 8')).toBeVisible();
  await expect(project).toContainText('8 / 9');
  await expect(project).toContainText('1 关键缺口');
  await expect(project).toContainText('2 已知未覆盖项');
  await expect(project).toContainText('1 未定义验证场景的要求');
  await expect(project).toContainText('仍有要求未得到验证');
  expect(reports).toEqual(['relax-before.json', 'relax.json']);

  const reader = page.getByRole('region', { name: '逐项核对' });
  await expect(reader.getByText(/回滚后恢复到 4 4/)).toBeVisible();
  await page.setViewportSize({ width: 360, height: 820 });
  await reader.getByRole('button', { name: /区分本轮和历史测试结果/ }).click();
  await expect(reader.getByText(/两项本轮通过，一项沿用上轮结果/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await reader.getByRole('button', { name: '待处理', exact: true }).click();
  await reader.getByRole('button', { name: /运行域间的静态数据隔离/ }).click();
  await expect(reader.getByText(/热重载时只观察了一个运行域/)).toBeVisible();
  await expect(reader.getByText(/另一个域的静态数据能保持不变吗/)).toBeVisible();
  await expect(reader.getByText('未指定检查方法', { exact: true })).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: '导出摘要' }).click(),
  ]);
  const summary = await readFile(await download.path(), 'utf8');
  expect(summary).toContain('任务内已验证场景 · 8 / 8');
  expect(summary).toContain('整个项目 · 仍有要求未得到验证');
  expect(summary).toContain('只在 macOS ARM64 上做了对照');
  expect(summary).toContain('运行域间的静态数据隔离');
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.getByText('Some requirements remain open')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Extended checks' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});
