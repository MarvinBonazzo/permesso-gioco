/**
 * Dalla luce ai colori dello schermo, in una lettura sola.
 *
 * La curva da pellicola (AgX, la stessa di three) e la codifica sRGB sono una quindicina di potenze
 * e logaritmi per ogni punto dello schermo: su un telefono, a piena risoluzione, costavano più del resto del disegno.
 * Qui stanno in una tabella 32x32x32 preparata una volta sola; la differenza media è un quarto di un 255esimo.
 */
import * as THREE from 'three';

const N = 32;
type V3 = [number, number, number];
const per = (m: number[], v: V3): V3 => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
// le stesse matrici di three (tonemapping_pars_fragment), per colonne
const A_2020 = [0.6274, 0.0691, 0.0164, 0.3293, 0.9195, 0.088, 0.0433, 0.0113, 0.8956];
const A_SRGB = [1.6605, -0.1246, -0.0182, -0.5876, 1.1329, -0.1006, -0.0728, -0.0083, 1.1187];
const DENTRO = [0.856627153315983, 0.137318972929847, 0.11189821299995, 0.0951212405381588, 0.761241990602591, 0.0767994186031903, 0.0482516061458583, 0.101439036467562, 0.811302368396859];
const FUORI = [1.1271005818144368, -0.1413297634984383, -0.14132976349843826, -0.11060664309660323, 1.157823702216272, -0.11060664309660294, -0.016493938717834573, -0.016493938717834257, 1.2519364065950405];
const taglia = (x: number): number => Math.min(1, Math.max(0, x));

/** Il colore che si vede (0..1, sRGB) per una luce già moltiplicata per l'esposizione. */
export function schermo(luce: V3): V3 {
  const v = per(DENTRO, per(A_2020, luce)).map((k) => {
    const x = taglia((Math.log2(Math.max(k, 1e-10)) + 12.47393) / 16.499999), a = x * x, b = a * a;
    return 15.5 * b * a - 40.14 * b * x + 31.96 * b - 6.868 * a * x + 0.4298 * a + 0.1191 * x - 0.00232;
  }) as V3;
  return per(A_SRGB, per(FUORI, v).map((k) => Math.max(0, k) ** 2.2) as V3).map((k) => { const c = taglia(k); return c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055; }) as V3;
}

function tabella(): THREE.Data3DTexture {
  const d = new Uint8Array(N * N * N * 4), luce = (i: number): number => { const s = i / (N - 1), q = s * s; return q >= 1 ? 1e6 : q / (1 - q); };
  for (let b = 0, i = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++, i += 4) {
    const c = schermo([luce(r), luce(g), luce(b)]);
    d[i] = Math.round(c[0] * 255);
    d[i + 1] = Math.round(c[1] * 255);
    d[i + 2] = Math.round(c[2] * 255);
    d[i + 3] = 255;
  }
  const t = new THREE.Data3DTexture(d, N, N, N);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

/** Da mettere fra gli uniform di ogni materiale che usa SCHERMO. */
export const CURVA = { value: tabella() };

/** Fine di ogni disegno: `SCHERMO(luce)` scrive il colore sullo schermo; nei riflessi, che sono ancora luce, la lascia com'è. */
export const CURVA_GLSL = /* glsl */ `
#ifdef TONE_MAPPING
uniform sampler3D uCurva;
vec3 curva(vec3 c){ c = max(c, vec3(0.0)) * toneMappingExposure; return texture(uCurva, sqrt(c / (c + 1.0)) * ${((N - 1) / N).toFixed(6)} + ${(0.5 / N).toFixed(6)}).rgb; }
#define SCHERMO(c) gl_FragColor = vec4(curva(c), 1.0)
#else
#define SCHERMO(c) gl_FragColor = vec4(c, 1.0)
#endif
`;
