/**
 * Transenne. Le strade vere sono larghe nove metri o più, la corsia di gioco cinque: chiudono il pezzo dove
 * non si può andare, così si vede subito fin dove arriva il passaggio. Sul Lungarno una fila per l'andata e una
 * per il ritorno; nel piazzale degli Uffizi le colonnine col nastro della coda, in piazza le transenne vere.
 * Quando il protagonista resta nudo la folla che accorre le butta giù.
 */
import * as THREE from 'three';
import { LANE_HALF } from '../game/levels';
import { COMUNI } from './cityMat';
import { CURVA_GLSL } from './curva';
import { EAST_Z, frameAt, toWorld, UTURN, UTURN_END, WEST_Z } from './path';
import type { LightRig } from './charMaterial';

type P3 = [number, number, number];
type Tinta = readonly [number, number, number];

const PASSO = 2.34;
/** quanto stanno fuori dal bordo della corsia */
const FUORI = 0.27;
const HALF_PI = Math.PI / 2;
const ACCIAIO: Tinta = [0.5, 0.51, 0.53];
const GIALLO: Tinta = [0.72, 0.43, 0.03];
const BIANCO: Tinta = [0.86, 0.85, 0.82];
const GHISA: Tinta = [0.07, 0.07, 0.075];
const OTTONE: Tinta = [0.62, 0.42, 0.12];
const VIOLA: Tinta = [0.27, 0.035, 0.52];

/** cartelli: titolo, sotto, fondo, scritta, fascia */
type Cartello = readonly [string, string, string, string, string];
const LUNGO_ARNO: readonly Cartello[] = [
  ['Coda Uffizi', 'da qui: 3 ore', '#f7f3e8', '#1c100b', '#5a2391'],
  ['Lavori in corso', 'dal 1302', '#ffc21a', '#1c100b', '#1c100b'],
  ['Vietato spogliarsi', 'anche per sbaglio', '#f7f3e8', '#c8161d', '#c8161d'],
  ['Tramvia', 'fine lavori: presto', '#f7f3e8', '#1f4f8f', '#1f4f8f'],
];
const IN_PIAZZA: readonly Cartello[] = [
  ['Coda Uffizi', 'da qui: 4 ore', '#f7f3e8', '#1c100b', '#5a2391'],
  ['Coda Uffizi', 'da qui: 5 ore', '#f7f3e8', '#1c100b', '#5a2391'],
  ['I’ David vero', 'gl’è all’Accademia', '#f7f3e8', '#1f4f8f', '#1f4f8f'],
  ['Vietato spogliarsi', 'le statue un contano', '#f7f3e8', '#c8161d', '#c8161d'],
];
const AW = 1024, AH = 512, CW = 512, CH = 192;

