/**
 * Generatore del percorso.
 *
 * Una partita è una sequenza di "ondate". Ogni ondata ha un punto d'incontro `sc`
 * (metri lungo il percorso) e un orologio proprio: `tau` = secondi che mancano
 * all'incontro se il protagonista va alla velocità nominale. Tutto quello che i
 * turisti fanno è una funzione di `tau`, quindi la partita è ripetibile dal seme.
 *
 * Regola di onestà: dopo aver messo ogni ondata, un "protagonista grasso" largo quanto
 * il varco minimo del livello deve riuscire a passare muovendosi a velocità laterale
 * comoda. Se non ci riesce, l'ondata viene rifatta. In più nessuna fila deve sembrare
 * una parete: da `PORTA.da` secondi prima dell'incontro un passaggio si vede sempre.
 * E dietro a un varco unico non c'è nessuno nascosto: vedi `STRETTOIA`.
 */
import { Rng, clamp, lerp, smooth } from './rng';
import { CORSIA, CORSIE, COURSE_LEN, LANE_HALF, LEVELS, MURO, PERCORSO, PLAYER, PORTA, STRETTOIA, levelAt, scegliPercorso, speedAt, type LevelDef, type Pattern, type PercorsoId } from './levels';

export const KINDS = [
  'selfie', 'mappa', 'gelato', 'trolley', 'cappellone', 'guida', 'fotografo',
  'zaino', 'telefono', 'calzini', 'buste', 'innamorata', 'innamorato', 'bastoncini', 'calciante',
] as const;
export type Kind = (typeof KINDS)[number];

/** Mezza larghezza d'ingombro per tipo (m). */
export const KIND_HALF: Record<Kind, number> = {
  selfie: 0.29, mappa: 0.31, gelato: 0.29, trolley: 0.29, cappellone: 0.32, guida: 0.29, fotografo: 0.33,
  zaino: 0.33, telefono: 0.28, calzini: 0.32, buste: 0.35, innamorata: 0.28, innamorato: 0.29, bastoncini: 0.33, calciante: 0.34,
};
/** Secondi fra il varco e il calciante che gli fa la guardia: pochi per far paura, abbastanza per girargli attorno. */
export const DIFESA: [number, number] = [0.64, 0.78];
export const BODY_HALF_DEPTH = 0.2;

/** Spostamento laterale: da x0 a x1 fra tauFrom (inizio) e tauTo (fine), con tauFrom > tauTo. */
export interface Move {
  from: number;
  to: number;
  x0: number;
  x1: number;
  /** secondi di anticipo con cui compare il segno a terra (0 = niente segno) */
  warn: number;
}

export interface Sweep {
  /** lato verso cui spazza il bastone, visto dal protagonista: -1 sinistra, +1 destra */
  side: number;
  len: number;
  from: number;
  to: number;
  warn: number;
}

/** Zig-zag di chi cammina guardando il telefono: ondeggia attorno alla sua strada, e all'incontro è in `x`. */
export interface Onda { amp: number; per: number; fase: number; warn: number }
/** Giravolta con lo zaino: fra `from` e `to` occupa `largo` metri in più tutt'intorno. */
export interface Giro { from: number; to: number; largo: number; warn: number }

/** Una fiammata (o uno spuntone di ghiaccio) esce da terra: prima si accendono le crepe, poi fra `from` e `to` non si passa. */
export interface Fuoco { from: number; to: number; warn: number }
/** mezza profondità di una fiammata, e quanto davanti a chi lo spinge sta il centro del masso (m) */
export const FUOCO_HD = 0.26, MASSO_AVANTI = 0.7;

export interface TouristDef {
  id: number;
  wave: number;
  kind: Kind;
  /** punto d'incontro nominale (m) */
  sc: number;
  /** velocità di camminata verso il protagonista (m/s) */
  w: number;
  x: number;
  hw: number;
  moves: Move[];
  /** si ferma di colpo quando tau scende sotto questo valore */
  stop?: number;
  stopWarn?: number;
  sweep?: Sweep;
  trolley?: boolean;
  /** compare che non può urtare: solo scena */
  leader?: boolean;
  /** fa la guardia dietro a un varco unico: si vede da lontano, e almeno un lato è sempre libero */
  difensore?: boolean;
  /** il calciante che, all'ultimo, corre a tappare una delle due porte */
  chiude?: boolean;
  onda?: Onda;
  giro?: Giro;
  /** cammina all'indietro per inquadrare meglio: dà le spalle a chi arriva */
  spalle?: boolean;
  /** fermo in posa per la foto */
  posa?: boolean;
  /** sta col naso alla vetrina (1 = bottega a destra di chi corre), finché non fa un passo indietro in mezzo alla strada */
  vetrina?: -1 | 1;
  /** statua vivente: sembra un monumento, poi salta di lato */
  statua?: boolean;
  /** non è una persona: è l'Inferno che si apre */
  fuoco?: Fuoco;
  /** spinge un masso di questo raggio (m) */
  masso?: number;
  /** a braccetto: 1 con chi ha a destra, -1 a sinistra, 0 da tutt'e due le parti (visto da chi corre) */
  catena?: -1 | 0 | 1;
  group?: number;
  seed: number;
}

export interface WaveDef {
  id: number;
  level: number;
  pattern: Pattern;
  sc: number;
  /** posizione del protagonista a cui parte l'orologio dell'ondata */
  sAct: number;
  /** durata nominale dall'attivazione all'incontro (s) */
  T: number;
  v: number;
  golden: number;
  gap: number;
  tourists: TouristDef[];
}

export interface LaundryDef {
  level: number;
  s: number;
  x: number;
}

/** Un fiorino d'oro per terra: sta un po' fuori mano, ma chi lo vuole ci arriva e fa in tempo a tornare. */
export interface FiorinoDef { s: number; x: number; gruppo: number }

export interface Course {
  percorso: PercorsoId;
  seed: number;
  waves: WaveDef[];
  laundry: LaundryDef[];
  fiorini: FiorinoDef[];
  /** traiettoria sicura campionata ogni PATH_DT secondi di corsa nominale */
  safe: Float32Array;
  safeS: Float32Array;
  retries: number;
}

export const PATH_DT = 1 / 30;
/** secondi di anticipo con cui un'ondata entra in scena */
export const HORIZON = 11;
export const TROLLEY_LAG = 0.4;
export const TROLLEY_BACK = 0.72;
export const TROLLEY_HALF = 0.2;
export const TROLLEY_HALF_DEPTH = 0.2;
export const STICK_HALF = 0.09;
/** dove sta chi guarda una vetrina: sul marciapiede, fuori dalla corsia (m dal centro) */
export const VETRINA_X = 3.4;

/** Tempo proprio del turista: 0 quando il protagonista lo incontra andando a velocità nominale. */
export function ownTau(t: TouristDef, wave: WaveDef, tauWave: number): number {
  return tauWave + (t.sc - wave.sc) / wave.v;
}

export function touristS(t: TouristDef, tau: number): number {
  if (t.stop !== undefined) return t.sc + t.w * Math.max(0, tau - t.stop);
  return t.sc + t.w * tau;
}

export function touristX(t: TouristDef, tau: number): number {
  let x = t.x;
  for (const m of t.moves) {
    if (tau >= m.from) return m.x0;
    if (tau > m.to) return lerp(m.x0, m.x1, smooth((m.from - tau) / (m.from - m.to)));
    x = m.x1;
  }
  const o = t.onda;
  if (o) x += o.amp * (Math.sin((tau / o.per) * Math.PI * 2 + o.fase) - Math.sin(o.fase));
  return x;
}

