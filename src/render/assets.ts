/** Raccoglie i modelli dei personaggi e degli oggetti: provvisori finché non arrivano quelli di Blender. */
import * as THREE from 'three';
import { KINDS, type Kind } from '../game/course';
import { GARMENTS, type Garment } from '../game/levels';
import { SLOT as S } from './charMaterial';
import { greyHero, greyOste, greyTourist, type CharAsset, type HeroAsset } from './greybox';
import { PrimBuilder } from './prim';

export type PropId = 'trolley' | 'stick' | 'phone' | 'ombrello' | 'piccione' | 'panino' | 'banchino' | 'filo';

export interface CastAssets {
  tourists: Record<Kind, CharAsset>;
  hero: HeroAsset;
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
    trolley: prim((p) => {
      p.box(0, S.accA, [0, 0.42, 0], [0.38, 0.6, 0.25]).box(0, S.accB, [0, 0.42, 0.13], [0.3, 0.5, 0.02]);
      p.tube(0, S.metal, [-0.12, 0.7, -0.1], [-0.12, 1.02, -0.2], 0.012).tube(0, S.metal, [0.12, 0.7, -0.1], [0.12, 1.02, -0.2], 0.012).tube(0, S.black, [-0.12, 1.02, -0.2], [0.12, 1.02, -0.2], 0.018);
      p.ball(0, S.black, [-0.14, 0.06, 0], 0.055).ball(0, S.black, [0.14, 0.06, 0], 0.055);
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

export function greyFlying(): Record<Garment, THREE.BufferGeometry> {
  const q = (e: [number, number, number]): THREE.Quaternion => new THREE.Quaternion().setFromEuler(new THREE.Euler(...e));
  return {
    sciarpa: prim((p) => p.add(new THREE.TorusGeometry(0.15, 0.05, 10, 20), new THREE.Matrix4().compose(new THREE.Vector3(), q([1.3, 0, 0]), new THREE.Vector3(1, 1, 1)), 0, S.accA).box(0, S.accA, [0.1, -0.16, 0.05], [0.09, 0.3, 0.025])),
    giacca: prim((p) => p.box(0, S.accB, [0, 0, 0], [0.42, 0.44, 0.1]).tube(0, S.accB, [0.2, 0.16, 0], [0.42, -0.08, 0], 0.065).tube(0, S.accB, [-0.2, 0.16, 0], [-0.42, -0.08, 0], 0.065)),
    camicia: prim((p) => p.box(0, S.top, [0, 0, 0], [0.4, 0.42, 0.07]).tube(0, S.top, [0.2, 0.15, 0], [0.38, 0, 0], 0.06).tube(0, S.top, [-0.2, 0.15, 0], [-0.38, 0, 0], 0.06)),
    scarpe: prim((p) => p.ball(0, S.shoes, [0.09, 0, 0.03], [0.065, 0.06, 0.14]).ball(0, S.shoes, [-0.09, 0.02, 0], [0.065, 0.06, 0.14])),
    pantaloni: prim((p) => p.tube(0, S.bottom, [0.09, 0.15, 0], [0.13, -0.3, 0], 0.09, 0.075).tube(0, S.bottom, [-0.09, 0.15, 0], [-0.13, -0.3, 0], 0.09, 0.075).box(0, S.bottom, [0, 0.18, 0], [0.32, 0.12, 0.17])),
    mutande: prim((p) => p.ball(0, S.white, [0, 0, 0], [0.19, 0.12, 0.15]).cyl(0, S.accD, [0, 0.09, 0], 0.17, 0.165, 0.025, 18)),
  };
}

export function greyCast(): CastAssets {
  const tourists = {} as Record<Kind, CharAsset>;
  for (const k of KINDS) tourists[k] = { ...greyTourist(k), lontano: greyTourist(k, 0.55).geo };
  return { tourists, hero: greyHero(), oste: greyOste(), props: greyProps(), flying: greyFlying() };
}
export { GARMENTS };
