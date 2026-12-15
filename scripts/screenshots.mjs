// Capture real screenshots of the running tool (light and dark) for the marketing site, plus the
// Open Graph image. Usage: pnpm site:screenshots [--url http://127.0.0.1:4173/margin/]
// Starts scripts/serve.mjs on dist/ unless --url is given. Build first (pnpm build).
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const outDir = resolve(root, 'apps/site/public/screenshots');
mkdirSync(outDir, { recursive: true });
const argUrl = process.argv.indexOf('--url');
const base = (process.env.MARGIN_BASE ?? '/').replace(/\/?$/, '/');
let server;
let url = argUrl > 0 ? process.argv[argUrl + 1] : null;
if (!url) {
  const port = 4180 + Math.floor(Math.random() * 100);
  server = spawn(process.execPath, [resolve(root, 'scripts/serve.mjs')], {
    env: { ...process.env, PORT: String(port) },
    stdio: 'ignore',
  });
  url = `http://127.0.0.1:${port}${base}`;
  await new Promise((r) => setTimeout(r, 800));
}
const app = `${url.replace(/\/?$/, '/')}app/`;

const browser = await chromium.launch();
try {
  for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
      colorScheme: theme,
    });
    await ctx.addInitScript((t) => {
      if (!sessionStorage.getItem('shot-init')) {
        localStorage.clear();
        localStorage.setItem('margin.settings', JSON.stringify({ theme: t }));
        sessionStorage.setItem('shot-init', '1');
      }
    }, theme);
    const page = await ctx.newPage();
    const shot = async (name) => {
      // Wait for autosave so the header reads "Saved in this browser", not "Saving…".
      await page
        .locator('.save-state', { hasText: 'Saved in this browser' })
        .waitFor({ timeout: 5000 })
        .catch(() => undefined);
      await page.waitForTimeout(150);
      await page.screenshot({
        path: resolve(outDir, `${name}-${theme}.jpg`),
        type: 'jpeg',
        quality: 82,
      });
    };
    await page.goto(`${app}#/review`);
    await page.getByTestId('summary').first().waitFor();
    await shot('review');
    await page.goto(`${app}#/drivetrain`);
    await page.getByRole('heading', { name: 'Drivetrain torque and speed' }).waitFor();
    // Frame the gearbox stages and the results table below them.
    await page.evaluate(() => {
      const el = document.querySelector('[data-tour="gearbox"]');
      if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 120);
    });
    await shot('drivetrain');
    await page.goto(`${app}#/gears`);
    await page.getByRole('heading', { name: /Spur gear stress/ }).waitFor();
    const stage2 = page.locator('section.stage').nth(1);
    await stage2.locator('.checks-grid').scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, -260));
    await shot('gears');
    await page.goto(`${app}#/shafts`);
    await page.getByTestId('bearing-0-A').click();
    await page.getByTestId('bearing-panel').waitFor();
    await page.evaluate(() => window.scrollTo(0, 150));
    await shot('shafts');
    const failing = page.getByTestId('bearing-panel').locator('article.check.s-fail').first();
    await failing.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, -120));
    await shot('fix');
    await ctx.close();
  }
  // Open Graph image (1200 × 630), rendered from HTML using the same tokens.
  const og = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await og.setContent(`<!doctype html><html><body style="margin:0;background:#f6f5f1;font-family:ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#16181a">
    <div style="padding:72px 80px;height:630px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;border-top:14px solid #0a5c8a">
      <div style="display:flex;align-items:center;gap:18px;font-weight:750;font-size:40px"><span style="display:inline-grid;place-items:center;width:56px;height:56px;border-radius:10px;background:#16181a;color:#f6f5f1;font-size:30px">M</span>Margin</div>
      <div style="font-size:66px;font-weight:700;letter-spacing:-0.02em;line-height:1.08;max-width:980px">Gearbox design checks that show their work.</div>
      <div style="font-size:28px;color:#4a4f55">Drivetrain loads · AGMA spur gear stress · bearing life — free, no account</div>
    </div></body></html>`);
  await og.screenshot({ path: resolve(root, 'apps/site/public/og.png') });
  console.log(`Screenshots written to ${outDir}`);
} finally {
  await browser.close();
  server?.kill();
}
