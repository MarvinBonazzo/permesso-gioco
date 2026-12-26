import { apri, expect, giaArrivato, test, vinci } from './base';
import { frameAt } from '../../src/render/path';
import { LANE_HALF } from '../../src/game/levels';

test('all’inizio c’è un percorso solo: arrivando in fondo si aprono gli Uffizi, e dopo gli Uffizi Ponte Vecchio', async ({ page }) => {
  await apri(page);
  const scelte = page.locator('.titolo .percorsi button:not(.segreto)'), segreto = page.locator('.titolo .percorsi button.segreto'), titolo = page.locator('.titolo'), sorpresa = /s’apron|sblocc|altri/i;
  // che poi se ne aprano altri non lo dice nessuno: è una sorpresa
  await expect(titolo).toBeVisible();
  await expect(titolo).not.toContainText(sorpresa);
  for (const b of await scelte.all()) await expect(b).toBeHidden();
  // neanche allenamento e classifica parlano degli altri
  await page.getByRole('button', { name: 'Allenamento' }).first().click();
  await expect(page.locator('.livelli button')).toHaveCount(6);
  await page.locator('.pannello.on').getByRole('button', { name: 'Indietro' }).click();
  // chi aveva scelto un percorso che ora è chiuso riparte dal primo
  await page.evaluate(() => { const g = window.permesso; localStorage.setItem('permesso.v1', JSON.stringify({ ...g.save, percorso: 'ponte' })); });
  await apri(page);
  expect(await page.evaluate(() => window.permesso.percorso)).toBe('duomo');
  await expect(titolo).not.toContainText(sorpresa);

  // finita la festa, una schermata apposta fa vedere quali livelli si sono aperti: per ora gli Uffizi e la corsa infinita
  await vinci(page, 11, { continua: false });
  const notizia = page.getByRole('heading', { name: 'Livelli sbloccati!' }), novita = page.locator('.nuovi .nuovo:visible'), continua = page.locator('.aperti').getByRole('button', { name: 'Continua' });
  const infinita = page.locator('.aperti .anche'), uffizi = scelte.filter({ hasText: 'Uffizi e Signoria' }), ponte = scelte.filter({ hasText: 'Ponte Vecchio' }), corsa = scelte.filter({ hasText: 'Corsa infinita' });
  const aperto = async (nome: string, livelli: string): Promise<void> => {
    await expect(notizia).toBeVisible();
    await expect(novita).toHaveCount(1);
    await expect(novita).toContainText(nome);
    await expect(novita).toContainText(livelli);
    expect(await novita.locator('img').evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth))).toBe(600);
    await expect(continua).toBeInViewport({ ratio: 1 });
  };
  await aperto('Uffizi e Signoria', 'Livelli 7-9');
  await expect(infinita).toBeVisible();
  await continua.click();
  await expect(notizia).toBeHidden();
  await expect(page.locator('.vinto .scheda')).toBeVisible();
  await page.evaluate(() => window.permesso.home());
  for (const b of [uffizi, corsa]) await expect(b).toBeVisible();
  // di Ponte Vecchio non si parla ancora, neanche in allenamento
  await expect(ponte).toBeHidden();
  await expect(page.locator('.percorsi .etichetta:visible')).toHaveCount(2); // "Nuovo!" finché non si provano
  await page.getByRole('button', { name: 'Allenamento' }).first().click();
  await expect(page.locator('.livelli button')).toHaveCount(9);
  await page.locator('.pannello.on').getByRole('button', { name: 'Indietro' }).click();

  // la seconda volta non è più una notizia, e domani è ancora aperto
  await vinci(page, 12, { continua: false });
  await expect(page.locator('.vinto .scheda')).toBeVisible();
  await expect(notizia).toBeHidden();
  await apri(page);
  await expect(uffizi).toBeVisible();
  await expect(ponte).toBeHidden();

  // finiti gli Uffizi compare Ponte Vecchio, e ci si può andare subito
  await uffizi.click();
  await page.waitForFunction(() => window.permesso.city.ready('uffizi') && window.permesso.view.mondo === 'uffizi', null, { timeout: 60_000 });
  await vinci(page, null, { continua: false }); // come una persona: qui si guarda anche la domanda del nome
  await aperto('Ponte Vecchio', 'Livelli 10-12');
  await expect(infinita).toBeHidden();
  await continua.click();
  await page.locator('.vinto').getByRole('button', { name: 'Salta' }).click();
  await expect(page.locator('.pannello.on').getByRole('button', { name: /Avanti/ })).toContainText('Ponte Vecchio');
  await page.evaluate(() => window.permesso.home());
  for (const b of await scelte.all()) await expect(b).toBeVisible();
  await expect(segreto).toBeHidden();
});

