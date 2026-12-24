/** Passerella di prova: mette in posa i personaggi davanti a un fondo neutro. La usa scripts/sfilata.mjs. */
import * as THREE from 'three';
import { greyCast } from '../src/render/assets';
import { BoneStore, CharMaterials, CharMesh } from '../src/render/charMaterial';
import { Pose, solve } from '../src/render/rig';
import * as A from '../src/render/anim';
import { dressHero, dressOste, dressTourist } from '../src/render/cast';
import { KINDS, type Kind } from '../src/game/course';
import { ASPETTI, numero, type Aspetto, type Figura as Chi } from '../src/render/aspetti';
import { GARMENTS } from '../src/game/levels';

export interface Figura {
  chi: string;
  /** il tipo di turista che porta un personaggio speciale */
  tipo?: Kind;
  posa?: string;
  x?: number;
  z?: number;
  y?: number;
  yaw?: number;
  t?: number;
  ph?: number;
  seed?: number;
  vestiti?: number;
  lontano?: boolean;
  /** solo la sagoma comune, com'è da lontanissimo */
  sagoma?: boolean;
  /** a mani libere, come nella scena finale */
  libere?: boolean;
  /** campi in più per la posa da turista (catena, giro, posa, vx…) */
  mossa?: Partial<A.TouristPoseInput>;
  /** prove di colore: casella della tavolozza -> colore */
  colori?: Record<number, number>;
}
interface Quadro { w: number; h: number; da: [number, number, number]; a: [number, number, number]; fov?: number; ombra?: boolean; /** colore unico di fondo e terra, per le foto da mostrare */ fondo?: number }

const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c') as HTMLCanvasElement, antialias: true, stencil: true, preserveDrawingBuffer: true });
r.outputColorSpace = THREE.SRGBColorSpace;
r.toneMapping = THREE.AgXToneMapping;
r.toneMappingExposure = 1.0;
r.setClearColor(0xaebccb);
const store = new BoneStore(), mats = new CharMaterials(store), cast = greyCast(), scene = new THREE.Scene(), pose = new Pose();
const terra = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xb9ae9d }));
scene.add(terra);
const mesh = new Map<string, CharMesh>();
const di = (k: string, g: THREE.BufferGeometry, l?: THREE.BufferGeometry): CharMesh => {
  let m = mesh.get(k);
  if (!m) { m = new CharMesh(g, mats, 40, l); mesh.set(k, m); scene.add(m.group); }
  return m;
};
const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 200);

