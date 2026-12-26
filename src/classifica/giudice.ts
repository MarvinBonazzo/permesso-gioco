/** Le partite in classifica sono vere? Lo si chiede agli arbitri, che le rigiocano dall'inizio (vedi `src/arbitro`). */
import { MOTORE } from '../arbitro/motore';
import type { Domanda, Risposta } from '../arbitro/aiutante';
import type { Partita } from '../arbitro/arbitro';
import type { ModoId } from '../game/levels';
import type { Voce } from './regole';

const QUI = import.meta.env.BASE_URL;

// ------------------------------------------------------------------ gli arbitri: uno per ogni versione delle regole

type Quesito = Domanda extends infer D ? (D extends Domanda ? Omit<D, 'n'> : never) : never;
const arbitri = new Map<number, Worker>();
const attese = new Map<number, { motore: number; ok: (r: Risposta | null) => void }>();
let contati = 0;
/** un arbitro che non si carica o non risponde si manda via, e chi aspettava lui smette di aspettare */
function congeda(motore: number): void {
  arbitri.get(motore)?.terminate();
  arbitri.delete(motore);
  for (const a of [...attese.values()]) if (a.motore === motore) a.ok(null);
}
function chiama(motore: number): Worker {
  let a = arbitri.get(motore);
  if (!a) {
    a = new Worker(`${QUI}arbitri/${motore}.js`);
    a.onmessage = (e: MessageEvent<Risposta>) => attese.get(e.data.n)?.ok(e.data);
    a.onerror = (e) => { e.preventDefault(); congeda(motore); };
    arbitri.set(motore, a);
  }
  return a;
}
function domanda(motore: number, q: Quesito, attesa: number): Promise<Risposta | null> {
  return new Promise((ok) => {
    const n = ++contati, t = setTimeout(() => congeda(motore), attesa);
    attese.set(n, { motore, ok: (r) => { clearTimeout(t); attese.delete(n); ok(r); } });
    try { chiama(motore).postMessage({ n, ...q }); } catch { congeda(motore); }
  });
}
/** La prova da allegare ai propri punti; null se la partita non torna. */
export async function provaDi(p: Partita, xs: Float32Array): Promise<string | null> {
  return (await domanda(MOTORE, { p, xs }, 40_000))?.prova ?? null;
}

// ------------------------------------------------------------------ quello che si sa già

/** L'albo: le partite già controllate quando il gioco è stato pubblicato, e quelle di prima che ci fossero le prove. */
let albo: Promise<ReadonlySet<string> | null> | null = null;
let noto: ReadonlySet<string> | null = null;
const corto = (id: string): string => id.slice(0, 16);
export function leggiAlbo(): Promise<unknown> {
  return (albo ??= fetch(`${QUI}albo.json`).then(async (r) => (r.ok ? new Set(((await r.json()) as { buone: string[] }).buone) : null)).catch(() => null).then((a) => {
    if (!a) albo = null; // la prossima volta si riprova
    return (noto = a);
  }));
}
const POSTO = 'permesso.visti', TANTI = 800;
let visti: Map<string, 0 | 1> | null = null;
function memoria(): Map<string, 0 | 1> {
  if (visti) return visti;
  try { visti = new Map(JSON.parse(localStorage.getItem(POSTO) ?? '[]') as [string, 0 | 1][]); } catch { visti = new Map(); }
  return visti;
}
export function segna(id: string, buona: boolean): void {
  const m = memoria();
  m.set(corto(id), buona ? 1 : 0);
  try { localStorage.setItem(POSTO, JSON.stringify([...m].slice(-TANTI))); } catch { /* memoria non disponibile */ }
}
/** se neanche l'arbitro di oggi si carica (un browser vecchio), si mostra quello che c'è */
let senza = false;
const persi = new Set<string>();
/** vero o falso se si sa già, null se la partita è ancora da guardare */
export function verdetto(v: Voce): boolean | null {
  const id = corto(v.id);
  if (noto?.has(id)) return true;
  if (!v.prova) return !noto; // senza prova vale solo chi è nell'albo; se l'albo non è arrivato ci si fida
  const m = memoria().get(id);
  if (m !== undefined) return m === 1;
  return senza ? true : persi.has(id) ? false : null;
}
export async function giudica(v: Voce, percorso: ModoId): Promise<void> {
  const q = v.prova!;
  const r = await domanda(q.m, { p: { chi: v.chi, percorso, gettone: q.g, tel: v.tel, punti: v.punti, metri: v.metri, vestiti: v.vestiti, tempo: v.tempo }, prova: q.p }, 20_000);
  if (r) segna(v.id, !r.motivo);
  else if (q.m === MOTORE && !(await domanda(MOTORE, { p: {} as Partita, prova: '' }, 10_000))) senza = true;
  else persi.add(corto(v.id));
}
