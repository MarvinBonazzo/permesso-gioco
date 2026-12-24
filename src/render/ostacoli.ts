/**
 * Gli ostacoli che non sono persone: lo stormo di piccioni, il tombino da cui sbuca qualcuno, il cane al guinzaglio e la botte di Chianti.
 * All'Inferno il cane è Cerbero da cucciolo e dal tombino, che è un'arca, s'alza un dannato "dalla cintola in su".
 * Ognuno è una griglia sola con qualche osso, disegnata a istanze: una riga di ossa per ostacolo, presa dalle stesse dei turisti.
 */
import * as THREE from 'three';
import { Rng, clamp, lerp } from '../game/rng';
import { CharMesh, SLOT as S, type BoneStore, type CharMaterials } from './charMaterial';
import { PrimBuilder } from './prim';
import { ease } from './anim';
import { toWorld, type Frame } from './path';

export type Ostacolo = 'piccioni' | 'tombino' | 'arca' | 'bassotto' | 'cerbero' | 'botte' | 'bandiera' | 'insegna';
type V = [number, number, number];
const PI = Math.PI;

// ------------------------------------------------------------------ forme

/** Sei piccioni pasciuti: ossa 0-5 il corpo, 6-11 l'ala sinistra, 12-17 la destra. */
export const STORMO = 6;
function piccioni(p: PrimBuilder): void {
  for (let i = 0; i < STORMO; i++) {
    const chiaro = i % 3 === 1;
    const piume = chiaro ? S.white : S.metal;
    p.ball(i, piume, [0, 0.135, -0.01], [0.082, 0.078, 0.135], 10).ball(i, S.accA, [0, 0.2, 0.09], [0.05, 0.075, 0.05], 8).ball(i, piume, [0, 0.262, 0.115], [0.042, 0.042, 0.047], 8);
    p.box(i, S.accD, [0, 0.13, -0.17], [0.07, 0.016, 0.13], [0.16, 0, 0]);
    p.cyl(i, S.black, [0, 0.255, 0.168], 0.013, 0.003, 0.04, 5, [PI / 2, 0, 0]);
    for (const s of [1, -1]) {
      p.ball(i, S.accC, [s * 0.036, 0.272, 0.13], 0.012, 6).tube(i, S.mouth, [s * 0.028, 0.07, 0], [s * 0.03, 0.005, 0.012], 0.007, 0.007, 4);
      const ala = STORMO * (s > 0 ? 1 : 2) + i;
      // chiusa lungo il fianco; aperta, gira attorno alla spalla
      p.ball(ala, piume, [s * 0.075, -0.012, -0.02], [0.1, 0.014, 0.085], 14).ball(ala, S.accD, [s * 0.17, -0.014, -0.045], [0.075, 0.01, 0.055], 12);
    }
  }
}

