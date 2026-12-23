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
        return { target: x, dir: 0, side: false, dash: false, brake: false };
      },
    };
  });
}
