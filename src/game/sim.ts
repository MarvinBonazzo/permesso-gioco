/**
 * Simulazione a passo fisso. Non sa niente di grafica: riceve i comandi,
 * muove protagonista e turisti, e segnala cosa è successo in `events`.
 */
import {
  COURSE_LEN, GARMENTS, LANE_HALF, LEVELS, PLAYER, levelAt, speedAt, type Garment, type LevelDef,
} from './levels';
import {
  HORIZON, ownTau, touristBoxes, touristS, touristX, type Box, type Course, type LaundryDef, type TouristDef, type WaveDef,
} from './course';
import { clamp } from './rng';

export const STEP = 1 / 120;

export interface Input {
  /** posizione laterale voluta (trascinamento), oppure null */
  target: number | null;
  /** tastiera: -1, 0, 1 */
  dir: number;
  side: boolean;
  dash: boolean;
  brake: boolean;
}
export function emptyInput(): Input {
  return { target: null, dir: 0, side: false, dash: false, brake: false };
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
  hit: boolean;
  passed: boolean;
  minClear: number;
  garment: Garment | null;
}

export type SimEvent =
  | { type: 'level'; level: LevelDef }
  | { type: 'hit'; garment: Garment; tourist: Tourist; left: number; side: number }
  | { type: 'near'; tourist: Tourist; streak: number; side: number; clear: number }
  | { type: 'pass'; tourist: Tourist }
  | { type: 'laundry'; garment: Garment | null; item: LaundryState }
  | { type: 'laundryMiss'; item: LaundryState }
  | { type: 'side' }
  | { type: 'dash' }
  | { type: 'brake' }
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
  side = 0;
  sideCd = 0;
  dash = 0;
  dashCd = 0;
  brake = 0;
  brakeCd = 0;
  streak = 0;
  bestStreak = 0;
  nears = 0;
  points = 0;
  hits = 0;
  state: 'run' | 'lost' | 'won' = 'run';
  level: LevelDef;
  events: SimEvent[] = [];
  tourists: Tourist[] = [];
  laundry: LaundryState[] = [];
  readonly startS: number;
  readonly endS: number;
  private waves: WaveState[] = [];
  private next = 0;
  private boxes: Box[] = [];
  private streakT = 0;

  constructor(readonly course: Course, readonly opts: SimOptions = {}) {
    const first = LEVELS[(opts.startLevel ?? 1) - 1];
    const last = LEVELS[(opts.endLevel ?? LEVELS.length) - 1];
    this.startS = first.from;
    this.endS = Math.min(COURSE_LEN, last.to);
    this.s = this.startS;
    this.level = first;
    this.v = first.speed;
    this.laundry = course.laundry.map((def) => ({ def, taken: false, missed: false }));
    // in allenamento salta le ondate già superate
    while (this.next < course.waves.length && course.waves[this.next].sc < this.startS + 1) this.next++;
    this.events.push({ type: 'level', level: first });
    this.activate();
  }

  get halfWidth(): number {
    return this.side > 0 ? PLAYER.halfSide : PLAYER.halfFront;
  }
  get progress(): number {
    return clamp((this.s - this.startS) / (this.endS - this.startS), 0, 1);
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
          hit: false, passed: false, minClear: Infinity, garment: null,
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

    // --- azioni
    this.protect = Math.max(0, this.protect - dt);
    this.stumble = Math.max(0, this.stumble - dt);
    if (this.side > 0) {
      this.side = Math.max(0, this.side - dt);
      if (this.side === 0) this.sideCd = PLAYER.sideCd;
    } else this.sideCd = Math.max(0, this.sideCd - dt);
    if (this.dash > 0) {
      this.dash = Math.max(0, this.dash - dt);
      if (this.dash === 0) this.dashCd = PLAYER.dashCd;
    } else this.dashCd = Math.max(0, this.dashCd - dt);
    if (this.brake > 0) {
      this.brake = Math.max(0, this.brake - dt);
      if (this.brake === 0) this.brakeCd = PLAYER.brakeCd;
    } else this.brakeCd = Math.max(0, this.brakeCd - dt);

    if (inp.side && this.side <= 0 && this.sideCd <= 0) {
      this.side = PLAYER.sideTime;
      this.events.push({ type: 'side' });
    }
    if (inp.dash && this.dash <= 0 && this.dashCd <= 0) {
      this.dash = PLAYER.dashTime;
      this.brake = 0;
      this.events.push({ type: 'dash' });
    }
    if (inp.brake && this.brake <= 0 && this.brakeCd <= 0) {
      this.brake = PLAYER.brakeTime;
      this.dash = 0;
      this.events.push({ type: 'brake' });
    }

    // --- avanzamento
    let want = speedAt(this.s);
    if (this.dash > 0) want *= PLAYER.dashMul;
    if (this.brake > 0) want *= PLAYER.brakeMul;
    if (this.stumble > 0) want *= 0.55;
    const rate = this.dash > 0 || this.brake > 0 || this.stumble > 0 ? 40 : 14;
    this.v += clamp(want - this.v, -rate * dt, rate * dt);
    this.s += this.v * dt;

    // --- di lato
    const lim = LANE_HALF - this.halfWidth;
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

    // --- livelli
    const lv = levelAt(this.s);
    if (lv.id !== this.level.id && this.s < this.endS) {
      this.level = lv;
      this.events.push({ type: 'level', level: lv });
    }

    this.activate();
    this.updateTourists();
    if ((this.state as string) === 'lost') return;
    this.updateLaundry();

    this.streakT = Math.max(0, this.streakT - dt);
    if (this.streakT === 0) this.streak = 0;

    if (this.s >= this.endS) {
      this.state = 'won';
      this.events.push({ type: 'won' });
    }
  }

  private updateTourists(): void {
    const hw = this.halfWidth;
    const hd = PLAYER.halfDepth;
    let w = 0;
    for (let i = 0; i < this.tourists.length; i++) {
      const q = this.tourists[i];
      q.tau = ownTau(q.def, q.wave, HORIZON - (this.t - q.t0));
      q.s = touristS(q.def, q.tau);
      q.x = touristX(q.def, q.tau);
      const ds = q.s - this.s;
      if (ds < -14) continue; // esce di scena
      this.tourists[w++] = q;
      if (ds > 3 || ds < -2.5) {
        if (ds < -1.4 && !q.passed) this.pass(q);
        continue;
      }
      const n = touristBoxes(q.def, q.tau, this.boxes);
      for (let b = 0; b < n; b++) {
        const bx = this.boxes[b];
        if (Math.abs(bx.s - this.s) >= bx.hd + hd) continue;
        const clear = Math.abs(bx.x - this.x) - bx.hw - hw;
        if (clear < q.minClear) q.minClear = clear;
        if (clear < 0 && !q.hit && this.protect <= 0) {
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

  private pass(q: Tourist): void {
    q.passed = true;
    if (q.hit) return;
    if (q.minClear >= 0 && q.minClear < PLAYER.nearMiss) {
      this.nears++;
      this.streak++;
      this.streakT = 4;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      this.points += 100 * this.streak;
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
        }
        this.points += 250;
        this.events.push({ type: 'laundry', garment, item: l });
      }
    }
  }
}