/** Ossa: 0 = quel che sta fermo, 1 = il coperchio, 2 = busto, 3 e 4 = braccia, 5 = testa. */
const TESTA: V = [0, 0.44, 0.02];
function faccia(p: PrimBuilder, y: number): void {
  const [, h, z] = [0, y, 0.02];
  p.ball(5, S.skin, [0, h, z], [0.19, 0.2, 0.185], 16).ball(5, S.skin, [0, h - 0.015, z + 0.2], [0.052, 0.048, 0.062], 9);
  for (const s of [1, -1]) {
    p.ball(5, S.white, [s * 0.068, h + 0.045, z + 0.158], [0.044, 0.05, 0.03], 9).ball(5, S.black, [s * 0.063, h + 0.043, z + 0.184], [0.017, 0.022, 0.012], 7);
    p.ball(5, S.skin, [s * 0.19, h, z], [0.028, 0.045, 0.034], 7);
  }
  p.ball(5, S.mouth, [0, h - 0.105, z + 0.153], [0.055, 0.032, 0.02], 8);
}
/** Lavori in corso: due birilli, il buco, e l'omino col casco e la chiave inglese. */
function tombino(p: PrimBuilder): void {
  p.cyl(0, S.metal, [0, 0.012, 0], 0.4, 0.385, 0.03, 26).cyl(0, S.black, [0, 0.029, 0], 0.325, 0.325, 0.006, 24);
  for (const s of [1, -1]) {
    const x = s * 0.43, z = 0.3;
    p.box(0, S.accB, [x, 0.012, z], [0.19, 0.024, 0.19]).cyl(0, S.accB, [x, 0.17, z], 0.07, 0.018, 0.3, 12).cyl(0, S.white, [x, 0.17, z], 0.0545, 0.0385, 0.07, 12);
  }
  p.cyl(1, S.metal, [0, 0.022, 0], 0.32, 0.32, 0.034, 24).cyl(1, S.black, [0, 0.041, 0], 0.27, 0.27, 0.004, 22).cyl(1, S.metal, [0, 0.043, 0], 0.235, 0.235, 0.006, 20);
  for (const a of [0, PI / 3, -PI / 3]) p.box(1, S.black, [0, 0.0475, 0], [0.42, 0.004, 0.03], [0, a, 0]);
  p.tornito(2, S.accA, [[-0.5, 0.2], [-0.3, 0.225], [-0.1, 0.262], [0.04, 0.25], [0.16, 0.215], [0.225, 0.175], [0.255, 0.1]], 18).cyl(2, S.white, [0, 0.0, 0], 0.263, 0.256, 0.055, 18).cyl(2, S.black, [0, -0.25, 0], 0.243, 0.25, 0.05, 16);
  for (const s of [1, -1]) p.box(2, S.white, [s * 0.1, 0.12, 0.212], [0.045, 0.2, 0.02], [-0.3, 0, 0]);
  faccia(p, TESTA[1]);
  // baffoni e casco
  for (const s of [1, -1]) p.ball(5, S.hair, [s * 0.05, TESTA[1] - 0.068, 0.2], [0.062, 0.026, 0.026], 8);
  p.guscio(5, S.fluo, [0, TESTA[1] + 0.05, 0.02], [0.212, 0.19, 0.208], 0, PI * 2, 0, PI * 0.5, 20).cyl(5, S.fluo, [0, TESTA[1] + 0.054, 0.05], 0.238, 0.232, 0.018, 20).box(5, S.fluo, [0, TESTA[1] + 0.215, 0.02], [0.05, 0.05, 0.3]);
  for (const [b, s] of [[3, 1], [4, -1]]) p.tube(b, S.accA, [0, 0, 0], [s * 0.05, 0.2, 0.02], 0.062, 0.052, 9).tube(b, S.skin, [s * 0.05, 0.2, 0.02], [s * 0.06, 0.34, 0.03], 0.046, 0.04, 8).ball(b, S.skin, [s * 0.06, 0.38, 0.03], 0.058, 9);
  // la chiave inglese, che serve sempre
  p.tube(4, S.metal, [-0.06, 0.33, 0.05], [-0.06, 0.68, 0.09], 0.022, 0.026, 7).anello(4, S.metal, [-0.06, 0.73, 0.095], 0.05, 0.02, [1, 1, 1], 10, [PI / 2, 0, 0]);
}
/** L'arca scoperchiata (o il buco nel ghiaccio): esce fino alla cintola, a braccia conserte, "com'avesse l'inferno a gran dispitto". */
function arca(p: PrimBuilder): void {
  const r = new Rng(5);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * PI * 2, R = 0.36 + r.range(-0.02, 0.03), h = r.range(0.07, 0.13);
    p.box(0, i % 3 ? S.accC : S.accD, [Math.cos(a) * R, h / 2, Math.sin(a) * R], [0.17, h, 0.13], [r.range(-0.15, 0.15), -a + PI / 2, r.range(-0.1, 0.1)]);
  }
  p.cyl(0, S.black, [0, 0.02, 0], 0.33, 0.33, 0.02, 20);
  p.cyl(1, S.accC, [0, 0.13, 0], 0.37, 0.35, 0.07, 9).box(1, S.accD, [0, 0.17, 0], [0.09, 0.02, 0.42]).box(1, S.accD, [0, 0.17, 0.05], [0.28, 0.02, 0.08]);
  p.tornito(2, S.top, [[-0.5, 0.2], [-0.24, 0.215], [-0.06, 0.25], [0.08, 0.245], [0.2, 0.2], [0.26, 0.1]], 18).cyl(2, S.accA, [0, -0.2, 0], 0.224, 0.232, 0.05, 16).cyl(2, S.accA, [0, 0.245, 0], 0.135, 0.105, 0.06, 14);
  faccia(p, TESTA[1]);
  // sopracciglia corrucciate, barbetta e berretto rosso col cappio che pende
  for (const s of [1, -1]) p.box(5, S.hair, [s * 0.07, TESTA[1] + 0.112, 0.192], [0.085, 0.024, 0.02], [0, 0, s * 0.42]);
  p.ball(5, S.hair, [0, TESTA[1] - 0.19, 0.13], [0.05, 0.075, 0.045], 8);
  p.ball(5, S.accA, [0, TESTA[1] + 0.155, -0.005], [0.225, 0.1, 0.215], 16).cyl(5, S.accA, [0, TESTA[1] + 0.12, 0.012], 0.205, 0.212, 0.06, 18).tube(5, S.accA, [0.16, TESTA[1] + 0.16, -0.03], [0.24, TESTA[1] - 0.14, 0.0], 0.05, 0.03, 8);
  for (const [b, s] of [[3, 1], [4, -1]]) p.tube(b, S.top, [0, 0, 0], [s * 0.05, 0.2, 0.02], 0.066, 0.06, 9).tube(b, S.top, [s * 0.05, 0.2, 0.02], [s * 0.06, 0.32, 0.03], 0.062, 0.07, 8).ball(b, S.skin, [s * 0.06, 0.38, 0.03], 0.056, 9);
}

