/** Fuoco, lava, ghiaccio, scintille e neve del percorso segreto: tutto calcolato dalla scheda video, senza una sola luce in tempo reale. */
import * as THREE from 'three';
import { COMUNI } from './cityMat';
import { CURVA_GLSL } from './curva';

/** Nuvolette che si ripetono: due disturbi a quattro ottave, uno per canale. */
export function creaNuvole(lato = 128): THREE.DataTexture {
  let seme = 7;
  const caso = (): number => ((seme = (seme * 16807) % 2147483647) - 1) / 2147483646;
  const canale = (): Float32Array => {
    const out = new Float32Array(lato * lato);
    let peso = 1, min = 9, max = -9;
    for (let n = 4; n <= 32; n *= 2, peso *= 0.5) {
      const g = Float32Array.from({ length: n * n }, caso);
      for (let y = 0; y < lato; y++) for (let x = 0; x < lato; x++) {
        const u = (x / lato) * n, v = (y / lato) * n, i = Math.floor(u), j = Math.floor(v);
        let a = u - i, b = v - j;
        a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
        const q = (p: number, r: number): number => g[(r % n) * n + (p % n)];
        out[y * lato + x] += peso * ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b);
      }
    }
    for (const k of out) { min = Math.min(min, k); max = Math.max(max, k); }
    return out.map((k) => (k - min) / (max - min));
  };
  const r = canale(), g = canale(), d = new Uint8Array(lato * lato * 4);
  for (let i = 0; i < lato * lato; i++) d.set([r[i] * 255, g[i] * 255, 0, 255], i * 4);
  const t = new THREE.DataTexture(d, lato, lato);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const TESTA = /* glsl */ `
${CURVA_GLSL}
uniform vec3 uFog; uniform float uFogK, uTempo;
varying vec3 vW; varying vec2 vUv;
`;
const FINE = /* glsl */ `
  float dC = distance(cameraPosition, vW);
  c = mix(c, uFog, 1.0 - exp(-max(dC - 14.0, 0.0) * uFogK));
  SCHERMO(c);
`;

/** La lava: nella texture c'è quanto è calda (rosso), quanto è alta la crosta (verde) e la grana (blu). `uv1.x` = 0 dove una colata finisce. */
export function matLava(map: THREE.Texture, nuvole: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...COMUNI, map: { value: map }, uNuvole: { value: nuvole } },
    side: THREE.DoubleSide,
    transparent: false,
    vertexShader: /* glsl */ `
      attribute vec2 uv1; varying vec3 vW; varying vec2 vUv; varying float vO; varying float vCade;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vUv = uv; vO = uv1.x; vCade = step(-0.84, position.y); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${TESTA}
      uniform sampler2D map, uNuvole; varying float vO; varying float vCade;
      void main(){
        float passo = uTempo * mix(0.035, 0.28, vCade);
        vec2 p = vUv + vec2(0.0, mix(-passo, passo, vCade));
        vec2 onda = (texture2D(uNuvole, p * 0.23 + uTempo * 0.006).rg - 0.5) * 0.34;
        vec3 a = texture2D(map, p + onda).rgb, b = texture2D(map, p * 0.47 - onda * 0.8 + vec2(0.37, passo * -0.4)).rgb;
        float n = texture2D(uNuvole, p * 0.11 - uTempo * 0.01).r;
        // la crosta scura si apre in vene accese che respirano
        float vene = smoothstep(0.62, 0.30, a.g * 0.62 + b.g * 0.5);
        float calda = clamp(max(a.r, b.r) * 0.75 + vene * 0.85 + (n - 0.55) * 1.1 + vCade * 0.32, 0.0, 1.3) * (0.92 + 0.08 * sin(uTempo * 1.7 + vW.z * 0.4));
        if (vO < 0.999 && vO + (a.b - 0.5) * 0.5 + (n - 0.5) * 0.4 < 0.30) discard;
        vec3 c = vec3(0.055, 0.020, 0.014) * (0.3 + 1.7 * a.b);
        ${FINE}
        // quello che brucia va dritto sullo schermo: la curva da pellicola lo sbiancherebbe
        vec3 f = vec3(0.42, 0.012, 0.0) * smoothstep(0.16, 0.50, calda);
        f = mix(f, vec3(1.0, 0.115, 0.004), smoothstep(0.42, 0.72, calda));
        f = mix(f, vec3(1.0, 0.42, 0.030), smoothstep(0.72, 1.0, calda));
        f = mix(f, vec3(1.0, 0.76, 0.24), smoothstep(1.02, 1.3, calda));
        f *= exp(-max(dC - 14.0, 0.0) * uFogK * 0.6);
        vec3 fs = pow(f, vec3(0.4545));
        gl_FragColor.rgb = max(gl_FragColor.rgb, fs) + min(gl_FragColor.rgb, fs) * 0.35;
      }`,
  });
}

