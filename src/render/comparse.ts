/**
 * Gente che non corre incontro a nessuno: guarda le vetrine, fotografa la Cupola, si affaccia sull'Arno.
 * Stanno tutti fuori dalla corsia di gioco, fermi: servono solo a far vivere la città.
 * Quanti se ne vedono dipende dalla qualità; i turisti da schivare invece non cambiano mai.
 */
import type { Kind } from '../game/course';
import { Rng } from '../game/rng';
import { dalBanchino, arrivo } from './arrivo';
import type { WorldId } from './path';

export type PosaComparsa = 'vetrina' | 'foto' | 'cupola' | 'chiacchiera' | 'affacciato' | 'aspetta';

export interface Comparsa {
  luogo: WorldId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  kind: Kind;
  posa: PosaComparsa;
  seed: number;
  /** 0..1: si vede quando la qualità supera questo valore */
  peso: number;
  /** oltre questo punto del percorso non c'è più (chi sta al parapetto intralcerebbe il ritorno) */
  fino: number;
  /** prima di questo punto non c'è ancora (all'andata lì ci si corre in mezzo) */
  da: number;
}

const ALT = 0.12;
const PI = Math.PI;

export function creaComparse(): Comparsa[] {
  const r = new Rng(20261224);
  const out: Comparsa[] = [];
  const metti = (luogo: WorldId, x: number, z: number, y: number, yaw: number, kind: Kind, posa: PosaComparsa, fino = 1e9, da = 0): void => {
    out.push({ luogo, x, y, z, yaw, kind, posa, seed: Math.floor(r.next() * 1e9), peso: r.next(), fino, da });
  };
  const gente: Kind[] = ['gelato', 'telefono', 'calzini', 'buste', 'innamorata', 'innamorato', 'zaino', 'cappellone'];

  // via dei Servi: marciapiedi larghi un metro e mezzo, muri a 4,75 m
  const libero = (z: number): boolean => !(z < -82 && z > -93) && !(z < -174 && z > -185) && z > -258;
  let lato = 1;
  for (let z = -9; z > -258; z -= r.range(7.5, 13)) {
    if (!libero(z) || !libero(z - 1)) continue;
    lato = r.chance(0.7) ? -lato : lato;
    const x = lato * r.range(4.0, 4.2);
    const muro = lato > 0 ? PI / 2 : -PI / 2;
    const c = r.next();
    if (c < 0.34) metti('servi', x, z, ALT, muro + r.range(-0.3, 0.3), r.pick(gente), 'vetrina');
    else if (c < 0.62) {
      metti('servi', lato * 4.02, z, ALT, 0.1, r.pick(gente), 'chiacchiera');
      metti('servi', lato * 4.1, z + 0.85, ALT, PI - 0.1, r.pick(gente), 'chiacchiera');
    } else if (c < 0.84) metti('servi', lato * 3.85, z, ALT, PI + r.range(-0.2, 0.2), r.chance(0.5) ? 'telefono' : 'fotografo', 'foto');
    else metti('servi', x, z, ALT, PI + r.range(-0.4, 0.4), r.pick(gente), 'cupola');
  }

  // Lungarno, marciapiede dei palazzi
  const ostacoli = [[19.5, 27.4], [44.9, 47.4], [62, 73], [83, 86], [101.5, 105], [110.8, 113.2], [139, 142.5]];
  for (let x = 30; x < 176; x += r.range(8, 14)) {
    if (ostacoli.some(([a, b]) => x > a - 0.6 && x < b + 1.4)) continue;
    const z = r.range(1.3, 2.4);
    const y = (x > 16.4 && x < 60.8) || (x > 76 && x < 130) || x > 136 ? ALT : 0;
    const c = r.next();
    if (c < 0.3) metti('lungarno', x, 1.0, y, PI + r.range(-0.3, 0.3), r.pick(gente), 'vetrina');
    else if (c < 0.6) {
      metti('lungarno', x, z, y, PI / 2, r.pick(gente), 'chiacchiera');
      metti('lungarno', x + 0.88, z + 0.1, y, -PI / 2, r.pick(gente), 'chiacchiera');
    } else if (c < 0.82) metti('lungarno', x, z + 0.4, y, r.range(-0.5, 0.5), r.chance(0.5) ? 'telefono' : 'fotografo', 'foto');
    else metti('lungarno', x, z, y, r.range(-0.6, 0.6), r.pick(gente), 'aspetta');
  }
  // al parapetto, solo all'andata
  for (let x = 37; x < 146; x += r.range(9, 17)) {
    metti('lungarno', x, 12.08, 0, r.range(-0.2, 0.2), r.pick(gente), 'affacciato', 452);
    if (r.chance(0.45)) metti('lungarno', x + 0.8, 12.08, 0, r.range(-0.4, 0.1), r.pick(gente), 'affacciato', 452);
  }
  // al ritorno, dietro alle transenne: la coda per gli Uffizi, che non si muove mai
  for (let x = 44; x < 104; x += r.chance(0.12) ? r.range(3, 6) : r.range(0.8, 1.25)) {
    const c = r.next();
    metti('lungarno', x, 6.25 + r.range(-0.22, 0.12), 0, PI / 2 + r.range(-0.35, 0.35), r.pick(gente), c < 0.6 ? 'aspetta' : c < 0.8 ? 'chiacchiera' : 'foto', 1e9, 458);
  }
  // il pittore accanto ai quadri e la signora della bancarella
  metti('lungarno', 14.1, 1.75, 0, 0.15, 'cappellone', 'aspetta');
  metti('lungarno', 23.6, 3.0, ALT, 0.1, 'innamorata', 'aspetta');
  out[out.length - 1].peso = out[out.length - 2].peso = 0;

  // piazzale degli Uffizi: a sinistra la coda per la galleria, a destra i ritrattisti (stesse z di blender/uffizi.py)
  for (let z = 98; z > -286; z -= r.range(9, 15)) {
    const n = r.int(4, 8);
    for (let i = 0; i < n; i++, z -= r.range(0.85, 1.3)) {
      const c = r.next();
      metti('uffizi', -3.75 + r.range(-0.32, 0.3), z, 0, PI + r.range(-0.4, 0.4) + (c > 0.82 ? PI : 0), r.pick(gente), c < 0.55 ? 'aspetta' : c < 0.82 ? 'foto' : 'chiacchiera');
    }
  }
  for (const z of [96, 58, 22, -15, -52, -90, -128, -166, -204, -242, -280]) {
    metti('uffizi', 4.75, z + 0.62, 0, -1.1, r.chance(0.5) ? 'cappellone' : 'fotografo', 'aspetta');
    out[out.length - 1].peso *= 0.3;
    metti('uffizi', 4.0, z + 1.75, 0, PI - 0.35, r.pick(gente), 'vetrina');
    if (r.chance(0.6)) metti('uffizi', 4.95, z + 1.9, 0, PI + 0.2, r.pick(gente), 'vetrina');
  }
  // piazza della Signoria: chi fotografa il David, chi la fontana, chi guarda la torre
  const verso = (x: number, z: number, a: number, b: number): number => Math.atan2(a - x, b - z);
  for (const [x, z, a, b] of [
    [-3.4, -327.6, 0.3, -325.5], [-2.9, -323.4, 0.3, -325.5], [-4.6, -325.2, 0.3, -325.5], [-1.4, -317.2, 1.9, -315.2], [-14.2, -359.4, -9, -363], [-13.4, -367.2, -9, -363],
    [-5.1, -357.6, -9, -363], [-16.4, -363.2, -9, -363], [-20.5, -381, -15, -384], [-14.6, -314.2, -20, -306], [-27.5, -314.8, -26, -306], [-52, -345.4, 2, -330],
  ] as const) metti('uffizi', x, z, 0, verso(x, z, a, b) + r.range(-0.12, 0.12), r.chance(0.6) ? 'telefono' : 'fotografo', 'foto');
  for (const [x, z] of [[-18.5, -318.4], [-33, -322.5], [-45, -335.5], [-60, -351], [-26, -350.5], [-37, -362.5], [-46, -374], [-7.6, -340.2], [-30, -372]] as const) {
    const a = r.range(0, 6.2);
    metti('uffizi', x, z, 0, a, r.pick(gente), 'chiacchiera');
    metti('uffizi', x + Math.sin(a) * 0.92, z + Math.cos(a) * 0.92, 0, a + PI, r.pick(gente), 'chiacchiera');
  }
  for (const [x, z] of [[-23, -325], [-38.5, -331], [-22.4, -344], [-34, -355.4], [-54.5, -377]] as const) metti('uffizi', x, z, 0, verso(x, z, 2, -328), r.pick(gente), 'cupola');
  return out;
}

/** Punto calpestabile per chi fa cerchio attorno al protagonista: né dentro ai muri né in mezzo all'Arno. */
export function calpestabile(luogo: WorldId, s: number, x: number, z: number): boolean {
  if (luogo === 'servi') return s < 262 ? Math.abs(x) < 4.25 : true;
  if (luogo === 'uffizi') {
    if (z > -297) return Math.abs(x) < 5.9;
    // fra la Loggia dei Lanzi e Palazzo Vecchio, poi la piazza
    if (z > -311) return x > -6.3 && (x < 4 || z > -308.5);
    if (x > 4 + (z + 310) * 0.128) return false;
    const q = dalBanchino(arrivo(), x, z);
    return !(q.x > 24.9 && q.x < 31 && q.z > 9.2);
  }
  if (z > 12.15 || z < 1.2) return false;
  if (x > 24.9 && x < 31 && z > 9.2) return false;
  if (x > 19.8 && x < 27 && z < 3.6) return false;
  return !(x > 6 && x < 14.8 && z < 2.6);
}