/** 0..1: quanto è aperta la giravolta */
export function giroAmount(g: Giro, tau: number): number {
  if (tau >= g.from || tau <= g.to) return 0;
  return smooth(clamp((g.from - tau) / 0.16, 0, 1)) * smooth(clamp((tau - g.to) / 0.16, 0, 1));
}

/** 0 = bastone puntato in avanti, 1 = tutto di lato */
export function sweepAmount(sw: Sweep, tau: number): number {
  if (tau >= sw.from) return 0;
  if (tau <= sw.to) return 1;
  return smooth((sw.from - tau) / (sw.from - sw.to));
}

export interface Box {
  s: number;
  x: number;
  hw: number;
  hd: number;
}

/** Ingombri di un turista all'istante tau. Riempie `out` e ritorna quanti sono. */
export function touristBoxes(t: TouristDef, tau: number, out: Box[]): number {
  const s = touristS(t, tau);
  const x = touristX(t, tau);
  let n = 0;
  const put = (bs: number, bx: number, hw: number, hd: number): void => {
    const b = out[n] ?? (out[n] = { s: 0, x: 0, hw: 0, hd: 0 });
    b.s = bs; b.x = bx; b.hw = hw; b.hd = hd;
    n++;
  };
  if (t.fuoco) {
    if (tau < t.fuoco.from && tau > t.fuoco.to) put(s, x, t.hw, FUOCO_HD);
    return n;
  }
  if (t.masso) put(s - MASSO_AVANTI, x, t.masso, t.masso * 0.8);
  const g = t.giro ? giroAmount(t.giro, tau) * t.giro.largo : 0;
  put(s, x, t.hw + g, BODY_HALF_DEPTH + g);
  if (t.trolley) {
    put(s + TROLLEY_BACK, touristX(t, tau + TROLLEY_LAG), TROLLEY_HALF, TROLLEY_HALF_DEPTH);
  }
  if (t.sweep) {
    const a = sweepAmount(t.sweep, tau) * (Math.PI / 2);
    const sx = Math.sin(a) * t.sweep.side;
    const cs = Math.cos(a);
    for (let i = 1; i <= 3; i++) {
      const r = (t.sweep.len * i) / 3;
      put(s - cs * r, x + sx * r, STICK_HALF + 0.04, 0.12);
    }
  }
  return n;
}

// ---------------------------------------------------------------- verifica

const CELL = 0.04;
const CELLS = Math.round((LANE_HALF * 2) / CELL) + 1;
const cellX = (i: number): number => -LANE_HALF + i * CELL;

/** Tabella tempo → posizione nominale, passo PATH_DT. */
function nominalTimeline(): Float32Array {
  const arr: number[] = [];
  let s = 0;
  while (s < COURSE_LEN + 4) {
    arr.push(s);
    s += speedAt(s) * PATH_DT;
  }
  return Float32Array.from(arr);
}
export let NOMINAL_S = nominalTimeline();
const TABELLE = new Map<PercorsoId, Float32Array>([[PERCORSO.id, NOMINAL_S]]);

/** Cambia percorso: livelli, lunghezza e tabella dei tempi. */
export function usaPercorso(id: PercorsoId): void {
  if (id === PERCORSO.id) return;
  scegliPercorso(id);
  NOMINAL_S = TABELLE.get(PERCORSO.id) ?? nominalTimeline();
  TABELLE.set(PERCORSO.id, NOMINAL_S);
}

export function nominalTimeAt(s: number): number {
  let lo = 0;
  let hi = NOMINAL_S.length - 1;
  while (lo < hi - 1) {
    const m = (lo + hi) >> 1;
    if (NOMINAL_S[m] <= s) lo = m;
    else hi = m;
  }
  const k = (s - NOMINAL_S[lo]) / Math.max(1e-6, NOMINAL_S[hi] - NOMINAL_S[lo]);
  return (lo + clamp(k, 0, 1)) * PATH_DT;
}

function sAtNominalTime(t: number): number {
  if (t <= 0) return t * LEVELS[0].speed;
  const i = Math.min(NOMINAL_S.length - 1, Math.floor(t / PATH_DT));
  const j = Math.min(NOMINAL_S.length - 1, i + 1);
  return lerp(NOMINAL_S[i], NOMINAL_S[j], t / PATH_DT - i);
}

/** Celle vietate al centro di un protagonista largo 2*half, al passo k. */
function markBlocked(waves: WaveDef[], k: number, half: number, out: Uint8Array, boxes: Box[]): void {
  out.fill(0);
  const s = NOMINAL_S[k];
  const t = k * PATH_DT;
  const wall = LANE_HALF - half + 1e-6;
  for (let i = 0; i < CELLS; i++) if (Math.abs(cellX(i)) > wall) out[i] = 1;
  for (const w of waves) {
    const tau = nominalTimeAt(w.sc) - t;
    if (tau > 3 || tau < -3) continue;
    for (const q of w.tourists) {
      const n = touristBoxes(q, ownTau(q, w, tau), boxes);
      for (let b = 0; b < n; b++) {
        const bx = boxes[b];
        if (Math.abs(bx.s - s) > bx.hd + 0.16 + 0.12) continue;
        const r = bx.hw + half;
        const i0 = Math.max(0, Math.ceil((bx.x - r + LANE_HALF) / CELL));
        const i1 = Math.min(CELLS - 1, Math.floor((bx.x + r + LANE_HALF) / CELL));
        for (let i = i0; i <= i1; i++) out[i] = 1;
      }
    }
  }
}

function spread(prev: Uint8Array, blocked: Uint8Array, reach: number, out: Uint8Array): boolean {
  let any = false;
  // dilatazione di `reach` celle, senza attraversare quelle vietate
  for (let i = 0; i < CELLS; i++) out[i] = prev[i] && !blocked[i] ? 1 : 0;
  for (let r = 0; r < reach; r++) {
    let carry = 0;
    for (let i = 0; i < CELLS; i++) {
      const cur = out[i];
      if (!blocked[i] && (cur === 1 || carry === 1 || (i + 1 < CELLS && out[i + 1] === 1))) {
        if (cur === 0) out[i] = 2;
      }
      carry = cur === 1 ? 1 : 0;
    }
    for (let i = 0; i < CELLS; i++) if (out[i] === 2) out[i] = 1;
  }
  for (let i = 0; i < CELLS; i++) if (out[i]) { any = true; break; }
  return any;
}

/** Larghezza (m) del passaggio più grande nella fila attorno a `sc`, quando all'incontro mancano `tau` secondi. */
export function passaggio(ts: readonly TouristDef[], sc: number, tau: number): number {
  const pieni: [number, number][] = [];
  for (const t of ts) {
    if (Math.abs(t.sc - sc) > 0.45) continue;
    if (t.fuoco && tau >= t.fuoco.from) continue;
    const x = touristX(t, tau);
    const r = Math.max(t.hw, t.masso ?? 0) + (t.giro ? giroAmount(t.giro, tau) * t.giro.largo : 0);
    pieni.push([x - r, x + r]);
    if (t.sweep) {
      const l = Math.sin((sweepAmount(t.sweep, tau) * Math.PI) / 2) * (t.sweep.len + STICK_HALF) * t.sweep.side;
      pieni.push(l > 0 ? [x, x + l] : [x + l, x]);
    }
  }
  pieni.sort((a, b) => a[0] - b[0]);
  let largo = 0;
  let fin = -LANE_HALF;
  for (const [a, b] of pieni) {
    largo = Math.max(largo, a - fin);
    fin = Math.max(fin, b);
  }
  return Math.max(largo, LANE_HALF - fin);
}

