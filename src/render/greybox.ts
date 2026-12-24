/** I turisti e il lampredottaio: corpi da cartone fatti di sfere e capsule, legati allo scheletro comune. */
import * as THREE from 'three';
import { B, defaultRest, type Rest } from './rig';
import { SLOT as S } from './charMaterial';
import { PrimBuilder } from './prim';
import { KINDS, type Kind } from '../game/course';

export interface CharAsset {
  geo: THREE.BufferGeometry;
  /** versione leggera, per chi è lontano */
  lontano?: THREE.BufferGeometry;
  rest: Rest;
}

/** `fine`: sotto a 0.4 resta solo la sagoma, per chi è lontanissimo e per le ombre. */
const SAGOMA = 0.4;

export function face(p: PrimBuilder, nose: number, k = 1): void {
  p.ball(B.head, S.skin, [0, 1.43, 0.01], [0.215, 0.235, 0.21], 18);
  if (k < SAGOMA) return;
  p.tube(B.head, S.skin, [0, 1.12, 0], [0, 1.26, 0.008], 0.085, 0.08);
  if (nose) p.ball(B.head, S.blush, [0, 1.4, 0.23], [nose, nose * 1.15, nose * 1.2], 12);
  for (const x of [-0.08, 0.08]) {
    p.ball(B.head, S.white, [x, 1.48, 0.165], [0.058, 0.068, 0.045], 11);
    p.ball(B.eyes, S.black, [x * 0.95, 1.48, 0.208], [0.022, 0.028, 0.012], 8);
  }
  if (k < 0.6) return;
  p.ball(B.head, S.skin, [0.21, 1.42, 0], [0.04, 0.06, 0.035], 9).ball(B.head, S.skin, [-0.21, 1.42, 0], [0.04, 0.06, 0.035], 9);
  for (const x of [-0.08, 0.08]) p.box(B.brows, S.hair, [x, 1.565, 0.185], [0.085, 0.02, 0.03], [0, 0, x > 0 ? -0.1 : 0.1]);
  p.ball(B.mouth, S.mouth, [0, 1.31, 0.195], [0.06, 0.012, 0.02], 9);
}

export function legs(p: PrimBuilder, slot: number, shoe: number, long: boolean): void {
  for (const [s, L, K, F] of [[1, B.legL, B.shinL, B.footL], [-1, B.legR, B.shinR, B.footR]] as const) {
    p.tube(L, slot, [s * 0.1, 0.57, 0], [s * 0.105, 0.33, 0], 0.092, 0.078);
    p.tube(K, long ? slot : S.skin, [s * 0.105, 0.33, 0], [s * 0.11, 0.09, 0], long ? 0.076 : 0.058, long ? 0.07 : 0.048);
    p.ball(F, shoe, [s * 0.115, 0.05, 0.045], [0.062, 0.05, 0.12], 10);
  }
}
export function arms(p: PrimBuilder, slot: number, short: boolean): void {
  for (const [s, U, E, H] of [[1, B.armL, B.foreL, B.handL], [-1, B.armR, B.foreR, B.handR]] as const) {
    p.tube(U, slot, [s * 0.2, 1.1, 0], [s * 0.225, 0.86, 0], 0.062, 0.052, 9);
    p.tube(E, short ? S.skin : slot, [s * 0.225, 0.86, 0], [s * 0.235, 0.66, 0.01], 0.047, 0.04, 8);
    p.ball(H, S.skin, [s * 0.235, 0.61, 0.01], [0.045, 0.06, 0.045], 9);
  }
}

