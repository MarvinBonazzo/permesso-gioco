/**
 * Sintesi dei suoni, campione per campione: nessun file audio da scaricare.
 * Funzioni pure (numeri dentro, onda fuori): si possono provare anche senza browser.
 */
export const FREQ = 32000;
const TAU = Math.PI * 2;
export type Onda = Float32Array;

let seme = 1234567;
/** caso ripetibile: i suoni vengono uguali a ogni partita */
const caso = (): number => {
  seme = (seme + 0x6d2b79f5) | 0;
  let t = Math.imul(seme ^ (seme >>> 15), 1 | seme);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const rumore = (): number => caso() * 2 - 1;
const vuota = (sec: number): Onda => new Float32Array(Math.max(1, Math.ceil(sec * FREQ)));
export const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Filtro a stato variabile: frequenza e risonanza si possono cambiare a ogni campione. */
class Filtro {
  private s1 = 0;
  private s2 = 0;
  private g = 0;
  private k = 1;
  private d = 1;
  basso = 0;
  banda = 0;
  alto = 0;
  constructor(f = 1000, q = 0.7) {
    this.metti(f, q);
  }
  metti(f: number, q: number): this {
    this.g = Math.tan((Math.PI * Math.min(f, FREQ * 0.45)) / FREQ);
    this.k = 1 / q;
    this.d = 1 / (1 + this.g * (this.g + this.k));
    return this;
  }
  passa(x: number): this {
    const h = (x - (this.k + this.g) * this.s1 - this.s2) * this.d;
    const b = this.g * h + this.s1;
    const l = this.g * b + this.s2;
    this.s1 = this.g * h + b;
    this.s2 = this.g * b + l;
    this.alto = h;
    this.banda = b * this.k;
    this.basso = l;
    return this;
  }
}

/** porta il picco a `v` e smussa la coda, così non fa "tic" */
function chiudi(o: Onda, v = 0.9, coda = 0.006): Onda {
  let m = 1e-6;
  for (const x of o) m = Math.max(m, Math.abs(x));
  const n = Math.min(o.length, Math.floor(coda * FREQ));
  for (let i = 0; i < o.length; i++) o[i] *= (v / m) * Math.min(1, (o.length - i) / Math.max(1, n));
  return o;
}
function somma(a: Onda, b: Onda, da: number, vol = 1): void {
  const k = Math.floor(da * FREQ);
  for (let i = 0; i < b.length && i + k < a.length; i++) if (i + k >= 0) a[i + k] += b[i] * vol;
}

// ---------------------------------------------------------------- strumenti

/** Corda pizzicata (Karplus-Strong), due corde appena scordate come nel mandolino. */
export function corda(midi: number, sec = 1.1): Onda {
  const o = vuota(sec);
  for (const [scarto, vol] of [[1, 0.6], [1.0035, 0.5]] as const) {
    const L = FREQ / (hz(midi) * scarto), n = Math.floor(L), fr = L - n;
    const linea = new Float32Array(n + 2);
    const f = new Filtro(5200, 0.7);
    let media = 0;
    for (let i = 0; i < linea.length; i++) media += linea[i] = f.passa(rumore()).basso;
    for (let i = 0; i < linea.length; i++) linea[i] -= media / linea.length;
    let p = 0, prima = 0;
    for (let i = 0; i < o.length; i++) {
      const a = linea[p], b = linea[(p + 1) % linea.length];
      const y = a * (1 - fr) + b * fr;
      linea[p] = (y * 0.52 + prima * 0.476);
      prima = y;
      p = (p + 1) % linea.length;
      o[i] += y * vol;
    }
  }
  return chiudi(o, 0.9, 0.2);
}
/** Ance di fisarmonica: tre lamelle scordate, con un tremolio lento. */
export function ancia(midi: number, sec = 0.9): Onda {
  const o = vuota(sec), f = hz(midi), lp = new Filtro(2600, 0.8);
  const fasi = [0.1, 0.4, 0.75], sc = [0.994, 1, 1.0065];
  for (let i = 0; i < o.length; i++) {
    let x = 0;
    for (let k = 0; k < 3; k++) {
      fasi[k] = (fasi[k] + (f * sc[k]) / FREQ) % 1;
      const p = fasi[k];
      x += (p < 0.32 ? 1 : -0.47) + 0.35 * (2 * p - 1);
    }
    o[i] = lp.passa(x).basso * Math.min(1, i / (0.02 * FREQ));
  }
  return chiudi(o, 0.8, 0.05);
}
/** Fisarmonica dolce, per le note lunghe: due lamelle appena scordate, attacco lento, niente spigoli. */
export function mantice(midi: number, sec: number): Onda {
  const o = vuota(sec), f = hz(midi), lp = new Filtro(1500, 0.6);
  let a = 0, b = 0.3;
  for (let i = 0; i < o.length; i++) {
    const t = i / FREQ;
    a = (a + (f * 0.9985) / FREQ) % 1;
    b = (b + (f * 1.0025) / FREQ) % 1;
    const x = Math.sin(TAU * a) + Math.sin(TAU * b) + 0.4 * (Math.sin(2 * TAU * a) + Math.sin(2 * TAU * b)) + 0.22 * Math.sin(3 * TAU * a) + 0.1 * Math.sin(5 * TAU * b);
    o[i] = lp.passa(x).basso * Math.min(1, t / 0.07) * Math.exp(-t * 0.35);
  }
  return chiudi(o, 0.8, 0.25);
}
/** Basso tuba: fondamentale tonda con un po' di fiato in cima. */
export function tuba(midi: number, sec = 0.55): Onda {
  const o = vuota(sec), f = hz(midi);
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / FREQ, e = Math.min(1, t / 0.018) * Math.exp(-t * 3.4);
    ph += (f * (1 + 0.05 * Math.exp(-t * 60))) / FREQ;
    const a = TAU * ph, br = 0.3 + 0.9 * Math.exp(-t * 14);
    o[i] = e * (Math.sin(a) + 0.55 * Math.sin(2 * a) + 0.34 * br * Math.sin(3 * a) + 0.2 * br * Math.sin(4 * a) + 0.12 * br * Math.sin(5 * a));
  }
  return chiudi(o, 0.95, 0.06);
}
/** Clarinetto: armoniche dispari, attacco morbido, vibrato che entra dopo. */
export function clarino(midi: number, sec = 0.7): Onda {
  const o = vuota(sec), f = hz(midi);
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / FREQ;
    ph += (f * (1 + 0.006 * Math.min(1, t * 4) * Math.sin(TAU * 5.6 * t))) / FREQ;
    const a = TAU * ph, br = Math.min(1, t / 0.05);
    o[i] = Math.min(1, t / 0.022) * (Math.sin(a) + 0.06 * Math.sin(2 * a) + 0.5 * br * Math.sin(3 * a) + 0.28 * br * Math.sin(5 * a) + 0.13 * br * Math.sin(7 * a) + 0.012 * rumore());
  }
  return chiudi(o, 0.8, 0.08);
}
/** Trombone per la figuraccia: armoniche piene e sordina che fa "wah". */
export function trombone(midi: number, sec: number, cala = 0): Onda {
  const o = vuota(sec), f = hz(midi), lp = new Filtro(600, 2.2);
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / FREQ, k = t / sec;
    ph = (ph + (f * 2 ** ((-cala * k * k) / 12) * (1 + 0.012 * Math.sin(TAU * 5.2 * t) * Math.min(1, t * 3))) / FREQ) % 1;
    if (i % 32 === 0) lp.metti(380 + 1500 * Math.sin(Math.PI * Math.min(1, k * 1.15)) ** 1.4, 2.4);
    o[i] = lp.passa(2 * ph - 1 + 0.02 * rumore()).basso * Math.min(1, t / 0.03) * Math.min(1, (sec - t) / 0.07);
  }
  return chiudi(o, 0.85, 0.02);
}
/** Fagotto: ancia doppia, nasale, con le armoniche ammucchiate attorno ai 500 Hz. */
export function fagotto(midi: number, sec = 0.7): Onda {
  const o = vuota(sec), f = hz(midi), a = new Filtro(480, 2.6), b = new Filtro(1150, 3);
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / FREQ;
    ph = (ph + (f * (1 + 0.004 * Math.min(1, t * 4) * Math.sin(TAU * 5 * t))) / FREQ) % 1;
    const x = (ph < 0.22 ? 1 : -0.28) + 0.02 * rumore();
    o[i] = Math.min(1, t / 0.014) * (0.35 * x + a.passa(x).banda * 0.9 + b.passa(x).banda * 0.45) * (0.75 + 0.25 * Math.exp(-t * 12));
  }
  return chiudi(o, 0.85, 0.06);
}
/** Timpano: la pelle dà una nota, più qualche armonica storta che muore subito. */
export function timpano(midi: number, sec = 0.9): Onda {
  const o = vuota(sec), f = hz(midi), lp = new Filtro(900, 0.8);
  const modi: [number, number, number][] = [[1, 1, 4.2], [1.5, 0.6, 6], [1.98, 0.42, 8], [2.44, 0.26, 11], [3.1, 0.16, 16]], ph = modi.map(() => 0);
  for (let i = 0; i < o.length; i++) {
    const t = i / FREQ, giu = 1 + 0.035 * Math.exp(-t * 26);
    let x = 0;
    modi.forEach(([r, v, cala], j) => { ph[j] += (f * r * giu) / FREQ; x += v * Math.sin(TAU * ph[j]) * Math.exp(-t * cala); });
    o[i] = Math.min(1, t / 0.002) * x + lp.passa(rumore()).basso * 1.1 * Math.exp(-t * 70);
  }
  return chiudi(o, 0.95, 0.1);
}
/** Piatti: rumore di metallo, tante parziali che non stanno insieme. */
export function piatto(sec = 1.5): Onda {
  const o = vuota(sec), a = new Filtro(5200, 0.7), b = new Filtro(8600, 2.4), parti = [2.0, 3.01, 4.17, 5.43, 6.79, 8.21].map((r) => r * 547);
  for (let i = 0; i < o.length; i++) {
    const t = i / FREQ, x = rumore();
    let m = 0;
    for (const f of parti) m += Math.sin(TAU * f * t) > 0 ? 1 : -1;
    o[i] = (a.passa(x + m * 0.16).alto * 0.75 + b.passa(x).banda * 0.6) * (Math.exp(-t * 3.2) + 1.2 * Math.exp(-t * 32)) * Math.min(1, t / 0.0015);
  }
  return chiudi(o, 0.8, 0.2);
}
export function sonagli(): Onda {
  const o = vuota(0.16), a = new Filtro(6800, 0.9), b = new Filtro(9800, 6);
  for (let i = 0; i < o.length; i++) {
    const t = i / FREQ, x = rumore();
    o[i] = (a.passa(x).alto * 0.6 + b.passa(x).banda * 0.8) * Math.exp(-t * 34) * (0.75 + 0.25 * Math.sin(TAU * 63 * t));
  }
  return chiudi(o, 0.7);
}
export function battimano(): Onda {
  const o = vuota(0.18), f = new Filtro(1450, 1.6);
  for (let i = 0; i < o.length; i++) {
    const t = i / FREQ;
    let e = 0;
    for (const d of [0, 0.011, 0.023]) if (t >= d) e += Math.exp(-(t - d) * 190);
    if (t > 0.026) e += 0.55 * Math.exp(-(t - 0.026) * 32);
    o[i] = f.passa(rumore()).banda * e;
  }
  return chiudi(o, 0.8);
}
export function grancassa(): Onda {
  const o = vuota(0.26);
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / FREQ;
    ph += (52 + 95 * Math.exp(-t * 34)) / FREQ;
    o[i] = Math.sin(TAU * ph) * Math.exp(-t * 13) + rumore() * 0.18 * Math.exp(-t * 220);
  }
  return chiudi(o, 0.95);
}
/** Campana di bronzo: parziali stonate fra loro, le basse durano di più. */
export function campana(f: number, sec = 4.5): Onda {
  const o = vuota(sec);
  const par: [number, number, number][] = [[0.5, 0.55, 0.45], [1, 1, 0.8], [1.19, 0.62, 1.1], [1.51, 0.4, 1.5], [2, 0.75, 1.7], [2.52, 0.28, 2.8], [3.01, 0.2, 3.4], [4.17, 0.14, 5]];
  for (const [r, a, d] of par) {
    // due frecce che girano e si accorciano: come seno per esponenziale, ma senza calcolarli ogni volta
    for (const [k, vol] of [[1, a], [1.0022, a * 0.6]]) {
      const w = (TAU * f * r * k) / FREQ, s = Math.exp(-d / FREQ), cw = Math.cos(w) * s, sw = Math.sin(w) * s;
      let x = 0, y = vol;
      for (let i = 0; i < o.length; i++) {
        o[i] += x;
        const nx = x * cw + y * sw;
        y = y * cw - x * sw;
        x = nx;
      }
    }
  }
  for (let i = 0; i < 0.012 * FREQ; i++) o[i] += rumore() * 0.5 * (1 - i / (0.012 * FREQ));
  return chiudi(o, 0.8, 0.5);
}

