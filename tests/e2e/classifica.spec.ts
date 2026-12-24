/** La classifica, con un archivio finto al posto di quelli veri: nelle prove non si scrive mai niente in giro. */
import { hashes, schnorr } from '@noble/secp256k1';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import type { Page, WebSocketRoute } from '@playwright/test';
import { chiaveNome, etichetta, scheda, scriviVoce } from '../../src/classifica/regole';
import { expect, test } from './base';

hashes.sha256 = sha256;
type Msg = { id: string; pubkey: string; created_at: number; kind: number; tags: string[][]; content: string; sig: string };
const FINTO = 'wss://archivio.finto.test/';
let n = 0;
/** un altro telefono, con la sua chiave, che ha già giocato */
function altro(nome: string, punti: number, o: { metri?: number; vestiti?: number; storto?: boolean } = {}): Msg {
  const chiave = new Uint8Array(32).fill(++n);
  const m = {
    pubkey: bytesToHex(schnorr.getPublicKey(chiave)), created_at: 1_700_000_000 + n, kind: 30078,
    tags: [['d', scheda('duomo')], ['t', etichetta('duomo')], ['n', `permesso-gioco:${chiaveNome(nome)}`]],
    content: scriviVoce(nome, { punti, metri: o.metri ?? 400, vestiti: o.vestiti ?? 0, tempo: 90, tel: true }),
  };
  const id = sha256(utf8ToBytes(JSON.stringify([0, m.pubkey, m.created_at, m.kind, m.tags, m.content])));
  const sig = bytesToHex(schnorr.sign(id, chiave));
  return { ...m, id: bytesToHex(id), sig: o.storto ? sig.replace(/^../, (x) => (x === '00' ? '11' : '00')) : sig };
}
/** archivio finto: tiene i messaggi in memoria e risponde come quelli veri */
async function archivio(page: Page, dentro: Msg[]): Promise<void> {
  await page.routeWebSocket(FINTO, (ws: WebSocketRoute) => {
    ws.onMessage((t) => {
      const d = JSON.parse(String(t)) as [string, any, any];
      if (d[0] === 'REQ') {
        const f = d[2] as Record<string, string[]>;
        for (const m of dentro) if (Object.keys(f).filter((k) => k[0] === '#').every((k) => m.tags.some((x) => x[0] === k[1] && f[k].includes(x[1])))) ws.send(JSON.stringify(['EVENT', d[1], m]));
        ws.send(JSON.stringify(['EOSE', d[1]]));
      } else if (d[0] === 'EVENT') {
        const m = d[1] as Msg, i = dentro.findIndex((x) => x.pubkey === m.pubkey && x.tags[0][1] === m.tags[0][1]);
        if (i >= 0) dentro.splice(i, 1);
        dentro.push(m);
        ws.send(JSON.stringify(['OK', m.id, true, '']));
      }
    });
  });
}
const vai = async (page: Page): Promise<void> => {
  await page.goto(`?mute&archivio=${encodeURIComponent(FINTO)}`);
  await page.waitForFunction(() => window.permesso?.state === 'title', null, { timeout: 40_000 });
};
/** Una partita vera, persa: nessuno guida, si va dritti addosso alla gente. */
const perdi = async (page: Page, seme: number): Promise<{ punti: number; metri: number }> => {
  await page.evaluate((s) => {
    const g = window.permesso;
    g.start(undefined, s);
    for (let i = 0; i < 9000 && g.state === 'run'; i++) g.tick(1 / 60, false);
    for (let i = 0; i < 90; i++) g.tick(1 / 60, false);
  }, seme);
  expect(await page.evaluate(() => window.permesso.state)).toBe('lost');
  return page.evaluate(() => ({ punti: window.permesso.score(), metri: Math.floor(window.permesso.sim.s) }));
};

