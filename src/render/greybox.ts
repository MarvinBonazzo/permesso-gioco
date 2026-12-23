/** Personaggi provvisori fatti di sfere e cilindri: bastano per giocare prima che arrivino i modelli veri. */
import * as THREE from 'three';
import { B, defaultRest, type Rest } from './rig';
import { SLOT as S } from './charMaterial';
import { PrimBuilder } from './prim';
import type { Kind } from '../game/course';
import type { Garment } from '../game/levels';

export interface CharAsset {
  geo: THREE.BufferGeometry;
  /** versione leggera, per chi è lontano e per le ombre */
  lontano?: THREE.BufferGeometry;
  rest: Rest;
}

function face(p: PrimBuilder, nose: number): void {
  p.ball(B.head, S.skin, [0, 1.43, 0.01], [0.215, 0.235, 0.21], 20);
  p.ball(B.head, S.blush, [0, 1.4, 0.23], [nose, nose * 1.15, nose * 1.2]);
  p.ball(B.head, S.skin, [0.21, 1.42, 0], [0.04, 0.06, 0.035]).ball(B.head, S.skin, [-0.21, 1.42, 0], [0.04, 0.06, 0.035]);
  for (const x of [-0.08, 0.08]) {
    p.ball(B.head, S.white, [x, 1.48, 0.165], [0.058, 0.068, 0.045]);
    p.ball(B.eyes, S.black, [x * 0.95, 1.48, 0.208], [0.022, 0.028, 0.012], 8);
    p.box(B.brows, S.hair, [x, 1.565, 0.185], [0.085, 0.02, 0.03], [0, 0, x > 0 ? -0.1 : 0.1]);
  }
  p.ball(B.mouth, S.mouth, [0, 1.31, 0.195], [0.06, 0.012, 0.02], 10);
}

function legs(p: PrimBuilder, slot: number, shoe: number, long: boolean): void {
  for (const [s, L, K, F] of [[1, B.legL, B.shinL, B.footL], [-1, B.legR, B.shinR, B.footR]] as const) {
    p.tube(L, slot, [s * 0.1, 0.57, 0], [s * 0.105, 0.33, 0], 0.092, 0.078);
    p.tube(K, long ? slot : S.skin, [s * 0.105, 0.33, 0], [s * 0.11, 0.09, 0], long ? 0.076 : 0.058, long ? 0.07 : 0.048);
    p.ball(F, shoe, [s * 0.115, 0.05, 0.045], [0.062, 0.05, 0.12]);
  }
}
function arms(p: PrimBuilder, slot: number, short: boolean): void {
  for (const [s, U, E, H] of [[1, B.armL, B.foreL, B.handL], [-1, B.armR, B.foreR, B.handR]] as const) {
    p.tube(U, slot, [s * 0.2, 1.1, 0], [s * 0.225, 0.86, 0], 0.062, 0.052);
    p.tube(E, short ? S.skin : slot, [s * 0.225, 0.86, 0], [s * 0.235, 0.66, 0.01], 0.047, 0.04);
    p.ball(H, S.skin, [s * 0.235, 0.61, 0.01], [0.045, 0.06, 0.045]);
  }
}

export function greyTourist(kind: Kind, finezza = 1): CharAsset {
  const p = new PrimBuilder(finezza);
  face(p, 0.055);
  legs(p, S.bottom, S.shoes, kind !== 'calzini' && kind !== 'gelato');
  arms(p, S.top, true);
  p.ball(B.hips, S.bottom, [0, 0.62, 0], [0.17, 0.12, 0.14]);
  p.ball(B.belly, S.top, [0, 0.8, 0.03], [0.2, 0.2, 0.19]);
  p.ball(B.chest, S.top, [0, 1.0, 0], [0.21, 0.19, 0.15]);
  p.ball(B.head, S.hair, [0, 1.55, -0.04], [0.215, 0.16, 0.205]);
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
    default:
      break;
  }
  return { geo: p.build(), rest: defaultRest() };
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
  // grembiule (mezza sfera davanti alla pancia) e bustina di carta
  p.add(new THREE.SphereGeometry(1, 16, 12, 0, Math.PI), new THREE.Matrix4().compose(new THREE.Vector3(0, 0.8, 0.052), new THREE.Quaternion(), new THREE.Vector3(0.243, 0.228, 0.243)), B.belly, S.accA);
  p.box(B.hips, S.accA, [0, 0.52, 0.165], [0.42, 0.34, 0.02]).box(B.chest, S.accA, [0, 1.0, 0.168], [0.36, 0.26, 0.03]);
  p.tube(B.chest, S.accA, [0.09, 1.12, 0.14], [0.1, 1.2, 0.02], 0.014).tube(B.chest, S.accA, [-0.09, 1.12, 0.14], [-0.1, 1.2, 0.02], 0.014);
  p.ball(B.head, S.hair, [0, 1.5, -0.07], [0.2, 0.14, 0.17]);
  p.cyl(B.hat, S.white, [0, 1.655, 0], 0.17, 0.185, 0.1, 18).box(B.hat, S.white, [0, 1.7, 0], [0.3, 0.09, 0.13]);
  p.tube(B.head, S.hair, [0, 1.355, 0.23], [0.1, 1.34, 0.195], 0.024, 0.012).tube(B.head, S.hair, [0, 1.355, 0.23], [-0.1, 1.34, 0.195], 0.024, 0.012);
  // forchettone in mano
  p.tube(B.prop, S.metal, [-0.235, 0.62, 0.02], [-0.235, 0.62, 0.36], 0.011).tube(B.prop, S.metal, [-0.26, 0.62, 0.36], [-0.26, 0.62, 0.46], 0.008).tube(B.prop, S.metal, [-0.21, 0.62, 0.36], [-0.21, 0.62, 0.46], 0.008).box(B.prop, S.metal, [-0.235, 0.62, 0.36], [0.06, 0.014, 0.014]);
  return { geo: p.build(), rest: defaultRest() };
}

