/**
 * Il traguardo di ogni percorso. Il banchino, chi ci cuoce, la platea e la camera della vittoria sono sempre gli stessi:
 * le misure sono quelle del Lungarno, e per gli altri percorsi tutto l'insieme si gira e si sposta in blocco.
 */
import { PERCORSO, type PercorsoId } from '../game/levels';
import { PONTE_Z0, SIGNORIA, type WorldId } from './path';

export interface Arrivo {
  mondo: WorldId;
  /** dove si mangia: davanti allo spigolo del banchino, al sole; `yaw` = verso dove guarda */
  x: number;
  z: number;
  yaw: number;
  /** quanto è girato tutto l'insieme rispetto al Lungarno */
  giro: number;
  /** da dove guarda la camera della vittoria (angolo come yaw): telefono in verticale, schermo largo */
  camera: [number, number];
}

/** il posto sul Lungarno: si guarda verso nord-est, con Ponte Vecchio in fondo */
const BASE = { x: 30.6, z: 9.25, yaw: Math.PI - 1.16 };
const S = SIGNORIA, seno = Math.sin(S.ang), coseno = Math.cos(S.ang);
/** ultimo punto del percorso in piazza: la formula è quella di path.ts */
const FINE = { x: -S.r * (1 - coseno) - seno * (500 - S.curva - S.r * S.ang), z: S.z0 - S.curva - S.r * seno - coseno * (500 - S.curva - S.r * S.ang) };
/** avanti e a destra rispetto all'arrivo */
const AVANTI = 1.2, DESTRA = 2.3;

const ARRIVI: Record<PercorsoId, Arrivo> = {
  duomo: { mondo: 'lungarno', ...BASE, giro: 0, camera: [Math.PI - 1.24, Math.PI - 1.13] },
  // in piazza il banchino sta a destra e si mangia guardando indietro: alle spalle c'è Palazzo Vecchio
  signoria: {
    mondo: 'uffizi',
    x: FINE.x - seno * AVANTI + coseno * DESTRA, z: FINE.z - coseno * AVANTI - seno * DESTRA,
    yaw: BASE.yaw + S.ang + Math.PI / 2, giro: S.ang + Math.PI / 2,
    camera: [Math.PI - 1.24 + S.ang + Math.PI / 2, Math.PI - 1.13 + S.ang + Math.PI / 2],
  },
  // in Oltrarno sta a destra, nello slargo con le lampadine: dietro al panino si vede tutto il ponte
  ponte: {
    mondo: 'ponte', x: DESTRA, z: PONTE_Z0 - 500 - AVANTI, yaw: BASE.yaw + Math.PI / 2, giro: Math.PI / 2,
    camera: [Math.PI - 1.24 + Math.PI / 2, Math.PI - 1.13 + Math.PI / 2],
  },
  // in fondo all'Inferno sta a sinistra: dietro al panino c'è Lucifero
  inferno: {
    mondo: 'inferno', x: -DESTRA, z: PONTE_Z0 - 600 - AVANTI, yaw: BASE.yaw - Math.PI / 2, giro: -Math.PI / 2,
    camera: [0.12, 0.3],
  },
};
export const arrivo = (): Arrivo => ARRIVI[PERCORSO.id];

/** Un punto preso sul Lungarno, attorno al banchino, portato al traguardo di questo percorso. */
export function alBanchino(a: Arrivo, x: number, z: number): { x: number; z: number } {
  const c = Math.cos(a.giro), s = Math.sin(a.giro), dx = x - BASE.x, dz = z - BASE.z;
  return { x: a.x + dx * c + dz * s, z: a.z - dx * s + dz * c };
}
/** E al contrario: serve per sapere se un punto finisce dentro al banchino. */
export function dalBanchino(a: Arrivo, x: number, z: number): { x: number; z: number } {
  const c = Math.cos(a.giro), s = Math.sin(a.giro), dx = x - a.x, dz = z - a.z;
  return { x: BASE.x + dx * c - dz * s, z: BASE.z + dx * s + dz * c };
}
