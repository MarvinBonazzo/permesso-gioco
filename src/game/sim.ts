/**
 * Simulazione a passo fisso. Non sa niente di grafica: riceve i comandi,
 * muove protagonista e turisti, e segnala cosa è successo in `events`.
 */
import {
  CORSIA, COURSE_LEN, GARMENTS, LANE_HALF, LEVELS, LODI, PLAYER, PUNTI, SCARTO, levelAt, livello, puntiPelo, speedAt, type Garment, type LevelDef,
} from './levels';
import {
  HORIZON, MIMO, ownTau, touristBoxes, touristS, touristX, type Box, type Course, type LaundryDef, type Mimo, type TouristDef, type WaveDef,
} from './course';
import { clamp } from './rng';

export const STEP = 1 / 120;

/** Di lato ci si muove a tacche, 1024 ogni metro: non si vede, ma così la posizione si può scrivere esatta e la partita rigiocare identica (`src/arbitro`). */
export const GRIGLIA = 1024;
const LATO_MAX = Math.floor((LANE_HALF - PLAYER.halfFront) * GRIGLIA) / GRIGLIA;

export interface Input {
  /** posizione laterale voluta (trascinamento), oppure null */
  target: number | null;
  /** tastiera: -1, 0, 1 */
  dir: number;
}
export function emptyInput(): Input {
  return { target: null, dir: 0 };
}

export interface Tourist {
  def: TouristDef;
  wave: WaveDef;
  /** istante in cui è partito l'orologio della sua ondata */
  t0: number;
  /** secondi (propri) all'incontro */
  tau: number;
  s: number;
  x: number;
  /** solo il mimo: la corsia dove sta andando (m) */
  meta?: number;
  hit: boolean;
  passed: boolean;
  minClear: number;
  /** quanto l'avrebbe preso in pieno restando dov'era un attimo prima (negativo = sì) */
  scansato: number;
  /** da che parte l'ha sfiorato */
  lato: number;
  garment: Garment | null;
}

/** I modi di fare punti, oltre a sfiorare la gente. */
export type Premio = 'scarto' | 'mimo' | 'bravo' | 'infilata' | 'calciante' | 'fiorino' | 'tris' | 'pieno' | 'pulito' | 'intatto';

export type SimEvent =
  | { type: 'premio'; che: Premio; punti: number; lato: number; x: number; s: number; grado: number }
  | { type: 'level'; level: LevelDef }
  | { type: 'hit'; garment: Garment; tourist: Tourist; left: number; side: number }
  | { type: 'near'; tourist: Tourist; streak: number; side: number; clear: number }
  | { type: 'pass'; tourist: Tourist }
  | { type: 'laundry'; garment: Garment | null; item: LaundryState }
  | { type: 'laundryMiss'; item: LaundryState }
  | { type: 'lost'; tourist: Tourist }
  | { type: 'won' };

export interface LaundryState {
  def: LaundryDef;
  taken: boolean;
  missed: boolean;
}

export interface SimOptions {
  /** allenamento: parte da questo livello e finisce alla sua fine */
  startLevel?: number;
  endLevel?: number;
  /** quanto si può sfiorare un turista senza che conti come urto (m) */
  grazia?: number;
  /** corsa infinita: la tappa appena finita. Vestiti, punti, serie e posizione passano a questa */
  dopo?: Sim;
}

interface WaveState {
  def: WaveDef;
  t0: number;
}