export interface HeroAsset {
  rest: Rest;
  body: THREE.BufferGeometry;
  parts: Record<Garment, THREE.BufferGeometry>;
}

export function greyHero(): HeroAsset {
  const b = new PrimBuilder();
  face(b, 0.075);
  legs(b, S.skin, S.skin, true);
  arms(b, S.skin, true);
  b.ball(B.hips, S.skin, [0, 0.62, 0], [0.18, 0.13, 0.15]);
  b.ball(B.belly, S.skin, [0, 0.8, 0.05], [0.215, 0.2, 0.215]);
  b.ball(B.chest, S.skin, [0, 1.0, 0], [0.22, 0.19, 0.16]);
  // petto villoso: ciuffetti a forma di albero, non una macchia
  for (const [x, y, r] of [[-0.1, 1.075, 0.036], [-0.05, 1.085, 0.042], [0, 1.08, 0.044], [0.05, 1.085, 0.042], [0.1, 1.075, 0.036], [-0.066, 1.035, 0.038], [0, 1.03, 0.044], [0.066, 1.035, 0.038], [-0.03, 0.985, 0.036], [0.032, 0.982, 0.036], [0, 0.94, 0.03]]) {
    const z = 0.16 * Math.sqrt(Math.max(0, 1 - (x / 0.22) ** 2 - ((y - 1) / 0.19) ** 2));
    const n = new THREE.Vector3(x / 0.22 ** 2, (y - 1) / 0.19 ** 2, z / 0.16 ** 2).normalize();
    b.add(new THREE.SphereGeometry(1, 8, 6), new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n), new THREE.Vector3(r * 1.35, r * 1.05, 0.009)), B.chest, S.hair);
  }
  b.ball(B.head, S.hair, [0, 1.58, -0.06], [0.21, 0.14, 0.19]);
  // baffoni
  b.tube(B.head, S.hair, [0, 1.35, 0.235], [0.13, 1.33, 0.19], 0.032, 0.014).tube(B.head, S.hair, [0, 1.35, 0.235], [-0.13, 1.33, 0.19], 0.032, 0.014);
  const part = (f: (p: PrimBuilder) => void): THREE.BufferGeometry => {
    const p = new PrimBuilder();
    f(p);
    return p.build();
  };
  const legsPart = (p: PrimBuilder): void => {
    for (const [s, L, K] of [[1, B.legL, B.shinL], [-1, B.legR, B.shinR]] as const) {
      p.tube(L, S.bottom, [s * 0.1, 0.57, 0], [s * 0.105, 0.33, 0], 0.108, 0.092);
      p.tube(K, S.bottom, [s * 0.105, 0.33, 0], [s * 0.11, 0.12, 0], 0.092, 0.085);
    }
    p.ball(B.hips, S.bottom, [0, 0.62, 0], [0.206, 0.152, 0.177]);
  };
  const sleeves = (p: PrimBuilder, slot: number, k: number): void => {
    for (const [s, U, E] of [[1, B.armL, B.foreL], [-1, B.armR, B.foreR]] as const) {
      p.tube(U, slot, [s * 0.2, 1.1, 0], [s * 0.225, 0.86, 0], 0.068 * k, 0.058 * k);
      p.tube(E, slot, [s * 0.225, 0.86, 0], [s * 0.235, 0.68, 0.01], 0.056 * k, 0.05 * k);
    }
  };
  return {
    rest: defaultRest(),
    body: b.build(),
    parts: {
      sciarpa: part((p) => {
        p.add(new THREE.TorusGeometry(0.13, 0.055, 10, 20), new THREE.Matrix4().compose(new THREE.Vector3(0, 1.2, 0.01), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), new THREE.Vector3(1, 1, 1.1)), B.chest, S.accA);
        p.box(B.chest, S.accA, [0.07, 1.02, 0.2], [0.09, 0.32, 0.03]);
      }),
      giacca: part((p) => {
        sleeves(p, S.accB, 1.28);
        p.ball(B.belly, S.accB, [0, 0.8, 0.02], [0.245, 0.23, 0.225]).ball(B.chest, S.accB, [0, 1.0, -0.01], [0.25, 0.215, 0.18]);
      }),
      camicia: part((p) => {
        sleeves(p, S.top, 1.1);
        p.ball(B.belly, S.top, [0, 0.8, 0.045], [0.227, 0.21, 0.225]).ball(B.chest, S.top, [0, 1.0, 0], [0.232, 0.2, 0.172]);
      }),
      scarpe: part((p) => {
        p.ball(B.footL, S.shoes, [0.115, 0.055, 0.05], [0.075, 0.06, 0.14]).ball(B.footR, S.shoes, [-0.115, 0.055, 0.05], [0.075, 0.06, 0.14]);
      }),
      pantaloni: part(legsPart),
      mutande: part((p) => {
        p.ball(B.hips, S.white, [0, 0.615, 0], [0.192, 0.13, 0.163]);
        p.tube(B.legL, S.white, [0.1, 0.57, 0], [0.102, 0.5, 0], 0.103, 0.1).tube(B.legR, S.white, [-0.1, 0.57, 0], [-0.102, 0.5, 0], 0.103, 0.1);
      }),
    },
  };
}
