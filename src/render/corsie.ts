/**
 * Le cinque corsie disegnate a terra, come in un gioco da sala: righe sottilissime, che si vedono appena appena, per tutta la corsa.
 * Solo nei primi metri del primo livello, per prendere la mano, ci sono anche le istruzioni: un velo di luce con le freccette dove conviene
 * passare e un velo rosso dove c'è qualcuno. Una sola draw call.
 */
import * as THREE from 'three';
import { CORSIA, CORSIE, COURSE_LEN, GUIDA, LANE_HALF, PERCORSO, siSpiega } from '../game/levels';
import { leggiCorsie, nuoveCorsie } from '../game/corsie';
import type { Sim } from '../game/sim';
import { frameAt, SWAP_S, toWorld, UTURN, UTURN_END, type Frame } from './path';

/** metri di strada disegnati alle spalle e davanti a chi corre */
const DIETRO = 6, DAVANTI = 34, RIGHE = DIETRO + DAVANTI + 2;
/** un filo oltre la corsia, per far stare i due bordi */
const LARGO = LANE_HALF + 0.08;

const VERT = /* glsl */ `
attribute vec3 iVia;   // di lato (m), metri di strada, quanto si vede
varying vec3 vVia;
void main(){ vVia = iVia; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;

const FRAG = /* glsl */ `
uniform float time, uS, uFine; uniform vec4 uCorsia[5];   // luce, rosso, dove finisce, freccette
varying vec3 vVia;
void main(){
  float x = vVia.x / ${CORSIA}, s = vVia.y, d = s - uS;   // x in corsie: le righe stanno a mezzi interi
  float lontano = vVia.z * smoothstep(${DAVANTI.toFixed(1)}, 14.0, d) * smoothstep(-${DIETRO.toFixed(1)}, -1.0, d);
  float ax = fwidth(vVia.x) + 0.004;
  // le righe: un filo chiaro largo un paio di centimetri con un'ombra appena accennata; da lontano, sotto al punto, sbiadiscono e non luccicano
  float r = abs(x + 0.5 - floor(x + 1.0)) * ${CORSIA}, sottile = min(1.0, 0.03 / ax);
  float riga = smoothstep(0.010 + ax, 0.010, r) * sottile;
  float ombra = smoothstep(0.045 + ax, 0.02, r) * sottile;
  float guida = 1.0 - smoothstep(uFine - ${GUIDA.sfuma.toFixed(1)}, uFine, s);   // le istruzioni ci sono solo all'inizio
  // la corsia in cui cade questo punto
  int i = int(clamp(floor(x + 2.5), 0.0, 4.0));
  vec4 c = i == 0 ? uCorsia[0] : i == 1 ? uCorsia[1] : i == 2 ? uCorsia[2] : i == 3 ? uCorsia[3] : uCorsia[4];
  float m = fract(x + 0.5) - 0.5, dentro = smoothstep(0.46, 0.36, abs(m)) * step(abs(x), 2.5);
  float manca = c.z - s;                                  // metri fino a chi chiude la corsia
  float via = smoothstep(0.5, 2.6, d) * smoothstep(0.0, 1.6, manca);
  float luce = c.x * dentro * via;
  float f = fract((s - abs(m) * -0.9) * 0.62 - time * 1.5);
  float punta = c.w * via * smoothstep(0.30, 0.27, abs(m)) * smoothstep(0.0, 0.05, f) * smoothstep(0.24, 0.19, f);
  float rosso = c.y * dentro * smoothstep(0.4, 1.2, d) * step(0.0, manca) * smoothstep(4.2, 0.3, manca);
  float sbarra = c.y * smoothstep(0.42, 0.40, abs(m)) * smoothstep(0.075, 0.05, abs(manca - 0.42));
  vec3 col = vec3(1.0, 0.97, 0.88); float a = riga * 0.2;
  col = mix(vec3(0.05, 0.04, 0.08), col, step(0.001, riga)); a = max(a, ombra * 0.07);
  float v = max(luce * 0.2, punta * 0.55) * guida, q = max(rosso * 0.2, sbarra * 0.5) * guida;
  float t = a + v + q + 1e-4;
  col = (col * a + vec3(0.42, 1.0, 0.72) * v + vec3(1.0, 0.24, 0.16) * q) / t;
  gl_FragColor = vec4(col, clamp(t, 0.0, 0.7) * lontano);
}`;

export class DisegnoCorsie {
  readonly mesh: THREE.Mesh;
  readonly stato = nuoveCorsie();
  private pos = new Float32Array(RIGHE * 2 * 3);
  private via = new Float32Array(RIGHE * 2 * 3);
  private geo = new THREE.BufferGeometry();
  private mat: THREE.ShaderMaterial;
  private corsia = CORSIE.map(() => new THREE.Vector4(0, 0, 1e4, 0));
  private base = NaN;
  private per = '';
  private f: Frame = { world: 'servi', x: 0, z: 0, yaw: 0 };

  constructor() {
    const idx: number[] = [];
    for (let i = 0; i < RIGHE - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('iVia', new THREE.BufferAttribute(this.via, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      uniforms: { time: { value: 0 }, uS: { value: 0 }, uFine: { value: 0 }, uCorsia: { value: this.corsia } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2.5; // sotto alle ombre della gente e ai segni che avvertono
    this.mesh.visible = false;
  }

  reset(): void {
    for (const c of this.corsia) c.set(0, 0, 1e4, 0);
    this.stato.buona = -1;
    this.base = NaN;
  }

  /** La strada da `base` in poi, un metro alla volta: si ricalcola solo quando si passa al metro dopo. */
  private stendi(base: number, s: number): void {
    const qui = frameAt(s, this.f).world, duomo = PERCORSO.id === 'duomo';
    for (let i = 0; i < RIGHE; i++) {
      const q = base - DIETRO + i, f = frameAt(q, this.f);
      // nel sottopasso e al dietrofront la strada si ripiega su se stessa: lì le righe si spengono
      let k = f.world === qui && q > -3 ? 1 : 0;
      if (duomo) {
        k *= THREE.MathUtils.smoothstep(Math.abs(q - (UTURN.at + UTURN_END) / 2), 5, 9) * THREE.MathUtils.smoothstep(Math.abs(q - SWAP_S), 3, 8);
        if (s < UTURN.at ? q > UTURN.at : q < UTURN_END) k = s < UTURN.at || s > UTURN.at + 1 ? 0 : k;
        if (s < SWAP_S !== q < SWAP_S) k = 0;
      }
      k *= THREE.MathUtils.smoothstep(COURSE_LEN - q, -1, 3);
      for (const l of [0, 1]) {
        const x = l ? LARGO : -LARGO, w = toWorld(f, x), j = (i * 2 + l) * 3;
        this.pos[j] = w.x; this.pos[j + 1] = 0.014; this.pos[j + 2] = w.z;
        this.via[j] = x; this.via[j + 1] = q; this.via[j + 2] = k;
      }
    }
    this.geo.getAttribute('position').needsUpdate = true;
    this.geo.getAttribute('iVia').needsUpdate = true;
  }

  update(sim: Sim, s: number, dt: number, time: number, anticipo: number, acceso: boolean): void {
    const fine = siSpiega(sim.startS) ? GUIDA.metri + GUIDA.sfuma : -99;
    this.mesh.visible = acceso;
    if (!this.mesh.visible) return;
    const base = Math.floor(s);
    if (base !== this.base || this.per !== PERCORSO.id) { this.base = base; this.per = PERCORSO.id; this.stendi(base, s); }
    this.mat.uniforms.time.value = time;
    this.mat.uniforms.uS.value = s;
    this.mat.uniforms.uFine.value = fine;
    if (s > fine + DIETRO) return; // finite le istruzioni restano solo le righe
    const g = leggiCorsie(sim, this.stato), a = GUIDA.anticipo * anticipo;
    const quanto = THREE.MathUtils.smoothstep(a - g.fra, 0, 0.3), e = 1 - Math.exp(-dt * 16);
    CORSIE.forEach((_, i) => {
      const c = this.corsia[i], fine = Math.min(g.fine[i], 1e4), libera = g.fila < Infinity && g.fine[i] - g.fila > 1.3;
      // cambiata la fila davanti, si riparte da spento: un velo che salta da un posto all'altro darebbe noia
      if (Math.abs(fine - c.z) > 1.3) { c.x *= 0.35; c.y = 0; c.w *= 0.35; }
      c.z = fine;
      c.x += ((libera ? (i === g.buona ? 1 : 0.4) : 0) * quanto - c.x) * e;
      c.w += ((i === g.buona ? 1 : 0) * quanto - c.w) * e;
      c.y += ((!libera && g.fila < Infinity ? 1 : 0) * quanto - c.y) * e;
    });
  }
}