/** Vero se da vicino nessuna fila dell'ondata è mai una parete chiusa. */
export function sempreAperta(ts: readonly TouristDef[]): boolean {
  // la statua salta in un attimo: con lei si guarda più fitto
  const passo = ts.some((t) => t.statua) ? 0.02 : 0.05;
  for (const t of ts) for (let tau = PORTA.da; tau > -0.05; tau -= passo) if (passaggio(ts, t.sc, tau) < PORTA.min) return false;
  return true;
}

/** Un varco unico: quando ci si passa e in che punto della strada sta. */
export interface Strettoia { t: number; x: number; largo: number }

const scatole: Box[] = [];
/** Vero se il protagonista, all'istante `t` della corsa nominale e nel punto x, toccherebbe qualcuno di quell'ondata. */
function tocca(w: WaveDef, t: number, x: number, senzaDifesa = false): boolean {
  const s = sAtNominalTime(t), tau = nominalTimeAt(w.sc) - t;
  for (const q of w.tourists) {
    if (Math.abs(q.sc - s) > 5 || (senzaDifesa && q.difensore)) continue;
    const n = touristBoxes(q, ownTau(q, w, tau), scatole);
    for (let i = 0; i < n; i++) {
      const b = scatole[i];
      if (Math.abs(b.s - s) < b.hd + PLAYER.halfDepth && Math.abs(b.x - x) < b.hw + PLAYER.halfFront) return true;
    }
  }
  return false;
}
/** Le file di un'ondata che lasciano un varco solo. */
export function strettoie(w: WaveDef): Strettoia[] {
  const out: Strettoia[] = [], file: number[] = [], D = 0.05, H = PLAYER.halfFront;
  for (const sc of w.tourists.filter((q) => !q.difensore).map((q) => q.sc).sort((a, b) => a - b)) if (!file.length || sc - file[file.length - 1] > 0.45) file.push(sc);
  for (const sc of file) {
    const t = nominalTimeAt(sc + 0.15);
    let da = 0, a = 0, gruppi = 0, prima = false;
    for (let x = -LANE_HALF + H; x <= LANE_HALF - H + 1e-6; x += D) {
      const libero = !tocca(w, t, x) && !tocca(w, t - 0.04, x) && !tocca(w, t + 0.04, x);
      if (libero && !prima) { gruppi++; da = x; }
      if (libero) a = x;
      prima = libero;
    }
    const largo = a - da + 2 * H;
    if (gruppi === 1 && largo <= STRETTOIA.unico) out.push({ t, x: (a + da) / 2, largo });
  }
  return out;
}
/** Secondi di strada libera per chi passa in mezzo al varco e tira dritto. I calcianti non contano: loro si vedono apposta. */
export function liberoDietro(v: Strettoia, ondate: readonly WaveDef[], fino: number = STRETTOIA.dietro): number {
  for (let t = v.t + 0.06; t < v.t + fino; t += 1 / 60) for (const w of ondate) if (tocca(w, t, v.x, true)) return t - v.t;
  return fino;
}

/** velocità laterale "comoda" usata per garantire la strada libera (m/s) */
export const COMFORT = 2.8 * CORSIA;

// ---------------------------------------------------------------- ondate

interface Ctx {
  rng: Rng;
  lv: LevelDef;
  sc: number;
  v: number;
  prev: number;
  dt: number;
  prog: number;
  nextId: () => number;
  wave: number;
  final: boolean;
}

/** fin dove può stare di fianco chi poi si sposta (m) */
const BORDO = LANE_HALF - 0.36;
const WALKERS: Kind[] = ['mappa', 'gelato', 'cappellone', 'fotografo', 'zaino', 'telefono', 'calzini', 'buste', 'bastoncini'];

function mk(c: Ctx, kind: Kind, x: number, o: Partial<TouristDef> = {}): TouristDef {
  const hw = KIND_HALF[kind];
  return {
    id: c.nextId(), wave: c.wave, kind, sc: c.sc, w: 1.15, x: clamp(x, -LANE_HALF + hw * 0.6, LANE_HALF - hw * 0.6), hw,
    moves: [], seed: Math.floor(c.rng.next() * 1e9), ...o,
  };
}

function warnFor(c: Ctx): number {
  return c.lv.warn > 0 && c.rng.chance(c.lv.warnChance) ? c.lv.warn : 0;
}

/** Aggiunge un cambio di traiettoria che finisce in t.x. */
function addMove(c: Ctx, t: TouristDef, from: number, endTau?: number, dur?: number): void {
  const to = endTau ?? c.rng.range(0.32, 0.55);
  const d = dur ?? clamp(Math.abs(from - t.x) * 0.55, 0.38, 0.75);
  t.moves.push({ from: to + d, to, x0: from, x1: t.x, warn: warnFor(c) });
}

/** Il centro della corsia più vicina a x che può ospitare un varco largo `gap`; nelle corsie di bordo il varco grande si appoggia al muro. */
function inCorsia(x: number, gap: number): number {
  const lim = LANE_HALF - gap / 2;
  return clamp(CORSIE.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a)), -lim, lim);
}

/** Sceglie la corsia del prossimo varco: raggiungibile, ma di solito diversa dalla precedente. */
function pickGolden(c: Ctx, gap: number): number {
  const reach = COMFORT * 0.8 * Math.max(0.25, c.dt - 0.18);
  const posti = CORSIE.map((x) => inCorsia(x, gap)).filter((x) => Math.abs(x - c.prev) <= reach);
  const altrove = posti.filter((x) => Math.abs(x - c.prev) > 0.6);
  // dove le file sono fittissime cambiare corsia ogni volta sarebbe disumano: ogni tanto si resta dov'è
  if (altrove.length && !c.rng.chance(reach < 1.65 ? 0.32 : 0.06)) return c.rng.pick(altrove);
  return posti.length ? c.rng.pick(posti) : inCorsia(c.prev, gap);
}

/** Posizioni occupate ai due lati del varco. */
function fillSides(c: Ctx, xg: number, gap: number, fill: number, hw = 0.31, tight = 0.32): number[] {
  const xs: number[] = [];
  const pitch = hw * 2 + tight;
  const put = (edge: number, dir: number, end: number): void => {
    let x = edge + dir * hw;
    let first = true;
    while (dir > 0 ? x <= end - hw * 0.55 : x >= end + hw * 0.55) {
      const covers = Math.abs(x - c.prev) < 0.5;
      if (first || covers || c.rng.chance(fill)) xs.push(x);
      first = false;
      x += dir * (pitch + c.rng.range(0, 0.16));
    }
  };
  put(xg + gap / 2, 1, LANE_HALF);
  put(xg - gap / 2, -1, -LANE_HALF);
  return xs;
}

function clashes(ts: TouristDef[], cand: TouristDef): boolean {
  for (const o of ts) {
    if (Math.abs(o.sc - cand.sc) > 0.75) continue;
    for (const tau of [4, 1.4, 1.0, 0.7, 0.4, 0]) {
      if (Math.abs(touristX(o, tau) - touristX(cand, tau)) < (o.hw + cand.hw) * 0.92) return true;
    }
  }
  return false;
}

