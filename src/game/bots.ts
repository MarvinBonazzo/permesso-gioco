/**
 * Giocatori finti. Servono a due cose: dimostrare che ogni partita è vincibile
 * (perfetto) e regolare la difficoltà su persone vere (medio, bravo).
 * Girano sia nei test sia nel gioco vero, con ?bot=perfetto|medio|bravo.
 */
import { BANDIERA_BASSA, BANDIERA_HALF, CANE_HALF, FUOCO_HD, MASSO_AVANTI, NOMINAL_S, bandieraAmount, caneAmount, giroAmount, touristX, type Course } from './course';
import { CORSIA, LANE_HALF, LEVELS, PLAYER } from './levels';
import { Rng, clamp, lerp } from './rng';
import { emptyInput, type Input, type Sim } from './sim';

export interface Bot {
  think(sim: Sim): Input;
}

/** Segue la traiettoria sicura calcolata dal generatore. */
export class PerfectBot implements Bot {
  private inp = emptyInput();
  private i = 0;
  constructor(private course: Course) {}
  think(sim: Sim): Input {
    const S = NOMINAL_S;
    while (this.i > 0 && S[this.i] > sim.s) this.i--;
    while (this.i < S.length - 2 && S[this.i + 1] <= sim.s) this.i++;
    const k = clamp((sim.s - S[this.i]) / Math.max(1e-6, S[this.i + 1] - S[this.i]), 0, 1);
    this.inp.target = lerp(this.course.safe[this.i], this.course.safe[this.i + 1], k);
    return this.inp;
  }
}

export interface HumanSkill {
  /** tempo di reazione (s) */
  reaction: number;
  /** errore di mira (m) */
  noise: number;
  /** ogni quanto rivaluta la situazione (s) */
  tick: number;
  /** quanto lontano guarda (s) */
  look: number;
  /** velocità laterale che usa davvero (m/s) */
  lat: number;
  /** intervallo medio fra due distrazioni e loro durata (s) */
  lapseEvery: number;
  lapseTime: number;
  /** probabilità di leggere sguardo e spalle quando non ci sono segni */
  gaze: number;
  /** margine che cerca di tenere (m) */
  margin: number;
}

export const SKILLS: Record<'medio' | 'bravo', HumanSkill> = {
  medio: {
    reaction: 0.28, noise: 0.1, tick: 0.14, look: 1.5, lat: 2.7,
    lapseEvery: 6.5, lapseTime: 0.65, gaze: 0.35, margin: 0.1,
  },
  bravo: {
    reaction: 0.2, noise: 0.035, tick: 0.07, look: 2.5, lat: 3.9,
    lapseEvery: 30, lapseTime: 0.35, gaze: 0.8, margin: 0.1,
  },
};

interface Seen {
  id: number;
  s: number;
  x: number;
  vx: number;
  w: number;
  hw: number;
  hd: number;
  /** dove il giocatore pensa che finirà */
  dest: number | null;
}
interface Snap {
  t: number;
  list: Seen[];
}

const DX = 0.06;
const NX = Math.round((LANE_HALF * 2) / DX) + 1;
const DT = 0.05;
/** quanti passi guarda avanti al massimo, e quanti ne tiene a mente fra una decisione e l'altra */
const PASSI = 60, VIA = 24;

export class HumanBot implements Bot {
  private rng: Rng;
  private snaps: Snap[] = [];
  private nextTick = 0;
  private inp = emptyInput();
  private via = new Float32Array(VIA);
  private viaT = -9;
  private lapseUntil = -1;
  private nextLapse: number;
  private noise = 0;
  private reads = new Map<number, boolean>();
  private lastSnap = -1;
  private cost = new Float32Array(NX * (PASSI + 1));
  private choice = new Int8Array(NX * (PASSI + 1));
  private bufA = new Float32Array(NX);
  private bufB = new Float32Array(NX);

  constructor(private skill: HumanSkill, seed: number) {
    this.rng = new Rng(seed ^ 0x5f3759df);
    this.nextLapse = this.rng.range(0.6, 1.6) * skill.lapseEvery;
  }

  private canRead(id: number): boolean {
    let r = this.reads.get(id);
    if (r === undefined) {
      r = this.rng.chance(this.skill.gaze);
      this.reads.set(id, r);
    }
    return r;
  }

