import { expect, test } from '@playwright/test';
import { CheckReport, GraphReport, RepoScan } from '../src/ael/schema';

/** A middle dot, which no chrome or copy uses. */
const DOT = '\u00b7';

test('hydrated showcase checks keep every verifier and isolate Tokio unit tests', async ({
  request,
}) => {
  for (const [id, count] of [
    ['redis', 166],
    ['tokio', 139],
    ['relax', 8],
    ['relax-lab', 4],
    ['sqlite', 368],
    ['preact', 80],
  ] as const) {
    const response = await request.get(`./demo-data/w/${id}/check.json`);
    expect(response.ok(), id).toBe(true);
    const check = CheckReport.parse(await response.json());
    expect(check, id).toMatchObject({
      status: 'evaluated',
      resolved_verifiers: count,
      total_verifiers: count,
    });
    // Preact deliberately includes dependency and ownership findings for review.
    if (id === 'preact') {
      expect(new Set(check.diagnostics.map(({ rule }) => rule))).toEqual(
        new Set(['arch/forbidden-dep', 'bind/unbound-file']),
      );
    } else {
      expect(check.diagnostics, id).toEqual([]);
    }
  }
  const tokio = await request.get('./demo-data/w/tokio/graph.json');
  const graph = GraphReport.parse(await tokio.json());
  expect(graph.matches.map(({ entity }) => entity.key)).toContainEqual({
    kind: 'component',
    id: 'runtime_sync_tests',
  });
});