/** Ossa: 0 = corpo, 1 = testa, 2 = coda, 3-6 = zampe, 7 = la mano del padrone, 8 e 9 = le altre due teste. */
function testaCane(p: PrimBuilder, b: number, cerbero: boolean): void {
  p.ball(b, S.accA, [0, 0.05, 0.05], [0.082, 0.085, 0.09], 11).tube(b, S.accA, [0, 0.035, 0.09], [0, 0.01, 0.225], 0.058, 0.036, 9).ball(b, S.black, [0, 0.022, 0.25], [0.03, 0.026, 0.024], 8);
  for (const s of [1, -1]) {
    p.ball(b, S.white, [s * 0.043, 0.09, 0.106], [0.026, 0.03, 0.02], 8).ball(b, S.black, [s * 0.043, 0.09, 0.122], [0.013, 0.017, 0.01], 6);
    if (cerbero) p.cyl(b, S.accB, [s * 0.055, 0.15, 0.02], 0.034, 0.004, 0.09, 7, [-0.1, 0, -s * 0.3]);
    else p.ball(b, S.accB, [s * 0.088, 0.005, 0.03], [0.022, 0.085, 0.05], 9);
  }
  // lingua di fuori
  p.ball(b, S.mouth, [0.012, -0.04, 0.2], [0.02, 0.034, 0.01], 7);
}
function cane(p: PrimBuilder, cerbero: boolean): void {
  const L = cerbero ? 0.2 : 0.27, R = cerbero ? 0.125 : 0.098, H = cerbero ? 0.26 : 0.2;
  p.ball(0, S.accA, [0, H, L * 0.72], [R * 1.08, R * 1.1, R * 1.25], 12).ball(0, S.accA, [0, H, -L * 0.72], [R, R, R * 1.2], 12).tube(0, S.accA, [0, H, L * 0.8], [0, H, -L * 0.8], R, R * 0.96, 13);
  p.ball(0, S.accC, [0, H - 0.035, L * 0.8], [R * 0.7, R * 0.8, R * 1.15], 9);
  p.anello(0, S.vivo, [0, H + 0.05, L * 0.98], R * 0.86, 0.018, [1, 1, 1], 14, [1.05, 0, 0]);
  if (cerbero) for (const s of [-0.09, 0, 0.09]) p.cyl(0, S.metal, [s, H + 0.12, L * 0.92], 0.014, 0.001, 0.05, 5);
  // le teste girano attorno al collo
  testaCane(p, 1, cerbero);
  if (cerbero) { testaCane(p, 8, true); testaCane(p, 9, true); }
  p.tube(2, S.accA, [0, 0, 0], [0, 0.12, -0.13], 0.024, 0.008, 7);
  for (let i = 0; i < 4; i++) p.tube(3 + i, S.accA, [0, 0, 0], [0, -H + 0.055, 0.005], 0.036, 0.028, 7).ball(3 + i, S.accC, [0, -H + 0.026, 0.018], [0.035, 0.026, 0.046], 7);
  p.fune(S.vivo, 0, [0, H + 0.1, L * 0.9], 7, [0, 0, 0], 0.013);
}
/** posizione di collo, coda e zampe nel corpo */
const CORPO = {
  bassotto: { collo: [0, 0.27, 0.27] as V, coda: [0, 0.24, -0.27] as V, zampe: [[0.06, 0.19], [-0.06, 0.19], [0.06, -0.19], [-0.06, -0.19]], h: 0.2, grande: 1.28 },
  cerbero: { collo: [0, 0.35, 0.22] as V, coda: [0, 0.31, -0.22] as V, zampe: [[0.08, 0.14], [-0.08, 0.14], [0.08, -0.15], [-0.08, -0.15]], h: 0.26, grande: 1.42 },
} as const;

/** Sdraiata di traverso, con le doghe che si vedono girare. Raggio 1: la taglia la dà chi la disegna. */
function botte(p: PrimBuilder): void {
  const prof: [number, number][] = [[-1, 0], [-1, 0.76], [-0.62, 0.9], [-0.22, 0.98], [0.22, 0.98], [0.62, 0.9], [1, 0.76], [1, 0]];
  const g = new THREE.LatheGeometry(prof.map(([y, r]) => new THREE.Vector2(r, y)), 20).rotateZ(PI / 2);
  p.add(g, new THREE.Matrix4(), 0, S.accA);
  const giro = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, PI / 2)), uno = new THREE.Vector3(1, 1, 1);
  for (const [x, r] of [[-0.94, 0.785], [-0.5, 0.94], [0.5, 0.94], [0.94, 0.785]]) p.add(new THREE.CylinderGeometry(r, r, 0.11, 20, 1), new THREE.Matrix4().compose(new THREE.Vector3(x, 0, 0), giro, uno), 0, S.metal);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2; p.box(0, S.accB, [0, Math.cos(a) * 0.972, Math.sin(a) * 0.972], [0.74, 0.02, 0.05], [a, 0, 0]); }
  // il tappo, e il fondo con la croce di rinforzo
  p.cyl(0, S.accC, [0, 1.0, 0], 0.09, 0.08, 0.09, 8);
  for (const s of [1, -1]) p.box(0, S.accB, [s * 1.005, 0, 0], [0.03, 0.17, 1.42]).cyl(0, S.accC, [s * 1.02, -0.3, 0], 0.09, 0.09, 0.08, 8, [0, 0, PI / 2]);
}

