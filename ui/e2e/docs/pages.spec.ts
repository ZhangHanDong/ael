import { expect, type Page, test } from '@playwright/test';

async function openMap(page: Page) {
  await page.goto('./');
  await expect(page).toHaveURL(/\/ael\/w\/self\?view=delivery/);
  await expect(page.getByRole('heading', { level: 1, name: 'Delivery report' })).toBeVisible();
  const tabs = page.getByRole('navigation', { name: 'Perspectives' });
  await tabs.getByRole('link', { name: 'System map', exact: true }).click();
  await expect(page).toHaveURL(/\/ael\/w\/self\?view=graph/);
}

test('the Workbench links to scoped results, docs, and the embedded skills', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Evidence × Coverage docs' }).click();
  await expect(page).toHaveURL(/\/ael\/docs\/$/);
  const experiment = page.getByRole('region', { name: 'Archived self-verification experiment' });
  for (const [name, supported, gaps] of [
    ['Collected', 112, 0],
    ['Plan only', 0, 29],
    ['Fault injected', 111, 0],
  ] as const) {
    const run = experiment.getByRole('button', { name });
    await run.click();
    await expect(run).toHaveAttribute('aria-pressed', 'true');
    const sample = experiment.locator('[data-sample]:visible');
    await expect(sample.locator('.score')).toContainText(`${supported} / 112`);
    await expect(sample).toContainText(`${gaps} critical gaps`);
    await expect(sample.locator('.ok')).toHaveCount(supported);
    await expect(sample.locator('.outcome')).toHaveText(
      supported === 112 ? 'Complete' : 'Incomplete',
    );
  }
  await page.getByRole('link', { name: 'Skills', exact: true }).click();
  for (const name of ['understand', 'init', 'edit', 'code']) {
    const skill = page.getByRole('article').getByRole('link', { name: `ael-${name}`, exact: true });
    await skill.click();
    await expect(page.getByRole('article')).toContainText(`ael skill show ${name}`);
    await page.goBack();
  }
  await page.keyboard.press('/');
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('searchbox').fill('ael check assurance gate');
  await dialog.getByRole('link', { name: 'Commands / ael check assurance gate' }).first().click();
  await expect(page).toHaveURL(/\/ael\/docs\/commands\/#ael-check-assurance-gate$/);
  await expect(page.locator('#ael-check-assurance-gate')).toBeInViewport();
});

test('every handbook page is readable at 360px and every internal link resolves', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 820 });
  await page.goto('./docs/');
  const links = await page
    .locator('.directory a')
    .evaluateAll((items) => items.map((a) => a.getAttribute('href')));
  expect(links).toEqual(
    expect.arrayContaining(['assurance/', 'zh/', 'skills/', 'tokio/', 'self-check/']),
  );
  const known = new Map<string, Set<string>>();
  const targets = new Set<string>();
  const start = page.url();
  for (const link of ['', ...links]) {
    if (link === null) throw new Error('Missing URL');
    const response = await page.goto(new URL(link, start).href);
    expect(response?.ok()).toBe(true);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const state = await page.evaluate(async () => {
      await document.fonts.ready;
      return {
        width: document.documentElement.scrollWidth,
        ids: Array.from(document.querySelectorAll('[id]'), (el) => el.id),
        urls: Array.from(document.links, (a) => a.href).filter((url) =>
          url.startsWith(location.origin),
        ),
      };
    });
    expect(state.width, link).toBeLessThanOrEqual(360);
    expect(state.ids).not.toContain('');
    expect(new Set(state.ids).size, link).toBe(state.ids.length);
    known.set(page.url(), new Set(state.ids));
    for (const url of state.urls) if (url.startsWith(start)) targets.add(url);
  }
  for (const href of targets) {
    const url = new URL(href);
    const anchor = decodeURIComponent(url.hash.slice(1));
    url.hash = '';
    if (!url.pathname.endsWith('/')) {
      expect((await page.request.get(href)).ok(), href).toBe(true);
      continue;
    }
    expect(known.has(url.href), href).toBe(true);
    if (anchor) expect(known.get(url.href)?.has(anchor), href).toBe(true);
  }
});

test('a Tokio selection survives both responsive layouts and stays local to the report', async ({
  page,
}) => {
  await page.goto('./docs/tokio/');
  await page.getByRole('link', { name: 'Open Tokio in the Workbench' }).click();
  const area = page.getByRole('region', { name: 'Evidence × Coverage' });
  await expect(area).toContainText('Declared plan');
  await expect(page).toHaveURL(/\/ael\/w\/tokio\/assurance(?:\?|$)/);
  await expect(area.getByRole('searchbox')).toBeVisible();
  await area.getByRole('button', { name: 'All', exact: true }).click();
  const key = 'operation.fs::file_write';
  const field = area.getByRole('searchbox');
  await field.pressSequentially(key);
  await expect(field).toHaveValue(key);
  const row = area.locator('summary').filter({ hasText: key });
  await row.click();
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 860 });
    if (width === 1440)
      await expect(page.getByRole('navigation', { name: 'Explorer' })).toBeVisible();
    else await expect(page.getByRole('button', { name: 'Open explorer' })).toBeVisible();
    await expect(area.getByRole('button', { name: 'All', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(field).toHaveValue(key);
    await expect(row).toBeVisible();
    await expect(area.getByRole('link').first()).toBeVisible();
    await expect(area).toContainText('cancel_pending_write');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  }
  await page.goto('./w/self/check');
  await expect(area).toContainText('Declared plan');
  await expect(area.getByRole('searchbox')).not.toBeVisible();
  await area.getByText('Claim matrix', { exact: true }).click();
  await expect(area.getByRole('searchbox')).toHaveValue('');
});

