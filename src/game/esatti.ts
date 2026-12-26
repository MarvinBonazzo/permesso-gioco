/**
 * Seno, coseno ed esponenziale fatti solo di somme e moltiplicazioni. Quelli del browser possono differire all'ultima cifra da un telefono all'altro,
 * e basta quella per far nascere una strada diversa dallo stesso seme: così invece una partita si può rigiocare identica dappertutto (vedi `src/arbitro`).
 * I numeri sono quelli di fdlibm (Sun Microsystems, licenza libera).
 */
const sinK = (x: number): number => {
  const z = x * x;
  return x + x * z * (-1.66666666666666324348e-1 + z * (8.33333333332248946124e-3 + z * (-1.98412698298579493134e-4 + z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10)))));
};
const cosK = (x: number): number => {
  const z = x * x;
  return 1 - (0.5 * z - z * z * (4.16666666666666019037e-2 + z * (-1.38888888888741095749e-3 + z * (2.48015872894767294178e-5 + z * (-2.75573143513906633035e-7 + z * (2.0875723212981748279e-9 + z * -1.13596475577881948265e-11))))));
};
/** `quarti` in più: il coseno è il seno un quarto di giro più avanti */
function giro(x: number, quarti: number): number {
  const n = Math.round(x * 0.6366197723675814), r = x - n * 1.5707963267341256 - n * 6.077100506506192e-11, q = (((n + quarti) % 4) + 4) % 4;
  return q === 0 ? sinK(r) : q === 1 ? cosK(r) : q === 2 ? -sinK(r) : -cosK(r);
}
export const sin = (x: number): number => giro(x, 0);
export const cos = (x: number): number => giro(x, 1);
export function exp(x: number): number {
  const n = Math.round(x * 1.4426950408889634), r = x - n * 0.6931471803691238 - n * 1.9082149292705877e-10;
  let s = 1;
  for (let k = 14; k > 0; k--) s = 1 + (s * r) / k;
  for (let k = Math.abs(n); k > 0; k--) s = n > 0 ? s * 2 : s / 2;
  return s;
}
