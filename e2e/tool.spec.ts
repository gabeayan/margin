import { expect, test } from '@playwright/test';
import { checkCard, feedbackKeySet, freshTool, mockFeedback, sentBody } from './helpers';

test('load the example, see a failing bearing, swap it and watch it pass', async ({ page }) => {
  await freshTool(page, 'drivetrain');
  await page.getByTestId('load-example').click();
  await expect(page).toHaveURL(/#\/review/);
  await expect(page.locator('.tag.example')).toBeVisible();
  await page.getByRole('link', { name: /3 Shafts/ }).click();
  const bearing = page.getByTestId('bearing-0-A');
  await expect(bearing).toHaveAttribute('data-status', 'fail');
  await bearing.click();
  const panel = page.getByTestId('bearing-panel');
  const life = panel.locator('article.check', {
    has: page.locator('h3', { hasText: 'fatigue life' }),
  });
  await expect(life).toHaveClass(/s-fail/);
  const before = await life.getByTestId('headline-value').innerText();
  const t0 = Date.now();
  await panel.getByTestId('bearing-select').selectOption('6203');
  await expect(life).not.toHaveClass(/s-fail/);
  expect(Date.now() - t0).toBeLessThan(2000); // includes browser automation overhead; engine budget is tested in unit tests
  await expect(life.getByTestId('headline-value')).not.toHaveText(before);
  await expect(bearing).not.toHaveAttribute('data-status', 'fail');
  // Undo restores the failing bearing
  await page.getByTestId('undo').click();
  await expect(bearing).toHaveAttribute('data-status', 'fail');
});

test('apply a suggested gear fix, then undo and redo it', async ({ page }) => {
  await freshTool(page, 'gears');
  const card = checkCard(page, /Stage 2/, /Pinion tooth bending/);
  await expect(card).toHaveClass(/s-fail/);
  const fix = card.locator('li.fix').first();
  await expect(fix).toContainText(/Widen the face/);
  await fix.getByTestId('apply-fix').click();
  await expect(card).not.toHaveClass(/s-fail/);
  await page.keyboard.press('Escape');
  await page.locator('body').click({ position: { x: 5, y: 300 } });
  await page.keyboard.press('ControlOrMeta+z');
  await expect(card).toHaveClass(/s-fail/);
  await page.getByTestId('redo').click();
  await expect(card).not.toHaveClass(/s-fail/);
});

test('toggle units globally and per field (mixed units)', async ({ page }) => {
  await freshTool(page, 'drivetrain');
  const torque = page.getByLabel('Peak torque', { exact: true });
  await expect(torque).toHaveValue('18.6');
  await page.getByTestId('units-imperial').click();
  await expect(torque).toHaveValue('13.7187');
  await expect(page.getByLabel('Unit for Peak torque')).toHaveValue('lbf·ft');
  // Per-field override: tire radius in mm while the rest is imperial
  const tire = page.getByLabel('Loaded tire radius', { exact: true });
  await expect(tire).toHaveValue('11.5');
  await page.getByLabel('Unit for Loaded tire radius').selectOption('mm');
  await expect(tire).toHaveValue('292.1');
  await expect(page.getByLabel('Unit for Peak torque')).toHaveValue('lbf·ft');
  // Editing in a non-SI unit stores the right SI value
  await torque.fill('14');
  await torque.press('Enter');
  await page.getByTestId('units-metric').click();
  await expect(torque).toHaveValue('18.9815');
  await expect(tire).toHaveValue('292.1');
});

test('bad input shows a plain-language error and does not crash', async ({ page }) => {
  await freshTool(page, 'drivetrain');
  const torque = page.getByLabel('Peak torque', { exact: true });
  await torque.fill('abc');
  await torque.press('Enter');
  await expect(page.getByText('Enter a number, for example 18.6.')).toBeVisible();
  const belt = page.getByLabel('CVT belt efficiency (0–1)');
  await belt.fill('1.5');
  await belt.press('Enter');
  await expect(page.getByText(/Must be at most 1/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Drivetrain torque and speed' })).toBeVisible();
});

test('save a design and reload it', async ({ page }) => {
  await freshTool(page, 'designs');
  await page.getByRole('button', { name: 'Rename' }).first().click();
  await page.getByTestId('rename-input').fill('My gearbox');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.goto('app/#/gears');
  const fw = page.getByTestId('face-width-1');
  await fw.fill('31');
  await fw.press('Enter');
  await expect(page.locator('.save-state')).toHaveText('Saved in this browser');
  await page.reload();
  await expect(page.getByTestId('face-width-1')).toHaveValue('31');
  await expect(page.locator('.design-name')).toContainText('My gearbox');
});

test('compare two designs side by side', async ({ page }) => {
  await freshTool(page, 'designs');
  await page.getByRole('button', { name: 'Duplicate' }).first().click();
  await page.goto('app/#/shafts');
  await page.getByTestId('bearing-0-A').click();
  await page.getByTestId('bearing-select').selectOption('6303');
  await page.goto('app/#/designs');
  const boxes = page.getByRole('checkbox', { name: /to compare/ });
  await boxes.nth(0).check();
  await boxes.nth(1).check();
  await page.getByTestId('compare-btn').click();
  const table = page.getByTestId('compare');
  await expect(table).toBeVisible();
  await expect(table.locator('thead')).toContainText('(copy)');
  await expect(table).toContainText('6303');
  await expect(table).toContainText('6003');
});

test('export and import a design as JSON', async ({ page }) => {
  await freshTool(page, 'designs');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export' }).first().click();
  const file = await (await download).path();
  await page.getByTestId('import-file').setInputFiles(file!);
  await expect(page.getByRole('status')).toContainText('Imported');
  await expect(page.getByTestId('design-row')).toHaveCount(2);
  await page.getByTestId('import-file').setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"nope":1}'),
  });
  await expect(page.getByRole('status')).toContainText('Could not import');
});

