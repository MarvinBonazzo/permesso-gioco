/** Via dei Servi con la Cupola in fondo. */
import * as THREE from 'three';
import { matFoto, matKit, matTerra, type TintaTerra } from './cityMat';
import { creaFacciate, fisso, fodera, primaQuesti, type DatiFacciata, type Luogo } from './facciate';
import { MappaSole, type Magazzino } from './cityLoad';

interface Dati {
  scala: number;
  S: [number, number, number];
  terra?: TintaTerra;
  facciate: DatiFacciata[];
  muri: Record<string, number[]>;
  sole: { x0: number; z0: number; passo: number; w: number; h: number; d: string };
}

/** dove comincia la volta del sottopasso, e la sua mezzeria */
const BOTTE = { x: -5.25, z: -268.2 };

/** Le traverse finiscono contro una casa: senza, quando la camera si volta il cielo arriverebbe fino a terra. [tipo, larghezza, x, z] */
const CHIUSURE: [string, number, number, number][] = [['34', 9.02, -27.2, -87.5], ['26', 8.48, 22.4, -87.5], ['22', 9.73, -21, -179.5], ['28', 9.27, 26, -179.5]];
/** una facciata uguale a una della via, con la sua stessa luce, girata verso l'incrocio */
function chiudi(tutte: DatiFacciata[]): DatiFacciata[] {
  return CHIUSURE.flatMap(([k, w, x, z]) => {
    const f = tutte.find((q) => q.k === k && q.N[0] * x < 0 && q.U[2] < 0);
    return f ? [{ ...f, O: [x, 0, z + w / 2], s: [1, f.s[1]] as [number, number] }] : [];
  });
}

/** Le testate dei marciapiedi agli incroci erano marroni come i portali, e in ombra quasi nere: qui prendono il grigio della pietra che hanno sopra. */
function schiarisciTestate(kit: THREE.BufferGeometry): void {
  const P = kit.getAttribute('position'), C = kit.getAttribute('color'), max = (v: number, t: number): number => Math.min(1, Math.max(0.42, v) * t);
  for (let i = 0; i < P.count; i++) {
    const x = Math.abs(P.getX(i)), z = P.getZ(i);
    if (P.getY(i) > 0.14 || x > 4.77 || x < 2.5 || ![-90.987, -182.987].some((q) => Math.abs(z - q) < 0.004)) continue;
    C.setXYZ(i, max(C.getX(i), 0.96), max(C.getY(i), 1.08), max(C.getZ(i), 1.3));
  }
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
  const case_ = [...d.facciate, ...chiudi(d.facciate)];
  const palazzi = tipi.map((k, i) => creaFacciate(k, geo[`f_${k}`], facce[i], luceF, d.scala, S, d.muri[k], case_));
  const dietro = fodera(case_.filter((f) => f.k !== 'volta'), (k) => geo[`f_${k}`]);
  for (const p of [...palazzi, dietro]) fisso(g, p);
  fisso(g, new THREE.Mesh(geo.strada, matTerra(strada, luceS, d.scala, S, d.terra)));
  schiarisciTestate(geo.kit);
  fisso(g, new THREE.Mesh(geo.kit, matKit(kit, d.scala)));
  // il sottopasso (blender/servi.py, `botte`): dal Lungarno si vede solo quello, il resto della via coprirebbe le case
  const volta = primaQuesti(geo.kit, (tre) => tre.every((q) => q.x < BOTTE.x + 0.02 && Math.abs(q.z - BOTTE.z) < 2.75 && q.y < 5.4));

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
  // terra oltre la fine della via, e sotto al lastricato: dove due pezzi non si toccano si vede pietra, non cielo
  const fondo = new THREE.Mesh(new THREE.PlaneGeometry(60, 820).rotateX(-Math.PI / 2).translate(0, -0.06, -345), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.19, 0.18) }));
  fisso(g, fondo);

  const sole = new MappaSole(d.sole);
  return {
    group: g, S, sole: (x, z) => sole.at(x, z),
    passaggio(solo) {
      // dal sottopasso si vedono solo volta, pavimento e facciata con l'arco
      palazzi.forEach((p, i) => { p.visible = !solo || tipi[i] === 'volta'; });
      cattedrale.visible = fondo.visible = dietro.visible = !solo;
      geo.kit.setDrawRange(0, solo ? volta : Infinity);
    },
    update(_dt, _t, s, cam) {
      const vert = THREE.MathUtils.smoothstep(cam.aspect, 0.6, 1.35);
      const k = Math.min(1, Math.max(0, s / 264));
      const D = THREE.MathUtils.lerp(THREE.MathUtils.lerp(300, 372, vert), THREE.MathUtils.lerp(215, 305, vert), k);
      cattedrale.position.set(-1.2, 0, Math.min(cam.position.z - D, -372));
    },
  };
}
