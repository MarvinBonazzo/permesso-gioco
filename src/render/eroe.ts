/**
 * Il protagonista: Dante Alighieri coi baffi, la cresta punk e gli occhiali giallo fluo.
 * Ogni vestito è un oggetto a parte, perché li perde uno alla volta: corona d'alloro, veste rossa
 * col cappuccio abbassato, camicia di lino, scarpe a punta, calzamaglia di due colori, mutande coi cuori.
 */
import * as THREE from 'three';
import type { Garment } from '../game/levels';
import { Rng } from '../game/rng';
import { SLOT as S } from './charMaterial';
import { arms, face, legs } from './greybox';
import { PrimBuilder } from './prim';
import { B, defaultRest, type Rest } from './rig';

export interface HeroAsset {
  rest: Rest;
  body: THREE.BufferGeometry;
  parts: Record<Garment, THREE.BufferGeometry>;
  /** petto villoso, visibile solo senza camicia */
  peli: THREE.BufferGeometry;
}

type V = [number, number, number];
const PI = Math.PI;
/** si vede da vicino: forme più fini di quelle dei turisti; per l'ombra basta molto meno */
const FINE = 1.2, OMBRA = 0.6;
/** Di che colore è cosa (i valori stanno in cast.ts). */
const T = { rosso: S.panno, lino: S.top, foglia: S.top2, sinistra: S.bottom, destra: S.accC, oro: S.accB, cuori: S.accD } as const;

// ------------------------------------------------------------------ testa

/** Spezzata morbida fra punti [x, y], per disegnare l'attaccatura dei capelli. */
function curva(pts: [number, number][]): (x: number) => number {
  return (x) => {
    let i = 1;
    while (i < pts.length - 1 && x > pts[i][0]) i++;
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const k = Math.max(0, Math.min(1, (x - x0) / (x1 - x0)));
    return y0 + (y1 - y0) * k * k * (3 - 2 * k);
  };
}
const ATTACCATURA = curva([[0, 0.62], [0.62, 0.72], [1.02, 1.0], [1.22, 1.62], [1.36, 1.62], [1.5, 1.24], [1.78, 1.34], [2.2, 1.78], [PI, 1.98]]);

/**
 * Rasato ai lati, cresta alta dalla fronte alla nuca e occhiali sportivi avvolgenti giallo fluo.
 * La cresta sta sull'osso del cappello (rimbalza), gli occhiali su un osso loro (saltano quando prende paura).
 */