  private look(sim: Sim): void {
    if (sim.t - this.lastSnap < 1 / 30) return;
    this.lastSnap = sim.t;
    const list: Seen[] = [];
    for (const q of sim.tourists) {
      const d = q.s - sim.s;
      if (d < -1 || d > 22) continue;
      const t = q.def, lesto = t.scatto ?? 1;
      let vx = 0;
      let dest: number | null = null;
      for (const m of t.moves) {
        if (q.tau < m.from && q.tau > m.to) {
          vx = (m.x1 - m.x0) / (m.from - m.to);
          if (m.from - q.tau > 0.12) dest = m.x1;
        }
        // segno a terra
        if (m.warn > 0 && q.tau <= m.from + m.warn && q.tau > m.to) dest = m.x1;
        // linguaggio del corpo: parte circa mezzo secondo prima
        if (m.warn === 0 && q.tau <= m.from + 0.5 * lesto && q.tau > m.to && this.canRead(q.def.id)) dest = m.x1;
      }
      const stopped = t.stop !== undefined && q.tau <= t.stop;
      if (t.fuoco) {
        // le crepe che si accendono si vedono bene: il tempo di accorgersene è quello di tutto il resto
        if (q.tau < t.fuoco.from + t.fuoco.warn && q.tau > t.fuoco.to) list.push({ id: t.id, s: q.s, x: q.x, vx: 0, w: 0, hw: t.hw, hd: FUOCO_HD, dest: null });
        continue;
      }
      if (t.masso) list.push({ id: t.id, s: q.s - MASSO_AVANTI, x: q.x, vx, w: t.w, hw: t.masso, hd: t.masso * 0.8, dest });
      if (t.onda) {
        // chi ondeggia si capisce dopo averlo guardato un po', o dal segno a terra
        vx = (touristX(t, q.tau - 0.05) - touristX(t, q.tau + 0.05)) / 0.1;
        if ((t.onda.warn > 0 && q.tau <= 0.45 + t.onda.warn) || (q.tau < 0.7 && this.canRead(t.id))) dest = t.x;
      }
      // finché copia, il mimo starà dove si va: inutile scappargli prima. Quando si pianta è un ostacolo come gli altri
      if (t.mimo && q.tau > t.mimo.fermo) continue;
      if (t.bandiera) {
        const b = t.bandiera, visto = (b.warn > 0 ? q.tau <= b.from + b.warn : q.tau <= b.from + 0.35 * lesto && this.canRead(t.id)) || q.tau < b.from - 0.1;
        const a = visto ? 1 : bandieraAmount(b, q.tau);
        if (Math.abs(a) > BANDIERA_BASSA) list.push({ id: t.id, s: q.s, x: q.x + Math.sign(a) * b.side * CORSIA, vx: 0, w: t.w, hw: BANDIERA_HALF, hd: 0.16, dest: null });
      }
      let largo = 0;
      if (t.giro) {
        const g = t.giro;
        const visto = (g.warn > 0 ? q.tau <= g.from + g.warn : q.tau <= g.from + 0.3 * lesto && this.canRead(t.id)) || (q.tau < g.from - 0.12 && q.tau > g.to);
        largo = (visto ? 1 : giroAmount(g, q.tau)) * g.largo;
      }
      list.push({ id: t.id, s: q.s, x: q.x, vx, w: stopped ? 0 : t.w, hw: t.hw + largo, hd: 0.2 + largo, dest });
      if (t.trolley) list.push({ id: t.id, s: q.s + 0.72, x: q.x, vx, w: stopped ? 0 : t.w, hw: 0.22, hd: 0.2, dest });
      if (t.cane) {
        const c = t.cane, visto = (c.warn > 0 ? q.tau <= c.from + c.warn : q.tau <= c.from + 0.35 * lesto && this.canRead(t.id)) || q.tau < c.from - 0.12;
        list.push({ id: t.id, s: q.s - 0.1, x: q.x + c.side * CORSIA * (visto ? 1 : caneAmount(c, q.tau)), vx: 0, w: t.w, hw: CANE_HALF, hd: 0.26, dest: null });
      }
      if (t.sweep) {
        const sw = t.sweep;
        const on = (sw.warn > 0 ? q.tau <= sw.from + sw.warn : q.tau <= sw.from + 0.4 * lesto && this.canRead(q.def.id)) || q.tau < sw.from - 0.12;
        if (on) list.push({ id: t.id, s: q.s, x: q.x + (sw.side * sw.len) / 2, vx: 0, w: t.w, hw: sw.len / 2, hd: 0.3, dest: null });
      }
    }
    this.snaps.push({ t: sim.t, list });
    while (this.snaps.length > 40) this.snaps.shift();
  }

  think(sim: Sim): Input {
    const k = this.skill;
    this.look(sim);
    const inp = this.inp;
    if (sim.t >= this.nextLapse) {
      this.lapseUntil = sim.t + k.lapseTime * this.rng.range(0.6, 1.4);
      this.nextLapse = sim.t + k.lapseEvery * this.rng.range(0.5, 1.5);
    }
    if (sim.t >= this.nextTick && sim.t > this.lapseUntil) {
      this.nextTick = sim.t + k.tick * this.rng.range(0.8, 1.2);
      this.plan(sim);
    }
    // la mano si muove verso la mira a velocità finita
    const q = clamp((sim.t - this.viaT) / DT + 0.2, 0, VIA - 1.01), i = Math.floor(q);
    const goal = clamp(lerp(this.via[i], this.via[i + 1], q - i) + this.noise, -LANE_HALF + 0.3, LANE_HALF - 0.3);
    const cur = inp.target ?? sim.x;
    const step = k.lat / 120;
    inp.target = cur + clamp(goal - cur, -step, step);
    return inp;
  }

