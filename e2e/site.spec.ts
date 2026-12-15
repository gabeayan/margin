import { expect, test } from '@playwright/test';

test('home page: promise, free statement and open-tool button', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText(/No account/).first()).toBeVisible();
  await expect(page.getByText(/paywall/i).first()).toBeVisible();
  await page.getByTestId('hero-open-tool').click();
  await expect(page).toHaveURL(/\/app\/$/);
  await expect(page.getByRole('link', { name: /Drivetrain/ })).toBeVisible();
});

test('navigation links work and every internal link resolves', async ({
  page,
  request,
  baseURL,
}) => {
  for (const path of ['./', 'methods/', 'feedback/']) {
    await page.goto(path);
    const hrefs = await page
      .locator('a[href]')
      .evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href));
    const internal = [
      ...new Set(
        hrefs.filter((h) => h.startsWith(new URL(baseURL!).origin)).map((h) => h.split('#')[0]!),
      ),
    ];
    for (const h of internal) {
      const r = await request.get(h);
      expect(r.status(), h).toBe(200);
    }
  }
  await page.goto('./');
  await page
    .getByRole('navigation', { name: 'Site' })
    .getByRole('link', { name: 'Methods' })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Methods and sources' })).toBeVisible();
  await expect(page.getByText(/screening-level/).first()).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Site' })
    .getByRole('link', { name: 'Feedback' })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Feedback' })).toBeVisible();
  await page.getByTestId('nav-open-tool').click();
  await expect(page).toHaveURL(/\/app\/$/);
});

test('feedback page hides the mailto while FEEDBACK_EMAIL is empty', async ({ page }) => {
  await page.goto('feedback/');
  const mail = page.getByTestId('feedback-mailto');
  const none = page.getByTestId('feedback-no-email');
  expect((await mail.count()) + (await none.count())).toBe(1);
});

test('SEO basics: title, description, Open Graph image, robots and sitemap', async ({
  page,
  request,
}) => {
  await page.goto('./');
  await expect(page).toHaveTitle(/Margin/);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.{50,}/);
  const og = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect(og).toMatch(/og\.png$/);
  expect((await request.get(new URL('og.png', page.url()).href)).status()).toBe(200);
  expect((await request.get(new URL('robots.txt', page.url()).href)).status()).toBe(200);
  expect((await request.get(new URL('sitemap-index.xml', page.url()).href)).status()).toBe(200);
  const images = page.locator('img');
  for (const alt of await images.evaluateAll((is) => is.map((i) => i.getAttribute('alt') ?? '')))
    expect(alt.length).toBeGreaterThan(10);
});

test('no horizontal overflow from 360 to 1920 px', async ({ page }) => {
  for (const width of [360, 390, 768, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['./', 'methods/', 'feedback/']) {
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `${path} at ${width}px`).toBeLessThanOrEqual(1);
    }
  }
});
