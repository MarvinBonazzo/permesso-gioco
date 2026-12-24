/** Ponte Vecchio al tramonto: botteghe vere ai due lati, il Corridoio sopra, la terrazza del Cellini a metà e, di là d'Arno, lo slargo con le lampadine. */
import * as THREE from 'three';
import { creaCielo, FOSCHIA_SERA, matCotto, matFoto, matKit, matRiva, matTerra, type Cielo, type TintaTerra } from './cityMat';
import { MappaSole, type Magazzino } from './cityLoad';
import { creaFacciate, fisso, type DatiFacciata, type Luogo } from './facciate';
import { Acqua } from './acqua';

type Mappa = { x0: number; z0: number; passo: number; w: number; h: number; d: string };
interface Dati {
  scala: number;
  S: [number, number, number];
  terra?: TintaTerra;
  /** colore dell'intonaco delle facciate d'Oltrarno */
  muri: Record<string, number[]>;
  facciate: DatiFacciata[];
  sole: Mappa;
  sole2: Mappa;
}

export interface Ponte extends Luogo {
  acqua: Acqua;
  cielo: Cielo;
}

/** passato il ponte acqua e rive non si vedono più (prima sì: le case dell'altra riva spuntano sopra ai tetti fin dall'inizio) */
const FIUME_A = -176, SPECCHIO_DA = -58, SPECCHIO_A = -160;
/** il sole basso: colore sulle facciate, giro del cielo */
const SOLE = new THREE.Color(4.1, 2.95, 1.95), GIRO = 0.44;

export async function creaPonte(m: Magazzino, r: THREE.WebGLRenderer): Promise<Ponte> {
  const [d, geo, geoS] = await Promise.all([m.json<Dati>('ponte/dati.json'), m.modelli('ponte/modelli.glb'), m.modelli('servi/modelli.glb')]);
  const tipi = [...new Set(d.facciate.map((f) => f.k))], case_ = tipi.filter((k) => k[0] === 's');
  const [luceF, luceS, strada, botteghe, muri, rive, riva, banchino, volta, ...foto] = await Promise.all([
    m.tex('ponte/luce_f'), m.tex('ponte/luce_s'), m.tex('servi/strada', true), m.tex('ponte/botteghe'), m.tex('ponte/muri'), m.tex('ponte/rive'), m.tex('lungarno/riva'), m.tex('uffizi/banchino'), m.foto('cielo_sera.webp'),
    ...case_.map((k) => m.tex(`servi/f_${k.slice(1)}`)),
  ]);
  const g = new THREE.Group();
  const S = new THREE.Vector3(...d.S);
  for (const k of tipi) {
    const i = case_.indexOf(k);
    fisso(g, i < 0
      ? creaFacciate(k, geo[`f_${k}`], botteghe, luceF, d.scala, S, [0.3, 0.2, 0.12], d.facciate, { sole: SOLE, tutto: true })
      : creaFacciate(k, geoS[`f_${k.slice(1)}`], foto[i], luceF, d.scala, S, d.muri[k], d.facciate, { sole: SOLE }));
  }
  fisso(g, new THREE.Mesh(geo.strada, matTerra(strada, luceS, d.scala, S, d.terra, 0.3)));
  fisso(g, new THREE.Mesh(geo.muri, matCotto(muri, luceF, d.scala)));
  fisso(g, new THREE.Mesh(geo.kit, matKit(botteghe, d.scala)));
  fisso(g, new THREE.Mesh(geo.kim, matKit(muri, d.scala)));
  fisso(g, new THREE.Mesh(geo.banco, matKit(banchino, d.scala)));

  // pietra sotto alle soglie: larga in Oltrarno, stretta sul ponte per non coprire il fiume
  const lastra = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([[31, -341, -451], [6.5, 131, -341]].flatMap(([x, a, b]) => [-x, -0.06, a, x, -0.06, a, x, -0.06, b, -x, -0.06, a, x, -0.06, b, -x, -0.06, b]), 3));
  const sotto = new THREE.Mesh(lastra, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.16, 0.13, 0.1) }));
  sotto.renderOrder = 1;
  fisso(g, sotto);

  // il fiume: rive, Ponte Santa Trinita e acqua
  const mr = matRiva(rive, new THREE.Color(2.3, 1.95, 1.5)), mt = matFoto(muri, new THREE.Color(2.2, 1.95, 1.75), 0.06), me = matRiva(riva, new THREE.Color(1.75, 1.28, 0.92));
  const fiume = new THREE.Group();
  const rivaMesh = (): THREE.Mesh[] => [new THREE.Mesh(geo.rive, mr), new THREE.Mesh(geo.trinita, mt), new THREE.Mesh(geo.riva, me)];
  for (const o of rivaMesh()) fisso(fiume, o);
  const acqua = new Acqua(r, -430, 232, -168.6, -70.4, { corpo: new THREE.Color(0.12, 0.105, 0.07), sole: S, bagliore: new THREE.Color(1, 0.7, 0.4), cielo: new THREE.Color(1.0, 0.78, 0.62) });
  fiume.add(acqua.mesh);
  // foschia bassa dietro alle rive: fra una casa e l'altra non deve spuntare il cielo sotto all'orizzonte
  const velo = new THREE.Mesh(new THREE.CylinderGeometry(470, 470, 122, 40, 1, true).translate(0, -60, -120), new THREE.MeshBasicMaterial({ color: FOSCHIA_SERA, side: THREE.BackSide }));
  velo.frustumCulled = false;
  velo.renderOrder = 1;
  fisso(fiume, velo);
  g.add(fiume);
  const specchiati = rivaMesh();
  for (const o of specchiati) o.frustumCulled = false;
  acqua.specchia(...specchiati);
  const cielo = creaCielo(volta), riflesso = creaCielo(volta, 1.5);
  cielo.gira(GIRO);
  riflesso.gira(GIRO);
  acqua.cielo(riflesso.mesh);
  g.add(cielo.mesh);

  const s1 = new MappaSole(d.sole), s2 = new MappaSole(d.sole2);
  return {
    group: g, S, acqua, cielo,
    // il sole passa solo dove il ponte si apre e all'incrocio dopo il ponte
    sole: (x, z) => (z > -200 ? s1 : s2).at(x, z),
    libero: (x, z) => !(z < -114 && z > -122 && x > 6.2 && x < 11.2),
    update(_dt, _t, _s, cam) {
      const z = cam.position.z;
      fiume.visible = z > FIUME_A;
      if (z < SPECCHIO_DA && z > SPECCHIO_A) acqua.aggiorna(cam, g);
    },
  };
}
