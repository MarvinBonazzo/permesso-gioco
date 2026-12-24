/**
 * Transenne sul Lungarno. La strada vera è larga nove metri, la corsia di gioco cinque: chiudono il pezzo dove
 * non si può andare, così si vede subito fin dove arriva il passaggio. Una fila per l'andata, una per il ritorno.
 * Quando il protagonista resta nudo la folla che accorre le butta giù.
 */
import * as THREE from 'three';
import { LANE_HALF } from '../game/levels';
import { COMUNI } from './cityMat';
import { EAST_Z, UTURN, UTURN_END, WEST_Z } from './path';
import type { LightRig } from './charMaterial';

type P3 = [number, number, number];
type Tinta = readonly [number, number, number];

const PASSO = 2.34;
/** quanto stanno fuori dal bordo della corsia */
const FUORI = 0.27;
/** a metà fra le due file: decide da che parte cadono */
const MEZZO = (EAST_Z + WEST_Z) / 2;
const ACCIAIO: Tinta = [0.5, 0.51, 0.53];
const GIALLO: Tinta = [0.72, 0.43, 0.03];
const BIANCO: Tinta = [0.86, 0.85, 0.82];

/** cartelli: titolo, sotto, fondo, scritta, fascia */
const CARTELLI: readonly [string, string, string, string, string][] = [
  ['Coda Uffizi', 'da qui: 3 ore', '#f7f3e8', '#1c100b', '#5a2391'],
  ['Lavori in corso', 'dal 1302', '#ffc21a', '#1c100b', '#1c100b'],
  ['Vietato spogliarsi', 'anche per sbaglio', '#f7f3e8', '#c8161d', '#c8161d'],
  ['Tramvia', 'fine lavori: presto', '#f7f3e8', '#1f4f8f', '#1f4f8f'],
];
const AW = 1024, AH = 512, CW = 512, CH = 192;

/** Atlante dei cartelli: quattro teli, un angolo bianco per l'acciaio e uno a strisce per le assi. */
async function atlante(): Promise<THREE.CanvasTexture> {
  await Promise.all(['60px "Permesso Grido"', '700 60px "Barlow Condensed"'].map((f) => document.fonts.load(f))).catch(() => undefined);
  const c = document.createElement('canvas');
  c.width = AW;
  c.height = AH;
  // tela disegnata dal processore: crearne una sulla scheda video mentre si corre ferma tutto
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, AW, AH);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const scrivi = (t: string, font: string, px: number, x: number, y: number, largo: number): void => {
    g.font = `700 ${px}px ${font}`;
    const k = Math.min(1, largo / g.measureText(t).width);
    g.font = `700 ${Math.floor(px * k)}px ${font}`;
    g.fillText(t, x, y);
  };
  CARTELLI.forEach(([su, giu, fondo, testo, fascia], i) => {
    const x = (i % 2) * CW, y = Math.floor(i / 2) * CH;
    g.fillStyle = fondo;
    g.fillRect(x, y, CW, CH);
    g.fillStyle = fascia;
    g.fillRect(x, y, CW, 14);
    g.fillRect(x, y + CH - 14, CW, 14);
    g.fillStyle = testo;
    scrivi(su, '"Permesso Grido"', 74, x + CW / 2, y + 74, CW - 40);
    scrivi(giu, '"Barlow Condensed"', 60, x + CW / 2, y + 140, CW - 60);
    // occhielli
    g.fillStyle = '#8d8f94';
    for (const [ox, oy] of [[14, 30], [CW - 14, 30], [14, CH - 30], [CW - 14, CH - 30]]) {
      g.beginPath();
      g.arc(x + ox, y + oy, 6, 0, 7);
      g.fill();
    }
  });
  // assi bianche e rosse dei cantieri
  g.save();
  g.beginPath();
  g.rect(CW, CH * 2, CW, AH - CH * 2);
  g.clip();
  g.fillStyle = '#c4161c';
  for (let k = -2; k < 9; k++) {
    const x = CW + k * 86;
    g.beginPath();
    g.moveTo(x, AH);
    g.lineTo(x + 43, AH);
    g.lineTo(x + 43 + 60, CH * 2);
    g.lineTo(x + 60, CH * 2);
    g.fill();
  }
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = matchMedia('(pointer: coarse)').matches ? 2 : 8;
  return t;
}
const uv = (x: number, y: number): [number, number] => [x / AW, 1 - y / AH];
const VUOTO = uv(120, CH * 2 + 64);