// ---------------------------------------------------------------- passi, urti e sproing

export function passo(scalzo: boolean, variante: number): Onda {
  const o = vuota(scalzo ? 0.11 : 0.09);
  const f = new Filtro(scalzo ? 620 + variante * 90 : 1500 + variante * 260, scalzo ? 1.1 : 1.8);
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / FREQ;
    ph += (scalzo ? 120 : 165) * (1 + 1.4 * Math.exp(-t * 90)) / FREQ;
    const ciac = scalzo ? Math.exp(-t * 48) + 0.7 * Math.exp(-Math.max(0, t - 0.028) * 95) * (t > 0.028 ? 1 : 0) : Math.exp(-t * 115);
    o[i] = f.passa(rumore()).banda * ciac * (scalzo ? 1 : 0.85) + Math.sin(TAU * ph) * Math.exp(-t * (scalzo ? 42 : 60)) * 0.55;
  }
  return chiudi(o, 0.8);
}
/** Lo "sproing" di una molla: nota che oscilla sempre più in fretta mentre si spegne. */
export function sproing(base = 190, sec = 0.62): Onda {
  const o = vuota(sec);
  let ph = 0, fm = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / FREQ, k = t / sec;
    fm += (9 + 26 * k) / FREQ;
    const f = base * (1 + 0.9 * k) * (1 + 0.42 * Math.exp(-t * 3.2) * Math.sin(TAU * fm));
    ph += f / FREQ;
    const a = TAU * ph;
    o[i] = Math.exp(-t * 5.2) * (Math.sin(a) + 0.5 * Math.sin(2.01 * a) + 0.33 * Math.sin(3.02 * a) + 0.2 * Math.sin(5.03 * a));
  }
  return chiudi(o, 0.8, 0.03);
}
/** Botta: pancia contro pancia, con uno schiocco sopra. */
export function botta(): Onda {
  const o = vuota(0.32), f = new Filtro(900, 0.8);
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / FREQ;
    ph += (62 + 130 * Math.exp(-t * 26)) / FREQ;
    if (i % 32 === 0) f.metti(300 + 2600 * Math.exp(-t * 40), 0.9);
    o[i] = Math.sin(TAU * ph) * Math.exp(-t * 11) + f.passa(rumore()).basso * 1.5 * Math.exp(-t * 30);
  }
  return chiudi(o, 0.95, 0.03);
}
/** Stoffa che vola via sventolando. */
export function stoffa(): Onda {
  const o = vuota(0.7), f = new Filtro(1500, 0.8);
  for (let i = 0; i < o.length; i++) {
    const t = i / FREQ;
    if (i % 32 === 0) f.metti(700 + 1500 * Math.sin(Math.PI * Math.min(1, t / 0.7)), 0.9);
    o[i] = f.passa(rumore()).banda * Math.max(0, Math.sin(TAU * (15 * t + 9 * t * t))) ** 0.7 * Math.sin(Math.PI * Math.min(1, t / 0.7)) ** 0.8;
  }
  return chiudi(o, 0.55, 0.05);
}
/** Fruscio che passa: su o giù di tono. */
export function fruscio(da: number, a: number, sec: number, q = 1.4): Onda {
  const o = vuota(sec), f = new Filtro(da, q);
  for (let i = 0; i < o.length; i++) {
    const k = i / o.length;
    if (i % 16 === 0) f.metti(da * (a / da) ** k, q);
    o[i] = f.passa(rumore()).banda * Math.sin(Math.PI * k ** 0.7) ** 1.5;
  }
  return chiudi(o, 0.8);
}
/** Flauto a coulisse: il classico fischio che sale o scende. */
export function coulisse(da: number, a: number, sec: number): Onda {
  const o = vuota(sec);
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const k = i / o.length;
    ph += (da * (a / da) ** (k * k * (3 - 2 * k)) * (1 + 0.012 * Math.sin(TAU * 7 * k * sec))) / FREQ;
    o[i] = (Math.sin(TAU * ph) + 0.12 * Math.sin(2 * TAU * ph) + 0.03 * rumore()) * Math.min(1, k * 16) * Math.min(1, (1 - k) * 9);
  }
  return chiudi(o, 0.6);
}
/** Botto di fuoco d'artificio lontano: colpo sordo e poi lo scoppiettio delle scintille. */
export function botto(): Onda {
  const o = vuota(1.5), f = new Filtro(700, 0.7), g = new Filtro(3200, 1.2);
  let ph = 0, crepa = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / FREQ;
    ph += (44 + 90 * Math.exp(-t * 22)) / FREQ;
    if (t > 0.12 && caso() < 0.0022 * Math.exp(-(t - 0.12) * 2.2)) crepa = 0.5 + 0.5 * caso();
    crepa *= 0.9965;
    o[i] = Math.sin(TAU * ph) * Math.exp(-t * 7) + f.passa(rumore()).basso * 1.1 * Math.exp(-t * 9) + g.passa(rumore()).banda * crepa * 0.5;
  }
  return chiudi(o, 0.9, 0.2);
}
/** Campanellino per la schivata al pelo. */
export function tin(midi: number): Onda {
  const o = vuota(0.5), f = hz(midi);
  for (let i = 0; i < o.length; i++) {
    const t = i / FREQ;
    o[i] = Math.exp(-t * 9) * Math.sin(TAU * f * t) + 0.42 * Math.exp(-t * 15) * Math.sin(TAU * f * 2.756 * t) + 0.2 * Math.exp(-t * 26) * Math.sin(TAU * f * 5.4 * t);
  }
  return chiudi(o, 0.7, 0.05);
}
/** Scatto del telefono. */
export function scatto(): Onda {
  const o = vuota(0.16), f = new Filtro(3400, 1.3);
  for (let i = 0; i < o.length; i++) {
    const t = i / FREQ;
    let e = Math.exp(-t * 210);
    if (t > 0.062) e += 0.8 * Math.exp(-(t - 0.062) * 150);
    o[i] = f.passa(rumore()).banda * e;
  }
  return chiudi(o, 0.7);
}
/** Bassotto che ha visto qualcosa: "bau bau!". */
export function bau(): Onda {
  const o = vuota(0.42), f = new Filtro(1100, 2.2);
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / FREQ, q = t < 0.2 ? t : t - 0.2, k = Math.min(1, q / 0.15), e = q < 0.15 ? Math.sin(Math.PI * k ** 0.55) : 0;
    ph += (520 - 250 * k) / FREQ;
    if (i % 32 === 0) f.metti(1500 - 700 * k, 2.2);
    const dente = 2 * (ph % 1) - 1;
    o[i] = f.passa(dente + rumore() * 0.35).banda * e;
  }
  return chiudi(o, 0.7, 0.02);
}
/** Piccione che osserva: "cu-cuuu". */
export function piccione(): Onda {
  const o = vuota(1.1);
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / FREQ;
    const e = t < 0.22 ? Math.sin((Math.PI * t) / 0.22) : t > 0.32 ? Math.sin(Math.PI * Math.min(1, (t - 0.32) / 0.75)) ** 0.8 : 0;
    ph += (t < 0.3 ? 395 : 455 - 70 * (t - 0.32)) / FREQ;
    o[i] = Math.sin(TAU * ph) * e * (0.62 + 0.38 * Math.sin(TAU * 27 * t));
  }
  return chiudi(o, 0.6);
}