test('ci si mette in classifica col proprio nome, e il nome resta quello', async ({ page }) => {
  const dentro = [
    altro('Nora', 43200, { metri: 600, vestiti: 4 }), altro('Beppe', 9100, { metri: 370 }), altro('Imbroglione', 999000, { metri: 600, vestiti: 6 }), altro('Falso', 40000, { metri: 600, vestiti: 6, storto: true }),
    altro('<b>io</b>', 8000), altro('nora', 60, { metri: 4 }),
  ];
  await archivio(page, dentro);
  await vai(page);

  // prima di giocare: la classifica si guarda e basta
  await page.getByRole('button', { name: 'Classifica' }).first().click();
  const righe = page.locator('.classifica .lista li');
  await expect(righe).toHaveCount(3);
  await expect(righe.nth(0)).toContainText('Nora');
  await expect(righe.nth(0)).toContainText('43.200');
  await expect(righe.nth(0)).toContainText('arrivato con 4 vestiti');
  await expect(righe.nth(1)).toContainText('Beppe');
  await expect(righe.nth(2)).toContainText('nora ·'); // un altro telefono con lo stesso nome si riconosce
  await expect(page.locator('.classifica form')).toHaveCount(0);
  await expect(page.getByText('Fai una partita')).toBeVisible();
  await page.locator('.classifica').getByRole('button', { name: 'Indietro' }).click();
  await expect(page.getByRole('button', { name: 'Gioca', exact: true })).toBeVisible();

  // dopo una partita: nome sbagliato, nome preso, nome buono
  const mia = await perdi(page, 4242);
  await page.getByRole('button', { name: 'Mettiti in classifica' }).click();
  const campo = page.getByLabel('Icché tu ti chiami?'), manda = page.locator('.classifica form .bottone');
  await campo.fill('C4zz0ne');
  await manda.click();
  await expect(page.getByText('Codesto nome un si può')).toBeVisible();
  await campo.fill('BEPPE');
  await manda.click();
  await expect(page.getByText('l’ha già preso un altro')).toBeVisible();
  await campo.fill('Gosto 77');
  await campo.press('Enter');
  const io = page.locator('.classifica .lista .mia');
  await expect(io).toContainText('Gosto 77');
  await expect(io).toContainText(`${mia.metri} metri`);
  await expect(page.locator('.classifica form')).toHaveCount(0);
  await expect(page.locator('.classifica .io')).toContainText(/Gosto 77: \d° su 4/);
  expect(dentro.filter((m) => m.content.includes('Gosto 77'))).toHaveLength(1);

  // "Indietro" riporta alla scena di prima, con "Riprova" pronto
  await page.locator('.classifica').getByRole('button', { name: 'Indietro' }).click();
  await expect(page.getByRole('button', { name: 'Riprova' })).toBeVisible();

  // si torna un altro giorno: stesso telefono, stesso nome, nessuna domanda
  await vai(page);
  await page.getByRole('button', { name: 'Classifica' }).first().click();
  await expect(io).toContainText('Gosto 77');
  await expect(page.locator('.classifica form')).toHaveCount(0);
  // anche se il browser ha buttato via metà della memoria
  await page.evaluate(() => localStorage.removeItem('permesso.io'));
  await vai(page);
  await page.getByRole('button', { name: 'Classifica' }).first().click();
  await expect(io).toContainText('Gosto 77');

  // l'archivio perde la scheda: il telefono la rimette
  dentro.splice(dentro.findIndex((m) => m.content.includes('Gosto 77')), 1);
  await vai(page);
  await page.getByRole('button', { name: 'Classifica' }).first().click();
  await expect(io).toContainText('Gosto 77');
  await expect.poll(() => dentro.filter((m) => m.content.includes('Gosto 77')).length).toBe(1);

  // una partita migliore va in classifica da sola, e il bottone dice a che posto
  await page.locator('.classifica').getByRole('button', { name: 'Indietro' }).click();
  await page.evaluate(() => { window.permesso.save.migliore!.punti = 1; });
  await perdi(page, 4243);
  await page.evaluate(() => { for (let i = 0; i < 90; i++) window.permesso.tick(1 / 60, false); });
  await expect(page.locator('.perso').getByRole('button', { name: /Classifica: \d° su 4/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Riprova' })).toBeVisible();
});

test('senza rete la classifica lo dice e il gioco va avanti', async ({ page }) => {
  await page.routeWebSocket(FINTO, (ws) => { void ws.close(); });
  await vai(page);
  await perdi(page, 7);
  await page.getByRole('button', { name: 'Mettiti in classifica' }).click();
  await expect(page.getByText('La classifica ora un risponde')).toBeVisible({ timeout: 15_000 });
  await page.getByLabel('Icché tu ti chiami?').fill('Gosto');
  await page.locator('.classifica form .bottone').click();
  await expect(page.getByText('Ora un risponde nessuno')).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Riprova' }).click();
  await page.waitForFunction(() => window.permesso.state === 'run', null, { timeout: 3000 });
});
