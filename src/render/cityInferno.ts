/** Il percorso segreto: la Porta e la gola di lava, la Città di Dite (via dei Servi che brucia) e il ghiaccio di Cocito, con Lucifero in fondo. */
import * as THREE from 'three';
import { COMUNI, matKit, matPieno } from './cityMat';
import type { Magazzino } from './cityLoad';
import type { LightRig } from './charMaterial';
import { creaFacciate, fisso, type DatiFacciata, type Luogo } from './facciate';
import { creaFaville, creaNuvole, creaVolta, Fiamme, matBrace, matGhiaccio, matLava, matLucifero } from './fuoco';

interface Dati {
  scala: number;
  /** luce media a terra ogni 4 m, da z = 108 in giù */
  luci: number[][];
  fiamme: number[][];
  muri: Record<string, number[]>;
  facciate: DatiFacciata[];
}
export interface Inferno extends Luogo {
  fiamme: Fiamme;
  stelle: { value: number };
  /** quanto si stringe l'occhio */
  readonly esposizione: number;
}

/** la luce cotta è quella vera di una caverna: qui l'occhio ci si è già abituato */
const OCCHIO = 1.75;
/** porte di Dite: entrata e uscita (z) */
const DITE = -100, COCITO = -300;
const C = (r: number, g: number, b: number): THREE.Color => new THREE.Color(r, g, b);
/** foschia, sole finto sui personaggi e cielo nei tre tratti */
const TRATTI = [
  { fog: C(0.20, 0.042, 0.014), k: 0.0034, sun: C(2.15, 1.12, 0.60), sky: C(0.44, 0.20, 0.15), ground: C(1.05, 0.30, 0.09), esp: 1.1 },
  { fog: C(0.25, 0.066, 0.022), k: 0.0050, sun: C(2.2, 1.20, 0.66), sky: C(0.46, 0.23, 0.18), ground: C(0.9, 0.32, 0.13), esp: 1.08 },
  { fog: C(0.11, 0.21, 0.34), k: 0.0026, sun: C(1.75, 1.95, 2.25), sky: C(0.50, 0.70, 0.98), ground: C(0.42, 0.62, 0.84), esp: 1.02 },
];