/** Un giglio di Firenze, alto 2 e centrato: tre petali, i due stami e la fascia. */
function giglio(): THREE.Shape[] {
  const c = new THREE.Shape(), out = [c];
  c.moveTo(0, 1.02); c.bezierCurveTo(0.34, 0.6, 0.34, 0.2, 0.1, -0.22); c.lineTo(-0.1, -0.22); c.bezierCurveTo(-0.34, 0.2, -0.34, 0.6, 0, 1.02);
  for (const s of [1, -1]) {
    const p = new THREE.Shape(), g = new THREE.Shape(), b = new THREE.Shape();
    p.moveTo(s * 0.16, -0.22); p.bezierCurveTo(s * 0.3, 0.3, s * 0.52, 0.72, s * 0.86, 0.5); p.bezierCurveTo(s * 1.06, 0.34, s * 0.98, 0.02, s * 0.72, 0.04); p.bezierCurveTo(s * 0.86, 0.2, s * 0.78, 0.34, s * 0.66, 0.3); p.bezierCurveTo(s * 0.5, 0.22, s * 0.4, 0, s * 0.36, -0.22); p.closePath();
    g.moveTo(s * 0.1, -0.44); g.bezierCurveTo(s * 0.16, -0.72, s * 0.34, -0.9, s * 0.58, -0.78); g.bezierCurveTo(s * 0.46, -0.6, s * 0.36, -0.52, s * 0.3, -0.44); g.closePath();
    b.moveTo(s * 0.3, 0.62); b.bezierCurveTo(s * 0.36, 0.78, s * 0.46, 0.86, s * 0.5, 0.98); b.bezierCurveTo(s * 0.56, 0.84, s * 0.46, 0.7, s * 0.36, 0.56); b.closePath();
    out.push(p, g, b);
  }
  const f = new THREE.Shape(), z = new THREE.Shape();
  f.moveTo(-0.42, -0.25); f.lineTo(0.42, -0.25); f.lineTo(0.42, -0.41); f.lineTo(-0.42, -0.41); f.closePath();
  z.moveTo(-0.09, -0.44); z.lineTo(0.09, -0.44); z.lineTo(0, -1.02); z.closePath();
  return [...out, f, z];
}
/** Asta in verticale lungo Y, il drappo sventola verso +X. Ossa: 0 = asta, 1-4 = quattro strisce di stoffa, incernierate una all'altra. */
const DRAPPO = { da: 0.5, a: 1.42, largo: 0.92, strisce: 4 };
function bandiera(p: PrimBuilder, piena: boolean): void {
  const { da, a, largo, strisce } = DRAPPO, passo = largo / strisce, h = a - da, cy = (a + da) / 2;
  p.tube(0, S.accB, [0, -0.28, 0], [0, a + 0.05, 0], 0.019, 0.016, 7).ball(0, S.accC, [0, a + 0.1, 0], [0.034, 0.062, 0.034], 8).ball(0, S.accC, [0, -0.3, 0], 0.03, 7);
  const osso = (x: number): [number, number, number] => { const q = clamp(x / passo, 0, strisce - 1e-3), i = Math.floor(q), k = q - i; return k < 0.5 && i ? [i, i + 1, 0.5 - k] : k >= 0.5 && i < strisce - 1 ? [i + 1, i + 2, 1.5 - k] : [i + 1, 0, 1]; };
  // davanti e dietro, col bordo di un altro colore
  for (const s of [1, -1]) {
    const banda = (slot: number, x0: number, x1: number, y0: number, y1: number, n: number, m: number, z: number): void => { p.tela(slot, n, m, (u, v) => { const t = s > 0 ? u : 1 - u; return [x0 + (x1 - x0) * t, y1 - (y1 - y0) * v, s * z]; }, (u) => osso(x0 + (x1 - x0) * (s > 0 ? u : 1 - u)), () => 1, () => [0, 0, s]); };
    banda(S.accA, 0, largo, da, a, 12, 1, 0.004);
    banda(S.vivo, 0.02, largo, a - 0.075, a, 12, 1, 0.007); banda(S.vivo, 0.02, largo, da, da + 0.075, 12, 1, 0.007); banda(S.vivo, largo - 0.075, largo, da, a, 2, 4, 0.0075);
    if (piena) {
      const r = h * 0.35;
      p.decalco(S.vivo, giglio(), 4, (x, y) => { const X = largo * 0.48 + x * r * 0.95; return { p: [X, cy + y * r, s * 0.0085], n: [0, 0, s], o: osso(X) }; });
    }
  }
}

const FORME: Record<Ostacolo, (p: PrimBuilder) => void> = { piccioni, tombino, arca, bassotto: (p) => cane(p, false), cerbero: (p) => cane(p, true), botte, bandiera: (p) => bandiera(p, true), insegna: (p) => bandiera(p, false) };
const forma = (o: Ostacolo, finezza = 1): THREE.BufferGeometry => { const p = new PrimBuilder(finezza); FORME[o](p); return p.build(); };

// ------------------------------------------------------------------ colori