test('the Pages Workbench loads and switches workspaces without a daemon', async ({ page }) => {
  const failures: string[] = [];
  const graphs = new Map<string, number>();
  const landingResponses = new Map<string, Promise<number>>();
  let recordingLanding = true;
  page.on('console', (message) => {
    if (message.type() === 'error') failures.push(message.text());
  });
  page.on('pageerror', (error) => failures.push(error.message));
  page.on('requestfailed', (request) => failures.push(request.url()));
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.includes('/api/')) failures.push(request.url());
  });
  page.on('response', async (response) => {
    if (!response.ok() && response.status() !== 304) {
      failures.push(`${response.status()} ${response.url()}`);
      return;
    }
    const path = new URL(response.url()).pathname;
    if (recordingLanding && path.includes('/demo-data/')) {
      landingResponses.set(
        path,
        response.body().then((body) => body.length),
      );
    }
    const match = /\/demo-data\/w\/([^/]+)\/graph\.json$/.exec(path);
    if (match?.[1]) graphs.set(match[1], (await response.json()).matches.length);
  });

  await page.goto('./');
  const explorer = page.getByRole('navigation', { name: 'Entities' });
  const map = page.getByTestId('graph');
  const doc = page.getByTestId('document');
  const perspectives = page.getByRole('navigation', { name: 'Perspectives' });
  await expect(page).toHaveURL(/\/ael\/w\/self\?view=delivery/);
  await expect(doc.getByRole('heading', { level: 1, name: 'Delivery report' })).toBeVisible();
  await perspectives.getByRole('link', { name: 'System map', exact: true }).click();
  await expect(page).toHaveURL(/\/ael\/w\/self\?view=graph/);
  await expect(map).toBeVisible();
  await expect(explorer).toBeVisible();
  // A snapshot has no Git history: the revision diff is not offered.
  await expect(perspectives.getByRole('link', { name: 'Revision diff' })).toHaveCount(0);
  await expect.poll(() => [...graphs.keys()]).toEqual(['self']);
  recordingLanding = false;
  const landing = await Promise.all(
    [...landingResponses].map(async ([path, size]) => [path, await size] as const),
  );
  expect(landing.every(([path]) => /\/demo-data\/(workspaces\.json$|w\/self\/)/.test(path))).toBe(
    true,
  );
  await perspectives.getByRole('link', { name: 'Overview', exact: true }).click();
  await expect(doc.getByTestId('system-map')).toBeVisible();
  const response = page.waitForResponse('**/demo-data/w/self/scan.json');
  await doc.getByText('Repository scan', { exact: true }).click();
  const scan = RepoScan.parse(await (await response).json());
  expect(scan.group_by).toBe('unit');
  expect(scan.groups.items.some((group) => group.group === 'crates/ael-engine')).toBe(true);
  const groups = doc.getByRole('heading', {
    name: `Groups (${scan.groups.total}, ${scan.group_by})`,
    exact: true,
  });
  await expect(groups).toBeVisible();
  await expect(
    groups.locator('..').getByRole('listitem').filter({ hasText: 'crates/ael-engine' }).first(),
  ).toBeVisible();
  for (const [ws, count, component] of [
    ['self', undefined, 'component.ael_engine'],
    ['redis', 230, 'component.persistence'],
    ['tokio', 240, 'component.tokio'],
    ['preact', 128, 'component.core'],
    ['sqlite', 332, 'component.sqlite_core'],
  ] as const) {
    if (ws !== 'self') {
      await page.getByRole('combobox', { name: 'Workspace' }).click();
      await page.getByRole('option', { name: ws, exact: true }).click();
      await expect(page.getByRole('combobox', { name: 'Workspace' })).toHaveText(ws);
    }
    await perspectives.getByRole('link', { name: 'System map', exact: true }).click();
    await expect(map).toBeVisible();
    await expect(explorer).toBeVisible();
    if (count !== undefined) await expect.poll(() => graphs.get(ws)).toBe(count);
    // The default dock hosts the selection. Closing it restores the floating card.
    await map.locator(`[data-atlas-key="${component}"]`).press('Enter');
    await expect(page).toHaveURL((url) => url.searchParams.get('at') === component);
    const dock = page.getByRole('complementary', { name: '.ael spec' });
    if (ws === 'self') {
      await expect(dock.getByRole('region', { name: 'Source of .ael/system.k' })).toContainText(
        'AEL Engine',
      );
    }
    await dock.getByRole('button', { name: 'Close .ael pane' }).click();
    await expect(dock).toBeHidden();
    const card = map.locator(`[data-map-card="${component}"]`);
    await expect(card.getByRole('heading', { level: 2 })).toBeVisible();
    await expect(map).not.toContainText(DOT);
    await card.getByRole('link', { name: 'Open page', exact: true }).click();
    const sheet = doc.locator(`[data-entity-key="${component}"]`);
    await expect(sheet.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(sheet.getByRole('region', { name: /Boundaries of/ })).toBeVisible();
    const source = sheet.getByRole('button', { name: 'Show spec source' });
    await source.click();
    await expect(sheet.locator('pre code span[style]').first()).toBeVisible();
    await expect(page.locator('body')).not.toContainText(DOT);
  }

  await page.goto('./w/redis/e/component.persistence?theme=light#spec');
  await expect(page).toHaveURL(/\/ael\/w\/redis\/e\/component\.persistence\?theme=light#spec$/);
  const sheet = doc.locator('[data-entity-key="component.persistence"]');
  await expect(sheet.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(sheet.getByRole('region', { name: /Boundaries of/ })).toBeVisible();
  await sheet.getByRole('button', { name: 'Show spec source' }).click();
  await expect(sheet.locator('pre code span[style]').first()).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('redis-persistence.png') });

  await page.goto('./w/redis/e/operation.persistence%3A%3Aaof_flush');
  await doc.getByRole('button', { name: /^code/i }).click();
  await doc.getByRole('button', { name: 'Source', exact: true }).first().click();
  await expect(doc.locator('pre code span[style]').first()).toBeVisible();
  await expect(doc.locator('pre code').first()).toContainText('ssize_t aofWrite(');
  await doc
    .getByRole('link', { name: /^src\/\s*aof\.c:/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/w\/redis\/file\/src\/aof\.c#L\d+-L\d+$/);
  // A line link opens the file's source at those lines; the edit contract is one switch away.
  const pane = doc.getByTestId('source-pane');
  await expect(pane.locator('[data-selected]').first()).toBeInViewport();
  await expect(pane.locator('[data-line] span[style]').first()).toBeVisible();
  await doc.getByRole('button', { name: 'Edit contract', exact: true }).click();
  await expect(doc.getByTestId('edit-contract')).toBeVisible();
  await page.goto('./w/redis/file/no-such-demo-file.c');
  await expect(doc.getByText('Unavailable in this snapshot.')).toBeVisible();

  await page.goto('./w/redis/change?base=HEAD~1');
  await expect(doc.getByText(/Revision comparison is not available/)).toBeVisible();
  await expect(page.locator('body')).not.toContainText(DOT);
  expect(failures).toEqual([]);
  await test.info().attach('snapshot-network-receipt', {
    body: JSON.stringify({ landing, graphs: Object.fromEntries(graphs), failures }, null, 2),
    contentType: 'application/json',
  });
});

test('the File explorer is the workspace tree, skinned to the theme, opening a file', async ({
  page,
}) => {
  // The OS asks for dark; the URL's light theme must still win inside the tree's shadow root.
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('./w/sqlite?order=file&theme=light');
  const files = page.getByRole('navigation', { name: 'Files' });
  const host = files.locator('file-tree-container');
  await expect(files.getByRole('tree')).toBeVisible();
  // Check both the theme token inside the shadow root and the actual painted
  // surface. A transparent virtual list inherits its visible background.
  const list = host.locator('[data-file-tree-virtualized-list="true"]');
  const surface = () =>
    list.evaluate((el) => {
      const token = getComputedStyle(el).getPropertyValue('--trees-bg').trim();
      let node: Element | null = el;
      while (node) {
        const color = getComputedStyle(node).backgroundColor;
        if (color !== 'rgba(0, 0, 0, 0)') return { token, color };
        const root = node.getRootNode();
        node = node.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
      }
      return { token, color: null };
    });
  await expect.poll(surface).toEqual({ token: '#dedad7', color: 'rgb(222, 218, 215)' });
  const row = files.getByRole('treeitem', { name: 'pager.c', exact: true });

  // The filter hides what does not match; a file opens its page.
  await files.getByPlaceholder('Filter files').fill('pager.c');
  await expect(row).toBeVisible();
  await expect(files.getByRole('treeitem', { name: 'btree.c', exact: true })).toHaveCount(0);
  expect(await row.evaluate((el) => getComputedStyle(el).borderRadius)).toBe('0px');
  await row.click();
  await expect(page).toHaveURL(/\/w\/sqlite\/file\/src\/pager\.c\?/);
  await expect(row).toHaveAttribute('aria-selected', 'true');
  // The selected row in the selection tint, square.
  await expect
    .poll(() => row.evaluate((el) => getComputedStyle(el).backgroundColor))
    .toBe('rgb(221, 227, 255)');
  const doc = page.getByTestId('document');
  await expect(doc.getByTestId('edit-contract')).toBeVisible();

  // Dark follows the theme switch, not the OS.
  await page.goto('./w/sqlite/file/src/pager.c?order=file&theme=dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(surface).toEqual({ token: '#24211f', color: 'rgb(36, 33, 31)' });
  await expect(row).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('body')).not.toContainText(DOT);
});

test('a same-file hash change scrolls the source pane to line 619', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const file = './w/sqlite/file/src/pager.c?theme=dark';
  await page.goto(`${file}#L3695-L3741`);
  const pane = page.getByTestId('source-pane');
  await expect(pane.getByRole('button', { name: 'Line 3695', exact: true })).toBeInViewport();

  await page.goto(`${file}#L619-L706`);
  const line = pane.getByRole('button', { name: 'Line 619', exact: true });
  await expect(line).toBeInViewport({ ratio: 1 });

  await page.reload();
  await expect(line).toBeInViewport({ ratio: 1 });
});

