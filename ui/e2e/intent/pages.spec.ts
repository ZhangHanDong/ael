import { expect, test } from '@playwright/test';

test('the public self workspace exposes the redacted register on demand only', async ({ page }) => {
  await page.goto('./?__ael_route=w/self/assurance');
  const panel = page.getByRole('region', { name: 'Evidence × Coverage' });
  await panel.getByRole('button', { name: 'Intent coverage' }).click();
  const view = panel.getByRole('region', { name: 'Intent coverage' });
  await expect(view.getByText('Published register')).toBeVisible();
  await expect(view).toContainText('32 / 32 critical obligations linked');
  await view.getByLabel('Filter commitments').fill('independent_delivery');
  await view.locator('summary').first().click();
  await expect(view.getByText('Must reject').first()).toBeVisible();
  await page.goto('./?__ael_route=w/tokio/assurance');
  await panel.getByRole('button', { name: 'Intent coverage' }).click();
  await expect(view.getByText('No register')).toBeVisible();
  await expect(view.getByText('Published register')).toHaveCount(0);
});
