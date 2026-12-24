import { apri, expect, giaArrivato, test, vinci } from './base';

test('all’inizio c’è un percorso solo: arrivando in fondo si aprono gli altri', async ({ page }) => {
  await apri(page);
  const scelte = page.locator('.titolo .percorsi button'), invito = page.getByText('s’apron altri due percorsi');
  await expect(invito).toBeVisible();
  for (const b of await scelte.all()) await expect(b).toBeHidden();
  // neanche allenamento e classifica parlano degli altri
  await page.getByRole('button', { name: 'Allenamento' }).first().click();
  await expect(page.locator('.livelli button')).toHaveCount(6);
  await page.locator('.pannello.on').getByRole('button', { name: 'Indietro' }).click();
  // chi aveva scelto un percorso che ora è chiuso riparte dal primo
  await page.evaluate(() => { const g = window.permesso; localStorage.setItem('permesso.v1', JSON.stringify({ ...g.save, percorso: 'ponte' })); });
  await apri(page);
  expect(await page.evaluate(() => window.permesso.percorso)).toBe('duomo');
  await expect(invito).toBeVisible();

  await vinci(page, 11);
  await expect(page.getByText('Si son aperti altri due percorsi!')).toBeVisible();
  const avanti = page.getByRole('button', { name: 'Avanti' });
  await expect(avanti).toContainText('Uffizi e Signoria');
  await page.evaluate(() => window.permesso.home());
  await expect(invito).toBeHidden();
  for (const b of await scelte.all()) await expect(b).toBeVisible();

  // la seconda volta non è più una notizia, e domani è ancora tutto aperto
  await vinci(page, 12);
  await expect(avanti).toBeVisible();
  await expect(page.getByText('Si son aperti altri due percorsi!')).toBeHidden();
  await apri(page);
  for (const b of await scelte.all()) await expect(b).toBeVisible();
});

test('il percorso si sceglie dal titolo e resta scelto', async ({ page }) => {
  await giaArrivato(page);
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
