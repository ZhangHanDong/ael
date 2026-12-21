import { expect, test } from '@playwright/test';

for (const outcome of ['pass', 'error'] as const) {
  test(`the check takes priority over spec annotations and releases them on ${outcome}`, async ({
    page,
  }) => {
    const gate = Promise.withResolvers<void>();
    const loading = Promise.withResolvers<void>();
    const background = new Set<string>();
    page.on('request', (request) => {
      const { pathname, searchParams } = new URL(request.url());
      if (!pathname.startsWith('/api/w/self/')) return;
      const endpoint = pathname.slice('/api/w/self/'.length);
      if (endpoint === 'check' && !searchParams.has('assurance')) background.add('check');
      if (endpoint === 'contract' || endpoint === 'context') background.add(endpoint);
    });
    await page.route('**/api/w/self/check?*', async (route) => {
      if (new URL(route.request().url()).searchParams.get('assurance') !== 'true') {
        await route.continue();
        return;
      }
      loading.resolve();
      await gate.promise;
      if (outcome === 'pass') await route.continue();
      else
        await route.fulfill({
          status: 500,
          json: { error: { code: 'engine_error', message: 'Probe failed' } },
        });
    });
    try {
      await page.goto('/w/self/check?strict=true');
      await loading.promise;
      const source = page.getByRole('region', { name: 'Source of .ael/system.k' });
      await expect(source.getByRole('button', { name: 'Line 1', exact: true })).toBeVisible();
      expect([...background]).toEqual([]);
    } finally {
      gate.resolve();
    }
    if (outcome === 'pass') {
      await expect(page.getByRole('region', { name: 'Evidence × Coverage' })).toBeVisible();
    } else {
      await expect(page.getByRole('main', { name: 'Check' })).toContainText('Probe failed');
    }
    await expect.poll(() => [...background].sort()).toEqual(['check', 'context', 'contract']);
  });
}

test('the docked source stays readable while the first health check is pending', async ({
  page,
}) => {
  const gate = Promise.withResolvers<void>();
  const checking = Promise.withResolvers<void>();
  const annotations = new Set<string>();
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname === '/api/w/self/contract' || pathname === '/api/w/self/context') {
      annotations.add(pathname);
    }
  });
  await page.route('**/api/w/self/check', async (route) => {
    checking.resolve();
    await gate.promise;
    await route.fulfill({
      status: 500,
      json: { error: { code: 'engine_error', message: 'Check unavailable' } },
    });
  });
  try {
    await page.goto('/w/self?view=overview');
    await checking.promise;
    const source = page.getByRole('region', { name: 'Source of .ael/system.k' });
    await expect(source.getByRole('button', { name: 'Line 1', exact: true })).toBeVisible();
    expect([...annotations]).toEqual([]);
  } finally {
    gate.resolve();
  }
  await expect
    .poll(() => [...annotations].sort())
    .toEqual(['/api/w/self/context', '/api/w/self/contract']);
});
