import { expect, type Page, test } from '@playwright/test';
import { PublishedDelivery } from '../../src/delivery/published';

async function checkPublished(page: Page) {
  const raw = process.env.VITE_AEL_DELIVERY;
  if (!raw) {
    await expect(page.getByText('此版本没有可用的 CI 摘要')).toBeVisible();
    await expect(page.getByText('尚未载入验证结果')).toBeVisible();
    return;
  }
  const summary = PublishedDelivery.parse(JSON.parse(raw));
  const panel = page.getByRole('region', { name: '本次 CI 自检' });
  await expect(panel).toContainText(summary.origin.commit.slice(0, 10));
  await expect(panel).toContainText(summary.origin.platform);
  await expect(panel).toContainText(
    `${summary.origin.coverage.supported_scopes} / ${summary.origin.coverage.scopes}`,
  );
  await expect(panel).toContainText('未核验双签名');
  await expect(panel.getByRole('link', { name: '查看 CI 运行' })).toHaveAttribute(
    'href',
    `https://github.com/ZhangHanDong/ael/actions/runs/${summary.run}/attempts/${summary.attempt}`,
  );
  const details = panel.locator('details');
  if (!(await details.evaluate((node) => node.hasAttribute('open'))))
    await details.locator('summary').click();
  await expect(details).toContainText(`场景 +${summary.added_scopes} / −${summary.removed_scopes}`);
  await expect(details).toContainText(`已知限制 29 → ${summary.origin.declared_gaps}`);
  await expect(panel).toContainText('逐项结果尚未载入');
}

test('the Chinese reader opens on demand, follows a case and keeps archived evidence separate', async ({
  page,
}) => {
  const archives: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/docs/runs/')) archives.push(r.url());
  });
  await page.goto('./docs/zh/');
  await page.getByRole('link', { name: '打开中文交付报告', exact: true }).click();
  await checkPublished(page);
  await page.setViewportSize({ width: 360, height: 810 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.setViewportSize({ width: 1280, height: 900 });
  expect(archives).toHaveLength(0);
  await page.getByRole('button', { name: '查看自检示例' }).click();
  await expect(page.getByText('声明的场景全部通过')).toBeVisible();
  await expect(page.getByText('历史示例 · AEL · macOS')).toBeVisible();
  await expect(page.getByRole('region', { name: '本次 CI 自检' })).toHaveCount(0);
  await expect(page.getByText('任务内场景全部通过 · 9 / 9')).toBeVisible();
  await expect(page.getByText('129 / 129', { exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: '仍需关注' })).toContainText('29 已知未覆盖项');
  expect(archives).toHaveLength(1);
  const reader = page.getByRole('region', { name: '逐项核对' });
  await reader.getByRole('button', { name: '待处理', exact: true }).click();
  await reader
    .getByRole('button', { name: /已测场景通过，仍有未覆盖项/ })
    .first()
    .click();
  await expect(reader.getByText('尚未覆盖', { exact: true }).first()).toBeVisible();
  await reader.getByRole('button', { name: '本次任务', exact: true }).click();
  await reader.getByRole('searchbox').fill('少一项关键检查');
  await expect(reader.getByRole('article')).toHaveCount(1);
  await reader.getByText('检查方法与记录', { exact: true }).first().click();
  await expect(reader.getByText(/执行者 ·/).first()).toBeVisible();
  await reader.getByRole('button', { name: /在证据矩阵中查看/ }).click();
  const panel = page.getByRole('region', { name: 'Evidence × Coverage' });
  await expect(panel.getByText('Archived example')).toBeVisible();
  await expect(panel.getByRole('searchbox', { name: 'Filter claims' })).toHaveValue(
    'invariant.scoped_evidence_gate',
  );
  await panel.getByRole('link', { name: /交付报告|Delivery report/ }).click();
  await expect(page.getByText('声明的场景全部通过')).toBeVisible();
  await page.getByRole('button', { name: '关闭报告' }).click();
  await checkPublished(page);
  await page.goto('./?__ael_route=w/redis%3Fview%3Ddelivery');
  await expect(page.getByRole('heading', { name: 'Delivery report' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open self-check example' })).toHaveCount(0);
  expect(archives).toHaveLength(1);
});

test('the Tokio comparison never promotes four cases to a project pass', async ({ page }) => {
  await page.goto('./?__ael_route=w/tokio%3Fview%3Ddelivery%23zh');
  await page.getByRole('button', { name: '原有测试' }).click();
  const project = page.getByRole('region', { name: '项目结论' });
  await expect(project).toContainText('21 关键缺口');
  await expect(page.getByText('任务仍需核对 · 2 / 4')).toBeVisible();
  await expect(page.getByText(/取消后只有 OLD/)).toHaveCount(0);
  await page.getByRole('button', { name: '加入取消测试' }).click();
  await expect(project).toContainText('20 关键缺口');
  await expect(project).toContainText('仍有要求未得到验证');
  await expect(page.getByText('任务内场景全部通过 · 4 / 4')).toBeVisible();
  await expect(page.getByText(/取消后只有 OLD/)).toBeVisible();
  await page.setViewportSize({ width: 360, height: 810 });
  await expect(page.getByText(/先前接收的 16 KiB/)).toBeVisible();
  await page.getByText('检查方法与记录', { exact: true }).first().click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByText('Some requirements remain open')).toBeVisible();
  await expect(page.getByText(/One retry produced OLDNEW/)).toBeVisible();
  await expect(page.getByText('All declared cases passed')).toHaveCount(0);
});
