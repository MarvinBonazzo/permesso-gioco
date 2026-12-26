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
import { cos, sin } from './esatti';
import { Rng, clamp, lerp, smooth } from './rng';
import { CORSIA, CORSIE, COURSE_LEN, LANE_HALF, LEVELS, MURO, PERCORSO, PLAYER, TAPPA, percorsoDiTappa, PORTA, STRETTOIA, levelAt, scegliPercorso, speedAt, type LevelDef, type Pattern, type PercorsoId } from './levels';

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

/** Zig-zag di chi cammina guardando il telefono: passa nella corsia accanto (`passo` metri) e torna, ogni `per` secondi; da `fine` in poi sta in `x`. */
export interface Onda { passo: number; per: number; fine: number; warn: number }
/** Giravolta con lo zaino: fra `from` e `to` occupa `largo` metri in più tutt'intorno. */
export interface Giro { from: number; to: number; largo: number; warn: number }

/** Una fiammata (o uno spuntone di ghiaccio) esce da terra: prima si accendono le crepe, poi fra `from` e `to` non si passa. */
export interface Fuoco { from: number; to: number; warn: number }
/** mezza profondità di una fiammata, e quanto davanti a chi lo spinge sta il centro del masso (m) */
export const FUOCO_HD = 0.26, MASSO_AVANTI = 0.7;

/** Quello che per la strada c'è e non è una persona: uno stormo che becca, o un tombino da cui sbuca qualcuno (l'orologio è quello delle fiammate). */
export type Cosa = 'piccioni' | 'tombino';
/** Il cane al guinzaglio: trotterella davanti al padrone, poi fra `from` e `to` tira nella corsia accanto e la chiude. */
export interface Cane { side: number; from: number; to: number; warn: number }
/**
 * Il mimo: sta nella corsia di chi corre e lo copia passo passo. Quando all'incontro mancano `fermo` secondi si pianta dov'è,
 * e bisogna scartarlo. Si muove solo fra le corsie `da`..`a` (m), che per il resto sono libere: di fianco si passa sempre.
 */
export interface Mimo { fermo: number; da: number; a: number }
/** da quanti secondi prima comincia a copiare, e a che velocità scivola di lato (m/s) */
export const MIMO = { da: 2.6, lat: 6.5 } as const;
/** Lo sbandieratore: la bandiera chiude la corsia dalla parte opposta a `side`, poi fra `from` e `to` gli passa sopra la testa e chiude quella di `side`. */
export interface Bandiera { side: number; from: number; to: number; warn: number }
/** mezza larghezza della corsia chiusa dalla bandiera (m) */
export const BANDIERA_HALF = 0.4;
/** mezza larghezza del cane, e quanto sta davanti al padrone prima di tirare (m) */
export const CANE_HALF = 0.28, CANE_AVANTI = 0.85;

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
  cosa?: Cosa;
  cane?: Cane;
  /** spinge un masso di questo raggio (m) */
  masso?: number;
  /** quello che spinge è una botte */
  botte?: boolean;
  mimo?: Mimo;
  bandiera?: Bandiera;
  /** quanto svelto si tradisce: moltiplica l'anticipo con cui occhi, spalle e piedi dicono dove andrà (se manca, 1) */
  scatto?: number;
  /** uno della calca: riempie la strada fra una fila e l'altra, e tira dritto */
  calca?: boolean;
  /** in fila a trenino, con le mani sulle spalle di chi ha davanti: 0 è il capotreno */
  vagone?: number;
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
  /** il centro della corsia buona (m) */
  golden: number;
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
  if (o && tau > o.fine) x += o.passo * smooth(0.5 - 0.5 * clamp(cos(((tau - o.fine) / o.per) * Math.PI * 2) * 1.25, -1, 1));
  return x;
}

/** 0..1: quanto è aperta la giravolta */
export function giroAmount(g: Giro, tau: number): number {
  if (tau >= g.from || tau <= g.to) return 0;
  return smooth(clamp((g.from - tau) / 0.16, 0, 1)) * smooth(clamp((tau - g.to) / 0.16, 0, 1));
}

/** 0 = il cane è davanti al padrone, 1 = nella corsia accanto */
export function caneAmount(c: Cane, tau: number): number {
  return tau >= c.from ? 0 : tau <= c.to ? 1 : smooth((c.from - tau) / (c.from - c.to));
}

/** -1 = la bandiera chiude dalla parte opposta a `side`, 0 = è sopra la testa, 1 = chiude dalla parte di `side` */
export function bandieraAmount(b: Bandiera, tau: number): number {
  return tau >= b.from ? -1 : tau <= b.to ? 1 : 2 * smooth((b.from - tau) / (b.from - b.to)) - 1;
}
/** oltre questa inclinazione la bandiera è bassa abbastanza da sbatterci contro */
export const BANDIERA_BASSA = 0.55;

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