export async function creaInferno(m: Magazzino, luce: LightRig): Promise<Inferno> {
  const [d, geo, geoS] = await Promise.all([m.json<Dati>('inferno/dati.json'), m.modelli('inferno/modelli.glb'), m.modelli('servi/modelli.glb')]);
  const tipi = [...new Set(d.facciate.map((f) => f.k))];
  const [luceF, luceS, rocce, mura, lastre, ghiaccio, lava, banchino, volta, ...foto] = await Promise.all([
    m.tex('inferno/luce_f'), m.tex('inferno/luce_s'), m.tex('inferno/rocce'), m.tex('inferno/mura'), m.tex('inferno/lastre', true), m.tex('inferno/ghiaccio', true), m.tex('inferno/lava', true), m.tex('uffizi/banchino'), m.foto('cielo_inferno.webp'),
    ...tipi.map((k) => m.tex(`servi/f_${k}`)),
  ]);
  lava.colorSpace = THREE.NoColorSpace;
  const g = new THREE.Group(), S = new THREE.Vector3(0, 1, 0), scala = d.scala * OCCHIO, nuvole = creaNuvole();
  tipi.forEach((k, i) => fisso(g, creaFacciate(k, geoS[`f_${k}`], foto[i], luceF, scala, S, d.muri[k], d.facciate)));
  const roccia = matKit(rocce, scala), pietra = matKit(mura, scala);
  const pezzo = (n: string, mat: THREE.Material): THREE.Mesh => { const o = new THREE.Mesh(geo[n], mat); fisso(g, o); return o; };
  const fette = [0, 1, 2, 3, 4, 5].map((i) => pezzo(`r_gola_${i}`, roccia)), gola = [pezzo('k_gola', pietra)];
  pezzo('k_dite', pietra);
  const cocito = [pezzo('r_cocito', roccia), pezzo('k_cocito', pietra)];
  pezzo('strada', matBrace(lastre, luceS, scala, nuvole));
  pezzo('ghiaccio', matGhiaccio(ghiaccio, luceS, scala, nuvole));
  const fiume = pezzo('lava', matLava(lava, nuvole));
  pezzo('banco', matKit(banchino, d.scala * 1.5));
  const lucifero = pezzo('lucifero', matLucifero(d.scala * 2.3));
  lucifero.frustumCulled = false;

  // altra roccia dietro alle rocce: dove fra l'una e l'altra resta un'apertura si vede il fondo di una grotta
  const fondale = (p: number[][], chiaro: THREE.Color): void => {
    const pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [], L = 4.5, onda = (t: number): number => Math.abs(((t % 2) + 2) % 2 - 1), caso = (a: number, b: number): number => { const q = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return q - Math.floor(q); };
    for (const [x0, z0, x1, z1, y0, y1, fx, fz] of p) {
      const lungo = Math.hypot(x1 - x0, z1 - z0), nx = Math.ceil(lungo / L), ny = Math.ceil((y1 - y0) / L), b = pos.length / 3;
      for (let a = 0; a <= nx; a++) for (let c = 0; c <= ny; c++) {
        // rientra a caso, mai verso la strada; agli spigoli no, così i lati combaciano
        const k = a / nx, h = c / ny, d = a && a < nx ? caso(a + b, c) * 1.6 : 0, y = y0 + (y1 - y0) * h + (c === ny && y1 > 9 ? caso(a * 3 + b, 7) * 5 : 0), // in cima è frastagliato
           m = (0.5 + 0.5 * caso(c, a + b)) * (1.15 - 0.75 * h);
        pos.push(x0 + (x1 - x0) * k + fx * d, y, z0 + (z1 - z0) * k + fz * d);
        uv.push(0.02 + 0.46 * onda((k * lungo) / 13), 0.03 + 0.94 * onda(y / 13));
        col.push(Math.sqrt((chiaro.r * m) / d0), Math.sqrt((chiaro.g * m) / d0), Math.sqrt((chiaro.b * m) / d0), 1);
        if (a < nx && c < ny) { const i = b + a * (ny + 1) + c; idx.push(i, i + ny + 1, i + ny + 2, i, i + ny + 2, i + 1); }
      }
    }
    const o = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setAttribute('color', new THREE.Float32BufferAttribute(col, 4)).setIndex(idx), roccia);
    o.renderOrder = 1;
    o.userData.fondale = true;
    fisso(g, o);
  };
  const d0 = d.scala;
  fondale([[-16.4, 122, -16.4, -101, -4, 12, -1, 0], [16.4, 122, 16.4, -101, -4, 12, 1, 0], [-18, 122, 18, 122, -4, 16, 0, 1], [-17, -101.2, -5.2, -101.2, -4, 15, 0, 0], [5.2, -101.2, 17, -101.2, -4, 15, 0, 0], [-5.4, -101.1, -4.2, -101.1, -4, -0.04, 0, 0], [4.2, -101.1, 5.4, -101.1, -4, -0.04, 0, 0]], C(0.42, 0.17, 0.075));
  fondale([[-61, -296, -61, -644, -6, 26, -1, 0], [61, -296, 61, -644, -6, 26, 1, 0], [-64, -644, 64, -644, -6, 26, 0, -1], [-62, -306, -10.5, -306, -6, 20, 0, 1], [10.5, -306, 62, -306, -6, 20, 0, 1]], C(0.13, 0.19, 0.27));
  // sotto al ghiaccio e alla strada
  const fondo = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-18, -1.4, 122, 18, -1.4, 122, 18, -1.4, -102, -18, -1.4, 122, 18, -1.4, -102, -18, -1.4, -102, -9, -0.05, -98, 9, -0.05, -98, 9, -0.05, -302, -9, -0.05, -98, 9, -0.05, -302, -9, -0.05, -302], 3)), matPieno(C(0.03, 0.012, 0.008)));
  fondo.renderOrder = 1;
  fisso(g, fondo);

  const fiamme = new Fiamme(nuvole, d.fiamme.length + 96);
  // fumo sopra ai tetti di Dite, alto abbastanza da non coprire nessuno
  const fumo = Array.from({ length: 26 }, (_, i) => [((i * 0.618) % 1 - 0.5) * 9, 9.5 + ((i * 0.37) % 1) * 5, DITE - 10 - i * 7.4, 13 + ((i * 0.53) % 1) * 6, 9, 1, 0.42]);
  // la gola fuma dal fondo, il lago di ghiaccio ha la nebbia bassa ai lati
  fiamme.ferme([...fumo, ...d.fiamme].sort((a, b) => a[2] - b[2]));
  fisso(g, fiamme.mesh);
  const faville = creaFaville();
  fisso(g, faville.mesh);
  const cielo = creaVolta(volta);
  g.add(cielo.mesh);

  let esposizione = TRATTI[0].esp;
  const base = d.luci.map((l) => Math.max(...l));
  return {
    group: g, S, fiamme, stelle: cielo.stelle,
    // fuoco vicino = più luce addosso: segue quella cotta a terra
    sole: (_x, z) => Math.min(1, Math.max(0.55, 0.42 + 0.9 * base[Math.max(0, Math.min(base.length - 1, Math.round((108 - z) / 4)))])),
    libero: (x, z) => !(z < DITE && z > COCITO && Math.abs(x) > 3.8),
    get esposizione() { return esposizione; },
    update(_dt, time, _s, cam) {
      const z = cam.position.z, e = (a: number, b: number): number => THREE.MathUtils.smoothstep(z, a, b);
      const k1 = 1 - e(DITE - 6, DITE + 16), k2 = 1 - e(COCITO - 12, COCITO + 14);
      const [a, b, c] = TRATTI;
      const mix = (n: 'fog' | 'sun' | 'sky' | 'ground', out: THREE.Color): void => { out.copy(a[n]).lerp(b[n], k1).lerp(c[n], k2); };
      mix('fog', COMUNI.uFog.value);
      COMUNI.uFogK.value = THREE.MathUtils.lerp(THREE.MathUtils.lerp(a.k, b.k, k1), c.k, k2);
      esposizione = THREE.MathUtils.lerp(THREE.MathUtils.lerp(a.esp, b.esp, k1), c.esp, k2);
      mix('sun', luce.sunColor); mix('sky', luce.sky); mix('ground', luce.ground);
      // il fuoco trema
      luce.sunColor.multiplyScalar(1 + (0.05 * Math.sin(time * 11.3) + 0.04 * Math.sin(time * 17.9)) * (1 - k2));
      cielo.gelo.value = k2;
      faville.gelo.value = k2;
      for (const o of gola) o.visible = z > -92;
      fiume.visible = z > DITE - 4;
      for (const o of fette) o.visible = fiume.visible; // quelle alle spalle le scarta già il motore
      // Cocito si vede già da lontano, attraverso le due porte
      for (const o of cocito) o.visible = z < 60;
    },
  };
}