const MANTELLI = [[0x8a4a22, 0x5c2e14, 0xb87442], [0x2e2320, 0x1c1513, 0xb87442], [0xb9773f, 0x8a5226, 0xe0b483], [0x5b3420, 0x3a2013, 0x9c6238]];
const GILET = [0xff7a1a, 0xf2e21b];
function vesti(st: BoneStore, row: number, o: Ostacolo, seme: number, ghiaccio: boolean): void {
  const c = (s: number, colore: number): void => st.setColor(row, s, colore);
  const r = new Rng(seme ^ 0x3a7);
  c(S.white, 0xf4f1ea); c(S.black, 0x17161a); c(S.metal, 0x8f959c); c(S.mouth, 0xb8443c); c(S.hair, 0x3a2414);
  if (o === 'piccioni') { c(S.metal, 0x5a6a88); c(S.white, 0x9a8f8c); c(S.accA, r.pick([0x2c8a6a, 0x7a3f9a])); c(S.accC, 0xff7a10); c(S.accD, 0x262b38); c(S.mouth, 0xd9685a); }
  else if (o === 'tombino') { c(S.accA, r.pick(GILET)); c(S.accB, 0xff5a1c); c(S.skin, r.pick([0xe6aa84, 0xc98a62, 0x9a6242, 0xf0bd98])); c(S.fluo, 0xffd21c); c(S.metal, 0x6d7176); c(S.hair, r.pick([0x2a1a10, 0x6a4426, 0x9a9a98])); }
  else if (o === 'arca') {
    c(S.skin, ghiaccio ? 0xa9c6d6 : 0xd9a487); c(S.top, ghiaccio ? 0x7fa9c0 : 0xe2cfa4); c(S.accA, ghiaccio ? 0x3d6a94 : 0xc3221a); c(S.accC, ghiaccio ? 0xbfe2f0 : 0x7d6656); c(S.accD, ghiaccio ? 0x8cc3dc : 0x5c4a3f); c(S.hair, ghiaccio ? 0xe8f4fa : 0x2c1a12);
  } else if (o === 'bandiera') { c(S.accA, 0xfaf6ea); c(S.vivo, 0xd0141c); c(S.accB, 0x7a4a22); c(S.accC, 0xe0a51c); }
  else if (o === 'insegna') { c(S.accA, ghiaccio ? 0x1d5f96 : 0x8c0a05); c(S.vivo, ghiaccio ? 0xe8f6ff : 0xffb01c); c(S.accB, 0x2a2024); c(S.accC, 0x8c8f96); }
  else if (o === 'botte') { c(S.accA, 0xa8713c); c(S.accB, 0x754a24); c(S.accC, 0x5a1426); c(S.metal, 0x55585c); }
  else {
    const m = o === 'cerbero' ? [0x6b5470, 0x3b2a40, 0xd9602c] : r.pick(MANTELLI);
    c(S.accA, m[0]); c(S.accB, m[1]); c(S.accC, m[2]); c(S.vivo, o === 'cerbero' ? 0xff5a1c : r.pick([0xe02424, 0x1f6fe0, 0x7a2be0])); c(S.mouth, 0xf08a96);
    if (o === 'cerbero') { c(S.white, 0xffd21c); c(S.metal, 0xd0d4d8); }
  }
}

// ------------------------------------------------------------------ in scena

interface Vivo {
  o: Ostacolo; row: number; visto: number; sun: number; cresce: number; t: number;
  /** dove sta, per le scene finali */
  x: number; z: number;
  /** la mano che tiene il guinzaglio, e da che parte guardava il cane */
  mano: THREE.Vector3; yaw: number;
  /** quando s'è alzato in volo, o s'è richiuso */
  via: number; frulla: boolean;
  seme: number;
}
const po = new THREE.Vector3(), ta = new THREE.Vector3(), eu = new THREE.Euler(), qu = new THREE.Quaternion(), base = new THREE.Matrix4(), loc = new THREE.Matrix4(), base2 = new THREE.Matrix4(), pz = new THREE.Matrix4(), su = new THREE.Vector3(0, 1, 0);

export class Ostacoli {
  private mesh = {} as Record<Ostacolo, CharMesh>;
  private vivi = new Map<number, Vivo>();
  private stamp = 0;
  private row = 0;
  /** è successo qualcosa che si sente: che cosa, e da che lato */
  onSuono: ((o: Ostacolo | 'mimo' | 'trenino', lato: number) => void) | null = null;
  /** ha cambiato la tavolozza: va rimandata alla scheda video */
  tinta = false;

  constructor(private store: BoneStore, mats: CharMaterials, private libere: number[], gruppo: THREE.Object3D, private solea: (x: number, z: number) => number) {
    for (const o in FORME) {
      const m = new CharMesh(forma(o as Ostacolo), mats, 14, forma(o as Ostacolo, 0.55));
      this.mesh[o as Ostacolo] = m;
      gruppo.add(m.group);
    }
  }
  reset(): void { this.vivi.clear(); }
  begin(): void { this.stamp++; for (const o in this.mesh) this.mesh[o as Ostacolo].begin(); }
  end(ombre: boolean): void {
    for (const [id, v] of this.vivi) if (this.stamp - v.visto > 20) { this.libere.push(v.row); this.vivi.delete(id); }
    for (const o in this.mesh) this.mesh[o as Ostacolo].end(ombre);
  }