function buildWave(c: Ctx, pattern: Pattern, gap: number, xg: number): TouristDef[] {
  const { rng, lv } = c;
  const ts: TouristDef[] = [];
  const add = (t: TouristDef): boolean => {
    if (clashes(ts, t)) return false;
    ts.push(t);
    return true;
  };
  const w = rng.range(1.0, 1.35);
  const walker = (): Kind => rng.pick(WALKERS);
  /** punto fuori dal varco, preferibilmente dove si trova adesso il protagonista */
  const blockX = (hw: number): number => {
    const need = gap / 2 + hw;
    if (Math.abs(c.prev - xg) >= need) return c.prev + rng.range(-0.15, 0.15);
    const side = c.prev >= xg ? 1 : -1;
    const a = xg + side * need;
    if (Math.abs(a) < LANE_HALF - hw * 0.5) return a;
    return xg - side * need;
  };

  switch (pattern) {
    case 'singolo': {
      const k = walker();
      const t = mk(c, k, blockX(KIND_HALF[k]), { w });
      if (rng.chance(lv.move)) {
        const from = clamp(t.x + rng.sign() * rng.range(0.9, 1.6), -BORDO, BORDO);
        if (Math.abs(from - t.x) > 0.5) addMove(c, t, from);
      }
      add(t);
      if (rng.chance(lv.fill)) {
        const k2 = walker();
        const side = t.x > xg ? -1 : 1;
        add(mk(c, k2, xg + side * (gap / 2 + KIND_HALF[k2] + rng.range(0, 0.5)), { w: w * 0.95, sc: c.sc + rng.range(-0.6, 0.6) }));
      }
      break;
    }
    case 'fila': {
      for (const x of fillSides(c, xg, gap, lv.fill)) {
        const t = mk(c, walker(), x, { w, sc: c.sc + rng.range(-0.35, 0.35) });
        if (rng.chance(lv.move * 0.7)) {
          // prima dello spostamento sta dove poi si aprirà il varco, o più in fuori
          const dir = Math.sign(xg - x) || 1;
          const from = rng.chance(0.7) ? x + dir * rng.range(0.6, 1.2) : x - dir * rng.range(0.6, 1.1);
          if (Math.abs(from) < BORDO + 0.1) addMove(c, t, from);
        }
        if (!add(t) && t.moves.length) {
          t.moves = [];
          add(t);
        }
      }
      break;
    }
    case 'fermo': {
      // guardano la Cupola e si piantano: la fila si sfalsa all'improvviso
      const xs = fillSides(c, xg, gap, lv.fill);
      const stopper = rng.int(0, Math.max(0, xs.length - 1));
      xs.forEach((x, i) => {
        const t = mk(c, i === stopper ? rng.pick(['fotografo', 'cappellone', 'gelato', 'mappa'] as Kind[]) : walker(), x, {
          w: w * 1.1, sc: c.sc + (i === stopper ? 0 : rng.range(-0.9, 0.9)),
        });
        if (i === stopper || rng.chance(0.3)) {
          t.stop = rng.range(1.0, 1.7);
          t.stopWarn = lv.warn > 0 && rng.chance(lv.warnChance) ? lv.warn : 0;
        }
        add(t);
      });
      break;
    }
    case 'trolley': {
      const x1 = blockX(0.3);
      const t = mk(c, 'trolley', x1, { w: w * 1.08, trolley: true });
      const dir = x1 > xg ? 1 : -1;
      const from = clamp(x1 + dir * rng.range(0.7, 1.4), -BORDO, BORDO);
      if (Math.abs(from - x1) > 0.45) addMove(c, t, from, rng.range(0.4, 0.65), rng.range(0.6, 0.85));
      add(t);
      for (const x of fillSides(c, xg, gap, lv.fill * 0.8)) {
        if (Math.abs(x - x1) < 0.75) continue;
        const twin = rng.chance(0.25);
        add(mk(c, twin ? 'trolley' : walker(), x, { w, trolley: twin, sc: c.sc + rng.range(-0.3, 0.5) }));
      }
      break;
    }
    case 'selfie': {
      // il bastone chiude un lato: il varco sta dall'altra parte
      const side = c.prev >= xg ? -1 : 1;
      const len = rng.range(0.95, 1.2);
      let x = xg - side * (gap / 2 + 0.29);
      let sweepSide = -side;
      if (Math.abs(x) > LANE_HALF - 0.2) {
        x = xg + side * (gap / 2 + 0.29);
        sweepSide = side;
      }
      const to = rng.range(0.3, 0.5);
      add(mk(c, 'selfie', x, {
        w: w * 0.8,
        sweep: { side: sweepSide, len, from: to + rng.range(0.4, 0.6), to, warn: warnFor(c) },
      }));
      for (const fx of fillSides(c, xg, gap, lv.fill * 0.7)) {
        const inStick = sweepSide > 0 ? fx > x - 0.5 && fx < x + len + 0.45 : fx < x + 0.5 && fx > x - len - 0.45;
        if (inStick) continue;
        add(mk(c, walker(), fx, { w, sc: c.sc + rng.range(-0.3, 0.3) }));
      }
      break;
    }
    case 'coppia': {
      const splits = rng.chance(0.6);
      const g2 = gap / 2;
      if (splits) {
        // camminano a braccetto, poi si aprono e si passa in mezzo
        const a = mk(c, 'innamorata', xg - g2 - 0.28, { w, group: 1 });
        const b = mk(c, 'innamorato', xg + g2 + 0.29, { w, group: 1 });
        const to = rng.range(0.38, 0.6);
        const d = rng.range(0.4, 0.55);
        const warn = warnFor(c);
        a.moves.push({ from: to + d, to, x0: xg - 0.3, x1: a.x, warn });
        b.moves.push({ from: to + d, to, x0: xg + 0.31, x1: b.x, warn });
        add(a);
        add(b);
        // la coppia sta in mezzo: ai lati si lascia aria, perché un passaggio si veda anche prima
        for (const x of fillSides(c, xg, gap + 1.35, Math.min(0.45, lv.fill))) add(mk(c, walker(), x, { w, sc: c.sc + rng.range(-0.3, 0.3) }));
      } else {
        // sono separati e si riuniscono: il varco in mezzo sparisce
        const side = c.prev >= xg ? 1 : -1;
        let mid = xg + side * (g2 + 0.6);
        if (Math.abs(mid) > LANE_HALF - 0.55) mid = xg - side * (g2 + 0.6);
        const a = mk(c, 'innamorata', mid - 0.3, { w, group: 1 });
        const b = mk(c, 'innamorato', mid + 0.31, { w, group: 1 });
        const to = rng.range(0.35, 0.55);
        const warn = warnFor(c);
        a.moves.push({ from: to + 0.5, to, x0: Math.max(-BORDO, mid - rng.range(0.8, 1.1)), x1: a.x, warn });
        b.moves.push({ from: to + 0.5, to, x0: Math.min(BORDO, mid + rng.range(0.8, 1.1)), x1: b.x, warn });
        add(a);
        add(b);
        for (const x of fillSides(c, xg, gap, lv.fill * 0.8)) {
          if (Math.abs(x - mid) < 1.0) continue;
          add(mk(c, walker(), x, { w, sc: c.sc + rng.range(-0.3, 0.3) }));
        }
      }
      break;
    }
    case 'comitiva': {
      // la guida con l'ombrello davanti, tre file dietro; il varco scorre di lato
      const rows = lv.id >= 6 ? 3 : rng.int(2, 3);
      const drift = clamp(rng.sign() * rng.range(0.7, 1.3), -LANE_HALF + gap / 2 - xg, LANE_HALF - gap / 2 - xg);
      const to = rng.range(0.35, 0.55);
      const d = rng.range(0.6, 0.85);
      const warn = warnFor(c);
      const rowGap = 0.95;
      const step = rng.range(-0.05, 0.05); // il corridoio resta dentro la sua corsia
      for (let r = 0; r < rows; r++) {
        const sc = c.sc + r * rowGap;
        const gx = clamp(xg + step * r, -LANE_HALF + gap / 2, LANE_HALF - gap / 2);
        const xs = fillSides(c, gx, gap, lv.fill, 0.31, 0.26);
        for (const x of xs) {
          const nearest = Math.abs(Math.abs(x - gx) - gap / 2 - 0.31) < 0.05;
          const leader = r === 0 && nearest && !ts.some((q) => q.kind === 'guida');
          const t = mk(c, leader ? 'guida' : rng.pick(WALKERS), x, { w: 1.1, sc, group: 2, leader });
          const from = t.x + drift;
          if (Math.abs(from) < LANE_HALF - 0.12) t.moves.push({ from: to + d + r * 0.1, to: to + r * 0.02, x0: from, x1: t.x, warn: r === 0 ? warn : 0 });
          if (!clashes(ts, t)) ts.push(t);
          else if (t.moves.length) {
            t.moves = [];
            add(t);
          }
        }
      }
      break;
    }
    case 'attraversa': {
      // taglia la strada in diagonale: bisogna passargli dietro (o davanti)
      const n = lv.id >= 6 ? 2 : rng.int(1, 2);
      for (let i = 0; i < n; i++) {
        const dir = i === 0 ? (c.prev >= xg ? 1 : -1) : -1;
        const x1 = i === 0 ? blockX(0.3) : xg - (c.prev >= xg ? 1 : -1) * (gap / 2 + 0.33);
        if (Math.abs(x1) > LANE_HALF - 0.15) continue;
        const from = clamp(x1 - dir * rng.range(1.5, 2.6), -BORDO - 0.15, BORDO + 0.15);
        const t = mk(c, walker(), x1, { w: 0.8, sc: c.sc + i * 0.8 });
        const d = clamp(Math.abs(from - x1) / 1.7, 0.6, 1.5);
        t.moves.push({ from: 0.12 + d, to: 0.12, x0: from, x1, warn: warnFor(c) });
        add(t);
      }
      for (const x of fillSides(c, xg, gap, lv.fill * 0.55)) add(mk(c, walker(), x, { w, sc: c.sc + rng.range(-0.2, 0.6) }));
      break;
    }
    case 'slalom': {
      // due file ravvicinate con i varchi sfalsati di una corsia
      const verso = rng.sign(), shift = inCorsia(xg + (Math.abs(xg + verso * CORSIA) > 2.1 * CORSIA ? -verso : verso) * CORSIA, gap) - xg;
      const back = c.v * Math.max(STRETTOIA.dietro + 0.06, 0.5 + Math.abs(shift) / COMFORT);
      for (const x of fillSides(c, xg, gap, lv.fill)) add(mk(c, walker(), x, { w, sc: c.sc }));
      for (const x of fillSides({ ...c, prev: xg }, xg + shift, gap, lv.fill)) {
        add(mk(c, walker(), x, { w, sc: c.sc + back }));
      }
      break;
    }
    case 'muro': {
      // tutti gomito a gomito tranne in un punto. La porta è sempre aperta, ma spesso la fila intera
      // fa due passi di lato, come i granchi: bisogna starle dietro
      const rows = c.final ? 1 : rng.int(1, 2);
      const scorre = !c.final && rng.chance(MURO.scorre);
      const drift = scorre ? clamp(rng.sign() * rng.range(0.65, 1.15), -LANE_HALF + gap / 2 - xg, LANE_HALF - gap / 2 - xg) : 0;
      const to = rng.range(0.4, 0.6), d = rng.range(0.5, 0.7), warn = warnFor(c);
      for (let r = 0; r < rows; r++) {
        const fila = fillSides(c, xg, gap, 1, 0.31, 0.1).sort((a, b) => (drift < 0 ? b - a : a - b));
        // da dove partono: chi finirebbe oltre il bordo della strada aspetta in coda dietro all'ultimo
        let ultimo = Infinity, coda = 0;
        for (const x of fila) {
          const da = clamp(x + drift, -LANE_HALF + 0.2, LANE_HALF - 0.2);
          if (Math.abs(da - ultimo) < 0.5) coda++;
          else ultimo = da;
          if (coda && r) break;
          const t = mk(c, walker(), x, { w: c.final ? 0.9 : 1.0, sc: c.sc + r * 0.85 + coda * 0.5, group: scorre ? 3 : undefined });
          if (Math.abs(drift) > 0.4) t.moves.push({ from: to + d, to, x0: da, x1: t.x, warn: r === 0 ? warn : 0 });
          ts.push(t);
        }
      }
      break;
    }
    case 'finta': {
      // fa per andare di là, ci ripensa e torna: gli occhi mentono, il segno a terra dice la verità
      const n = lv.id >= 5 && rng.chance(0.5) ? 2 : 1;
      const s0 = c.prev >= xg ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const side = i ? -s0 : s0;
        const k = walker(), hw = KIND_HALF[k];
        const t = mk(c, k, xg + side * (gap / 2 + hw + rng.range(0, 0.08)), { w, sc: c.sc + i * 0.15 });
        if (Math.abs(t.x - (xg + side * (gap / 2 + hw))) > 0.2) continue;
        const to = rng.range(0.34, 0.48), d = rng.range(0.34, 0.46), pausa = rng.range(0.08, 0.2), d0 = rng.range(0.36, 0.48);
        const falso = t.x - side * rng.range(0.7, 1.05);
        t.moves.push({ from: to + d + pausa + d0, to: to + d + pausa, x0: clamp(t.x + side * rng.range(0, 0.35), -BORDO, BORDO), x1: falso, warn: 0 });
        t.moves.push({ from: to + d, to, x0: falso, x1: t.x, warn: warnFor(c) });
        add(t);
      }
      for (const x of fillSides(c, xg, gap, lv.fill * 0.75)) add(mk(c, walker(), x, { w, sc: c.sc + rng.range(-0.25, 0.4) }));
      break;
    }
    case 'zigzag': {
      // il naso sul telefono e i piedi dove capita
      const n = lv.id >= 4 && rng.chance(0.55) ? 2 : 1;
      const per = rng.range(1.35, 1.9), amp = lv.id < 4 ? rng.range(0.32, 0.5) : rng.range(0.42, 0.72), fase = rng.range(0, Math.PI * 2);
      const x1 = blockX(0.28);
      add(mk(c, 'telefono', x1, { w: w * 0.95, onda: { amp, per, fase, warn: warnFor(c) } }));
      if (n === 2) add(mk(c, 'telefono', xg + (x1 > xg ? -1 : 1) * (gap / 2 + 0.3), { w: w * 0.95, sc: c.sc + 0.5, onda: { amp: amp * 0.9, per, fase: fase + Math.PI, warn: warnFor(c) } }));
      for (const x of fillSides(c, xg, gap, lv.fill * 0.6)) add(mk(c, walker(), x, { w: w * 0.95, sc: c.sc + rng.range(-0.2, 0.5) }));
      break;
    }
    case 'indietro': {
      // indietreggia per farci stare tutta la Cupola, e non guarda chi ha dietro
      const x1 = blockX(0.33);
      const t = mk(c, 'fotografo', x1, { w: 0.7, spalle: true });
      const from = clamp(x1 + (rng.chance(0.65) ? Math.sign(xg - x1) || 1 : rng.sign()) * rng.range(0.7, 1.15), -BORDO, BORDO);
      if (Math.abs(from - x1) > 0.45) addMove(c, t, from, rng.range(0.3, 0.45), rng.range(0.4, 0.6));
      add(t);
      // chi si fa fotografare sta in posa qualche passo più in là
      add(mk(c, rng.pick(['cappellone', 'calzini', 'buste', 'gelato'] as Kind[]), x1 + rng.range(-0.3, 0.3), { w: 0, stop: 60, sc: c.sc + rng.range(2.2, 2.8), posa: true }));
      for (const x of fillSides(c, xg, gap, lv.fill * 0.75)) add(mk(c, walker(), x, { w, sc: c.sc + rng.range(-0.3, 0.4) }));
      break;
    }
    case 'catena': {
      // amici a braccetto che cantano: ondeggiano tutti insieme da una parte all'altra, come un cancello
      const n = lv.id >= 5 && rng.chance(0.5) ? 4 : 3;
      const passo = 0.61, largo = n * passo;
      let side = c.prev >= xg ? 1 : -1;
      const sta = (q: number): boolean => Math.abs(xg + q * (gap / 2 + largo)) < LANE_HALF + 0.22;
      if (!sta(side)) side = -side;
      if (!sta(side)) return [];
      const mid = xg + side * (gap / 2 + largo / 2);
      const giu = clamp(mid - side * rng.range(0.85, 1.35), -LANE_HALF + largo / 2 - 0.1, LANE_HALF - largo / 2 + 0.1);
      const to = rng.range(0.36, 0.5), d = rng.range(0.5, 0.65), warn = warnFor(c), pausa = rng.range(0.05, 0.2);
      for (let i = 0; i < n; i++) {
        const o = (i - (n - 1) / 2) * passo;
        const t = mk(c, rng.pick(['calzini', 'zaino', 'cappellone', 'bastoncini', 'gelato'] as Kind[]), mid + o, { w: 1.05, group: 4, catena: i === 0 ? 1 : i === n - 1 ? -1 : 0, hw: 0.3 });
        t.x = mid + o;
        if (Math.abs(giu - mid) > 0.4) {
          t.moves.push({ from: to + d * 2 + pausa, to: to + d + pausa, x0: mid + o, x1: giu + o, warn: 0 });
          t.moves.push({ from: to + d, to, x0: giu + o, x1: mid + o, warn });
        }
        ts.push(t);
      }
      for (const x of fillSides(c, xg, gap, lv.fill * 0.5)) add(mk(c, walker(), x, { w: 1.05, sc: c.sc + rng.range(0, 0.4) }));
      break;
    }
    case 'giravolta': {
      // si gira a guardare indietro e lo zaino fa piazza pulita: bisogna lasciargli spazio
      const largo = 0.3, need = gap / 2 + KIND_HALF.zaino + largo;
      let side = c.prev >= xg ? 1 : -1;
      if (Math.abs(xg + side * need) > LANE_HALF - 0.15) side = -side;
      const t = mk(c, 'zaino', xg + side * need, { w: w * 0.9, giro: { from: rng.range(0.42, 0.56), to: rng.range(-0.42, -0.3), largo, warn: warnFor(c) } });
      if (Math.abs(t.x - (xg + side * need)) > 0.05) return [];
      add(t);
      for (const x of fillSides(c, xg, gap, lv.fill * 0.8)) if (Math.abs(x - t.x) > 0.95) add(mk(c, walker(), x, { w, sc: c.sc + rng.range(-0.25, 0.4) }));
      break;
    }
    case 'vetrine': {
      // col naso alla vetrina; poi un passo indietro per vederla meglio, in mezzo alla strada e senza guardare
      const n = rng.chance(0.7) ? 2 : 1, s0 = c.prev >= xg ? 1 : -1;
      for (let i = 0; i < 2 && ts.length < n; i++) {
        const side = (i ? -s0 : s0) as -1 | 1, k = rng.pick(['telefono', 'buste', 'cappellone', 'fotografo', 'gelato'] as Kind[]);
        const x1 = xg + side * (gap / 2 + KIND_HALF[k] + rng.range(0, 0.1));
        if (Math.abs(x1) > LANE_HALF - 0.45) continue;
        const t = mk(c, k, x1, { w: 0, stop: 60, sc: c.sc + ts.length * rng.range(0.1, 0.7), vetrina: side });
        const to = rng.range(0.32, 0.46), d = clamp((VETRINA_X - Math.abs(x1)) / 3, 0.45, 0.9);
        t.moves.push({ from: to + d, to, x0: side * VETRINA_X, x1: t.x, warn: warnFor(c) });
        add(t);
      }
      if (!ts.length) return [];
      for (const x of fillSides(c, xg, gap, lv.fill * 0.8)) add(mk(c, walker(), x, { w, sc: c.sc + rng.range(-0.25, 0.4) }));
      break;
    }
    case 'statua': {
      // sta immobile dov'è il varco buono e sembra un monumento: all'ultimo salta di lato, piedistallo e tutto
      const x1 = blockX(KIND_HALF.zaino);
      const t = mk(c, 'zaino', x1, { w: 0, stop: 60, statua: true });
      if (Math.abs(t.x - x1) > 0.05) return [];
      const verso = Math.sign(xg - x1) || 1, from = clamp(xg + verso * rng.range(-0.15, 0.2), -BORDO, BORDO), to = rng.range(0.32, 0.44);
      t.moves.push({ from: to + rng.range(0.3, 0.4), to, x0: from, x1, warn: Math.max(0.42, warnFor(c)) });
      add(t);
      for (const x of fillSides(c, xg, gap, lv.fill * 0.8)) add(mk(c, walker(), x, { w, sc: c.sc + rng.range(-0.25, 0.45) }));
      break;
    }
    case 'fiammata': {
      const fuoco = (x: number, sc: number, hw = 0.4): void => {
        const from = rng.range(0.3, 0.44);
        ts.push(mk(c, 'zaino', x, { x, hw, w: 0, stop: 60, sc, fuoco: { from, to: -0.4, warn: rng.range(0.62, 0.8) } }));
      };
      const altre = CORSIE.map((x) => inCorsia(x, gap)).filter((x) => Math.abs(x - xg) > gap + 0.05);
      if (altre.length && rng.chance(0.62)) {
        // due porte, e in una si apre la terra: di solito quella più comoda
        const falsa = altre.reduce((a, b) => (Math.abs(b - c.prev) < Math.abs(a - c.prev) ? b : a));
        for (const x of fillSides(c, xg, gap, 1, 0.31, 0.1)) if (Math.abs(x - falsa) > gap / 2 + 0.27) ts.push(mk(c, walker(), x, { w: 1.0 }));
        fuoco(falsa, c.sc, 0.44);
      } else {
        // brucia tutta la strada, meno una corsia
        for (const x of fillSides(c, xg, gap, 1, 0.42, 0.06)) fuoco(clamp(x, -LANE_HALF + 0.3, LANE_HALF - 0.3), c.sc, 0.42);
      }
      break;
    }
    case 'masso': {
      // avari e prodighi: chi spinge il masso taglia la strada senza guardare
      const R = 0.46, need = gap / 2 + R + 0.03;
      let side = c.prev >= xg ? 1 : -1;
      if (Math.abs(xg + side * need) > LANE_HALF - 0.3) side = -side;
      const x1 = xg + side * need, dir = -side;
      if (Math.abs(x1) > LANE_HALF - 0.3) return [];
      const from = clamp(x1 + dir * rng.range(1.5, 2.4), -BORDO + 0.1, BORDO - 0.1), to = rng.range(0.26, 0.36);
      if (Math.abs(from - x1) < 0.9) return [];
      const t = mk(c, walker(), x1, { x: x1, w: 1.3, sc: c.sc + MASSO_AVANTI, masso: R });
      t.moves.push({ from: to + clamp(Math.abs(from - x1) / 2.6, 0.45, 0.95), to, x0: from, x1, warn: Math.max(0.4, warnFor(c)) });
      ts.push(t);
      for (const x of fillSides(c, xg, gap, lv.fill)) if (Math.abs(x - x1) > R + 0.42) add(mk(c, walker(), x, { w, sc: c.sc + rng.range(0, 0.4) }));
      break;
    }
    case 'trappola': {
      // due porte, e dietro un calciante che all'ultimo corre a tapparne una: di solito la più comoda
      const altre = CORSIE.map((x) => inCorsia(x, gap)).filter((x) => Math.abs(x - xg) > gap + 0.7);
      if (!altre.length) return [];
      const falsa = altre.reduce((a, b) => (Math.abs(b - c.prev) < Math.abs(a - c.prev) ? b : a));
      for (const x of fillSides(c, xg, gap, 1, 0.31, 0.1)) {
        if (Math.abs(x - falsa) < gap / 2 + 0.29) continue;
        ts.push(mk(c, walker(), x, { w: 1.0 }));
      }
      const to = rng.range(0.3, 0.4);
      const t = mk(c, 'calciante', falsa, { w: 0.35, sc: c.sc + rng.range(0.95, 1.2), chiude: true });
      const da = clamp((xg + falsa) / 2, falsa - 1.25, falsa + 1.25);
      t.moves.push({ from: to + rng.range(0.3, 0.38), to, x0: da, x1: t.x, warn: Math.max(0.5, lv.warn) });
      ts.push(t);
      break;
    }
  }
  return ts;
}

