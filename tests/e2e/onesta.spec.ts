/** Il gioco come lo vede chi gioca davvero: il motore non si tocca da fuori e i gesti fabbricati da un programma non valgono. */
import { expect, test } from './base';

test('fuori dalle prove il motore è chiuso e i tasti finti non fanno niente', async ({ page }) => {
  await page.routeWebSocket(/.*/, (ws) => { void ws.close(); }); // qui si crede in un browser qualunque: gli archivi veri non si devono toccare
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
  await page.goto('./?mute=1&bot=perfetto');
  const gioca = page.getByRole('button', { name: 'Gioca', exact: true }), metri = page.locator('.metri b');
  await expect(gioca).toBeVisible({ timeout: 40_000 }); // `?bot=` non parte da solo
  expect(await page.evaluate(() => 'permesso' in window)).toBe(false);
  await page.evaluate(() => { for (const code of ['Enter', 'Space']) dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); });
  await page.waitForTimeout(600);
  await expect(gioca).toBeVisible();
  // un tasto vero invece fa partire la corsa
  await page.keyboard.press('Enter');
  await expect(gioca).toBeHidden();
  const prima = parseInt(await metri.innerText(), 10);
  await expect.poll(async () => parseInt(await metri.innerText(), 10)).toBeLessThan(prima - 5);
});
