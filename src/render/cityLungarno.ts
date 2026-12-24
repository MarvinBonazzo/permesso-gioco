/** Lungarno degli Uffizi: Verone, Castellani e palazzi a nord; Arno, Ponte Vecchio, Ponte alle Grazie e colline dall'altra parte. */
import * as THREE from 'three';
import { creaCielo, matKit, matRiva, matFoto, matTerra, type TintaTerra } from './cityMat';
import { MappaSole, type Magazzino } from './cityLoad';
import { creaFacciate, fisso, type DatiFacciata, type Luogo } from './facciate';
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

export async function creaLungarno(m: Magazzino, r: THREE.WebGLRenderer, cielo: THREE.Texture, luce: LightRig): Promise<Lungarno> {
  const [d, geo, geoS] = await Promise.all([m.json<Dati>('lungarno/dati.json'), m.modelli('lungarno/modelli.glb'), m.modelli('servi/modelli.glb')]);
  const tipi = Object.keys(d.tipi);
  const [luceF, luceS, strada, pietre, banco, riva, pv, kit, ...foto] = await Promise.all([
    m.tex('lungarno/luce_f'), m.tex('lungarno/luce_s'), m.tex('lungarno/strada', true), m.tex('lungarno/pietre'), m.tex('lungarno/banco'), m.tex('lungarno/riva'), m.tex('lungarno/pv'), m.tex('servi/kit'),
    ...tipi.map((k) => m.tex(d.tipi[k].img)),
  ]);
  const g = new THREE.Group();
  const S = new THREE.Vector3(...d.S);
  tipi.forEach((k, i) => fisso(g, creaFacciate(k, (d.tipi[k].da === 'servi' ? geoS : geo)[`f_${k}`], foto[i], luceF, d.scala, S, d.tipi[k].muro, d.facciate)));
  fisso(g, new THREE.Mesh(geo.strada, matTerra(strada, luceS, d.scala, S, d.terra, 0.25, new THREE.Color(0.74, 0.73, 0.73))));
  const mk = matKit(kit, d.scala), mp = matKit(pietre, d.scala), mb = matKit(banco, d.scala);
  for (const n of Object.keys(geo)) {
    if (n.startsWith('kit')) fisso(g, new THREE.Mesh(geo[n], mk));
    if (n.startsWith('pietre')) fisso(g, new THREE.Mesh(geo[n], mp));
    if (n.startsWith('banco')) fisso(g, new THREE.Mesh(geo[n], mb));
  }
  const mr = matRiva(riva, new THREE.Color(2.35, 2.15, 1.9));
  const mv = matFoto(pv, new THREE.Color(2.35, 2.12, 1.82), 0.04);
  fisso(g, new THREE.Mesh(geo.riva, mr));
  fisso(g, new THREE.Mesh(geo.pv, mv));
  // il fondo del sottopasso quando via dei Servi non si disegna: buio, come un androne visto da fuori
  const androne = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6).translate(0, 2.8, -11.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.028, 0.024, 0.02) }));
  fisso(g, androne);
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
    passaggio(solo) { androne.visible = !solo; },
    folla: transenne.folla,
    update(_dt, _t, s, cam) {
      transenne.aggiorna(s, cam);
      // l'acqua si vede solo quando la camera è fuori dal sottopasso
      acqua.aggiorna(cam, g);
    },
  };
}