test('print the calculation report', async ({ page }) => {
  await freshTool(page, 'report');
  await page.evaluate(() => {
    (window as unknown as { printed: number }).printed = 0;
    window.print = () => {
      (window as unknown as { printed: number }).printed += 1;
    };
  });
  await page.getByTestId('print-btn').click();
  expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.topbar')).toBeHidden();
  await expect(page.getByTestId('report')).toBeVisible();
  await expect(page.getByTestId('report').locator('details.math[open]').first()).toBeVisible();
  await expect(page.getByTestId('report')).toContainText('AGMA 2001-D04 Eq. 10');
  await expect(page.getByTestId('report')).toContainText(/screening-level/i);
  const pdf = await page.pdf({ format: 'A4' });
  expect(pdf.byteLength).toBeGreaterThan(10_000);
});

test('keyboard: bearings are reachable and selectable without a mouse', async ({ page }) => {
  await freshTool(page, 'shafts');
  const b = page.getByTestId('bearing-1-B');
  await b.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('bearing-panel')).toContainText('Intermediate shaft 1, bearing B');
});

test('theme toggle switches to dark', async ({ page }) => {
  await freshTool(page, 'review');
  await page.getByTestId('theme-toggle').click();
  const t = await page.evaluate(() => document.documentElement.dataset.theme);
  await page.getByTestId('theme-toggle').click();
  const t2 = await page.evaluate(() => document.documentElement.dataset.theme);
  expect(new Set([t, t2])).toEqual(new Set(['dark', 'light']));
});

