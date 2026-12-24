/**
 * Materiale dei personaggi. Le ossa stanno in una texture (una riga per personaggio),
 * i colori in un'altra: così un'intera comitiva costa una sola draw call per tipo.
 */
import * as THREE from 'three';
import { NB } from './rig';

export const MAX_ROWS = 96;
export const PAL = 22;

/** Caselle della tavolozza di ogni personaggio. */
export const SLOT = {
  skin: 0, top: 1, top2: 2, bottom: 3, shoes: 4, hair: 5, accA: 6, accB: 7,
  white: 8, black: 9, mouth: 10, metal: 11, blush: 12, hat: 13, accC: 14, accD: 15,
  // colori accesi, soprattutto del protagonista: lente a specchio, montatura fluo, cresta (base e punte), panno
  lente: 16, fluo: 17, cresta: 18, punte: 19, panno: 20,
  // non è un colore: nell'alfa c'è quale aspetto del guardaroba si vede
  aspetto: 21,
} as const;

export class BoneStore {
  readonly data = new Float32Array(NB * 3 * 4 * MAX_ROWS);
  readonly tex: THREE.DataTexture;
  readonly pal = new Uint8Array(PAL * 4 * MAX_ROWS);
  readonly palTex: THREE.DataTexture;
  constructor() {
    this.tex = new THREE.DataTexture(this.data, NB * 3, MAX_ROWS, THREE.RGBAFormat, THREE.FloatType);
    this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter;
    this.tex.needsUpdate = true;
    this.palTex = new THREE.DataTexture(this.pal, PAL, MAX_ROWS, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.palTex.colorSpace = THREE.SRGBColorSpace;
    this.palTex.minFilter = this.palTex.magFilter = THREE.NearestFilter;
    this.palTex.needsUpdate = true;
  }
  rowOffset(row: number): number {
    return row * NB * 12;
  }
  /** color = 0xrrggbb, pattern = 0..15 (vedi shader) */
  setColor(row: number, slot: number, color: number, pattern = 0): void {
    const i = (row * PAL + slot) * 4;
    this.pal[i] = (color >> 16) & 255;
    this.pal[i + 1] = (color >> 8) & 255;
    this.pal[i + 2] = color & 255;
    this.pal[i + 3] = pattern * 16;
  }
  /** Quale personaggio del guardaroba mostra questa riga; `aPiedi` nasconde monopattino, carrello e piedistallo. */
  setAspetto(row: number, id: number, aPiedi = false): void {
    this.pal[(row * PAL + SLOT.aspetto) * 4 + 3] = id + (aPiedi ? 128 : 0);
  }
  flush(palette: boolean): void {
    this.tex.needsUpdate = true;
    if (palette) this.palTex.needsUpdate = true;
  }
}

export interface LightRig {
  sunDir: THREE.Vector3;
  sunColor: THREE.Color;
  sky: THREE.Color;
  ground: THREE.Color;
}

const SKIN_VERT = /* glsl */ `
uniform sampler2D boneTex;
uniform sampler2D palTex;
attribute vec4 skinIndex;
attribute vec4 skinWeight;
attribute vec4 iInst; // riga, sole 0..1, lampo, altezza del terreno
void bone(int b, int row, out vec4 a, out vec4 c, out vec4 e){
  a = texelFetch(boneTex, ivec2(b*3, row), 0);
  c = texelFetch(boneTex, ivec2(b*3+1, row), 0);
  e = texelFetch(boneTex, ivec2(b*3+2, row), 0);
}
// i pezzi degli altri personaggi dello stesso guardaroba finiscono fuori dallo schermo
bool altrui(){
  float w = skinWeight.z;
  if (w < 0.5) return false;
  float ho = floor(texelFetch(palTex, ivec2(21, int(iInst.x + 0.5)), 0).a * 255.0 + 0.5);
  float aPiedi = step(127.5, ho);
  return abs(mod(w, 64.0) - mod(ho, 128.0)) > 0.5 || (w > 63.5 && aPiedi > 0.5);
}
void skin(out vec3 P, inout vec3 N){
  int row = int(iInst.x + 0.5);
  vec4 a, c, e, a2, c2, e2;
  bone(int(skinIndex.x + 0.5), row, a, c, e);
  if (skinWeight.y > 0.01) {
    bone(int(skinIndex.y + 0.5), row, a2, c2, e2);
    float w = skinWeight.x / (skinWeight.x + skinWeight.y);
    a = mix(a2, a, w); c = mix(c2, c, w); e = mix(e2, e, w);
  }
  vec4 p = vec4(position, 1.0);
  P = vec3(dot(a, p), dot(c, p), dot(e, p));
  N = normalize(vec3(dot(a.xyz, N), dot(c.xyz, N), dot(e.xyz, N)));
}
`;

const VERT = /* glsl */ `
${SKIN_VERT}
varying vec3 vN;
varying vec3 vW;
varying vec3 vRest;
varying vec4 vInst;
varying float vAo;
flat varying vec4 vPal;
flat varying vec3 vPal2;
flat varying float vSlot;
void main(){
  vec3 P; vec3 N = normal;
  skin(P, N);
  vN = N; vW = P; vRest = position; vInst = iInst; vAo = uv.y;
  int row = int(iInst.x + 0.5);
  int slot = int(uv.x + 0.5);
  vSlot = float(slot);
  vPal = texelFetch(palTex, ivec2(slot, row), 0);
  vPal2 = texelFetch(palTex, ivec2(slot == 1 ? 2 : slot == 3 ? 14 : slot, row), 0).rgb;
  gl_Position = altrui() ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(P, 1.0);
}
`;

const FRAG = /* glsl */ `
uniform vec3 sunDir, sunColor, skyColor, groundColor;
uniform vec3 fogColor; uniform vec2 fogRange;
varying vec3 vN; varying vec3 vW; varying vec3 vRest; varying vec4 vInst; varying float vAo;
flat varying vec4 vPal; flat varying vec3 vPal2; flat varying float vSlot;
vec3 pattern(vec3 c, vec3 d){
  float id = floor(vPal.a * 255.0 / 16.0 + 0.5);
  if (id < 0.5) return c;
  vec3 r = vRest;
  float k = 0.0;
  float aa = fwidth(r.y) * 1.2 + 1e-4;
  if (id < 1.5) { // righe orizzontali
    float f = abs(fract(r.y * 13.0) - 0.5) - 0.25; k = smoothstep(-aa*13.0, aa*13.0, f);
  } else if (id < 2.5) { // quadretti
    vec2 q = vec2(atan(r.x, r.z + 0.02) * 2.6, r.y * 9.0); vec2 f = step(0.5, fract(q)); k = (f.x + f.y) * 0.5;
  } else if (id < 3.5) { // pois
    vec2 q = vec2(atan(r.x, r.z + 0.02) * 3.0, r.y * 12.0); q.x += step(1.0, mod(q.y, 2.0)) * 0.5; vec2 f = fract(q) - 0.5; k = 1.0 - smoothstep(0.22, 0.27, length(f));
  } else if (id < 4.5) { // fantasia hawaiana
    vec2 q = vec2(atan(r.x, r.z + 0.02) * 2.2, r.y * 7.0); vec2 i = floor(q); vec2 f = fract(q) - 0.5;
    float h = fract(sin(dot(i, vec2(12.98, 78.23))) * 43758.5); f += (h - 0.5) * 0.35; float an = atan(f.y, f.x) + h * 6.0;
    k = 1.0 - smoothstep(0.0, 0.05, length(f) - 0.2 - 0.11 * cos(an * 5.0)); if (length(f) < 0.07) return vec3(1.0, 0.75, 0.15);
  } else if (id < 5.5) { // righe verticali
    float q = atan(r.x, r.z + 0.02) * 5.0; k = smoothstep(0.42, 0.5, abs(fract(q) - 0.5) * 1.15);
  } else if (id < 6.5) { // fascia sul petto
    k = smoothstep(0.0, 0.01, 0.055 - abs(r.y - 0.98));
  } else { // jeans: cuciture e scolorito
    k = 0.18 * smoothstep(0.1, 0.0, abs(r.z - 0.06)); 
  }
  return mix(c, d, k);
}
void main(){
  vec3 N = normalize(vN);
  float ao = vAo;
  if (!gl_FrontFacing) { N = -N; ao *= 0.5; } // l'interno di vesti e gonne sta in ombra
  vec3 V = normalize(cameraPosition - vW);
  vec3 base = pattern(vPal.rgb, vPal2);
  float ndl = dot(N, sunDir);
  float lit = smoothstep(-0.12, 0.55, ndl) * vInst.y;
  // la pelle lascia passare un po' di luce calda nel passaggio fra sole e ombra
  float skin = (vSlot < 0.5 || abs(vSlot - 12.0) < 0.5) ? 1.0 : 0.0;
  vec3 amb = mix(groundColor, skyColor, N.y * 0.5 + 0.5) * ao * (1.0 + 0.45 * skin); // all'ombra i visi si devono leggere
  vec3 sun = sunColor * lit * mix(1.0, ao, 0.45);
  vec3 col = base * (amb + sun);
  col += base * skin * vec3(0.5, 0.12, 0.05) * sunColor * 0.16 * smoothstep(-0.35, 0.1, ndl) * smoothstep(0.55, 0.0, ndl) * vInst.y;
  float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  col += fr * skyColor * 0.22 * ao;
  vec3 H = normalize(V + sunDir);
  float gl = (vSlot > 7.5 && vSlot < 11.5) ? 1.0 : (vSlot > 3.5 && vSlot < 4.5 ? 0.35 : 0.08);
  col += gl * sunColor * 0.55 * pow(max(dot(N, H), 0.0), 60.0) * (0.35 + 0.65 * vInst.y);
  col += vInst.z * vec3(1.0, 0.97, 0.9) * (0.35 + 0.65 * max(dot(N, V), 0.0));
  float d = distance(cameraPosition, vW);
  col = mix(col, fogColor, smoothstep(fogRange.x, fogRange.y, d) * 0.85);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  if (vSlot > 15.5 && vSlot < 19.5) {
    // occhiali e cresta: colori accesi, saltano la curva da pellicola che li renderebbe pastello
    vec3 c = pow(vPal.rgb, vec3(0.4545));
    float luce = (0.6 + 0.34 * lit + 0.06 * N.y) * mix(1.0, ao, 0.7);
    if (vSlot < 16.5) {
      // lente a specchio: arancio in alto, fucsia e blu verso il basso, con due riflessi obliqui
      float k = clamp((vRest.y - 1.41) / 0.13 + N.y * 0.25, 0.0, 1.0);
      c = mix(mix(vec3(0.16, 0.08, 0.95), vec3(1.0, 0.08, 0.5), smoothstep(0.0, 0.45, k)), vec3(1.0, 0.62, 0.0), smoothstep(0.45, 1.0, k));
      float o = vRest.x - (vRest.y - 1.47) * 0.75;
      c = mix(c, vec3(1.0, 0.97, 0.88), 0.72 * (1.0 - smoothstep(0.012, 0.015, abs(o - 0.118))) + 0.6 * (1.0 - smoothstep(0.004, 0.007, abs(o - 0.092))));
      luce = max(luce, 0.86);
    } else if (vSlot < 17.5) luce = max(luce, 0.9);
    c = c * luce + pow(max(dot(N, H), 0.0), 50.0) * 0.35 * vInst.y;
    gl_FragColor.rgb = c + vInst.z * vec3(1.0, 0.97, 0.9) * 0.8;
  } else if (vSlot > 19.5) {
    // panno: rosso pieno sia al sole sia all'ombra, coi bordi appena più chiari come la lana
    vec3 c = pow(vPal.rgb, vec3(0.4545));
    float luce = (0.47 + 0.45 * lit + 0.08 * N.y) * mix(0.35, 1.0, ao);
    c = c * luce + pow(1.0 - max(dot(N, V), 0.0), 2.5) * vec3(0.16, 0.035, 0.03) * (0.5 + 0.5 * lit);
    gl_FragColor.rgb = c + vInst.z * vec3(1.0, 0.97, 0.9) * 0.8;
  }
}
`;

const SHADOW_VERT = /* glsl */ `
${SKIN_VERT}
uniform vec3 sunDir;
varying float vA;
void main(){
  vec3 P; vec3 N = normal;
  skin(P, N);
  float h = max(P.y - iInst.w, 0.0);
  vec3 q = vec3(P.x - sunDir.x / sunDir.y * h, iInst.w + 0.014, P.z - sunDir.z / sunDir.y * h);
  vA = iInst.y;
  gl_Position = altrui() ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(q, 1.0);
}
`;
const SHADOW_FRAG = /* glsl */ `
uniform vec3 shadowColor; uniform float opacity;
varying float vA;
void main(){
  if (vA < 0.04) discard;
  gl_FragColor = vec4(shadowColor, opacity * vA);
}
`;

export class CharMaterials {
  readonly uniforms: Record<string, THREE.IUniform>;
  readonly main: THREE.ShaderMaterial;
  readonly shadow: THREE.ShaderMaterial;
  constructor(store: BoneStore) {
    this.uniforms = {
      boneTex: { value: store.tex },
      palTex: { value: store.palTex },
      sunDir: { value: new THREE.Vector3(0.3, 0.8, 0.5).normalize() },
      sunColor: { value: new THREE.Color(2.2, 1.9, 1.5) },
      skyColor: { value: new THREE.Color(0.75, 0.85, 1.05) },
      groundColor: { value: new THREE.Color(0.5, 0.42, 0.34) },
      fogColor: { value: new THREE.Color(0.75, 0.83, 0.93) },
      fogRange: { value: new THREE.Vector2(60, 260) },
      shadowColor: { value: new THREE.Color(0.05, 0.05, 0.12) },
      opacity: { value: 0.5 },
    };
    this.main = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, side: THREE.DoubleSide });
    this.shadow = new THREE.ShaderMaterial({
      vertexShader: SHADOW_VERT, fragmentShader: SHADOW_FRAG, uniforms: this.uniforms,
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      // ogni pixel si scurisce una volta sola, anche dove le ombre si sovrappongono
      stencilWrite: true, stencilFunc: THREE.NotEqualStencilFunc, stencilRef: 1,
      stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.ReplaceStencilOp,
    });
  }
  setLight(l: LightRig): void {
    (this.uniforms.sunDir.value as THREE.Vector3).copy(l.sunDir).normalize();
    (this.uniforms.sunColor.value as THREE.Color).copy(l.sunColor);
    (this.uniforms.skyColor.value as THREE.Color).copy(l.sky);
    (this.uniforms.groundColor.value as THREE.Color).copy(l.ground);
  }
}

