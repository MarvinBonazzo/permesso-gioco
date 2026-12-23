/** La città: due luoghi veri, caricati uno dopo l'altro mentre si gioca. */
import * as THREE from 'three';
import type { City } from './cityApi';
import type { LightRig } from './charMaterial';
import type { WorldId } from './path';
import { creaCielo, COMUNI } from './cityMat';
import { Magazzino } from './cityLoad';
import { creaServi, type Luogo } from './cityServi';
import { greyLungarno, greyServi } from './greyworld';

const LUCI: Record<WorldId, LightRig> = {
  servi: { sunDir: new THREE.Vector3(-0.269, 0.819, 0.507), sunColor: new THREE.Color(3.5, 3.0, 2.35), sky: new THREE.Color(0.62, 0.68, 0.8), ground: new THREE.Color(0.52, 0.46, 0.38) },
  lungarno: { sunDir: new THREE.Vector3(0.45, 0.71, 0.54), sunColor: new THREE.Color(3.5, 3.0, 2.35), sky: new THREE.Color(0.95, 1.08, 1.3), ground: new THREE.Color(0.75, 0.66, 0.54) },
};
/** giro del cielo: nei due luoghi il sole sta alle spalle o di lato, e davanti restano azzurro e nuvole basse */
const GIRO: Record<WorldId, number> = { servi: 0.08, lungarno: 0.36 };

export async function createCity(r: THREE.WebGLRenderer, progress: (k: number) => void): Promise<City> {
  const group = new THREE.Group();
  const m = new Magazzino(r, progress);
  const luoghi: Partial<Record<WorldId, Luogo>> = {};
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
  grigi.lungarno = vuoto('lungarno');
  progress(1);
  let ora: WorldId = 'servi';
  return {
    group,
    sunAt: (w, x, z) => luoghi[w]?.sole(x, z) ?? 1,
    light: (w) => LUCI[w],
    show(w) {
      ora = w;
      for (const k of ['servi', 'lungarno'] as const) {
        const l = luoghi[k];
        if (l) l.group.visible = k === w;
        const g = grigi[k];
        if (g) g.visible = k === w && !l;
      }
      cielo?.gira(GIRO[w]);
    },
    update(dt, time, s, cam) {
      COMUNI.uTempo.value = time;
      luoghi[ora]?.update(dt, time, s, cam);
    },
    ready: () => true,
  };
}
