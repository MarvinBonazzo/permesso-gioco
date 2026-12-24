/** I fiorini d'oro da raccogliere: girano su se stessi col giglio in vista, e l'ombra dice dove sono di preciso. Una sola chiamata di disegno. */
import * as THREE from 'three';

const MAX = 24;
const VERT = /* glsl */ `
attribute vec4 iPos; // x, altezza, z, fase
attribute float iGrande;
attribute float ombra;
uniform float time;
varying vec3 vN; varying vec2 vF; varying float vO;
void main(){
  vO = ombra; vF = position.xy / 0.21;
  float a = time * 2.7 + iPos.w, c = cos(a), s = sin(a);
  vec3 p = position;
  if (ombra < 0.5) {
    p = vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x) * iGrande;
    vN = vec3(c * normal.x + s * normal.z, normal.y, c * normal.z - s * normal.x);
    p.y += iPos.y + sin(time * 3.1 + iPos.w * 1.7) * 0.05;
  } else {
    p = vec3(p.x * (0.35 + 0.65 * abs(c)), 0.025, p.y) * vec3(iGrande, 1.0, iGrande);
    vN = vec3(0.0, 1.0, 0.0);
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(p + vec3(iPos.x, 0.0, iPos.z), 1.0);
}`;
const FRAG = /* glsl */ `
varying vec3 vN; varying vec2 vF; varying float vO;
float ell(vec2 p, vec2 c, vec2 r, float a){ p -= c; float s = sin(a), k = cos(a); p = vec2(k * p.x + s * p.y, k * p.y - s * p.x) / r; return length(p) - 1.0; }
void main(){
  if (vO > 0.5) { float a = smoothstep(1.0, 0.35, length(vF)); if (a < 0.02) discard; gl_FragColor = vec4(0.05, 0.03, 0.03, a * 0.42); return; }
  vec3 n = normalize(vN), l = normalize(vec3(0.45, 0.75, 0.5));
  float faccia = step(0.6, length(n.xz) * step(abs(n.y), 0.3)), r = length(vF);
  vec3 c = mix(vec3(0.62, 0.33, 0.03), vec3(1.0, 0.72, 0.1), 0.5 + 0.5 * dot(n, l));
  vec2 q = vec2(abs(vF.x), vF.y);
  float g = min(ell(q, vec2(0.0, 0.2), vec2(0.15, 0.46), 0.0), min(ell(q, vec2(0.33, 0.14), vec2(0.13, 0.36), 0.62), ell(q, vec2(0.0, -0.42), vec2(0.1, 0.24), 0.0)));
  g = min(g, max(abs(q.y + 0.16) - 0.07, q.x - 0.36) * 6.0);
  float su = smoothstep(0.12, -0.12, g) * step(r, 0.8);
  c = mix(c, vec3(0.42, 0.18, 0.0), su * 0.8);
  c = mix(c, vec3(1.0, 0.86, 0.42), smoothstep(0.8, 0.86, r) * smoothstep(1.02, 0.94, r));
  c += vec3(1.0, 0.9, 0.6) * pow(max(0.0, dot(n, normalize(vec3(0.15, 0.55, 0.8)))), 24.0) * 0.8 * faccia;
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

export class Fiorini {
  readonly mesh: THREE.Mesh;
  private pos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
  private grande = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
  private geo = new THREE.InstancedBufferGeometry();
  private mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { time: { value: 0 } }, transparent: true });
  private n = 0;
  constructor() {
    const moneta = new THREE.CylinderGeometry(0.21, 0.21, 0.05, 26).rotateX(Math.PI / 2).toNonIndexed(), piano = new THREE.PlaneGeometry(0.46, 0.46).toNonIndexed();
    const unisci = (nome: string): THREE.Float32BufferAttribute => new THREE.Float32BufferAttribute([...moneta.getAttribute(nome).array, ...piano.getAttribute(nome).array], 3);
    const a = moneta.getAttribute('position').count, b = piano.getAttribute('position').count;
    this.geo.setAttribute('position', unisci('position'));
    this.geo.setAttribute('normal', unisci('normal'));
    this.geo.setAttribute('ombra', new THREE.Float32BufferAttribute([...new Array<number>(a).fill(0), ...new Array<number>(b).fill(1)], 1));
    this.geo.setAttribute('iPos', this.pos);
    this.geo.setAttribute('iGrande', this.grande);
    this.mat.side = THREE.DoubleSide;
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }
  begin(time: number): void {
    this.n = 0;
    this.mat.uniforms.time.value = time;
  }
  add(x: number, y: number, z: number, fase: number, grande: number): void {
    if (this.n >= MAX) return;
    (this.pos.array as Float32Array).set([x, y, z, fase], this.n * 4);
    (this.grande.array as Float32Array)[this.n++] = grande;
  }
  end(): void {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    this.pos.needsUpdate = this.grande.needsUpdate = true;
  }
}
