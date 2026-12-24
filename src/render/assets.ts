/** Raccoglie i modelli dei personaggi e degli oggetti. */
import * as THREE from 'three';
import { KINDS } from '../game/course';
import { GARMENTS, type Garment } from '../game/levels';
import { ASPETTI, creaAspetto, sagomeSpeciali, type Figura } from './aspetti';
import { creaEroe, creaOmbraEroe, vestitiInVolo, type HeroAsset } from './eroe';
import { SLOT as S } from './charMaterial';
import { greyOste, greyTourist, sagomaComune, type CharAsset } from './greybox';
import { PrimBuilder } from './prim';
import { defaultRest } from './rig';

export type PropId = 'trolley' | 'carrello' | 'stick' | 'phone' | 'ombrello' | 'piccione' | 'panino' | 'banchino' | 'filo' | 'masso' | 'punte';

export interface CastAssets {
  /** i tipi di turista e i personaggi speciali */
  tourists: Record<Figura, CharAsset>;
  /** una sagoma sola per tutti: chi è lontanissimo e tutte le ombre. I personaggi speciali hanno la loro. */
  sagoma: THREE.BufferGeometry;
  sagomaSpeciali: THREE.BufferGeometry;
  hero: HeroAsset;
  /** la stessa sagoma con pochi triangoli, per l'ombra */
  heroOmbra: HeroAsset;
  oste: CharAsset;
  /** oggetti rigidi, legati all'osso 0 */
  props: Partial<Record<PropId, THREE.BufferGeometry>>;
  /** vestiti in volo, centrati nell'origine */
  flying: Record<Garment, THREE.BufferGeometry>;
}

const prim = (f: (p: PrimBuilder) => void): THREE.BufferGeometry => {
  const p = new PrimBuilder();
  f(p);
  return p.build();
};

/** Il filo dei panni: ossa 0 e 1 = pali, 2 = dove pende il vestito da prendere, 3 e 4 = i panni degli altri. */
export const FILO = { alto: 2.5, pali: 2.85 };
function filo(): THREE.BufferGeometry {
  return prim((p) => {
    const H = FILO.alto;
    for (const b of [0, 1]) {
      p.cyl(b, S.accA, [0, H / 2, 0], 0.034, 0.028, H, 8).cyl(b, S.accB, [0, 0.05, 0], 0.2, 0.15, 0.1, 12).ball(b, S.accA, [0, H, 0], 0.045, 8);
    }
    p.fune(S.white, 0, [0, H - 0.04, 0], 3, [0, 0, 0], 0.013).fune(S.white, 3, [0, 0, 0], 2, [0, 0, 0], 0.013);
    p.fune(S.white, 2, [0, 0, 0], 4, [0, 0, 0], 0.013).fune(S.white, 4, [0, 0, 0], 1, [0, H - 0.04, 0], 0.013);
    // mollette sul vestito buono
    for (const x of [-0.13, 0.13]) p.box(2, S.accC, [x, -0.015, 0], [0.022, 0.085, 0.034]);
    // asciugamano a righe da una parte, calzini spaiati dall'altra
    p.box(3, S.top, [0, -0.27, 0], [0.4, 0.52, 0.018]);
    for (const x of [-0.17, 0.17]) p.box(3, S.accC, [x, -0.01, 0], [0.02, 0.07, 0.03]);
    for (const [x, c, l] of [[-0.12, S.accD, 0.26], [0.1, S.bottom, 0.32]]) {
      p.box(4, c, [x, -l / 2, 0], [0.085, l, 0.03]).box(4, c, [x, -l, 0.05], [0.085, 0.075, 0.13]).box(4, S.accC, [x, -0.005, 0], [0.02, 0.07, 0.036]);
    }
  });
}

