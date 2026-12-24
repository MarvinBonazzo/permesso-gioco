/**
 * La classifica di tutti, senza un server nostro: ogni telefono firma il suo punteggio migliore e lo affida a più archivi pubblici
 * (rete Nostr, https://github.com/nostr-protocol/nips, messaggi di tipo 30078). Chi guarda la classifica li interroga tutti e mette insieme le risposte.
 * La chiave nasce sul telefono la prima volta e resta lì: è lei che fa riconoscere sempre lo stesso telefono, e il nome è legato a lei.
 */
import { schnorr, hashes } from '@noble/secp256k1';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import type { PercorsoId } from '../game/levels';
import { chiaveNome, etichetta, leggiVoce, ordina, scheda, scriviVoce, type Impresa, type Voce } from './regole';

hashes.sha256 = sha256;

const ARCHIVI = ['wss://relay.primal.net', 'wss://nos.lol', 'wss://relay.nostr.net', 'wss://relay.snort.social', 'wss://nostr.mom'];
/** chiavi da non mostrare: l'unico modo per togliere un nome dalla classifica */
const ESCLUSI: ReadonlySet<string> = new Set<string>([]);
const TIPO = 30078;

interface Messaggio { id: string; pubkey: string; created_at: number; kind: number; tags: string[][]; content: string; sig: string }
/** chi è questo telefono: chiave e nome, più le ultime schede firmate (per rimandarle dove mancano) */
interface Io { chiave: string; nome: string; dal: number; firmate: Partial<Record<PercorsoId, Messaggio>> }

// ------------------------------------------------------------------ memoria: in due posti, così se ne sparisce uno resta l'altro

