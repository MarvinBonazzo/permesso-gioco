/** Città: prototipo a scatole finché non ci sono i modelli. */
import * as THREE from 'three';
import type { City } from './cityApi';
import type { WorldId } from './path';
import { greyLungarno, greyServi } from './greyworld';

export async function createCity(_r: THREE.WebGLRenderer, progress: (k: number) => void): Promise<City> {
  const group = new THREE.Group();
  const a = greyServi();
  const b = greyLungarno();
  b.visible = false;
  group.add(a, b);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
  sun.position.set(-20, 45, 30);
  group.add(sun, new THREE.HemisphereLight(0xcfe3ff, 0x9a8870, 1.6));
  progress(1);
  return {
    group,
    sunAt: () => 1,
    show(w: WorldId) {
      a.visible = w === 'servi';
      b.visible = w === 'lungarno';
    },
    update() {},
    ready: () => true,
  };
}
