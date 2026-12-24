/** Particelle (stelle d'urto, polvere, coriandoli, lampi) e mosaico della censura. */
import * as THREE from 'three';

const MAX = 420;
export const FX = { star: 0, puff: 1, confetti: 2, flash: 3, drop: 4, heart: 5 } as const;

const VERT = /* glsl */ `
attribute vec4 iA; // x y z scala
attribute vec4 iB; // rotazione, tipo, vita 0..1, seme
attribute vec3 iC;
varying vec2 vUv; varying vec4 vB; varying vec3 vC;
void main(){
  vUv = uv * 2.0 - 1.0; vB = iB; vC = iC;
  vec4 mv = viewMatrix * vec4(iA.xyz, 1.0);
  float c = cos(iB.x), s = sin(iB.x);
  vec2 p = position.xy;
  if (iB.y > 1.5 && iB.y < 2.5) p.y *= abs(cos(iB.x * 1.7 + iB.w * 6.0)) * 0.9 + 0.1;
  mv.xy += vec2(c * p.x - s * p.y, s * p.x + c * p.y) * iA.w;
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
varying vec2 vUv; varying vec4 vB; varying vec3 vC;
void main(){
  float k = vB.y; float a = 0.0; vec3 c = vC; float r = length(vUv);
  if (k < 0.5) { float an = atan(vUv.y, vUv.x); float f = 0.55 + 0.4 * cos(an * 5.0); a = smoothstep(f + 0.04, f - 0.04, r); c = mix(c, vec3(1.0), smoothstep(0.5, 0.0, r) * 0.6); }
  else if (k < 1.5) { float n = sin(vUv.x * 7.0 + vB.w * 20.0) * sin(vUv.y * 6.0 + vB.w * 9.0) * 0.12; a = smoothstep(0.95, 0.35, r + n) * (1.0 - vB.z) * 0.55; }
  else if (k < 2.5) { a = step(max(abs(vUv.x), abs(vUv.y) * 1.6), 0.9); }
  else if (k < 3.5) { float l = max(0.0, 1.0 - r); a = l * l * 1.6 + smoothstep(0.08, 0.0, abs(vUv.y)) * l + smoothstep(0.08, 0.0, abs(vUv.x)) * l; a *= 1.0 - vB.z; }
  else if (k < 4.5) { vec2 q = vUv; q.y -= 0.2; float d = length(q * vec2(1.4 + max(0.0, vUv.y) * 1.4, 1.0)); a = smoothstep(0.62, 0.52, d); c = mix(c, vec3(1.0), smoothstep(0.3, 0.0, length(vUv - vec2(-0.12, 0.0))) * 0.7); }
  else { vec2 q = vUv * 1.15; q.y = q.y * 1.1 - sqrt(abs(q.x)) * 0.55 + 0.15; a = smoothstep(0.72, 0.64, length(q)); }
  if (a < 0.02) discard;
  gl_FragColor = vec4(c, min(a, 1.0) * smoothstep(1.0, 0.82, vB.z));
  #include <colorspace_fragment>
}`;

interface P {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  s: number; ds: number; rot: number; vr: number; t: number; life: number; kind: number; g: number; drag: number;
  r: number; gr: number; b: number; seed: number;
}

