/**
 * Il protagonista: un uomo qualunque, capelli castani e vestiti di tutti i giorni.
 * Giubbotto rosso e sciarpa viola insieme non li porta nessun turista: si ritrova al volo anche di spalle.
 * Ogni vestito è un oggetto a parte, perché li perde uno alla volta: sciarpa, giubbotto, camicia, scarpe, jeans, mutande coi cuori.
 */
import * as THREE from 'three';
import type { Garment } from '../game/levels';
import { Rng } from '../game/rng';
import { SLOT as S } from './charMaterial';
import { face } from './greybox';
import { PrimBuilder } from './prim';
import { B, defaultRest, type Rest } from './rig';

export interface HeroAsset {
  rest: Rest;
  body: THREE.BufferGeometry;
  parts: Record<Garment, THREE.BufferGeometry>;
  /** due peli sul petto, visibili solo senza camicia */
  peli: THREE.BufferGeometry;
}

type V = [number, number, number];
type Fetta = [number, number, number, number];
const PI = Math.PI;
/** Di che colore è cosa (i valori stanno in cast.ts). */
const T = { rosso: S.panno, viola: S.sciarpa, maglia: S.accA, cuoio: S.accB, jeans: S.bottom, chiaro: S.accC, cuori: S.accD } as const;

// ------------------------------------------------------------------ corpo

/** Sagoma del corpo dal collo al cavallo: [altezza, raggio x, raggio z, centro z]. */
const CORPO: Fetta[] = [
  [1.2, 0.078, 0.074, 0.002], [1.165, 0.142, 0.104, 0], [1.1, 0.205, 0.142, -0.002], [1.0, 0.212, 0.158, 0.004], [0.9, 0.198, 0.154, 0.01],
  [0.8, 0.186, 0.15, 0.014], [0.71, 0.189, 0.15, 0.008], [0.63, 0.19, 0.15, 0], [0.565, 0.165, 0.135, 0], [0.535, 0.06, 0.055, 0],
];
const SPALLA: V = [0.2, 1.1, 0], GOMITO: V = [0.225, 0.86, 0], POLSO: V = [0.235, 0.68, 0.01];
const ANCA = 0.105;

/** La stessa sagoma fra due altezze, più larga di `g`: così ogni vestito segue il corpo. */
function sopra(su: number, giu: number, g: number, passi = 7): Fetta[] {
  const a = (y: number): Fetta => {
    let i = 1;
    while (i < CORPO.length - 1 && y < CORPO[i][0]) i++;
    const p = CORPO[i - 1], q = CORPO[i], k = Math.max(0, Math.min(1, (y - p[0]) / (q[0] - p[0])));
    return [y, p[1] + (q[1] - p[1]) * k + g, p[2] + (q[2] - p[2]) * k + g, p[3] + (q[3] - p[3]) * k];
  };
  return Array.from({ length: passi + 1 }, (_, i) => a(su + ((giu - su) * i) / Math.max(1, passi)));
}
/** Punto della sagoma a `a` radianti dal davanti, per appoggiarci tasche, cerniere e bottoni. */
function su(a: number, y: number, g: number): V {
  const [f] = sopra(y, y, g, 0);
  return [f[1] * Math.sin(a), y, f[3] + f[2] * Math.cos(a)];
}