/** Raccoglie i pezzi di una fila: forme con la luce già nei vertici, e nastri sottili per le ombre a terra. */
class Fila {
  private p: number[] = [];
  private u: number[] = [];
  private c: number[] = [];
  private a: number[] = [];
  private i: number[] = [];
  private op: number[] = [];
  private oa: number[] = [];
  private oi: number[] = [];
  /** centro del pezzo, linea di terra, 1 = particolare che da lontano non si disegna */
  perno: P3 = [0, 0, 0];
  sole = 1;
  private S: THREE.Vector3;
  constructor(private luce: LightRig) {
    this.S = luce.sunDir.clone().normalize();
  }

  /** luce del sole e del cielo su una faccia; `velo` = quanto sole passa dal rovescio (teli) */
  private tinta(n: THREE.Vector3, t: Tinta, velo = 0): void {
    const d = n.dot(this.S), s = (Math.max(d, 0) + velo * Math.max(-d, 0)) * this.sole, k = n.y * 0.5 + 0.5, l = this.luce;
    this.c.push(
      t[0] * (l.sunColor.r * s + l.ground.r + (l.sky.r - l.ground.r) * k),
      t[1] * (l.sunColor.g * s + l.ground.g + (l.sky.g - l.ground.g) * k),
      t[2] * (l.sunColor.b * s + l.ground.b + (l.sky.b - l.ground.b) * k),
    );
  }

  tubo(q: readonly P3[], r: number | readonly number[], lati: number, t: Tinta, fine = 0): void {
    const v = q.map((e) => new THREE.Vector3(...e));
    const A = new THREE.Vector3(), Z = new THREE.Vector3(), W = new THREE.Vector3(), N = new THREE.Vector3();
    const base = this.p.length / 3;
    const raggio = (k: number): number => (typeof r === 'number' ? r : r[k]);
    v.forEach((e, k) => {
      A.copy(v[Math.min(k + 1, v.length - 1)]).sub(v[Math.max(k - 1, 0)]).normalize();
      Z.set(0, 0, 1);
      if (Math.abs(A.z) > 0.9) Z.set(0, 1, 0);
      W.crossVectors(A, Z).normalize();
      Z.crossVectors(W, A);
      for (let j = 0; j < lati; j++) {
        const g = (j / lati) * Math.PI * 2;
        N.copy(W).multiplyScalar(Math.cos(g)).addScaledVector(Z, Math.sin(g));
        this.p.push(e.x + N.x * raggio(k), e.y + N.y * raggio(k), e.z + N.z * raggio(k));
        this.u.push(...VUOTO);
        this.a.push(this.perno[0], this.perno[1], fine);
        this.tinta(N, t);
      }
      if (!k) return;
      const o = base + (k - 1) * lati;
      for (let j = 0; j < lati; j++) {
        const j2 = (j + 1) % lati;
        this.i.push(o + j, o + j2, o + lati + j, o + j2, o + lati + j2, o + lati + j);
      }
      // ombra: un nastro largo quanto il tubo, di piatto verso il sole
      W.crossVectors(A.copy(e).sub(v[k - 1]), this.S);
      if (W.lengthSq() < 1e-8) return;
      W.normalize();
      const n = this.op.length / 3;
      for (const [c, s, h] of [[v[k - 1], -1, raggio(k - 1)], [v[k - 1], 1, raggio(k - 1)], [e, 1, raggio(k)], [e, -1, raggio(k)]] as const) {
        this.op.push(c.x + W.x * s * h, c.y + W.y * s * h, c.z + W.z * s * h);
        this.oa.push(this.perno[0], this.perno[1], fine);
      }
      this.oi.push(n, n + 1, n + 2, n, n + 2, n + 3);
    });
  }

