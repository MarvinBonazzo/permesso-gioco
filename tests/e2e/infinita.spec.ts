/** La corsa infinita: tutti i luoghi in fila, finché si resta vestiti. */
import { apri, expect, giaArrivato, test } from './base';
import type { Page } from '@playwright/test';

interface Punto { stato: string; luogo: string; metri: number; sipario: string; punti: number; vestiti: number }
/**
 * Una partita nuova: il giocatore perfetto corre, e a ognuna di quelle distanze si guarda dove si è. Alla fine, se `sbatte`,
 * con l'ultimo vestito addosso va addosso al primo che trova. Passa tutto in un attimo, senza che il gioco vada avanti da solo nel mezzo.
 */
const corri = (page: Page, seme: number, tappe: number[], { sbatte = false, vestiti = 6 } = {}): Promise<Punto[]> =>
  page.evaluate(([seme, tappe, sbatte, vestiti]) => {
    const g = window.permesso, poll = g.controls.poll, visti: any[] = [], metri = tappe[tappe.length - 1];
    g.start(undefined, seme);
    g.sim.worn = vestiti;
    let corso: unknown = null, bot: any = null;
    g.controls.poll = () => {
      if (corso !== g.course) bot = g.makeBot('perfetto', (corso = g.course), 7);
      if (!sbatte || g.sim.metri < metri) return bot.think(g.sim);
      g.sim.worn = Math.min(g.sim.worn, 1);
      const chi = g.sim.tourists.filter((t: any) => t.s > g.sim.s).sort((a: any, b: any) => a.s - b.s)[0];
      return { target: chi ? chi.x : g.sim.x, dir: 0 };
    };
    for (let i = 0; i < 40000 && g.state === 'run' && (sbatte || visti.length < tappe.length); i++) {
      g.tick(1 / 60, false);
      if (g.sim.metri >= tappe[visti.length]) visti.push({ stato: g.state, luogo: g.view.mondo, metri: Math.floor(g.sim.metri), sipario: g.canvas.style.clipPath, punti: g.sim.points, vestiti: g.sim.worn });
    }
    g.controls.poll = poll;
    if (sbatte) for (let i = 0; i < 90; i++) g.tick(1 / 60, false);
    return visti;
  }, [seme, tappe, sbatte, vestiti] as const);
const luogo = (page: Page) => expect.poll(() => page.evaluate(() => [window.permesso.view.mondo, window.permesso.canvas.style.clipPath]));
/** qui la partita passa in un attimo: i luoghi devono essere già arrivati, sennò il gioco si ferma ad aspettarli */
const luoghi = (page: Page, quali: string[]): Promise<void> => page.evaluate(async (quali) => { for (const w of quali) await window.permesso.city.load(w); }, quali);