/** Attaccatura dei capelli: quanto scendono dalla cima (radianti) a seconda di quanto si è lontani dal davanti. */
const ATTACCO: [number, number][] = [[0, 0.74], [0.62, 0.78], [0.92, 1.3], [1.06, 1.62], [1.2, 1.5], [1.34, 1.3], [1.8, 1.3], [2.0, 1.72], [2.5, 1.86], [PI + 0.01, 1.9]];
/** Capelli corti castani, un pezzo solo: ciocche che partono dalla cima, ciuffo pettinato di lato, punte irregolari sulla nuca. */
function capelli(b: PrimBuilder): void {
  b.tela(
    S.hair, 60, 9,
    (u, v) => {
      const a = (u - 0.5) * 2 * PI, d = Math.abs(a), i = Math.max(1, ATTACCO.findIndex((q) => q[0] >= d)), [p, q] = [ATTACCO[i - 1], ATTACCO[i]];
      const ciocca = (0.5 + 0.5 * Math.cos(a * 10 + 1.7 * Math.sin(a * 2) + v * 1.3)) ** 0.8;
      const t = v * (p[1] + ((q[1] - p[1]) * (d - p[0])) / (q[0] - p[0]) + ciocca * (d > 1.9 ? 0.17 : 0.07));
      const ciuffo = Math.exp(-(((a - 0.3) / 0.8) ** 2)) * Math.sin(PI * Math.min(1, v * 0.8 + 0.12)) ** 1.5;
      const g = (0.012 + 0.02 * ciocca) * Math.sin(PI * Math.min(0.97, 0.12 + v * 0.86)) + 0.045 * ciuffo + (v === 0 ? 0.012 : 0);
      return [(0.222 + g) * Math.sin(t) * Math.sin(a), 1.43 + (0.242 + g) * Math.cos(t), 0.002 + (0.217 + g) * Math.sin(t) * Math.cos(a)];
    },
    () => [B.head, B.head, 1],
    (u, v) => 0.72 + 0.28 * (0.5 + 0.5 * Math.cos((u - 0.5) * 20 * PI + 1.7 * Math.sin((u - 0.5) * 4 * PI) + v * 1.3)),
  );
}

/** `k` = finezza: la versione leggera serve solo per l'ombra. */
export function creaEroe(k = 1): HeroAsset {
  const b = new PrimBuilder(k), sagoma = k < 0.5;
  face(b, 0.058, Math.max(k, 0.45));
  b.busto(S.skin, CORPO, 20);
  for (const [s, U, E, H, L, K, F] of [[1, B.armL, B.foreL, B.handL, B.legL, B.shinL, B.footL], [-1, B.armR, B.foreR, B.handR, B.legR, B.shinR, B.footR]] as const) {
    b.tube(U, S.skin, [s * SPALLA[0], SPALLA[1], 0], [s * GOMITO[0], GOMITO[1], 0], 0.06, 0.05);
    b.tube(E, S.skin, [s * GOMITO[0], GOMITO[1], 0], [s * POLSO[0], POLSO[1], POLSO[2]], 0.047, 0.038, 9);
    b.ball(H, S.skin, [s * POLSO[0], POLSO[1] - 0.05, POLSO[2]], [0.047, 0.062, 0.047], 10);
    b.tube(L, S.skin, [s * ANCA, 0.57, 0], [s * ANCA, 0.33, 0], 0.088, 0.068);
    b.tube(K, S.skin, [s * ANCA, 0.33, 0], [s * ANCA, 0.09, 0], 0.062, 0.046);
    b.ball(F, S.skin, [s * (ANCA + 0.005), 0.05, 0.045], [0.06, 0.048, 0.115], 11);
  }
  if (sagoma) b.ball(B.head, S.hair, [0, 1.57, -0.01], [0.225, 0.13, 0.215], 12);
  else {
    capelli(b);
    b.ball(B.belly, S.blush, [0, 0.79, 0.163], [0.011, 0.014, 0.004], 7);
  }
  const pezzo = (f: (p: PrimBuilder) => void): THREE.BufferGeometry => fai(f, k);
  return {
    rest: defaultRest(),
    body: b.build(),
    peli: fai(peli, 1),
    parts: { sciarpa: pezzo(sciarpa), giacca: pezzo((p) => giacca(p, sagoma)), camicia: pezzo((p) => camicia(p, sagoma)), scarpe: pezzo(scarpe), pantaloni: pezzo((p) => pantaloni(p, sagoma)), mutande: pezzo((p) => mutande(p, sagoma)) },
  };
}
export const creaOmbraEroe = (): HeroAsset => creaEroe(0.45);

