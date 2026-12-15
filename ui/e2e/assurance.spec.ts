import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { CheckReport } from '../src/ael/schema';

test('the assurance inventory is opt-in, schema checked and respects strict checks', async ({
  request,
}) => {
  const path = '/api/w/self/check';
  const structural = CheckReport.parse(await (await request.get(path)).json());
  expect(structural.status).toBe('evaluated');
  expect(structural).not.toHaveProperty('assurance');
  const selected = CheckReport.parse(
    await (await request.get(`${path}?assurance=true&strict=true`)).json(),
  );
  expect(selected.strict).toBe(true);
  if (selected.status !== 'evaluated' || !selected.assurance)
    throw new Error('No assurance inventory');
  expect(selected.assurance.coverage.claims).toBeGreaterThan(0);
  expect(selected.assurance.observations).toEqual([]);
  expect(selected.assurance.passed).toBe(false);
  expect((await request.get(`${path}?assurance=invalid`)).status()).toBe(400);
});

test('the check page separates declared gaps from imported snapshots on narrow screens', async ({
  page,
  request,
}) => {
  const report = await (await request.get('/api/w/self/check?assurance=true')).json();
  await page.goto('/w/self/check');
  const panel = page.getByRole('region', { name: 'Evidence × Coverage' });
  await expect(panel).toBeVisible();
  await panel.getByText('Claim matrix', { exact: true }).click();
  await panel.getByRole('button', { name: 'Critical gaps' }).click();
  await panel.getByRole('searchbox').fill('daemon_runtime_dir_isolation');
  const claim = panel.locator('summary').filter({ hasText: 'daemon_runtime_dir_isolation' });
  await expect(claim).toHaveCount(1);
  await claim.click();
  await expect(panel.getByRole('link').first()).toBeVisible();
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  const input = panel.getByLabel('Assurance report');
  const file = (value: unknown) => ({
    name: 'report.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(value)),
  });
  await input.setInputFiles(file({}));
  await expect(panel.getByRole('alert')).toBeVisible();
  await input.setInputFiles(file(report));
  await expect(panel.getByText('Imported snapshot')).toBeVisible();
  await expect(panel.getByRole('alert')).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.getByRole('navigation', { name: 'Explorer' })).toBeVisible();
  await expect(panel.getByText('Imported snapshot')).toBeVisible();
  await panel.getByRole('button', { name: 'Close snapshot' }).click();
  await expect(panel.getByText('Declared plan')).toBeVisible();
});

// The CI evidence step supplies its real, completed report. Ordinary UI runs can
// exercise the live inventory without first running all of the repository's tests.
const reportPath = process.env.AEL_ASSURANCE_REPORT;
if (reportPath) {
  test('the collected report shows current support and rejects a substituted result', async ({
    page,
  }) => {
    const value = CheckReport.parse(JSON.parse(readFileSync(reportPath, 'utf8')));
    if (value.status !== 'evaluated' || !value.assurance) throw new Error('Missing assurance');
    const { coverage, observations } = value.assurance;
    expect(value.assurance.require_complete).toBe(true);
    expect(value.assurance.passed).toBe(true);
    expect(coverage.critical_gaps).toBe(0);
    expect(coverage.undeclared_claims).toBe(0);
    expect(coverage.supported_scopes).toBe(coverage.scopes);
    const sample = observations.find((o) =>
      o.record.verifier.endsWith(
        '#sharing_preserves_each_case_and_rejects_forged_execution_origins',
      ),
    );
    if (!sample) throw new Error('Shared execution test is missing from the collected evidence');
    expect(sample.record.result).toBe('supports');
    await page.goto('/w/self/check');
    const panel = page.getByRole('region', { name: 'Evidence × Coverage' });
    const input = panel.getByLabel('Assurance report');
    await input.setInputFiles(reportPath);
    await expect(panel.getByText('Reported pass')).toBeVisible();
    await expect(
      panel.getByText(`${coverage.scopes} / ${coverage.scopes}`, { exact: true }),
    ).toBeVisible();
    await panel.getByText('Claim matrix', { exact: true }).click();
    await panel.getByRole('button', { name: 'Supported', exact: true }).click();
    await panel.getByRole('searchbox').fill(sample.record.verifier);
    const selected = panel.locator('summary').filter({ hasText: sample.record.claim });
    await expect(selected).toContainText('Verified within scope');
    await selected.click();
    await expect(panel).toContainText(sample.record.artifact);
    await page.setViewportSize({ width: 360, height: 800 });
    await expect(panel.getByText('Reported pass')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
    await panel.getByRole('button', { name: 'Close snapshot' }).click();
    sample.record.result = 'refutes';
    await input.setInputFiles({
      name: 'substitution.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(value)),
    });
    await expect(panel.getByRole('alert')).toBeVisible();
    await expect(panel.getByText('Declared plan')).toBeVisible();
    await expect(panel.getByText('Reported pass')).toHaveCount(0);
  });
}
