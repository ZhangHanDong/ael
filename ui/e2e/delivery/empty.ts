import type { Page } from '@playwright/test';
import type { DeliverySnapshot } from '../../src/ael/schema';

// These journeys start with a manual file import even on a developer machine
// with a managed run. managed.spec.ts exercises the real endpoint separately.
export async function withoutManagedRun(page: Page) {
  const empty: DeliverySnapshot = {
    version: 1,
    generation: 0,
    attempt: 'none',
    inputs: 'unknown',
    current_workspace: null,
    latest: null,
  };
  await page.route('**/api/w/self/delivery', (route) => route.fulfill({ json: empty }));
}
