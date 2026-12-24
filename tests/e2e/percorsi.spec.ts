import { apri, expect, test } from './base';

test('il percorso si sceglie dal titolo e resta scelto', async ({ page }) => {
  await apri(page);
  const uno = page.getByRole('button', { name: 'Duomo e Lungarno' }), due = page.getByRole('button', { name: 'Uffizi e Signoria' });
  await expect(uno).toHaveAttribute('aria-pressed', 'true');
  await due.click();
  await expect(due).toHaveAttribute('aria-pressed', 'true');
  await page.waitForFunction(() => window.permesso.city.ready('uffizi'), null, { timeout: 40_000 });
  // nell'allenamento il primo livello di ogni percorso è aperto, gli altri si aprono arrivandoci
  await page.getByRole('button', { name: 'Allenamento' }).first().click();
  const aperti = await page.evaluate(() => [...document.querySelectorAll('.livelli button')].map((b) => !(b as HTMLButtonElement).disabled));
  expect(aperti).toEqual([true, false, false, false, false, false, true, false, false, true, false, false]);
  // anche su uno schermo piccolo si arriva all'ultimo livello e si può sempre tornare indietro
  const v = page.viewportSize()!;
  await page.setViewportSize(v.width > v.height ? { width: 740, height: 360 } : { width: 360, height: 640 });
  await expect(page.getByRole('button', { name: 'Indietro' })).toBeInViewport({ ratio: 1 });
  const ultimo = page.locator('.livelli button').last();
  await ultimo.scrollIntoViewIfNeeded();
  await expect(ultimo).toBeInViewport({ ratio: 0.9 });
  await page.setViewportSize(v);
  await apri(page);
  await expect(due).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Gioca', exact: true }).click();
  await page.waitForFunction(() => window.permesso.state === 'run' && window.permesso.sim.level.id === 7, null, { timeout: 5000 });
  // i record dei due percorsi non si mescolano
  const r = await page.evaluate(() => { const g = window.permesso; return { qui: g.primato.bestPoints, primo: g.save.bestPoints }; });
  expect(r.qui).toBe(0);
  expect(r.primo).toBe(0);
});
