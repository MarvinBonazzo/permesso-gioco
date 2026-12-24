/**
 * Materiali della città: il colore viene dalle foto, la luce è già cotta nelle texture.
 * Niente luci in tempo reale: è quello che permette una Firenze realistica anche sul telefono.
 */
import * as THREE from 'three';
import { CURVA, CURVA_GLSL } from './curva';
import { creaGrana } from './grana';

/** Valori comuni a tutti i materiali, aggiornati una volta per fotogramma. */
export const COMUNI = {
  uFog: { value: new THREE.Color(0.62, 0.74, 0.92) },
  uFogK: { value: 0.0011 },
  uTempo: { value: 0 },
  uCurva: CURVA,
};
/** la foschia del tramonto su Ponte Vecchio */
export const FOSCHIA_SERA = new THREE.Color(0.7, 0.47, 0.32);

const FINE = /* glsl */ `
  float dC = distance(cameraPosition, vW);
  c = mix(c, uFog, 1.0 - exp(-max(dC - 14.0, 0.0) * uFogK));
  SCHERMO(c);
`;
const TESTA = /* glsl */ `
${CURVA_GLSL}
uniform vec3 uFog; uniform float uFogK;
varying vec3 vW; varying vec2 vUv;
`;
/** velature e grana del lastricato: due letture al posto di sei disturbi calcolati punto per punto */
const GRANA = { value: creaGrana() };