function testaPunk(b: PrimBuilder): void {
  b.calotta(B.head, S.hat, [0, 1.435, 0.004], [0.2185, 0.2385, 0.2135], (g) => ATTACCATURA(g > PI ? 2 * PI - g : g), 48, 12, 0.96);
  // cresta: una pinna bassa e continua, e le ciocche a punta aperte a ventaglio, più alte in mezzo
  b.ball(B.hat, S.cresta, [0, 1.5, -0.028], [0.034, 0.2, 0.215], 18);
  const N = 9;
  for (let i = 0; i < N; i++) {
    const k = i / (N - 1);
    const a = 0.88 - k * 2.66; // 0 = in cima, positivo = verso la fronte
    ciocca(b, a, 0.19 + 0.13 * Math.sin(PI * Math.min(1, k * 1.15 + 0.12)), i % 2 ? 0.01 : -0.01);
  }
  // occhiali: una lente sola che gira attorno al viso, bordo sopra e sotto, aste larghe
  b.guscio(B.lenti, S.lente, [0, 1.478, 0.012], [0.2235, 0.24, 0.232], -1.02, 1.02, 1.34, 1.86, 34);
  arco(b, 1.537, 0.2285, 0.0125);
  arco(b, 1.411, 0.2235, 0.0095);
  for (const s of [1, -1]) {
    // cerniera e asta che sparisce dietro l'orecchio
    b.box(B.lenti, S.fluo, [s * 0.2, 1.487, 0.112], [0.022, 0.088, 0.05], [0, -s * 0.32, 0]);
    b.serpe(B.lenti, S.fluo, [[s * 0.212, 1.502, 0.1], [s * 0.224, 1.5, 0.03], [s * 0.226, 1.494, -0.035], [s * 0.214, 1.45, -0.085]], [0.017, 0.016, 0.015, 0.011], 8, 4);
  }
}
/** Una punta della cresta: lama schiacciata, piantata sulla testa all'angolo `a` dalla cima. */
function ciocca(b: PrimBuilder, a: number, alt: number, sbieco: number): void {
  const y0 = 1.435 + 0.232 * Math.cos(a), z0 = 0.002 + 0.207 * Math.sin(a);
  // le punte guardano un po' più indietro della perpendicolare alla testa
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(a * 0.86 - 0.06, 0, sbieco * 6));
  for (const [slot, t0, t1, r0, r1] of [[S.cresta, 0, 0.62, 0.062, 0.041], [S.punte, 0.6, 1, 0.042, 0.004]] as const) {
    const h = alt * (t1 - t0);
    const g = new THREE.CylinderGeometry(r1, r0, h, 14, 3);
    g.translate(0, alt * t0 + h / 2 - 0.035, 0);
    b.add(g, new THREE.Matrix4().compose(new THREE.Vector3(sbieco, y0, z0), q, new THREE.Vector3(0.78, 1, 1.12)), B.hat, slot);
  }
}
/** Bordo della montatura: segue il viso all'altezza `y`. */
function arco(b: PrimBuilder, y: number, r: number, g: number): void {
  const pts: V[] = [];
  for (let i = 0; i <= 8; i++) { const t = -1.08 + 0.27 * i; pts.push([Math.sin(t) * r, y, 0.012 + Math.cos(t) * r * 1.035]); }
  b.serpe(B.lenti, S.fluo, pts, pts.map(() => g), 7, 3);
}
/** Il naso di Dante: una goccia lunga, con la gobba e la punta che guarda in giù. */
function naso(b: PrimBuilder): void {
  const A: [number, number, number, number][] = [[1.515, 0.196, 0.012, 0.01], [1.488, 0.228, 0.029, 0.034], [1.452, 0.254, 0.036, 0.046], [1.414, 0.268, 0.047, 0.053], [1.38, 0.274, 0.06, 0.056], [1.352, 0.272, 0.056, 0.048], [1.334, 0.266, 0.034, 0.03], [1.33, 0.264, 0.002, 0.002]];
  const n = A.length - 1;
  b.tela(
    S.blush, 26, 16,
    (u, v) => {
      const q = Math.min(n - 1e-4, Math.max(0, v * n)), i = Math.floor(q), k = q - i, m = k * k * (3 - 2 * k) * 0.35 + k * 0.65, t = u * PI * 2;
      const [y, z, rx, rz] = A[i].map((c, j) => c + (A[i + 1][j] - c) * m);
      return [Math.sin(t) * rx, y, z + Math.cos(t) * rz];
    },
    () => [B.head, 0, 1], () => 1,
  );
}

