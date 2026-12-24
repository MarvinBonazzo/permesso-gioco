/**
 * Gente che non corre incontro a nessuno: guarda le vetrine, fotografa la Cupola, si affaccia sull'Arno.
 * Stanno tutti fuori dalla corsia di gioco, fermi: servono solo a far vivere la città.
 * Quanti se ne vedono dipende dalla qualità; i turisti da schivare invece non cambiano mai.
 */
import type { Kind } from '../game/course';
import { Rng } from '../game/rng';
import type { Aspetto } from './aspetti';
import { dalBanchino, arrivo } from './arrivo';
import type { WorldId } from './path';

export type PosaComparsa = 'mestiere' | 'vetrina' | 'foto' | 'cupola' | 'chiacchiera' | 'affacciato' | 'aspetta';

export interface Comparsa {
  luogo: WorldId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  kind: Kind;
  /** personaggio speciale */
  chi?: Aspetto;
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
  // Ponte Vecchio: marciapiedi stretti, tutti col naso alle vetrine; dove il ponte si apre si fotografa il tramonto
  for (let z = 92; z > -340; z -= r.range(4.2, 8.5)) {
    if (z < -84 && z > -150) continue;
    lato = r.chance(0.72) ? -lato : lato;
    const muro = lato > 0 ? PI / 2 : -PI / 2, c = r.next();
    if (c < 0.62) {
      metti('ponte', lato * 3.42, z, ALT, muro + r.range(-0.35, 0.35), r.pick(gente), 'vetrina');
      if (r.chance(0.4)) metti('ponte', lato * 3.45, z - r.range(0.8, 1.1), ALT, muro + r.range(-0.4, 0.4), r.pick(gente), 'vetrina');
    } else if (c < 0.8) {
      metti('ponte', lato * 3.45, z, ALT, 0.1, r.pick(gente), 'chiacchiera');
      metti('ponte', lato * 3.5, z + 0.86, ALT, PI - 0.1, r.pick(gente), 'chiacchiera');
    } else metti('ponte', lato * 3.4, z, ALT, PI + r.range(-0.3, 0.3), r.chance(0.5) ? 'telefono' : 'fotografo', 'foto');
  }
  for (let z = -93; z > -144; z -= r.range(2.2, 4.4)) {
    if (z > -122.5 && z < -113) continue;
    metti('ponte', 11.55, z, ALT, PI / 2 + r.range(-0.4, 0.4), r.pick(gente), r.chance(0.55) ? 'affacciato' : 'foto');
  }
  for (const [x, z] of [[6.6, -99.5], [8.8, -107], [6.2, -128.5], [9.2, -135.5], [5.4, -141], [-6.9, -96.5], [-6.6, -110.4], [-7.2, -124.6], [-6.7, -138.5]] as const) {
    const a = r.range(0, 6.2);
    metti('ponte', x, z, ALT, a, r.pick(gente), 'chiacchiera');
    metti('ponte', x + Math.sin(a) * 0.92, z + Math.cos(a) * 0.92, ALT, a + PI, r.pick(gente), 'chiacchiera');
  }
  for (const z of [-93.8, -100.6, -107.8, -114.9, -121.9, -129, -135.8, -142.6]) metti('ponte', -8.35, z, ALT, -PI / 2 + r.range(-0.3, 0.3), r.pick(gente), 'affacciato');
  // Oltrarno: chi aspetta il panino e chi guarda le lampadine
  for (const [x, z, a] of [[-3.7, -364, 0.3], [3.7, -369.5, 3.4], [-3.75, -374.6, 2.9], [3.8, -380, -1.4], [-3.7, -386.5, 3.2], [7.2, -394.6, 2.5], [8.6, -396.4, 2.2], [10.8, -399.5, -1.6], [9.6, -404.8, 0.6], [6.4, -406.6, 0.2], [-3.8, -396, 1.7], [-3.75, -405.5, 1.4], [-3.7, -411.5, 3.0], [3.6, -416, 3.3]] as const) metti('ponte', x, z, z < -391 && x > 0 ? 0 : ALT, a, r.pick(gente), r.chance(0.5) ? 'aspetta' : 'cupola');
  // chi in strada ci lavora: statue viventi, musicanti, il vigile, gli sposi col fotografo e un bagnante alla fontana del Nettuno
  const speciali: Comparsa[] = [];
  const fa = (luogo: WorldId, chi: Aspetto, x: number, z: number, y: number, yaw: number, kind: Kind = 'zaino', posa: PosaComparsa = 'mestiere', fino = 1e9, da = 0): void => {
    speciali.push({ luogo, x, y, z, yaw, kind, chi, posa, seed: Math.floor(r.next() * 1e9), peso: r.next() * 0.45, fino, da });
  };
  fa('servi', 'fisarmonica', 4.05, -34, ALT, -0.75);
  fa('servi', 'vigile', -3.75, -87, 0, 0.45);
  fa('servi', 'nonna', -4.1, -131, ALT, 0.5, 'buste', 'chiacchiera');
  fa('servi', 'cameriere', 4.05, -150, ALT, -0.6);
  fa('servi', 'statua', -4.05, -205, ALT, 0.6);
  fa('lungarno', 'statua', 134, 2.3, ALT, 0.25);
  fa('lungarno', 'fisarmonica', 92, 11.75, 0, PI + 0.3, 'zaino', 'mestiere', 452);
  fa('lungarno', 'dante', 57, 2.2, ALT, 0.35, 'guida');
  fa('lungarno', 'tamburino', 37, 2.5, ALT, 0.3);
  for (const [z, chi] of [[78, 'statua'], [40, 'dante'], [3.5, 'statua'], [-34, 'fisarmonica'], [-71, 'statua'], [-109, 'tamburino'], [-147, 'statua'], [-185, 'vigile'], [-223, 'statua'], [-261, 'laureato']] as const) fa('uffizi', chi, 4.05, z, 0, -0.55, 'guida');
  fa('uffizi', 'sposa', -22.4, -319.6, 0, 2.95, 'innamorata');
  fa('uffizi', 'sposo', -21.8, -319.5, 0, 3.05, 'innamorato');
  metti('uffizi', -21.7, -322.4, 0, 3.05 - PI, 'fotografo', 'foto');
  fa('uffizi', 'vigile', -11.5, -335.5, 0, 0.6);
  fa('uffizi', 'statua', -27, -329.5, 0, -2.4);
  fa('uffizi', 'tamburino', -30, -348.5, 0, 0.7);
  fa('uffizi', 'fisarmonica', -40, -344.6, 0, 3.0);
  fa('uffizi', 'bagnante', -13, -361, 0, -0.3);
  // all'Inferno: Caronte aspetta clienti, i diavoli controllano i biglietti, Dante e Virgilio prendono appunti
  for (const [z, chi, l] of [[84, 'caronte', 1], [66, 'diavolo', -1], [41, 'virgilio', 1], [40, 'dante', 1], [22, 'fantasma', -1], [3, 'diavolo', 1], [-18, 'fantasma', 1], [-39, 'diavolo', -1], [-61, 'fisarmonica', 1], [-79, 'diavolo', 1]] as const)
    fa('inferno', chi, l * (chi === 'dante' ? 3.35 : 3.72), z, 0, l * (chi === 'dante' ? 1.2 : -0.7), chi === 'virgilio' || chi === 'dante' ? 'guida' : 'zaino');
  for (let i = 0; i < 9; i++) fa('inferno', i % 2 ? 'diavolo' : 'fantasma', (i % 2 ? 1 : -1) * 3.5, -113.5 - i * 19.3, 0, (i % 2 ? -1 : 1) * 0.6);
  for (let i = 0; i < 8; i++) fa('inferno', i % 3 === 2 ? 'beatrice' : i % 2 ? 'caronte' : 'fantasma', (i % 2 ? -1 : 1) * 3.95, -322 - i * 22, i % 3 === 2 ? 0 : -0.95, (i % 2 ? 1 : -1) * 0.5);
  fa('ponte', 'fisarmonica', 5.3, -112.2, ALT, -0.9);
  fa('ponte', 'sposa', 9.7, -103, ALT, -2.0, 'innamorata');
  fa('ponte', 'sposo', 9.9, -102.35, ALT, -2.1, 'innamorato');
  metti('ponte', 7.1, -104.2, ALT, 1.2, 'fotografo', 'foto');
  fa('ponte', 'statua', 5.1, -132.4, ALT, -0.6);
  fa('ponte', 'vigile', -3.6, -148.8, ALT, 0.4);
  fa('ponte', 'beatrice', 3.45, 61, ALT, 1.2, 'guida', 'vetrina');
  fa('ponte', 'dante', 3.5, 60.1, ALT, 0.4, 'guida');
  fa('ponte', 'nonna', -3.45, -41, ALT, 0.6, 'buste', 'chiacchiera');
  fa('ponte', 'laureato', 3.45, -205, ALT, -0.5);
  fa('ponte', 'cameriere', -3.75, -379.5, ALT, 0.7);
  fa('ponte', 'tamburino', 8.2, -407, 0, -0.9);
  fa('ponte', 'monopattino', -3.6, -355.6, 0, 0.8);
  // Inferno: in gola ci si fa i selfie con la lava, a Dite si sta nelle arche dalla cintola in su, a Cocito dal collo in giù c'è il ghiaccio
  for (let z = 78; z > -92; z -= r.range(4.6, 9)) {
    lato = r.chance(0.7) ? -lato : lato;
    const c = r.next(), muro = lato > 0 ? PI / 2 : -PI / 2;
    if (c < 0.5) metti('inferno', lato * 3.72, z, 0, muro + r.range(-0.4, 0.4), r.chance(0.5) ? 'telefono' : 'fotografo', 'foto');
    else if (c < 0.72) metti('inferno', lato * 3.7, z, 0, -muro + r.range(-0.3, 0.3), 'selfie', 'foto');
    else { metti('inferno', lato * 3.62, z, 0, 0.1, r.pick(gente), 'chiacchiera'); metti('inferno', lato * 3.66, z + 0.92, 0, PI - 0.1, r.pick(gente), 'chiacchiera'); }
  }
  for (const [x, z] of ARCHE) if (r.chance(0.72)) metti('inferno', x, z + r.range(-0.4, 0.4), -0.42, (x > 0 ? -PI / 2 : PI / 2) + r.range(-0.7, 0.7), r.pick(gente), r.chance(0.5) ? 'foto' : 'chiacchiera');
  for (let z = -312; z > -492; z -= r.range(2.3, 4.6)) {
    lato = r.chance(0.7) ? -lato : lato;
    metti('inferno', lato * r.range(3.35, 4.5), z, r.range(-1.12, -0.86), r.range(-0.9, 0.9) + (r.chance(0.7) ? PI : 0), r.pick(gente), 'chiacchiera');
  }
  for (const [x, z] of [[-23, -325], [-38.5, -331], [-22.4, -344], [-34, -355.4], [-54.5, -377]] as const) metti('uffizi', x, z, 0, verso(x, z, 2, -328), r.pick(gente), 'cupola');
  // nessuno sta dentro a un altro
  return [...speciali, ...out.filter((c) => !speciali.some((s) => s.luogo === c.luogo && Math.hypot(s.x - c.x, s.z - c.z) < 0.95))];
}