/** ultimo punto (m) occupato da un'ondata */
function waveEnd(w: WaveDef): number {
  let e = w.sc;
  for (const t of w.tourists) e = Math.max(e, t.sc + (t.trolley ? 0.5 : 0));
  return e;
}
function waveStart(w: WaveDef): number {
  let e = w.sc;
  for (const t of w.tourists) e = Math.min(e, t.sc - (t.sweep ? 0.9 : 0));
  return e;
}

export function generateCourse(seed: number): Course {
  const rng = new Rng(seed);
  const waves: WaveDef[] = [];
  const laundry: LaundryDef[] = [];
  let ids = 0;
  let retries = 0;

  const steps = NOMINAL_S.length;
  /** insiemi raggiungibili a ogni passo */
  const sets: Uint8Array[] = new Array(steps);
  const blockedAt: Uint8Array[] = new Array(steps);
  for (let i = 0; i < steps; i++) {
    sets[i] = new Uint8Array(CELLS);
    blockedAt[i] = new Uint8Array(CELLS);
  }
  const boxes: Box[] = [];
  const halfFor = (s: number): number => levelAt(clamp(s, 0, COURSE_LEN - 0.01)).minGap / 2;
  const reach = Math.floor((COMFORT * PATH_DT) / CELL + 1e-6);

  /** Propaga gli insiemi raggiungibili dal passo k0 al passo k1. */
  const propagate = (k0: number, k1: number): boolean => {
    for (let k = k0; k <= k1; k++) {
      const recent = waves.length > 5 ? waves.slice(-5) : waves;
      markBlocked(recent, k, halfFor(NOMINAL_S[k]), blockedAt[k], boxes);
      if (k === 0) {
        for (let i = 0; i < CELLS; i++) sets[0][i] = blockedAt[0][i] ? 0 : 1;
        continue;
      }
      if (!spread(sets[k - 1], blockedAt[k], reach, sets[k])) return false;
    }
    return true;
  };

  let done = 0;
  propagate(0, 0);
  let prev = 0;
  let prevT = 0;
  /** gli ultimi varchi unici: chi arriva dopo non ci si può piazzare dietro */
  let varchi: Strettoia[] = [];

  for (const lv of LEVELS) {
    let t = nominalTimeAt(lv.from + lv.free);
    const tEnd = nominalTimeAt(lv.to - lv.tail);
    let laundryAt = lv.laundry ? lerp(lv.from + lv.free, lv.to - lv.tail, rng.range(0.38, 0.72)) : Infinity;
    let last: Pattern | '' = '';
    while (t < tEnd) {
      const sc = sAtNominalTime(t);
      const prog = clamp((sc - lv.from - lv.free) / (lv.to - lv.from - lv.free), 0, 1);
      const final = lv === LEVELS[LEVELS.length - 1] && sc > COURSE_LEN - MURO.ultimi;
      const v = speedAt(sc);
      const waveId = waves.length;
      let placed = false;
      const keepIds = ids;
      for (let attempt = 0; attempt < 40 && !placed; attempt++) {
        ids = keepIds;
        const sub = new Rng((seed ^ (waveId * 7919 + attempt * 104729 + 13)) >>> 0);
        const relax = attempt > 12 ? Math.min(0.5, (attempt - 12) * 0.03) : 0;
        const c: Ctx = {
          rng: sub, lv, sc, v, prev, dt: t - prevT, prog, nextId: () => ids++, wave: waveId, final,
        };
        let gap = sub.range(lv.gap[0], lerp(lv.gap[1], lv.gap[0] + 0.12, prog * 0.6)) + relax;
        let xg = pickGolden(c, gap);
        let pattern: Pattern = final ? 'muro' : sub.weighted(lv.weights);
        if (pattern === last && sub.chance(0.6)) pattern = sub.weighted(lv.weights);
        if (attempt > 24) pattern = 'singolo';
        if (pattern === 'muro') {
          const [a, b] = final ? MURO.finale : MURO.porta;
          gap = sub.range(a, b) + relax;
        }
        xg = inCorsia(xg, gap);
        const tourists = buildWave(c, pattern, gap, xg);
        if (!tourists.length || !sempreAperta(tourists)) continue;
        const wave: WaveDef = {
          id: waveId, level: lv.id, pattern, sc, sAct: sAtNominalTime(t - HORIZON), T: HORIZON, v, golden: xg, gap, tourists,
        };
        if (lv.chiuso && waveEnd(wave) > lv.chiuso) continue;
        const nuovi = strettoie(wave), prima = waves.slice(-2);
        if (varchi.some((q) => liberoDietro(q, [wave]) < STRETTOIA.dietro) || nuovi.some((q) => liberoDietro(q, [...prima, wave]) < STRETTOIA.dietro)) continue;
        const d = nuovi[nuovi.length - 1];
        // solo dietro all'ultima fila dell'ondata: in mezzo a due file sarebbe un tappo, non un difensore
        if (lv.difesa && d && attempt < 24 && d.t > nominalTimeAt(waveEnd(wave)) - 0.14 && sAtNominalTime(d.t + DIFESA[1]) < (lv.chiuso ?? COURSE_LEN - 2) && sub.chance(lv.difesa)) {
          tourists.push(mk(c, 'calciante', d.x + sub.range(-0.1, 0.1), { sc: sAtNominalTime(d.t + sub.range(...DIFESA)), w: 0.4, difensore: true }));
        }
        waves.push(wave);
        // riparte da poco prima dell'ondata: le code delle ondate vicine possono sovrapporsi
        const k0 = Math.max(1, Math.floor(nominalTimeAt(waveStart(wave) - 1.4) / PATH_DT));
        // fin dove si era già arrivati: l'ultimo dell'ondata prima (un calciante) può stare più avanti di questa, e si deve passare ancora
        const k1 = Math.min(steps - 1, Math.max(done, Math.ceil(nominalTimeAt(waveEnd(wave) + 1.1) / PATH_DT)));
        if (done < k0 - 1) propagate(done + 1, k0 - 1);
        if (propagate(k0, k1)) {
          done = k1;
          placed = true;
          varchi = [...varchi, ...nuovi].slice(-3);
          last = pattern;
          prev = xg;
          if (pattern === 'slalom') {
            const back = tourists[tourists.length - 1];
            if (back.sc > sc + 0.5) prev = centerOf(sets[k1]);
          }
        } else {
          waves.pop();
          retries++;
          // rimette a posto gli insiemi calcolati senza l'ondata scartata
          propagate(k0, Math.max(k1, done));
        }
      }
      const end = placed ? nominalTimeAt(waveEnd(waves[waves.length - 1])) : t;
      if (placed && sc > laundryAt) {
        // i panni stanno in fuori rispetto al varco buono, un attimo prima dell'ondata successiva
        const side = prev > 0 ? -1 : 1;
        laundry.push({ level: lv.id, s: sAtNominalTime(end + 0.42), x: side * rng.range(1.35, 1.95) });
        laundryAt = Infinity;
        t = end + 0.55;
        prevT = end;
      }
      prevT = placed ? end : prevT;
      // girato attorno al calciante, la fila dopo è già lì
      const difeso = placed && waves[waves.length - 1].tourists.some((q) => q.difensore);
      const beat = lerp(lv.beat[0], lv.beat[1], prog) * rng.range(0.88, 1.12) * (difeso ? 0.68 : 1);
      t = Math.max(t, end) + beat;
      // dopo una strettoia la fila seguente lascia il tempo di vederla
      const v0 = varchi[varchi.length - 1];
      if (v0) t = Math.max(t, v0.t + STRETTOIA.dietro + 0.1);
    }
  }
  if (done < steps - 1) propagate(done + 1, steps - 1);

  // Ripercorre gli insiemi all'indietro per ricavare una traiettoria sicura esplicita.
  const safe = new Float32Array(steps);
  let i = nearestSet(sets[steps - 1], CELLS >> 1);
  safe[steps - 1] = cellX(i);
  for (let k = steps - 2; k >= 0; k--) {
    let best = -1;
    let bestScore = Infinity;
    for (let j = Math.max(0, i - reach); j <= Math.min(CELLS - 1, i + reach); j++) {
      if (!sets[k][j]) continue;
      // preferisce stare fermo e lontano dai bordi
      const score = Math.abs(j - i) + edgeCost(sets[k], j) * 0.6;
      if (score < bestScore) {
        bestScore = score;
        best = j;
      }
    }
    if (best < 0) best = nearestSet(sets[k], i);
    i = best;
    safe[k] = cellX(i);
  }
  return { seed, percorso: PERCORSO.id, waves, laundry, fiorini: semina(seed, sets, safe, laundry), safe, safeS: NOMINAL_S, retries };
}