export function greyProps(): Partial<Record<PropId, THREE.BufferGeometry>> {
  return {
    filo: filo(),
    // il masso di avari e prodighi: una pietra irregolare, più scura nelle rientranze
    masso: prim((p) => {
      const g = new THREE.SphereGeometry(1, 22, 14), q = g.getAttribute('position') as THREE.BufferAttribute, v = new THREE.Vector3();
      for (let i = 0; i < q.count; i++) {
        v.fromBufferAttribute(q, i).normalize();
        const n = Math.sin(v.x * 3.1 + 1.3) * Math.sin(v.y * 3.7 + 0.4) * Math.sin(v.z * 3.3 + 2.1) + 0.5 * Math.sin(v.x * 7.3 + v.y * 5.1) * Math.sin(v.z * 6.7 + 0.8);
        v.multiplyScalar(0.95 + 0.15 * n);
        q.setXYZ(i, v.x, v.y, v.z);
      }
      g.computeVertexNormals();
      p.add(g, new THREE.Matrix4(), 0, S.accC);
    }),
    // spuntoni di ghiaccio di Cocito: escono tutti insieme
    punte: prim((p) => {
      for (const [x, z, h, r, a, b] of [[0, 0, 1.45, 0.17, 0.04, 0.05], [0.22, 0.05, 1.0, 0.13, 0.02, -0.28], [-0.23, 0.03, 1.12, 0.13, 0.05, 0.26], [0.07, 0.2, 0.72, 0.11, 0.3, -0.08], [-0.09, -0.19, 0.8, 0.11, -0.28, 0.1], [0.3, -0.12, 0.55, 0.09, -0.2, -0.4], [-0.31, -0.1, 0.6, 0.09, -0.18, 0.42]]) {
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(a, 0, b)), su = new THREE.Vector3(0, h, 0).applyQuaternion(q);
        p.tube(0, S.metal, [x, -0.05, z], [x + su.x * 0.72, su.y * 0.72, z + su.z * 0.72], r, r * 0.52, 6).tube(0, S.white, [x + su.x * 0.7, su.y * 0.7, z + su.z * 0.7], [x + su.x, su.y, z + su.z], r * 0.54, 0.004, 6);
      }
    }),
    trolley: prim((p) => {
      p.box(0, S.accA, [0, 0.42, 0], [0.38, 0.6, 0.25]).box(0, S.accB, [0, 0.42, 0.13], [0.3, 0.5, 0.02]);
      p.tube(0, S.metal, [-0.12, 0.7, -0.1], [-0.12, 1.02, -0.2], 0.012).tube(0, S.metal, [0.12, 0.7, -0.1], [0.12, 1.02, -0.2], 0.012).tube(0, S.black, [-0.12, 1.02, -0.2], [0.12, 1.02, -0.2], 0.018);
      p.ball(0, S.black, [-0.14, 0.06, 0], 0.055).ball(0, S.black, [0.14, 0.06, 0], 0.055);
    }),
    // il carrellino della nonna: scozzese, coi porri che spuntano
    carrello: prim((p) => {
      p.box(0, S.bottom, [0, 0.45, 0], [0.4, 0.62, 0.28]).box(0, S.black, [0, 0.775, -0.01], [0.42, 0.045, 0.3]).box(0, S.accA, [0, 0.36, 0.15], [0.26, 0.24, 0.03]);
      for (const s of [1, -1]) p.cyl(0, S.black, [s * 0.2, 0.095, -0.05], 0.095, 0.095, 0.04, 12, [0, 0, Math.PI / 2]).cyl(0, S.metal, [s * 0.2, 0.095, -0.05], 0.04, 0.04, 0.046, 7, [0, 0, Math.PI / 2]).tube(0, S.metal, [s * 0.13, 0.72, -0.14], [s * 0.1, 1.02, -0.2], 0.014, 0.014, 5);
      p.tube(0, S.black, [-0.11, 1.02, -0.2], [0.11, 1.02, -0.2], 0.022, 0.022, 6);
      for (const [x, z, a] of [[-0.1, 0.02, 0.12], [-0.03, 0.06, -0.05], [0.04, 0.0, 0.03]]) p.tube(0, S.white, [x, 0.75, z], [x + a * 0.4, 0.93, z], 0.026, 0.024, 6).tube(0, S.vivo, [x + a * 0.4, 0.95, z], [x + a, 1.16, z + 0.03], 0.03, 0.045, 6);
      p.tube(0, S.accC, [0.12, 0.72, 0.05], [0.2, 1.08, 0.09], 0.042, 0.036, 7);
    }),
    stick: prim((p) => p.tube(0, S.metal, [0, 0, 0], [0, 0, 1], 0.014, 0.011)),
    phone: prim((p) => p.box(0, S.black, [0, 0, 0], [0.17, 0.09, 0.018]).box(0, S.accB, [0, 0, -0.012], [0.15, 0.075, 0.004])),
    ombrello: prim((p) => {
      p.tube(0, S.metal, [0, -0.1, 0], [0, 0.75, 0], 0.012);
      p.cyl(0, S.accA, [0, 0.7, 0], 0.42, 0.02, 0.2, 10);
    }),
    piccione: prim((p) => {
      p.ball(0, S.metal, [0, 0.12, 0], [0.07, 0.075, 0.12]).ball(0, S.accA, [0, 0.21, 0.09], 0.045).ball(0, S.black, [0, 0.205, 0.145], [0.012, 0.01, 0.025]);
      p.ball(0, S.mouth, [0.02, 0.03, 0.03], 0.012).ball(0, S.mouth, [-0.02, 0.03, 0.03], 0.012);
    }),
    panino: prim((p) => {
      // semelle, lampredotto che straborda e salsa verde
      p.ball(0, S.accB, [0, 0.043, 0], [0.128, 0.062, 0.105], 18).ball(0, S.accB, [0, -0.042, 0], [0.124, 0.04, 0.102], 18);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        p.ball(0, S.accA, [Math.cos(a) * 0.098, Math.sin(a * 3) * 0.006 - 0.004, Math.sin(a) * 0.08], [0.036, 0.019, 0.034], 8);
        if (i % 2) p.ball(0, S.accC, [Math.cos(a + 0.3) * 0.104, 0.016, Math.sin(a + 0.3) * 0.085], [0.028, 0.01, 0.026], 7);
      }
      p.ball(0, S.accA, [0, 0, 0], [0.1, 0.022, 0.085]);
    }),
  };
}

/** `finezza` dei personaggi visti da vicino. */
export function greyCast(finezza = 1): CastAssets {
  const tourists = {} as Record<Figura, CharAsset>;
  for (const k of KINDS) tourists[k] = { ...greyTourist(k, finezza), lontano: greyTourist(k, 0.55).geo };
  for (const a of ASPETTI) tourists[a] = { geo: creaAspetto(a, finezza), lontano: creaAspetto(a, 0.55), rest: defaultRest() };
  return { tourists, sagoma: sagomaComune(), sagomaSpeciali: sagomaComune(sagomeSpeciali), hero: creaEroe(), heroOmbra: creaOmbraEroe(), oste: greyOste(), props: greyProps(), flying: vestitiInVolo() };
}
export { GARMENTS };