/** Un ciuffo di peli sul petto, dai bordi a zig-zag. */
function peli(h: PrimBuilder): void {
  const caso = new Rng(1265), SU = 1.082, GIU = 0.9;
  const largo: [number, number][] = [[SU, 0.02], [1.07, 0.07], [1.035, 0.088], [0.995, 0.07], [0.955, 0.036], [0.92, 0.016], [GIU, 0.004]];
  const righe = 20, zig = Array.from({ length: righe + 1 }, () => 0.8 + caso.next() * 0.7);
  h.tela(
    S.hair, 6, righe,
    (u, v) => {
      const y = SU - (SU - GIU) * v, i = Math.max(1, largo.findIndex((l) => l[0] <= y + 1e-6)), [p, q] = [largo[i - 1], largo[i]];
      const r = Math.round(v * righe), w = p[1] + ((q[1] - p[1]) * (p[0] - y)) / (p[0] - q[0]) + (r % 2 ? 0.01 : -0.008) * zig[r];
      const x = (u - 0.5) * 2 * Math.max(0.003, w), giu = y - (r % 2 ? 0.01 : 0) * Math.abs(u - 0.5) * 2, [f] = sopra(giu, giu, 0.004, 0);
      return [x, giu, f[3] + f[2] * Math.sqrt(Math.max(0, 1 - (x / f[1]) ** 2))];
    },
    () => [B.chest, B.belly, 1],
    () => 0.85,
    // la luce balla da un ciuffo all'altro: sembra pelo, non un buco
    ([x, y, z]) => {
      const c = (k: number): number => { const n = Math.sin(x * 911.7 + y * 1733.3 + k * 57.1) * 43758.5; return n - Math.floor(n) - 0.5; };
      const [f] = sopra(y, y, 0, 0);
      return [x / f[1] + c(1) * 1.3, 0.1 + c(2) * 1.5, (z - f[3]) / f[2]];
    },
  );
}

// ------------------------------------------------------------------ vestiti

const fai = (f: (p: PrimBuilder) => void, k: number): THREE.BufferGeometry => {
  const p = new PrimBuilder(k);
  f(p);
  return p.build();
};

/** Le due maniche; `fino` = quanto avambraccio coprono. */
function maniche(p: PrimBuilder, slot: number, k: number, fino = 1): void {
  for (const [s, U, E] of [[1, B.armL, B.foreL], [-1, B.armR, B.foreR]] as const) {
    p.tube(U, slot, [s * SPALLA[0], SPALLA[1], 0], [s * GOMITO[0], GOMITO[1], 0], 0.065 * k, 0.056 * k, 11);
    p.tube(E, slot, [s * GOMITO[0], GOMITO[1], 0], [s * (GOMITO[0] + (POLSO[0] - GOMITO[0]) * fino), GOMITO[1] + (POLSO[1] - GOMITO[1]) * fino, POLSO[2] * fino], 0.05 * k, 0.048 * k, 11);
  }
}

