/** Facciate vere ripetute con istanze: un tipo = una foto raddrizzata e il suo rilievo. */
import * as THREE from 'three';
import { matFacciata, matPieno, type OpzFacciata } from './cityMat';

export interface DatiFacciata { k: string; O: number[]; U: number[]; N: number[]; s: [number, number]; lm: number[]; t: number[] }

export interface Luogo {
  group: THREE.Group;
  /** luce del sole a terra, 0..1 */
  sole: (x: number, z: number) => number;
  S: THREE.Vector3;
  update: (dt: number, time: number, s: number, cam: THREE.PerspectiveCamera) => void;
  /** vero = si vede solo dal sottopasso: resta il minimo indispensabile; `oltre` = ci si guarda dentro dall'altra via */
  passaggio?: (solo: boolean, oltre?: boolean) => void;
  /** la folla della sconfitta accorre attorno a un punto: butta giù quello che trova */
  folla?: (x: number, z: number, k: number) => void;
  /** si può stare in piedi qui? (cavalletti, ombrelloni, statue) */
  libero?: (x: number, z: number) => boolean;
}

/** Una maglia a istanze per ogni tipo di facciata presente nell'elenco. */
export function creaFacciate(k: string, base: THREE.BufferGeometry, foto: THREE.Texture, luce: THREE.Texture, scala: number, S: THREE.Vector3, muro: number[], elenco: DatiFacciata[], opz?: OpzFacciata): THREE.InstancedMesh {
  const el = elenco.filter((f) => f.k === k);
  // le coordinate si condividono fra i luoghi, solo le istanze sono nuove
  const b = new THREE.BufferGeometry();
  for (const n of ['position', 'normal', 'uv', 'uv1']) b.setAttribute(n, base.getAttribute(n));
  b.setIndex(base.getIndex());
  const mesh = new THREE.InstancedMesh(b, matFacciata(foto, luce, scala, S, muro, opz), el.length);
  const rett = new Float32Array(el.length * 4), tinta = new Float32Array(el.length * 3), nor = new Float32Array(el.length * 3);
  const M = new THREE.Matrix4();
  el.forEach((f, j) => {
    M.set(f.U[0] * f.s[0], 0, f.N[0], f.O[0], 0, f.s[1], 0, f.O[1], f.U[2] * f.s[0], 0, f.N[2], f.O[2], 0, 0, 0, 1);
    mesh.setMatrixAt(j, M);
    rett.set(f.lm, j * 4); tinta.set(f.t, j * 3); nor.set(f.N, j * 3);
  });
  b.setAttribute('aLuce', new THREE.InstancedBufferAttribute(rett, 4));
  b.setAttribute('aTinta', new THREE.InstancedBufferAttribute(tinta, 3));
  b.setAttribute('aN', new THREE.InstancedBufferAttribute(nor, 3));
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Fodera: un muro cieco dietro a ogni facciata, più in dentro della finestra più profonda. Dove due case si toccano
 * resta sempre scoperto qualche pixel, e col cielo dietro luccicava mentre si corre.
 */
export function fodera(elenco: DatiFacciata[], base: (k: string) => THREE.BufferGeometry): THREE.Mesh {
  const p: number[] = [];
  for (const f of elenco) {
    const g = base(f.k);
    if (!g.boundingBox) g.computeBoundingBox();
    const { min, max } = g.boundingBox!, dentro = min.z - 0.04;
    const v = (x: number, y: number): number[] => [0, 1, 2].map((i) => f.O[i] + f.U[i] * f.s[0] * x + (i === 1 ? f.s[1] * y : 0) + f.N[i] * dentro);
    const a = v(min.x, min.y - 0.05), b = v(max.x, min.y - 0.05), c = v(max.x, max.y - 0.15), d = v(min.x, max.y - 0.15);
    // si vede solo da davanti, come la facciata: da dietro coprirebbe quello che c'è oltre
    const dritta = f.N[0] * -f.U[2] + f.N[2] * f.U[0] > 0;
    p.push(...a, ...(dritta ? [...b, ...c] : [...c, ...b]), ...a, ...(dritta ? [...c, ...d] : [...d, ...c]));
  }
  const m = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), matPieno(new THREE.Color(0.2, 0.17, 0.13)));
  m.renderOrder = 1; // dopo le facciate: quello che è coperto non costa niente
  return m;
}

/**
 * Riordina i triangoli mettendo per primi quelli scelti, e dice quanti indici occupano: con `setDrawRange` si può poi
 * disegnare solo quella parte, senza un oggetto in più.
 */
export function primaQuesti(g: THREE.BufferGeometry, scelto: (tre: THREE.Vector3[]) => boolean): number {
  const p = g.getAttribute('position'), v = g.index!, vecchi = v.array.slice(), dopo: number[] = [];
  const tre = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let n = 0;
  for (let t = 0; t < vecchi.length; t += 3) {
    tre.forEach((q, k) => q.fromBufferAttribute(p, vecchi[t + k]));
    if (scelto(tre)) for (let k = 0; k < 3; k++) v.setX(n++, vecchi[t + k]);
    else dopo.push(vecchi[t], vecchi[t + 1], vecchi[t + 2]);
  }
  dopo.forEach((i, k) => v.setX(n + k, i));
  v.needsUpdate = true;
  return n;
}

/** Aggiunge un oggetto fermo: la matrice si calcola una volta sola. */
export function fisso(g: THREE.Group, o: THREE.Object3D): void {
  o.matrixAutoUpdate = false;
  o.updateMatrix();
  g.add(o);
}