/** Atlante dei cartelli: quattro teli, un angolo bianco per l'acciaio e uno a strisce per le assi. */
async function atlante(cartelli: readonly Cartello[]): Promise<THREE.CanvasTexture> {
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
  cartelli.forEach(([su, giu, fondo, testo, fascia], i) => {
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
  t.anisotropy = matchMedia('(pointer: coarse)').matches ? 4 : 8;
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
  /** dove sta il pezzo e verso dove cade (angolo nel mondo) */
  private perno: P3 = [0, 0, 0];
  private seno = 0;
  private coseno = 1;
  sole = 1;
  /** direzione del sole, vista dal pezzo che si sta costruendo */
  private S = new THREE.Vector3();
  constructor(private luce: LightRig) {}

  /**
   * Il prossimo pezzo si costruisce attorno all'origine: x lungo la strada, corsia dalla parte di -z. Qui si dice dove va
   * a finire e in che direzione corre la strada, guardandola con la corsia a sinistra. Cade sempre dalla parte opposta alla corsia.
   */
  posa(x: number, z: number, yaw: number, cade = yaw + HALF_PI): void {
    const a = yaw + HALF_PI, s = (this.seno = Math.sin(a)), c = (this.coseno = Math.cos(a)), l = this.luce.sunDir;
    this.perno = [x, z, cade];
    this.S.set(l.x * c - l.z * s, l.y, l.x * s + l.z * c).normalize();
  }
  private punto(q: number[], x: number, y: number, z: number): void {
    q.push(this.perno[0] + x * this.coseno + z * this.seno, y, this.perno[1] - x * this.seno + z * this.coseno);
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
        this.punto(this.p, e.x + N.x * raggio(k), e.y + N.y * raggio(k), e.z + N.z * raggio(k));
        this.u.push(...VUOTO);
        this.a.push(...this.perno, fine);
        this.tinta(N, t);
      }
      if (!k) return;
      const o = base + (k - 1) * lati;
      for (let j = 0; j < lati; j++) {
        const j2 = (j + 1) % lati;
        this.i.push(o + j, o + j2, o + lati + j, o + j2, o + lati + j2, o + lati + j);
      }
      // ombra: un nastro largo quanto il tubo, di piatto verso il sole; chi è già all'ombra non ne fa
      if (this.sole < 0.3) return;
      W.crossVectors(A.copy(e).sub(v[k - 1]), this.S);
      if (W.lengthSq() < 1e-8) return;
      W.normalize();
      const n = this.op.length / 3;
      for (const [c, s, h] of [[v[k - 1], -1, raggio(k - 1)], [v[k - 1], 1, raggio(k - 1)], [e, 1, raggio(k)], [e, -1, raggio(k)]] as const) {
        this.punto(this.op, c.x + W.x * s * h, c.y + W.y * s * h, c.z + W.z * s * h);
        this.oa.push(...this.perno, fine);
      }
      this.oi.push(n, n + 1, n + 2, n, n + 2, n + 3);
    });
  }

  /** telo o asse appesi alla transenna: davanti verso la corsia (lato = ±1 lungo z), dietro bianco */
  telo(x0: number, x1: number, y0: number, y1: number, z: number, lato: number, r: readonly [number, number, number, number] | null, dietro: boolean, t: Tinta = BIANCO): void {
    const n = new THREE.Vector3();
    for (const f of [1, -1]) {
      const zf = z + lato * f * 0.028, b = this.p.length / 3;
      n.set(0, 0, lato * f);
      // chi guarda da davanti legge da sinistra a destra
      const sx = lato * f > 0 ? x0 : x1, dx = lato * f > 0 ? x1 : x0;
      const liscio = !r || (f < 0 && !dietro), q = r ?? [0, 0, 0, 0];
      for (const [x, y, a, c] of [[sx, y0, q[0], q[3]], [dx, y0, q[2], q[3]], [dx, y1, q[2], q[1]], [sx, y1, q[0], q[1]]]) {
        this.punto(this.p, x, y, zf);
        this.u.push(...(liscio ? VUOTO : uv(a, c)));
        this.a.push(...this.perno, 0);
        this.tinta(n, t, 0.42);
      }
      this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    if (this.sole < 0.3) return;
    const o = this.op.length / 3;
    for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) {
      this.punto(this.op, x, y, z);
      this.oa.push(...this.perno, 0);
    }
    this.oi.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }

  /** striscia di stoffa che scende da y0 a y1 */
  nastro(x0: number, x1: number, y0: number, y1: number, h: number, t: Tinta): void {
    const n = new THREE.Vector3();
    for (const f of [1, -1]) {
      const b = this.p.length / 3;
      n.set(0, 0, f);
      for (const [x, y] of f > 0 ? [[x0, y0 - h], [x1, y1 - h], [x1, y1], [x0, y0]] : [[x1, y1 - h], [x0, y0 - h], [x0, y0], [x1, y1]]) {
        this.punto(this.p, x, y, f * 0.004);
        this.u.push(...VUOTO);
        this.a.push(...this.perno, 0);
        this.tinta(n, t, 0.5);
      }
      this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }

  forme(): [THREE.BufferGeometry, THREE.BufferGeometry] {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aPerno', new THREE.Float32BufferAttribute(this.a, 4));
    g.setIndex(this.i);
    const o = new THREE.BufferGeometry();
    o.setAttribute('position', new THREE.Float32BufferAttribute(this.op, 3));
    o.setAttribute('aPerno', new THREE.Float32BufferAttribute(this.oa, 4));
    o.setIndex(this.oi);
    // cadendo si allargano un po'
    for (const q of [g, o]) if (q.getAttribute('position').count) { q.computeBoundingSphere(); q.boundingSphere!.radius += 2.5; }
    return [g, o];
  }
}