  /** telo o asse appesi alla transenna: davanti verso la corsia (lato = ±1 lungo z), dietro bianco */
  telo(x0: number, x1: number, y0: number, y1: number, z: number, lato: number, r: readonly [number, number, number, number], dietro: boolean): void {
    const n = new THREE.Vector3();
    for (const f of [1, -1]) {
      const zf = z + lato * f * 0.028, b = this.p.length / 3;
      n.set(0, 0, lato * f);
      // chi guarda da davanti legge da sinistra a destra
      const sx = lato * f > 0 ? x0 : x1, dx = lato * f > 0 ? x1 : x0;
      const liscio = f < 0 && !dietro;
      for (const [x, y, a, c] of [[sx, y0, r[0], r[3]], [dx, y0, r[2], r[3]], [dx, y1, r[2], r[1]], [sx, y1, r[0], r[1]]]) {
        this.p.push(x, y, zf);
        this.u.push(...(liscio ? VUOTO : uv(a, c)));
        this.a.push(this.perno[0], this.perno[1], 0);
        this.tinta(n, BIANCO, 0.42);
      }
      this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const o = this.op.length / 3;
    this.op.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z);
    for (let k = 0; k < 4; k++) this.oa.push(this.perno[0], this.perno[1], 0);
    this.oi.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }

  forme(): [THREE.BufferGeometry, THREE.BufferGeometry] {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aPerno', new THREE.Float32BufferAttribute(this.a, 3));
    g.setIndex(this.i);
    const o = new THREE.BufferGeometry();
    o.setAttribute('position', new THREE.Float32BufferAttribute(this.op, 3));
    o.setAttribute('aPerno', new THREE.Float32BufferAttribute(this.oa, 3));
    o.setIndex(this.oi);
    return [g, o];
  }
}

function transenna(f: Fila, x: number, z: number, lato: number, k: number): void {
  const a = x - 1.1, b = x + 1.1;
  f.perno = [x, z, 0];
  f.tubo([[a, 0.16, z], [a, 0.98, z], [a + 0.04, 1.07, z], [a + 0.13, 1.1, z], [b - 0.13, 1.1, z], [b - 0.04, 1.07, z], [b, 0.98, z], [b, 0.16, z]], 0.021, 5, ACCIAIO);
  f.tubo([[a, 0.2, z], [b, 0.2, z]], 0.016, 4, ACCIAIO);
  const cartello = k % 4 === 1, asse = k % 4 === 3;
  // dietro al telo le sbarre non si vedono: se ne fa a meno
  if (!cartello) for (let i = 1; i < 13; i++) f.tubo([[a + i * 0.1692, 0.2, z], [a + i * 0.1692, asse ? 0.8 : 1.1, z]], 0.0085, 3, ACCIAIO, 1);
  for (const u of [-0.78, 0.78]) {
    f.tubo([[x + u, 0.022, z - 0.3], [x + u, 0.05, z - 0.06], [x + u, 0.05, z + 0.06], [x + u, 0.022, z + 0.3]], 0.02, 4, ACCIAIO);
    f.tubo([[x + u, 0.04, z], [x + u, 0.2, z]], 0.02, 4, ACCIAIO);
  }
  if (cartello) {
    const n = ((k - 1) / 4) % CARTELLI.length, cx = (n % 2) * CW, cy = Math.floor(n / 2) * CH;
    f.telo(x - 0.98, x + 0.98, 0.27, 1.02, z, lato, [cx + 1, cy + 1, cx + CW - 1, cy + CH - 1], false);
  }
  if (asse) f.telo(x - 1.07, x + 1.07, 0.84, 1.04, z, lato, [CW + 4, CH * 2 + 4, AW - 4, AH - 4], true);
}

function paletto(f: Fila, x: number, z: number): void {
  f.perno = [x, z, 0];
  f.tubo([[x, 0, z], [x, 0.84, z], [x, 0.92, z], [x, 0.98, z], [x, 1.02, z]], [0.062, 0.058, 0.07, 0.06, 0.008], 7, ACCIAIO);
  f.tubo([[x, 0.7, z], [x, 0.78, z]], 0.064, 7, GIALLO);
}

const CADE = /* glsl */ `
attribute vec3 aPerno;
uniform vec2 uFolla; // dov'è il protagonista, quanto è arrivata la folla
vec3 cade(vec3 P){
  float k = uFolla.y * step(abs(aPerno.x - uFolla.x), 5.7);
  k = clamp(k * 1.4 - 0.4 * fract(aPerno.x * 0.713), 0.0, 1.0);
  float a = k * k * 1.54, v = sign(aPerno.y - ${MEZZO.toFixed(2)}), d = (P.z - aPerno.y) * v;
  return vec3(P.x, max(P.y * cos(a) - d * sin(a), min(P.y, 0.02)), aPerno.y + v * (d * cos(a) + P.y * sin(a)));
}`;