test('the Source viewer reads a long file whole, its range marked and its anchors annotated', async ({
  page,
}) => {
  await page.goto('./w/sqlite/file/src/pager.c?theme=light#L3695-L3741');
  const doc = page.getByTestId('document');
  const reading = doc.getByRole('group', { name: 'Reading' });
  await expect(reading.getByRole('button', { name: 'Source', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  const pane = doc.getByTestId('source-pane');
  // Virtualized: thousands of lines, a screenful of rows.
  await expect(pane.locator('[data-line="3695"]')).toBeInViewport();
  expect(await pane.locator('[data-line]').count()).toBeLessThan(200);
  await expect(pane.locator('[data-line="3695"]')).toHaveAttribute('data-selected', 'true');
  await expect(pane.locator('[data-line="3741"]')).toHaveAttribute('data-selected', 'true');
  await expect(pane.locator('[data-line="3694"]')).not.toHaveAttribute('data-selected', 'true');
  await expect(pane.locator('[data-line] span[style]').first()).toBeVisible();

  // The binding's band: its entity, how it binds, what for.
  const band = pane.locator('[data-anchor="src::pager::sqlite3PagerSetFlags"]');
  await expect(band).toBeVisible();
  await expect(band).toHaveAttribute('data-anchor-kind', 'code');
  await expect(band.getByRole('link', { name: 'PRAGMA synchronous' })).toBeVisible();
  await expect(band).toContainText('Maps PRAGMA synchronous');

  // A line number picks a line, Shift extends it; the hash follows.
  await pane.getByRole('button', { name: 'Line 3700', exact: true }).click();
  await expect(page).toHaveURL(/#L3700$/);
  await pane
    .getByRole('button', { name: 'Line 3704', exact: true })
    .click({ modifiers: ['Shift'] });
  await expect(page).toHaveURL(/#L3700-L3704$/);
  await expect(pane.locator('[data-selected]')).toHaveCount(5);

  // The edit contract keeps the hash, and the source comes back to the same lines.
  await reading.getByRole('button', { name: 'Edit contract', exact: true }).click();
  await expect(page).toHaveURL(/[?&]tab=contract.*#L3700-L3704$/);
  await expect(doc.getByTestId('edit-contract')).toBeVisible();
  await reading.getByRole('button', { name: 'Source', exact: true }).click();
  await expect(page).not.toHaveURL(/tab=/);
  await expect(pane.locator('[data-line="3700"]')).toBeInViewport();

  // Other lines of the same file, by hash alone: the pane goes there, whatever the router
  // restores of its scroll.
  await page.evaluate(() => {
    window.location.hash = 'L619-L706';
  });
  await expect(pane.locator('[data-line="619"]')).toBeInViewport();
  await expect(pane.locator('[data-line="619"]')).toHaveAttribute('data-selected', 'true');

  // A phone: the code scrolls inside its pane, never the page.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./w/sqlite/file/src/pager.c?theme=dark#L619-L706');
  await expect(pane.locator('[data-line="619"]')).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  expect(await pane.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  await expect(page.locator('body')).not.toContainText(DOT);
});

test('the source pane stays where the reader put it', async ({ page }) => {
  await page.goto('./w/sqlite/file/src/pager.c?theme=light#L3695-L3741');
  const pane = page.getByTestId('source-pane');
  await pane.getByRole('button', { name: 'Line 3700', exact: true }).click();
  await expect(page).toHaveURL(/#L3700$/);
  // Scrolled well past the range, a Shift+click extends it without jumping back to its start.
  await pane.hover();
  await page.mouse.wheel(0, 2400);
  await expect(pane.locator('[data-line="3700"]')).not.toBeInViewport();
  const line = pane.locator('[data-line]').nth(30);
  const n = Number(await line.getAttribute('data-line'));
  await line.getByRole('button').click({ modifiers: ['Shift'] });
  await expect(page).toHaveURL(new RegExp(`#L3700-L${n}$`));
  const kept = await pane.evaluate((el) => el.scrollTop);
  // Nor does a switch that leaves the hash alone.
  await page.getByRole('button', { name: /dark theme/i }).click();
  await expect(page).toHaveURL(/theme=dark/);
  await expect(pane.locator(`[data-line="${n}"]`)).toBeInViewport();
  expect(Math.abs((await pane.evaluate((el) => el.scrollTop)) - kept)).toBeLessThan(40);
});

test('findings and label anchors sit on their lines; the tree marks the file and opens by keyboard', async ({
  page,
}) => {
  // The snapshots carry no located finding and no label anchor: give pager.c one of each.
  await page.route('**/demo-data/w/sqlite/check.json', async (route) => {
    const json = await (await route.fetch()).json();
    json.diagnostics = [
      {
        entity: { kind: 'component', id: 'pager' },
        loc: { file: 'src/pager.c', line: 625 },
        message: 'pager reaches into the b-tree page layout',
        rule: 'arch/forbidden-dep',
        severity: 'error',
        escalate_hint: '',
        fix_in_code: '',
      },
    ];
    await route.fulfill({ json });
  });
  await page.route('**/demo-data/w/sqlite/anchors.json', async (route) => {
    const json = await (await route.fetch()).json();
    json.push({
      anchor: '@ael-label hot_journal',
      dirty: true,
      start_line: 640,
      end_line: 640,
      entity: { kind: 'component', id: 'pager' },
      file: 'src/pager.c',
      pinned: 'label',
      purpose: 'Hot-journal rollback on open.',
      qualified: '@ael-label hot_journal',
    });
    await route.fulfill({ json });
  });
  await page.goto('./w/sqlite/file/src/pager.c?theme=light&order=file&marks=health#L619-L706');
  const pane = page.getByTestId('source-pane');
  const finding = pane.locator('[data-finding="error"]');
  await expect(finding).toBeVisible();
  await expect(finding).toContainText('arch/forbidden-dep');
  await expect(finding).toContainText('pager reaches into the b-tree page layout');
  // Right after the line it flags.
  const flagged = await pane.locator('[data-line="625"]').boundingBox();
  const box = await finding.boundingBox();
  expect(box !== null && flagged !== null && box.y >= flagged.y + flagged.height - 1).toBe(true);
  const label = pane.locator('[data-anchor-kind="label"]');
  await expect(label).toBeVisible();
  await expect(label).toContainText('@ael-label hot_journal');
  await expect(label).toContainText('Hot-journal rollback on open.');
  await expect(label).toContainText('dirty');
  await page.screenshot({ path: test.info().outputPath('findings-and-labels.png') });

  // The tree marks the file with the hazard; arrows move, Enter opens.
  const files = page.getByRole('navigation', { name: 'Files' });
  const row = files.getByRole('treeitem', {
    name: 'pager.c, 1 finding, Git status: modified',
    exact: true,
  });
  await expect(row).toHaveAttribute('data-item-path', 'src/pager.c');
  await expect(
    row.locator('[data-item-section="decoration"] svg[data-icon-name="ael-hazard"]'),
  ).toBeVisible();
  // Modified against HEAD (a dirty anchor): the git lane marks it, in the accent.
  await expect(row).toHaveAttribute('data-item-git-status', 'modified');
  await expect
    .poll(() =>
      row.locator('[data-item-section="git"]').evaluate((el) => getComputedStyle(el).color),
    )
    .toBe('rgb(12, 71, 243)');
  await page.screenshot({ path: test.info().outputPath('git-lane.png') });
  await files.getByPlaceholder('Filter files').fill('pager.h');
  const header = files.getByRole('treeitem', { name: 'pager.h', exact: true });
  await expect(header).toBeVisible();
  await header.focus();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowDown');
  await expect(page).toHaveURL(/\/file\/src\/pager\.c/);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/w\/sqlite\/file\/src\/pager\.h\?/);
  await expect(header).toHaveAttribute('aria-selected', 'true');
});