/** Facciate vere, ripetute con istanze: ognuna ha il suo rettangolo nella carta della luce e la sua tinta d'intonaco. */
/** `sole`: colore del sole sulle facciate (di mattina quello di base); `tutto`: la tinta prende tutta la facciata, non solo l'intonaco */
export interface OpzFacciata { sole?: THREE.Color; tutto?: boolean }
export function matFacciata(map: THREE.Texture, luce: THREE.Texture, scala: number, sole: THREE.Vector3, muro: number[], o: OpzFacciata = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...COMUNI, map: { value: map }, luce: { value: luce }, uScala: { value: scala }, uSole: { value: sole }, uMuro: { value: new THREE.Vector4(...muro.map((k) => (k * 3) / (muro[0] + muro[1] + muro[2])), 3 / (muro[0] + muro[1] + muro[2])) }, uSoleC: { value: o.sole ?? new THREE.Color(5.4, 4.65, 3.62) }, uTutto: { value: o.tutto ? 1 : 0 },
    },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec2 uv1; attribute vec4 aLuce; attribute vec3 aTinta; attribute vec3 aN;
      uniform vec3 uSole;
      varying vec3 vW; varying vec2 vUv; varying vec2 vUl; varying vec3 vTinta; varying vec4 vLato;
      void main(){
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vec3 n = normalize(mat3(instanceMatrix) * normal);
        vW = w.xyz; vUv = uv; vUl = aLuce.xy + uv1 * aLuce.zw; vTinta = aTinta;
        // facce di spessore: sole diretto, sole che prende la facciata accanto, luce del cielo
        float lato = 1.0 - smoothstep(0.86, 0.94, normal.z);
        vLato = vec4(lato, max(dot(n, uSole), 0.0), max(dot(aN, uSole), 0.0), 0.72 + 0.42 * n.y);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${TESTA}
      uniform sampler2D map, luce; uniform float uScala, uTutto; uniform vec4 uMuro; uniform vec3 uSoleC;
      varying vec2 vUl; varying vec3 vTinta; varying vec4 vLato;
      void main(){
        vec3 a = texture2D(map, vUv).rgb;
        float la = dot(a, vec3(0.3333)) + 0.004;
        float m = max(smoothstep(0.30, 0.12, distance(a / la, uMuro.rgb)) * smoothstep(0.30, 0.62, la * uMuro.a), uTutto);
        a *= mix(vec3(1.0), vTinta, m);
        vec3 L = texture2D(luce, vUl).rgb * uScala;
        float l = dot(L, vec3(0.3333));
        float f = vLato.z * 4.55;
        float vis = f > 0.3 ? smoothstep(0.30, 0.75, (l - 0.32) / f) : 0.0;
        // dove batte il sole, la strada chiara rimanda luce anche negli spessori in ombra
        vec3 amb = max(L - uSoleC * vLato.z * vis, vec3(0.10)) + vec3(0.30, 0.26, 0.21) * vis;
        L = mix(L, uSoleC * vLato.y * vis * 0.9 + amb * vLato.w, vLato.x);
        vec3 c = a * L;
        ${FINE}
      }`,
  });
}

/** Terra: lastricato con luce cotta, grana ravvicinata e una velatura larga che nasconde la ripetizione. */
/** colore della luce a terra, all'ombra e al sole: nella texture c'è solo quanta ce n'è */
export interface TintaTerra { ombra: number[]; sole: number[] }
export function matTerra(map: THREE.Texture, luce: THREE.Texture, scala: number, sole: THREE.Vector3, t?: TintaTerra, lucido = 0, tinta = new THREE.Color(1, 1, 1)): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    defines: lucido > 0 ? { LUCIDO: '' } : {},
    uniforms: { ...COMUNI, uGrana: GRANA, map: { value: map }, luce: { value: luce }, uScala: { value: scala }, uSole: { value: sole }, uLucido: { value: lucido }, uTinta: { value: tinta }, uOmbra: { value: new THREE.Color(...((t?.ombra ?? [1, 1, 1]) as [number, number, number])) }, uChiaro: { value: new THREE.Color(...((t?.sole ?? [1, 1, 1]) as [number, number, number])) } },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec2 uv1; varying vec3 vW; varying vec2 vUv; varying vec2 vUl; varying vec2 vP;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vP = position.xz; vUv = uv; vUl = uv1; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${TESTA}
      uniform sampler2D map, luce, uGrana; uniform float uScala, uLucido; uniform vec3 uSole, uTinta, uOmbra, uChiaro; varying vec2 vUl; varying vec2 vP;
      void main(){
        vec3 a = texture2D(map, vUv).rgb * uTinta;
        a *= 0.86 + 0.28 * texture2D(uGrana, vP * 0.01).r;
        a *= 0.84 + 0.32 * texture2D(uGrana, vP).g;
        vec3 L = texture2D(luce, vUl).rgb * uScala;
        L *= mix(uOmbra, uChiaro, smoothstep(0.45, 2.2, L.g));
        vec3 c = a * L;
        vec3 V = normalize(cameraPosition - vW);
        float fr = 1.0 - max(V.y, 0.0), ru = 0.55 + 0.9 * dot(a, vec3(1.0));
        fr *= fr; fr *= fr;
        c += uFog * (fr * (0.05 + 0.10 * uLucido) * ru);
        #ifdef LUCIDO
          float h = max(normalize(V + uSole).y, 0.0); h *= h; h *= h; float h12 = h * h * h, h48 = h12 * h12; h48 *= h48;
          c += vec3(1.0, 0.86, 0.66) * (smoothstep(1.2, 3.2, L.r) * uLucido * ru * (0.7 * h48 + 0.35 * h12));
        #endif
        ${FINE}
      }`,
  });
}

/** Pezzi del kit (gronde, insegne, lanterne, tende...): atlante unico, luce nei vertici (radice quadrata, da 0 a 1). */
export function matKit(map: THREE.Texture, scala: number, doppio = true): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...COMUNI, map: { value: map }, uScala: { value: scala } },
    side: doppio ? THREE.DoubleSide : THREE.FrontSide,
    vertexShader: /* glsl */ `
      attribute vec4 color; varying vec3 vW; varying vec2 vUv; varying vec3 vL;
      void main(){
        vec4 w = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          w = instanceMatrix * w;
        #endif
        w = modelMatrix * w; vW = w.xyz; vUv = uv; vL = color.rgb; gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${TESTA}
      uniform sampler2D map; uniform float uScala; varying vec3 vL;
      void main(){ vec3 c = texture2D(map, vUv).rgb * (vL * vL * uScala); ${FINE} }`,
  });
}