const POSTO = 'permesso.io';
const buono = (v: unknown): v is Io => !!v && typeof v === 'object' && /^[0-9a-f]{64}$/.test((v as Io).chiave) && typeof (v as Io).nome === 'string';
function cassetto(): Promise<IDBDatabase> {
  return new Promise((ok, ko) => {
    const r = indexedDB.open('permesso', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('io');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
    r.onblocked = () => ko(new Error('occupato'));
  });
}
async function daCassetto(): Promise<Io | null> {
  try {
    const db = await cassetto();
    return await new Promise((ok) => {
      const q = db.transaction('io').objectStore('io').get('io');
      q.onsuccess = () => ok(buono(q.result) ? q.result : null);
      q.onerror = () => ok(null);
    });
  } catch {
    return null;
  }
}
async function nelCassetto(io: Io): Promise<void> {
  try {
    const db = await cassetto();
    db.transaction('io', 'readwrite').objectStore('io').put(io, 'io');
  } catch { /* memoria non disponibile */ }
}
let io: Io | null = null;
export async function chiSono(): Promise<Io | null> {
  if (io) return io;
  try {
    const v = JSON.parse(localStorage.getItem(POSTO) ?? 'null') as unknown;
    if (buono(v)) io = v;
  } catch { /* memoria non disponibile */ }
  const altro = await daCassetto();
  if (altro && (!io || altro.dal < io.dal)) io = altro; // vale sempre il nome scelto per primo
  if (io) ricorda();
  return io;
}
function ricorda(): void {
  if (!io) return;
  try { localStorage.setItem(POSTO, JSON.stringify(io)); } catch { /* memoria non disponibile */ }
  void nelCassetto(io);
}
/** Il nome si sceglie una volta sola: se il telefono ce l'ha già, resta quello. */
export async function iscrivi(nome: string): Promise<Io> {
  const gia = await chiSono();
  if (gia) return gia;
  io = { chiave: bytesToHex(crypto.getRandomValues(new Uint8Array(32))), nome, dal: Math.floor(Date.now() / 1000), firmate: {} };
  ricorda();
  // si chiede al browser di non buttare via questi dati quando fa pulizia (Firefox farebbe comparire una domanda: lì si lascia stare)
  if (!/Firefox/.test(navigator.userAgent)) navigator.storage?.persist?.().catch(() => undefined);
  return io;
}
export const chiavePubblica = (i: Io): string => bytesToHex(schnorr.getPublicKey(hexToBytes(i.chiave)));

// ------------------------------------------------------------------ firme

const impronta = (m: Omit<Messaggio, 'id' | 'sig'>): Uint8Array => sha256(utf8ToBytes(JSON.stringify([0, m.pubkey, m.created_at, m.kind, m.tags, m.content])));
function firma(i: Io, percorso: PercorsoId, v: Impresa): Messaggio {
  const m = {
    pubkey: chiavePubblica(i),
    created_at: Math.max(Math.floor(Date.now() / 1000), (i.firmate[percorso]?.created_at ?? 0) + 1),
    kind: TIPO,
    tags: [['d', scheda(percorso)], ['t', etichetta(percorso)], ['n', nomeCercato(i.nome)], ['alt', 'Punteggio di Permesso!, un gioco da browser']],
    content: scriviVoce(i.nome, v),
  };
  const id = impronta(m);
  return { ...m, id: bytesToHex(id), sig: bytesToHex(schnorr.sign(id, hexToBytes(i.chiave))) };
}
const nomeCercato = (nome: string): string => `permesso-gioco:${chiaveNome(nome)}`;
/** la firma torna? (un archivio potrebbe raccontare bugie) */
export function autentico(m: Messaggio): boolean {
  try {
    const id = impronta(m);
    return bytesToHex(id) === m.id && schnorr.verify(hexToBytes(m.sig), id, hexToBytes(m.pubkey));
  } catch {
    return false;
  }
}
const formaGiusta = (m: Messaggio, percorso: PercorsoId): boolean =>
  !!m && m.kind === TIPO && /^[0-9a-f]{64}$/.test(m.pubkey) && /^[0-9a-f]{64}$/.test(m.id) && /^[0-9a-f]{128}$/.test(m.sig) && Number.isInteger(m.created_at) &&
  m.created_at < Date.now() / 1000 + 900 && typeof m.content === 'string' && Array.isArray(m.tags) && m.tags.some((t) => t[0] === 'd' && t[1] === scheda(percorso)) && !ESCLUSI.has(m.pubkey);

// ------------------------------------------------------------------ rete

/** nelle prove automatiche si parla solo con un archivio finto, mai con quelli veri */
function archivi(): string[] {
  if (!navigator.webdriver) return ARCHIVI;
  return new URLSearchParams(location.search).getAll('archivio');
}
/** Una domanda a un archivio: apre, chiede, raccoglie fino alla fine della lista e chiude. */
function chiedi(url: string, filtro: object, attesa = 6000): Promise<Messaggio[]> {
  return new Promise((ok, ko) => {
    const out: Messaggio[] = [];
    let ws: WebSocket;
    try { ws = new WebSocket(url); } catch (e) { ko(e as Error); return; }
    const fine = (bene: boolean): void => {
      clearTimeout(t);
      ws.onmessage = ws.onerror = ws.onclose = null;
      try { ws.close(); } catch { /* già chiuso */ }
      if (bene || out.length) ok(out); else ko(new Error(url));
    };
    const t = setTimeout(() => fine(false), attesa);
    ws.onopen = () => ws.send(JSON.stringify(['REQ', 'p', filtro]));
    ws.onerror = ws.onclose = () => fine(false);
    ws.onmessage = (e) => {
      try {
        const d = JSON.parse(String(e.data)) as unknown[];
        if (d[0] === 'EVENT' && out.length < 1200) out.push(d[2] as Messaggio);
        else if (d[0] === 'EOSE') fine(true);
        else if (d[0] === 'CLOSED') fine(false);
      } catch { /* risposta senza senso: si ignora */ }
    };
  });
}
/** Consegna una scheda firmata; vero se l'archivio dice di averla presa. */
function consegna(url: string, m: Messaggio, attesa = 7000): Promise<boolean> {
  return new Promise((ok) => {
    let ws: WebSocket;
    try { ws = new WebSocket(url); } catch { ok(false); return; }
    const fine = (v: boolean): void => {
      clearTimeout(t);
      ws.onmessage = ws.onerror = ws.onclose = null;
      try { ws.close(); } catch { /* già chiuso */ }
      ok(v);
    };
    const t = setTimeout(() => fine(false), attesa);
    ws.onopen = () => ws.send(JSON.stringify(['EVENT', m]));
    ws.onerror = ws.onclose = () => fine(false);
    ws.onmessage = (e) => {
      try {
        const d = JSON.parse(String(e.data)) as unknown[];
        // "duplicate" e "ha già una più nuova" vanno bene lo stesso
        if (d[0] === 'OK' && d[1] === m.id) fine(d[2] === true || /duplicate|newer/i.test(String(d[3])));
      } catch { /* risposta senza senso: si ignora */ }
    };
  });
}

export interface Classifica {
  voci: Voce[];
  /** quanti archivi hanno risposto */
  risposte: number;
}
/** Interroga gli archivi tutti insieme; `strada` riceve la classifica ogni volta che arriva una risposta nuova. */
export async function scarica(percorso: PercorsoId, strada?: (c: Classifica) => void): Promise<Classifica> {
  const mess = new Map<string, Messaggio>();
  const manca: string[] = [];
  let risposte = 0;
  const mio = io?.firmate[percorso];
  const lista = archivi();
  const fai = (): Classifica => {
    const voci = ordina([...mess.values()].flatMap((m) => leggiVoce(m.pubkey, m.created_at, m.content, percorso) ?? []));
    // le firme si controllano solo a chi si vede in cima: sul telefono ognuna costa qualche millisecondo
    const buone: Voce[] = [];
    for (const v of voci) {
      if (buone.length < 60) {
        const m = mess.get(v.chi)!;
        if (!controllate.has(m.id)) controllate.set(m.id, autentico(m));
        if (!controllate.get(m.id)) continue;
      }
      buone.push(v);
    }
    return { voci: buone, risposte };
  };
  await Promise.all(lista.map(async (url) => {
    try {
      const mm = await chiedi(url, { kinds: [TIPO], '#t': [etichetta(percorso)], limit: 500 });
      risposte++;
      for (const m of mm) {
        if (!formaGiusta(m, percorso)) continue;
        const c = mess.get(m.pubkey);
        if (!c || m.created_at > c.created_at) mess.set(m.pubkey, m);
      }
      if (mio && !mm.some((m) => m.id === mio.id)) manca.push(url);
      strada?.(fai());
    } catch { /* questo archivio oggi non risponde: ci sono gli altri */ }
  }));
  // la scheda di questo telefono si rimette dove manca: gli archivi pubblici ogni tanto fanno pulizia
  if (mio) {
    const c = mess.get(mio.pubkey);
    if (!c || c.created_at < mio.created_at) mess.set(mio.pubkey, mio);
    for (const url of manca) void consegna(url, mio);
  }
  return fai();
}
const controllate = new Map<string, boolean>();

/** Il nome è libero? Si guarda dappertutto; se non risponde nessuno si dice `null`. */
export async function libero(nome: string): Promise<boolean | null> {
  const r = await Promise.allSettled(archivi().map((u) => chiedi(u, { kinds: [TIPO], '#n': [nomeCercato(nome)], limit: 5 }, 4500)));
  const arrivate = r.filter((x) => x.status === 'fulfilled');
  if (!arrivate.length) return null;
  const mia = io && chiavePubblica(io);
  return !arrivate.some((x) => x.value.some((m) => m?.pubkey !== mia && !ESCLUSI.has(m?.pubkey) && autentico(m)));
}
/** Firma e consegna il punteggio a tutti gli archivi; vero se almeno uno l'ha preso. Se non va, la scheda resta pronta per la prossima volta. */
export async function pubblica(percorso: PercorsoId, v: Impresa): Promise<boolean> {
  const i = await chiSono();
  if (!i) return false;
  const vecchia = i.firmate[percorso];
  // la stessa partita non si rifirma: si riprova a consegnarla
  const m = vecchia && vecchia.content === scriviVoce(i.nome, v) ? vecchia : firma(i, percorso, v);
  i.firmate[percorso] = m;
  ricorda();
  const esiti = await Promise.all(archivi().map((u) => consegna(u, m)));
  return esiti.some(Boolean);
}
