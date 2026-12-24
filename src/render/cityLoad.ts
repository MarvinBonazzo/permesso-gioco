/** Scarica texture KTX2 e modelli meshopt della città, contando quanto manca. */
import * as THREE from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const BASE = import.meta.env.BASE_URL;

export class Magazzino {
  private ktx: KTX2Loader;
  private gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private fatti = 0;
  private totale = 0;
  constructor(private r: THREE.WebGLRenderer, private avanza: (k: number) => void) {
    this.ktx = new KTX2Loader().detectSupport(r);
    this.ani = Math.min(matchMedia('(pointer: coarse)').matches ? 4 : 8, r.capabilities.getMaxAnisotropy());
  }
  /** quanto restano nitidi muri e lastricato visti di taglio */
  private ani: number;
  private filtrate = new Set<THREE.Texture>();
  /** Cambia il filtro anche alle immagini già caricate, senza rimandarle alla scheda video. */
  filtro(n: number): void {
    n = Math.min(n, this.r.capabilities.getMaxAnisotropy());
    const gl = this.r.getContext(), e = gl.getExtension('EXT_texture_filter_anisotropic');
    if (!e || n === this.ani) return;
    this.ani = n;
    for (const t of this.filtrate) {
      t.anisotropy = n;
      const g = (this.r.properties.get(t) as { __webglTexture?: WebGLTexture }).__webglTexture;
      if (!g) continue;
      this.r.state.bindTexture(gl.TEXTURE_2D, g);
      gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, n);
    }
  }
  /** Da qui in poi si gioca: le immagini si scompattano una alla volta, per non rubare il processore alla corsa. */
  conCalma(): void {
    this.ktx.setWorkerLimit(1);
  }
  onProgress(f: (k: number) => void): void {
    this.avanza = f;
    this.fatti = this.totale = 0;
  }
  private async conta<T>(p: Promise<T>): Promise<T> {
    this.totale++;
    const v = await p;
    this.fatti++;
    this.avanza(this.fatti / this.totale);
    return v;
  }
  /** riprova due volte: sulle reti dei telefoni capita di perdere un file */
  private async insisti<T>(f: () => Promise<T>): Promise<T> {
    for (let i = 0; ; i++) {
      try {
        return await f();
      } catch (e) {
        if (i >= 2) throw e;
        await new Promise((r) => setTimeout(r, 500 * (i + 1)));
      }
    }
  }
  private gia = new Map<string, Promise<unknown>>();
  /** ogni file si scarica una volta sola, anche se serve a tutti e due i luoghi */
  private una<T>(nome: string, f: () => Promise<T>): Promise<T> {
    let p = this.gia.get(nome) as Promise<T> | undefined;
    if (!p) {
      p = f();
      this.gia.set(nome, p);
      p.catch(() => this.gia.delete(nome));
    }
    return p;
  }
  tex(nome: string, ripeti = false): Promise<THREE.Texture> {
    return this.una(nome, () => this.conta(this.insisti(() => this.ktx.loadAsync(`${BASE}citta/${nome}.ktx2`)).then((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = this.ani;
      this.filtrate.add(t);
      if (ripeti) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.needsUpdate = true;
      return t as THREE.Texture;
    })));
  }
  foto(nome: string): Promise<THREE.Texture> {
    return this.conta(this.insisti(() => new THREE.TextureLoader().loadAsync(`${BASE}citta/${nome}`)));
  }
  json<T>(nome: string): Promise<T> {
    return this.conta(this.insisti(async () => {
      const r = await fetch(`${BASE}citta/${nome}`);
      if (!r.ok) throw new Error(`${nome}: ${r.status}`);
      return (await r.json()) as T;
    }));
  }
  /** nome -> geometria, con le posizioni già riportate in metri */
  modelli(nome: string): Promise<Record<string, THREE.BufferGeometry>> {
    return this.una(nome, () => this.conta(this.insisti(() => this.gltf.loadAsync(`${BASE}citta/${nome}`)).then((g) => {
      const out: Record<string, THREE.BufferGeometry> = {};
      g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const geo = o.geometry as THREE.BufferGeometry;
        const p = geo.getAttribute('position');
        const a = new Float32Array(p.count * 3);
        const v = new THREE.Vector3();
        for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(a, i * 3);
        geo.setAttribute('position', new THREE.BufferAttribute(a, 3));
        geo.computeBoundingSphere();
        geo.boundingBox = null;
        out[o.name || o.parent?.name || ''] = geo;
      });
      return out;
    })));
  }
}

/** Mappa sole/ombra a terra, per accendere e spegnere il sole sui personaggi. */
export class MappaSole {
  private d: Uint8Array;
  constructor(private m: { x0: number; z0: number; passo: number; w: number; h: number; d: string }) {
    this.d = Uint8Array.from(atob(m.d), (c) => c.charCodeAt(0));
  }
  at(x: number, z: number): number {
    const m = this.m;
    const u = Math.max(0, Math.min(m.w - 1.001, (x - m.x0) / m.passo));
    const v = Math.max(0, Math.min(m.h - 1.001, (m.z0 - z) / m.passo));
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    const q = (p: number, r: number): number => this.d[r * m.w + p];
    return ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b) / 255;
  }
}
