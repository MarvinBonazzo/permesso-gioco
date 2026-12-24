/** La pausa: si riprende da dove si era, oppure si ricomincia da capo. */
import { apri, expect, test } from './base';

test('dalla pausa si ricomincia da capo, con tutti i vestiti', async ({ page }) => {
  await apri(page);
  await page.getByRole('button', { name: 'Gioca', exact: true }).click();
  await page.waitForFunction(() => window.permesso.state === 'run' && window.permesso.sim.s > 8);
  await page.evaluate(() => { window.permesso.sim.worn = 3; window.permesso.ui.setWorn(3); });
  await page.getByRole('button', { name: 'Pausa' }).click();
  const tasti = page.locator('.schermo:visible .fila').getByRole('button');
  for (const b of await tasti.all()) await expect(b).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: 'Ricomincia da capo' }).click();
  await page.waitForFunction(() => window.permesso.state === 'run' && window.permesso.sim.s < 5, null, { timeout: 1000 });
  expect(await page.evaluate(() => ({ v: window.permesso.sim.worn, punti: window.permesso.sim.points, livello: window.permesso.sim.level.id }))).toEqual({ v: 6, punti: 0, livello: 1 });
  await page.waitForFunction(() => window.permesso.sim.s > 7, null, { timeout: 20_000 }); // e si corre davvero
});

test('in allenamento riparte lo stesso livello', async ({ page }) => {
  await apri(page, 'tutto');
  await page.evaluate(() => window.permesso.start(8));
  await page.waitForFunction(() => window.permesso.sim.s > window.permesso.sim.startS + 6);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Ricomincia da capo' }).click();
  await page.waitForFunction(() => window.permesso.state === 'run' && window.permesso.sim.s < window.permesso.sim.startS + 5, null, { timeout: 1000 });
  expect(await page.evaluate(() => [window.permesso.training, window.permesso.sim.level.id])).toEqual([8, 8]);
});