function corpo(p: PrimBuilder, k: number, corti: boolean, kind?: Kind): void {
  face(p, 0.055, k);
  legs(p, S.bottom, S.shoes, !corti);
  arms(p, S.top, true);
  p.ball(B.hips, S.bottom, [0, 0.62, 0], [0.17, 0.12, 0.14], 13);
  p.ball(B.belly, S.top, [0, 0.8, 0.03], [0.2, 0.2, 0.19], 15);
  p.ball(B.chest, S.top, [0, 1.0, 0], [0.21, 0.19, 0.15], 14);
  acconciatura(p, kind);
}
/** A ogni tipo la sua testa: da lontano ci si riconosce soprattutto da quella. */
function acconciatura(p: PrimBuilder, kind?: Kind): void {
  const scodella = (): PrimBuilder => p.ball(B.head, S.hair, [0, 1.55, -0.04], [0.215, 0.16, 0.205], 15);
  const lunghi = (h: number): PrimBuilder => scodella().ball(B.head, S.hair, [0, 1.56 - h, -0.1], [0.215, h, 0.125], 11);
  switch (kind) {
    case 'selfie':
      lunghi(0.3);
      break;
    case 'innamorata':
      lunghi(0.34).ball(B.head, S.accB, [0.17, 1.6, 0.1], 0.05, 7);
      break;
    case 'buste':
      // occhiali da sole tirati su: lo sguardo si deve sempre leggere
      lunghi(0.25);
      for (const x of [-0.085, 0.085]) p.ball(B.head, S.black, [x, 1.635, 0.135], [0.075, 0.05, 0.05], 8);
      break;
    case 'mappa':
      // pelato, coi ciuffi sopra le orecchie
      for (const x of [-0.19, 0.19]) p.ball(B.head, S.hair, [x, 1.46, -0.05], [0.055, 0.1, 0.12], 8);
      p.ball(B.head, S.hair, [0, 1.44, -0.15], [0.17, 0.11, 0.08], 9);
      break;
    case 'gelato':
      for (let i = 0; i < 6; i++) { const a = i * 1.047; p.ball(B.head, S.hair, [Math.sin(a) * 0.15, 1.6, -0.03 + Math.cos(a) * 0.14], [0.1, 0.1, 0.1], 7); }
      p.ball(B.head, S.hair, [0, 1.67, -0.03], [0.13, 0.1, 0.13], 8);
      break;
    case 'trolley':
      scodella().ball(B.head, S.hair, [0, 1.75, -0.03], [0.095, 0.085, 0.095], 9);
      break;
    case 'guida':
      scodella().tube(B.head, S.hair, [0, 1.64, -0.2], [0, 1.4, -0.33], 0.07, 0.03, 7).ball(B.head, S.accB, [0, 1.63, -0.2], 0.055, 6);
      break;
    case 'fotografo':
      // berretto girato all'indietro
      p.ball(B.head, S.hair, [0, 1.5, -0.05], [0.219, 0.12, 0.2], 11).guscio(B.hat, S.accB, [0, 1.52, -0.005], [0.228, 0.19, 0.222], 0, 6.283, 0, 1.45, 15).box(B.hat, S.accB, [0, 1.55, -0.29], [0.24, 0.022, 0.16], [-0.12, 0, 0]);
      break;
    case 'zaino':
      // bandana annodata dietro
      p.ball(B.head, S.hair, [0, 1.49, -0.05], [0.219, 0.12, 0.2], 11).guscio(B.head, S.accB, [0, 1.5, -0.005], [0.226, 0.2, 0.22], 0, 6.283, 0, 1.38, 15);
      break;
    case 'telefono':
      scodella().ball(B.head, S.hair, [0.02, 1.68, 0.09], [0.15, 0.075, 0.11], 9);
      break;
    case 'calzini':
      // cappellino da pescatore
      p.ball(B.head, S.hair, [0, 1.5, -0.05], [0.219, 0.12, 0.2], 11).tornito(B.hat, S.hat, [[1.5, 0.315], [1.575, 0.228], [1.7, 0.19], [1.72, 0.001]], 16);
      break;
    case 'innamorato':
      // barba piena
      scodella().ball(B.head, S.hair, [0, 1.285, 0.055], [0.178, 0.125, 0.165], 11);
      break;
    case 'bastoncini':
      // visiera e coda di cavallo
      scodella().anello(B.head, S.accB, [0, 1.555, 0], 0.21, 0.03, [1.03, 1.3, 1], 16).box(B.hat, S.accB, [0, 1.565, 0.275], [0.3, 0.022, 0.17], [0.16, 0, 0]);
      break;
    default:
      scodella();
  }
}
/** Quello che distingue ogni tipo: cappelli, borse, mappe... */
function accessori(p: PrimBuilder, kind: Kind): void {
  switch (kind) {
    case 'cappellone':
      p.cyl(B.hat, S.hat, [0, 1.6, 0], 0.44, 0.42, 0.03, 24).ball(B.hat, S.hat, [0, 1.62, 0], [0.22, 0.17, 0.22]);
      break;
    case 'mappa':
      p.box(B.prop, S.accA, [0, 0.9, 0.36], [0.62, 0.42, 0.012]);
      break;
    case 'gelato':
      p.cyl(B.prop, S.accB, [-0.235, 0.56, 0.06], 0.005, 0.045, 0.14, 10).ball(B.prop, S.accA, [-0.235, 0.67, 0.06], 0.07);
      break;
    case 'zaino':
      p.box(B.chest, S.accA, [0, 1.05, -0.32], [0.42, 0.62, 0.3]).tube(B.chest, S.accB, [-0.24, 1.42, -0.32], [0.24, 1.42, -0.32], 0.085);
      break;
    case 'telefono':
      p.box(B.prop, S.black, [-0.2, 0.57, 0.06], [0.08, 0.15, 0.015], [0.3, 0, 0]);
      break;
    case 'fotografo':
      p.box(B.prop, S.black, [-0.1, 0.62, 0.1], [0.16, 0.11, 0.08]).cyl(B.prop, S.metal, [-0.1, 0.62, 0.22], 0.05, 0.06, 0.18, 14, [Math.PI / 2, 0, 0]);
      break;
    case 'buste':
      p.box(B.prop, S.accA, [-0.24, 0.4, 0], [0.12, 0.3, 0.26]).box(B.prop2, S.accB, [0.24, 0.4, 0], [0.12, 0.3, 0.26]);
      break;
    case 'bastoncini':
      p.tube(B.prop, S.metal, [-0.235, 0.7, 0.02], [-0.235, 0.6, 0.95], 0.012).tube(B.prop2, S.metal, [0.235, 0.7, 0.02], [0.235, 0.6, 0.95], 0.012);
      break;
    case 'calzini':
      p.cyl(B.shinL, S.white, [0.108, 0.17, 0], 0.056, 0.06, 0.14).cyl(B.shinR, S.white, [-0.108, 0.17, 0], 0.056, 0.06, 0.14);
      p.box(B.belly, S.accA, [0, 0.72, 0.2], [0.24, 0.11, 0.09]);
      break;
    case 'calciante':
      // il calcio in costume: calzoni a sbuffo a spicchi, fusciacca e fascia in fronte
      for (const [s, L] of [[1, B.legL], [-1, B.legR]] as const) {
        p.ball(L, S.accA, [s * 0.118, 0.46, 0], [0.15, 0.17, 0.16], 13);
        for (let i = 0; i < 4; i++) p.guscio(L, S.white, [s * 0.118, 0.46, 0], [0.1585, 0.1785, 0.1685], i * 1.571, i * 1.571 + 0.62, 0.3, 2.85, 7);
      }
      p.ball(B.hips, S.accA, [0, 0.64, 0], [0.215, 0.1, 0.18], 13).anello(B.belly, S.white, [0, 0.71, 0.01], 0.19, 0.03, [1, 1, 0.92], 14);
      p.anello(B.head, S.accA, [0, 1.53, 0], 0.2, 0.028, [1.06, 1, 1.04], 16);
      break;
    default:
      break;
  }
}