/** Corona d'alloro: due rametti che partono dalla nuca e si fermano ai lati della fronte, per lasciar passare la cresta. */
export function corona(p: PrimBuilder, bone: number, c: V, rx: number, rz: number, foglia: number = T.foglia, bacca: number = T.oro, N = 11): void {
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  for (const s of [1, -1]) for (let i = 0; i < N; i++) {
    const g = PI - 0.1 - (i / (N - 1)) * (PI - 0.52);
    const pos = new THREE.Vector3(c[0] + s * Math.sin(g) * rx, c[1] + 0.028 * Math.cos(g), c[2] + Math.cos(g) * rz);
    const avanti = new THREE.Vector3(-s * Math.cos(g), 0.1, Math.sin(g)), fuori = new THREE.Vector3(s * Math.sin(g), 0.25, Math.cos(g)).normalize();
    for (const su of [0.62, -0.34]) {
      Y.copy(avanti).addScaledVector(new THREE.Vector3(0, 1, 0), su).addScaledVector(fuori, 0.42).normalize();
      Z.copy(fuori).addScaledVector(Y, -fuori.dot(Y)).normalize();
      X.crossVectors(Y, Z);
      const m = new THREE.Matrix4().makeBasis(X, Y, Z).scale(new THREE.Vector3(0.024, 0.056, 0.01)).setPosition(pos.clone().addScaledVector(Y, 0.026));
      p.add(new THREE.OctahedronGeometry(1, 0), m, bone, foglia, su > 0 ? 1 : 0.72);
    }
    if (i % 3 === 1) p.ball(bone, bacca, [pos.x + fuori.x * 0.02, pos.y + 0.012, pos.z + fuori.z * 0.02], 0.012, 6);
  }
}

// ------------------------------------------------------------------ vestiti

/** Un cuore piatto appoggiato su un ellissoide, girato di `g` radianti dal davanti. */
function cuore(p: PrimBuilder, bone: number, c: V, r: V, g: number, y: number, k: number): void {
  const h = new THREE.Shape();
  h.moveTo(0, -1).bezierCurveTo(-0.5, -0.55, -1.05, -0.1, -1, 0.42).bezierCurveTo(-0.92, 1.02, -0.2, 1.05, 0, 0.5);
  h.bezierCurveTo(0.2, 1.05, 0.92, 1.02, 1, 0.42).bezierCurveTo(1.05, -0.1, 0.5, -0.55, 0, -1);
  const t = Math.acos(Math.max(-1, Math.min(1, (y - c[1]) / r[1]))), q = Math.sin(t);
  const pos = new THREE.Vector3(c[0] + r[0] * q * Math.sin(g), y, c[2] + r[2] * q * Math.cos(g));
  const n = new THREE.Vector3((pos.x - c[0]) / r[0] ** 2, (y - c[1]) / r[1] ** 2, (pos.z - c[2]) / r[2] ** 2).normalize();
  const m = new THREE.Matrix4().compose(pos.addScaledVector(n, 0.004), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n), new THREE.Vector3(k, k, k));
  p.add(new THREE.ShapeGeometry(h, 5), m, bone, T.cuori);
}
/** Mutande bianche coi cuori rossi. */
function mutande(p: PrimBuilder, anca: number, L: number, R: number, y0: number): void {
  const c: V = [0, y0 + 0.615, 0], r: V = [0.2, 0.136, 0.172];
  p.ball(anca, S.white, c, r, 18);
  for (const [s, b] of [[1, L], [-1, R]]) p.tube(b, S.white, [s * 0.1, y0 + 0.57, 0], [s * 0.103, y0 + 0.49, 0], 0.107, 0.107, 14).anello(b, T.cuori, [s * 0.103, y0 + 0.45, 0], 0.092, 0.008);
  p.anello(anca, T.cuori, [0, y0 + 0.705, 0], 0.151, 0.012, [1, 1, 0.86]);
  for (const [g, y] of [[0.42, 0.635], [-0.42, 0.635], [1.25, 0.65], [-1.25, 0.65], [2.05, 0.62], [-2.05, 0.62], [2.75, 0.66], [-2.75, 0.66], [PI, 0.6]]) cuore(p, anca, c, r, g, y0 + y, 0.026);
}

