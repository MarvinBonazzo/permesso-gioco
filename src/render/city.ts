/** La città: ogni luogo si carica quando serve. All'avvio quello del percorso scelto, gli altri mentre si gioca o si guarda il titolo. */
import * as THREE from 'three';
import type { City } from './cityApi';
import type { LightRig } from './charMaterial';
import { frameAt, SWAP_S, type WorldId } from './path';
import { PERCORSO, scegliPercorso, TAPPA } from '../game/levels';
import { creaCielo, COMUNI, FOSCHIA_SERA, matCotto, matFacciata, matFoto, matKit, matRiva, matTerra } from './cityMat';
import { matAcqua } from './acqua';
import { matOmbraTransenne, matTransenne } from './transenne';
import { Magazzino } from './cityLoad';
import { creaServi } from './cityServi';
import { creaLungarno, type Lungarno } from './cityLungarno';
import { creaUffizi } from './cityUffizi';
import { creaPonte, type Ponte } from './cityPonte';
import { creaInferno, type Inferno } from './cityInferno';
import type { Luogo } from './facciate';
import { greyLungarno, greyServi } from './greyworld';

const LUCI: Record<WorldId, LightRig> = {
  servi: { sunDir: new THREE.Vector3(-0.269, 0.819, 0.507), sunColor: new THREE.Color(3.5, 3.0, 2.35), sky: new THREE.Color(0.62, 0.68, 0.8), ground: new THREE.Color(0.52, 0.46, 0.38) },
  lungarno: { sunDir: new THREE.Vector3(0.45, 0.71, 0.54), sunColor: new THREE.Color(3.5, 3.0, 2.35), sky: new THREE.Color(0.8, 0.9, 1.08), ground: new THREE.Color(0.62, 0.55, 0.45) },
  uffizi: { sunDir: new THREE.Vector3(-0.333, 0.866, 0.373), sunColor: new THREE.Color(3.5, 3.0, 2.35), sky: new THREE.Color(0.66, 0.72, 0.84), ground: new THREE.Color(0.52, 0.47, 0.4) },
  ponte: { sunDir: new THREE.Vector3(0.923, 0.242, 0.3).normalize(), sunColor: new THREE.Color(3.7, 2.35, 1.35), sky: new THREE.Color(0.74, 0.62, 0.58), ground: new THREE.Color(0.78, 0.58, 0.4) },
  // il fuoco sta alle spalle e ai lati: i colori li cambia strada facendo cityInferno
  inferno: { sunDir: new THREE.Vector3(0.36, 0.52, 0.78).normalize(), sunColor: new THREE.Color(2.5, 1.32, 0.66), sky: new THREE.Color(0.62, 0.3, 0.2), ground: new THREE.Color(1.35, 0.5, 0.17) },
};
/** foschia: azzurra di mattina, dorata la sera */
const FOSCHIA = COMUNI.uFog.value.clone(), VELO = COMUNI.uFogK.value, VELO_SERA = 0.0008;
/** giro del cielo: nei due luoghi il sole sta alle spalle o di lato, e davanti restano azzurro e nuvole basse */
const GIRO: Record<WorldId, number> = { servi: 0.08, lungarno: 0.36, uffizi: 0.02, ponte: 0, inferno: 0 };
/** tratto in cui i due luoghi si vedono insieme, attraverso il sottopasso */
const VEDE_DA = 246, LASCIA = 296, CIELO_NUOVO = 269;

/** Servono solo a mandare le forme alla scheda video: con le normali e senza. */
const SOLO_FORMA = new THREE.MeshBasicMaterial(), SOLO_LISCIA = new THREE.MeshBasicMaterial();
/** Restano vive: finché ci sono loro, i programmi già compilati si riusano. */
const PROVINI: THREE.Material[] = [];
const SGUARDO = new THREE.Vector3();
/**
 * Compila subito, durante il caricamento, i programmi del secondo luogo e quelli dei riflessi, su quadratini finti.
 * Compilarli mentre si corre, su un telefono, vuol dire fermarsi per mezzo secondo.
 */
