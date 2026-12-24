/** Piazzale degli Uffizi e piazza della Signoria: due ali di campate uguali, poi Loggia dei Lanzi, Palazzo Vecchio e la piazza. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { matKit, matTerra, type TintaTerra } from './cityMat';
import { MappaSole, type Magazzino } from './cityLoad';
import { creaFacciate, fisso, type DatiFacciata, type Luogo } from './facciate';
import { transenneUffizi } from './transenne';
import type { LightRig } from './charMaterial';

type Mappa = { x0: number; z0: number; passo: number; w: number; h: number; d: string };
interface Dati {
  scala: number;
  S: [number, number, number];
  terra?: TintaTerra;
  campate: { n: number; z0: number; passo: number };
  tipi: Record<string, { img: string; muro: number[] }>;
  facciate: DatiFacciata[];
  sole: Mappa;
  sole2: Mappa;
  /** cavalletti e ombrelloni: x, z, raggio */
  ingombri: [number, number, number][];
}
/** statue e fontana della piazza */
const STATUE: readonly [number, number, number][] = [[1.9, -315.2, 1.7], [0.3, -325.5, 1.7], [-9, -363, 4.2], [-15, -384, 2.6]];

/** campate disegnate con tutti i dettagli: una alle spalle, le altre davanti */
const DIETRO = 1, VICINE = 14;
/** appena oltre il muro di fondo dei portici (m dalla mezzeria) */
const DIETRO_PORTICO = 12.75;
/** base della torre: da lontano si ingrandisce, così domina il piazzale come dal vero */
const TORRE = new THREE.Vector3(5.18, 41.9, -327.5), TORRE_LONTANA = 1.55;