/** Scarpa di cuoio con la punta lunga che si arriccia e il sonaglio in cima. */
function scarpa(p: PrimBuilder, bone: number, x: number, y: number, z: number, s: number): void {
  p.ball(bone, S.shoes, [x, y + 0.055, z + 0.035], [0.074, 0.058, 0.128], 14);
  const punta: V[] = [[x + s * 0.004, y + 0.045, z + 0.13], [x + s * 0.01, y + 0.043, z + 0.2], [x + s * 0.014, y + 0.066, z + 0.255], [x + s * 0.016, y + 0.105, z + 0.268], [x + s * 0.016, y + 0.13, z + 0.248]];
  p.serpe(bone, S.shoes, punta, [0.047, 0.032, 0.021, 0.014, 0.009], 11, 3, [1, 0, 0]);
  p.ball(bone, T.oro, [x + s * 0.016, y + 0.132, z + 0.232], 0.017, 8);
  p.anello(bone, S.shoes, [x, y + 0.108, z - 0.004], 0.07, 0.018, [1, 1, 1.05]);
}

/** Sagoma del busto della veste: [altezza, raggio x, raggio z, centro z] dal collo alla vita. */
const BUSTO: [number, number, number, number][] = [[1.205, 0.11, 0.1, 0.004], [1.17, 0.18, 0.148, 0], [1.09, 0.243, 0.188, 0], [0.99, 0.252, 0.205, 0.008], [0.89, 0.253, 0.236, 0.022], [0.8, 0.254, 0.252, 0.034], [0.735, 0.246, 0.238, 0.03], [0.69, 0.238, 0.226, 0.026]];
/** quanto sporge davanti la veste all'altezza `y`, per appoggiarci i bottoni */
const davanti = (y: number): number => {
  let i = 1;
  while (i < BUSTO.length - 1 && y < BUSTO[i][0]) i++;
  const [y0, , r0, c0] = BUSTO[i - 1], [y1, , r1, c1] = BUSTO[i], k = (y - y0) / (y1 - y0);
  return r0 + c0 + (r1 + c1 - r0 - c0) * k;
};

/** La veste rossa di Dante: lunga fino ai piedi, maniche larghe, mantellina e cappuccio abbassato sulle spalle. */
function veste(p: PrimBuilder): void {
  const R = T.rosso;
  p.busto(R, BUSTO);
  p.gonna(R, [
    [0.8, 0.236, 0.226, 0.03], [0.72, 0.241, 0.228, 0.026], [0.61, 0.255, 0.238, 0.016], [0.48, 0.272, 0.253, 0.008], [0.35, 0.289, 0.268, 0.004],
    [0.22, 0.305, 0.283, 0], [0.12, 0.316, 0.293, 0], [0.05, 0.322, 0.299, 0], [0.056, 0.304, 0.281, 0],
  ], 0.032);
  // cintura di corda, bottoni dorati dal collo alla pancia
  p.anello(B.hips, T.oro, [0, 0.735, 0.026], 0.241, 0.011, [1.005, 1, 0.965], 40);
  p.serpe(B.hips, T.oro, [[0.04, 0.63, 0.287], [0.05, 0.69, 0.275], [0.06, 0.732, 0.264], [0.07, 0.67, 0.276], [0.075, 0.6, 0.287]], [0.0095, 0.0085, 0.0085, 0.0085, 0.0095], 6, 3, [1, 0, 0]);
  for (let i = 0; i < 7; i++) {
    const y = 1.06 - i * 0.049;
    p.ball(y > 0.94 ? B.chest : B.belly, T.oro, [0, y, davanti(y) + 0.003], 0.0125, 8);
  }
  for (const [s, U, E] of [[1, B.armL, B.foreL], [-1, B.armR, B.foreR]] as const) {
    p.tube(U, R, [s * 0.2, 1.1, 0], [s * 0.225, 0.86, 0], 0.088, 0.081, 14).tube(E, R, [s * 0.225, 0.86, 0], [s * 0.2325, 0.74, 0.006], 0.075, 0.073, 14);
    // manica a campana, col polsino bianco che spunta
    const campana = new THREE.CylinderGeometry(0.07, 0.104, 0.13, 22, 2, true);
    p.add(campana, new THREE.Matrix4().makeTranslation(s * 0.2338, 0.7, 0.008), E, R);
    p.anello(E, R, [s * 0.234, 0.637, 0.009], 0.1, 0.008, [1, 1, 1], 24);
    p.cyl(E, T.lino, [s * 0.2345, 0.665, 0.0095], 0.056, 0.054, 0.05, 14);
  }
  // mantellina sulle spalle, colletto bianco e cappuccio arrotolato attorno al collo
  p.calotta(B.chest, R, [0, 1.0, 0], [0.294, 0.234, 0.234], () => 1.2, 40, 9);
  p.anello(B.chest, R, [0, 1.085, 0], 0.274, 0.012, [1, 1, 0.797], 36);
  p.anello(B.chest, T.lino, [0, 1.222, 0.012], 0.126, 0.022, [1, 1, 1.08], 24);
  p.anello(B.chest, R, [0, 1.186, 0.014], 0.155, 0.042, [1.05, 1, 1.08], 30, [0.14, 0, 0]);
  p.anello(B.chest, R, [0, 1.146, 0.008], 0.2, 0.034, [1.04, 1, 0.98], 32, [0.1, 0, 0]);
  // il cappuccio pende dietro: un triangolo di stoffa aperto in alto, che finisce a punta e sta staccato dalla schiena
  const cap = new THREE.LatheGeometry([[-0.43, 0.004], [-0.42, 0.02], [-0.36, 0.038], [-0.28, 0.074], [-0.2, 0.118], [-0.12, 0.156], [-0.05, 0.176], [0, 0.174], [0.03, 0.156], [0.012, 0.132], [-0.05, 0.12]].map(([y, r]) => new THREE.Vector2(r, y)), 34);
  p.add(cap, new THREE.Matrix4().compose(new THREE.Vector3(0, 1.2, -0.19), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 0, 0)), new THREE.Vector3(1, 1, 0.52)), B.chest, R, 1.14);
}