function provaColori(r: THREE.WebGLRenderer): void {
  const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), c = new THREE.Color(1, 1, 1), su = new THREE.Vector3(0, 1, 0);
  t.needsUpdate = true;
  const forma = new THREE.PlaneGeometry(0.01, 0.01), scena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
  // le forme senza normali vogliono un programma (e un materiale) a parte
  const liscia = forma.clone().deleteAttribute('normal');
  const metti = (fa: () => THREE.Material, istanze = false): void => {
    for (const f of istanze ? [forma] : [forma, liscia]) {
      const m = fa(), o = istanze ? new THREE.InstancedMesh(f, m, 1) : new THREE.Mesh(f, m);
      PROVINI.push(m);
      o.position.z = -1;
      o.frustumCulled = false;
      scena.add(o);
    }
  };
  metti(() => matFacciata(t, t, 1, su, [1, 1, 1]), true);
  metti(() => matKit(t, 1), true);
  for (const f of [() => matTerra(t, t, 1, su), () => matKit(t, 1), () => matKit(t, 1, false), () => matCotto(t, t, 1), () => matFoto(t, c), () => matRiva(t, c), () => creaCielo(t).mesh.material as THREE.Material]) metti(f);
  const riflesso = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  const U = Object.fromEntries(['uSpecchio', 'uOnde'].map((k) => [k, { value: t }]));
  const acqua = (): THREE.Material => matAcqua({ ...COMUNI, ...U, uP: { value: new THREE.Matrix4() }, uOcchio: { value: new THREE.Vector3() }, uCorpo: { value: c }, uSole: { value: su }, uVero: { value: 1 }, uCielo: { value: c } });
  const prima = r.getRenderTarget();
  r.setRenderTarget(riflesso);
  r.render(scena, cam);
  // le forme del secondo luogo si caricano con questo, a gruppi e da sole
  for (const m of [SOLO_FORMA, SOLO_LISCIA]) {
    scena.overrideMaterial = m;
    for (const o of scena.children as THREE.Mesh[]) o.visible = (m === SOLO_LISCIA) === (o.geometry === liscia);
    r.render(scena, cam);
  }
  scena.overrideMaterial = null;
  for (const o of scena.children) o.visible = true;
  const due = { value: new THREE.Vector2() }, tre = { value: new THREE.Vector3() };
  for (const f of [acqua, () => matTransenne(t, tre), () => matOmbraTransenne(tre, due)]) metti(f);
  r.setRenderTarget(prima);
  r.render(scena, cam);
  riflesso.dispose();
  forma.dispose();
  liscia.dispose();
}

/**
 * Manda alla scheda video forme, texture e programmi un pezzo alla volta, mentre si gioca nel primo luogo o si guarda
 * il titolo: così quando il luogo compare non c'è nessuno scatto.
 */