export class Sim {
  t = 0;
  s = 0;
  x = 0;
  vx = 0;
  v = 0;
  /** vestiti ancora addosso (0..6) */
  worn: number = GARMENTS.length;
  protect = 0;
  stumble = 0;
  streak = 0;
  bestStreak = 0;
  nears = 0;
  points = 0;
  hits = 0;
  /** quante volte ogni premio */
  premi: Record<Premio, number> = { scarto: 0, mimo: 0, bravo: 0, infilata: 0, calciante: 0, fiorino: 0, tris: 0, pieno: 0, pulito: 0, intatto: 0 };
  /** fiorini già raccolti, per posizione in `course.fiorini` */
  readonly presi = new Set<number>();
  state: 'run' | 'lost' | 'won' = 'run';
  level: LevelDef;
  events: SimEvent[] = [];
  tourists: Tourist[] = [];
  laundry: LaundryState[] = [];
  readonly startS: number;
  readonly endS: number;
  /** quello che si era già fatto nelle tappe prima di questa */
  readonly metriPrima: number = 0;
  readonly tempoPrima: number = 0;
  /** urti presi prima di questa tappa */
  private urtiTappa = 0;
  private waves: WaveState[] = [];
  private next = 0;
  private boxes: Box[] = [];
  private streakT = 0;
  /** l'ultimo sfiorato, per accorgersi quando si passa in mezzo a due */
  private accanto = { t: -9, lato: 0 };
  /** urti contati all'inizio del livello */
  private urtiPrima = 0;
  private fiorino = 0;
  /** dov'era un attimo fa: un giro di posizioni, una per passo */
  private scia = new Float32Array(Math.round(SCARTO.prima / STEP));
  private passo = 0;
  private ultimoScarto = -9;
  /** file superate di seguito senza un graffio */
  filotto = 0;
  private grado = 0;
  private fila = 0;

  constructor(readonly course: Course, readonly opts: SimOptions = {}) {
    const first = opts.startLevel ? livello(opts.startLevel) : LEVELS[0];
    const last = opts.endLevel ? livello(opts.endLevel) : LEVELS[LEVELS.length - 1];
    this.startS = first.from;
    this.endS = Math.min(COURSE_LEN, last.to);
    this.s = this.startS;
    this.level = first;
    this.v = first.speed;
    this.laundry = course.laundry.map((def) => ({ def, taken: false, missed: false }));
    const p = opts.dopo;
    if (p) {
      ({ x: this.x, vx: this.vx, v: this.v, worn: this.worn, protect: this.protect, stumble: this.stumble, streak: this.streak, streakT: this.streakT, bestStreak: this.bestStreak } = p);
      ({ nears: this.nears, points: this.points, hits: this.hits, premi: this.premi, filotto: this.filotto, grado: this.grado } = p);
      this.urtiTappa = this.urtiPrima = p.hits;
      this.metriPrima = p.metri;
      this.tempoPrima = p.tempo;
      this.scia.fill(p.x);
    }
    // in allenamento salta le ondate già superate
    while (this.next < course.waves.length && course.waves[this.next].sc < this.startS + 1) this.next++;
    this.fila = this.next;
    this.events.push({ type: 'level', level: first });
    this.activate();
  }

  get progress(): number {
    return clamp((this.s - this.startS) / (this.endS - this.startS), 0, 1);
  }
  /** metri corsi dalla partenza, tappe di prima comprese */
  get metri(): number {
    return this.metriPrima + Math.min(this.s, this.endS) - this.startS;
  }
  /** secondi di corsa, tappe di prima comprese */
  get tempo(): number {
    return this.tempoPrima + this.t;
  }
  get nextGarment(): Garment | null {
    return this.worn > 0 ? GARMENTS[GARMENTS.length - this.worn] : null;
  }

  tauOf(w: { t0: number }): number {
    return HORIZON - (this.t - w.t0);
  }

  private activate(): void {
    const all = this.course.waves;
    while (this.next < all.length && all[this.next].sAct <= this.s) {
      const def = all[this.next++];
      // istante esatto in cui è stata superata la soglia
      const t0 = this.t - (this.s - def.sAct) / Math.max(0.5, speedAt(Math.max(0, this.s)));
      this.waves.push({ def, t0 });
      for (const td of def.tourists) {
        const tau = ownTau(td, def, HORIZON - (this.t - t0));
        this.tourists.push({
          def: td, wave: def, t0, tau, s: touristS(td, tau), x: touristX(td, tau),
          hit: false, passed: false, minClear: Infinity, scansato: Infinity, lato: 0, garment: null,
        });
      }
    }
  }

