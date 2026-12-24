/** Una piccola immagine di disturbi per il lastricato, che si ripete senza giunte. Si prepara all'avvio: non pesa niente da scaricare. */
import * as THREE from 'three';

const N = 256;
/** disturbo morbido con `celle` caselle per lato */
function disturbo(celle: number, seme: number): (x: number, y: number) => number {
  const v = new Float32Array(celle * celle);
  let s = seme;
  for (let i = 0; i < v.length; i++) v[i] = (s = (s * 16807) % 2147483647) / 2147483647;
  const m = (t: number): number => t * t * (3 - 2 * t);
  return (x, y) => {
    const p = (x * celle) / N, q = (y * celle) / N, i = Math.floor(p), j = Math.floor(q), a = m(p - i), b = m(q - j), i1 = (i + 1) % celle, j1 = (j + 1) % celle;
    return (v[j * celle + i] * (1 - a) + v[j * celle + i1] * a) * (1 - b) + (v[j1 * celle + i] * (1 - a) + v[j1 * celle + i1] * a) * b;
  };
}

/** rosso: velatura larga, da leggere ogni 100 m; verde: grana fine della pietra, ogni metro (da lontano svanisce da sé) */
export function creaGrana(): THREE.DataTexture {
  const largo = disturbo(23, 11), medio = disturbo(71, 23), fine = disturbo(46, 37), minuto = disturbo(95, 53), d = new Uint8Array(N * N * 4);
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i += 4) {
    d[i] = Math.round((largo(x, y) * 0.6 + medio(x, y) * 0.4) * 255);
    d[i + 1] = Math.round((fine(x, y) + minuto(x, y)) * 127.5);
    d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