  private prendi(id: number, o: Ostacolo, seme: number, subito: boolean, ghiaccio = false): Vivo | null {
    let v = this.vivi.get(id);
    if (!v) {
      const row = this.libere.pop();
      if (row === undefined) return null;
      vesti(this.store, row, o, seme, ghiaccio);
      this.tinta = true;
      v = { o, row, visto: 0, sun: -1, cresce: subito ? 1 : 0, t: (seme % 100) / 9, x: 0, z: 0, mano: new THREE.Vector3(), yaw: 0, via: -1, frulla: false, seme };
      this.vivi.set(id, v);
    }
    v.visto = this.stamp;
    this.row = v.row;
    return v;
  }
  /** Mette un osso: punto e giro sono rispetto alla base, che guarda verso chi arriva. */
  private osso(b: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s: number | V = 1): void {
    if (typeof s === 'number') ta.set(s, s, s); else ta.set(...s);
    this.scrivi(b, loc.compose(po.set(x, y, z), qu.setFromEuler(eu.set(rx, ry, rz, 'YXZ')), ta).premultiply(base));
  }
  private scrivi(b: number, m: THREE.Matrix4): void {
    const e = m.elements, d = this.store.data, i = this.store.rowOffset(this.row) + b * 12;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) d[i + r * 4 + c] = e[c * 4 + r];
  }
  private posa(v: Vivo, x: number, z: number, yaw: number, y: number, grande: number, dt: number): void {
    v.x = x; v.z = z;
    if (v.cresce < 1) v.cresce = Math.min(1, v.cresce + dt / 1.1);
    v.t += dt;
    const k = grande * ease(v.cresce), l = this.solea(x, z);
    v.sun = v.sun < 0 ? l : v.sun + (l - v.sun) * Math.min(1, dt * 14);
    base.compose(po.set(x, y, z), qu.setFromAxisAngle(su, yaw), ta.set(k, k, k));
  }
  private mostra(v: Vivo, lontano: boolean): void { this.mesh[v.o].push(v.row, v.sun, 0, 0, lontano ? 1 : 0); }

  /** `salto` 0..1 = quanto manca dello svolazzo da una corsia all'altra (1 = appena partiti, 0 = fermi), `via` = secondi da quando sono scappati (< 0 = no). */
  piccioni(id: number, seme: number, f: Frame, x: number, salto: number, verso: number, via: number, dt: number, ds: number, subito: boolean): void {
    const v = this.prendi(id, 'piccioni', seme, subito);
    if (!v) return;
    const p = toWorld(f, x);
    this.posa(v, p.x, p.z, f.yaw, 0, 1.75, dt);
    this.stormo(v, salto, verso, via);
    this.mostra(v, ds > 15);
  }
  private stormo(v: Vivo, salto: number, verso: number, via: number): void {
    const vola = salto > 0.02 && salto < 0.98, r = new Rng(v.seme ^ 0x99);
    if ((vola || via > 0) && !v.frulla) { v.frulla = true; this.onSuono?.('piccioni', 0); }
    if (!vola && via <= 0) v.frulla = false;
    for (let i = 0; i < STORMO; i++) {
      const a = (i / STORMO) * PI * 2 + r.range(-0.3, 0.3), R = i ? r.range(0.17, 0.225) : 0.02, fase = r.range(0, 9), scatto = r.range(0, 0.1), gira = r.range(-0.9, 0.9) + (i % 2 ? 0 : 2.4);
      let x = Math.cos(a) * R, y = 0, z = Math.sin(a) * R * 1.7, ry = gira, rx = 0, ali = 0;
      if (via > scatto) {
        // via tutti, ognuno dalla sua parte
        const T = via - scatto;
        x += Math.cos(a) * T * 1.5; z += (Math.sin(a) * 0.8 - 0.7) * T * 1.6; y = T * 1.7 + T * T * 0.7;
        ry = Math.atan2(Math.cos(a), Math.sin(a) * 0.8 - 0.7); rx = -0.55; ali = 1;
      } else if (vola) {
        y = Math.sin(PI * clamp((salto - 0.02) / 0.96 + scatto * 0.6, 0, 1)) * (0.42 + scatto * 1.8); ry = verso * 1.35; rx = -0.25; ali = clamp(y * 6, 0, 1);
      } else {
        // becca, becca, guarda, becca
        const c = (v.t * (1.3 + scatto * 4) + fase) % 3;
        rx = c < 1.9 ? Math.max(0, Math.sin(c * PI * 2.1)) * 0.85 : 0; ry += c > 2.2 ? Math.sin(v.t * 2 + fase) * 0.6 : 0;
      }
      this.osso(i, x, y, z, rx, ry, 0);
      const bat = ali ? Math.sin(v.t * 46 + fase) * 1.05 + 0.25 : 0;
      for (const s of [1, -1]) {
        // la spalla segue il corpo
        const sx = s * 0.055, sy = 0.165, co = Math.cos(ry), si = Math.sin(ry);
        const px = x + sx * co, pz = z - sx * si;
        this.osso(STORMO * (s > 0 ? 1 : 2) + i, px, y + sy, pz, rx, ry, ali ? s * bat * ali : -s * 1.25, ali ? 1.25 : [0.8, 1, 1.15]);
      }
    }
  }

  /** `trema` 0..1 = il coperchio balla, `fuori` 0..1 = quanto è uscito chi c'è sotto. */
  tombino(id: number, seme: number, f: Frame, x: number, trema: number, fuori: number, inferno: boolean, ghiaccio: boolean, dt: number, ds: number, subito: boolean): void {
    const v = this.prendi(id, inferno ? 'arca' : 'tombino', seme, subito, ghiaccio);
    if (!v) return;
    const p = toWorld(f, x);
    this.posa(v, p.x, p.z, f.yaw, 0, inferno ? 1.12 : 1.08, dt);
    if (fuori > 0.1 && !v.frulla) { v.frulla = true; this.onSuono?.(v.o, x / 2.5); }
    this.buco(v, trema, fuori);
    this.mostra(v, ds > 15);
  }
  private buco(v: Vivo, trema: number, fuori: number): void {
    const giu = v.o === 'arca', t = v.t;
    this.osso(0, 0, 0, 0);
    // il coperchio saltella, poi vola di lato e resta appoggiato al bordo
    const s = v.seme & 1 ? 1 : -1, b = trema * (1 - fuori);
    this.osso(1, s * (0.02 * Math.sin(t * 60) * b + 0.3 * fuori), Math.abs(Math.sin(t * 31)) * 0.075 * b + 0.02 * fuori, -0.24 * fuori, 0.16 * Math.sin(t * 47) * b, 0, 0.14 * Math.sin(t * 53) * b - s * 1.05 * fuori);
    // esce con uno scatto, passa il segno e si riassesta
    const h = fuori > 0 ? fuori + Math.sin(Math.min(1, fuori) * PI) * 0.12 : 0, y = lerp(-0.95, 0.46, h) + (fuori >= 1 ? Math.sin(t * 7) * 0.02 : 0), d = Math.sin(t * 5) * 0.05;
    const o: number | V = fuori > 0.01 ? [1 - (h - fuori) * 0.8, 1 + (h - fuori) * 1.6, 1 - (h - fuori) * 0.8] : 0.001;
    this.osso(2, 0, y, 0, giu ? -0.1 : 0.06, d, 0, o);
    this.osso(5, 0, y, 0, giu ? -0.14 + Math.sin(t * 2.3) * 0.05 : 0.02, giu ? Math.sin(t * 1.7) * 0.3 : d * 3, giu ? 0 : Math.sin(t * 5.3) * 0.09, o);
    for (const [b2, l] of [[3, 1], [4, -1]]) {
      // conserte, o per aria
      if (giu) this.osso(b2, l * 0.235, y + 0.14, 0.05, 1.75, l * -0.25, l * 0.95, o);
      else this.osso(b2, l * 0.21, y + 0.13, 0.02, l < 0 ? 0.25 + Math.sin(t * 9) * 0.35 : -0.2, 0, -l * (0.55 + Math.sin(t * 8 + l) * 0.22), o);
    }
  }

  /** `a` 0..1 = quanto ha già tirato verso la corsia accanto; `mano` = dov'è la mano del padrone (assente se la posa non è cambiata). */
  cane(id: number, seme: number, f: Frame, x: number, avanti: number, lato: number, a: number, moto: number, cerbero: boolean, mano: { x: number; y: number; z: number } | null, dt: number, ds: number, subito: boolean): void {
    const v = this.prendi(id, cerbero ? 'cerbero' : 'bassotto', seme, subito);
    if (!v) return;
    const p = toWorld(f, x), c = CORPO[cerbero ? 'cerbero' : 'bassotto'];
    // si volta dove tira, poi torna a guardare avanti
    const dove = moto > 0.02 && moto < 0.98 ? lato * 1.25 : a >= 1 ? lato * 0.45 : 0;
    v.yaw += (dove - v.yaw) * Math.min(1, dt * 16);
    if (moto > 0.05 && !v.frulla) { v.frulla = true; this.onSuono?.(v.o, x / 2.5); }
    const corre = moto > 0.02 && moto < 0.98 ? 2 : 1, ph = v.t * 13 * corre;
    this.posa(v, p.x + Math.sin(f.yaw) * avanti, p.z + Math.cos(f.yaw) * avanti, f.yaw + v.yaw, Math.abs(Math.sin(ph)) * 0.02 * corre, c.grande, dt);
    const tira = a > 0.1 ? 0.1 : 0;
    this.osso(0, 0, 0, 0, -tira * 0.6, Math.sin(ph) * 0.07, 0);
    const [, cy, cz] = c.collo, abbaia = Math.max(0, Math.sin(v.t * 9)) * (a > 0.1 ? 0.25 : 0.05);
    if (cerbero) for (const [b, s] of [[1, 0], [8, 1], [9, -1]]) this.osso(b, s * 0.105, cy - Math.abs(s) * 0.02, cz - Math.abs(s) * 0.03, -abbaia * (1 + s * 0.4) + Math.sin(v.t * 6 + s * 2) * 0.12, s * 0.42 + Math.sin(v.t * 4 + s) * 0.14, s * -0.12, s ? 0.86 : 1);
    else this.osso(1, 0, cy, cz, -abbaia + Math.sin(ph) * 0.05, Math.sin(v.t * 3) * 0.2, 0, 1.12);
    this.osso(2, ...c.coda, 0, Math.sin(v.t * 21) * 0.7, 0);
    c.zampe.forEach(([zx, zz], i) => this.osso(3 + i, zx, c.h - 0.02, zz, Math.sin(ph + (i === 0 || i === 3 ? 0 : PI)) * 0.55 * Math.min(1.3, corre), 0, 0));
    if (mano) v.mano.set(mano.x, mano.y, mano.z);
    // l'altro capo del guinzaglio non segue il cane: sta nella mano
    const d = this.store.data, i = this.store.rowOffset(this.row) + 7 * 12;
    d.fill(0, i, i + 12);
    d[i] = d[i + 5] = d[i + 10] = 1; d[i + 3] = v.mano.x; d[i + 7] = v.mano.y; d[i + 11] = v.mano.z;
    this.mostra(v, ds > 15);
  }

  /**
   * La bandiera, impugnata in `mano`. `a` -1..1 = da che parte pende l'asta (1 = verso la sinistra di chi la tiene, cioè la destra di chi corre).
   * `volo` 0..1 = quanto è in volo da una parte all'altra: a metà strada il drappo si rigira, così pende in giù anche dall'altra.
   */
  bandiera(id: number, seme: number, mano: { x: number; y: number; z: number } | null, yaw: number, a: number, verso: number, volo: number, inferno: boolean, ghiaccio: boolean, dt: number, ds: number, subito: boolean): void {
    const v = this.prendi(id, inferno ? 'insegna' : 'bandiera', seme, subito, ghiaccio);
    if (!v) return;
    if (mano) v.mano.set(mano.x, mano.y, mano.z);
    if (volo > 0.04 && !v.frulla) { v.frulla = true; this.onSuono?.(v.o, verso * 0.4); }
    this.posa(v, v.mano.x, v.mano.z, yaw, v.mano.y, 1, dt);
    // pende di lato quasi in orizzontale, un po' verso chi arriva; il drappo sta sotto l'asta, e in volo resta indietro
    const gira = PI * ease(clamp((volo - 0.45) / 0.5, 0, 1));
    this.osso(0, 0, 0, 0, 0.12, 0, -a * 1.5);
    // le strisce girano attorno all'asta: ognuna parte dove finisce quella prima
    const e = base2.copy(loc), passo = DRAPPO.largo / DRAPPO.strisce, forte = volo > 0.02 && volo < 0.98 ? 1 : 0.45;
    const ang = verso > 0 ? PI + gira : -gira;
    let x = 0, z = 0;
    for (let i = 0; i < DRAPPO.strisce; i++) {
      const onda = Math.sin(v.t * 9 - i * 1.15) * (0.1 + i * 0.09) * forte, q = ang + onda;
      pz.compose(po.set(x - Math.cos(q) * passo * i, 0, z + Math.sin(q) * passo * i), qu.setFromAxisAngle(su, q), ta.set(1, 1, 1));
      this.scrivi(1 + i, pz.premultiply(e));
      x += Math.cos(q) * passo; z -= Math.sin(q) * passo;
    }
    this.mostra(v, ds > 15);
  }

  /** Rotola di traverso davanti a chi la spinge. */
  botte(id: number, seme: number, x: number, z: number, yaw: number, r: number, strada: number, dt: number, ds: number, subito: boolean): void {
    const v = this.prendi(id, 'botte', seme, subito);
    if (!v) return;
    this.posa(v, x, z, yaw, 0, 1, dt);
    this.osso(0, 0, r * 0.985 + Math.abs(Math.sin(strada * 9)) * 0.012, 0, strada / r, 0, 0, [r * 1.08, r, r]);
    this.mostra(v, ds > 15);
  }

  /** Nelle scene finali restano dov'erano; quelli a ridosso del protagonista lasciano il posto a chi gli fa cerchio. */
  fermi(hx: number, hz: number, largo: number, dt: number): void {
    for (const v of this.vivi.values()) {
      v.visto = this.stamp;
      if (Math.hypot(v.x - hx, v.z - hz) < largo || v.via >= 0) {
        v.via = Math.max(0, v.via) + dt;
        if (v.via > 1.6) continue;
        this.row = v.row;
        v.t += dt;
        if (v.o === 'piccioni') this.stormo(v, 0, 0, v.via + 0.12);
        else if (v.o === 'tombino' || v.o === 'arca') { if (v.via > 0.5) continue; this.buco(v, 0, Math.max(0, 1 - v.via * 3)); }
        else if (v.via > 0.35) continue;
      }
      this.mostra(v, false);
    }
  }
}