/** Un elenco di istanze della stessa geometria. */
class Schiera {
  readonly mesh: THREE.Mesh;
  private inst: THREE.InstancedBufferAttribute;
  private geo = new THREE.InstancedBufferGeometry();
  n = 0;
  constructor(src: THREE.BufferGeometry, mat: THREE.Material, private capacity: number, ordine: number) {
    const g = this.geo;
    g.index = src.index;
    for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) g.setAttribute(k, src.getAttribute(k));
    this.inst = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.inst.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iInst', this.inst);
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = ordine;
    this.mesh.visible = false;
  }
  push(row: number, sun: number, flash: number, terra: number): void {
    if (this.n >= this.capacity) return;
    const a = this.inst.array as Float32Array;
    const i = this.n++ * 4;
    a[i] = row; a[i + 1] = sun; a[i + 2] = flash; a[i + 3] = terra;
  }
  end(si = true): void {
    this.geo.instanceCount = this.n;
    this.mesh.visible = si && this.n > 0;
    if (this.mesh.visible) this.inst.needsUpdate = true;
  }
}

/** Una geometria di personaggio disegnata tante volte; se c'è la versione leggera, la usano i lontani e tutte le ombre. */
export class CharMesh {
  readonly group = new THREE.Group();
  private vicini: Schiera;
  private lontani: Schiera | null = null;
  private ombre: Schiera;
  constructor(src: THREE.BufferGeometry, mats: CharMaterials, capacity: number, leggera?: THREE.BufferGeometry) {
    this.vicini = new Schiera(src, mats.main, capacity, 5);
    this.ombre = new Schiera(leggera ?? src, mats.shadow, capacity, 3);
    this.group.add(this.ombre.mesh, this.vicini.mesh);
    if (leggera) {
      this.lontani = new Schiera(leggera, mats.main, capacity, 5);
      this.group.add(this.lontani.mesh);
    }
  }
  begin(): void {
    this.vicini.n = this.ombre.n = 0;
    if (this.lontani) this.lontani.n = 0;
  }
  /** `terra` = altezza del suolo su cui cade l'ombra; `lontano` = basta la versione leggera */
  push(row: number, sun: number, flash = 0, terra = 0, lontano = false): void {
    (lontano && this.lontani ? this.lontani : this.vicini).push(row, sun, flash, terra);
    this.ombre.push(row, sun, 0, terra);
  }
  end(shadows: boolean): void {
    this.vicini.end();
    this.lontani?.end();
    this.ombre.end(shadows);
  }
}