/** Camicia di lino lunga a mezza coscia: senza la veste sembra una camicia da notte. */
function camicia(p: PrimBuilder): void {
  for (const [s, U, E] of [[1, B.armL, B.foreL], [-1, B.armR, B.foreR]] as const) {
    p.tube(U, T.lino, [s * 0.2, 1.1, 0], [s * 0.225, 0.86, 0], 0.078, 0.071, 14).tube(E, T.lino, [s * 0.225, 0.86, 0], [s * 0.2335, 0.7, 0.008], 0.066, 0.06, 14);
    p.anello(E, T.lino, [s * 0.234, 0.678, 0.009], 0.05, 0.016, [1, 1, 1], 16);
  }
  p.busto(T.lino, [[1.19, 0.1, 0.09, 0.004], [1.15, 0.17, 0.134, 0], [1.08, 0.226, 0.172, 0], [0.99, 0.238, 0.2, 0.01], [0.92, 0.238, 0.224, 0.022], [0.86, 0.237, 0.234, 0.034], [0.8, 0.236, 0.239, 0.042], [0.735, 0.23, 0.224, 0.036], [0.69, 0.226, 0.214, 0.028]]);
  p.gonna(T.lino, [[0.8, 0.22, 0.214, 0.03], [0.72, 0.226, 0.214, 0.024], [0.62, 0.236, 0.222, 0.014], [0.52, 0.248, 0.232, 0.008], [0.43, 0.258, 0.241, 0.006], [0.4, 0.26, 0.243, 0.006], [0.406, 0.244, 0.227, 0.006]], 0.02);
  // scollo aperto coi laccetti e il ciuffo che scappa fuori
  p.anello(B.chest, T.lino, [0, 1.172, 0.022], 0.128, 0.02, [1, 1, 1.05], 24, [0.3, 0, 0]);
  const z = (y: number): number => 0.212 - Math.max(0, y - 0.99) ** 2 * 4.4;
  for (const [x, y, r] of [[0, 1.142, 0.03], [-0.03, 1.15, 0.022], [0.03, 1.15, 0.022], [0, 1.112, 0.022], [0, 1.082, 0.016]]) p.ball(B.chest, S.hair, [x, y, z(y) - 0.004], [r, r * 0.9, 0.013], 8);
  for (const s of [1, -1]) p.serpe(B.chest, T.oro, [[s * 0.03, 1.105, z(1.105) + 0.004], [-s * 0.012, 1.06, z(1.06) + 0.006], [-s * 0.04, 0.99, z(0.99) + 0.01]], [0.005, 0.005, 0.005], 5, 3, [0, 0, 1]);
}