/** Giubbotto rosso aperto davanti, con colletto, polsini e fondo in maglia. */
function giacca(p: PrimBuilder, sagoma: boolean): void {
  const R = T.rosso, M = T.maglia, G = 0.034, A = 0.42;
  p.busto(R, sopra(1.18, 0.665, G), 24, 1, sagoma ? 0 : A / (2 * PI), sagoma ? 1 : 1 - A / (2 * PI));
  maniche(p, R, 1.3);
  if (sagoma) return;
  for (const [s, E] of [[1, B.foreL], [-1, B.foreR]] as const) p.anello(E, M, [s * POLSO[0], POLSO[1] - 0.012, POLSO[2]], 0.046, 0.017, [1, 1.3, 1], 12);
  p.busto(M, sopra(0.7, 0.642, G + 0.007, 2), 24, 1, A / (2 * PI), 1 - A / (2 * PI));
  p.anello(B.chest, M, [0, 1.176, -0.004], 0.108, 0.03, [1.08, 1.25, 0.98], 18, [0.14, 0, 0]);
  // cucitura sulle spalle e cerniera lungo i due bordi
  p.busto(M, sopra(1.052, 1.04, G + 0.002, 1), 24, 1, 0.22, 0.78);
  for (const s of [1, -1]) {
    const orlo = [1.13, 1.05, 0.95, 0.85, 0.75, 0.66].map((y) => su(s * A, y, G + 0.004));
    p.striscia(B.chest, S.metal, orlo.slice(0, 3), 0.014, 0.01).striscia(B.belly, S.metal, orlo.slice(2), 0.014, 0.01);
    p.striscia(B.belly, M, [su(s * 0.98, 0.83, G + 0.003), su(s * 0.8, 0.755, G + 0.003)], 0.02, 0.01);
  }
}

/** Camicia azzurra fuori dai pantaloni, colletto e maniche arrotolate. */
function camicia(p: PrimBuilder, sagoma: boolean): void {
  p.busto(S.top, sopra(1.176, 0.612, 0.022, 8), 22);
  maniche(p, S.top, 1.12, 0.5);
  if (sagoma) return;
  for (const [s, E] of [[1, B.foreL], [-1, B.foreR]] as const) p.anello(E, S.top, [s * 0.23, 0.768, 0.005], 0.046, 0.0115, [1, 1.9, 1], 12);
  p.anello(B.chest, S.top, [0, 1.176, 0], 0.094, 0.02, [1.05, 1.5, 0.98], 16, [0.16, 0, 0]);
  for (const s of [1, -1]) p.box(B.chest, S.top, [s * 0.052, 1.146, 0.116], [0.07, 0.05, 0.014], [-0.85, 0, s * 0.5]);
  for (const y of [1.09, 1.0]) p.ball(B.chest, S.white, su(0, y, 0.024), [0.0095, 0.0095, 0.005], 6);
  for (const y of [0.91, 0.82, 0.73]) p.ball(B.belly, S.white, su(0, y, 0.024), [0.0095, 0.0095, 0.005], 6);
}

/** Jeans col risvolto, la cintura e le tasche dietro. */
function pantaloni(p: PrimBuilder, sagoma: boolean): void {
  p.busto(T.jeans, sopra(0.695, 0.53, 0.009, 5), 22);
  for (const [s, L, K] of [[1, B.legL, B.shinL], [-1, B.legR, B.shinR]] as const) {
    p.tube(L, T.jeans, [s * ANCA, 0.57, 0], [s * ANCA, 0.33, 0], 0.104, 0.088, 12).tube(K, T.jeans, [s * ANCA, 0.33, 0], [s * ANCA, 0.13, 0], 0.086, 0.076, 12);
    if (!sagoma) p.cyl(K, T.chiaro, [s * ANCA, 0.108, 0], 0.083, 0.083, 0.05, 14);
  }
  if (sagoma) return;
  p.busto(T.cuoio, sopra(0.704, 0.678, 0.013, 1), 22);
  p.box(B.hips, S.metal, su(0, 0.691, 0.014), [0.044, 0.03, 0.01]);
  const tasca = new THREE.Shape().moveTo(-1, 1).lineTo(1, 1).lineTo(1, -0.5).lineTo(0, -1).lineTo(-1, -0.5);
  for (const g of [PI - 0.52, PI + 0.52]) {
    p.decalco(T.chiaro, [tasca], 1, (x, v) => {
      const Y = 0.622 + v * 0.034, [f] = sopra(Y, Y, 0.0165, 0), a = g + (x * 0.036) / f[1];
      return { p: [f[1] * Math.sin(a), Y, f[3] + f[2] * Math.cos(a)], n: [Math.sin(a) / f[1], 0, Math.cos(a) / f[2]], o: [B.hips, B.belly, 1] };
    });
  }
}

