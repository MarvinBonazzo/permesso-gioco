/**
 * Le cinque corsie: quali sono libere e quali no, nel momento in cui ci si arriva.
 * Non guarda dove sta la gente adesso ma dove sarà all'incontro: una guida che manda contro qualcuno sarebbe peggio di nessuna guida.
 */
import { CORSIE, LANE_HALF, PLAYER } from './levels';
import { touristBoxes, touristS, type Box } from './course';
import type { Sim } from './sim';

/** oltre questi secondi non si guarda (la guida ne mostra comunque meno) */
const VISTA = 2.8;
/** due file più vicine di così si passano insieme (m) */
const FILA = 1.3;
const ATTIMI = [-0.09, 0, 0.07] as const;

export interface Corsie {
  /** per ogni corsia, il punto (m) in cui il primo che ci si mette in mezzo la chiude; Infinity = libera fin dove si guarda */
  readonly fine: number[];
  /** la prima fila che si incontra: dov'è (m) e fra quanti secondi */
  fila: number;
  fra: number;
  /** la corsia dove conviene passare, o -1 se la strada è tutta libera */
  buona: number;
}
export const nuoveCorsie = (): Corsie => ({ fine: CORSIE.map(() => Infinity), fila: Infinity, fra: Infinity, buona: -1 });

const scatole: Box[] = [];

export function leggiCorsie(sim: Sim, out: Corsie): Corsie {
  const v = Math.max(2, sim.v);
  out.fine.fill(Infinity);
  out.fila = Infinity;
  for (const q of sim.tourists) {
    if (q.hit || q.s < sim.s - 1.2 || q.s > sim.s + VISTA * (v + 1.4)) continue;
    // fra quanto lo si incontra, andando così
    let dt = 0;
    for (let i = 0; i < 3; i++) dt = Math.max(0, (touristS(q.def, q.tau - dt) - sim.s) / v);
    if (dt > VISTA) continue;
    // un attimo prima, all'incontro e un attimo dopo: uno zaino che gira o un bastone che spazza occupa più di una corsia
    for (const k of ATTIMI) {
      const n = touristBoxes(q.def, q.tau - Math.max(0, dt + k), scatole);
      for (let b = 0; b < n; b++) {
        const { s, x, hw, hd } = scatole[b];
        if (s + hd + PLAYER.halfDepth < sim.s) continue;
        for (let i = 0; i < CORSIE.length; i++) {
          if (Math.abs(x - CORSIE[i]) >= hw + PLAYER.halfFront + 0.02) continue;
          if (s < out.fine[i]) out.fine[i] = s;
          if (s < out.fila) out.fila = s;
        }
      }
    }
  }
  out.fra = (out.fila - sim.s) / v;
  const prima = out.buona;
  out.buona = -1;
  if (out.fila === Infinity) return out;
  let meglio = -Infinity;
  for (let i = 0; i < CORSIE.length; i++) {
    const oltre = out.fine[i] - out.fila;
    if (oltre < FILA) continue;
    // fra le libere, quella che lo resta più a lungo e che costa meno strada; e non si cambia idea per un'inezia
    const voto = Math.min(oltre, 9) * 0.22 - Math.abs(CORSIE[i] - sim.x) + (i === prima ? 0.35 : 0);
    if (voto > meglio) { meglio = voto; out.buona = i; }
  }
  return out;
}

/** La corsia in cui cade un punto della strada. */
export const corsiaDi = (x: number): number => Math.min(CORSIE.length - 1, Math.max(0, Math.floor(x + LANE_HALF)));