/** Lastre di basalto con la luce cotta (a colori) e la brace che si vede nelle fughe, a chiazze. */
export function matBrace(map: THREE.Texture, luce: THREE.Texture, scala: number, nuvole: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...COMUNI, map: { value: map }, luce: { value: luce }, uScala: { value: scala }, uNuvole: { value: nuvole } },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec2 uv1; varying vec3 vW; varying vec2 vUv; varying vec2 vUl;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vUv = uv; vUl = uv1; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${TESTA}
      uniform sampler2D map, luce, uNuvole; uniform float uScala; varying vec2 vUl;
      void main(){
        vec3 a = texture2D(map, vUv).rgb;
        float g = dot(a, vec3(0.3333));
        vec2 n = texture2D(uNuvole, vW.xz * 0.045).rg;
        vec3 c = a * (0.72 + 0.56 * n.g) * texture2D(luce, vUl).rgb * uScala;
        float chiazza = smoothstep(0.56, 0.86, n.r + 0.10 * sin(uTempo * 0.8 + vW.z * 0.3)) * (1.0 - 0.75 * smoothstep(2.6, 0.4, abs(vW.x)));
        c += vec3(1.7, 0.20, 0.012) * (smoothstep(0.075, 0.018, g) * chiazza);
        ${FINE}
      }`,
  });
}

/** Ghiaccio di Cocito: luce cotta, riflesso del chiarore e, in lontananza, il rosso di Lucifero che ci scivola sopra. */
export function matGhiaccio(map: THREE.Texture, luce: THREE.Texture, scala: number, nuvole: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...COMUNI, map: { value: map }, luce: { value: luce }, uScala: { value: scala }, uNuvole: { value: nuvole } },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec2 uv1; varying vec3 vW; varying vec2 vUv; varying vec2 vUl;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vUv = uv; vUl = uv1; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${TESTA}
      uniform sampler2D map, luce, uNuvole; uniform float uScala; varying vec2 vUl;
      void main(){
        vec2 n = texture2D(uNuvole, vW.xz * 0.021).rg;
        vec3 V = normalize(cameraPosition - vW);
        // le crepe stanno sotto: si spostano un po' con lo sguardo
        vec3 su = texture2D(map, vUv).rgb, giu = texture2D(map, vUv * 0.63 + vec2(0.31, 0.17) - V.xz * 0.05).rgb;
        vec3 a = su * 0.62 + giu * giu * 0.62;
        a *= 0.70 + 0.62 * n.r;
        a = mix(a, vec3(0.62, 0.74, 0.84), smoothstep(0.62, 0.90, n.g) * 0.55); // brina
        vec3 c = a * texture2D(luce, vUl).rgb * uScala;
        float fr = 1.0 - max(V.y, 0.0); fr *= fr; fr *= fr;
        c += uFog * fr * (0.35 + 0.5 * dot(a, vec3(0.333)));
        float lu = exp(-abs(vW.x) * 0.055) * smoothstep(-330.0, -545.0, vW.z);
        c += vec3(1.1, 0.20, 0.05) * (fr * lu * (0.35 + a.b));
        ${FINE}
      }`,
  });
}

