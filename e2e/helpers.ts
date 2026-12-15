import type { Page } from '@playwright/test';

/** Open the tool with empty storage, so it starts from the bundled example. */
export async function freshTool(page: Page, route = 'review'): Promise<void> {
  await page.goto('app/');
  await page.evaluate(() => localStorage.clear());
  await page.goto(`app/#/${route}`);
  await page.locator('main#main h1').first().waitFor();
}

export function checkCard(page: Page, subject: RegExp, title: RegExp) {
  return page
    .getByTestId('check')
    .filter({ has: page.locator('.eyebrow', { hasText: subject }) })
    .filter({ has: page.locator('h3', { hasText: title }) })
    .first();
}
