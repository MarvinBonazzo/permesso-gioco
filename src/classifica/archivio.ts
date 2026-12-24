/**
 * La classifica di tutti, senza un server nostro: chi finisce una partita la firma col soprannome che vuole e la affida a più archivi pubblici
 * (rete Nostr, https://github.com/nostr-protocol/nips, messaggi di tipo 30078). Chi guarda la classifica li interroga tutti e mette insieme le risposte.
 * La chiave nasce sul telefono la prima volta e resta lì: così lo stesso soprannome sullo stesso telefono migliora il suo posto invece di averne due.
 */
import { schnorr, hashes } from '@noble/secp256k1';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import type { PercorsoId } from '../game/levels';
import { casella, chiaveNome, etichetta, idVoce, leggiVoce, ordina, scheda, scriviVoce, type Impresa, type Voce } from './regole';

hashes.sha256 = sha256;

const ARCHIVI = ['wss://relay.primal.net', 'wss://nos.lol', 'wss://relay.nostr.net', 'wss://relay.snort.social', 'wss://nostr.mom'];
/** chiavi da non mostrare: l'unico modo per togliere un nome dalla classifica */
const ESCLUSI: ReadonlySet<string> = new Set<string>([]);
const TIPO = 30078;

interface Messaggio { id: string; pubkey: string; created_at: number; kind: number; tags: string[][]; content: string; sig: string }
/** questo telefono: la chiave, l'ultimo soprannome usato, e le schede firmate, casella per casella (per rimandarle dove mancano) */
interface Io { chiave: string; nome: string; dal: number; firmate: Record<string, Messaggio> }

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
  if (altro && (!io || altro.dal < io.dal)) io = altro; // vale sempre la chiave nata per prima
  if (io) {
    // i primi iscritti avevano una scheda sola per percorso: si rimettono tutte in ordine per casella
    io.firmate = Object.fromEntries(Object.values(io.firmate ?? {}).filter((m) => Array.isArray(m?.tags)).map((m) => [casellaDi(m), m]));
    ricorda();
  }
  return io;
}
function ricorda(): void {
  if (!io) return;
  try { localStorage.setItem(POSTO, JSON.stringify(io)); } catch { /* memoria non disponibile */ }
  void nelCassetto(io);
}
/** La prima volta che si condivide qualcosa nasce la chiave di questo telefono. */
async function questoTelefono(): Promise<Io> {
  const gia = await chiSono();
  if (gia) return gia;
  io = { chiave: bytesToHex(crypto.getRandomValues(new Uint8Array(32))), nome: '', dal: Math.floor(Date.now() / 1000), firmate: {} };
  ricorda();
  // si chiede al browser di non buttare via questi dati quando fa pulizia (Firefox farebbe comparire una domanda: lì si lascia stare)
  if (!/Firefox/.test(navigator.userAgent)) navigator.storage?.persist?.().catch(() => undefined);
  return io;
}
export const chiavePubblica = (i: Io): string => bytesToHex(schnorr.getPublicKey(hexToBytes(i.chiave)));

// ------------------------------------------------------------------ firme

const impronta = (m: Omit<Messaggio, 'id' | 'sig'>): Uint8Array => sha256(utf8ToBytes(JSON.stringify([0, m.pubkey, m.created_at, m.kind, m.tags, m.content])));
function firma(i: Io, percorso: PercorsoId, nome: string, v: Impresa, dal: number): Messaggio {
  const d = casella(percorso, nome), ora = Math.max(Math.floor(Date.now() / 1000), (i.firmate[d]?.created_at ?? 0) + 1);
  const m = {
    pubkey: chiavePubblica(i),
    created_at: ora,
    kind: TIPO,
    tags: [['d', d], ['t', etichetta(percorso)], ['alt', 'Punteggio di Permesso!, un gioco da browser']],
    content: scriviVoce(nome, v, Math.min(dal, ora)),
  };
  const id = impronta(m);
  return { ...m, id: bytesToHex(id), sig: bytesToHex(schnorr.sign(id, hexToBytes(i.chiave))) };
}
const casellaDi = (m: Messaggio): string => String(m.tags.find((t) => t[0] === 'd')?.[1] ?? '');
/** le prime schede non avevano il soprannome nella casella: valgono ancora */
const delPercorso = (m: Messaggio, p: PercorsoId): boolean => casellaDi(m) === scheda(p) || casellaDi(m).startsWith(`${scheda(p)}/`);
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
  m.created_at < Date.now() / 1000 + 900 && typeof m.content === 'string' && Array.isArray(m.tags) && delPercorso(m, percorso) && !ESCLUSI.has(m.pubkey);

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

