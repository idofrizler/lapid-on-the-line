import { test, expect } from '@playwright/test';
import contacts from '../src/contacts.json' with { type: 'json' };
import { pathToFileURL } from 'node:url';
import path from 'node:path';

test.beforeEach(async ({ page }) => {
  await page.goto('/?scoutTheme=light');
});

test('preserves every entry and shows the latest call first', async ({ page }) => {
  await expect(page.locator('.call-card')).toHaveCount(26);
  await expect(page.locator('.call-card').first()).toHaveAttribute('data-contact', '380');
  for (const contact of contacts) {
    await expect(page.locator(`.call-card[data-contact="${contact.id}"]`)).toContainText(contact.country);
  }
  await expect(page.locator('#results-count')).toHaveText('26 מתוך 26 שיחות');
  await expect(page.locator('.marker')).toHaveCount(26);
});

test('date filters synchronize cards, globe highlights and markers', async ({ page }) => {
  await page.locator('[data-day="14"]').click();
  await expect(page.locator('.call-card')).toHaveCount(1);
  await expect(page.locator('.land.contacted')).toHaveCount(1);
  await expect(page.locator('.land.contacted')).toHaveAttribute('data-country', '380');
  await expect(page.locator('.marker:visible')).toHaveCount(1);
  await page.locator('#clear-filters').click();
  await expect(page.locator('.call-card')).toHaveCount(26);
});

test('search combines with dates, supports Latin names and recovers from empty results', async ({ page }) => {
  await page.locator('#search').fill('Penny');
  await expect(page.locator('.call-card')).toHaveCount(1);
  await expect(page.locator('.call-card')).toContainText('אוסטרליה');
  await page.locator('[data-day="10"]').click();
  await expect(page.locator('.call-card')).toHaveCount(0);
  await expect(page.locator('.empty')).toBeVisible();
  await page.locator('[data-clear]').click();
  await expect(page.locator('.call-card')).toHaveCount(26);
  await expect(page.locator('#search')).toHaveValue('');
});

test('detail view preserves summaries, quote and every source link', async ({ page }) => {
  const c = contacts.find((entry) => entry.id === '380');
  await page.locator('.call-card[data-contact="380"]').click();
  const dialog = page.locator('#detail-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('h2')).toHaveText(c.country);
  await expect(dialog.locator('.detail-summary')).toHaveText(c.summary);
  await expect(dialog.locator('blockquote')).toContainText(c.quote);
  for (const [label, url] of c.sources) {
    await expect(dialog.getByRole('link', { name: label, exact: true })).toHaveAttribute('href', url);
  }
  await expect(dialog.locator('[data-next="-1"]')).toBeDisabled();
  await dialog.locator('[data-next="1"]').click();
  await expect(dialog.locator('h2')).not.toHaveText(c.country);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
});

test('distinguishes the press report from a direct post', async ({ page }) => {
  await page.locator('.ticker-item[data-contact="250"]').click();
  const dialog = page.locator('#detail-dialog');
  await expect(dialog.locator('.detail-badges')).toContainText('דיווח תקשורתי');
  await expect(dialog.locator('.detail-badges')).toContainText('מועד הדיווח');
  await expect(dialog.locator('blockquote')).toHaveCount(0);
  await expect(dialog.locator('a[href*="x.com"]')).toHaveCount(0);
  await expect(dialog.locator('.source-link')).toHaveCount(3);
});

test('globe drag, keyboard, zoom, reset and country clicks work', async ({ page }) => {
  const globe = page.locator('#globe');
  const before = await page.locator('#coordinates').textContent();
  const box = await globe.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * .65);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height * .65 + 20, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator('#coordinates')).not.toHaveText(before);
  await expect(page.locator('#detail-dialog')).not.toBeVisible();
  await globe.focus();
  const dragged = await page.locator('#coordinates').textContent();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#coordinates')).not.toHaveText(dragged);
  const originalRadius = Number(await page.locator('#clip-circle').getAttribute('r'));
  await page.locator('#zoom-in').click();
  expect(Number(await page.locator('#clip-circle').getAttribute('r'))).toBeGreaterThan(originalRadius);
  await page.locator('#reset-globe').click();
  expect(Number(await page.locator('#clip-circle').getAttribute('r'))).toBe(originalRadius);
  await expect(page.locator('#coordinates')).toHaveText(before);
  await page.locator('.marker[data-contact="356"]').click();
  await expect(page.locator('#detail-title')).toHaveText('הודו');
});

