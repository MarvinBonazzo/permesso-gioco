/** Lungarno degli Uffizi: Verone, Castellani e palazzi a nord; Arno, Ponte Vecchio, Ponte alle Grazie e colline dall'altra parte. */
import * as THREE from 'three';
import { creaCielo, matKit, matRiva, matFoto, matTerra, type TintaTerra } from './cityMat';
import { MappaSole, type Magazzino } from './cityLoad';
import { creaFacciate, fisso, fodera, primaQuesti, type DatiFacciata, type Luogo } from './facciate';
import { Acqua } from './acqua';
import { creaTransenne } from './transenne';
import type { LightRig } from './charMaterial';

interface Dati {
  scala: number;
  S: [number, number, number];
  terra?: TintaTerra;
  tipi: Record<string, { img: string; muro: number[]; da: string }>;
  facciate: DatiFacciata[];
  lampioni: number[];
  sole: { x0: number; z0: number; passo: number; w: number; h: number; d: string };
}

export interface Lungarno extends Luogo {
  acqua: Acqua;
  cieloRiflesso: ReturnType<typeof creaCielo>;
}

/** da via dei Servi, attraverso l'arco, di quello che sta di qua dalle facciate non si vede niente più in alto di così (m) */
const OLTRE_ARCO = 8;
/** facciate con aperture vere: l'arcone e i portici degli Uffizi, il corridoio */
const APERTE = ['uff', 'uffe', 'uffs', 'corr'];

export async function creaLungarno(m: Magazzino, r: THREE.WebGLRenderer, cielo: THREE.Texture, luce: LightRig): Promise<Lungarno> {
  const [d, geo, geoS] = await Promise.all([m.json<Dati>('lungarno/dati.json'), m.modelli('lungarno/modelli.glb'), m.modelli('servi/modelli.glb')]);
  const tipi = Object.keys(d.tipi);
  const [luceF, luceS, strada, pietre, banco, riva, pv, kit, ...foto] = await Promise.all([
    m.tex('lungarno/luce_f'), m.tex('lungarno/luce_s'), m.tex('lungarno/strada', true), m.tex('lungarno/pietre'), m.tex('lungarno/banco'), m.tex('lungarno/riva'), m.tex('lungarno/pv'), m.tex('servi/kit'),
    ...tipi.map((k) => m.tex(d.tipi[k].img)),
  ]);
  const g = new THREE.Group();
  const S = new THREE.Vector3(...d.S);
  const base = (k: string): THREE.BufferGeometry => (d.tipi[k].da === 'servi' ? geoS : geo)[`f_${k}`];
  tipi.forEach((k, i) => fisso(g, creaFacciate(k, base(k), foto[i], luceF, d.scala, S, d.tipi[k].muro, d.facciate)));
  fisso(g, fodera(d.facciate.filter((f) => !APERTE.includes(f.k)), base));
  fisso(g, new THREE.Mesh(geo.strada, matTerra(strada, luceS, d.scala, S, d.terra, 0.25, new THREE.Color(0.74, 0.73, 0.73))));
  const mk = matKit(kit, d.scala), mp = matKit(pietre, d.scala), mb = matKit(banco, d.scala);
  const case_: [THREE.BufferGeometry, number][] = [];
  for (const n of Object.keys(geo)) {
    if (n.startsWith('kit') || n.startsWith('pietre')) {
      // tetti e fianchi dei palazzi, da via dei Servi, spunterebbero sopra alle sue case
      case_.push([geo[n], primaQuesti(geo[n], (tre) => tre.some((q) => q.y <= OLTRE_ARCO || q.z >= 0.05))]);
      fisso(g, new THREE.Mesh(geo[n], n.startsWith('kit') ? mk : mp));
    }
    if (n.startsWith('banco')) fisso(g, new THREE.Mesh(geo[n], mb));
  }
  const mr = matRiva(riva, new THREE.Color(2.35, 2.15, 1.9));
  const mv = matFoto(pv, new THREE.Color(2.35, 2.12, 1.82), 0.04);
  fisso(g, new THREE.Mesh(geo.riva, mr));
  const ponteVecchio = new THREE.Mesh(geo.pv, mv);
  ponteVecchio.position.x = 0.3; // appena davanti alle case della riva: sullo stesso piano sfarfallavano
  fisso(g, ponteVecchio);
  // il fondo del sottopasso quando via dei Servi non si disegna: buio, come un androne visto da fuori
  const androne = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6).translate(0, 2.8, -11.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.028, 0.024, 0.02) }));
  fisso(g, androne);
  // un anello scuro dietro alla giuntura dei due sottopassi: altrimenti ci passa un filo di cielo
  const R = 2.755, giro: [number, number][] = [[R, -0.03]], pg: number[] = [];
  for (let i = 0; i <= 14; i++) giro.push([R * Math.cos((Math.PI * i) / 14), 2.6 + R * Math.sin((Math.PI * i) / 14)]);
  giro.push([-R, -0.03], [R, -0.03]);
  for (let i = 1; i < giro.length; i++) {
    const [[a, b], [c, e]] = [giro[i - 1], giro[i]], z0 = -12.5, z1 = -12;
    pg.push(a, b, z0, a, b, z1, c, e, z1, a, b, z0, c, e, z1, c, e, z0);
  }
  const collare = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pg, 3)), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.07, 0.058, 0.036), side: THREE.DoubleSide }));
  fisso(g, collare);
  // pietra sotto alle piazze e in fondo ai vicoli
  const sotto = new THREE.Mesh(new THREE.PlaneGeometry(500, 87).rotateX(-Math.PI / 2).translate(170, -0.06, -31.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.24, 0.22, 0.2) }));
  sotto.renderOrder = 1;
  fisso(g, sotto);
  const acqua = new Acqua(r, -75, 520, 12.9, 113);
  g.add(acqua.mesh);
  const a = new THREE.Mesh(geo.riva, mr), b = new THREE.Mesh(geo.pv, mv);
  a.frustumCulled = b.frustumCulled = false;
  acqua.specchia(a, b);
  const cieloRiflesso = creaCielo(cielo, 1.7);
  acqua.cielo(cieloRiflesso.mesh);

  const sole = new MappaSole(d.sole);
  const transenne = await creaTransenne(luce, (x, z) => sole.at(x, z));
  g.add(transenne.group);
  return {
    group: g, S, acqua, cieloRiflesso,
    sole: (x, z) => sole.at(x, z),
    passaggio(solo, oltre) {
      androne.visible = !solo;
      collare.visible = solo;
      for (const [q, n] of case_) q.setDrawRange(0, oltre ? n : Infinity);
    },
    folla: transenne.folla,
    update(_dt, _t, s, cam) {
      transenne.aggiorna(s, cam);
      // l'acqua si vede solo quando la camera è fuori dal sottopasso
      acqua.aggiorna(cam, g);
    },
  };
}