function transenna(f: Fila, k: number): void {
  const a = -1.1, b = 1.1, x = 0, z = 0;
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
    f.telo(x - 0.98, x + 0.98, 0.27, 1.02, z, -1, riquadro((k - 1) / 4), false);
  }
  if (asse) f.telo(x - 1.07, x + 1.07, 0.84, 1.04, z, -1, [CW + 4, CH * 2 + 4, AW - 4, AH - 4], true);
}

function paletto(f: Fila): void {
  f.tubo([[0, 0, 0], [0, 0.84, 0], [0, 0.92, 0], [0, 0.98, 0], [0, 1.02, 0]], [0.062, 0.058, 0.07, 0.06, 0.008], 7, ACCIAIO);
  f.tubo([[0, 0.7, 0], [0, 0.78, 0]], 0.064, 7, GIALLO);
}

/** Colonnina da museo: base di ghisa, pomo d'ottone, e il nastro viola fino alla prossima. */
function colonnina(f: Fila, nastro: boolean): void {
  f.tubo([[0, 0, 0], [0, 0.03, 0], [0, 0.055, 0]], [0.17, 0.165, 0.03], 8, GHISA);
  f.tubo([[0, 0.04, 0], [0, 0.93, 0]], 0.024, 5, OTTONE);
  f.tubo([[0, 0.92, 0], [0, 0.955, 0], [0, 1.0, 0], [0, 1.03, 0]], [0.026, 0.045, 0.04, 0.006], 6, OTTONE);
  if (!nastro) return;
  const giu = (k: number): number => 0.86 - 0.075 * (1 - (2 * k - 1) ** 2);
  for (let i = 0; i < 3; i++) {
    const y0 = giu(i / 3), y1 = giu((i + 1) / 3);
    f.nastro(0.02 + (i / 3) * (PASSO - 0.04), 0.02 + ((i + 1) / 3) * (PASSO - 0.04), y0, y1, 0.085, VIOLA);
  }
}

/** Cartello su un'asta, girato verso chi arriva di corsa. */
function cartello(f: Fila, n: number, lato: number): void {
  const a = lato > 0 ? -1.12 : 0.1, b = lato > 0 ? -0.1 : 1.12, m = (a + b) / 2;
  f.tubo([[m, 0, 0.03], [m, 0.03, 0.03], [m, 0.05, 0.03]], [0.2, 0.19, 0.03], 8, GHISA);
  f.tubo([[m, 0.03, 0.03], [m, 1.5, 0.03]], 0.02, 5, ACCIAIO);
  f.telo(a, b, 1.12, 1.52, 0, -1, riquadro(n), false);
}
const riquadro = (i: number): [number, number, number, number] => {
  const n = i % 4, x = (n % 2) * CW, y = Math.floor(n / 2) * CH;
  return [x + 1, y + 1, x + CW - 1, y + CH - 1];
};

const CADE = /* glsl */ `
attribute vec4 aPerno; // dove sta (x, z), verso dove cade, 1 = particolare che da lontano non si disegna
uniform vec3 uFolla; // dov'è il protagonista (x, z), quanto è arrivata la folla
vec3 cade(vec3 P){
  float k = uFolla.z * step(distance(aPerno.xy, uFolla.xy), 6.6);
  k = clamp(k * 1.4 - 0.4 * fract(aPerno.x * 0.713 + aPerno.y * 0.39), 0.0, 1.0);
  vec2 v = vec2(sin(aPerno.z), cos(aPerno.z));
  float a = k * k * 1.54, d = dot(P.xz - aPerno.xy, v), e = d * cos(a) + P.y * sin(a) - d;
  return vec3(P.x + v.x * e, max(P.y * cos(a) - d * sin(a), min(P.y, 0.02)), P.z + v.y * e);
}`;