/** Ingombri di un turista all'istante tau. Riempie `out` e ritorna quanti sono. `qui`: dove sta davvero, per chi non segue un copione (il mimo). */
export function touristBoxes(t: TouristDef, tau: number, out: Box[], qui?: number): number {
  const s = touristS(t, tau);
  const x = qui ?? touristX(t, tau);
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
  if (t.cane) {
    const a = caneAmount(t.cane, tau);
    put(s - lerp(CANE_AVANTI, 0.1, a), x + t.cane.side * CORSIA * a, CANE_HALF, 0.26);
  }
  if (t.bandiera) {
    const a = bandieraAmount(t.bandiera, tau);
    if (Math.abs(a) > BANDIERA_BASSA) put(s, x + Math.sign(a) * t.bandiera.side * CORSIA, BANDIERA_HALF, 0.16);
  }
  if (t.trolley) {
    put(s + TROLLEY_BACK, touristX(t, tau + TROLLEY_LAG), TROLLEY_HALF, TROLLEY_HALF_DEPTH);
  }
  if (t.sweep) {
    const a = sweepAmount(t.sweep, tau) * (Math.PI / 2);
    const sx = sin(a) * t.sweep.side;
    const cs = cos(a);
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
const TABELLE = new Map<string, Float32Array>([[PERCORSO.id, NOMINAL_S]]);

/** Cambia percorso: livelli, lunghezza e tabella dei tempi. `tappa`: quella della corsa infinita, se è lì che si corre. */
export function usaPercorso(id: PercorsoId, tappa = -1): void {
  if (id === PERCORSO.id && tappa === TAPPA) return;
  scegliPercorso(id, tappa);
  const chiave = tappa < 0 ? id : `${id}/${tappa}`;
  NOMINAL_S = TABELLE.get(chiave) ?? nominalTimeline();
  TABELLE.set(chiave, NOMINAL_S);
}
export const usaTappa = (tappa: number): void => usaPercorso(percorsoDiTappa(tappa), tappa);
/** Ogni tappa ha il suo seme, sempre lo stesso per la stessa partita. */
export const semeDiTappa = (seme: number, tappa: number): number => (Math.imul(seme ^ (tappa * 0x9e3779b1), 0x85ebca6b) >>> 1) + 1;
/** Prepara una tappa della corsa infinita senza toccare il percorso su cui si sta correndo. */
export function generaTappa(tappa: number, seme: number): Course {
  const id = PERCORSO.id, era = TAPPA;
  usaTappa(tappa);
  const c = generateCourse(semeDiTappa(seme, tappa));
  usaPercorso(id, era);
  return c;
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
      if (q.mimo) {
        // il mimo si pianta davanti a chi corre: la strada garantita passa di lì proprio in quel momento, e poi scarta
        const suo = ownTau(q, w, tau);
        if (Math.abs(suo - q.mimo.fermo) < 0.06) for (let i = 0; i < CELLS; i++) if (Math.abs(cellX(i) - q.x) > CORSIA * 0.4) out[i] = 1;
      }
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
    if (t.cane) {
      const l = x + t.cane.side * CORSIA * caneAmount(t.cane, tau);
      pieni.push([l - CANE_HALF, l + CANE_HALF]);
    }
    if (t.bandiera) {
      const a = bandieraAmount(t.bandiera, tau), l = x + Math.sign(a) * t.bandiera.side * CORSIA;
      if (Math.abs(a) > BANDIERA_BASSA) pieni.push([l - BANDIERA_HALF, l + BANDIERA_HALF]);
    }
    if (t.sweep) {
      const l = sin((sweepAmount(t.sweep, tau) * Math.PI) / 2) * (t.sweep.len + STICK_HALF) * t.sweep.side;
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
/** I tratti di strada (da, a) dove il protagonista, all'istante `t` della corsa nominale, toccherebbe qualcuno di quell'ondata. */
function pieno(w: WaveDef, t: number, senzaDifesa = false): number[] {
  const s = sAtNominalTime(t), tau = nominalTimeAt(w.sc) - t, out: number[] = [];
  for (const q of w.tourists) {
    if (Math.abs(q.sc - s) > 2.4 || (senzaDifesa && q.difensore)) continue;
    const n = touristBoxes(q, ownTau(q, w, tau), scatole);
    for (let i = 0; i < n; i++) {
      const b = scatole[i];
      if (Math.abs(b.s - s) < b.hd + PLAYER.halfDepth) out.push(b.x - b.hw - PLAYER.halfFront, b.x + b.hw + PLAYER.halfFront);
    }
  }
  return out;
}
const dentroA = (p: readonly number[], x: number): boolean => { for (let i = 0; i < p.length; i += 2) if (x > p[i] && x < p[i + 1]) return true; return false; };
/** Le file di un'ondata che lasciano un varco solo; con `attorno`, solo quelle vicine a quel punto (m). */
export function strettoie(w: WaveDef, attorno?: number): Strettoia[] {
  const out: Strettoia[] = [], file: number[] = [], D = 0.05, H = PLAYER.halfFront;
  for (const sc of w.tourists.filter((q) => !q.difensore).map((q) => q.sc).sort((a, b) => a - b)) if (!file.length || sc - file[file.length - 1] > 0.45) file.push(sc);
  for (const sc of file) {
    if (attorno !== undefined && Math.abs(sc - attorno) > 1.6) continue;
    const t = nominalTimeAt(sc + 0.15);
    const p = [...pieno(w, t), ...pieno(w, t - 0.04), ...pieno(w, t + 0.04)];
    let da = 0, a = 0, gruppi = 0, prima = false;
    for (let x = -LANE_HALF + H; x <= LANE_HALF - H + 1e-6; x += D) {
      const libero = !dentroA(p, x);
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
  for (let t = v.t + 0.06; t < v.t + fino; t += 1 / 60) for (const w of ondate) if (dentroA(pieno(w, t, true), v.x)) return t - v.t;
  return fino;
}

/** velocità laterale "comoda" usata per garantire la strada libera (m/s) */
export const COMFORT = 2.8 * CORSIA;

/**
 * La calca: quante volte si prova ad aggiungere qualcuno, quanto stanno distanti due che camminano nella stessa corsia (m),
 * quanto spesso ci si mette dove passerebbe chi corre, e quanto spesso si cambia corsia all'ultimo.
 */
const CALCA = { prove: 60, passo: 1.15, noia: 0.8, muove: 0.35 } as const;
/** Vero se `t`, che tira dritto, finirebbe addosso a `q` da quando si vedono bene in poi. */
function addosso(t: TouristDef, w: WaveDef, q: TouristDef, o: WaveDef): boolean {
  const passo = q.masso ? 2.1 : q.trolley || q.cane ? 1.6 : CALCA.passo;
  if (Math.abs(q.sc - t.sc) > passo + 0.7) return false;
  const largo = t.hw + q.hw + 0.12, scarto = (t.sc - w.sc) / w.v, suo = nominalTimeAt(o.sc) - nominalTimeAt(w.sc);
  for (let tau = 1.6; tau > -0.3; tau -= 0.05) {
    const tq = ownTau(q, o, tau - scarto + suo);
    if (Math.abs(touristS(q, tq) - touristS(t, tau)) > passo) continue;
    const x = touristX(t, tau);
    if (q.mimo ? x > q.mimo.da - largo && x < q.mimo.a + largo : Math.abs(touristX(q, tq) - x) < largo + (q.giro?.largo ?? 0)) return true;
    // chi allunga qualcosa nella corsia accanto (bandiera, cane, bastone) la vuole libera
    const lato = q.bandiera || q.sweep || q.cane ? CORSIA + 0.6 : 0;
    if (lato && Math.abs(touristS(q, tq) - touristS(t, tau)) < 0.9 && Math.abs(q.x - x) < lato) return true;
  }
  return false;
}

// ---------------------------------------------------------------- ondate

interface Ctx {
  rng: Rng;
  lv: LevelDef;
  sc: number;
  v: number;
  /** la corsia da cui arriva chi corre */
  prev: number;
  dt: number;
  prog: number;
  nextId: () => number;
  wave: number;
  final: boolean;
}

/**
 * Le corsie si contano da 0 (tutta a sinistra) a 4. Ognuno sta in mezzo alla sua, e chi si sposta va dal mezzo di una al mezzo di un'altra:
 * così, se la corsia dove si corre è libera, non c'è spalla o zaino che ci si possa sporgere.
 */
const ULTIMA = CORSIE.length - 1;
const dentro = (i: number): boolean => i >= 0 && i <= ULTIMA;
const corsiaVicina = (x: number): number => clamp(Math.round(x / CORSIA) + 2, 0, ULTIMA);
const TUTTE = CORSIE.map((_, i) => i);
const WALKERS: Kind[] = ['mappa', 'gelato', 'cappellone', 'fotografo', 'zaino', 'telefono', 'calzini', 'buste', 'bastoncini'];

function mk(c: Ctx, kind: Kind, corsia: number, o: Partial<TouristDef> = {}): TouristDef {
  return {
    id: c.nextId(), wave: c.wave, kind, sc: c.sc, w: 1.15, x: CORSIE[corsia], hw: KIND_HALF[kind],
    moves: [], seed: Math.floor(c.rng.next() * 1e9), ...o,
  };
}

function warnFor(c: Ctx): number {
  return c.lv.warn > 0 && c.rng.chance(c.lv.warnChance) ? c.lv.warn : 0;
}

/** Arriva nella sua corsia partendo dalla corsia `da`. */
function addMove(c: Ctx, t: TouristDef, da: number, endTau?: number, dur?: number): void {
  const to = endTau ?? c.rng.range(0.32, 0.55);
  const d = dur ?? clamp(Math.abs(CORSIE[da] - t.x) * 0.55, 0.38, 0.75);
  t.moves.push({ from: to + d, to, x0: CORSIE[da], x1: t.x, warn: warnFor(c) });
}

/** Sceglie la corsia libera della prossima fila: raggiungibile, ma di solito diversa dalla precedente. */
function pickGolden(c: Ctx): number {
  // per passare basta arrivare al bordo buono della corsia, non per forza al centro
  const reach = (c.lv.lesto ?? COMFORT) * 0.8 * Math.max(0.25, c.dt - 0.18) + 0.45;
  const posti = TUTTE.filter((i) => Math.abs(i - c.prev) * CORSIA <= reach), altrove = posti.filter((i) => i !== c.prev);
  // dove le file sono fittissime cambiare corsia ogni volta sarebbe disumano: ogni tanto si resta dov'è
  if (altrove.length && !c.rng.chance(reach < 2 ? 0.2 : 0.06)) return c.rng.pick(altrove);
  return c.prev;
}

/** Le corsie occupate di una fila che lascia libera la `g`: sempre quelle ai suoi lati e quella di chi arriva, le altre a caso. */
function riempi(c: Ctx, g: number, fill: number, salta: readonly number[] = []): number[] {
  return TUTTE.filter((i) => i !== g && !salta.includes(i) && (Math.abs(i - g) === 1 || i === c.prev || c.rng.chance(fill)));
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

/** Compone una fila (o più d'una) che lascia libera la corsia `g`. */
function buildWave(c: Ctx, pattern: Pattern, g: number): TouristDef[] {
  const { rng, lv } = c;
  const ts: TouristDef[] = [];
  const add = (t: TouristDef): boolean => {
    if (clashes(ts, t)) return false;
    ts.push(t);
    return true;
  };
  const w = rng.range(1.0, 1.35);
  const walker = (): Kind => rng.pick(WALKERS);
  /** gli altri della fila, ognuno nella sua corsia */
  const altri = (fill: number, salta: readonly number[], da: number, a: number, passo = w): void => {
    for (const i of riempi(c, g, fill, salta)) add(mk(c, walker(), i, { w: passo, sc: c.sc + rng.range(da, a) }));
  };
  /** da che parte sta chi arriva, rispetto alla corsia buona; se lì c'è il muro, dall'altra */
  const verso = c.prev === g ? rng.sign() : Math.sign(c.prev - g);
  const lato = (posti = 1): number => (dentro(g + verso * posti) ? verso : -verso);
  /** la corsia da tappare: quella dove si trova adesso il protagonista, o una accanto alla buona */
  const blocco = c.prev === g ? g + lato() : c.prev;

  switch (pattern) {
    case 'singolo': {
      const t = mk(c, walker(), blocco, { w });
      if (rng.chance(lv.move)) addMove(c, t, rng.pick([blocco - 1, blocco + 1].filter(dentro)));
      add(t);
      const altro = g - Math.sign(blocco - g);
      if (dentro(altro) && rng.chance(lv.fill)) add(mk(c, walker(), altro, { w: w * 0.95, sc: c.sc + rng.range(-0.6, 0.6) }));
      break;
    }
    case 'fila': {
      for (const i of riempi(c, g, lv.fill)) {
        const t = mk(c, walker(), i, { w, sc: c.sc + rng.range(-0.35, 0.35) });
        if (rng.chance(lv.move * 0.7)) {
          // prima dello spostamento sta dove poi si aprirà il varco, o più in fuori
          const da = i + (rng.chance(0.7) ? 1 : -1) * Math.sign(g - i);
          if (dentro(da)) addMove(c, t, da);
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
      const file = riempi(c, g, lv.fill), stopper = rng.pick(file);
      for (const i of file) {
        const t = mk(c, i === stopper ? rng.pick(['fotografo', 'cappellone', 'gelato', 'mappa'] as Kind[]) : walker(), i, {
          w: w * 1.1, sc: c.sc + (i === stopper ? 0 : rng.range(-0.9, 0.9)),
        });
        if (i === stopper || rng.chance(0.3)) {
          t.stop = rng.range(1.0, 1.7);
          t.stopWarn = warnFor(c);
        }
        add(t);
      }
      break;
    }
    case 'trolley': {
      const t = mk(c, 'trolley', blocco, { w: w * 1.08, trolley: true });
      const da = blocco + (blocco > g ? 1 : -1);
      addMove(c, t, dentro(da) ? da : 2 * blocco - da, rng.range(0.4, 0.65), rng.range(0.6, 0.85));
      add(t);
      for (const i of riempi(c, g, lv.fill * 0.8, [blocco])) {
        const twin = rng.chance(0.25);
        add(mk(c, twin ? 'trolley' : walker(), i, { w, trolley: twin, sc: c.sc + rng.range(-0.3, 0.5) }));
      }
      break;
    }
    case 'selfie': {
      // il bastone chiude anche la corsia accanto: quella buona sta dall'altra parte
      const side = lato(2), to = rng.range(0.3, 0.5);
      add(mk(c, 'selfie', g + side, {
        w: w * 0.8,
        sweep: { side, len: rng.range(0.98, 1.12), from: to + rng.range(0.4, 0.6), to, warn: warnFor(c) },
      }));
      altri(lv.fill * 0.7, [g + side, g + side * 2], -0.3, 0.3);
      break;
    }
    case 'coppia': {
      const to = rng.range(0.38, 0.58), d = rng.range(0.42, 0.55), warn = warnFor(c);
      const spezza = rng.chance(0.6) && dentro(g - 1) && dentro(g + 1);
      // o si aprono, e si passa in mezzo; o erano separati e si riuniscono, e il varco in mezzo sparisce
      const side = spezza ? rng.sign() : lato(2), i = g + side, j = spezza ? g - side : g + side * 2;
      const coppia = [mk(c, 'innamorata', Math.min(i, j), { w, group: 1 }), mk(c, 'innamorato', Math.max(i, j), { w, group: 1 })];
      const si = coppia.find((t) => t.x === CORSIE[i])!;
      si.moves.push({ from: to + d, to, x0: CORSIE[g], x1: si.x, warn });
      coppia.forEach(add);
      altri(spezza ? Math.min(0.45, lv.fill) : lv.fill * 0.8, [i, j], -0.3, 0.3);
      break;
    }
    case 'comitiva': {
      // la guida con l'ombrello davanti, tre file dietro; il varco scorre di una corsia
      const rows = (lv.grado ?? lv.id) >= 6 ? 3 : rng.int(2, 3), s0 = rng.sign(), drift = dentro(g + s0) ? s0 : -s0;
      const to = rng.range(0.35, 0.55), d = rng.range(0.6, 0.85), warn = warnFor(c);
      for (let r = 0; r < rows; r++) {
        for (const i of riempi(c, g, lv.fill)) {
          const leader = r === 0 && Math.abs(i - g) === 1 && !ts.some((q) => q.kind === 'guida');
          // chi partirebbe da oltre il bordo della strada aspetta in coda dietro all'ultimo
          const fuori = !dentro(i + drift);
          if (fuori && r) continue;
          const t = mk(c, leader ? 'guida' : walker(), i, { w: 1.1, sc: c.sc + r * 0.95 + (fuori ? 0.8 : 0), group: 2, leader });
          if (!fuori) t.moves.push({ from: to + d + r * 0.1, to: to + r * 0.02, x0: CORSIE[i + drift], x1: t.x, warn: r === 0 ? warn : 0 });
          add(t);
        }
      }
      break;
    }
    case 'attraversa': {
      // taglia la strada in diagonale: bisogna passargli dietro (o davanti)
      const n = (lv.grado ?? lv.id) >= 6 ? 2 : rng.int(1, 2);
      for (let k = 0; k < n; k++) {
        const i = k === 0 ? blocco : g - Math.sign(blocco - g);
        if (!dentro(i)) continue;
        const dir = Math.sign(g - i) || 1, salto = lv.corti ? 1 : rng.int(2, 3);
        const da = clamp(i + dir * salto, 0, ULTIMA);
        const t = mk(c, walker(), i, { w: 0.8, sc: c.sc + k * 0.8 });
        addMove(c, t, da, 0.2, clamp((Math.abs(da - i) * CORSIA) / 1.9, 0.6, 1.5));
        add(t);
      }
      altri(lv.fill * 0.55, [], -0.2, 0.6);
      break;
    }
    case 'slalom': {
      // due file ravvicinate con i varchi sfalsati di una corsia
      const s0 = rng.sign(), g2 = dentro(g + s0) ? g + s0 : g - s0;
      const back = c.v * Math.max((lv.dietro ?? STRETTOIA.dietro) + 0.06, (lv.dietro ? 0.25 : 0.4) + CORSIA / (lv.lesto ?? COMFORT));
      for (const i of riempi(c, g, lv.fill)) add(mk(c, walker(), i, { w }));
      for (const i of riempi({ ...c, prev: g }, g2, lv.fill)) add(mk(c, walker(), i, { w, sc: c.sc + back }));
      break;
    }
    case 'muro': {
      // tutti in fila tranne in una corsia. La porta è sempre aperta, ma spesso la fila intera
      // fa due passi di lato, come i granchi: bisogna starle dietro
      const rows = c.final ? 1 : rng.int(1, 2), s0 = rng.sign();
      const drift = !c.final && rng.chance(MURO.scorre) ? (dentro(g + s0) ? s0 : -s0) : 0;
      const to = rng.range(0.4, 0.6), d = rng.range(0.5, 0.7), warn = warnFor(c);
      for (let r = 0; r < rows; r++) for (const i of riempi(c, g, 1)) {
        const fuori = !dentro(i + drift);
        if (fuori && r) continue;
        const t = mk(c, walker(), i, { w: c.final ? 0.9 : 1.0, sc: c.sc + r * 0.85 + (fuori ? 0.6 : 0), group: drift ? 3 : undefined });
        if (drift && !fuori) t.moves.push({ from: to + d, to, x0: CORSIE[i + drift], x1: t.x, warn: r === 0 ? warn : 0 });
        ts.push(t);
      }
      break;
    }
    case 'finta': {
      // fa per andare nella corsia buona, ci ripensa e torna: gli occhi mentono, il segno a terra dice la verità
      const side = lato(), t = mk(c, walker(), g + side, { w });
      const to = rng.range(0.34, 0.48), d = rng.range(0.36, 0.48), pausa = rng.range(0.08, 0.2), d0 = rng.range(0.38, 0.5);
      t.moves.push({ from: to + d + pausa + d0, to: to + d + pausa, x0: t.x, x1: CORSIE[g], warn: 0 });
      t.moves.push({ from: to + d, to, x0: CORSIE[g], x1: t.x, warn: warnFor(c) });
      add(t);
      altri(lv.fill * 0.75, [g + side], -0.25, 0.4);
      break;
    }
    case 'zigzag': {
      // il naso sul telefono e i piedi dove capita: passa da una corsia all'altra e torna
      const per = rng.range(1.3, 1.8), i = blocco, dir = dentro(i + 1) && dentro(i - 1) ? (rng.chance(0.7) ? Math.sign(g - i) : rng.sign()) : dentro(i + 1) ? 1 : -1;
      add(mk(c, 'telefono', i, { w: w * 0.95, onda: { passo: dir * CORSIA, per, fine: rng.range(0.32, 0.46), warn: warnFor(c) } }));
      const j = g - Math.sign(i - g);
      if ((lv.grado ?? lv.id) >= 4 && dentro(j) && rng.chance(0.55)) {
        const v = dentro(2 * j - g) ? 2 * j - g : g;
        add(mk(c, 'telefono', j, { w: w * 0.95, sc: c.sc + 0.8, onda: { passo: CORSIE[v] - CORSIE[j], per, fine: rng.range(0.32, 0.46), warn: warnFor(c) } }));
      }
      altri(lv.fill * 0.6, [i, i + dir], -0.2, 0.5, w * 0.95);
      break;
    }
    case 'indietro': {
      // indietreggia per farci stare tutta la Cupola, e non guarda chi ha dietro
      const t = mk(c, 'fotografo', blocco, { w: 0.7, spalle: true });
      const da = blocco + (rng.chance(0.65) ? Math.sign(g - blocco) : -Math.sign(g - blocco));
      if (dentro(da)) addMove(c, t, da, rng.range(0.3, 0.45), rng.range(0.4, 0.6));
      add(t);
      // chi si fa fotografare sta in posa qualche passo più in là
      add(mk(c, rng.pick(['cappellone', 'calzini', 'buste', 'gelato'] as Kind[]), blocco, { w: 0, stop: 60, sc: c.sc + rng.range(2.2, 2.8), posa: true }));
      altri(lv.fill * 0.75, [blocco], -0.3, 0.4);
      break;
    }
    case 'catena': {
      // amici per mano che cantano, uno per corsia: vanno tutti insieme da una parte e poi tornano, come un cancello
      const side = lato(2), posti = side > 0 ? ULTIMA - g : g, n = posti >= 3 && (lv.grado ?? lv.id) >= 5 && rng.chance(0.5) ? 3 : 2;
      const to = rng.range(0.36, 0.5), d = rng.range(0.5, 0.65), warn = warnFor(c), pausa = rng.range(0.05, 0.2);
      const primo = side > 0 ? g + 1 : g - n;
      for (let k = 0; k < n; k++) {
        const t = mk(c, rng.pick(['calzini', 'zaino', 'cappellone', 'bastoncini', 'gelato'] as Kind[]), primo + k, { w: 1.05, group: 4, catena: k === 0 ? 1 : k === n - 1 ? -1 : 0 });
        const giu = CORSIE[primo + k - side];
        t.moves.push({ from: to + d * 2 + pausa, to: to + d + pausa, x0: t.x, x1: giu, warn: 0 });
        t.moves.push({ from: to + d, to, x0: giu, x1: t.x, warn });
        ts.push(t);
      }
      altri(lv.fill * 0.5, TUTTE.filter((i) => i >= primo && i < primo + n), 0, 0.4, 1.05);
      break;
    }
    case 'giravolta': {
      // si gira a guardare indietro e lo zaino fa piazza pulita: riempie la sua corsia da un bordo all'altro
      const side = lato();
      add(mk(c, 'zaino', g + side, { w: w * 0.9, giro: { from: rng.range(0.42, 0.56), to: rng.range(-0.42, -0.3), largo: 0.22, warn: warnFor(c) } }));
      altri(lv.fill * 0.8, [g + side], -0.25, 0.4);
      break;
    }
    case 'vetrine': {
      // col naso alla vetrina; poi un passo indietro per vederla meglio, in mezzo alla strada e senza guardare
      const n = rng.chance(0.7) ? 2 : 1, s0 = lato();
      for (let k = 0; k < 2 && ts.length < n; k++) {
        const side = (k ? -s0 : s0) as -1 | 1;
        if (!dentro(g + side)) continue;
        const t = mk(c, rng.pick(['telefono', 'buste', 'cappellone', 'fotografo', 'gelato'] as Kind[]), g + side, { w: 0, stop: 60, sc: c.sc + ts.length * rng.range(0.1, 0.7), vetrina: side });
        const to = rng.range(0.32, 0.46), d = clamp(Math.abs(side * VETRINA_X - t.x) / 3, 0.45, 0.9);
        t.moves.push({ from: to + d, to, x0: side * VETRINA_X, x1: t.x, warn: warnFor(c) });
        add(t);
      }
      altri(lv.fill * 0.8, [], -0.25, 0.4);
      break;
    }
    case 'statua': {
      // sta immobile nella corsia buona e sembra un monumento: all'ultimo salta in quella accanto, piedistallo e tutto
      const side = lato(), t = mk(c, 'zaino', g + side, { w: 0, stop: 60, statua: true }), to = rng.range(0.32, 0.44);
      t.moves.push({ from: to + rng.range(0.3, 0.4), to, x0: CORSIE[g], x1: t.x, warn: Math.max(0.42, warnFor(c)) });
      add(t);
      altri(lv.fill * 0.8, [g + side], -0.25, 0.45);
      break;
    }
    case 'fiammata': {
      const fuoco = (i: number): void => {
        const from = rng.range(0.3, 0.44);
        ts.push(mk(c, 'zaino', i, { hw: 0.44, w: 0, stop: 60, fuoco: { from, to: -0.4, warn: rng.range(0.62, 0.8) } }));
      };
      const altre = TUTTE.filter((i) => Math.abs(i - g) > 1);
      if (rng.chance(0.62)) {
        // due porte, e in una si apre la terra: di solito quella più comoda
        const falsa = altre.reduce((a, b) => (Math.abs(b - c.prev) < Math.abs(a - c.prev) ? b : a));
        for (const i of riempi(c, g, 1, [falsa])) ts.push(mk(c, walker(), i, { w: 1.0 }));
        fuoco(falsa);
      } else for (const i of riempi(c, g, 1)) fuoco(i); // brucia tutta la strada, meno una corsia
      break;
    }
    case 'botte': // a Firenze si rotola il Chianti
    case 'masso': {
      // avari e prodighi: chi spinge il masso taglia la strada senza guardare
      const side = lato(), i = g + side, da = clamp(i - side * (lv.corti ? 1 : rng.int(2, 3)), 0, ULTIMA), to = lv.corti ? rng.range(0.36, 0.5) : rng.range(0.26, 0.36);
      const t = mk(c, walker(), i, { w: 1.3, sc: c.sc + MASSO_AVANTI, masso: 0.46, botte: pattern === 'botte' });
      t.moves.push({ from: to + clamp((Math.abs(da - i) * CORSIA) / 2.6, 0.45, 0.95), to, x0: CORSIE[da], x1: t.x, warn: Math.max(0.4, warnFor(c)) });
      ts.push(t);
      altri(lv.fill, [i], 0, 0.4);
      break;
    }
    case 'piccioni': {
      // beccano le briciole in mezzo a una corsia; all'ultimo s'alzano tutti insieme e vanno a posarsi in quella accanto
      const file = riempi(c, g, lv.fill), due = (lv.grado ?? lv.id) >= 4 && rng.chance(0.4) ? g - Math.sign(blocco - g) : -1;
      for (const i of file) {
        if (i !== blocco && i !== due) { add(mk(c, walker(), i, { w, sc: c.sc + rng.range(-0.3, 0.4) })); continue; }
        const t = mk(c, 'zaino', i, { hw: 0.42, w: 0, stop: 60, cosa: 'piccioni' });
        const da = rng.chance(0.7) ? i + Math.sign(g - i) : i - Math.sign(g - i);
        if (dentro(da) && rng.chance(lv.move)) addMove(c, t, da, rng.range(0.32, 0.48), rng.range(0.45, 0.6));
        if (!add(t)) { t.moves = []; add(t); }
      }
      break;
    }
    case 'tombino': {
      // la corsia più comoda pare libera, ma c'è un tombino: il coperchio balla, e salta fuori chi ci lavora
      const altre = TUTTE.filter((i) => Math.abs(i - g) > 1), from = rng.range(0.32, 0.46);
      const falsa = altre.reduce((a, b) => (Math.abs(b - c.prev) < Math.abs(a - c.prev) ? b : a));
      for (const i of riempi(c, g, (lv.grado ?? lv.id) < 4 ? lv.fill : 1, [falsa])) ts.push(mk(c, walker(), i, { w: 1.0 }));
      ts.push(mk(c, 'zaino', falsa, { hw: 0.4, w: 0, stop: 60, cosa: 'tombino', fuoco: { from, to: -0.5, warn: rng.range(0.6, 0.78) } }));
      break;
    }
    case 'bassotto': {
      // il cane ha visto un piccione: tira il guinzaglio nella corsia accanto e in mezzo non si passa più
      const side = lato(2), verso = rng.chance(0.5) ? side : -side, to = rng.range(0.32, 0.46);
      add(mk(c, rng.pick(['gelato', 'calzini', 'cappellone', 'buste'] as Kind[]), g + side * (verso === side ? 1 : 2), {
        w: w * 0.9, cane: { side: verso, from: to + rng.range(0.38, 0.52), to, warn: warnFor(c) },
      }));
      altri(lv.fill * 0.75, [g + side, g + side * 2], -0.3, 0.3);
      break;
    }
    case 'mimo': {
      // copia chi corre, corsia per corsia, e all'ultimo si pianta: lo si scarta di fianco, dalla parte che ha lasciato libera
      const m = dentro(blocco) && Math.abs(blocco - g) === 1 ? blocco : g + lato(), terza = 2 * g - m;
      const libere = [m, g, ...(dentro(terza) && rng.chance(0.3) ? [terza] : [])].sort((a, b) => a - b);
      add(mk(c, 'calzini', m, { w: 0.5, mimo: { fermo: lv.corti ? rng.range(0.78, 0.92) : rng.range(0.62, 0.74), da: CORSIE[libere[0]], a: CORSIE[libere[libere.length - 1]] } }));
      for (const i of TUTTE) if (!libere.includes(i)) add(mk(c, walker(), i, { w, sc: c.sc + rng.range(-0.25, 0.3) }));
      break;
    }
    case 'bandiera': {
      // lo sbandieratore: la bandiera chiude una parte, poi gli passa sopra la testa e chiude l'altra
      const side = lato(2), i = g + side, to = rng.range(0.34, 0.46);
      add(mk(c, 'guida', i, { w: 0.6, bandiera: { side, from: to + rng.range(0.3, 0.42), to, warn: warnFor(c) } }));
      altri(lv.fill, [i, i + side], -0.25, 0.35);
      break;
    }
    case 'trenino': {
      // un trenino da capodanno, mani sulle spalle: viene avanti dritto e poi taglia la strada come una biscia
      const side = lato(2), posti = Math.min(lv.corti ? 2 : ULTIMA, side > 0 ? ULTIMA - g : g), n = 5, to = rng.range(0.34, 0.46), d = rng.range(0.55, 0.7), warn = warnFor(c);
      const testa = rng.chance(0.65) ? 1 : posti, coda = testa === 1 ? posti : 1, da = g + side * (lv.corti ? rng.int(1, posti) : rng.chance(0.6) ? 0 : posti);
      for (let k = 0; k < n; k++) {
        const i = g + side * Math.round(lerp(testa, coda, k / (n - 1)));
        const t = mk(c, rng.pick(['calzini', 'cappellone', 'gelato', 'bastoncini', 'telefono'] as Kind[]), i, { w: 1.2, sc: c.sc + k * 0.72, group: 5, vagone: k });
        if (i !== da) t.moves.push({ from: to + d, to, x0: CORSIE[da], x1: t.x, warn: k % 2 ? 0 : warn });
        ts.push(t);
      }
      for (const i of riempi(c, g, 1, TUTTE.filter((q) => Math.sign(q - g) === side))) add(mk(c, walker(), i, { w: 1.2, sc: c.sc + rng.range(0, 0.4) }));
      break;
    }
    case 'trecarte': {
      // le tre carte: una fila intera con un varco solo, e il varco cambia posto due volte. Dove l'è? Dove un l'è?
      const s1 = lato(), g1 = g + s1, g0 = dentro(g1 + s1) && rng.chance(0.5) ? g1 + s1 : g;
      const to = rng.range(0.34, 0.46), d = rng.range(0.32, 0.4), pausa = rng.range(0.06, 0.16), warn = warnFor(c);
      const via = [g0, g1, g];
      // ogni volta chi sta dove si apre il varco va a tappare quello di prima
      const posti = TUTTE.filter((i) => i !== g0).map((i) => [i]);
      for (let k = 1; k < 3; k++) for (const p of posti) { const ora = p[p.length - 1]; p.push(ora === via[k] ? via[k - 1] : ora); }
      for (const p of posti) {
        const t = mk(c, walker(), p[2], { w: 1.0, group: 6 });
        if (p[0] !== p[1]) t.moves.push({ from: to + d * 2 + pausa, to: to + d + pausa, x0: CORSIE[p[0]], x1: CORSIE[p[1]], warn: 0 });
        if (p[1] !== p[2]) t.moves.push({ from: to + d, to, x0: CORSIE[p[1]], x1: CORSIE[p[2]], warn });
        ts.push(t);
      }
      break;
    }
    case 'trappola': {
      // due porte, e dietro un calciante che all'ultimo corre a tapparne una: di solito la più comoda
      const altre = TUTTE.filter((i) => Math.abs(i - g) > 1);
      const falsa = altre.reduce((a, b) => (Math.abs(b - c.prev) < Math.abs(a - c.prev) ? b : a));
      for (const i of riempi(c, g, 1, [falsa])) ts.push(mk(c, walker(), i, { w: 1.0 }));
      const to = rng.range(0.3, 0.4), t = mk(c, 'calciante', falsa, { w: 0.35, sc: c.sc + rng.range(0.95, 1.2), chiude: true });
      t.moves.push({ from: to + rng.range(0.3, 0.38), to, x0: CORSIE[falsa + Math.sign(g - falsa)], x1: t.x, warn: Math.max(0.5, lv.warn) });
      ts.push(t);
      break;
    }
  }
  return ts;
}

/** Quando ci si incontra chi s'è spostato dev'essere già in mezzo alla sua corsia, da almeno questi secondi. */
const FERMO_DA = 0.12;
/** Ogni mossa si annuncia a terra almeno `quando` secondi prima dell'incontro: quella che conta è l'ultima, perché dice dove si va a finire. */
function annunciate(ts: TouristDef[], quando: number): void {
  for (const t of ts) {
    t.scatto = 1; // anche occhi, spalle e piedi si girano per tempo
    const m = t.moves[t.moves.length - 1];
    if (m && !(t.vagone && t.vagone % 2)) m.warn = Math.max(m.warn, quando - m.from);
    for (const o of [t.sweep, t.cane, t.bandiera, t.giro]) if (o) o.warn = Math.max(o.warn, quando - o.from);
    if (t.onda) t.onda.warn = Math.max(t.onda.warn, quando - 0.45);
  }
}

/** Tutte le mosse di una fila più tarde e più secche: lo stesso copione, con i tempi moltiplicati per `k`. */
function ritarda(ts: TouristDef[], k: number): void {
  for (const t of ts) {
    t.scatto = k;
    const ultima = t.moves[t.moves.length - 1], spinta = ultima ? Math.max(0, FERMO_DA - ultima.to * k) : 0;
    for (const m of t.moves) { m.from = m.from * k + spinta; m.to = m.to * k + spinta; }
    for (const o of [t.sweep, t.cane, t.bandiera]) if (o) { o.from *= k; o.to *= k; }
    if (t.giro) t.giro.from *= k;
    if (t.fuoco) t.fuoco.from *= k;
    if (t.onda) t.onda.fine *= k;
    if (t.mimo) t.mimo.fermo *= (1 + k) / 2; // qui conta il riflesso: sotto il mezzo secondo scarso non ce la farebbe nessuno
  }
}

/** ultimo punto (m) occupato da un'ondata */
function waveEnd(w: WaveDef): number {
  let e = w.sc;
  for (const t of w.tourists) e = Math.max(e, t.sc + (t.trolley ? 0.5 : 0));
  return e;
}
function waveStart(w: WaveDef): number {
  let e = w.sc;
  // il mimo conta da quando si pianta: lì la strada garantita dev'essere davanti a lui
  for (const t of w.tourists) e = Math.min(e, t.sc - (t.sweep ? 0.9 : t.mimo ? w.v * (t.mimo.fermo + 0.15) : 0));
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
  const reachDi = LEVELS.map((l) => Math.floor(((l.lesto ?? COMFORT) * PATH_DT) / CELL + 1e-6));
  const reach = (k: number): number => reachDi[LEVELS.indexOf(levelAt(clamp(NOMINAL_S[k], 0, COURSE_LEN - 0.01)))];

  /** Propaga gli insiemi raggiungibili dal passo k0 al passo k1. */
  const propagate = (k0: number, k1: number): boolean => {
    for (let k = k0; k <= k1; k++) {
      const recent = waves.length > 5 ? waves.slice(-5) : waves;
      markBlocked(recent, k, halfFor(NOMINAL_S[k]), blockedAt[k], boxes);
      if (k === 0) {
        for (let i = 0; i < CELLS; i++) sets[0][i] = blockedAt[0][i] ? 0 : 1;
        continue;
      }
      if (!spread(sets[k - 1], blockedAt[k], reach(k), sets[k])) return false;
    }
    return true;
  };

  let done = 0;
  propagate(0, 0);
  let prev = corsiaVicina(0);
  let prevT = 0;
  /** gli ultimi varchi unici: chi arriva dopo non ci si può piazzare dietro */
  let varchi: Strettoia[] = [];
  /** persone che mancano (o avanzano) rispetto alla calca voluta */
  let mancano = 0;

  const solo = new Uint8Array(CELLS);
  /** Ci si passa ancora, con `t` in strada? Si rifanno solo i passi in cui lo si incontra e quelli dopo; se non ci si passa, tutto torna com'era. */
  const cePosto = (t: TouristDef, w: WaveDef, k1: number): boolean => {
    const quando = nominalTimeAt(t.sc) / PATH_DT, ka = Math.max(1, Math.floor(quando) - 5), kb = Math.ceil(quando) + 5, da = [{ ...w, tourists: [t] }];
    const era: [Uint8Array, Uint8Array][] = [];
    for (let k = ka; k <= k1; k++) {
      era.push([sets[k].slice(), blockedAt[k].slice()]);
      if (k <= kb) {
        markBlocked(da, k, halfFor(NOMINAL_S[k]), solo, boxes);
        for (let i = 0; i < CELLS; i++) if (solo[i]) blockedAt[k][i] = 1;
      }
      if (!spread(sets[k - 1], blockedAt[k], reach(k), sets[k])) {
        era.forEach(([s, b], i) => { sets[ka + i].set(s); blockedAt[ka + i].set(b); });
        return false;
      }
      if (k > kb && sets[k].every((v, i) => v === era[k - ka][0][i])) break;
    }
    return true;
  };

  /**
   * La calca: attorno alla fila appena messa si aggiungono persone che tirano dritto, ognuna in mezzo alla sua corsia,
   * finché ce ne sono quante ne vuole il livello. Chi chiuderebbe il passaggio, starebbe addosso a qualcuno o spunterebbe
   * dietro a un varco unico, non entra.
   */
  const infittisci = (lv: LevelDef, dietro: number, k1: number, prime: readonly Strettoia[]): void => {
    const w = waves[waves.length - 1], prima = waves[waves.length - 2], g = new Rng((seed ^ (w.id * 15485863 + 77)) >>> 0);
    const fine = waveEnd(w), da = Math.max(lv.from + lv.free, prima ? waveEnd(prima) - 1.5 : 0), a = fine + 0.3;
    mancano = Math.min(12, mancano + (lv.calca! * (fine - (prima ? waveEnd(prima) : da))) / 10 - w.tourists.length);
    const libero = (q: Strettoia): boolean => liberoDietro(q, vicine, dietro) >= dietro, messi: TouristDef[] = [];
    const vicine = waves.slice(-3), altri = vicine.flatMap((o) => o.tourists.map((t) => [t, o] as const)).filter(([t]) => t.sc > da - 4);
    for (let prova = 0; prova < CALCA.prove && mancano >= 0.5; prova++) {
      const sc = g.range(da, a), kind = g.pick(WALKERS), qui = sets[Math.min(k1, Math.round(nominalTimeAt(sc) / PATH_DT))];
      // quasi sempre si mette dove chi corre potrebbe passare: gente ferma negli angoli non darebbe noia a nessuno
      const utili = TUTTE.filter((i) => qui[Math.round((CORSIE[i] + LANE_HALF) / CELL)]), corsia = utili.length && g.chance(CALCA.noia) ? g.pick(utili) : g.int(0, ULTIMA);
      const t: TouristDef = { id: ids++, wave: w.id, kind, sc, w: g.range(1.05, 1.25), x: CORSIE[corsia], hw: KIND_HALF[kind], moves: [], seed: Math.floor(g.next() * 1e9), calca: true };
      if (g.chance(lv.muove ?? CALCA.muove)) {
        // qualcuno cambia corsia anche lì in mezzo, come tutti gli altri
        const via = [corsia - 1, corsia + 1].filter(dentro), arriva = g.range(0.32, 0.55);
        t.moves.push({ from: arriva + 0.45, to: arriva, x0: CORSIE[g.pick(via)], x1: t.x, warn: 0 });
        if (lv.tardi) ritarda([t], lv.tardi);
        if (lv.avviso) annunciate([t], lv.avviso);
      }
      if (altri.some(([q, o]) => addosso(t, w, q, o))) continue;
      w.tourists.push(t);
      const quando = nominalTimeAt(sc), fila = w.tourists.filter((q) => Math.abs(q.sc - sc) < 1);
      if (sempreAperta(fila) && varchi.every((q) => Math.abs(q.t - quando) > 1 || libero(q)) && strettoie(w, sc).every(libero) && cePosto(t, w, k1)) {
        altri.push([t, w]);
        messi.push(t);
        mancano--;
      } else w.tourists.pop();
    }
    // chi arriva dopo può spostare i varchi di prima: se dietro a uno è rimasto qualcuno, quel qualcuno se ne va
    let miei = strettoie(w);
    for (let male = miei.find((q) => !libero(q)); male && messi.length; male = miei.find((q) => !libero(q))) {
      const t0 = male.t, colpevoli = messi.filter((q) => Math.abs(nominalTimeAt(q.sc) - t0 - dietro / 2) < dietro / 2 + 0.12), via = colpevoli.pop() ?? messi[messi.length - 1];
      messi.splice(messi.indexOf(via), 1);
      w.tourists.splice(w.tourists.indexOf(via), 1);
      mancano++;
      miei = strettoie(w);
    }
    const ora = nominalTimeAt(waveEnd(w));
    varchi = [...prime, ...miei].filter((q) => q.t > ora - 1.6).sort((p, q) => p.t - q.t);
  };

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
        const c: Ctx = {
          rng: sub, lv, sc, v, prev, dt: t - prevT, prog, nextId: () => ids++, wave: waveId, final,
        };
        const g = pickGolden(c);
        // in fondo si trova sempre un muro; dove si fa sul serio, spesso è quello delle tre carte
        const inFondo = final ? (lv.tardi && sub.chance(0.6) ? 'trecarte' : 'muro') : undefined;
        let pattern: Pattern = inFondo ?? sub.weighted(lv.weights);
        if (pattern === last && sub.chance(0.6)) pattern = sub.weighted(lv.weights);
        if (attempt > 24) pattern = 'singolo';
        const tourists = buildWave(c, pattern, g);
        if (lv.tardi) ritarda(tourists, lv.tardi);
        if (lv.avviso) annunciate(tourists, lv.avviso);
        if (!tourists.length || !sempreAperta(tourists)) continue;
        const wave: WaveDef = {
          id: waveId, level: lv.id, pattern, sc, sAct: sAtNominalTime(t - HORIZON), T: HORIZON, v, golden: CORSIE[g], tourists,
        };
        if (lv.chiuso && waveEnd(wave) > lv.chiuso) continue;
        const nuovi = strettoie(wave), prima = waves.slice(-2), dietro = lv.dietro ?? STRETTOIA.dietro;
        if (varchi.some((q) => liberoDietro(q, [wave], dietro) < dietro) || nuovi.some((q) => liberoDietro(q, [...prima, wave], dietro) < dietro)) continue;
        const d = nuovi[nuovi.length - 1];
        // solo dietro all'ultima fila dell'ondata: in mezzo a due file sarebbe un tappo, non un difensore
        if (lv.difesa && d && attempt < 24 && d.t > nominalTimeAt(waveEnd(wave)) - 0.14 && sAtNominalTime(d.t + DIFESA[1]) < (lv.chiuso ?? COURSE_LEN - 2) && sub.chance(lv.difesa)) {
          tourists.push(mk(c, 'calciante', corsiaVicina(d.x), { sc: sAtNominalTime(d.t + sub.range(...DIFESA)), w: 0.4, difensore: true }));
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
          const prime = varchi;
          varchi = [...varchi, ...nuovi].slice(lv.calca ? 0 : -3);
          if (lv.calca) infittisci(lv, dietro, k1, prime);
          last = pattern;
          // dopo uno slalom si esce dalla corsia della seconda fila
          prev = pattern === 'slalom' ? TUTTE.find((i) => !tourists.some((q) => q.sc > sc + 0.5 && q.x === CORSIE[i])) ?? g : g;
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
        const side = prev > 2 ? -1 : 1;
        laundry.push({ level: lv.id, s: sAtNominalTime(end + 0.42), x: side * rng.pick(CORSIE.slice(3)) });
        laundryAt = Infinity;
        t = end + 0.55;
        prevT = end;
      }
      prevT = placed ? end : prevT;
      // girato attorno al calciante, la fila dopo è già lì
      const difeso = placed && waves[waves.length - 1].tourists.some((q) => q.difensore);
      const beat = lerp(lv.beat[0], lv.beat[1], prog) * rng.range(0.88, 1.12) * (difeso ? 0.68 : 1);
      const tagliano = placed && !!lv.respiro && waves[waves.length - 1].tourists.some((q) => q.moves.length || q.mimo || q.bandiera || q.masso);
      t = Math.max(t, end) + beat + (tagliano ? lv.respiro! : 0);
      // dopo una strettoia la fila seguente lascia il tempo di vederla
      const v0 = varchi[varchi.length - 1];
      if (v0) t = Math.max(t, v0.t + (lv.dietro ?? STRETTOIA.dietro) + 0.1);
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
    const r = reach(k + 1);
    for (let j = Math.max(0, i - r); j <= Math.min(CELLS - 1, i + r); j++) {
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
      const prove = lv.calca ? 400 : 40;
      for (let prova = 0; prova < prove; prova++) {
        const PASSI = prova < 20 ? 4 : prova < 160 ? 3 : 2; // dove la gente è fitta si mettono un po' più vicini
        const s = lerp(da, a, (g + rng.range(0.15, 0.85)) / quanti), k = Math.round(nominalTimeAt(s) / PATH_DT);
        if (k + PASSI * 2 + 15 >= safe.length || laundry.some((l) => Math.abs(l.s - s) < 7)) continue;
        const x = CORSIE[corsiaVicina(safe[k] + rng.sign() * rng.range(0.65, 1.7))], j = Math.round((x + LANE_HALF) / CELL);
        // se non c'è verso di metterli un po' fuori mano, stanno sulla via buona
        if ((Math.abs(x - safe[k]) < 0.5 && prova < 250) || Math.abs(x - safe[k + PASSI * 2 + 15]) > 1.5 * CORSIA) continue;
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