export class Particles {
  readonly mesh: THREE.Mesh;
  private list: P[] = [];
  /** quante sono in aria adesso */
  get vive(): number { return this.list.length; }
  private geo = new THREE.InstancedBufferGeometry();
  private a: THREE.InstancedBufferAttribute;
  private b: THREE.InstancedBufferAttribute;
  private c: THREE.InstancedBufferAttribute;
  constructor() {
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    this.geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    const mk = (n: number, name: string): THREE.InstancedBufferAttribute => {
      const at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n);
      at.setUsage(THREE.DynamicDrawUsage);
      this.geo.setAttribute(name, at);
      return at;
    };
    this.a = mk(4, 'iA');
    this.b = mk(4, 'iB');
    this.c = mk(3, 'iC');
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
  }
  clear(): void {
    this.list.length = 0;
  }
  emit(kind: number, x: number, y: number, z: number, o: Partial<P> & { color?: number } = {}): void {
    if (this.list.length >= MAX) this.list.shift();
    const c = o.color ?? 0xffffff;
    this.list.push({
      x, y, z, vx: 0, vy: 0, vz: 0, s: 0.12, ds: 0, rot: Math.random() * 6.28, vr: 0, t: 0, life: 0.6, kind, g: 0, drag: 0,
      r: ((c >> 16) & 255) / 255, gr: ((c >> 8) & 255) / 255, b: (c & 255) / 255, seed: Math.random(), ...o,
    });
  }
  burst(kind: number, x: number, y: number, z: number, n: number, speed: number, colors: number[], o: Partial<P> = {}): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283;
      const u = Math.random() * 1.6 - 0.5;
      const k = speed * (0.5 + Math.random() * 0.7);
      this.emit(kind, x, y, z, {
        vx: Math.cos(a) * k, vz: Math.sin(a) * k, vy: u * k + speed * 0.45, vr: (Math.random() - 0.5) * 12,
        color: colors[i % colors.length], ...o,
      });
    }
  }
  update(dt: number): void {
    let n = 0;
    const A = this.a.array as Float32Array;
    const Bb = this.b.array as Float32Array;
    const C = this.c.array as Float32Array;
    this.list = this.list.filter((p) => (p.t += dt) < p.life);
    for (const p of this.list) {
      const d = Math.exp(-p.drag * dt);
      p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.03 && p.kind === FX.confetti) { p.y = 0.03; p.vx = p.vz = p.vy = p.vr = 0; }
      p.rot += p.vr * dt;
      p.s += p.ds * dt;
      const k = p.t / p.life;
      A.set([p.x, p.y, p.z, p.s * (p.kind === FX.star ? Math.min(1, (1 - k) * 2.2) : 1)], n * 4);
      Bb.set([p.rot, p.kind, k, p.seed], n * 4);
      C.set([p.r, p.gr, p.b], n * 3);
      n++;
    }
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n) this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
  }
}

/**
 * Censura a mosaico: pannello opaco di grossi pixel color pelle, sempre rivolto alla
 * camera e disegnato sopra a tutto. Sotto non c'è niente: il corpo è liscio.
 */
export class Censor {
  /** i quattro toni di pelle dei pixel, dal più usato al più raro */
  readonly colori = [[0.94, 0.74, 0.6], [0.81, 0.58, 0.45], [0.98, 0.84, 0.73], [0.62, 0.4, 0.29]];
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  constructor() {
    const [a, b, c, d] = this.colori.map((k) => `vec3(${k.join(', ')})`);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        center: { value: new THREE.Vector3() }, size: { value: new THREE.Vector2(0.41, 0.3) }, time: { value: 0 }, pop: { value: 1 },
      },
      vertexShader: /* glsl */ `
        uniform vec3 center; uniform vec2 size; uniform float pop; varying vec2 vUv;
        void main(){ vUv = uv; vec4 mv = viewMatrix * vec4(center, 1.0);
          mv.xy += (uv - 0.5) * 2.0 * size * pop;
          gl_Position = projectionMatrix * mv; gl_Position.z = -gl_Position.w * 0.999; }`,
      fragmentShader: /* glsl */ `
        uniform float time; varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
        void main(){
          vec2 g = floor(vUv * vec2(8.0, 6.0));
          float t = floor(time * 9.0);
          float n = h(g + t * 0.37), m = h(g * 1.7 + 3.1 + floor(time * 4.0) * 0.13);
          vec3 col = n < 0.34 ? ${a} : n < 0.62 ? ${b} : n < 0.87 ? ${c} : ${d};
          col *= 0.94 + 0.12 * m;
          gl_FragColor = vec4(col, 1.0);
        }`,
      depthTest: false, depthWrite: false, transparent: true,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1000;
    this.mesh.visible = false;
  }
  show(x: number, y: number, z: number, time: number, pop: number, scale: number): void {
    this.mesh.visible = true;
    (this.mat.uniforms.center.value as THREE.Vector3).set(x, y, z);
    this.mat.uniforms.time.value = time;
    this.mat.uniforms.pop.value = pop * scale;
  }
  hide(): void {
    this.mesh.visible = false;
  }
}