export interface Transenne {
  group: THREE.Group;
  /** sceglie la fila giusta: andata, o ritorno appena la camera si è girata */
  aggiorna(s: number, cam: THREE.PerspectiveCamera): void;
  /** la folla della sconfitta: dov'è lui e quanto è già arrivata (0..1) */
  folla(x: number, k: number): void;
}

type Vista = { value: THREE.Vector2 };
export const matTransenne = (map: THREE.Texture, uFolla: Vista): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  uniforms: { ...COMUNI, map: { value: map }, uFolla },
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec3 color; varying vec3 vW; varying vec2 vUv; varying vec3 vL;
    ${CADE}
    void main(){
      vec4 w = modelMatrix * vec4(cade(position), 1.0); vW = w.xyz; vUv = uv; vL = color;
      // le sbarre lontane sarebbero più sottili di un pixel: sfarfallano e basta
      gl_Position = aPerno.z > 0.5 && distance(cameraPosition, w.xyz) > 46.0 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D map; uniform vec3 uFog; uniform float uFogK; varying vec3 vW; varying vec2 vUv; varying vec3 vL;
    void main(){
      vec3 c = texture2D(map, vUv).rgb * vL;
      c = mix(c, uFog, 1.0 - exp(-max(distance(cameraPosition, vW) - 14.0, 0.0) * uFogK));
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
export const matOmbraTransenne = (uFolla: Vista, uS: Vista): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  uniforms: { uFolla, uS },
  vertexShader: /* glsl */ `
    uniform vec2 uS;
    ${CADE}
    void main(){
      vec3 P = cade(position);
      vec4 w = modelMatrix * vec4(P.x - uS.x * P.y, 0.012, P.z - uS.y * P.y, 1.0);
      gl_Position = aPerno.z > 0.5 && distance(cameraPosition, w.xyz) > 34.0 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `void main(){ gl_FragColor = vec4(0.05, 0.05, 0.12, 0.46); }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  // come le ombre delle persone: ogni pixel si scurisce una volta sola
  stencilWrite: true, stencilFunc: THREE.NotEqualStencilFunc, stencilRef: 1,
  stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.ReplaceStencilOp,
});

export async function creaTransenne(luce: LightRig, sole: (x: number, z: number) => number): Promise<Transenne> {
  const S = luce.sunDir.clone().normalize();
  const uFolla = { value: new THREE.Vector2() };
  const mat = matTransenne(await atlante(), uFolla), ombra = matOmbraTransenne(uFolla, { value: new THREE.Vector2(S.x / S.y, S.z / S.y) });

  const group = new THREE.Group();
  const monta = (fai: (f: Fila) => void): THREE.Group => {
    const f = new Fila(luce), g = new THREE.Group();
    fai(f);
    const [forma, nastri] = f.forme();
    const m = new THREE.Mesh(forma, mat), o = new THREE.Mesh(nastri, ombra);
    m.frustumCulled = o.frustumCulled = false;
    o.renderOrder = 3;
    g.add(m, o);
    group.add(g);
    return g;
  };
  const andata = monta((f) => {
    const z = EAST_Z + LANE_HALF + FUORI;
    let k = 0;
    for (let x = 11.5; x < 158; x += PASSO) {
      // al banchino basta il banchino
      if (x > 23.4 && x < 32.4) continue;
      f.sole = sole(x, z);
      transenna(f, x, z, -1, k++);
    }
    // dall'altra parte c'è il marciapiede: paletti, come quelli veri davanti al Castellani
    const zp = EAST_Z - LANE_HALF - 0.42;
    for (let x = 12.6; x < 158; x += 2.35) {
      f.sole = sole(x, zp);
      paletto(f, x, zp);
    }
  });
  const ritorno = monta((f) => {
    const z = WEST_Z - LANE_HALF - FUORI;
    let k = 0;
    for (let x = 157; x > 39; x -= PASSO) {
      f.sole = sole(x, z);
      transenna(f, x, z, 1, k++);
    }
  });
  let girato = false;
  return {
    group,
    aggiorna(s, cam) {
      if (s < UTURN.at) girato = false;
      else if (s > UTURN_END + 3 || cam.matrixWorld.elements[8] > 0) girato = true;
      andata.visible = !girato;
      ritorno.visible = girato;
    },
    folla(x, k) {
      uFolla.value.set(x, k);
    },
  };
}