/** Tre fiorini in fila dove la strada è libera, a un passo o due dalla via più comoda. Un caso a parte: le file di turisti restano quelle. */
function semina(seed: number, sets: Uint8Array[], safe: Float32Array, laundry: LaundryDef[]): FiorinoDef[] {
  const rng = new Rng((seed ^ 0x5f10a1) >>> 0), out: FiorinoDef[] = [];
  let gruppo = 0;
  for (const lv of LEVELS) {
    const da = lv.from + Math.min(lv.free, 12), a = (lv.chiuso ?? lv.to - lv.tail) - 5, quanti = Math.max(2, Math.round((a - da) / 34));
    for (let g = 0; g < quanti; g++) {
      for (let prova = 0; prova < 40; prova++) {
        const PASSI = prova < 20 ? 4 : 3; // dove la gente è fitta si mettono un po' più vicini
        const s = lerp(da, a, (g + rng.range(0.15, 0.85)) / quanti), k = Math.round(nominalTimeAt(s) / PATH_DT);
        if (k + PASSI * 2 + 15 >= safe.length || laundry.some((l) => Math.abs(l.s - s) < 7)) continue;
        const x = inCorsia(safe[k] + rng.sign() * rng.range(0.65, 1.7), 0), j = Math.round((x + LANE_HALF) / CELL);
        if (Math.abs(x - safe[k]) < 0.5 || Math.abs(x - safe[k + PASSI * 2 + 15]) > 1.5 * CORSIA) continue;
        if (![0, 1, 2].every((i) => sets[k + i * PASSI][j]) || !tornabile(sets, safe, k + PASSI * 2, j)) continue;
        for (let i = 0; i < 3; i++) out.push({ s: NOMINAL_S[k + i * PASSI], x, gruppo });
        gruppo++;
        break;
      }
    }
  }
  return out;
}

