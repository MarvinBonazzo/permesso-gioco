/** La città: due luoghi veri, caricati uno dopo l'altro mentre si gioca. */
import * as THREE from 'three';
import type { City } from './cityApi';
import type { LightRig } from './charMaterial';
import { frameAt, SWAP_S, type WorldId } from './path';
import { creaCielo, COMUNI } from './cityMat';
import { Magazzino } from './cityLoad';
import { creaServi } from './cityServi';
import { creaLungarno, type Lungarno } from './cityLungarno';
import type { Luogo } from './facciate';
import { greyLungarno, greyServi } from './greyworld';

const LUCI: Record<WorldId, LightRig> = {
  servi: { sunDir: new THREE.Vector3(-0.269, 0.819, 0.507), sunColor: new THREE.Color(3.5, 3.0, 2.35), sky: new THREE.Color(0.62, 0.68, 0.8), ground: new THREE.Color(0.52, 0.46, 0.38) },
  lungarno: { sunDir: new THREE.Vector3(0.45, 0.71, 0.54), sunColor: new THREE.Color(3.5, 3.0, 2.35), sky: new THREE.Color(0.8, 0.9, 1.08), ground: new THREE.Color(0.62, 0.55, 0.45) },
};
/** giro del cielo: nei due luoghi il sole sta alle spalle o di lato, e davanti restano azzurro e nuvole basse */
const GIRO: Record<WorldId, number> = { servi: 0.08, lungarno: 0.36 };
/** tratto in cui i due luoghi si vedono insieme, attraverso il sottopasso */
const VEDE_DA = 246, LASCIA = 296, CIELO_NUOVO = 270.5;

/**
 * Manda alla scheda video forme, texture e programmi un pezzo alla volta, mentre si gioca nel primo luogo:
 * così all'uscita del sottopasso non c'è nessuno scatto.
 */
async function riscalda(r: THREE.WebGLRenderer, g: THREE.Object3D): Promise<void> {
  const pausa = (): Promise<void> => new Promise((ok) => setTimeout(ok, 24));
  const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 10);
  g.visible = true;
  const programmi = r.compileAsync(g, cam);
  g.visible = false;
  const viste = new Set<THREE.Texture>();
  const pezzi: THREE.Mesh[] = [];
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    pezzi.push(o);
    for (const u of Object.values((o.material as THREE.ShaderMaterial).uniforms ?? {})) if (u.value instanceof THREE.Texture && !(u.value as { isRenderTargetTexture?: boolean }).isRenderTargetTexture) viste.add(u.value);
  });
  for (const t of viste) {
    r.initTexture(t);
    await pausa();
  }
  // le forme si caricano disegnandole in un francobollo che nessuno vede
  const rt = new THREE.WebGLRenderTarget(4, 4), scena = new THREE.Scene();
  scena.overrideMaterial = new THREE.MeshBasicMaterial();
  for (const p of pezzi) {
    const taglia = p.frustumCulled;
    p.frustumCulled = false;
    scena.children = [p];
    const prima = r.getRenderTarget();
    r.setRenderTarget(rt);
    r.render(scena, cam);
    r.setRenderTarget(prima);
    p.frustumCulled = taglia;
    await pausa();
  }
  scena.children = [];
  rt.dispose();
  scena.overrideMaterial.dispose();
  await programmi;
}

export async function createCity(r: THREE.WebGLRenderer, progress: (k: number) => void): Promise<City> {
  const group = new THREE.Group();
  const m = new Magazzino(r, progress);
  const luoghi: { servi?: Luogo; lungarno?: Lungarno } = {};
  const vuoto = (w: WorldId): THREE.Group => {
    const g = w === 'servi' ? greyServi() : greyLungarno();
    g.add(new THREE.HemisphereLight(0xcfe3ff, 0x9a8870, 3.2));
    g.visible = false;
    group.add(g);
    return g;
  };
  const grigi: Partial<Record<WorldId, THREE.Group>> = {};
  let cielo: ReturnType<typeof creaCielo> | null = null;
  try {
    const [t, l] = await Promise.all([m.foto('cielo.webp'), creaServi(m)]);
    cielo = creaCielo(t);
    group.add(cielo.mesh, l.group);
    luoghi.servi = l;
  } catch (e) {
    console.warn('Via dei Servi non si è caricata: uso quella semplice.', e);
    grigi.servi = vuoto('servi');
  }
  progress(1);
  // come si attacca il sottopasso del Lungarno a quello di via dei Servi
  const a = frameAt(SWAP_S - 1e-6), b = frameAt(SWAP_S);
  const giro = a.yaw - b.yaw;
  const unione = new THREE.Matrix4().makeRotationY(giro).setPosition(a.x - (Math.cos(giro) * b.x + Math.sin(giro) * b.z), 0, a.z - (-Math.sin(giro) * b.x + Math.cos(giro) * b.z));
  const inversa = unione.clone().invert();
  const metti = (g: THREE.Object3D, M: THREE.Matrix4 | null): void => {
    g.position.set(0, 0, 0);
    g.quaternion.identity();
    if (M) M.decompose(g.position, g.quaternion, g.scale);
  };

  let errore = false;
  let pronto: Promise<void> | null = null;
  const caricaLungarno = (): Promise<void> => (pronto ??= (async () => {
    try {
      const l = await creaLungarno(m, r, cielo?.map ?? (await m.foto('cielo.webp')), LUCI.lungarno);
      l.group.visible = false;
      group.add(l.group);
      await riscalda(r, l.group);
      luoghi.lungarno = l;
    } catch (e) {
      console.warn('Il Lungarno non si è caricato: uso quello semplice.', e);
      grigi.lungarno = vuoto('lungarno');
      errore = true;
    }
  })());

  let ora: WorldId = 'servi';
  const riflessi = { valore: true };
  return {
    group,
    sunAt: (w, x, z) => luoghi[w]?.sole(x, z) ?? 1,
    light: (w) => LUCI[w],
    show(w) {
      ora = w;
    },
    update(dt, time, s, cam) {
      COMUNI.uTempo.value = time;
      const S = luoghi.servi, L = luoghi.lungarno;
      const servi = ora === 'servi', insieme = s > VEDE_DA && s < LASCIA;
      if (S) {
        S.group.visible = servi || insieme;
        metti(S.group, servi ? null : inversa);
        S.passaggio?.(!servi);
      }
      if (L) {
        L.group.visible = !servi || insieme;
        metti(L.group, servi ? unione : null);
        L.passaggio?.(insieme);
      }
      if (grigi.servi) grigi.servi.visible = servi;
      if (grigi.lungarno) grigi.lungarno.visible = !servi;
      const g = servi ? (s > CIELO_NUOVO ? GIRO.lungarno - giro / (2 * Math.PI) : GIRO.servi) : GIRO.lungarno;
      cielo?.gira(g);
      if (S?.group.visible) S.update(dt, time, s, cam);
      if (L?.group.visible) {
        L.cieloRiflesso.gira(g);
        L.acqua.attiva = riflessi.valore;
        L.update(dt, time, s, cam);
      }
    },
    ready: (w) => (w === 'servi' ? true : !!luoghi.lungarno || errore),
    load: (w, avanza) => {
      if (avanza) m.onProgress(avanza);
      return w === 'servi' ? Promise.resolve() : caricaLungarno();
    },
    folla: (x, k) => luoghi[ora]?.folla?.(x, k),
    riflessi: (si) => { riflessi.valore = si; },
  };
}
