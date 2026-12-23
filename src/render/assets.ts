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

export function greyProps(): Partial<Record<PropId, THREE.BufferGeometry>> {
  return {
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
      p.ball(0, S.accB, [0, 0.03, 0], [0.095, 0.055, 0.095]).ball(0, S.accA, [0, 0, 0], [0.1, 0.022, 0.1]).ball(0, S.accB, [0, -0.025, 0], [0.093, 0.035, 0.093]);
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