test('il percorso segreto: nessuno ne parla finché non si batte l’ultimo, poi si apre la botola', async ({ page }) => {
  await giaArrivato(page);
  await apri(page);
  const bottone = page.locator('.titolo .percorsi button.segreto'), inferno = /inferno/i;
  const parla = (): Promise<string> => page.evaluate(() => document.body.innerText);
  await expect(bottone).toBeHidden();
  expect(await parla()).not.toMatch(inferno);
  await page.getByRole('button', { name: 'Allenamento' }).first().click();
  await expect(page.locator('.livelli button')).toHaveCount(12);
  expect(await parla()).not.toMatch(inferno);
  await page.locator('.pannello.on').getByRole('button', { name: 'Indietro' }).click();
  await page.getByRole('button', { name: 'Crediti' }).first().click();
  expect(await parla()).not.toMatch(inferno);
  await page.locator('.pannello.on').getByRole('button', { name: 'Indietro' }).click();

  // si batte Ponte Vecchio
  await page.getByRole('button', { name: 'Ponte Vecchio' }).click();
  await page.waitForFunction(() => window.permesso.city.ready('ponte') && window.permesso.view.mondo === 'ponte', null, { timeout: 40_000 });
  await vinci(page, 21, { continua: false });
  const notizia = page.getByRole('heading', { name: 'aperta una botola' }), continua = page.locator('.botola').getByRole('button');
  await expect(notizia).toBeVisible();
  await expect(page.locator('.botola')).toContainText(inferno);
  await expect(continua).toBeInViewport({ ratio: 1 });
  await continua.click();
  await expect(page.locator('.vinto .scheda')).toBeVisible();
  // e domani c'è ancora, senza ridirlo
  await apri(page);
  await expect(notizia).toBeHidden();
  await expect(bottone).toBeVisible();
  await expect(bottone).toBeInViewport({ ratio: 1 });
  for (const n of ['Gioca', 'Crediti']) await expect(page.locator('.titolo').getByRole('button', { name: n, exact: true })).toBeInViewport({ ratio: 1 });
  await bottone.click();
  await page.waitForFunction(() => window.permesso.city.ready('inferno') && window.permesso.view.mondo === 'inferno', null, { timeout: 60_000 });

  // si gioca fino in fondo, e alla fine si rivedono le stelle
  await vinci(page, 22, { secondi: 2, continua: false });
  await expect(page.locator('.festa')).toContainText('riveder le stelle');
  await page.evaluate(() => { for (let i = 0; i < 300; i++) window.permesso.tick(1 / 60, false); });
  await expect(page.locator('.vinto .scheda')).toBeVisible();
  await expect(notizia).toBeHidden();
});

test('chi aveva già battuto l’ultimo percorso trova la botola aprendo il gioco', async ({ page }) => {
  await giaArrivato(page);
  await page.addInitScript(() => {
    try {
      const s = JSON.parse(localStorage.getItem('permesso.v1') ?? '{}');
      if (!s.altri?.ponte) localStorage.setItem('permesso.v1', JSON.stringify({ ...s, altri: { ...s.altri, ponte: { bestPoints: 9, bestWorn: 1, bestMeters: 500, wins: 1, games: 30, reached: 12 } } }));
    } catch { /* memoria negata */ }
  });
  await page.goto('./');
  const continua = page.locator('.botola').getByRole('button');
  await expect(continua).toBeVisible({ timeout: 40_000 });
  await continua.click();
  await expect(page.locator('.titolo .percorsi button.segreto')).toBeVisible();
  expect(await page.evaluate(() => window.permesso.state)).toBe('title');
});

test('più vestiti restano, più grande è la festa', async ({ page }) => {
  await giaArrivato(page);
  await apri(page);
  const visti: { grido: string; particelle: number; raggi: boolean; vestiti: number; visibile: boolean }[] = [];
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
      // si guarda qui dentro, a festa in corso: con un vestito solo dura meno di tre secondi, poi arriva la scheda
      const f = document.querySelector('.festa')!;
      return { visibile: getComputedStyle(f).visibility === 'visible' && getComputedStyle(f).display !== 'none', vestiti: f.querySelectorAll('.vestiti i:not(.via)').length, grido: f.querySelector('h1')!.textContent!, particelle: volate, raggi: getComputedStyle(f.querySelector('.raggi')!).display !== 'none' };
    }, addosso));
    expect(visti.at(-1)).toMatchObject({ visibile: true, vestiti: addosso });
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

test('le transenne degli Uffizi seguono la strada anche se il luogo si carica mentre è scelto un altro percorso', async ({ page }) => {
  await giaArrivato(page, true);
  await apri(page, 'percorso=ponte');
  await page.locator('[data-id=percorso-signoria]').click();
  await page.waitForFunction(() => window.permesso.city.ready('uffizi') && window.permesso.state === 'title', null, { timeout: 60_000 });
  const perni: number[] = await page.evaluate(() => {
    const v: number[] = [];
    window.permesso.view.scene.traverse((o: any) => { const a = o.geometry?.getAttribute('aPerno'); if (a) for (let i = 0; i < a.count; i += 5) v.push(a.getX(i), a.getY(i)); });
    return v;
  });
  const strada = Array.from({ length: 1040 }, (_, i) => frameAt(i / 2 - 10, undefined, 'signoria'));
  let vicina = 99, lontana = 0;
  for (let i = 0; i < perni.length; i += 2) {
    const d = Math.min(...strada.map((f) => Math.hypot(f.x - perni[i], f.z - perni[i + 1])));
    vicina = Math.min(vicina, d);
    lontana = Math.max(lontana, d);
  }
  expect(perni.length).toBeGreaterThan(400);
  expect(vicina, 'nessuna in mezzo alla corsia').toBeGreaterThan(LANE_HALF + 0.2);
  expect(lontana, 'nessuna fuori posto').toBeLessThan(LANE_HALF + 0.4);
});