/** Chi nella scena finale lascia quello che ha in mano: coprirebbe la faccia, e le mani servono per indicare. */
const LASCIA = new Set<Kind>(['mappa', 'bastoncini', 'telefono', 'fotografo']);
export function greyTourist(kind: Kind, finezza = 1): CharAsset {
  const p = new PrimBuilder(finezza);
  corpo(p, finezza, kind === 'calzini' || kind === 'gelato', kind);
  if (LASCIA.has(kind)) p.solo(KINDS.indexOf(kind) + 1, true);
  accessori(p, kind);
  return { geo: p.build(), rest: defaultRest() };
}
/** Un corpo da poche centinaia di triangoli con gli accessori di tutti: ognuno mostra solo il suo (vedi `solo`). */
export function sagomaComune(speciali?: (p: PrimBuilder) => void): THREE.BufferGeometry {
  const p = new PrimBuilder(0.34);
  corpo(p, 0.34, false);
  if (speciali) speciali(p);
  else KINDS.forEach((k, i) => {
    // troppo piccoli per vedersi, o già riconoscibili dalle braccia alzate
    if (k === 'gelato' || k === 'telefono' || k === 'calzini' || k === 'calciante') return;
    p.solo(i + 1, LASCIA.has(k));
    accessori(p, k);
  });
  return p.solo(0).build();
}

