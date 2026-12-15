import { chromium } from '@playwright/test';
const [url, out, w = '1440', h = '900', theme = 'light', full = ''] = process.argv.slice(2);
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: +w, height: +h }, colorScheme: theme });
const p = await ctx.newPage();
await p.goto(url);
await p.waitForTimeout(600);
await p.screenshot({ path: out, fullPage: full === 'full' });
await b.close();
