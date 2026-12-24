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

  // finita la festa, una schermata apposta fa vedere quali livelli si sono aperti
  await vinci(page, 11, { continua: false });
  const notizia = page.getByRole('heading', { name: 'Livelli sbloccati!' }), novita = page.locator('.nuovi .nuovo'), continua = page.getByRole('button', { name: 'Continua' });
  await expect(notizia).toBeVisible();
  await expect(novita).toHaveCount(2);
  await expect(novita.nth(0)).toContainText('Uffizi e Signoria');
  await expect(novita.nth(0)).toContainText('Livelli 7-9');
  await expect(novita.nth(1)).toContainText('Ponte Vecchio');
  await expect(novita.nth(1)).toContainText('Livelli 10-12');
  for (const f of await novita.locator('img').all()) expect(await f.evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth))).toBe(600);
  await expect(continua).toBeInViewport({ ratio: 1 });
  await continua.click();
  await expect(notizia).toBeHidden();
  await expect(page.locator('.vinto .scheda')).toBeVisible();
  await page.evaluate(() => window.permesso.home());
  await expect(invito).toBeHidden();
  for (const b of await scelte.all()) await expect(b).toBeVisible();
  await expect(page.locator('.percorsi .etichetta')).toHaveCount(2); // "Nuovo!" finché non si provano

  // la seconda volta non è più una notizia, e domani è ancora tutto aperto
  await vinci(page, 12, { continua: false });
  await expect(page.locator('.vinto .scheda')).toBeVisible();
  await expect(notizia).toBeHidden();
  await apri(page);
  for (const b of await scelte.all()) await expect(b).toBeVisible();
});

test('più vestiti restano, più grande è la festa', async ({ page }) => {
  await giaArrivato(page);
  await apri(page);
  const visti: { grido: string; particelle: number; raggi: boolean }[] = [];
  for (const addosso of [6, 4, 1]) {
    await page.waitForFunction(() => window.permesso.city.ready('lungarno'), null, { timeout: 40_000 });
    visti.push(await page.evaluate((addosso) => {
      const g = window.permesso, poll = g.controls.poll;
      g.start(undefined, 31);
      const bot = g.makeBot('perfetto', g.course, 31);
      g.controls.poll = () => bot.think(g.sim);
      for (let i = 0; i < 20000 && g.state === 'run'; i++) {
        if (addosso < 6 && g.sim.s > 585) { g.sim.worn = addosso; g.sim.hits = 6 - addosso; }
        g.tick(1 / 60, false);
      }
      g.controls.poll = poll;
      let volate = 0; // coriandoli e scintille in aria, sommati per tutta la festa
      for (let i = 0; i < 150; i++) { g.tick(1 / 60, false); volate += g.view.fx.vive; }
      const f = document.querySelector('.festa')!;
      return { grido: f.querySelector('h1')!.textContent!, particelle: volate, raggi: getComputedStyle(f.querySelector('.raggi')!).display !== 'none' };
    }, addosso));
    await expect(page.locator('.festa')).toBeVisible();
    expect(await page.locator('.festa .vestiti i:not(.via)').count()).toBe(addosso);
  }
  expect(visti.map((v) => v.grido)).toEqual(['Imprendibile!', 'Bravo davvero!', 'Per un soffio!']);
  expect(visti.map((v) => v.raggi)).toEqual([true, false, false]);
  // coriandoli lanciati a caso: di solito più del doppio, ma la quantità cambia molto da una festa all'altra
  expect(visti[0].particelle).toBeGreaterThan(visti[1].particelle);
  expect(visti[1].particelle).toBeGreaterThan(visti[2].particelle);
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