// ---------------------------------------------------------------- voci: borbottii, risate, folla

type Vocale = 'a' | 'e' | 'i' | 'o' | 'u';
const FORMANTI: Record<Vocale, [number, number, number]> = {
  a: [760, 1180, 2550], e: [510, 1850, 2550], i: [290, 2300, 3050], o: [540, 880, 2450], u: [320, 760, 2300],
};
/** Una gola: sorgente ronzante e tre risonanze che si spostano da una vocale all'altra. */
class Gola {
  private f = [new Filtro(), new Filtro(), new Filtro()];
  private ph = 0;
  private ora = [600, 1200, 2500];
  constructor(private taglia = 1) {}
  /** un campione: f0 in Hz, vocale bersaglio, quanta voce e quanto fiato */
  dai(f0: number, v: Vocale, voce: number, fiato: number, i: number): number {
    const b = FORMANTI[v];
    if (i % 24 === 0) {
      for (let k = 0; k < 3; k++) {
        this.ora[k] += (b[k] * this.taglia - this.ora[k]) * 0.09;
        this.f[k].metti(this.ora[k], [7, 9, 10][k]);
      }
    }
    this.ph = (this.ph + f0 / FREQ) % 1;
    const p = this.ph;
    const gl = p < 0.62 ? Math.sin((Math.PI * p) / 0.62) ** 2 * 1.6 - 0.6 : -0.6;
    const x = gl * voce + rumore() * fiato;
    return this.f[0].passa(x).banda + this.f[1].passa(x).banda * 0.72 + this.f[2].passa(x).banda * 0.4 + x * 0.05;
  }
}
/** Borbottio: segue vocali e consonanti del testo, ma non sono parole. */
export function borbottio(testo: string, f0 = 128, ritmo = 0.078, taglia = 1.04): Onda {
  const sil: { v: Vocale; c: string; pausa: number }[] = [];
  let c = '', pausa = 0;
  for (const ch of testo.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')) {
    if ('aeiou'.includes(ch)) {
      sil.push({ v: ch as Vocale, c, pausa });
      c = '';
      pausa = 0;
    } else if (/[a-z]/.test(ch)) c = ch;
    else if (/[,.!?…]/.test(ch)) pausa = 0.07;
  }
  const S = sil.slice(0, 16);
  const tot = S.reduce((t, s) => t + ritmo + s.pausa, 0.09);
  const o = vuota(tot), g = new Gola(taglia);
  const domanda = testo.includes('?'), grido = testo.includes('!');
  let t0 = 0;
  S.forEach((s, k) => {
    t0 += s.pausa;
    const n0 = Math.floor(t0 * FREQ), ultimo = k === S.length - 1, d = ritmo * (ultimo ? 1.9 : 1), n = Math.floor(d * FREQ);
    const sorda = 'ptkcqfs'.includes(s.c || ' '), nasale = 'mn'.includes(s.c || ' '), sibila = 'sfzcg'.includes(s.c || ' ');
    const acc = (k * 7919) % 5;
    const alt = f0 * (1 + [0, 0.16, -0.08, 0.26, 0.05][acc]) * (grido ? 1.14 : 1) * (1 - 0.18 * (k / Math.max(1, S.length))) * (ultimo && domanda ? 1.35 : 1);
    for (let i = 0; i < n && n0 + i < o.length; i++) {
      const k2 = i / n;
      const att = sorda ? Math.min(1, Math.max(0, k2 - 0.24) * 9) : nasale ? 0.35 + 0.65 * Math.min(1, k2 * 4) : Math.min(1, k2 * 7);
      const voce = att * Math.min(1, (1 - k2) * 5);
      const fiato = sibila && k2 < 0.26 ? 0.55 * Math.sin((Math.PI * k2) / 0.26) : 0.03 * voce;
      o[n0 + i] += g.dai(alt * (ultimo && domanda ? 1 + 0.25 * k2 : 1 - 0.07 * k2), s.v, voce, fiato, i);
    }
    t0 += ritmo;
  });
  return chiudi(o, 0.85, 0.03);
}
/** Risata: "ha" sbuffati uno dopo l'altro, che calano di tono e finiscono in un sospiro. */
export function risata(f0: number, v: Vocale, colpi: number, passoT: number, taglia: number, stridula = 0): Onda {
  const o = vuota(colpi * passoT + 0.45), g = new Gola(taglia);
  for (let i = 0; i < o.length; i++) {
    const t = i / FREQ, k = Math.floor(t / passoT), u = (t - k * passoT) / passoT;
    if (k >= colpi) {
      const r = (t - colpi * passoT) / 0.45;
      o[i] = g.dai(f0 * (0.95 - 0.35 * r), v, 0.3 * (1 - r) ** 2, 0.12 * Math.sin(Math.PI * r), i);
      continue;
    }
    const q = k / colpi;
    const f = f0 * (1.32 - 0.5 * q + 0.1 * Math.sin(k * 2.4)) * (1 - 0.13 * u) * (1 + stridula * 0.05 * Math.sin(TAU * 31 * t));
    const voce = u > 0.3 && u < 0.92 ? Math.sin((Math.PI * (u - 0.3)) / 0.62) ** 0.6 : 0;
    const fiato = u < 0.34 ? 0.34 * Math.sin((Math.PI * u) / 0.34) : 0.05 * voce;
    o[i] = g.dai(f, v, voce * (0.7 + 0.5 * Math.sin(Math.PI * Math.min(1, q * 1.3 + 0.2))), fiato, i);
  }
  return chiudi(o, 0.85, 0.05);
}
const SILLABE = ['ma guarda la', 'ola che bello', 'ueri nais', 'dove andiamo', 'la foto', 'uau', 'mira mira', 'eh si si', 'adesso no', 'ma che ora e', 'oh la la', 'un gelato'];
/** Brusio di folla che si ripete senza giunta. */
export function folla(sec = 7, voci = 42): Onda {
  const o = vuota(sec);
  for (let k = 0; k < voci; k++) {
    const donna = k % 2;
    const b = borbottio(SILLABE[k % SILLABE.length], (donna ? 205 : 118) * (0.86 + 0.34 * caso()), 0.1 + 0.06 * caso(), donna ? 1.17 : 1);
    const da = Math.floor((((k * 11) % voci) / voci + 0.03 * caso()) * o.length) % o.length, vol = 0.25 + 0.75 * caso() ** 2, lp = new Filtro(700 + 1500 * caso(), 0.6);
    for (let i = 0; i < b.length; i++) o[(da + i) % o.length] += lp.passa(b[i]).basso * vol;
  }
  let m = 1e-6;
  for (const x of o) m = Math.max(m, Math.abs(x));
  for (let i = 0; i < o.length; i++) o[i] *= 0.8 / m;
  return o;
}
/** Applausi: centinaia di mani che battono, ognuna col suo ritmo. */
export function applausi(sec = 4.2): Onda {
  const o = vuota(sec);
  for (let p = 0; p < 26; p++) {
    const per = 0.17 + 0.09 * caso(), f = 850 + 1500 * caso(), vol = 0.3 + 0.7 * caso();
    for (let t = caso() * 0.5; t < sec - 0.1; t += per * (0.9 + 0.2 * caso())) {
      const n = Math.floor(0.03 * FREQ), n0 = Math.floor(t * FREQ), b = new Filtro(f, 1.5);
      const e = Math.min(1, t * 3) * Math.min(1, (sec - t) / 1.6) * vol;
      for (let i = 0; i < n && n0 + i < o.length; i++) o[n0 + i] += b.passa(rumore()).banda * Math.exp((-i / FREQ) * 170) * e;
    }
  }
  return chiudi(o, 0.8, 0.3);
}
/** Acqua dell'Arno: fruscio basso che va e viene, senza giunta. */
export function fiume(sec = 6): Onda {
  const n = Math.ceil(sec * FREQ), x = vuota(sec), f = new Filtro(620, 0.7), g = new Filtro(2100, 0.8), co = Math.floor(0.6 * FREQ);
  for (let i = -co; i < n; i++) {
    const r = rumore(), t = i / FREQ;
    const y = f.passa(r).basso * (0.75 + 0.25 * Math.sin((TAU * 2 * t) / sec)) + g.passa(r).banda * 0.16 * (0.5 + 0.5 * Math.sin((TAU * 5 * t) / sec + 1));
    // la testa sfuma dentro la coda
    if (i < 0) x[n + i] += y * (1 + i / co);
    else x[i] += y * (i > n - co ? (n - i) / co : 1);
  }
  let m = 1e-6;
  for (const v of x) m = Math.max(m, Math.abs(v));
  for (let i = 0; i < n; i++) x[i] *= 0.8 / m;
  return x;
}
/** Accordo di bicchieri e campanelli quando si recupera un vestito. */
export function bucato(): Onda {
  const o = vuota(1.0);
  [79, 83, 86, 91].forEach((m, i) => somma(o, tin(m), i * 0.07, 0.7));
  somma(o, stoffa(), 0, 0.5);
  return chiudi(o, 0.7, 0.05);
}

