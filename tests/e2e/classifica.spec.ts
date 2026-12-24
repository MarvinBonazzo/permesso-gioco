/** La classifica, con un archivio finto al posto di quelli veri: nelle prove non si scrive mai niente in giro. */
import { hashes, schnorr } from '@noble/secp256k1';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import type { Page, WebSocketRoute } from '@playwright/test';
import { chiaveNome, etichetta, scheda, scriviVoce } from '../../src/classifica/regole';
import { expect, test, vinci } from './base';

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

const pannello = (page: Page) => page.locator('.classifica');
const indietro = (page: Page): Promise<void> => pannello(page).getByRole('button', { name: 'Indietro' }).click();
const DOMANDA = 'Stavolta icché tu ti chiami?';

test('dopo una sconfitta si sceglie il soprannome, ogni volta quello che si vuole', async ({ page }) => {
  const dentro = [
    altro('Nora', 43200, { metri: 600, vestiti: 4 }), altro('Beppe', 9100, { metri: 370 }), altro('Imbroglione', 999000, { metri: 600, vestiti: 6 }), altro('Falso', 40000, { metri: 600, vestiti: 6, storto: true }),
    altro('<b>io</b>', 8000), altro('nora', 60, { metri: 4 }),
  ];
  await archivio(page, dentro);
  await vai(page);

  // prima di giocare: la classifica si guarda e basta
  await page.getByRole('button', { name: 'Classifica' }).first().click();
  const righe = pannello(page).locator('.lista li');
  await expect(righe).toHaveCount(3);
  await expect(righe.nth(0)).toContainText('Nora');
  await expect(righe.nth(0)).toContainText('43.200');
  await expect(righe.nth(0)).toContainText('arrivato con 4 vestiti');
  await expect(righe.nth(1)).toContainText('Beppe');
  await expect(righe.nth(2)).toContainText('nora ·'); // un altro telefono con lo stesso nome si riconosce
  await expect(pannello(page).locator('form')).toHaveCount(0);
  await expect(page.getByText('A fine partita tu scegli')).toBeVisible();
  await indietro(page);
  await expect(page.getByRole('button', { name: 'Gioca', exact: true })).toBeVisible();

  // dopo una partita: nome sbagliato, poi nome buono
  const mia = await perdi(page, 4242);
  await page.getByRole('button', { name: 'Mettiti in classifica' }).click();
  const campo = pannello(page).getByLabel(DOMANDA), manda = pannello(page).getByRole('button', { name: 'Condividi', exact: true });
  await expect(campo).toHaveValue('');
  await campo.fill('C4zz0ne');
  await manda.click();
  await expect(page.getByText('Codesto nome un si può')).toBeVisible();
  await campo.fill('Gosto 77');
  await campo.press('Enter');
  const ora = pannello(page).locator('.lista .ora');
  await expect(ora).toContainText('Gosto 77');
  await expect(ora).toContainText(`${mia.metri} metri`);
  await expect(pannello(page).locator('form')).toHaveCount(0);
  await expect(page.getByText(/Gosto 77, tu sei \d° su 4!/)).toBeVisible();

  // "Indietro" riporta alla scena di prima, col posto scritto sul bottone e "Riprova" pronto
  await indietro(page);
  await expect(page.locator('.perso').getByRole('button', { name: /Classifica: \d° su 4/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Riprova' })).toBeVisible();

  // un'altra partita: il nome di prima è già scritto, ma se ne può scegliere uno diverso
  await perdi(page, 4243);
  await page.getByRole('button', { name: 'Mettiti in classifica' }).click();
  await expect(campo).toHaveValue('Gosto 77');
  await campo.fill('La Beppa');
  await manda.click();
  await expect(ora).toContainText('La Beppa');
  await expect(righe).toHaveCount(5);
  await expect(pannello(page).locator('.lista .mia')).toHaveCount(2);
  expect(dentro.filter((m) => /Gosto 77|La Beppa/.test(m.content))).toHaveLength(2);

  // si torna un altro giorno: niente domande finché non si gioca. L'archivio ha perso una scheda: il telefono la rimette
  dentro.splice(dentro.findIndex((m) => m.content.includes('Gosto 77')), 1);
  await page.evaluate(() => localStorage.removeItem('permesso.io')); // il browser ha buttato via metà della memoria
  await vai(page);
  await page.getByRole('button', { name: 'Classifica' }).first().click();
  await expect(pannello(page).locator('.lista .mia')).toHaveCount(2);
  await expect(pannello(page).locator('form')).toHaveCount(0);
  await expect.poll(() => dentro.filter((m) => m.content.includes('Gosto 77')).length).toBe(1);
});

test('chi arriva sceglie il soprannome sulla scheda e condivide i punti', async ({ page }) => {
  const dentro = [altro('Nora', 99, { metri: 40 })];
  await archivio(page, dentro);
  await vai(page);
  await vinci(page, 21);
  const scheda = page.locator('.vinto .scheda'), campo = scheda.getByLabel(DOMANDA), manda = scheda.getByRole('button', { name: 'Condividi', exact: true });
  // tutto quello che serve sta sullo schermo, anche col campo da riempire
  for (const b of await scheda.getByRole('button').all()) await expect(b).toBeInViewport({ ratio: 1 });
  await expect(campo).toBeInViewport({ ratio: 1 });
  await campo.click();
  await campo.fill('Gosto');
  await expect(manda).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => window.permesso.chi), 'il soprannome va anche sulla foto').toBe('Gosto');
  await manda.click();
  await expect(scheda.getByText('Gosto, tu sei 1° su 2!')).toBeVisible();
  await expect(scheda.locator('form')).toHaveCount(0);
  const punti = await page.evaluate(() => window.permesso.score());
  expect(dentro.filter((m) => m.content.includes('"Gosto"') && m.content.includes(`"punti":${punti},`))).toHaveLength(1);

  // si rigioca: si sceglie di nuovo. Con lo stesso soprannome resta la partita migliore
  await expect(scheda.getByRole('button', { name: 'Rigioca' })).toBeVisible();
  await perdi(page, 4242);
  await page.getByRole('button', { name: 'Mettiti in classifica' }).click();
  await expect(pannello(page).getByLabel(DOMANDA)).toHaveValue('Gosto');
  await pannello(page).getByRole('button', { name: 'Condividi', exact: true }).click();
  await expect(page.getByText(/Gosto aveva già fatto [\d.]+ punti e restan quelli: 1° su 2/)).toBeVisible();
  await expect(pannello(page).locator('.lista li')).toHaveCount(2);
});

test('dopo l’arrivo si può condividere anche dalla classifica', async ({ page }) => {
  await archivio(page, [altro('Nora', 99, { metri: 40 })]);
  await vai(page);
  await vinci(page, 23);
  const scheda = page.locator('.vinto .scheda');
  await expect(scheda.getByLabel(DOMANDA)).toBeVisible();
  await scheda.getByRole('button', { name: 'Classifica' }).click();
  await pannello(page).getByLabel(DOMANDA).fill('Nello');
  await pannello(page).getByRole('button', { name: 'Condividi', exact: true }).click();
  await expect(pannello(page).locator('.lista li')).toHaveCount(2);
  await indietro(page);
  // la partita è già andata: sulla scheda c'è com'è finita, non un altro modulo
  await expect(scheda.getByText('Nello, tu sei 1° su 2!')).toBeVisible();
  await expect(scheda.locator('form')).toHaveCount(0);
});

test('senza rete la classifica lo dice e il gioco va avanti', async ({ page }) => {
  await page.routeWebSocket(FINTO, (ws) => { void ws.close(); });
  await vai(page);
  await perdi(page, 7);
  await page.getByRole('button', { name: 'Mettiti in classifica' }).click();
  await expect(page.getByText('La classifica ora un risponde')).toBeVisible({ timeout: 15_000 });
  const campo = pannello(page).getByLabel(DOMANDA);
  await campo.fill('Gosto');
  await pannello(page).getByRole('button', { name: 'Condividi', exact: true }).click();
  await expect(page.getByText('Ora un risponde nessuno')).toBeVisible({ timeout: 15_000 });
  await expect(campo).toBeEditable();
  await campo.blur();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Riprova' }).click();
  await page.waitForFunction(() => window.permesso.state === 'run', null, { timeout: 3000 });
});
