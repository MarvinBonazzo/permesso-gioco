/**
 * L'albo delle partite buone: legge la classifica dagli archivi pubblici (legge e basta), rigioca con l'arbitro quelle che non conosce ancora e scrive
 * `albo.json`. Chi apre la classifica così deve controllare da sé solo le partite arrivate dopo.
 *   node scripts/albo.mjs [--dove public/albo.json] [--da https://.../albo.json] [--senza-prova]
 *   node scripts/albo.mjs --cerca Nome          chi è in classifica con quel nome, e con che chiave
 * `--da` parte da un albo già pubblicato. `--senza-prova` accetta anche le partite senza prova: serviva una volta sola, per quelle di prima delle prove.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';

const arg = (n, se) => { const i = process.argv.indexOf(n); return i < 0 ? se : process.argv[i + 1]; };
const DOVE = arg('--dove', 'public/albo.json'), DA = arg('--da', ''), TUTTE = process.argv.includes('--senza-prova');
const sorgente = readFileSync('src/classifica/archivio.ts', 'utf8');
const ARCHIVI = [...sorgente.matchAll(/'(wss:\/\/[^']+)'/g)].map((m) => m[1]);
const ESCLUSI = new Set([...sorgente.slice(sorgente.indexOf('ESCLUSI'), sorgente.indexOf('const TIPO')).matchAll(/'([0-9a-f]{64})'/g)].map((m) => m[1]));
const PERCORSI = ['duomo', 'signoria', 'ponte', 'inferno', 'infinita'];

const buone = new Set();
const prendi = (t) => { for (const id of JSON.parse(t).buone) buone.add(id); };
if (existsSync(DOVE)) prendi(readFileSync(DOVE, 'utf8'));
if (DA) try { prendi(await (await fetch(DA, { cache: 'no-store', signal: AbortSignal.timeout(15_000) })).text()); } catch { console.log('Quello pubblicato non si legge: si parte da questo.'); }
const prima = buone.size;

const chiedi = (url, percorso) => new Promise((ok) => {
  const out = [];
  let ws;
  const fine = () => { clearTimeout(t); try { ws?.close(); } catch { /* già chiuso */ } ok(out); }, t = setTimeout(fine, 12_000);
  try { ws = new WebSocket(url); } catch { return fine(); }
  ws.onopen = () => ws.send(JSON.stringify(['REQ', 'p', { kinds: [30078], '#t': [`permesso1${percorso}`], limit: 500 }]));
  ws.onerror = ws.onclose = fine;
  ws.onmessage = (e) => { const d = JSON.parse(String(e.data)); if (d[0] === 'EVENT') out.push(d[2]); else if (d[0] !== 'NOTICE') fine(); };
});
const nuove = new Map();
const CERCA = arg('--cerca', '').toLowerCase();
if (CERCA) {
  const righe = new Map();
  await Promise.all(ARCHIVI.flatMap((u) => PERCORSI.map(async (p) => { for (const m of await chiedi(u, p)) try { const d = JSON.parse(m.content); if (d.nome.toLowerCase().includes(CERCA)) righe.set(m.id, `${m.pubkey}  ${p.padEnd(9)} ${String(d.punti).padStart(7)}  ${d.nome}${ESCLUSI.has(m.pubkey) ? '  (già fuori)' : ''}`); } catch { /* scheda storta */ } })));
  console.log([...righe.values()].sort().join('\n') || 'Nessuno.');
  process.exit(0);
}
await Promise.all(ARCHIVI.flatMap((u) => PERCORSI.map(async (p) => { for (const m of await chiedi(u, p)) if (!ESCLUSI.has(m.pubkey) && !buone.has(m.id.slice(0, 16))) nuove.set(m.id, { m, p }); })));

const arbitri = new Map();
function arbitro(n) {
  if (!arbitri.has(n)) {
    const f = `public/arbitri/${n}.js`;
    let io = null;
    if (Number.isInteger(n) && existsSync(f)) {
      io = { risposta: null, postMessage(r) { this.risposta = r; } };
      vm.runInNewContext(readFileSync(f, 'utf8'), { self: io, atob, btoa, TextEncoder, TextDecoder }, { timeout: 5000 });
    }
    arbitri.set(n, io);
  }
  return arbitri.get(n);
}
let no = 0;
for (const { m, p } of nuove.values()) {
  try {
    const d = JSON.parse(m.content);
    let bene = TUTTE && d.p === undefined;
    if (d.p !== undefined) {
      const io = arbitro(d.m);
      io?.onmessage({ data: { n: 1, prova: d.p, p: { chi: m.pubkey, percorso: p, gettone: d.g, tel: d.tel === true, punti: d.punti, metri: d.metri, vestiti: d.vestiti, tempo: d.tempo } } });
      bene = !!io && io.risposta.motivo === '';
      if (!bene) console.log(`${p}: ${m.id.slice(0, 16)} non passa (${io?.risposta.motivo ?? 'arbitro sconosciuto'})`);
    }
    if (bene) buone.add(m.id.slice(0, 16)); else no++;
  } catch { no++; }
}
writeFileSync(DOVE, JSON.stringify({ buone: [...buone].sort() }) + '\n');
console.log(`${DOVE}: ${buone.size} partite buone, ${buone.size - prima} nuove, ${no} fuori.`);
process.exit(0);
