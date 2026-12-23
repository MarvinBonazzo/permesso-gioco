/** Via dei Servi con la Cupola in fondo. */
import * as THREE from 'three';
import { matFacciata, matFoto, matKit, matTerra } from './cityMat';
import { MappaSole, type Magazzino } from './cityLoad';

interface Dati {
  scala: number;
  S: [number, number, number];
  facciate: { k: string; O: number[]; U: number[]; N: number[]; s: [number, number]; lm: number[]; t: number[] }[];
  muri: Record<string, number[]>;
  dim: Record<string, [number, number]>;
  sole: { x0: number; z0: number; passo: number; w: number; h: number; d: string };
}

export interface Luogo {
  group: THREE.Group;
  sole: (x: number, z: number) => number;
  S: THREE.Vector3;
  update: (dt: number, time: number, s: number, cam: THREE.PerspectiveCamera) => void;
}

export async function creaServi(m: Magazzino): Promise<Luogo> {
  const [d, geo] = await Promise.all([m.json<Dati>('servi/dati.json'), m.modelli('servi/modelli.glb')]);
  const tipi = Object.keys(d.muri);
  const [luceF, luceS, strada, kit, duomo, ...facce] = await Promise.all([
    m.tex('servi/luce_f'), m.tex('servi/luce_s'), m.tex('servi/strada', true), m.tex('servi/kit'), m.tex('servi/duomo'),
    ...tipi.map((k) => m.tex(`servi/f_${k}`)),
  ]);
  const g = new THREE.Group();
  const S = new THREE.Vector3(...d.S);
  const fisso = (o: THREE.Object3D): void => { o.matrixAutoUpdate = false; o.updateMatrix(); g.add(o); };

  tipi.forEach((k, i) => {
    const el = d.facciate.filter((f) => f.k === k);
    const b = geo[`f_${k}`];
    const mesh = new THREE.InstancedMesh(b, matFacciata(facce[i], luceF, d.scala, S, d.muri[k]), el.length);
    const luce = new Float32Array(el.length * 4), tinta = new Float32Array(el.length * 3), nor = new Float32Array(el.length * 3);
    const M = new THREE.Matrix4();
    el.forEach((f, j) => {
      M.set(f.U[0] * f.s[0], 0, f.N[0], f.O[0], 0, f.s[1], 0, f.O[1], f.U[2] * f.s[0], 0, f.N[2], f.O[2], 0, 0, 0, 1);
      mesh.setMatrixAt(j, M);
      luce.set(f.lm, j * 4); tinta.set(f.t, j * 3); nor.set(f.N, j * 3);
    });
    b.setAttribute('aLuce', new THREE.InstancedBufferAttribute(luce, 4));
    b.setAttribute('aTinta', new THREE.InstancedBufferAttribute(tinta, 3));
    b.setAttribute('aN', new THREE.InstancedBufferAttribute(nor, 3));
    mesh.frustumCulled = false;
    fisso(mesh);
  });
  fisso(new THREE.Mesh(geo.strada, matTerra(strada, luceS, d.scala, S)));
  fisso(new THREE.Mesh(geo.kit, matKit(kit, d.scala)));

  // il Duomo sta lontano: si muove con chi corre, così cresce piano come dal vero
  const cattedrale = new THREE.Group();
  const forza = new THREE.Color(2.7, 2.45, 2.1);
  const cupola = new THREE.Mesh(geo.d_cupola, matFoto(duomo, forza, 0.07));
  const davanti = matFoto(duomo, forza, 0.05);
  const tribuna = new THREE.Mesh(geo.d_tribuna, davanti);
  const ali = new THREE.Mesh(geo.d_ala, davanti);
  tribuna.position.z = 36; ali.position.z = 30;
  cattedrale.add(cupola, tribuna, ali);
  g.add(cattedrale);
  // terra oltre la fine della via
  const fondo = new THREE.Mesh(new THREE.PlaneGeometry(60, 420).rotateX(-Math.PI / 2).translate(0, -0.02, -545), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.19, 0.18) }));
  fisso(fondo);

  const sole = new MappaSole(d.sole);
  return {
    group: g, S, sole: (x, z) => sole.at(x, z),
    update(_dt, _t, s, cam) {
      const vert = THREE.MathUtils.smoothstep(cam.aspect, 0.6, 1.35);
      const k = Math.min(1, Math.max(0, s / 264));
      const D = THREE.MathUtils.lerp(THREE.MathUtils.lerp(300, 372, vert), THREE.MathUtils.lerp(215, 305, vert), k);
      cattedrale.position.set(-1.2, 0, Math.min(cam.position.z - D, -372));
    },
  };
}