/** Tutte le schede di un percorso: gli archivi ne danno poche centinaia per volta, si va indietro finché ne arrivano di nuove. */
async function tutte(url: string, percorso: PercorsoId): Promise<Messaggio[]> {
  const per = new Map<string, Messaggio>();
  let fino: number | undefined;
  for (let giro = 0; giro < 6; giro++) {
    let mm: Messaggio[];
    try {
      mm = await chiedi(url, { kinds: [TIPO], '#t': [etichetta(percorso)], limit: 500, ...(fino ? { until: fino } : {}) });
    } catch (e) {
      if (giro) break; // la prima parte è arrivata: ci si accontenta
      throw e;
    }
    const prima = per.size;
    for (const m of mm) if (typeof m?.id === 'string') per.set(m.id, m);
    if (mm.length < 100 || per.size === prima) break;
    fino = Math.min(...mm.map((m) => Number(m?.created_at) || Infinity));
    if (!Number.isFinite(fino)) break;
  }
  return [...per.values()];
}

export interface Classifica {
  voci: Voce[];
  /** quanti archivi hanno risposto */
  risposte: number;
}
/** Interroga gli archivi tutti insieme; `strada` riceve la classifica ogni volta che arriva una risposta nuova. */
export async function scarica(percorso: PercorsoId, strada?: (c: Classifica) => void): Promise<Classifica> {
  const mess = new Map<string, Messaggio>();
  const manca: [string, Messaggio][] = [];
  let risposte = 0;
  const mie = Object.values(io?.firmate ?? {}).filter((m) => delPercorso(m, percorso));
  const lista = archivi();
  const posto = (m: Messaggio): string => `${m.pubkey}/${casellaDi(m)}`;
  const fai = (): Classifica => {
    const lette: Voce[] = [], dette = new Map<string, Messaggio>();
    for (const m of mess.values()) {
      const v = leggiVoce(m.pubkey, m.created_at, m.content, percorso);
      if (!v) continue;
      lette.push(v);
      dette.set(`${idVoce(v)}/${v.punti}`, m);
    }
    // le firme si controllano solo a chi si vede in cima: sul telefono ognuna costa qualche millisecondo
    const buone: Voce[] = [];
    for (const v of ordina(lette)) {
      if (buone.length < 60) {
        const m = dette.get(`${idVoce(v)}/${v.punti}`)!;
        if (!controllate.has(m.id)) controllate.set(m.id, autentico(m));
        if (!controllate.get(m.id)) continue;
      }
      buone.push(v);
    }
    return { voci: buone, risposte };
  };
  await Promise.all(lista.map(async (url) => {
    try {
      const mm = await tutte(url, percorso);
      risposte++;
      for (const m of mm) {
        if (!formaGiusta(m, percorso)) continue;
        const c = mess.get(posto(m));
        if (!c || m.created_at > c.created_at) mess.set(posto(m), m);
      }
      for (const mia of mie) if (!mm.some((m) => m.id === mia.id)) manca.push([url, mia]);
      strada?.(fai());
    } catch { /* questo archivio oggi non risponde: ci sono gli altri */ }
  }));
  // le schede di questo telefono si rimettono dove mancano: gli archivi pubblici ogni tanto fanno pulizia
  for (const mia of mie) {
    const c = mess.get(posto(mia));
    if (!c || c.created_at < mia.created_at) mess.set(posto(mia), mia);
  }
  for (const [url, mia] of manca.slice(0, 40)) void consegna(url, mia);
  return fai();
}
const controllate = new Map<string, boolean>();

export interface Consegna {
  /** almeno un archivio l'ha presa */
  presa: boolean;
  /** con lo stesso soprannome c'era già una partita migliore: resta quella, e questi sono i suoi punti */
  meglio: number | null;
}
/** Firma la partita col soprannome scelto e la consegna a tutti gli archivi. Se nessuno risponde resta qui, pronta per la prossima volta. */
export async function pubblica(percorso: PercorsoId, nome: string, v: Impresa): Promise<Consegna> {
  const i = await questoTelefono();
  i.nome = nome;
  let prima: Messaggio | null = null, punti = 0, dal = Infinity;
  for (const m of Object.values(i.firmate)) {
    const w = delPercorso(m, percorso) ? leggiVoce(m.pubkey, m.created_at, m.content, percorso) : null;
    if (!w || chiaveNome(w.nome) !== chiaveNome(nome)) continue;
    dal = Math.min(dal, w.dal);
    if (w.punti > punti) [punti, prima] = [w.punti, m];
  }
  // la stessa partita non si rifirma: si riprova a consegnarla
  const m = prima && punti >= v.punti ? prima : firma(i, percorso, nome, v, dal);
  i.firmate[casellaDi(m)] = m;
  ricorda();
  const esiti = await Promise.all(archivi().map((u) => consegna(u, m)));
  return { presa: esiti.some(Boolean), meglio: punti > v.punti ? punti : null };
}