/** Preso l'ultimo fiorino si fa in tempo a rimettersi sulla via buona? */
function tornabile(sets: Uint8Array[], safe: Float32Array, k: number, j: number): boolean {
  const passo = Math.max(1, Math.floor((PLAYER.latMax * 0.85 * PATH_DT) / CELL));
  let a = j, b = j;
  for (let n = 1; n <= 15; n++) {
    const s = sets[k + n];
    let na = -1, nb = -1;
    for (let i = Math.max(0, a - passo); i <= Math.min(CELLS - 1, b + passo); i++) if (s[i]) { if (na < 0) na = i; nb = i; }
    if (na < 0) return false;
    a = na;
    b = nb;
    const q = Math.round((safe[k + n] + LANE_HALF) / CELL);
    if (q >= a && q <= b) return true;
  }
  return false;
}

function edgeCost(set: Uint8Array, j: number): number {
  let d = 0;
  while (d < 8 && set[j - d] && set[j + d]) d++;
  return 8 - d;
}
function nearestSet(set: Uint8Array, i: number): number {
  for (let d = 0; d < CELLS; d++) {
    if (set[i - d]) return i - d;
    if (set[i + d]) return i + d;
  }
  return i;
}
function centerOf(set: Uint8Array): number {
  let a = 0;
  let n = 0;
  for (let i = 0; i < CELLS; i++) if (set[i]) { a += cellX(i); n++; }
  return n ? a / n : 0;
}