/** Il lastricato della piazza finiva prima delle case in fondo: qui continua per altri `m` metri, con lo stesso disegno e la luce del suo bordo. */
function lembo(terra: THREE.BufferGeometry, lato: 1 | -1, m: number): THREE.BufferGeometry {
  const [P, T, L] = ['position', 'uv', 'uv1'].map((n) => terra.getAttribute(n));
  // solo la piazza: partendo da un vertice del piazzale il lembo si stendeva su tutta la strada, sopra al lastricato vero
  const piazza = Array.from({ length: P.count }, (_, i) => i).filter((i) => P.getZ(i) < -290);
  const spigolo = (sx: number, sz: number): number =>
    piazza.reduce((i, j) => (sx * (P.getX(j) - P.getX(i)) + sz * (P.getZ(j) - P.getZ(i)) > 0 ? j : i));
  // i due spigoli su quel lato e quello di fronte, per sapere quanto corre il disegno in un metro
  const a = spigolo(lato, 0.5), b = spigolo(lato, -0.5), c = spigolo(-lato, 0.5), k = (m * lato) / (P.getX(a) - P.getX(c));
  const p: number[] = [], t: number[] = [], l: number[] = [];
  for (const [i, fuori] of [[a, 0], [a, 1], [b, 0], [b, 1]]) {
    p.push(P.getX(i) + fuori * m * lato, 0, P.getZ(i));
    t.push(T.getX(i) + fuori * k * (T.getX(a) - T.getX(c)), T.getY(i));
    l.push(L.getX(i), L.getY(i));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
  g.setAttribute('uv1', new THREE.Float32BufferAttribute(l, 2));
  g.setIndex(lato > 0 ? [0, 1, 2, 1, 3, 2] : [0, 2, 1, 1, 2, 3]);
  return g;
}

export async function creaUffizi(m: Magazzino, luce: LightRig): Promise<Luogo> {
  const [d, geo] = await Promise.all([m.json<Dati>('uffizi/dati.json'), m.modelli('uffizi/modelli.glb')]);
  // la strada che sbuca in piazza fra due palazzi: di sbieco si vedevano solo cielo e terreno nudo, e invece ha i suoi muri (in ombra)
  const ombra = d.facciate.find((f) => f.k === 'case_s' && f.N[0] > 0.7 && f.N[2] > 0.6)!;
  for (const [x, z, a, b] of [[-36.1, -434.9, 0.324, 0.946], [-29.8, -396.6, -0.324, -0.946]]) d.facciate.push({ ...ombra, O: [x, 0, z], U: [a, 0, b], N: [-b, 0, a] });
  const tipi = Object.keys(d.tipi);
  const [luceF, luceS, strada, pezzi, banchino, ...foto] = await Promise.all([
    m.tex('uffizi/luce_f'), m.tex('uffizi/luce_s'), m.tex('uffizi/strada', true), m.tex('uffizi/pezzi'), m.tex('uffizi/banchino'),
    ...tipi.map((k) => m.tex(d.tipi[k].img)),
  ]);
  const g = new THREE.Group();
  const S = new THREE.Vector3(...d.S);
  const { n, z0, passo } = d.campate;
  const ali = d.facciate.filter((f) => f.k === 'uffizi');
  const fai = (k: string, elenco: DatiFacciata[]): THREE.InstancedMesh => {
    const i = tipi.indexOf(k);
    const p = creaFacciate(k, geo[`f_${k}`], foto[i], luceF, d.scala, S, d.tipi[k].muro, elenco.map((f) => ({ ...f, k })));
    fisso(g, p);
    return p;
  };
  for (const k of tipi) if (k !== 'uffizi') fai(k, d.facciate.filter((f) => f.k === k));
  // le ali: poche campate intere attorno a chi corre, tutte le altre semplici
  const vicine = fai('uffizi', ali.slice(0, VICINE * 2)), lontane = fai('uffizi_s', ali);
  const mk = matKit(pezzi, d.scala);
  const logge = ['d', 's'].map((l) => ['log', 'lon'].map((t, j) => {
    const p = new THREE.InstancedMesh(geo[t + l], mk, j ? n : VICINE);
    p.frustumCulled = false;
    fisso(g, p);
    return p;
  }));
  const M = new THREE.Matrix4();
  const scrivi = (p: THREE.InstancedMesh, elenco: DatiFacciata[]): void => {
    elenco.forEach((f, j) => {
      M.set(f.U[0] * f.s[0], 0, f.N[0], f.O[0], 0, f.s[1], 0, f.O[1], f.U[2] * f.s[0], 0, f.N[2], f.O[2], 0, 0, 0, 1);
      p.setMatrixAt(j, M);
      for (const [nome, v] of [['aLuce', f.lm], ['aTinta', f.t], ['aN', f.N]] as const) (p.geometry.getAttribute(nome) as THREE.InstancedBufferAttribute).set(v, j * v.length);
    });
    p.count = elenco.length;
    p.instanceMatrix.needsUpdate = true;
    for (const nome of ['aLuce', 'aTinta', 'aN']) (p.geometry.getAttribute(nome) as THREE.InstancedBufferAttribute).needsUpdate = true;
  };
  let prima = -99;
  const campate = (z: number): void => {
    const i0 = Math.max(0, Math.min(n - VICINE, Math.floor((z0 - z) / passo) - DIETRO));
    if (i0 === prima) return;
    prima = i0;
    const qui = (i: number): boolean => i >= i0 && i < i0 + VICINE;
    // nell'elenco le due ali si alternano: campata i, prima a sinistra e poi a destra
    scrivi(vicine, ali.filter((_, j) => qui(j >> 1)));
    scrivi(lontane, ali.filter((_, j) => !qui(j >> 1)));
    for (const [piene, semplici] of logge) {
      let a = 0, b = 0;
      for (let i = 0; i < n; i++) {
        M.makeTranslation(0, 0, z0 - passo * i);
        if (qui(i)) piene.setMatrixAt(a++, M);
        else semplici.setMatrixAt(b++, M);
      }
      piene.count = a;
      semplici.count = b;
      piene.instanceMatrix.needsUpdate = semplici.instanceMatrix.needsUpdate = true;
    }
  };
  campate(108);
  const mt = matTerra(strada, luceS, d.scala, S, d.terra);
  fisso(g, new THREE.Mesh(geo.strada, mt));
  fisso(g, new THREE.Mesh(mergeGeometries([lembo(geo.strada, -1, 55), lembo(geo.strada, 1, 8)]), mt));
  fisso(g, new THREE.Mesh(geo.kit, mk));
  const mb = matKit(banchino, d.scala);
  fisso(g, new THREE.Mesh(geo.banco, mb));
  fisso(g, new THREE.Mesh(geo.quadri, mb));
  const torre = new THREE.Mesh(geo.torre, mk);
  torre.frustumCulled = false;
  g.add(torre);
  // terra oltre la piazza, dove finiscono le strade laterali, e in fondo ai due portici un muro: ci si vedeva il cielo
  const oltre = new THREE.PlaneGeometry(420, 420).rotateX(-Math.PI / 2).translate(0, -0.06, -420);
  const fondi = [-1, 1].map((l) => new THREE.PlaneGeometry(9, 9).rotateY(Math.PI).translate(l * 11.6, 4.4, z0 + 0.1));
  // e sotto alle gradinate, dove una campata scalina sull'altra, pietra scura
  const sotto = [-1, 1].map((l) => new THREE.PlaneGeometry(10.5, n * passo).rotateX(-Math.PI / 2).translate(l * 9.25, -0.03, z0 - (n * passo) / 2));
  // e una scatola attorno alle volte: dalle loro giunture passava qualche puntino di cielo
  const lungo = n * passo, meta = z0 - lungo / 2;
  const scatola = [-1, 1].flatMap((l) => [
    new THREE.PlaneGeometry(lungo, 7.1).rotateY((-l * Math.PI) / 2).translate(l * DIETRO_PORTICO, 3.45, meta),
    new THREE.PlaneGeometry(DIETRO_PORTICO - 7.35, lungo).rotateX(Math.PI / 2).translate((l * (DIETRO_PORTICO + 7.35)) / 2, 6.95, meta),
  ]);
  const tinte = [[oltre, [0.3, 0.28, 0.25]] as const, ...[...fondi, ...sotto, ...scatola].map((f) => [f, [0.1, 0.09, 0.075]] as const)];
  for (const [q, c] of tinte) q.setAttribute('color', new THREE.Float32BufferAttribute([...c, ...c, ...c, ...c], 3));
  fisso(g, new THREE.Mesh(mergeGeometries(tinte.map(([q]) => q)), new THREE.MeshBasicMaterial({ vertexColors: true })));

  const s1 = new MappaSole(d.sole), s2 = new MappaSole(d.sole2);
  const sole = (x: number, z: number): number => (z > -297.2 ? s1 : s2).at(x, z);
  const transenne = await transenneUffizi(luce, sole, 500);
  g.add(transenne.group);
  const ingombri = [...d.ingombri, ...STATUE];
  return {
    group: g, S, sole,
    folla: transenne.folla,
    libero: (x, z) => !ingombri.some(([a, b, r]) => (x - a) ** 2 + (z - b) ** 2 < (r + 0.25) ** 2),
    update(_dt, _t, s, cam) {
      transenne.aggiorna(s, cam);
      campate(cam.position.z);
      const k = THREE.MathUtils.lerp(TORRE_LONTANA, 1, THREE.MathUtils.smoothstep(s, 40, 372));
      torre.scale.setScalar(k);
      torre.position.copy(TORRE).multiplyScalar(1 - k);
    },
  };
}