  private plan(sim: Sim): void {
    const k = this.skill;
    let snap: Snap | null = null;
    for (let i = this.snaps.length - 1; i >= 0; i--) {
      if (sim.t - this.snaps[i].t >= k.reaction) {
        snap = this.snaps[i];
        break;
      }
    }
    if (!snap) return;
    const age = sim.t - snap.t;
    const steps = Math.min(PASSI, Math.round(k.look / DT));
    const cost = this.cost;
    cost.fill(0);
    const half = PLAYER.halfFront;
    for (const o of snap.list) {
      const vicino = Math.max(0.5, sim.v + o.w), tc = (o.s - o.w * age - sim.s) / vicino;
      const dur = (o.hd + PLAYER.halfDepth) / vicino;
      if (tc < -dur || tc > k.look + 0.1) continue;
      let x: number;
      if (o.dest !== null) x = o.dest;
      else x = o.x + o.vx * Math.min(age + Math.max(0, tc), 0.35);
      const i0 = Math.max(0, Math.floor((tc - dur) / DT));
      const i1 = Math.min(steps, Math.ceil((tc + dur) / DT));
      const r = o.hw + half;
      for (let i = i0; i <= i1; i++) {
        for (let j = 0; j < NX; j++) {
          const d = Math.abs(-LANE_HALF + j * DX - x) - r;
          if (d < 0) cost[i * NX + j] += 60 + -d * 40;
          else if (d < k.margin) cost[i * NX + j] += 6 * (1 - d / k.margin);
        }
      }
    }
    // programmazione dinamica all'indietro
    const reach = Math.max(1, Math.floor((k.lat * DT) / DX + 1e-6));
    let next = this.bufA;
    let cur = this.bufB;
    const choice = this.choice;
    for (let j = 0; j < NX; j++) {
      const x = -LANE_HALF + j * DX;
      next[j] = cost[steps * NX + j] + Math.abs(x) * 0.12 + (Math.abs(x) > LANE_HALF - half ? 500 : 0);
    }
    for (let i = steps - 1; i >= 0; i--) {
      for (let j = 0; j < NX; j++) {
        let b = Infinity;
        let bj = 0;
        for (let d = -reach; d <= reach; d++) {
          const q = j + d;
          if (q < 0 || q >= NX) continue;
          const v = next[q] + Math.abs(d) * DX * 0.5;
          if (v < b) { b = v; bj = d; }
        }
        const x = -LANE_HALF + j * DX;
        cur[j] = b + cost[i * NX + j] + (Math.abs(x) > LANE_HALF - half ? 500 : 0);
        choice[i * NX + j] = bj;
      }
      const tmp = next; next = cur; cur = tmp;
    }
    // la strada scelta, passo per passo: la mano la segue, e non taglia la curva addosso a chi sta ancora passando
    let j = clamp(Math.round(((this.inp.target ?? sim.x) + LANE_HALF) / DX), 0, NX - 1);
    this.viaT = sim.t;
    for (let i = 0; i < VIA; i++) {
      this.via[i] = -LANE_HALF + j * DX;
      if (i < steps) j = clamp(j + choice[i * NX + j], 0, NX - 1);
    }
    this.noise = this.noise * 0.6 + this.rng.gauss() * k.noise * 0.8;
  }
}

export type BotKind = 'perfetto' | 'medio' | 'bravo';
export function makeBot(kind: BotKind, course: Course, seed: number): Bot {
  return kind === 'perfetto' ? new PerfectBot(course) : new HumanBot(SKILLS[kind], seed);
}

export interface RunResult {
  won: boolean;
  s: number;
  level: number;
  hits: number;
  nears: number;
  time: number;
  hitsPerLevel: number[];
}

/** Gioca una partita intera senza grafica. */
export function playOut(sim: Sim, bot: Bot): RunResult {
  const per = LEVELS.map(() => 0);
  let guard = 0;
  while (sim.state === 'run' && guard++ < 120 * 400) {
    sim.step(bot.think(sim));
    for (const e of sim.events) if (e.type === 'hit') per[LEVELS.indexOf(sim.level)]++;
    sim.events.length = 0;
  }
  return { won: sim.state === 'won', s: sim.s, level: sim.level.id, hits: sim.hits, nears: sim.nears, time: sim.t, hitsPerLevel: per };
}
