/**
 * Dal percorso (s = metri fatti, x = scostamento laterale) al mondo 3D.
 *
 * Mondo "servi":    via dei Servi, si corre verso -Z con la Cupola in fondo;
 *                   a 264 m si svolta a sinistra in un sottopasso.
 * Mondo "lungarno": si esce dall'arco degli Uffizi verso l'Arno (+Z), si gira a
 *                   sinistra verso est, a 460 m dietrofront e si torna verso ovest,
 *                   con Ponte Vecchio davanti.
 */
import { PERCORSO, type PercorsoId, type PlaceId } from '../game/levels';

export type WorldId = 'servi' | 'lungarno' | 'uffizi' | 'ponte' | 'inferno';
/** la scena in cui sta un pezzo di percorso */
export const mondoDi = (p: PlaceId): WorldId => (p === 'servi' || p === 'ponte' ? p : p === 'uffizi' || p === 'signoria' ? 'uffizi' : p === 'gola' || p === 'dite' || p === 'cocito' ? 'inferno' : 'lungarno');

export interface Frame {
  world: WorldId;
  x: number;
  z: number;
  /** direzione di marcia: angolo attorno a Y, 0 = verso -Z, positivo = verso sinistra */
  yaw: number;
}

export const TURN_A = { at: 264, r: 4.2 };
export const SWAP_S = 278.5;
export const TURN_B = { at: 289.5, r: 5.5 };
/** stretto: al ritorno la corsia deve stare fra le case e il parapetto sull'Arno (z = 12,4) */
export const UTURN = { at: 460, r: 1.25 };
const HALF_PI = Math.PI / 2;
const LEN_A = TURN_A.r * HALF_PI;
const LEN_B = TURN_B.r * HALF_PI;
const LEN_U = UTURN.r * Math.PI;
/** linee di marcia sul Lungarno */
export const EAST_Z = 1.5 + TURN_B.r;
export const WEST_Z = EAST_Z + UTURN.r * 2;
export const UTURN_X = TURN_B.r + (UTURN.at - TURN_B.at - LEN_B);
export const FINISH_X = UTURN_X - (600 - UTURN.at - LEN_U);
export const UTURN_END = UTURN.at + LEN_U;

/**
 * Mondo "uffizi": il piazzale verso la torre di Palazzo Vecchio (-Z), poi si passa fra la Loggia dei Lanzi
 * e il palazzo e la strada piega a sinistra nella piazza.
 */
export const SIGNORIA = { z0: 108, curva: 408, r: 35, ang: (49 * Math.PI) / 180 };
const LEN_S = SIGNORIA.r * SIGNORIA.ang;
function frameSignoria(s: number, out: Frame): Frame {
  const a = Math.max(0, Math.min(SIGNORIA.ang, (s - SIGNORIA.curva) / SIGNORIA.r)), d = Math.max(0, s - SIGNORIA.curva - LEN_S);
  out.world = 'uffizi';
  out.x = -SIGNORIA.r * (1 - Math.cos(a)) - Math.sin(a) * d;
  out.z = SIGNORIA.z0 - Math.min(s, SIGNORIA.curva) - SIGNORIA.r * Math.sin(a) - Math.cos(a) * d;
  out.yaw = a;
  return out;
}

/** Mondi "ponte" e "inferno": tutto diritto verso -Z. */
export const PONTE_Z0 = 100;

/** `id` va detto da chi costruisce una scena: un luogo si carica anche mentre è ancora scelto un altro percorso. */
export function frameAt(s: number, out: Frame = { world: 'servi', x: 0, z: 0, yaw: 0 }, id: PercorsoId = PERCORSO.id): Frame {
  if (id === 'signoria') return frameSignoria(s, out);
  if (id === 'ponte' || id === 'inferno') {
    out.world = id; out.x = 0; out.z = PONTE_Z0 - s; out.yaw = 0;
    return out;
  }
  if (s < SWAP_S) {
    out.world = 'servi';
    if (s < TURN_A.at) {
      out.x = 0; out.z = -s; out.yaw = 0;
    } else if (s < TURN_A.at + LEN_A) {
      const a = (s - TURN_A.at) / TURN_A.r;
      out.x = -TURN_A.r * (1 - Math.cos(a));
      out.z = -TURN_A.at - TURN_A.r * Math.sin(a);
      out.yaw = a;
    } else {
      out.x = -TURN_A.r - (s - TURN_A.at - LEN_A);
      out.z = -TURN_A.at - TURN_A.r;
      out.yaw = HALF_PI;
    }
    return out;
  }
  out.world = 'lungarno';
  if (s < TURN_B.at) {
    // verso +Z
    out.x = 0; out.z = 1.5 - (TURN_B.at - s); out.yaw = Math.PI;
  } else if (s < TURN_B.at + LEN_B) {
    const a = (s - TURN_B.at) / TURN_B.r;
    out.x = TURN_B.r * (1 - Math.cos(a));
    out.z = 1.5 + TURN_B.r * Math.sin(a);
    out.yaw = Math.PI + a;
  } else if (s < UTURN.at) {
    out.x = TURN_B.r + (s - TURN_B.at - LEN_B);
    out.z = EAST_Z;
    out.yaw = Math.PI * 1.5;
  } else if (s < UTURN.at + LEN_U) {
    // dietrofront verso destra (verso il fiume)
    const a = (s - UTURN.at) / UTURN.r;
    out.x = UTURN_X + UTURN.r * Math.sin(a);
    out.z = EAST_Z + UTURN.r * (1 - Math.cos(a));
    out.yaw = Math.PI * 1.5 - a;
  } else {
    out.x = UTURN_X - (s - UTURN.at - LEN_U);
    out.z = WEST_Z;
    out.yaw = HALF_PI;
  }
  return out;
}

/** Direzione della camera: come la marcia, ma con le svolte ammorbidite. */
export function cameraYaw(s: number): number {
  const ease = (a: number, b: number): number => {
    const k = Math.max(0, Math.min(1, (s - a) / (b - a)));
    return k * k * k * (k * (k * 6 - 15) + 10);
  };
  if (PERCORSO.id === 'signoria') return SIGNORIA.ang * ease(SIGNORIA.curva - 6, SIGNORIA.curva + LEN_S + 6);
  if (PERCORSO.id === 'ponte' || PERCORSO.id === 'inferno') return 0;
  if (s < SWAP_S) return HALF_PI * ease(TURN_A.at - 1.5, TURN_A.at + LEN_A + 2.5);
  if (s < 400) return Math.PI + HALF_PI * ease(TURN_B.at - 2.5, TURN_B.at + LEN_B + 3);
  return Math.PI * 1.5 - Math.PI * ease(UTURN.at - 1, UTURN.at + LEN_U + 5);
}

/** Punto nel mondo a s metri e x di lato (positivo = destra di chi corre). */
export function toWorld(f: Frame, x: number): { x: number; z: number } {
  // avanti = (-sin yaw, -cos yaw); destra = (cos yaw, -sin yaw)
  return { x: f.x + Math.cos(f.yaw) * x, z: f.z - Math.sin(f.yaw) * x };
}