/** le arche infuocate della Città di Dite (blender/inferno.py): x, z */
const ARCHE = [[-4.42, -108.5], [-4.42, -118.35], [-4.42, -127.21], [-4.42, -136.32], [-4.42, -145.54], [-4.42, -155.0], [-4.42, -164.79], [-4.42, -174.17], [-4.42, -183.16], [-4.42, -191.58], [-4.42, -200.05], [-4.42, -210.4], [-4.42, -219.06], [-4.42, -228.19], [-4.42, -237.69], [-4.42, -248.28], [-4.42, -257.37], [-4.42, -265.83], [-4.42, -275.82], [-4.42, -284.61], [4.42, -113.1], [4.42, -122.96], [4.42, -132.26], [4.42, -142.17], [4.42, -150.65], [4.42, -161.08], [4.42, -171.66], [4.42, -180.6], [4.42, -189.65], [4.42, -198.7], [4.42, -209.1], [4.42, -217.94], [4.42, -226.52], [4.42, -236.29], [4.42, -245.67], [4.42, -255.92], [4.42, -264.74], [4.42, -274.56], [4.42, -285.11]] as const;

/** Quant'è alto il terreno in quel punto: sul marciapiede si sta uno scalino più su, se no le scarpe ci affondano dentro. */
export function scalino(luogo: WorldId, x: number, z: number): number {
  let d = -1; // quanto si è dentro al marciapiede
  if (luogo === 'servi') { if (z > -258 && !(z < -82 && z > -93) && !(z < -174 && z > -185)) d = Math.abs(x) - 2.95; }
  else if (luogo === 'ponte') { if (!(z < -391 && x > 0)) d = Math.abs(x) - 2.95; }
  else if (luogo === 'lungarno') { if ((x > 16.4 && x < 60.8) || (x > 76 && x < 130) || x > 136) d = 3.2 - z; }
  return ALT * Math.max(0, Math.min(1, (d + 0.12) / 0.2));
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
  if (luogo === 'inferno') return Math.abs(x) < (z > -96 ? 3.95 : z > -300 ? 3.7 : 4.4) && !(z < -499.5 && x < -2.2);
  if (luogo === 'ponte') {
    if (z < -146 || z > -90) {
      // lo slargo dell'arrivo si apre a destra, col banchino in mezzo
      if (z < -391.8 && z > -408.5 && x > 3.6) { const q = dalBanchino(arrivo(), x, z); return x < 12.2 && !(q.x > 24.7 && q.x < 31.2 && q.z > 9.1 && q.z < 12.6); }
      return Math.abs(x) < (z < -345 ? 4.3 : 3.75);
    }
    // sotto gli archi si sta fra un pilastro e l'altro
    if (x < 0) return x > -8.5 && !(x < -4.1 && x > -5.6 && Math.abs(((z + 90) / 7) - Math.round((z + 90) / 7)) < 0.11);
    return x < 11.7 && Math.hypot(x - 8.7, z + 118) > 2.7;
  }
  if (z > 12.15 || z < 1.2) return false;
  if (x > 24.9 && x < 31 && z > 9.2) return false;
  if (x > 19.8 && x < 27 && z < 3.6) return false;
  return !(x > 6 && x < 14.8 && z < 2.6);
}