test('gearbox ratio can be typed, and a doubled final drive is flagged', async ({ page }) => {
  await freshTool(page, 'drivetrain');
  const ratio = page.getByTestId('stage-ratio-0');
  await ratio.fill('3.2');
  await ratio.press('Enter');
  await expect(page.getByTestId('dt-gear-0')).toHaveValue('54'); // 17 × 3.2 = 54.4 → 54
  await expect(page.getByTestId('double-ratio-warning')).toHaveCount(0);
  const text = (await page.getByTestId('gearbox-ratio').innerText()).match(/= ([\d.]+)/)![1]!;
  const fd = page.getByTestId('final-drive');
  await fd.fill(text);
  await fd.press('Enter');
  const warning = page.getByTestId('double-ratio-warning');
  await expect(warning).toBeVisible();
  await warning.getByRole('button', { name: 'Set to 1' }).click();
  await expect(fd).toHaveValue('1');
  await expect(warning).toHaveCount(0);
});

test('an imported example is your own design and can be opened', async ({ page }) => {
  await freshTool(page, 'designs');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export' }).first().click();
  const file = await (await download).path();
  await page.getByRole('button', { name: 'Duplicate' }).first().click();
  await expect(page.locator('.tag.example')).toHaveCount(0); // the copy is not an example
  await page.goto('app/#/designs');
  await page.getByTestId('import-file').setInputFiles(file!);
  await expect(page.getByRole('status')).toContainText('opened it');
  const rows = page.getByTestId('design-row');
  await expect(rows).toHaveCount(3);
  await expect(page.locator('tr.active .tag', { hasText: 'Example' })).toHaveCount(0);
  for (const b of await page.getByTestId('open-design').all()) await expect(b).toBeEnabled();
  // Open the original example, then remove its label
  await rows.first().getByTestId('open-design').click();
  await expect(page).toHaveURL(/#\/drivetrain/);
  await expect(page.locator('.tag.example')).toBeVisible();
  await page.goto('app/#/designs');
  await page.getByTestId('unmark-example').click();
  await expect(page.getByTestId('unmark-example')).toHaveCount(0);
});

test('feedback dialog sends from inside the tool, optionally with the design', async ({ page }) => {
  const sent = await mockFeedback(page);
  await freshTool(page, 'gears');
  await page.getByTestId('feedback-open').click();
  const dialog = page.getByTestId('feedback-dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByTestId('fb-message').fill('Stage 2 pinion bending looks high.');
  await dialog.getByLabel(/Attach my current design/).check();
  await dialog.getByTestId('fb-send').click();
  if (feedbackKeySet) {
    await expect(dialog.getByTestId('fb-status')).toHaveText('Sent. Thank you.');
    const body = sentBody(sent[0]!);
    expect(body.Message).toBe('Stage 2 pinion bending looks high.');
    expect(body['Sent from']).toBe('Tool: #/gears');
    expect(JSON.parse(body['Design JSON']!).stages).toHaveLength(2);
  } else {
    await expect(dialog.getByTestId('fb-mailto')).toHaveAttribute('href', /^mailto:.+@/);
    expect(sent).toHaveLength(0);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('the tour walks through every step, and Skip ends it', async ({ page }) => {
  await freshTool(page, 'drivetrain');
  await expect(page.getByTestId('tour')).toHaveCount(0); // never auto-starts in automation
  await page.getByTestId('tour-start').click();
  const tour = page.getByTestId('tour');
  await expect(tour.getByRole('dialog')).toBeVisible();
  const total = Number((await tour.locator('.tour-count').innerText()).split(' of ')[1]);
  expect(total).toBeGreaterThanOrEqual(8);
  for (let i = 1; i < total; i++) {
    await expect(tour.locator('.tour-count')).toHaveText(`${i} of ${total}`);
    await page.getByTestId('tour-next').click();
  }
  await expect(page.getByTestId('tour-next')).toHaveText('Done');
  await page.getByTestId('tour-next').click();
  await expect(tour).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('margin.tour'))).toBe('done');
  await page.getByTestId('tour-start').click();
  await page.getByTestId('tour-skip').click();
  await expect(page.getByTestId('tour')).toHaveCount(0);
  await page.getByTestId('tour-start').click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('tour')).toHaveCount(0);
});