test('keyboard markers and alternate list view remain functional', async ({ page }) => {
  await page.locator('.marker[data-contact="356"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#detail-title')).toHaveText('הודו');
  await page.keyboard.press('Escape');
  await page.locator('[data-view="list"]').click();
  await expect(page.locator('#cards')).toHaveClass('cards list');
  await page.locator('.call-card[data-contact="840"]').click();
  await expect(page.locator('#detail-title')).toHaveText('ארצות הברית');
});

test('two-finger pinch zooms only the globe and resumes one-finger rotation', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const client = await context.newCDPSession(page);
  await client.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 3 });
  const touch = (type, points) => client.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: points.map(([id, x, y]) => ({ id, x, y })),
  });
  const radius = () => page.locator('#clip-circle').getAttribute('r').then(Number);
  const initialRadius = await radius();
  const coordinates = await page.locator('#coordinates').textContent();
  await touch('touchStart', [[1, 160, 530]]);
  await touch('touchStart', [[1, 160, 530], [2, 220, 530]]);
  await touch('touchMove', [[1, 100, 530], [2, 280, 530]]);
  await expect(page.locator('#zoom-in')).toBeDisabled();
  expect(await radius()).toBeGreaterThan(initialRadius);
  await expect(page.locator('#coordinates')).toHaveText(coordinates);
  expect(await page.evaluate(() => visualViewport.scale)).toBe(1);
  await touch('touchEnd', [[2, 280, 530]]);
  await touch('touchMove', [[1, 125, 530]]);
  await expect(page.locator('#coordinates')).not.toHaveText(coordinates);
  await touch('touchEnd', []);
  await expect(page.locator('#detail-dialog')).not.toBeVisible();
  await page.locator('#reset-globe').click();
  await touch('touchStart', [[1, 100, 530], [2, 280, 530]]);
  await touch('touchMove', [[1, 180, 530], [2, 200, 530]]);
  await expect(page.locator('#zoom-out')).toBeDisabled();
  expect(await radius()).toBeLessThan(initialRadius);
  await touch('touchEnd', []);
  await expect(page.locator('#detail-dialog')).not.toBeVisible();
});

test('cancelled touch gestures do not leave the globe stuck', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const client = await context.newCDPSession(page);
  await client.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ id: 1, x: 160, y: 530 }, { id: 2, x: 220, y: 530 }],
  });
  await client.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await expect(page.locator('#globe')).not.toHaveClass('dragging');
  await expect(page.locator('#detail-dialog')).not.toBeVisible();
  const before = await page.locator('#coordinates').textContent();
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 3, x: 180, y: 530 }] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ id: 3, x: 220, y: 530 }] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page.locator('#coordinates')).not.toHaveText(before);
});

test('mobile defaults to light even on a dark system and retains the theme toggle', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('.top-nav')).not.toContainText('על הפרויקט');
  await expect(page.locator('.hero')).not.toContainText('מישראל, באהבה');
  const globe = await page.locator('.globe-sphere').boundingBox();
  const controls = await page.locator('.globe-controls').boundingBox();
  expect(globe.y).toBeLessThan(440);
  expect(controls.y + controls.height).toBeLessThan(844);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator('#theme-button').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.locator('.call-card').first().click();
  await expect(page.locator('#detail-dialog')).toBeInViewport();
});

test('production file works entirely offline without runtime network requests', async ({ page, context }) => {
  const requests = [];
  page.on('request', (request) => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
  await context.setOffline(true);
  await page.goto(pathToFileURL(path.resolve('dist/index.html')).href + '?scoutTheme=light');
  await expect(page.locator('.call-card')).toHaveCount(26);
  await page.locator('.call-card[data-contact="380"]').click();
  await expect(page.locator('#detail-title')).toHaveText('איטליה');
  expect(requests).toEqual([]);
});
