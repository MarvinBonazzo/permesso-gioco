/** Segni luminosi a terra: dicono dove sta per finire un turista. Una sola draw call. */
import * as THREE from 'three';

const MAX = 48;

const VERT = /* glsl */ `
attribute vec4 iPos;   // x, z, angolo, tipo
attribute vec4 iSize;  // larghezza, lunghezza, avanzamento 0..1, forza
varying vec2 vUv; varying vec4 vS; varying float vKind; varying vec2 vDim;
void main(){
  vUv = uv; vS = iSize; vKind = iPos.w; vDim = iSize.xy;
  vec2 p = position.xz * iSize.xy;
  float c = cos(iPos.z), s = sin(iPos.z);
  vec3 w = vec3(iPos.x + c * p.x + s * p.y, 0.022, iPos.y - s * p.x + c * p.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

/**
 * Segni sottili: un filo di bordo, un velo di colore e le freccette che scorrono. Un'ombra scura di pochi
 * centimetri attorno a ogni linea li stacca dalla pietra anche in pieno sole, e i colori saltano la resa
 * fotografica del resto della scena, che al sole li sbiadiva.
 */
const FRAG = /* glsl */ `
uniform float time;
varying vec2 vUv; varying vec4 vS; varying float vKind; varying vec2 vDim;
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main(){
  vec2 m = (vUv - 0.5) * vDim;      // metri
  float k = vS.z;                    // 0 appena comparso, 1 sta per succedere
  vec3 hot = mix(vec3(1.0, 0.76, 0.0), vec3(1.0, 0.1, 0.05), smoothstep(0.35, 1.0, k));
  float a = 0.0, linea = 0.0, ombra = 0.0;
  float pulse = 0.82 + 0.18 * sin(time * mix(9.0, 24.0, k));
  if (vKind < 0.5) {                 // arrivo: impronta con un filo di bordo
    float d = box(m, vDim * 0.5 - 0.09, 0.16);
    linea = smoothstep(0.02, 0.0, abs(d + 0.03) - 0.022);
    ombra = smoothstep(0.075, 0.015, abs(d + 0.03) - 0.015);
    float st = smoothstep(0.42, 0.5, abs(fract((m.x + m.y) * 2.2 - time * 1.4) - 0.5) * 1.0);
    a = smoothstep(0.02, -0.02, d) * (0.4 + 0.25 * k) * (0.8 + 0.35 * st);
  } else if (vKind < 1.5) {          // frecce che scorrono verso l'arrivo
    float x = vUv.x * vDim.x;
    float y = abs(m.y) / (vDim.y * 0.5 - 0.05);
    float f = fract((x + (1.0 - y) * -0.22) * 2.1 - time * 3.2);
    float capo = smoothstep(0.0, 0.12, vUv.x) * step(y, 1.08);
    linea = smoothstep(0.0, 0.05, f - 0.06) * smoothstep(0.05, 0.0, f - 0.42) * smoothstep(1.0, 0.94, y) * capo;
    ombra = smoothstep(0.0, 0.07, f) * smoothstep(0.08, 0.0, f - 0.48) * smoothstep(1.08, 1.0, y) * capo;
  } else if (vKind < 2.5) {          // si pianta lì: cerchio
    float R = vDim.x * 0.5, r = length(m);
    float bordo = abs(r - (R - 0.1)), giro = abs(r - (1.0 - k) * (R - 0.16));
    linea = max(smoothstep(0.02, 0.0, bordo - 0.024), smoothstep(0.02, 0.0, giro - 0.014) * 0.9);
    ombra = smoothstep(0.075, 0.015, bordo - 0.017);
    a = smoothstep(R - 0.08, R - 0.12, r) * (0.3 + 0.32 * k);
  } else {                           // spazzata del bastone: ventaglio
    vec2 q = vec2(vUv.x * vDim.x, m.y);
    float R = vDim.x - 0.09, r = length(q), an = atan(q.y, q.x);
    linea = smoothstep(0.02, 0.0, abs(r - R) - 0.022);
    ombra = smoothstep(0.075, 0.015, abs(r - R) - 0.015);
    float sweep = smoothstep(0.0, 0.25, fract((an + 1.57) / 3.1416 * 1.0 - time * 1.3));
    a = smoothstep(R, R - 0.03, r) * step(0.12, r) * (0.34 + 0.26 * k + 0.2 * (1.0 - sweep));
  }
  // sotto l'ombra scura, poi il velo di colore, sopra la linea piena
  vec3 c = mix(vec3(0.1, 0.03, 0.05), hot, max(linea, a > 0.01 ? 1.0 - ombra * 0.85 : 0.0));
  float forza = max(max(linea, ombra * 0.62), a) * mix(pulse, 1.0, ombra * 0.5);
  gl_FragColor = vec4(mix(c, vec3(1.0), linea * 0.14), clamp(forza * vS.w, 0.0, 0.97));
}`;

export type MarkKind = 0 | 1 | 2 | 3;

export class Marks {
  readonly mesh: THREE.Mesh;
  private pos: THREE.InstancedBufferAttribute;
  private size: THREE.InstancedBufferAttribute;
  private geo: THREE.InstancedBufferGeometry;
  private mat: THREE.ShaderMaterial;
  private n = 0;
  constructor() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.size = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    g.setAttribute('iPos', this.pos);
    g.setAttribute('iSize', this.size);
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, uniforms: { time: { value: 0 } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }
  begin(time: number): void {
    this.n = 0;
    this.mat.uniforms.time.value = time;
  }
  /** (x, z) centro nel mondo, yaw direzione dell'asse x locale */
  add(kind: MarkKind, x: number, z: number, yaw: number, w: number, l: number, k: number, strength = 1): void {
    if (this.n >= MAX) return;
    const i = this.n++ * 4;
    const p = this.pos.array as Float32Array;
    const s = this.size.array as Float32Array;
    p[i] = x; p[i + 1] = z; p[i + 2] = yaw; p[i + 3] = kind;
    s[i] = w; s[i + 1] = l; s[i + 2] = k; s[i + 3] = strength;
  }
  end(): void {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    this.pos.needsUpdate = true;
    this.size.needsUpdate = true;
  }
}
