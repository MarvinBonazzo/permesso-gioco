/** Città provvisoria a scatole, per giocare prima dell'arrivo dei modelli. */
import * as THREE from 'three';
import { Rng } from '../game/rng';

export function greyServi(): THREE.Group {
  const g = new THREE.Group();
  const r = new Rng(5);
  const mat = (c: number): THREE.Material => new THREE.MeshLambertMaterial({ color: c });
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));
    m.position.set(x, y, z);
    g.add(m);
  };
  box(9.6, 0.1, 430, 0, -0.05, -190, 0x9b958a);
  const cols = [0xe3b768, 0xe8d3a0, 0xd9a35a, 0xefe2c2, 0xcf9a62];
  for (const s of [-1, 1]) {
    for (let z = 18; z > -400;) {
      const w = r.range(11, 19);
      const h = r.range(13, 18);
      if (!(s === -1 && z - w < -262 && z > -275)) {
        box(9, h, w - 0.1, s * (4.75 + 4.5), h / 2, z - w / 2, r.pick(cols));
        box(10.6, 0.35, w, s * (4.75 + 4.2), h + 0.1, z - w / 2, 0x5b3a26);
      }
      z -= w;
    }
  }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(26, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xb5532f));
  dome.scale.y = 1.3;
  dome.position.set(0, 55, -500);
  g.add(dome);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(27, 27, 55, 8), mat(0xf0ebdf));
  drum.position.set(0, 27, -500);
  g.add(drum);
  return g;
}

export function greyLungarno(): THREE.Group {
  const g = new THREE.Group();
  const r = new Rng(9);
  const mat = (c: number): THREE.Material => new THREE.MeshLambertMaterial({ color: c });
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));
    m.position.set(x, y, z);
    g.add(m);
  };
  box(420, 0.1, 12.6, 90, -0.05, 6.3, 0x9b958a);
  box(420, 1.05, 0.45, 90, 0.5, 12.75, 0xb8a988);
  box(500, 0.1, 100, 90, -7, 63, 0x5c7a62);
  for (let x = -75; x < 270;) {
    const w = r.range(14, 24);
    if (x > 9 || x + w < -9) box(w - 0.2, r.range(14, 20), 10, x + w / 2, 8, -5.2, r.pick([0xe3b768, 0xe8d3a0, 0xefe2c2]));
    x += w;
  }
  for (let x = -110; x < 290;) {
    const w = r.range(12, 22);
    box(w - 0.2, r.range(12, 20), 10, x + w / 2, 6, 118, r.pick([0xd9a35a, 0xe8d3a0, 0xcf9a62]));
    x += w;
  }
  box(14, 12, 100, -84, 4, 62, 0xdeb56a);
  box(14, 2, 100, 250, 0, 62, 0xd0c6b2);
  return g;
}