test('a pending workspace switch restores the graph and its panes', async ({ page }) => {
  const workspace = page.getByRole('combobox', { name: 'Workspace' });
  const dock = page.getByRole('complementary', { name: '.ael spec' });
  const graph = page.getByTestId('graph');
  await openMap(page);
  await expect(graph).toBeVisible();
  await dock.getByRole('button', { name: 'Close .ael pane' }).click();
  await expect(dock).toBeHidden();

  // Hold the graph until the router hides the old workspace, even on localhost.
  const gate = Promise.withResolvers<void>();
  await page.route('**/demo-data/w/redis/graph.json', async (route) => {
    await gate.promise;
    await route.continue();
  });
  try {
    await workspace.click();
    await page.getByRole('option', { name: 'redis', exact: true }).click();
    await expect(workspace).toBeHidden();
  } finally {
    gate.resolve();
  }
  await expect(workspace).toHaveText('redis');
  await expect(graph.locator('[data-atlas-key="component.persistence"]')).toBeVisible();
  await expect(dock).toBeVisible();
  await dock.getByRole('button', { name: 'Close .ael pane' }).click();
  await expect(dock).toBeHidden();
  // Closing the dock adds a history entry. Back restores the open dock first.
  await page.goBack();
  await expect(dock).toBeVisible();
  await page.goBack();
  await expect(workspace).toHaveText('self');
  await expect(graph).toBeVisible();
  await expect(dock).toBeHidden();
});

test('Evidence × Coverage opens the workspace matrix directly on desktop and mobile', async ({
  page,
}) => {
  const tabs = page.getByRole('navigation', { name: 'Perspectives' });
  const map = tabs.getByRole('link', { name: 'System map', exact: true });
  const evidence = tabs.getByRole('link', { name: 'Evidence × Coverage', exact: true });
  const panel = page.getByRole('region', { name: 'Evidence × Coverage' });
  for (const width of [1440, 360]) {
    await page.setViewportSize({ width, height: 860 });
    await page.goto('./');
    const report = tabs.getByRole('link', { name: 'Delivery report', exact: true });
    await expect(report).toHaveAttribute('aria-current', 'page');
    await expect(report).toBeInViewport({ ratio: 0.98 });
    await expect(evidence).toBeInViewport({ ratio: 0.98 });
    await expect(map).toBeInViewport({ ratio: 0.98 });
    if (width === 360) {
      // The current tab may need scrolling while wider fallback glyphs are in use.
      // Once the three tabs fit again, the old offset must not hide the map.
      await page.setViewportSize({ width: 300, height: 860 });
      await expect(report).toBeInViewport({ ratio: 0.98 });
      await page.setViewportSize({ width, height: 860 });
      for (const tab of [map, evidence, report]) await expect(tab).toBeInViewport({ ratio: 0.98 });
    }
    await evidence.click();
    await expect(page).toHaveURL(/\/ael\/w\/self\/assurance(?:\?|$)/);
    await expect(evidence).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('heading', { name: 'Evidence × Coverage' })).toBeVisible();
    await expect(panel.getByRole('searchbox')).toBeVisible();
    await expect(panel).toContainText('97 claims');
    await expect(panel).toContainText('0 observations');
    await expect(panel).toContainText('47 critical gaps');
    await panel.getByRole('button', { name: 'All', exact: true }).click();
    await expect(panel.locator('details details')).toHaveCount(97);
    await expect(panel).toContainText('language_pack_isolation');
    await expect(panel).toContainText('worker_threads');
    await panel.getByRole('searchbox').fill('scoped_evidence_gate');
    await expect(panel.locator('details details')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await tabs.getByRole('link', { name: 'Health check' }).click();
    await expect(page).toHaveURL(/\/ael\/w\/self\/check(?:\?|$)/);
    await expect(panel).toContainText('Declared plan');
    await expect(panel.getByRole('searchbox')).toBeHidden();
  }

  await page.goto('./?__ael_route=w/preact/assurance');
  await expect(page.getByRole('link', { name: 'Review findings' })).toBeVisible();
  await expect(panel).toHaveCount(0);
  await page.getByRole('link', { name: 'Review findings' }).click();
  await expect(page).toHaveURL(/\/ael\/w\/preact\/check(?:\?|$)/);
});

test('Pages serves Workbench deep links in place and leaves the handbook alone', async ({
  page,
  baseURL,
}) => {
  await openMap(page);
  await expect(page.getByTestId('graph')).toBeVisible();
  const scope = new URL('w/', baseURL).href;
  await expect
    .poll(
      () =>
        page.evaluate(async (url) => {
          const worker = await navigator.serviceWorker.getRegistration(url);
          return worker?.active?.state === 'activated' ? worker.scope : undefined;
        }, scope),
      { timeout: 15_000 },
    )
    .toBe(scope);

  const response = await page.goto('./w/self/assurance?theme=light');
  expect(response?.ok()).toBe(true);
  expect(response?.fromServiceWorker()).toBe(true);
  await expect(page).toHaveURL(new URL('w/self/assurance?theme=light', baseURL).href);
  const matrix = page.getByRole('region', { name: 'Evidence × Coverage' });
  const toggle = matrix.locator('summary').filter({ hasText: 'Claim matrix' });
  const search = matrix.getByRole('searchbox');
  await expect(search).toBeVisible();
  await toggle.press('Space');
  await expect(search).toBeHidden();
  await toggle.press('Enter');
  await expect(search).toBeVisible();

  const handbook = await page.goto('./docs/skills/');
  expect(handbook?.ok()).toBe(true);
  expect(handbook?.fromServiceWorker()).toBe(false);
  await expect(page.getByRole('article')).toBeVisible();
});
