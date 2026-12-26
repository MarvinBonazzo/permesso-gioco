import { test as nudo, expect, type Page } from '@playwright/test';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Gioco = any;
declare global {
  interface Window {
    permesso: Gioco;
  }
}

/** Ogni test fallisce se nella console compare un errore o un avviso. */
export const test = nudo.extend<{ errori: string[] }>({
  errori: [
    async ({ page }, use) => {
      const errori: string[] = [];
      page.on('console', (m) => {
        if (m.type() === 'error' || m.type() === 'warning') errori.push(`[${m.type()}] ${m.text().slice(0, 300)}`);
      });
      page.on('pageerror', (e) => errori.push(`[pagina] ${e.message}`));
      await use(errori);
      expect(errori, 'console pulita').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export async function apri(page: Page, query = ''): Promise<void> {
  await page.goto(`./?mute=1${query ? '&' + query : ''}`);
  await page.waitForFunction(() => ['title', 'run'].includes(window.permesso?.state), null, { timeout: 40_000 });
}
export const stato = (page: Page): Promise<string> => page.evaluate(() => window.permesso.state as string);

/** Una partita vera vinta: le dita le muove il giocatore perfetto, ma per il gioco è una persona. Passata la festa finisce sulla scheda dell'arrivo
 * (o prima sui percorsi appena aperti, se `continua` è falso). Senza seme gioca come una persona su una strada qualunque, così la partita può andare
 * in classifica: può anche perdere, e allora si riprova. */
export async function vinci(page: Page, seme: number | null, { secondi = 5, continua = true } = {}): Promise<void> {
  // tutta la partita passa in un attimo: il secondo luogo dev'essere già arrivato, sennò il gioco si ferma ad aspettarlo
  await page.waitForFunction(() => window.permesso.city.ready(({ duomo: 'lungarno', signoria: 'uffizi', ponte: 'ponte', inferno: 'inferno' } as Record<string, string>)[window.permesso.percorso]), null, { timeout: 60_000 });
  await page.evaluate(([seme, secondi]) => {
    const g = window.permesso, poll = g.controls.poll;
    for (let volte = 0; volte < 8 && (!volte || g.state !== 'won'); volte++) {
      g.start(undefined, seme ?? undefined);
      const bot = g.makeBot(seme === null ? 'bravo' : 'perfetto', g.course, g.seed);
      g.controls.poll = () => bot.think(g.sim);
      for (let i = 0; i < 20000 && g.state === 'run'; i++) g.tick(1 / 60, false);
    }
    g.controls.poll = poll;
    for (let i = 0; i < secondi * 60; i++) g.tick(1 / 60, false);
  }, [seme, secondi] as const);
  expect(await stato(page)).toBe('won');
  const sbloccati = page.getByRole('button', { name: 'Continua' });
  if (continua && (await sbloccati.isVisible())) await sbloccati.click();
}
/** Chi ha già finito il primo percorso e gli Uffizi: è tutto aperto fino a Ponte Vecchio. Con `tutti` ha battuto anche quello e la botola l'ha già vista. */
export async function giaArrivato(page: Page, tutti = false): Promise<void> {
  await page.addInitScript((tutti) => {
    if (localStorage.getItem('permesso.v1')) return;
    const signoria = { bestPoints: 0, bestWorn: 0, bestMeters: 500, wins: 1, games: 1, reached: 7 }, ponte = { bestPoints: 9, bestWorn: 1, bestMeters: 500, wins: 1, games: 30, reached: 12 };
    localStorage.setItem('permesso.v1', JSON.stringify({ wins: 1, games: 1, bestMeters: 600, regole: 2, ...(tutti ? { botola: true, altri: { signoria, ponte } } : { altri: { signoria } }) }));
  }, tutti);
}

/** Un giocatore che va a sbattere apposta contro tutti. */
export async function vaiASbattere(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.permesso.bot = {
      think: (sim: any) => {
        let x: number | null = null, d = 1e9;
        for (const t of sim.tourists) {
          const q = t.s - sim.s;
          if (q > 0 && q < d) { d = q; x = t.x; }
        }
        return { target: x, dir: 0 };
      },
    };
  });
}
