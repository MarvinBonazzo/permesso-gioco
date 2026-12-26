/**
 * La classifica, con un archivio finto al posto di quelli veri: nelle prove non si scrive mai niente in giro.
 * I punti li controlla l'arbitro come succede davvero: chi gioca qui lo fa come una persona, e le righe degli altri o sono nell'albo o hanno la loro prova.
 */
import { hashes, schnorr } from '@noble/secp256k1';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import type { Locator, Page, WebSocketRoute } from '@playwright/test';
import { prepara } from '../../src/arbitro/arbitro';
import { MOTORE } from '../../src/arbitro/motore';
import { chiaveNome, etichetta, scheda, scriviVoce, type Impresa, type Prova } from '../../src/classifica/regole';
import { HumanBot, SKILLS, makeBot } from '../../src/game/bots';
import { Mano } from '../unit/mano';
import { partitaVera } from '../unit/partite';
import { expect, giaArrivato, test, vinci } from './base';

hashes.sha256 = sha256;
type Msg = { id: string; pubkey: string; created_at: number; kind: number; tags: string[][]; content: string; sig: string };
const FINTO = 'wss://archivio.finto.test/';
let n = 0;
/** Un messaggio firmato da un altro telefono, con la sua chiave. */
function firmato(chiave: Uint8Array, nome: string, v: Impresa, o: { prova?: Prova; storto?: boolean; casella?: string } = {}): Msg {
  const m = {
    pubkey: bytesToHex(schnorr.getPublicKey(chiave)), created_at: 1_700_000_000 + n, kind: 30078,
    tags: [['d', scheda('duomo') + (o.casella ?? '')], ['t', etichetta('duomo')], ['n', `permesso-gioco:${chiaveNome(nome)}`]],
    content: scriviVoce(nome, v, o.prova),
  };
  const id = sha256(utf8ToBytes(JSON.stringify([0, m.pubkey, m.created_at, m.kind, m.tags, m.content])));
  const sig = bytesToHex(schnorr.sign(id, chiave));
  return { ...m, id: bytesToHex(id), sig: o.storto ? sig.replace(/^../, (x) => (x === '00' ? '11' : '00')) : sig };
}
/** le partite di prima delle prove: valgono solo quelle scritte nell'albo */
const albo: string[] = [];
function altro(nome: string, punti: number, o: { metri?: number; vestiti?: number; storto?: boolean; fuori?: boolean } = {}): Msg {
  const m = firmato(new Uint8Array(32).fill(++n), nome, { punti, metri: o.metri ?? 400, vestiti: o.vestiti ?? 0, tempo: 90, tel: true }, o);
  if (!o.fuori) albo.push(m.id.slice(0, 16));
  return m;
}
/** Una partita giocata davvero (qui, senza il gioco davanti) e mandata con la sua prova, che `trucca` può rovinare. */
function giocata(nome: string, trucca: (v: Impresa, p: Prova) => void = () => undefined, programma = false): Msg {
  const chiave = new Uint8Array(32).fill(++n), chi = bytesToHex(schnorr.getPublicKey(chiave)), gettone = `partita${n}xyz`;
  const { p, xs } = partitaVera({ chi, gettone, percorso: 'duomo', tel: true }, (c, s) => (programma ? makeBot('perfetto', c, s) : new Mano(new HumanBot(SKILLS.bravo, s), s)));
  const r = prepara(p, xs), v: Impresa = { punti: p.punti, metri: p.metri, vestiti: p.vestiti, tempo: p.tempo, tel: p.tel };
  const prova: Prova = { m: MOTORE, g: gettone, p: 'prova' in r ? r.prova : '' };
  if (!programma) expect(r, nome).toHaveProperty('prova');
  trucca(v, prova);
  return firmato(chiave, nome, v, { prova });
}
/** archivio finto: tiene i messaggi in memoria e risponde come quelli veri */
async function archivio(page: Page, dentro: Msg[]): Promise<void> {
  await page.route('**/albo.json', (r) => r.fulfill({ json: { buone: albo } }));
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
const perdi = async (page: Page): Promise<{ punti: number; metri: number }> => {
  await page.evaluate(() => {
    const g = window.permesso;
    g.start();
    for (let i = 0; i < 9000 && g.state === 'run'; i++) g.tick(1 / 60, false);
    for (let i = 0; i < 90; i++) g.tick(1 / 60, false);
  });
  expect(await page.evaluate(() => window.permesso.state)).toBe('lost');
  return page.evaluate(() => ({ punti: window.permesso.score(), metri: Math.floor(window.permesso.sim.s) }));
};

const pannello = (page: Page) => page.locator('.classifica');
const indietro = (page: Page): Promise<void> => pannello(page).getByRole('button', { name: 'Indietro' }).click();
const DOMANDA = 'Com’ell’è il tuo nome?';
const invio = (dove: Locator) => dove.getByRole('button', { name: 'Invio', exact: true });
const sotto = (page: Page) => pannello(page).locator('.fila');

test('dopo una sconfitta si scrive il nome, ogni volta quello che si vuole', async ({ page }) => {
  const dentro = [
    altro('Nora', 43200, { metri: 600, vestiti: 4 }), altro('Beppe', 9100, { metri: 370 }), altro('Imbroglione', 999000, { metri: 600, vestiti: 6 }), altro('Falso', 40000, { metri: 600, vestiti: 6, storto: true }),
    altro('<b>io</b>', 8000), altro('nora', 60, { metri: 4 }), altro('Senzaprova', 41000, { metri: 600, vestiti: 6, fuori: true }),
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
  await expect(righe.nth(2).locator('.nome')).toHaveText('nora'); // stesso nome, un'altra persona: un'altra riga, col nome com'è scritto
  await expect(pannello(page).locator('form')).toHaveCount(0);
  await expect(page.getByText('A fine partita tu scrivi')).toBeVisible();
  await expect(sotto(page).getByRole('button')).toHaveText(['Indietro']);
  await indietro(page);
  await expect(page.getByRole('button', { name: 'Gioca', exact: true })).toBeVisible();

  // dopo una partita: nome sbagliato, poi nome buono
  const mia = await perdi(page);
  await page.getByRole('button', { name: 'Mettiti in classifica' }).click();
  const campo = pannello(page).getByLabel(DOMANDA), manda = invio(pannello(page));
  await expect(campo).toHaveValue('');
  await expect(page.getByText('non si può togliere')).toHaveCount(0);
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

  // sotto alla classifica ci sono i bottoni per andare avanti
  await expect(sotto(page).getByRole('button')).toHaveText(['Riprova', 'Allenamento', 'Condividi', 'Esci']);
  for (const b of await sotto(page).getByRole('button').all()) await expect(b).toBeInViewport({ ratio: 1 });
  // Esc riporta alla scena di prima, col posto scritto sul bottone e "Riprova" pronto
  await page.keyboard.press('Escape');
  await expect(page.locator('.perso').getByRole('button', { name: /Classifica: \d° su 4/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Riprova' })).toBeVisible();

  // un'altra partita: il nome di prima è già scritto, ma se ne può scegliere uno diverso
  await perdi(page);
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

test('chi ha giocato davvero si vede, chi ha barato no', async ({ page }) => {
  const vera = giocata('Vera'), { nome: _, m, g, p, ...v } = JSON.parse(vera.content) as Impresa & Prova & { nome: string }, { punti } = v;
  // la stessa partita mandata due volte resta una riga sola
  const doppia = firmato(new Uint8Array(32).fill(n), 'Doppia', { ...v, punti: punti - 1 }, { prova: { m, g, p }, casella: '/due' });
  const dentro = [
    altro('Nora', 90, { metri: 40 }), doppia, vera, altro('Inventata', 40000, { metri: 600, vestiti: 6, fuori: true }),
    giocata('Gonfiata', (v) => { v.punti += 9000; }), giocata('Copiata', (_, p) => { p.g = 'unaltragara'; }), giocata('Programma', undefined, true),
    giocata('Rotta', (_, p) => { p.p = 'AAAA'; }), giocata('Arbitra', (_, p) => { p.p = p.p.slice(0, 200); }),
  ];
  await archivio(page, dentro);
  await vai(page);
  await page.getByRole('button', { name: 'Classifica' }).first().click();
  const righe = pannello(page).locator('.lista li');
  await expect(righe).toHaveCount(2, { timeout: 30_000 });
  await expect(righe.nth(0)).toContainText('Vera');
  await expect(righe.nth(0)).toContainText(String(punti).replace(/\B(?=(\d{3})+$)/g, '.'));
  await expect.poll(() => page.evaluate(() => (JSON.parse(localStorage.getItem('permesso.visti') ?? '[]') as [string, number][]).map((x) => x[1]).sort().join('')), { timeout: 30_000 }).toBe('000001');
  await expect(righe).toHaveCount(2);
  await expect(righe.nth(1)).toContainText('Nora');
});

test('chi arriva scrive il nome, preme Invio e vede la classifica coi bottoni sotto', async ({ page }) => {
  const dentro = [altro('Gosto', 99, { metri: 40 })];
  await archivio(page, dentro);
  await vai(page);
  await vinci(page, null);
  const scheda = page.locator('.vinto .scheda'), campo = scheda.getByLabel(DOMANDA), manda = invio(scheda), righe = pannello(page).locator('.lista li');
  // prima il nome: gli altri bottoni arrivano dopo
  await expect(campo).toBeInViewport({ ratio: 1 });
  await expect(scheda.getByRole('button')).toHaveText(['Invio', 'Salta']);
  for (const b of await scheda.getByRole('button').all()) await expect(b).toBeInViewport({ ratio: 1 });
  // sul PC il tasto Invio porta al campo invece di far ripartire la corsa
  await page.keyboard.press('Enter');
  await expect(campo).toBeFocused();
  await campo.fill('Gosto');
  await expect(manda).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => window.permesso.chi), 'il nome va anche sulla foto').toBe('Gosto');
  await manda.click();

  // la classifica arriva da sola: c'era già un Gosto, e restano due righe con lo stesso nome
  await expect(pannello(page).getByText('Gosto, tu sei 1° su 2!')).toBeVisible();
  await expect(righe).toHaveCount(2);
  await expect(righe.nth(0)).toHaveClass(/ora/);
  for (const i of [0, 1]) await expect(righe.nth(i)).toContainText('Gosto');
  await expect(sotto(page).getByRole('button')).toHaveText(['Rigioca', /^Avanti/, 'Allenamento', 'Condividi', 'Esci']);
  for (const b of await sotto(page).getByRole('button').all()) await expect(b).toBeInViewport({ ratio: 1 });
  const punti = await page.evaluate(() => window.permesso.score());
  expect(dentro.filter((m) => m.content.includes('"Gosto"') && m.content.includes(`"punti":${punti},`))).toHaveLength(1);

  // si rigioca con lo stesso nome dallo stesso telefono: un'altra riga ancora
  await perdi(page);
  await page.getByRole('button', { name: 'Mettiti in classifica' }).click();
  await expect(pannello(page).getByLabel(DOMANDA)).toHaveValue('Gosto');
  await invio(pannello(page)).click();
  await expect(pannello(page).getByText(/Gosto, tu sei \d° su 3!/)).toBeVisible();
  await expect(righe).toHaveCount(3);
  await expect(pannello(page).locator('.lista .mia')).toHaveCount(2);
  await sotto(page).getByRole('button', { name: 'Riprova' }).click();
  await page.waitForFunction(() => window.permesso.state === 'run', null, { timeout: 3000 });
});

test('l’immagine da condividere ha punti e classifica, ma non il sito', async ({ page }) => {
  await page.addInitScript(() => {
    // si guarda cosa verrebbe mandato, senza mandarlo
    Object.assign(navigator, { canShare: () => true, share: async (d: ShareData) => { (window as any).mandato = { testo: d.text, url: d.url, titolo: d.title, file: d.files?.length }; } });
    const f = CanvasRenderingContext2D.prototype.fillText;
    (window as any).scritte = [];
    CanvasRenderingContext2D.prototype.fillText = function (t: string, x: number, y: number) { (window as any).scritte.push(String(t)); f.call(this, t, x, y); };
  });
  await archivio(page, [altro('Nora', 99, { metri: 40 }), altro('Beppe', 80, { metri: 30 })]);
  await vai(page);
  await vinci(page, null);
  const scheda = page.locator('.vinto .scheda');
  await scheda.getByLabel(DOMANDA).fill('Nello');
  await invio(scheda).click();
  await expect(pannello(page).getByText('Nello, tu sei 1° su 3!')).toBeVisible();
  // col dito si apre il pannello del telefono, sul PC si scarica l'immagine
  const dito = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
  const scaricata = dito ? null : page.waitForEvent('download', { timeout: 20_000 });
  await sotto(page).getByRole('button', { name: 'Condividi' }).click();
  if (dito) await page.waitForFunction(() => (window as any).mandato, null, { timeout: 20_000 });
  else expect((await scaricata)!.suggestedFilename()).toBe('permesso.jpg');
  const { mandato, scritte, sito, punti } = await page.evaluate(() => ({ mandato: (window as any).mandato, scritte: (window as any).scritte.join('\n') as string, sito: location.host, punti: String(window.permesso.score()).replace(/\B(?=(\d{3})+$)/g, '.') }));
  if (dito) {
    expect(mandato.file).toBe(1);
    expect(mandato.url).toBeUndefined();
    expect(mandato.testo).toContain(`${punti} punti, 1° su 3 in classifica`);
  }
  for (const t of [mandato?.testo ?? '', mandato?.titolo ?? '', scritte]) expect(t).not.toMatch(new RegExp(`https?:|github|${sito.replace(/[.:]/g, '\\$&')}`));
  for (const t of ['Nello', 'Nora', 'Beppe', 'Classifica', '1° su 3', punti]) expect(scritte).toContain(t);
});

test('chi salta il nome trova lo stesso la classifica e i bottoni', async ({ page }) => {
  const dentro = [altro('Nora', 99, { metri: 40 })];
  await archivio(page, dentro);
  await vai(page);
  await vinci(page, null);
  await page.locator('.vinto').getByRole('button', { name: 'Salta' }).click();
  await expect(pannello(page).locator('.lista li')).toHaveCount(1);
  await expect(pannello(page).locator('form')).toHaveCount(0);
  expect(dentro).toHaveLength(1);
  await sotto(page).getByRole('button', { name: 'Avanti' }).click();
  await page.waitForFunction(() => window.permesso.state === 'run' && window.permesso.sim.level.id === 7, null, { timeout: 40_000 });
});

test('senza rete la classifica lo dice e il gioco va avanti', async ({ page }) => {
  await page.routeWebSocket(FINTO, (ws) => { void ws.close(); });
  await vai(page);
  await perdi(page);
  await page.getByRole('button', { name: 'Mettiti in classifica' }).click();
  await expect(page.getByText('La classifica ora un risponde')).toBeVisible({ timeout: 15_000 });
  const campo = pannello(page).getByLabel(DOMANDA);
  await campo.fill('Gosto');
  await invio(pannello(page)).click();
  await expect(page.getByText('Ora un risponde nessuno')).toBeVisible({ timeout: 15_000 });
  await expect(campo).toBeEditable();
  await campo.blur();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Riprova' }).click();
  await page.waitForFunction(() => window.permesso.state === 'run', null, { timeout: 3000 });
});

test('la corsa infinita ha la sua classifica: contano i metri fatti', async ({ page }) => {
  const dentro: Msg[] = [altro('Nora', 43200, { metri: 600, vestiti: 4 })];
  await archivio(page, dentro);
  await giaArrivato(page, true);
  await vai(page);
  await page.locator('.titolo').getByRole('button', { name: 'Corsa infinita' }).click();
  const mia = await perdi(page);
  await page.getByRole('button', { name: 'Mettiti in classifica' }).click();
  const schede = pannello(page).locator('.percorsi button');
  await expect(schede).toHaveCount(5);
  for (const b of await schede.all()) await expect(b).toBeInViewport({ ratio: 1 });
  await expect(schede.last()).toHaveAttribute('aria-pressed', 'true');
  await pannello(page).getByLabel(DOMANDA).fill('Gosto');
  await invio(pannello(page)).click();
  const ora = pannello(page).locator('.lista .ora');
  await expect(ora).toContainText('Gosto');
  await expect(ora).toContainText(`${mia.metri} metri`);
  await expect(pannello(page).locator('.lista li')).toHaveCount(1); // Nora sta nella classifica del primo percorso
  expect(dentro.at(-1)!.tags[0][1]).toContain(scheda('infinita'));
  for (const b of await sotto(page).getByRole('button').all()) await expect(b).toBeInViewport({ ratio: 1 });
  await schede.first().click();
  await expect(pannello(page).locator('.lista li')).toHaveCount(1);
  await expect(pannello(page).locator('.lista')).toContainText('Nora');
});
