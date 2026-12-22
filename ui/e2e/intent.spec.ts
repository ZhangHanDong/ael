import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { withoutManagedRun } from './delivery/empty';

test.beforeEach(async ({ page }) => {
  await withoutManagedRun(page);
});

const register = JSON.parse(
  readFileSync(new URL('../../scripts/assurance/intents.json', import.meta.url), 'utf8'),
);
const file = (value: unknown) => ({
  name: 'intents.json',
  mimeType: 'application/json',
  buffer: Buffer.from(JSON.stringify(value)),
});

test('local commitments link every critical obligation, survive layout changes and reject a substitution', async ({
  page,
}) => {
  await page.goto('/w/self/assurance');
  const panel = page.getByRole('region', { name: 'Evidence × Coverage' });
  await panel.getByRole('button', { name: 'Intent coverage' }).click();
  const view = panel.getByRole('region', { name: 'Intent coverage' });
  await expect(view.getByText('No register')).toBeVisible();
  await view.getByLabel('Intent register').setInputFiles(file(register));
  await expect(view).toContainText('47 / 47 critical obligations linked');
  await view.getByLabel('Filter commitments').fill('tracked_and_untracked');
  await expect(view.locator('summary')).toHaveCount(1);
  await view.locator('summary').click();
  await expect(view.getByText('Must reject')).toBeVisible();
  await expect(view.getByRole('link').first()).toHaveAttribute('href', /readonly_spec_fail_closed/);
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(view.getByText('Local register')).toBeVisible();
  await expect(view.getByLabel('Filter commitments')).toHaveValue('tracked_and_untracked');
  await expect(view.getByText('Must reject')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await panel.getByRole('button', { name: 'Verification quality' }).click();
  await panel.getByRole('button', { name: 'Intent coverage' }).click();
  await expect(view.getByText('Must reject')).toBeVisible();
  const altered = structuredClone(register);
  altered.commitments[0].expectations[0].property = 'replaced';
  await view.getByLabel('Intent register').setInputFiles(file(altered));
  await expect(view.getByRole('alert')).toBeVisible();
  await expect(view.getByText('Local register')).toHaveCount(0);
  await view
    .getByLabel('Intent register')
    .setInputFiles(file({ ...register, commitments: register.commitments.slice(1) }));
  await expect(view.getByRole('alert')).toHaveCount(0);
  await expect(view.getByLabel('Filter commitments')).toHaveValue('');
  await expect(view).toContainText('46 / 47 critical obligations linked');
  await expect(view.getByText('Unlinked')).toBeVisible();
  await view.getByRole('button', { name: 'Clear local file' }).click();
  await expect(view.getByText('No register')).toBeVisible();
});

test('quality and reviewer records never give an imported file release authority', async ({
  page,
}) => {
  await page.goto('/w/self/assurance');
  const panel = page.getByRole('region', { name: 'Evidence × Coverage' });
  await panel.getByRole('button', { name: 'Verification quality' }).click();
  const quality = panel.getByRole('region', { name: 'Verification quality' });
  await expect(quality).toContainText('0 current');
  const path = process.env.AEL_ASSURANCE_REPORT;
  if (path) {
    await panel.getByLabel('Assurance report').setInputFiles(path);
    await expect(panel.getByText('Reported pass')).toBeVisible();
    const saved = JSON.parse(readFileSync(path, 'utf8'));
    await expect(quality).toContainText(`${saved.assurance.observations.length} current`);
  }
  await panel.getByRole('button', { name: 'Independent approval' }).click();
  const review = panel.getByRole('region', { name: 'Independent approval' });
  await expect(review).toContainText('Not verified in browser');
  await expect(review).toContainText('Approval not established');
  await expect(quality).toHaveCount(0);
});
