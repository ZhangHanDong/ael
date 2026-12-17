import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('the borrow comparison leads to the checked Rust entry point', async ({ page }) => {
  await page.goto('./w/relax-lab/e/operation.types%3A%3Acheck_borrows');
  await expect(page.getByRole('combobox', { name: 'Workspace' })).toHaveText('relax-lab');
  const doc = page.getByTestId('document');
  await doc.getByRole('button', { name: /^code/i }).click();
  await doc.getByRole('button', { name: 'Source', exact: true }).first().click();
  await expect(doc.locator('pre code').first()).toContainText('fn check_body(');
});

test('compare the compiler baseline with the two-domain observation and export its limits', async ({
  page,
}) => {
  const loads: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.includes('/docs/runs/')) loads.push(path.split('/').at(-1) ?? '');
  });
  await page.goto('./docs/relax-lab/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
  await page.getByRole('link', { name: '查看双域实验报告' }).click();
  await expect(page.getByText('尚未载入验证结果')).toBeVisible();
  expect(loads).toEqual([]);
  const project = page.getByRole('region', { name: '项目结论' });
  const reader = page.getByRole('region', { name: '逐项核对' });
  await page.getByRole('button', { name: '仅编译器对照', exact: true }).click();
  await expect(project).toContainText('3 / 4');
  await expect(project).toContainText('1 关键缺口');
  await expect(reader.getByText(/短暂改成 99/)).toHaveCount(0);
  await page.getByRole('button', { name: '加入双域观察', exact: true }).click();
  await expect(project).toContainText('声明的场景全部通过');
  await expect(project).toContainText('4 / 4');
  await expect(project).toContainText('4 已知未覆盖项');
  expect(loads).toEqual(['relax-lab-before.json', 'relax-lab.json']);
  await page.setViewportSize({ width: 360, height: 820 });
  await reader.getByRole('searchbox').fill('运行域间的静态数据隔离');
  const row = reader.getByRole('article');
  await expect(row).toHaveCount(1);
  const toggle = row.getByRole('button', { name: /运行域间的静态数据隔离/ });
  if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click();
  await expect(row.getByText(/短暂改成 99/)).toBeVisible();
  await row.getByText('检查方法与记录', { exact: true }).click();
  await expect(row).toContainText('ael-checks/isolation.mjs');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: '导出摘要' }).click(),
  ]);
  const summary = await readFile(await download.path(), 'utf8');
  expect(summary).toContain('Relax Lab · 0445481');
  expect(summary).toContain('任务内已验证场景 · 4 / 4');
  expect(summary).toContain('两次读取之间');
  expect(summary).toContain('E0277');
  expect(summary).toContain('263 行');
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.getByRole('button', { name: 'With two live domains' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByText('All declared cases passed')).toBeVisible();
});

test('a separate lab does not replace or import the earlier live-edit verdict', async ({
  page,
}) => {
  await page.goto('./?__ael_route=w/relax%3Fview%3Ddelivery%23zh');
  await page.getByRole('button', { name: '扩展检查', exact: true }).click();
  await expect(page.getByRole('region', { name: '项目结论' })).toContainText('8 / 9');
  await page.getByRole('link', { name: '查看双域隔离与编译器对照' }).click();
  await expect(page.getByText('尚未载入验证结果')).toBeVisible();
  const old = await page.request.get('./docs/runs/relax.json');
  expect(old.ok()).toBe(true);
  await page.getByLabel('验证报告文件', { exact: true }).setInputFiles({
    name: 'report.json',
    mimeType: 'application/json',
    buffer: await old.body(),
  });
  await expect(page.getByRole('alert')).toContainText('与当前要求不匹配');
  await page.getByRole('button', { name: '加入双域观察', exact: true }).click();
  await expect(page.getByRole('region', { name: '项目结论' })).toContainText('4 / 4');
  await page.getByRole('link', { name: '返回热重载案例' }).click();
  await expect(page.getByRole('combobox', { name: 'Workspace' })).toHaveText('relax');
  await expect(page.getByRole('button', { name: '扩展检查', exact: true })).toBeVisible();
});