/** Il lampredottaio: grembiule, bustina di carta e forchettone. */
export function greyOste(): CharAsset {
  const p = new PrimBuilder();
  face(p, 0.066);
  legs(p, S.bottom, S.shoes, true);
  arms(p, S.top, true);
  p.ball(B.hips, S.bottom, [0, 0.62, 0], [0.19, 0.13, 0.16]);
  p.ball(B.belly, S.top, [0, 0.8, 0.05], [0.235, 0.22, 0.235]);
  p.ball(B.chest, S.top, [0, 1.0, 0], [0.225, 0.19, 0.165]);
  // grembiule che segue petto, pancia e cosce, con la tasca e i lacci
  p.guscio(B.chest, S.accA, [0, 1.0, 0.002], [0.234, 0.2, 0.176], -0.8, 0.8, 0.88, 2.3, 16);
  p.guscio(B.belly, S.accA, [0, 0.8, 0.052], [0.245, 0.23, 0.246], -1.3, 1.3, 0.3, 2.45, 20);
  p.add(new THREE.CylinderGeometry(0.236, 0.262, 0.34, 18, 1, true, -1.15, 2.3), new THREE.Matrix4().compose(new THREE.Vector3(0, 0.51, 0.02), new THREE.Quaternion(), new THREE.Vector3(1, 1, 0.86)), B.hips, S.accA);
  p.add(new THREE.CylinderGeometry(0.247, 0.256, 0.12, 12, 1, true, -0.5, 1), new THREE.Matrix4().compose(new THREE.Vector3(0, 0.54, 0.022), new THREE.Quaternion(), new THREE.Vector3(1, 1, 0.88)), B.hips, S.accA, 0.78);
  p.tube(B.belly, S.accA, [-0.2, 0.74, -0.08], [0.2, 0.74, -0.08], 0.013).tube(B.belly, S.accA, [0, 0.74, -0.2], [0.07, 0.62, -0.21], 0.011).tube(B.belly, S.accA, [0, 0.74, -0.2], [-0.06, 0.6, -0.21], 0.011);
  p.tube(B.chest, S.accA, [0.09, 1.12, 0.14], [0.1, 1.2, 0.02], 0.014).tube(B.chest, S.accA, [-0.09, 1.12, 0.14], [-0.1, 1.2, 0.02], 0.014);
  p.ball(B.head, S.hair, [0, 1.5, -0.07], [0.2, 0.14, 0.17]);
  p.cyl(B.hat, S.white, [0, 1.655, 0], 0.17, 0.185, 0.1, 18).box(B.hat, S.white, [0, 1.7, 0], [0.3, 0.09, 0.13]);
  p.tube(B.head, S.hair, [0, 1.355, 0.23], [0.1, 1.34, 0.195], 0.024, 0.012).tube(B.head, S.hair, [0, 1.355, 0.23], [-0.1, 1.34, 0.195], 0.024, 0.012);
  // forchettone in mano
  p.tube(B.prop, S.metal, [-0.235, 0.62, 0.02], [-0.235, 0.62, 0.36], 0.011).tube(B.prop, S.metal, [-0.26, 0.62, 0.36], [-0.26, 0.62, 0.46], 0.008).tube(B.prop, S.metal, [-0.21, 0.62, 0.36], [-0.21, 0.62, 0.46], 0.008).box(B.prop, S.metal, [-0.235, 0.62, 0.36], [0.06, 0.014, 0.014]);
  return { geo: p.build(), rest: defaultRest() };
}