/** Calzamaglia di due colori, una gamba per parte, che fa le grinze alle caviglie. */
function calzamaglia(p: PrimBuilder): void {
  const c: V = [0, 0.62, 0], r: V = [0.2, 0.148, 0.172];
  p.guscio(B.hips, T.sinistra, c, r, 0, PI, 0, PI, 22).guscio(B.hips, T.destra, c, r, PI, PI * 2, 0, PI, 22);
  for (const [s, L, K, col] of [[1, B.legL, B.shinL, T.sinistra], [-1, B.legR, B.shinR, T.destra]] as const) {
    p.tube(L, col, [s * 0.1, 0.57, 0], [s * 0.105, 0.33, 0], 0.101, 0.086, 16).tube(K, col, [s * 0.105, 0.33, 0], [s * 0.11, 0.11, 0], 0.086, 0.074, 16);
    p.anello(K, col, [s * 0.107, 0.27, 0], 0.079, 0.01, [1, 1, 1], 20, [0.12, 0, 0]);
    p.anello(K, col, [s * 0.1095, 0.15, 0], 0.073, 0.012, [1, 1, 1], 20, [0.1, 0, s * 0.08]).anello(K, col, [s * 0.11, 0.118, 0], 0.072, 0.012, [1, 1, 1], 20, [-0.08, 0, 0]);
  }
}

const pezzo = (f: (p: PrimBuilder) => void, k: number): THREE.BufferGeometry => {
  const p = new PrimBuilder(k);
  f(p);
  return p.build();
};

/** `k` = finezza: la versione leggera serve solo per l'ombra. */
export function creaEroe(k = FINE): HeroAsset {
  const b = new PrimBuilder(k);
  face(b, 0);
  naso(b);
  legs(b, S.skin, S.skin, true);
  arms(b, S.skin, true);
  b.ball(B.hips, S.skin, [0, 0.62, 0], [0.18, 0.13, 0.15]);
  b.ball(B.belly, S.skin, [0, 0.8, 0.05], [0.215, 0.2, 0.215]);
  b.ball(B.chest, S.skin, [0, 1.0, 0], [0.22, 0.19, 0.16]);
  testaPunk(b);
  // baffoni
  for (const s of [1, -1]) b.tube(B.head, S.hair, [0, 1.35, 0.235], [s * 0.13, 1.33, 0.19], 0.032, 0.014);
  // petto villoso: ciuffi a punta, tanti in alto e sempre meno verso la pancia
  const peli = pezzo((h) => {
    const su = new THREE.Vector3(0, 1, 0), caso = new Rng(1265);
    for (let i = 0; i < 120; i++) {
      const v = caso.next() ** 1.4, w = caso.next(), y = 1.108 - v * 0.215;
      const x = (caso.next() * 2 - 1) * (0.135 * (1 - v) ** 0.75 + 0.012);
      const z = 0.16 * Math.sqrt(Math.max(0, 1 - (x / 0.22) ** 2 - ((y - 1) / 0.19) ** 2));
      const n = new THREE.Vector3(x / 0.22 ** 2, (y - 1) / 0.19 ** 2, z / 0.16 ** 2).normalize();
      const giu = new THREE.Vector3(x * 2.2 + (caso.next() - 0.5) * 1.5, -1, 0).normalize().addScaledVector(n, 0.42 + w * 0.3).normalize();
      const l = 0.036 + w * 0.022;
      const g = new THREE.ConeGeometry(0.0125, l, 5).translate(0, l / 2 - 0.006, 0);
      h.add(g, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromUnitVectors(su, giu), new THREE.Vector3(1, 1, 1)), B.chest, S.hair, 0.75 + w * 0.35);
    }
  }, 1);
  return {
    rest: defaultRest(),
    body: b.build(),
    peli,
    parts: {
      alloro: pezzo((p) => corona(p, B.head, [0, 1.566, 0.004], 0.19, 0.186), k),
      veste: pezzo(veste, k),
      camicia: pezzo(camicia, k),
      scarpe: pezzo((p) => { scarpa(p, B.footL, 0.115, 0, 0.012, 1); scarpa(p, B.footR, -0.115, 0, 0.012, -1); }, k),
      calzamaglia: pezzo(calzamaglia, k),
      mutande: pezzo((p) => mutande(p, B.hips, B.legL, B.legR, 0), k),
    },
  };
}