(window as unknown as { sfila: unknown }).sfila = (figure: Figura[], q: Quadro): void => {
  if (q.fondo !== undefined) { r.setClearColor(q.fondo); terra.visible = false; }
  for (const m of mesh.values()) m.begin();
  figure.forEach((f, i) => {
    const row = 12 + i, seed = f.seed ?? 7, t = f.t ?? 1.2, ph = f.ph ?? 0.9;
    const eroe = f.chi === 'eroe', oste = f.chi === 'oste';
    const speciale = (ASPETTI as readonly string[]).includes(f.chi) ? (f.chi as Aspetto) : undefined, tipo = f.tipo ?? (speciale ? 'zaino' : (f.chi as Kind));
    const rest = eroe ? cast.hero.rest : oste ? cast.oste.rest : cast.tourists[f.chi as Chi].rest;
    const vestiti = f.vestiti ?? 6;
    let size = 1;
    if (eroe) dressHero(store, row); else if (oste) dressOste(store, row); else size = dressTourist(store, row, tipo, seed, speciale);
    for (const k in f.colori ?? {}) store.setColor(row, +k, f.colori![+k]);
    const base = { kind: tipo, chi: speciale, ph, t, still: 0, gawk: 0, eyes: 0, shoulders: 0, feet: 0, vx: 0, sweep: 0, sweepSide: 1, bump: -1, seed };
    switch (f.posa ?? 'cammina') {
      case 'attesa': A.waitPose(pose, rest, t); break;
      case 'corsa': A.heroPose(pose, rest, { ph, t, lost: 6 - vestiti, brake: 0, vx: 0, bump: -1, bumpSide: 1 }); break;
      case 'urto': A.heroPose(pose, rest, { ph, t, lost: 6 - vestiti, brake: 0, vx: 0, bump: t, bumpSide: 1 }); break;
      case 'gelo': A.frozenPose(pose, rest, t); break;
      case 'mangia': A.eatPose(pose, rest, t, 6 - vestiti); break;
      case 'ride': A.laughPose(pose, rest, t, (seed % 6) as A.LaughStyle, seed); break;
      case 'applaude': A.clapPose(pose, rest, t, seed); break;
      case 'fermo': A.touristPose(pose, rest, { ...base, still: 1 }); break;
      case 'cupola': A.touristPose(pose, rest, { ...base, still: 1, gawk: 1 }); break;
      case 'oste': A.ostePose(pose, rest, t, 0); break;
      default: A.touristPose(pose, rest, { ...base, ...f.mossa });
    }
    solve(pose, rest, f.x ?? 0, f.y ?? 0, f.z ?? 0, f.yaw ?? 0, size, store.data, store.rowOffset(row));
    if (eroe) {
      di('eroe', cast.hero.body).push(row, 1);
      const via = GARMENTS.length - vestiti;
      GARMENTS.forEach((g, k) => { if (k >= via && !(g === 'mutande' && vestiti >= 2)) di('eroe-' + g, cast.hero.parts[g]).push(row, 1); });
      if (vestiti < 4) di('eroe-peli', cast.hero.peli).push(row, 1);
    } else if (oste) di('oste', cast.oste.geo).push(row, 1);
    else {
      if (f.libere) store.setAspetto(row, numero(f.chi as Chi), true);
      di(f.sagoma ? (speciale ? 'sagoma2' : 'sagoma') : f.chi, f.sagoma ? (speciale ? cast.sagomaSpeciali : cast.sagoma) : cast.tourists[f.chi as Chi].geo, f.sagoma ? undefined : cast.tourists[f.chi as Chi].lontano).push(row, 1, 0, 0, f.lontano ? 1 : 0);
    }
  });
  for (const m of mesh.values()) m.end(q.ombra !== false);
  mats.setLight({ sunDir: new THREE.Vector3(0.42, 0.75, 0.62), sunColor: new THREE.Color(3.5, 3.0, 2.35), sky: new THREE.Color(0.75, 0.84, 1.0), ground: new THREE.Color(0.6, 0.53, 0.44) });
  store.flush(true);
  r.setPixelRatio(1);
  r.setSize(q.w, q.h);
  cam.fov = q.fov ?? 30;
  cam.aspect = q.w / q.h;
  cam.position.set(...q.da);
  cam.lookAt(...q.a);
  cam.updateProjectionMatrix();
  r.render(scene, cam);
};
/** Quanti pixel sfarfallano: superfici sullo stesso piano, che cambiano spostando appena il piano vicino. */
(window as unknown as { litigi: unknown }).litigi = (figure: Figura[], q: Quadro): number => {
  (window as unknown as { sfila: (f: Figura[], q: Quadro) => void }).sfila(figure, q);
  const gl = r.getContext(), foto = [0.1, 0.113, 0.129].map((n) => {
    cam.near = n;
    cam.updateProjectionMatrix();
    r.render(scene, cam);
    const b = new Uint8Array(q.w * q.h * 4);
    gl.readPixels(0, 0, q.w, q.h, gl.RGBA, gl.UNSIGNED_BYTE, b);
    return b;
  });
  let k = 0;
  for (let i = 0; i < foto[0].length; i += 4) if ([1, 2].some((j) => Math.abs(foto[0][i] - foto[j][i]) + Math.abs(foto[0][i + 1] - foto[j][i + 1]) + Math.abs(foto[0][i + 2] - foto[j][i + 2]) > 24)) k++;
  return k;
};
(window as unknown as { tipi: unknown }).tipi = KINDS;
document.title = 'pronta';
