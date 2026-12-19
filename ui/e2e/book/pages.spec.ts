import { expect, test } from '@playwright/test';

test('readers can reach both editions, search locally and switch at the same section', async ({
  page,
}) => {
  await page.goto('./docs/');
  await page.getByRole('link', { name: 'The AEL Book', exact: true }).click();
  await expect(page).toHaveURL(/\/ael\/book\/$/);
  const zip = await page
    .getByRole('link', { name: /Offline ZIP/ })
    .evaluate((a) => (a as HTMLAnchorElement).href);
  const download = await page.request.get(zip);
  expect(download.ok()).toBe(true);
  expect([...(await download.body()).subarray(0, 4)]).toEqual([0x50, 0x4b, 3, 4]);
  await page.getByRole('link', { name: '阅读中文版' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
  await page.keyboard.press('/');
  const search = page.getByRole('dialog');
  await search.getByRole('searchbox').fill('双域观察');
  await search.locator('a[href="relax.html#plans"]').click();
  await expect(page.locator('main #plans')).toBeInViewport();
  await page.locator('a.edition').click();
  await expect(page).toHaveURL(/\/ael\/book\/en\/relax.html#plans$/);
  await expect(page.locator('main #plans')).toBeInViewport();
  await page.getByRole('button', { name: 'Search book' }).click();
  const field = search.getByRole('searchbox');
  await field.fill('not-in-this-index');
  await expect(search.getByRole('link')).toHaveCount(0);
  await field.fill('OLDNEW');
  await search.locator('a[href="tokio.html#pending"]').click();
  await expect(page.locator('main #pending')).toBeInViewport();
  await page.keyboard.press('/');
  await page.keyboard.press('Escape');
  await expect(search).toBeHidden();
  await page.locator('.menu-title a').click();
  await page.getByRole('link', { name: 'Read in English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('the pilot example distinguishes a partial order from an exhausted allocation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('./book/zh/intent.html#included');
  const demo = page.locator('[data-order-demo]');
  const result = demo.locator('output');
  await expect(result).toContainText('4 + 64 = 68');
  await expect(result).toContainText('204,000');
  await demo.getByRole('checkbox').uncheck();
  await expect(result).toContainText('4 + 60 = 64');
  await expect(result).toContainText('192,000');
  const slider = demo.getByRole('slider');
  await slider.press('ArrowRight');
  await expect(result).toContainText('5 + 59 = 64');
  await demo.getByRole('checkbox').check();
  await slider.press('End');
  await expect(result).toContainText('64 + 0 = 64');
  await expect(page).toHaveURL(/intent.html#included$/);
  await page.goto('./docs/zh/');
  await page.locator('article a[href="../../book/zh/"]').click();
  await expect(page.locator('main h1')).toContainText('凭什么相信交付');
});

for (const lang of ['zh', 'en'])
  test(`${lang} chapters have accessible diagrams and working links at 360px`, async ({ page }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width: 360, height: 820 });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (resp) => {
      if (resp.status() >= 400) errors.push(resp.url());
    });
    await page.goto('./book/');
    await expect(page.locator('main h1')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
    await page.goto(`./book/${lang}/index.html`);
    const urls = await page
      .locator('.chapter a')
      .evaluateAll((links) => links.map((a) => (a as HTMLAnchorElement).href));
    expect(new Set(urls).size).toBe(15);
    const ids = new Map<string, string[]>();
    const links = new Set<string>();
    for (const url of urls) {
      const response = await page.goto(url);
      expect(response?.ok(), url).toBe(true);
      await expect(page.locator('main h1')).toBeVisible();
      const result = await page.evaluate(async () => {
        await document.fonts.ready;
        const images = Array.from(document.querySelectorAll<HTMLImageElement>('main img'));
        await Promise.all(images.map((image) => image.decode()));
        return {
          width: document.documentElement.scrollWidth,
          overflow: Array.from(document.querySelectorAll('main figure,main .table-wrapper')).filter(
            (el) => el.scrollWidth > el.clientWidth + 1,
          ).length,
          drawings: images.map((img) => img.naturalWidth > 0 && img.alt.length > 8),
          ids: [...document.querySelectorAll('main [id]')].map((el) => el.id),
          links: [...document.querySelectorAll<HTMLAnchorElement>('main a')]
            .map((a) => a.href)
            .filter((href) => href.startsWith(location.origin) && !href.endsWith('.svg')),
          code: document.querySelectorAll('.language-mermaid').length,
        };
      });
      expect(result.width, url).toBeLessThanOrEqual(360);
      expect(result.overflow, url).toBe(0);
      expect(result.drawings.length, url).toBeGreaterThanOrEqual(1);
      expect(result.drawings.every(Boolean), url).toBe(true);
      expect(result.code, url).toBe(0);
      const counterpart = await page
        .locator('.edition')
        .evaluate((a) => (a as HTMLAnchorElement).href);
      expect(counterpart).toEqual(
        url.replace(`/book/${lang}/`, lang === 'zh' ? '/book/en/' : '/book/zh/'),
      );
      ids.set(url, result.ids);
      for (const href of result.links) links.add(href);
    }
    for (const href of links) {
      const target = new URL(href);
      const anchor = decodeURIComponent(target.hash.slice(1));
      target.hash = '';
      expect(ids.has(target.href), href).toBe(true);
      if (anchor) expect(ids.get(target.href), href).toContain(anchor);
    }
    await page.goto(`./book/${lang}/print.html`);
    await expect(page.locator('main h1')).toHaveCount(15);
    await expect(page.locator('main figure img')).toHaveCount(16);
    expect(errors).toEqual([]);
  });