  step(inp: Input, dt = STEP): void {
    if (this.state !== 'run') {
      this.t += dt;
      return;
    }
    this.t += dt;

    this.protect = Math.max(0, this.protect - dt);
    this.stumble = Math.max(0, this.stumble - dt);

    // --- avanzamento
    let want = speedAt(this.s);
    if (this.stumble > 0) want *= 0.55;
    const rate = this.stumble > 0 ? 40 : 14;
    this.v += clamp(want - this.v, -rate * dt, rate * dt);
    this.s += this.v * dt;

    // --- di lato
    const lim = LATO_MAX;
    if (inp.target !== null) {
      const d = clamp(inp.target, -lim, lim) - this.x;
      this.vx = clamp(d / dt, -PLAYER.latMax, PLAYER.latMax);
    } else {
      const w = inp.dir * PLAYER.latMax * 0.92;
      this.vx += clamp(w - this.vx, -PLAYER.latAcc * dt, PLAYER.latAcc * dt);
    }
    this.x += this.vx * dt;
    if (this.x > lim) { this.x = lim; this.vx = Math.min(0, this.vx); }
    if (this.x < -lim) { this.x = -lim; this.vx = Math.max(0, this.vx); }

    this.x = Math.round(this.x * GRIGLIA) / GRIGLIA;

    this.scia[this.passo++ % this.scia.length] = this.x;

    // --- livelli
    const lv = levelAt(this.s);
    if (lv.id !== this.level.id && this.s < this.endS) {
      this.livelloFinito();
      this.level = lv;
      this.events.push({ type: 'level', level: lv });
    }

    this.activate();
    this.updateTourists();
    if ((this.state as string) === 'lost') return;
    this.updateLaundry();
    this.updateFiorini();
    this.contaFile();

    this.streakT = Math.max(0, this.streakT - dt);
    if (this.streakT === 0) this.streak = 0;

    if (this.s >= this.endS) {
      this.livelloFinito();
      if (this.hits === this.urtiTappa && this.startS === 0) this.premio('intatto');
      this.state = 'won';
      this.events.push({ type: 'won' });
    }
  }

  private updateTourists(): void {
    const hw = PLAYER.halfFront;
    const hd = PLAYER.halfDepth;
    const grazia = this.opts.grazia ?? PLAYER.grazia;
    const prima = this.scia[this.passo % this.scia.length];
    let w = 0;
    for (let i = 0; i < this.tourists.length; i++) {
      const q = this.tourists[i];
      q.tau = ownTau(q.def, q.wave, HORIZON - (this.t - q.t0));
      q.s = touristS(q.def, q.tau);
      q.x = q.def.mimo ? this.copia(q, q.def.mimo) : touristX(q.def, q.tau);
      const ds = q.s - this.s;
      if (ds < -14) continue; // esce di scena
      this.tourists[w++] = q;
      if (ds > 3 || ds < -2.5) {
        if (ds < -1.4 && !q.passed) this.pass(q);
        continue;
      }
      const n = touristBoxes(q.def, q.tau, this.boxes, q.x);
      for (let b = 0; b < n; b++) {
        const bx = this.boxes[b];
        // davanti conta tutto l'ingombro; di chi è ormai alle spalle quasi niente: a occhio lo si è già schivato
        const avanti = bx.s - this.s;
        if (avanti >= bx.hd + hd || avanti <= -Math.max(PLAYER.dietro, bx.hd - hd)) continue;
        const clear = Math.abs(bx.x - this.x) - bx.hw - hw;
        q.scansato = Math.min(q.scansato, Math.abs(bx.x - prima) - bx.hw - hw);
        if (clear < q.minClear) {
          q.minClear = clear;
          q.lato = Math.sign(bx.x - this.x) || 1;
        }
        if (clear < -grazia && !q.hit && this.protect <= 0) {
          this.hit(q, Math.sign(this.x - bx.x) || 1);
          if ((this.state as string) === 'lost') {
            for (let k = i + 1; k < this.tourists.length; k++) this.tourists[w++] = this.tourists[k];
            this.tourists.length = w;
            return;
          }
        }
      }
    }
    this.tourists.length = w;
    while (this.waves.length && this.tauOf(this.waves[0]) < -8) this.waves.shift();
  }

  /** Il mimo va nella corsia di chi corre finché non si pianta: da lì in poi finisce il passo e sta fermo. */
  private copia(q: Tourist, m: Mimo): number {
    if (q.tau > MIMO.da) return q.x;
    if (q.tau > m.fermo || q.meta === undefined) q.meta = clamp(Math.round(this.x / CORSIA) * CORSIA, m.da, m.a);
    return q.x + clamp(q.meta - q.x, -MIMO.lat * STEP, MIMO.lat * STEP);
  }