/** Tutti i suoni che il gioco prepara una volta sola, dal più urgente al meno urgente. */
export const SUONI = {
  corda74: () => corda(74), tuba: () => tuba(43), ancia: () => ancia(64), corda67: () => corda(67), corda81: () => corda(81, 0.9),
  passo0: () => passo(false, 0), passo1: () => passo(false, 1), passo2: () => passo(false, 2),
  botta, sproing: () => sproing(), stoffa, tin: () => tin(84), su: () => fruscio(700, 2600, 0.2),
  sonagli, mani: battimano, cassa: grancassa,
  corda60: () => corda(60, 1.3), corda53: () => corda(53, 1.5), corda46: () => corda(46, 1.8), mantice: () => mantice(71, 2.4), corda88: () => corda(88, 0.7), clarino67: () => clarino(67), clarino79: () => clarino(79, 0.6),
  nudo0: () => passo(true, 0), nudo1: () => passo(true, 1), nudo2: () => passo(true, 2), bucato, scatto,
  riso0: () => risata(150, 'a', 9, 0.165, 1), riso1: () => risata(270, 'a', 11, 0.14, 1.17), riso2: () => risata(330, 'i', 12, 0.12, 1.2, 1),
  riso3: () => risata(112, 'o', 7, 0.2, 0.94), riso4: () => risata(235, 'e', 10, 0.15, 1.1, 0.5),
  trombone: () => trombone(58, 0.42, 0.4), giu: () => coulisse(1250, 260, 0.75), campana: () => campana(233), piccione, bau, fagotto: () => fagotto(55), timpano: () => timpano(45), piatto: () => piatto(),
  folla: () => folla(), applausi: () => applausi(), botto, fischio: () => coulisse(420, 1700, 0.55), fiume: () => fiume(),
} satisfies Record<string, () => Onda>;
export type Suono = keyof typeof SUONI;