/** Scarpa da ginnastica bianca con la suola di gomma e il tallone rosso. */
function scarpa(p: PrimBuilder, bone: number, x: number, y: number, z: number): void {
  p.ball(bone, S.shoes, [x, y + 0.062, z + 0.045], [0.074, 0.062, 0.136], 12).tube(bone, S.shoes, [x, y + 0.066, z - 0.02], [x, y + 0.105, z - 0.015], 0.064, 0.06, 9);
  p.ball(bone, T.cuoio, [x, y + 0.02, z + 0.045], [0.079, 0.021, 0.146], 12).box(bone, T.rosso, [x, y + 0.085, z - 0.082], [0.05, 0.05, 0.02]);
}
function scarpe(p: PrimBuilder): void {
  scarpa(p, B.footL, ANCA + 0.005, 0, 0);
  scarpa(p, B.footR, -ANCA - 0.005, 0, 0);
}

/** Un cuore piatto appoggiato sulla sagoma, girato di `g` radianti dal davanti. */
const CUORE = new THREE.Shape().moveTo(0, -1).bezierCurveTo(-0.5, -0.55, -1.05, -0.1, -1, 0.42).bezierCurveTo(-0.92, 1.02, -0.2, 1.05, 0, 0.5).bezierCurveTo(0.2, 1.05, 0.92, 1.02, 1, 0.42).bezierCurveTo(1.05, -0.1, 0.5, -0.55, 0, -1);
/** Mutande bianche coi cuori rossi. */
function mutande(p: PrimBuilder, sagoma: boolean): void {
  p.busto(S.white, sopra(0.685, 0.532, 0.007, 5), 22);
  for (const [s, L] of [[1, B.legL], [-1, B.legR]] as const) p.tube(L, S.white, [s * ANCA, 0.57, 0], [s * ANCA, 0.5, 0], 0.099, 0.095, 12);
  if (sagoma) return;
  p.busto(T.cuori, sopra(0.7, 0.676, 0.01, 1), 22);
  for (const [g, y] of [[0.42, 0.62], [-0.42, 0.62], [1.25, 0.63], [-1.25, 0.63], [2.2, 0.625], [-2.2, 0.625], [2.84, 0.6], [-2.84, 0.6]]) {
    p.decalco(T.cuori, [CUORE], 3, (x, v) => {
      const Y = y + v * 0.027, [f] = sopra(Y, Y, 0.011, 0), a = g + (x * 0.027) / f[1];
      return { p: [f[1] * Math.sin(a), Y, f[3] + f[2] * Math.cos(a)], n: [Math.sin(a) / f[1], -0.5, Math.cos(a) / f[2]], o: [B.belly, B.hips, 0] };
    });
  }
}

/** Sciarpa viola a righe bianche: un giro al collo e le due code che volano dietro. */
function sciarpa(p: PrimBuilder): void {
  p.anello(B.chest, T.viola, [0, 1.19, 0.004], 0.132, 0.05, [1.06, 1, 1.02], 18, [0.1, 0, 0]);
  coda(p, B.chest, [[-0.06, 1.2, -0.17], [-0.085, 1.09, -0.235], [-0.1, 0.96, -0.275], [-0.11, 0.84, -0.32]]);
  coda(p, B.chest, [[0.02, 1.2, -0.17], [0.05, 1.12, -0.235], [0.075, 1.03, -0.27]]);
}
function coda(p: PrimBuilder, bone: number, pts: V[]): void {
  p.striscia(bone, T.viola, pts, 0.095, 0.022);
  const [a, b] = pts.slice(-2), m = (k: number): V => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k) as V;
  p.striscia(bone, S.white, [m(0.42), m(0.6)], 0.099, 0.026).striscia(bone, S.white, [m(0.74), m(0.92)], 0.099, 0.026);
}