export const creaOmbraEroe = (): HeroAsset => creaEroe(OMBRA);

/** I vestiti in volo, centrati nell'origine: finiscono in testa ai turisti o stesi sul filo. */
export function vestitiInVolo(): Record<Garment, THREE.BufferGeometry> {
  const R = T.rosso;
  return {
    alloro: pezzo((p) => corona(p, 0, [0, 0, 0], 0.2, 0.195), 1),
    veste: pezzo((p) => {
      p.tornito(0, R, [[-0.4, 0.29], [-0.36, 0.3], [-0.12, 0.225], [0.08, 0.205], [0.2, 0.19], [0.28, 0.1]], 26, [0, 0, 0], 0.5);
      for (const s of [1, -1]) p.tube(0, R, [s * 0.17, 0.18, 0], [s * 0.36, -0.02, 0], 0.075, 0.075, 12).cyl(0, R, [s * 0.4, -0.065, 0], 0.1, 0.07, 0.12, 16, [0, 0, s * 0.75]);
      p.anello(0, T.oro, [0, -0.1, 0], 0.222, 0.012, [1, 1, 0.52], 26);
      p.anello(0, R, [0, 0.265, 0], 0.12, 0.045, [1.1, 1, 0.75], 22).ball(0, R, [0, 0.24, -0.11], [0.12, 0.1, 0.06]).tube(0, R, [0, 0.18, -0.14], [0.05, -0.06, -0.15], 0.045, 0.015);
      for (let i = 0; i < 4; i++) p.ball(0, T.oro, [0, 0.16 - i * 0.065, 0.1 + i * 0.003], 0.013, 7);
    }, 1),
    camicia: pezzo((p) => {
      p.tornito(0, T.lino, [[-0.28, 0.245], [-0.25, 0.25], [-0.05, 0.205], [0.12, 0.19], [0.21, 0.1]], 22, [0, 0, 0], 0.46);
      for (const s of [1, -1]) p.tube(0, T.lino, [s * 0.16, 0.13, 0], [s * 0.36, -0.04, 0], 0.066, 0.058, 12);
      p.anello(0, T.lino, [0, 0.21, 0], 0.09, 0.02, [1, 1, 0.7]);
    }, 1),
    scarpe: pezzo((p) => { scarpa(p, 0, 0.09, -0.06, -0.05, 1); scarpa(p, 0, -0.09, -0.04, -0.09, -1); }, 1),
    calzamaglia: pezzo((p) => {
      p.guscio(0, T.sinistra, [0, 0.18, 0], [0.19, 0.11, 0.13], 0, PI).guscio(0, T.destra, [0, 0.18, 0], [0.19, 0.11, 0.13], PI, PI * 2);
      p.tube(0, T.sinistra, [0.09, 0.14, 0], [0.13, -0.3, 0], 0.088, 0.062).tube(0, T.destra, [-0.09, 0.14, 0], [-0.13, -0.3, 0], 0.088, 0.062);
    }, 1),
    mutande: pezzo((p) => mutande(p, 0, 0, 0, -0.6), 1),
  };
}