const QUADRO = (): THREE.InstancedBufferGeometry => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};

/** Fiamme e fumo: cartoncini sempre girati verso la camera, tutti in un disegno solo. Il fuoco si somma, il fumo copre. */
export class Fiamme {
  readonly mesh: THREE.Mesh;
  private a: THREE.InstancedBufferAttribute;
  private b: THREE.InstancedBufferAttribute;
  private geo = QUADRO();
  private fisse = 0;
  private n = 0;
  constructor(nuvole: THREE.Texture, private max: number) {
    const mk = (nome: string): THREE.InstancedBufferAttribute => {
      const at = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
      this.geo.setAttribute(nome, at);
      return at;
    };
    this.a = mk('iA');
    this.b = mk('iB');
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({
      uniforms: { ...COMUNI, uNuvole: { value: nuvole } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `
        attribute vec4 iA; attribute vec4 iB; // x y z larghezza | altezza, seme, tipo (0 fuoco, 1 fumo, 2 fiammata), forza
        varying vec2 vUv; varying vec4 vB; varying float vD;
        void main(){
          vUv = position.xy; vB = iB;
          vec3 v = cameraPosition - iA.xyz; float d = length(v.xz);
          vec2 l = d > 0.001 ? vec2(v.z, -v.x) / d : vec2(1.0, 0.0);
          vec3 w = iA.xyz + vec3(l.x, 0.0, l.y) * (position.x * iA.w * 0.5) + vec3(0.0, position.y * iB.x, 0.0);
          vD = distance(cameraPosition, w);
          gl_Position = iB.w <= 0.0 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(w, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uNuvole; uniform float uTempo, uFogK; varying vec2 vUv; varying vec4 vB; varying float vD;
        void main(){
          float t = uTempo, s = vB.y * 7.31, y = vUv.y;
          float vel = exp(-max(vD - 14.0, 0.0) * uFogK * 0.7);
          if (vB.z > 0.5 && vB.z < 1.5) {
            float n = texture2D(uNuvole, vec2(vUv.x * 0.22 + s, y * 0.30 - t * 0.045)).r * 0.6 + texture2D(uNuvole, vec2(vUv.x * 0.5 - s, y * 0.7 - t * 0.09)).g * 0.4;
            float r = length(vec2(vUv.x, y * 2.0 - 1.0));
            float a = smoothstep(1.0, 0.25, r + (0.5 - n) * 0.9) * vB.w * vel;
            if (a < 0.01) discard;
            vec3 c = mix(vec3(0.34, 0.10, 0.045), vec3(0.055, 0.035, 0.034), smoothstep(0.05, 0.75, y + (n - 0.5) * 0.5));
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
            gl_FragColor = vec4(gl_FragColor.rgb * a, a);
            return;
          }
          float n = texture2D(uNuvole, vec2(vUv.x * 0.20 + s, y * 0.34 - t * 0.62)).r * 0.62 + texture2D(uNuvole, vec2(vUv.x * 0.46 - s, y * 0.72 - t * 1.25)).g * 0.38;
          float x = vUv.x + (n - 0.5) * 1.15 * y;
          float lar = vB.z > 1.5 ? mix(0.82, 0.42, y) : mix(0.88, 0.16, y);
          float f = smoothstep(0.0, 0.62, 1.0 - abs(x) / lar - y * 0.55 + (n - 0.42) * 1.5) * smoothstep(0.0, 0.07, y) * smoothstep(1.0, 0.72, y + (0.5 - n) * 0.6);
          f *= vB.w * vel;
          if (f < 0.012) discard;
          vec3 c = mix(vec3(0.60, 0.028, 0.002), vec3(1.0, 0.21, 0.012), smoothstep(0.06, 0.50, f));
          c = mix(c, vec3(1.0, 0.56, 0.10), smoothstep(0.50, 0.86, f)); c = mix(c, vec3(1.0, 0.88, 0.45), smoothstep(0.86, 1.0, f) * smoothstep(0.7, 0.1, y));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
          float a = smoothstep(0.0, 0.5, f);
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * 0.62);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 18;
    this.geo.instanceCount = 0;
  }
  private scrivi(i: number, x: number, y: number, z: number, largo: number, alto: number, seme: number, tipo: number, forza: number): void {
    (this.a.array as Float32Array).set([x, y, z, largo], i * 4);
    (this.b.array as Float32Array).set([alto, seme, tipo, forza], i * 4);
  }
  /** quelle che bruciano sempre, dalla più lontana alla più vicina di chi corre verso -z */
  ferme(el: number[][]): void {
    for (const [x, y, z, l, h, tipo = 0, forza = 1] of el) if (this.fisse < this.max) this.scrivi(this.fisse++, x, y, z, l, h, (this.fisse * 0.618) % 1, tipo, forza);
    this.a.needsUpdate = this.b.needsUpdate = true;
    this.geo.instanceCount = this.n = this.fisse;
  }
  inizio(): void { this.n = this.fisse; }
  una(x: number, y: number, z: number, largo: number, alto: number, seme: number, tipo: number, forza: number): void {
    if (this.n < this.max) this.scrivi(this.n++, x, y, z, largo, alto, seme, tipo, forza);
  }
  fine(): void {
    this.geo.instanceCount = this.n;
    if (this.n > this.fisse || this.eran > this.fisse) this.a.needsUpdate = this.b.needsUpdate = true;
    this.eran = this.n;
  }
  private eran = 0;
}

/** Faville che salgono e, sul ghiaccio, neve che scende: una scatola di punti che si sposta con la camera. */
export function creaFaville(n = 260): { mesh: THREE.Points; gelo: { value: number } } {
  const p = new Float32Array(n * 3), q = new Float32Array(n), g = new THREE.BufferGeometry();
  let seme = 11;
  const caso = (): number => ((seme = (seme * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < n; i++) { p.set([caso(), caso(), caso()], i * 3); q[i] = caso(); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('caso', new THREE.BufferAttribute(q, 1));
  const gelo = { value: 0 };
  const m = new THREE.ShaderMaterial({
    uniforms: { ...COMUNI, uGelo: gelo, uAlto: { value: 900 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float caso; uniform float uTempo, uGelo, uAlto; varying vec4 vC;
      void main(){
        vec3 lati = vec3(24.0, 13.0, 34.0);
        float neve = step(caso, uGelo);
        vec3 v = mix(vec3(0.25, 1.15 + caso * 1.6, 0.35), vec3(-0.7, -1.3 - caso, 1.6), neve);
        vec3 w = position * lati + v * uTempo + vec3(sin(uTempo * (0.7 + caso) + caso * 40.0), 0.0, cos(uTempo * (0.6 + caso) + caso * 17.0)) * (0.35 + caso * 0.7);
        vec3 c0 = vec3(cameraPosition.x, 5.6, cameraPosition.z - 15.0);
        w = c0 + mod(w - c0 + lati * 0.5, lati) - lati * 0.5;
        vec4 mv = viewMatrix * vec4(w, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uAlto * mix(0.030, 0.042, neve) * (0.5 + caso * 0.8) / max(0.5, -mv.z), 1.0, 26.0);
        // vicino ai bordi della scatola svaniscono, così non scattano da una parte all'altra
        vec3 b = abs(w - c0) / (lati * 0.5);
        float a = smoothstep(1.0, 0.8, max(b.x, max(b.y, b.z))) * smoothstep(1.2, 3.0, -mv.z);
        float bri = 0.6 + 0.4 * sin(uTempo * (6.0 + caso * 9.0) + caso * 90.0);
        vC = vec4(mix(vec3(1.0, 0.42 + 0.3 * caso, 0.08) * bri, vec3(0.80, 0.90, 1.0) * 0.75, neve), a);
      }`,
    fragmentShader: /* glsl */ `
      varying vec4 vC;
      void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.15, r) * vC.a; if (a < 0.01) discard; gl_FragColor = vec4(vC.rgb, a * 0.85); }`,
  });
  const mesh = new THREE.Points(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 19;
  mesh.onBeforeRender = (r) => { m.uniforms.uAlto.value = r.getDrawingBufferSize(MISURA).y; };
  return { mesh, gelo };
}
const MISURA = new THREE.Vector2();

/** Lucifero: colore e luce nei vertici; `uv` = (quanto è ala, quanto è mandibola). Batte le ali e mastica. */
export function matLucifero(scala: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...COMUNI, uScala: { value: scala } },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec4 color; uniform float uTempo; varying vec3 vW; varying vec2 vUv; varying vec3 vL;
      void main(){
        vec3 p = position; float ala = (uv.x - 0.5) * 3.0, q = abs(ala), t = uTempo * 1.35;
        p.z += sin(t - q * 1.1) * q * q * 7.0; p.y += sin(t - 0.9 - q * 0.8) * q * 3.2; p.x -= ala * (0.5 + 0.5 * sin(t)) * 1.6;
        float m = abs(sin(uTempo * 3.1)); p.y -= uv.y * m * 1.25; p.y += (1.0 - uv.y) * 0.10 * sin(uTempo * 1.1);
        vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vUv = uv; vL = color.rgb * color.rgb; gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${TESTA}
      uniform float uScala; varying vec3 vL;
      void main(){
        vec3 c = vL * uScala;
        // si deve vedere fin dalla porta del ghiaccio: la foschia lo copre meno di tutto il resto
        float dC = distance(cameraPosition, vW);
        c = mix(c, uFog, 1.0 - exp(-max(dC - 40.0, 0.0) * uFogK * 0.42));
        SCHERMO(c);
      }`,
  });
}

/** La volta della caverna: sopra quella di fuoco, sotto quella di ghiaccio; `gelo` passa dall'una all'altra. */
export function creaVolta(map: THREE.Texture): { mesh: THREE.Mesh; gelo: { value: number }; stelle: { value: number } } {
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.generateMipmaps = false;
  map.wrapS = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const gelo = { value: 0 }, stelle = { value: 0 }, sfera = new THREE.SphereGeometry(10, 48, 48), q = sfera.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < q.count; i++) q.setXY(i, 0.25 - q.getX(i), (q.getY(i) * 180 - 90 + 3.5) / 66.8);
  const mesh = new THREE.Mesh(sfera, new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, uGelo: gelo, uStelle: stelle, uTempo: COMUNI.uTempo }, depthWrite: false, side: THREE.BackSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vD; void main(){ vUv = uv; vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vD; uniform sampler2D map; uniform float uGelo, uStelle, uTempo;
      float caso(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      void main(){
        float v = clamp(vUv.y, 0.004, 0.996) * 0.5;
        vec3 c = uGelo > 0.999 ? texture2D(map, vec2(vUv.x, v)).rgb : uGelo < 0.001 ? texture2D(map, vec2(vUv.x, v + 0.5)).rgb : mix(texture2D(map, vec2(vUv.x, v + 0.5)).rgb, texture2D(map, vec2(vUv.x, v)).rgb, uGelo);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        if (uStelle > 0.0) {
          // «e quindi uscimmo a riveder le stelle»
          vec3 d = normalize(vD), q = d * 46.0, i = floor(q), f = fract(q) - 0.5;
          float n = caso(i), su = smoothstep(0.02, 0.30, d.y) * uStelle;
          vec3 o = (vec3(caso(i + 3.1), caso(i + 7.7), caso(i + 1.9)) - 0.5) * 0.5;
          float s = step(0.86, n) * smoothstep(0.16, 0.02, length(f - o)) * (0.65 + 0.35 * sin(uTempo * (1.5 + n * 3.0) + n * 90.0));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.030, 0.050, 0.135) + vec3(0.10, 0.07, 0.20) * pow(1.0 - d.y, 3.0), su * 0.92) + vec3(1.0, 0.95, 0.84) * (s * su);
        }
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return { mesh, gelo, stelle };
}