  private premio(che: Premio, lato = 0, x = this.x, s = this.s, grado = 1): void {
    const punti = PUNTI[che] * grado;
    this.premi[che]++;
    this.points += punti;
    this.events.push({ type: 'premio', che, punti, lato, x, s, grado });
  }
  /** Una fila dopo l'altra senza farsi toccare: le lodi arrivano sempre più grosse, e un urto fa ripartire da capo. */
  private contaFile(): void {
    const tutte = this.course.waves;
    while (this.fila < tutte.length && tutte[this.fila].sc < this.s - 0.8) { this.fila++; this.filotto++; }
    const dopo = LODI[this.grado] ?? LODI[LODI.length - 1] + (this.grado - LODI.length + 1) * 14;
    if (this.filotto < dopo) return;
    this.grado++;
    this.premio('bravo', 0, this.x, this.s, Math.min(this.grado, LODI.length));
  }
  private livelloFinito(): void {
    if (this.hits === this.urtiPrima) this.premio('pulito');
    this.urtiPrima = this.hits;
  }
  private updateFiorini(): void {
    const tutti = this.course.fiorini;
    while (this.fiorino < tutti.length && tutti[this.fiorino].s < this.s - 0.4) this.fiorino++;
    for (let i = this.fiorino; i < tutti.length && tutti[i].s < this.s + 0.4; i++) {
      const f = tutti[i];
      if (this.presi.has(i) || f.s < this.startS || Math.abs(f.x - this.x) > 0.46) continue;
      this.presi.add(i);
      this.premio('fiorino', 0, f.x, f.s);
      if (tutti.every((g, k) => g.gruppo !== f.gruppo || this.presi.has(k))) this.premio('tris', 0, f.x, f.s);
    }
  }

  private pass(q: Tourist): void {
    q.passed = true;
    if (q.hit) return;
    if (q.def.kind === 'calciante' && q.minClear < 0.5) this.premio('calciante', q.lato);
    else if (q.def.mimo && q.minClear < 0.7) this.premio('mimo', q.lato);
    else if (q.scansato < -0.12 && q.minClear < 0.7 && this.t - this.ultimoScarto > SCARTO.ogni) {
      this.ultimoScarto = this.t;
      this.premio('scarto', q.lato);
    }
    // uno di qua e uno di là nello stesso momento: ci si è infilati in mezzo
    if (q.minClear < PLAYER.infilata) {
      if (this.t - this.accanto.t < 0.16 && this.accanto.lato === -q.lato) {
        this.premio('infilata', q.lato);
        this.accanto.t = -9;
      } else this.accanto = { t: this.t, lato: q.lato };
    }
    if (q.minClear >= -(this.opts.grazia ?? PLAYER.grazia) && q.minClear < PLAYER.nearMiss) {
      this.nears++;
      this.streak++;
      this.streakT = 4;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      this.points += puntiPelo(this.streak);
      this.events.push({ type: 'near', tourist: q, streak: this.streak, side: Math.sign(q.x - this.x) || 1, clear: q.minClear });
    } else this.events.push({ type: 'pass', tourist: q });
  }

  private hit(q: Tourist, side: number): void {
    const garment = GARMENTS[GARMENTS.length - this.worn];
    q.hit = true;
    q.garment = garment;
    this.worn--;
    this.hits++;
    this.streak = 0;
    this.filotto = 0;
    this.grado = 0;
    this.protect = PLAYER.protect;
    this.stumble = 0.35;
    this.events.push({ type: 'hit', garment, tourist: q, left: this.worn, side });
    if (this.worn <= 0) {
      this.state = 'lost';
      this.events.push({ type: 'lost', tourist: q });
    }
  }

  private updateLaundry(): void {
    for (const l of this.laundry) {
      if (l.taken || l.missed) continue;
      const ds = l.def.s - this.s;
      if (ds < -0.6) {
        l.missed = true;
        if (l.def.s >= this.startS) this.events.push({ type: 'laundryMiss', item: l });
        continue;
      }
      if (Math.abs(ds) < 0.35 && Math.abs(l.def.x - this.x) < 0.42) {
        l.taken = true;
        let garment: Garment | null = null;
        if (this.worn < GARMENTS.length) {
          this.worn++;
          garment = GARMENTS[GARMENTS.length - this.worn];
          this.points += PUNTI.panni;
        } else this.premio('pieno'); // già tutto addosso: valgono come un vestito in più
        this.events.push({ type: 'laundry', garment, item: l });
      }
    }
  }
}