export interface Transenne {
  group: THREE.Group;
  /** sceglie la fila giusta: andata, o ritorno appena la camera si è girata */
  aggiorna(s: number, cam: THREE.PerspectiveCamera): void;
  /** la folla della sconfitta: dov'è lui e quanto è già arrivata (0..1) */
  folla(x: number, z: number, k: number): void;
}

type Vista = { value: THREE.Vector2 };
type Folla = { value: THREE.Vector3 };
export const matTransenne = (map: THREE.Texture, uFolla: Folla): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  uniforms: { ...COMUNI, map: { value: map }, uFolla },
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec3 color; varying vec3 vW; varying vec2 vUv; varying vec3 vL;
    ${CADE}
    void main(){
      vec4 w = modelMatrix * vec4(cade(position), 1.0); vW = w.xyz; vUv = uv; vL = color;
      // le sbarre lontane sarebbero più sottili di un pixel: sfarfallano e basta
      gl_Position = aPerno.w > 0.5 && distance(cameraPosition, w.xyz) > 46.0 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    ${CURVA_GLSL}
    uniform sampler2D map; uniform vec3 uFog; uniform float uFogK; varying vec3 vW; varying vec2 vUv; varying vec3 vL;
    void main(){
      vec3 c = texture2D(map, vUv).rgb * vL;
      c = mix(c, uFog, 1.0 - exp(-max(distance(cameraPosition, vW) - 14.0, 0.0) * uFogK));
      SCHERMO(c);
    }`,
});
export const matOmbraTransenne = (uFolla: Folla, uS: Vista): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  uniforms: { uFolla, uS },
  vertexShader: /* glsl */ `
    uniform vec2 uS;
    ${CADE}
    void main(){
      vec3 P = cade(position);
      vec4 w = modelMatrix * vec4(P.x - uS.x * P.y, 0.012, P.z - uS.y * P.y, 1.0);
      gl_Position = aPerno.w > 0.5 && distance(cameraPosition, w.xyz) > 34.0 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `void main(){ gl_FragColor = vec4(0.05, 0.05, 0.12, 0.46); }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  // come le ombre delle persone: ogni pixel si scurisce una volta sola
  stencilWrite: true, stencilFunc: THREE.NotEqualStencilFunc, stencilRef: 1,
  stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.ReplaceStencilOp,
});

/** Il cantiere: materiali comuni e una funzione che monta un tratto. */
async function cantiere(luce: LightRig, cartelli: readonly Cartello[]): Promise<{ group: THREE.Group; monta: (fai: (f: Fila) => void) => THREE.Group; folla: Transenne['folla'] }> {
  const S = luce.sunDir.clone().normalize();
  const uFolla = { value: new THREE.Vector3() };
  const mat = matTransenne(await atlante(cartelli), uFolla), ombra = matOmbraTransenne(uFolla, { value: new THREE.Vector2(S.x / S.y, S.z / S.y) });
  const group = new THREE.Group();
  return {
    group,
    monta(fai) {
      const f = new Fila(luce), g = new THREE.Group();
      fai(f);
      const [forma, nastri] = f.forme();
      g.add(new THREE.Mesh(forma, mat));
      if (nastri.index!.count) {
        const o = new THREE.Mesh(nastri, ombra);
        o.renderOrder = 3;
        g.add(o);
      }
      group.add(g);
      return g;
    },
    folla(x, z, k) { uFolla.value.set(x, z, k); },
  };
}

/** Uffizi e Signoria: un tratto ogni 36 metri, si disegnano solo quelli vicini. */
export async function transenneUffizi(luce: LightRig, sole: (x: number, z: number) => number, fine: number): Promise<Transenne> {
  const { group, monta, folla } = await cantiere(luce, IN_PIAZZA);
  const tratti: { da: number; a: number; g: THREE.Group }[] = [];
  const f0 = frameAt(0, undefined, 'signoria'), largo = LANE_HALF + FUORI, vista = matchMedia('(pointer: coarse)').matches ? 112 : 130;
  const TRATTO = 36, PIAZZA = 398;
  let k = 0;
  for (let da = -8; da < fine + 9; da += TRATTO) {
    const a = Math.min(da + TRATTO, fine + 9);
    tratti.push({ da, a, g: monta((f) => {
      for (let s = da + PASSO / 2; s < a; s += PASSO, k++) {
        frameAt(s, f0, 'signoria');
        for (const l of [1, -1]) {
          // a destra, all'arrivo, c'è il banchino
          if (l > 0 && s > fine - 6.2) continue;
          const w = toWorld(f0, l * largo), yaw = l > 0 ? f0.yaw : f0.yaw + Math.PI;
          f.sole = sole(w.x, w.z);
          f.posa(w.x, w.z, yaw);
          if (s < PIAZZA) {
            colonnina(f, l > 0 ? s + PASSO < PIAZZA : s - PASSO > -8);
            const n = Math.floor(s / 21);
            if (s > 14 && s - n * 21 < PASSO && (n & 1 ? 1 : -1) === l) {
              f.posa(w.x, w.z, f0.yaw + HALF_PI, yaw + HALF_PI);
              cartello(f, n % 7 === 3 ? 3 : n % 7 === 6 ? 2 : s < 180 ? 1 : 0, l);
            }
          } else transenna(f, l > 0 ? k : k + 2);
        }
      }
    }) });
  }
  return {
    group, folla,
    aggiorna(s) {
      for (const t of tratti) {
        t.g.visible = t.a > s - 9 && t.da < s + vista;
        // laggiù in fondo si alzano da terra in dieci metri, se no un tratto intero spunta tutto insieme
        const k = THREE.MathUtils.clamp((s + vista - t.da) / 10, 0.02, 1);
        if (!t.g.visible || t.g.scale.y === k) continue;
        t.g.scale.y = k;
        t.g.updateMatrix();
        t.g.updateMatrixWorld(true);
      }
    },
  };
}

export async function creaTransenne(luce: LightRig, sole: (x: number, z: number) => number): Promise<Transenne> {
  const { group, monta, folla } = await cantiere(luce, LUNGO_ARNO);
  const andata = monta((f) => {
    const z = EAST_Z + LANE_HALF + FUORI;
    let k = 0;
    for (let x = 11.5; x < 158; x += PASSO) {
      // al banchino basta il banchino
      if (x > 23.4 && x < 32.4) continue;
      f.sole = sole(x, z);
      f.posa(x, z, -HALF_PI);
      transenna(f, k++);
    }
    // dall'altra parte c'è il marciapiede: paletti, come quelli veri davanti al Castellani
    const zp = EAST_Z - LANE_HALF - 0.42;
    for (let x = 12.6; x < 158; x += 2.35) {
      f.sole = sole(x, zp);
      f.posa(x, zp, HALF_PI);
      paletto(f);
    }
  });
  const ritorno = monta((f) => {
    const z = WEST_Z - LANE_HALF - FUORI;
    let k = 0;
    for (let x = 157; x > 39; x -= PASSO) {
      f.sole = sole(x, z);
      f.posa(x, z, HALF_PI);
      transenna(f, k++);
    }
  });
  let girato = false;
  return {
    group, folla,
    aggiorna(s, cam) {
      if (s < UTURN.at) girato = false;
      else if (s > UTURN_END + 3 || cam.matrixWorld.elements[8] > 0) girato = true;
      andata.visible = !girato;
      ritorno.visible = girato;
    },
  };
}
