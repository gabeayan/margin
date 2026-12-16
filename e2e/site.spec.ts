import { expect, test } from '@playwright/test';
import { feedbackKeySet, mockFeedback, sentBody } from './helpers';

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

test('feedback form sends without opening an email program', async ({ page }) => {
  const sent = await mockFeedback(page);
  await page.goto('./');
  await expect(page.getByTestId('nav-feedback')).toBeVisible();
  await page.getByTestId('nav-feedback').click();
  await page.getByTestId('feedback-send').click();
  await expect(page.getByTestId('feedback-status')).toContainText('Write a short message');
  expect(sent).toHaveLength(0);
  await page.getByTestId('feedback-message').fill('The bearing step was confusing.');
  await page.getByTestId('feedback-email').fill('student@uni.edu');
  await page.getByTestId('feedback-send').click();
  if (!feedbackKeySet) {
    // No Web3Forms key yet: nothing is sent and a prefilled email is offered instead.
    await expect(page.getByTestId('feedback-mailto')).toHaveAttribute('href', /^mailto:.+@/);
    expect(sent).toHaveLength(0);
    return;
  }
  await expect(page.getByTestId('feedback-status')).toHaveText('Sent. Thank you.');
  expect(sent).toHaveLength(1);
  expect(sentBody(sent[0]!)).toMatchObject({
    Message: 'The bearing step was confusing.',
    email: 'student@uni.edu',
  });
  await expect(page.getByTestId('feedback-message')).toHaveValue('');
});

test('usage dashboard shows counts and stays out of the sitemap', async ({ page, request }) => {
  await page.route('https://abacus.jasoncameron.dev/**', async (route) => {
    const key = route.request().url().split('/').pop()!;
    if (key === 'visitors') await route.fulfill({ json: { value: 42 } });
    else if (key.startsWith('d-')) await route.fulfill({ json: { value: 3 } });
    else await route.fulfill({ status: 404, json: { error: 'Key not found' } });
  });
  await page.goto('stats/');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('.tile-value[data-key="visitors"]')).toHaveText('42');
  await expect(page.locator('.tile-value[data-key="tool-users"]')).toHaveText('0');
  await expect(page.getByTestId('stats-optout')).toContainText('not counted');
  await expect(page.locator('.chart[data-series="visitors"] svg')).toBeVisible({
    timeout: 20_000,
  });
  const sm = await (
    await request.get(new URL('sitemap-0.xml', page.url()).href.replace('stats/', ''))
  ).text();
  expect(sm).not.toContain('/stats');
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
    for (const path of ['./', 'methods/', 'feedback/', 'stats/']) {
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `${path} at ${width}px`).toBeLessThanOrEqual(1);
    }
  }
});