/** Tinta unita con la foschia: fodere e fondali che si vedono solo da una fessura. */
export function matPieno(tinta: THREE.Color): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...COMUNI, uTinta: { value: tinta } },
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec2 vUv;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vUv = vec2(0.0); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${TESTA}
      uniform vec3 uTinta;
      void main(){ vec3 c = uTinta; ${FINE} }`,
  });
}

/** Oggetti con luce cotta nella texture (seconda serie di coordinate). */
export function matCotto(map: THREE.Texture, luce: THREE.Texture, scala: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...COMUNI, map: { value: map }, luce: { value: luce }, uScala: { value: scala } },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec2 uv1; varying vec3 vW; varying vec2 vUv; varying vec2 vUl;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vUv = uv; vUl = uv1; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${TESTA}
      uniform sampler2D map, luce; uniform float uScala; varying vec2 vUl;
      void main(){ vec3 c = texture2D(map, vUv).rgb * texture2D(luce, vUl).rgb * uScala; ${FINE} }`,
  });
}

/** Lontananze ritagliate dalle foto: la luce è quella dello scatto. */
export function matFoto(map: THREE.Texture, forza: THREE.Color, foschia = 1): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...COMUNI, map: { value: map }, uForza: { value: forza }, uVelo: { value: foschia } },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec2 vUv;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vUv = uv; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${TESTA}
      uniform sampler2D map; uniform vec3 uForza; uniform float uVelo;
      void main(){
        vec3 c = texture2D(map, vUv).rgb * uForza;
        c = mix(c, uFog, uVelo);
        SCHERMO(c);
      }`,
  });
}

/** L'altra riva: palazzi, argine e colline in un atlante solo; uv1 = (velo di foschia, metà della luminosità). */
export function matRiva(map: THREE.Texture, forza: THREE.Color): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...COMUNI, map: { value: map }, uForza: { value: forza } },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec2 uv1; varying vec3 vW; varying vec2 vUv; varying vec2 vQ;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vUv = uv; vQ = uv1; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${TESTA}
      uniform sampler2D map; uniform vec3 uForza; varying vec2 vQ;
      void main(){
        vec3 c = mix(texture2D(map, vUv).rgb * uForza * (vQ.y * 2.0), uFog, vQ.x);
        SCHERMO(c);
      }`,
  });
}

/** Cielo fotografico: segue la camera e si disegna per ultimo fra gli oggetti opachi. */
export interface Cielo { mesh: THREE.Mesh; gira: (a: number) => void; readonly giro: number; map: THREE.Texture }
/** `forza`: 1 = come si vede a schermo; di più per i riflessi, che passano dalla curva dei colori */
export function creaCielo(map: THREE.Texture, forza = 1): Cielo {
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.generateMipmaps = false;
  map.wrapS = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const giro = { value: 0 };
  // giro attorno all'orizzonte e altezza crescono di pari passo coi meridiani e i paralleli della sfera: basta calcolarli ai vertici
  const sfera = new THREE.SphereGeometry(10, 48, 48), q = sfera.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < q.count; i++) q.setXY(i, -q.getX(i) - 0.25, (q.getY(i) * 180 - 90 + 3.5) / 66.8);
  const m = new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, uGiro: giro, uForza: { value: forza } },
    depthWrite: false,
    side: THREE.BackSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv; uniform float uGiro;
      void main(){ vUv = vec2(uv.x + uGiro, uv.y); vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform sampler2D map; uniform float uForza;
      void main(){
        gl_FragColor = vec4(texture2D(map, vec2(vUv.x, clamp(vUv.y, 0.003, 0.997))).rgb * uForza, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(sfera, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return { mesh, map, gira: (a) => { giro.value = a; }, get giro() { return giro.value; } };
}