test('si apre dopo il primo percorso, e passa da un luogo all’altro coi vestiti e i punti di prima', async ({ page }) => {
  await apri(page);
  const bottone = page.locator('.titolo').getByRole('button', { name: 'Corsa infinita' });
  await expect(bottone).toBeHidden();
  await giaArrivato(page);
  await page.evaluate(() => localStorage.removeItem('permesso.v1'));
  await apri(page);
  await expect(bottone).toBeVisible();
  await expect(bottone).toBeInViewport({ ratio: 1 });
  await expect(bottone).toContainText('Nuovo!');
  await bottone.click();
  await expect(bottone).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Gioca', exact: true }).click();
  await page.waitForFunction(() => window.permesso.state === 'run');
  await expect(page.locator('.metri span')).toHaveText('di corsa');
  await luoghi(page, ['lungarno', 'uffizi']);
  const [prima, passaggio, poi] = await corri(page, 7, [560, 598.5, 640], { vestiti: 4 });
  expect(prima).toMatchObject({ stato: 'run', luogo: 'lungarno', sipario: '' });
  expect(passaggio.sipario).toMatch(/^circle\(/);
  expect(poi).toMatchObject({ stato: 'run', luogo: 'uffizi', sipario: '' });
  expect(poi.vestiti).toBeGreaterThanOrEqual(prima.vestiti);
  expect(poi.punti).toBeGreaterThan(prima.punti);
  await page.waitForFunction(() => window.permesso.sim.metri > 645); // e si corre davvero
  // dalla pausa si ricomincia da capo: primo metro, via dei Servi, tutti i vestiti
  await page.getByRole('button', { name: 'Pausa' }).click();
  await page.getByRole('button', { name: 'Ricomincia da capo' }).click();
  await page.waitForFunction(() => window.permesso.state === 'run' && window.permesso.sim.metri < 10, null, { timeout: 2000 });
  await luogo(page).toEqual(['servi', '']);
  expect(await page.evaluate(() => window.permesso.sim.worn)).toBe(6);
});

test('in fondo a Ponte Vecchio non c’è un arrivo: si va avanti, e quando si perde contano i metri fatti', async ({ page }) => {
  await giaArrivato(page);
  await apri(page, 'percorso=infinita');
  await luoghi(page, ['lungarno', 'uffizi', 'ponte', 'inferno']);
  // dopo l'Inferno si torna in via dei Servi, al secondo giro
  const visti = await corri(page, 33, [300, 700, 1200, 1660, 2260, 2300], { sbatte: true });
  expect(visti.map((v) => v.luogo)).toEqual(['lungarno', 'uffizi', 'ponte', 'inferno', 'servi', 'servi']);
  expect(visti.every((v) => v.stato === 'run' && v.sipario === '')).toBe(true);
  await expect(page.locator('.cartello')).toContainText('Giro 2');
  expect(await page.evaluate(() => window.permesso.state)).toBe('lost');
  const m = await page.evaluate(() => Math.floor(window.permesso.sim.metri));
  expect(m).toBeGreaterThan(2299);
  await expect(page.locator('.perso .sotto')).toContainText(`${String(m).replace(/(\d)(\d{3})$/, '$1.$2')} metri`);
  await expect(page.locator('.perso .sotto')).toContainText('Record!');
  // "Riprova" riparte da capo, subito
  await page.getByRole('button', { name: 'Riprova' }).click();
  await page.waitForFunction(() => window.permesso.state === 'run' && window.permesso.sim.metri < 10, null, { timeout: 1500 });
  await luogo(page).toEqual(['servi', '']);
  await page.evaluate(() => window.permesso.home());
  await expect(page.locator('.titolo .record')).toContainText(`${String(m).replace(/(\d)(\d{3})$/, '$1.$2')} metri`);
});

test('se il luogo dopo non è ancora arrivato si aspetta a sipario chiuso, poi si riparte', async ({ page }) => {
  let libera = (): void => {};
  const via = new Promise<void>((ok) => (libera = ok));
  await page.route('**/citta/uffizi/**', async (r) => { await via; await r.continue(); });
  await giaArrivato(page);
  await apri(page, 'percorso=infinita');
  await luoghi(page, ['lungarno']);
  const fermi = await page.evaluate(() => {
    const g = window.permesso;
    g.start(undefined, 12);
    const bot = g.makeBot('perfetto', g.course, 12), poll = g.controls.poll;
    g.controls.poll = () => bot.think(g.sim);
    for (let i = 0; i < 20000 && g.sim.metri < 599.99; i++) g.tick(1 / 60, false);
    for (let i = 0; i < 120; i++) g.tick(1 / 60, false);
    g.controls.poll = poll;
    return { stato: g.state, luogo: g.view.mondo, metri: g.sim.metri, vestiti: g.sim.worn };
  });
  expect(fermi).toMatchObject({ stato: 'run', luogo: 'lungarno', vestiti: 6 });
  expect(Math.round(fermi.metri)).toBe(600);
  const avviso = page.getByText('Un attimo: si cambia strada…');
  await expect(avviso).toBeVisible();
  libera();
  await page.waitForFunction(() => window.permesso.view.mondo === 'uffizi', null, { timeout: 60_000 }); // caricare un luogo intero può volerci un po'
  await luogo(page).toEqual(['uffizi', '']);
  await expect(avviso).toBeHidden();
  await page.waitForFunction(() => window.permesso.sim.metri > 602);
});