async function riscalda(r: THREE.WebGLRenderer, l: Luogo & { acqua?: Lungarno['acqua'] }): Promise<void> {
  const g = l.group;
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
  for (const p of pezzi) {
    scena.overrideMaterial = p.geometry.getAttribute('normal') ? SOLO_FORMA : SOLO_LISCIA;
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
  await programmi;
  // un riflesso intero, quando nessuno guarda
  l.acqua?.aggiorna(cam, g);
}

/** Con l'indirizzo sbagliato o senza rete un luogo non arriva: si gioca lo stesso in una versione semplice. */
export async function createCity(r: THREE.WebGLRenderer, progress: (k: number) => void, primo: WorldId): Promise<City> {
  const group = new THREE.Group();
  const m = new Magazzino(r, progress);
  const luoghi: { servi?: Luogo; lungarno?: Lungarno; uffizi?: Luogo; ponte?: Ponte; inferno?: Inferno } = {};
  const vuoto = (w: WorldId): THREE.Group => {
    const g = w === 'servi' ? greyServi() : w === 'lungarno' ? greyLungarno() : new THREE.Group();
    if (w === 'uffizi' || w === 'ponte' || w === 'inferno') g.add(new THREE.Mesh(new THREE.PlaneGeometry(300, 900).rotateX(-Math.PI / 2).translate(0, 0, -200), new THREE.MeshLambertMaterial({ color: 0xb9ad98 })));
    g.add(new THREE.HemisphereLight(0xcfe3ff, 0x9a8870, 3.2));
    g.visible = false;
    group.add(g);
    return g;
  };
  const grigi: Partial<Record<WorldId, THREE.Group>> = {};
  let cielo: ReturnType<typeof creaCielo> | null = null;
  let caldo = false;
  const attese: Partial<Record<WorldId, Promise<void>>> = {};
  const crea = async (w: WorldId): Promise<void> => {
    try {
      let l: Luogo;
      if (w === 'servi') l = await creaServi(m);
      else if (w === 'uffizi') l = await creaUffizi(m, LUCI.uffizi);
      else if (w === 'ponte') l = await creaPonte(m, r);
      else if (w === 'inferno') l = await creaInferno(m, LUCI.inferno);
      else l = await creaLungarno(m, r, cielo?.map ?? (await m.foto('cielo.webp')), LUCI.lungarno);
      l.group.visible = false;
      group.add(l.group);
      // il primo luogo si scalda dietro alla schermata di caricamento, tutto insieme
      if (caldo) await riscalda(r, l);
      (luoghi as Record<WorldId, Luogo>)[w] = l;
    } catch (e) {
      console.warn(`Un luogo non si è caricato (${w}): uso quello semplice.`, e);
      grigi[w] = vuoto(w);
    }
  };
  const carica = (w: WorldId): Promise<void> => (attese[w] ??= crea(w));
  await Promise.all([
    m.foto('cielo.webp').then((t) => {
      cielo = creaCielo(t);
      group.add(cielo.mesh);
    }).catch((e) => console.warn('Il cielo non si è caricato.', e)),
    carica(primo),
  ]);
  caldo = true;
  provaColori(r);
  m.conCalma();
  progress(1);
  // come si attacca il sottopasso del Lungarno a quello di via dei Servi
  const era = PERCORSO.id, tappa = TAPPA;
  scegliPercorso('duomo');
  const a = frameAt(SWAP_S - 1e-6), b = frameAt(SWAP_S);
  scegliPercorso(era, tappa);
  const giro = a.yaw - b.yaw;
  const unione = new THREE.Matrix4().makeRotationY(giro).setPosition(a.x - (Math.cos(giro) * b.x + Math.sin(giro) * b.z), 0, a.z - (-Math.sin(giro) * b.x + Math.cos(giro) * b.z));
  const inversa = unione.clone().invert();
  const metti = (g: THREE.Object3D, M: THREE.Matrix4 | null): void => {
    g.position.set(0, 0, 0);
    g.quaternion.identity();
    if (M) M.decompose(g.position, g.quaternion, g.scale);
  };

  let ora: WorldId = primo;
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
      const altrove = ora === 'uffizi' || ora === 'ponte' || ora === 'inferno', servi = ora === 'servi', insieme = !altrove && s > VEDE_DA && s < LASCIA;
      if (S) {
        S.group.visible = servi || insieme;
        metti(S.group, servi ? null : inversa);
        // chi si volta verso il sottopasso (la camera della sconfitta) vede davvero via dei Servi
        S.passaggio?.(!servi && cam.getWorldDirection(SGUARDO).z > -0.2);
      }
      if (L) {
        L.group.visible = ora === 'lungarno' || insieme;
        metti(L.group, servi ? unione : null);
        L.passaggio?.(insieme, servi);
      }
      if (grigi.servi) grigi.servi.visible = servi;
      if (grigi.lungarno) grigi.lungarno.visible = ora === 'lungarno';
      if (luoghi.ponte) luoghi.ponte.acqua.attiva = riflessi.valore;
      // la sera ha il suo cielo, e l'Inferno la sua volta
      const sera = ora === 'ponte' && !!luoghi.ponte, sotto = ora === 'inferno' && !!luoghi.inferno;
      COMUNI.uFog.value.copy(sera ? FOSCHIA_SERA : FOSCHIA);
      COMUNI.uFogK.value = sera ? VELO_SERA : VELO;
      for (const w of ['uffizi', 'ponte', 'inferno'] as const) {
        const g = grigi[w], l = luoghi[w];
        if (g) g.visible = ora === w;
        if (!l) continue;
        l.group.visible = ora === w;
        if (ora === w) l.update(dt, time, s, cam);
      }
      if (cielo) cielo.mesh.visible = !sera && !sotto;
      const g = servi && s > CIELO_NUOVO ? GIRO.lungarno + giro / (2 * Math.PI) : GIRO[ora];
      cielo?.gira(g);
      if (S?.group.visible) S.update(dt, time, s, cam);
      if (L?.group.visible) {
        L.cieloRiflesso.gira(g);
        L.acqua.attiva = riflessi.valore;
        L.update(dt, time, s, cam);
      }
    },
    ready: (w) => !!(luoghi[w] || grigi[w]),
    load: (w, avanza) => {
      if (avanza) m.onProgress(avanza);
      return carica(w);
    },
    stelle: (k) => { if (luoghi.inferno) luoghi.inferno.stelle.value = k; },
    fiamme: (w) => (w === 'inferno' ? luoghi.inferno?.fiamme : undefined),
    esposizione: (w) => (w === 'inferno' ? luoghi.inferno?.esposizione : undefined),
    folla: (x, z, k) => luoghi[ora]?.folla?.(x, z, k),
    libero: (w, x, z) => luoghi[w]?.libero?.(x, z) ?? true,
    filtro: (n) => m.filtro(n),
    riflessi: (si) => { riflessi.valore = si; },
  };
}
