/** Via dei Servi con la Cupola in fondo. */
import * as THREE from 'three';
import { matFoto, matKit, matTerra, type TintaTerra } from './cityMat';
import { creaFacciate, fisso, type DatiFacciata, type Luogo } from './facciate';
import { MappaSole, type Magazzino } from './cityLoad';

interface Dati {
  scala: number;
  S: [number, number, number];
  terra?: TintaTerra;
  facciate: DatiFacciata[];
  muri: Record<string, number[]>;
  sole: { x0: number; z0: number; passo: number; w: number; h: number; d: string };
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
  const palazzi = tipi.map((k, i) => creaFacciate(k, geo[`f_${k}`], facce[i], luceF, d.scala, S, d.muri[k], d.facciate));
  for (const p of palazzi) fisso(g, p);
  fisso(g, new THREE.Mesh(geo.strada, matTerra(strada, luceS, d.scala, S, d.terra)));
  fisso(g, new THREE.Mesh(geo.kit, matKit(kit, d.scala)));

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
  fisso(g, fondo);

  const sole = new MappaSole(d.sole);
  return {
    group: g, S, sole: (x, z) => sole.at(x, z),
    passaggio(solo) {
      // dal sottopasso si vedono solo volta, pavimento e facciata con l'arco
      palazzi.forEach((p, i) => { p.visible = !solo || tipi[i] === 'volta'; });
      cattedrale.visible = fondo.visible = !solo;
    },
    update(_dt, _t, s, cam) {
      const vert = THREE.MathUtils.smoothstep(cam.aspect, 0.6, 1.35);
      const k = Math.min(1, Math.max(0, s / 264));
      const D = THREE.MathUtils.lerp(THREE.MathUtils.lerp(300, 372, vert), THREE.MathUtils.lerp(215, 305, vert), k);
      cattedrale.position.set(-1.2, 0, Math.min(cam.position.z - D, -372));
    },
  };
}