/** I vestiti in volo, centrati nell'origine: finiscono in testa ai turisti o stesi sul filo. */
export function vestitiInVolo(): Record<Garment, THREE.BufferGeometry> {
  const R = T.rosso;
  return {
    sciarpa: fai((p) => {
      p.anello(0, T.viola, [0, 0, 0], 0.17, 0.052, [1.05, 1, 1], 18);
      coda(p, 0, [[0.12, 0, -0.14], [0.16, -0.12, -0.19], [0.17, -0.27, -0.2]]);
      coda(p, 0, [[-0.02, 0, -0.18], [-0.05, -0.1, -0.22], [-0.06, -0.2, -0.22]]);
    }, 1),
    giacca: fai((p) => {
      p.tornito(0, R, [[-0.27, 0.265], [-0.24, 0.27], [-0.05, 0.235], [0.13, 0.21], [0.22, 0.11]], 16, [0, 0, 0], 0.52);
      for (const s of [1, -1]) p.tube(0, R, [s * 0.17, 0.13, 0], [s * 0.4, -0.08, 0], 0.075, 0.066, 9).anello(0, T.maglia, [s * 0.425, -0.105, 0], 0.045, 0.018, [1, 1, 1], 10, [0, 0, s * 0.85]);
      p.anello(0, T.maglia, [0, -0.255, 0], 0.262, 0.024, [1, 1.3, 0.53], 18).anello(0, T.maglia, [0, 0.215, 0], 0.1, 0.03, [1.1, 1, 0.75], 14);
    }, 1),
    camicia: fai((p) => {
      p.tornito(0, S.top, [[-0.27, 0.22], [-0.24, 0.225], [-0.02, 0.2], [0.14, 0.19], [0.22, 0.09]], 16, [0, 0, 0], 0.46);
      for (const s of [1, -1]) p.tube(0, S.top, [s * 0.16, 0.14, 0], [s * 0.33, -0.02, 0], 0.066, 0.06, 9).box(0, S.top, [s * 0.05, 0.225, 0.075], [0.075, 0.05, 0.016], [-0.6, 0, s * 0.5]);
      for (const y of [0.12, 0.02, -0.08, -0.18]) p.ball(0, S.white, [0, y, 0.1], [0.011, 0.011, 0.006], 6);
    }, 1),
    scarpe: fai((p) => { scarpa(p, 0, 0.09, -0.06, -0.05); scarpa(p, 0, -0.09, -0.04, -0.09); }, 1),
    pantaloni: fai((p) => {
      p.ball(0, T.jeans, [0, 0.19, 0], [0.22, 0.09, 0.14], 14).anello(0, T.cuoio, [0, 0.235, 0], 0.19, 0.018, [1, 1.2, 0.62], 16);
      for (const s of [1, -1]) p.tube(0, T.jeans, [s * 0.1, 0.14, 0], [s * 0.14, -0.27, 0], 0.1, 0.075, 10).cyl(0, T.chiaro, [s * 0.143, -0.3, 0], 0.08, 0.08, 0.05, 12);
    }, 1),
    mutande: fai((p) => {
      p.ball(0, S.white, [0, 0.02, 0], [0.255, 0.1, 0.18], 14).anello(0, T.cuori, [0, 0.085, 0], 0.18, 0.012, [1.1, 1, 0.8], 16);
      for (const s of [1, -1]) p.tube(0, S.white, [s * 0.12, -0.02, 0], [s * 0.13, -0.09, 0], 0.115, 0.11, 10);
      for (const [x, y] of [[0.11, 0.01], [-0.11, 0.01], [0, -0.03]]) for (const s of [1, -1]) p.add(new THREE.ShapeGeometry(CUORE, 3), new THREE.Matrix4().compose(new THREE.Vector3(x, y, s * (0.183 - Math.abs(x) * 0.17)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s > 0 ? x * 1.6 : PI - x * 1.6, 0)), new THREE.Vector3(0.036, 0.036, 0.036)), 0, T.cuori);
    }, 1),
  };
}
