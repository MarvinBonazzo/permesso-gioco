/** Dov'è passato chi correva, passo per passo, scritto in poco posto: una spezzata che non se ne allontana mai più di quanto le si concede. */
import { GRIGLIA } from '../game/sim';

/** al massimo un'ora e mezzo di corsa */
export const PASSI_MAX = 120 * 5400;
/** entro mezza tacca della griglia la posizione torna esatta */
const ESATTO = 0.45, TRATTO = 1200;

const varint = (out: number[], n: number): void => {
  while (n > 127) { out.push((n & 127) | 128); n = Math.floor(n / 128); }
  out.push(n);
};
/**
 * `tacche[k]`: di lato dopo il passo k+1, in tacche della griglia; si parte sempre da 0.
 * `largo`: di quante tacche ci si può scostare. `giusti`: i tratti [da, a) dove invece si deve essere precisi.
 */
export function codifica(tacche: ArrayLike<number>, largo: number, giusti: readonly (readonly [number, number])[] = []): string {
  const n = tacche.length, out: number[] = [], stretto = new Uint8Array(n);
  for (const [da, a] of giusti) stretto.fill(1, Math.max(0, da), Math.max(0, a));
  varint(out, n);
  for (let i = 0, q0 = 0; i < n;) {
    let lo = -Infinity, hi = Infinity, j1 = i, q1 = q0;
    for (let j = i + 1; j <= n && j - i <= TRATTO && lo <= hi; j++) {
      const d = j - i, x = tacche[j - 1], e = stretto[j - 1] ? ESATTO : Math.max(ESATTO, largo), m = (x - q0) / d;
      if (m >= lo && m <= hi) { j1 = j; q1 = x; }
      lo = Math.max(lo, (x - e - q0) / d);
      hi = Math.min(hi, (x + e - q0) / d);
    }
    varint(out, j1 - i);
    const dq = q1 - q0;
    varint(out, dq < 0 ? -2 * dq - 1 : 2 * dq);
    i = j1;
    q0 = q1;
  }
  let s = '';
  for (const b of out) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/** Le posizioni in metri; null se non è una traccia. */
export function decodifica(testo: string): Float64Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(testo)) return null;
  let s: string;
  try { s = atob(testo.replace(/-/g, '+').replace(/_/g, '/')); } catch { return null; }
  let i = 0;
  const leggi = (): number => {
    let n = 0, k = 1;
    for (;;) {
      if (i >= s.length || k > 2 ** 28) return NaN;
      const b = s.charCodeAt(i++);
      n += (b & 127) * k;
      if (b < 128) return n;
      k *= 128;
    }
  };
  const n = leggi();
  if (!(n > 0 && n <= PASSI_MAX)) return null;
  const xs = new Float64Array(n);
  for (let k = 0, q = 0; k < n;) {
    const d = leggi(), z = leggi();
    if (!(d > 0) || !(z >= 0) || k + d > n) return null;
    const dq = z % 2 ? -(z + 1) / 2 : z / 2;
    for (let j = 1; j <= d; j++) xs[k + j - 1] = (q + (dq * j) / d) / GRIGLIA;
    k += d;
    q += dq;
  }
  return i === s.length ? xs : null;
}
