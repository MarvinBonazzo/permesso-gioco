/** L'Arno: un piano con onde leggere che specchia l'altra riva, Ponte Vecchio e il cielo. */
import * as THREE from 'three';
import { COMUNI } from './cityMat';
import { CURVA_GLSL } from './curva';

/** Rilievo delle onde: somma di sinusoidi periodiche, si ripete senza giunte. */
function onde(n = 128): THREE.DataTexture {
  const h = new Float32Array(n * n);
  let seme = 7;
  const caso = (): number => ((seme = (seme * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 46; k++) {
    const fx = Math.round((caso() * 2 - 1) * 11), fy = Math.round((caso() * 2 - 1) * 11);
    const f = Math.hypot(fx, fy);
    if (f < 1.4) continue;
    const a = 1 / f ** 1.15, p = caso() * 6.283;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] += a * Math.sin((6.2832 * (fx * x + fy * y)) / n + p);
  }
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)];
      const dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x];
      const i = (y * n + x) * 4;
      d[i] = Math.max(0, Math.min(255, 128 + dx * 150));
      d[i + 1] = Math.max(0, Math.min(255, 128 + dy * 150));
      d[i + 2] = 255;
      d[i + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(d, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

const LIVELLO = -7.5;

export const matAcqua = (uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    uniform mat4 uP; varying vec3 vW; varying vec2 vP; varying vec4 vS;
    void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = position; vP = position.xz; vS = uP * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */ `
    ${CURVA_GLSL}
    uniform sampler2D uSpecchio, uOnde; uniform vec3 uCorpo, uFog, uSole, uCielo, uBagliore, uOcchio; uniform float uTempo, uVero, uFogK;
    varying vec3 vW; varying vec2 vP; varying vec4 vS;
    void main(){
      vec3 V = uOcchio - vW; float d = length(V); V /= d;
      float t = uTempo;
      vec2 a = texture2D(uOnde, vP * vec2(0.021, 0.034) + t * vec2(0.0045, 0.006)).xy * 2.0 - 1.0;
      vec2 b = texture2D(uOnde, vP.yx * vec2(0.083, 0.061) + t * vec2(-0.013, 0.010)).xy * 2.0 - 1.0;
      vec2 e = texture2D(uOnde, vP * 0.27 + t * vec2(0.03, -0.024)).xy * 2.0 - 1.0;
      vec2 n = a * 0.55 + b * 0.55 + e * 0.38;
      // chiazze di vento: qui l'acqua è increspata, là è uno specchio
      float vento = 0.45 + 0.8 * smoothstep(-0.35, 0.5, texture2D(uOnde, vP * vec2(0.0042, 0.0075) + 0.31).x * 2.0 - 1.0);
      n *= vento;
      vec3 N = normalize(vec3(n.x * 0.10, 1.0, n.y * 0.10));
      float c = max(dot(V, N), 0.03);
      float F = 0.02 + 0.98 * pow(1.0 - c, 5.0);
      vec3 R;
      if (uVero > 0.5) {
        vec2 u = vS.xy / vS.w;
        vec2 o = n * vec2(0.010, 0.040);
        R = texture2D(uSpecchio, u + o).rgb * 0.46 + texture2D(uSpecchio, u + o * 1.9 + vec2(0.0, 0.012)).rgb * 0.30 + texture2D(uSpecchio, u + o * 0.4 - vec2(0.0, 0.010)).rgb * 0.24;
      } else R = mix(uCielo, uCielo * vec3(0.55, 0.5, 0.42), 0.5 + 0.5 * n.y);
      vec3 corpo = uCorpo * (0.86 + 0.3 * vento);
      vec3 col = mix(corpo, R, clamp(F * 1.12 + 0.05, 0.0, 0.93));
      float g = pow(max(dot(normalize(V + uSole), normalize(vec3(n.x * 0.42, 1.0, n.y * 0.42))), 0.0), 380.0);
      col += uBagliore * g * 9.0;
      col = mix(col, uFog, 1.0 - exp(-max(d - 14.0, 0.0) * uFogK * 0.7));
      SCHERMO(col);
    }`,
});

export class Acqua {
  readonly mesh: THREE.Mesh;
  /** quello che si specchia: copie degli oggetti dell'altra riva e un cielo più luminoso */
  readonly scena = new THREE.Scene();
  private gruppo = new THREE.Group();
  readonly rt: THREE.WebGLRenderTarget;
  private vista = new THREE.PerspectiveCamera();
  private U;
  private P = new THREE.Matrix4();
  attiva = true;
  private salta = 0;
  private dove = new THREE.Matrix4();
  private inversa = new THREE.Matrix4();

  constructor(private r: THREE.WebGLRenderer, x0: number, x1: number, z0: number, z1: number, o: { corpo?: THREE.Color; sole?: THREE.Vector3; bagliore?: THREE.Color; cielo?: THREE.Color } = {}) {
    this.rt = new THREE.WebGLRenderTarget(512, 256, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false });
    this.U = {
      ...COMUNI,
      uSpecchio: { value: this.rt.texture },
      uP: { value: this.P },
      uOnde: { value: onde() },
      uCorpo: { value: o.corpo ?? new THREE.Color(0.115, 0.145, 0.085) },
      uSole: { value: o.sole ?? new THREE.Vector3(0.45, 0.71, 0.54).normalize() },
      uBagliore: { value: o.bagliore ?? new THREE.Color(1, 0.9, 0.72) },
      uOcchio: { value: new THREE.Vector3() },
      uVero: { value: 1 },
      uCielo: { value: o.cielo ?? new THREE.Color(0.75, 0.95, 1.2) },
    };
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, LIVELLO, (z0 + z1) / 2);
    this.mesh = new THREE.Mesh(g, matAcqua(this.U));
    this.mesh.matrixAutoUpdate = false;
    this.scena.add(this.gruppo);
    this.scena.matrixWorldAutoUpdate = true;
  }

  specchia(...o: THREE.Object3D[]): void {
    this.gruppo.add(...o);
  }
  cielo(o: THREE.Object3D): void {
    this.scena.add(o);
  }

  /** Disegna il riflesso visto da `cam`; `posto` è la posizione del luogo nel mondo (il gruppo del Lungarno). */
  aggiorna(cam: THREE.PerspectiveCamera, posto: THREE.Object3D): void {
    this.U.uVero.value = this.attiva ? 1 : 0;
    posto.updateMatrixWorld();
    // il luogo si sposta quando si passa da una via all'altra: il riflesso di prima non vale più
    const spostato = !this.dove.equals(posto.matrixWorld);
    if (spostato) this.inversa.copy(this.dove.copy(posto.matrixWorld)).invert();
    cam.updateMatrixWorld();
    this.U.uOcchio.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(this.inversa);
    if (!this.attiva) return;
    const verticale = cam.aspect < 1;
    const w = verticale ? 288 : 512, h = verticale ? 448 : 256;
    if (this.rt.width !== w) this.rt.setSize(w, h);
    // un fotogramma sì e uno no basta: l'acqua è comunque mossa
    if (this.salta++ % 2 && this.salta > 4 && !spostato) return;
    this.gruppo.matrixAutoUpdate = false;
    this.gruppo.matrix.copy(posto.matrixWorld);
    this.gruppo.matrixWorldNeedsUpdate = true;
    const v = this.vista;
    // camera ribaltata sotto il pelo dell'acqua
    const e = cam.matrixWorld.elements;
    const occhio = new THREE.Vector3(e[12], 2 * LIVELLO - e[13], e[14]);
    const avanti = new THREE.Vector3(-e[8], e[9], -e[10]);
    const alto = new THREE.Vector3(e[4], -e[5], e[6]);
    v.position.copy(occhio);
    v.up.set(-alto.x, -alto.y, -alto.z);
    v.lookAt(occhio.clone().add(avanti));
    v.near = 1;
    v.far = 1200;
    v.fov = cam.fov;
    v.aspect = cam.aspect;
    v.updateProjectionMatrix();
    v.updateMatrixWorld();
    this.P.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.P.multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    const r = this.r;
    const prima = r.getRenderTarget();
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(this.scena, v);
    r.setRenderTarget(prima);
  }
}
