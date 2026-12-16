import { readFileSync } from 'node:fs';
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

/** True when margin.config.json has a Web3Forms key, so the forms send instead of offering email. */
export const feedbackKeySet = Boolean(
  (
    JSON.parse(readFileSync(new URL('../margin.config.json', import.meta.url), 'utf8')) as {
      WEB3FORMS_KEY?: string;
    }
  ).WEB3FORMS_KEY?.trim(),
);

/** Intercept feedback submissions (and any stray FormSubmit call) and collect their bodies. */
export async function mockFeedback(page: Page): Promise<string[]> {
  const sent: string[] = [];
  await page.route(/api\.web3forms\.com|formsubmit\.co/, async (route) => {
    sent.push(route.request().url() + '\n' + (route.request().postData() ?? ''));
    await route.fulfill({ json: { success: true } });
  });
  return sent;
}

/** The JSON body of a collected submission. */
export function sentBody(entry: string): Record<string, string> {
  const [url, ...rest] = entry.split('\n');
  if (!url!.startsWith('https://api.web3forms.com/submit')) throw new Error(`Sent to ${url}`);
  return JSON.parse(rest.join('\n')) as Record<string, string>;
}
