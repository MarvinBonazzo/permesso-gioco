/**
 * La musica: arie italiane di pubblico dominio, riarrangiate per mandolino, fisarmonica, tuba, clarinetto e tamburello.
 * Le melodie sono scritte in notazione ABC (https://abcnotation.com), come girano fra i suonatori. Chi suona è audio.ts.
 */
const GRADI: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** accordo -> [basso, quinta al basso, tre note a mezza altezza] */
export type Accordo = [number, number, number[]];
export function accordo(nome: string): Accordo {
  const m = /^([A-G])(#?)(m?)(7?)$/.exec(nome)!, r = (GRADI[m[1]] + (m[2] ? 1 : 0)) % 12;
  const giu = (n: number): number => 36 + (((n % 12) + 12) % 12), mezzo = (n: number): number => 56 + (((n - 56) % 12) + 12) % 12;
  return [giu(r), giu(r + 7), [r, r + (m[3] ? 3 : 4), r + (m[4] ? 10 : 7)].map(mezzo).sort((a, b) => a - b)];
}

export interface Brano {
  /** una casella per ottavo, sei per battuta: la nota, 0 se continua quella di prima, -1 se è pausa */
  canto: number[];
  /** la nota che sta suonando in quella casella, anche quando è tenuta */
  tenuta: number[];
  /** un accordo ogni mezza battuta */
  accordi: Accordo[];
}
/** Legge il poco di ABC che serve: note con durata in ottavi, alterazioni, legature, accordi fra virgolette. `diesis` = note alterate in chiave. */
export function leggi(abc: string, diesis = ''): Brano {
  const canto: number[] = [], tenuta: number[] = [], sigle: string[] = [];
  let ora = 'C', legata = 0, fuori: Record<string, number> = {};
  for (const m of abc.matchAll(/"([^"]+)"|\||([\^_=]?)([A-Ga-gz])([,']*)(\d*)(-?)/g)) {
    if (m[0] === '|') {
      if (canto.length % 6) throw new Error(`battuta storta: ${canto.length} ottavi`);
      fuori = {};
      continue;
    }
    if (m[1]) { ora = m[1]; continue; }
    const lungo = Number(m[5] || 1), su = m[3].toUpperCase(), chi = m[3] + m[4];
    if (m[2]) fuori[chi] = m[2] === '^' ? 1 : m[2] === '_' ? -1 : 0;
    const n = m[3] === 'z' ? -1 : 60 + GRADI[su] + (m[3] === su ? 0 : 12) + (fuori[chi] ?? (diesis.includes(su) ? 1 : 0)) + [...m[4]].reduce((t, c) => t + (c === ',' ? -12 : 12), 0);
    for (let i = 0; i < lungo; i++) {
      sigle.push(ora);
      canto.push(n < 0 ? -1 : i || legata === n ? 0 : n);
      tenuta.push(n);
    }
    legata = m[6] ? n : 0;
  }
  const accordi: Accordo[] = [];
  for (let i = 0; i < canto.length; i += 3) accordi.push(accordo(sigle[i]));
  return { canto, tenuta, accordi };
}
/** Unisce i pezzi: ogni pezzo finisce con mezza battuta vuota "@", dove va la rincorsa di quello che viene dopo. */
function cuci(pezzi: [corpo: string, rincorsa: string][]): string {
  return pezzi.map(([corpo], i) => corpo.replace('@', pezzi[(i + 1) % pezzi.length][1])).join(' | ');
}

// ------------------------------------------------------------------ Tarantella napoletana (tradizionale)

const T1: [string, string] = ['"Am"e2e a2a | e2e e2e | "Dm"f2f fgf | "Am"f2e efe | "E7"e2d ded | "Am"d2c cdc | "E7"B2B c2B | "Am"A2z @', 'a2a'];
const T2: [string, string] = ['"Am"cBc "Dm"dcB | "Am"cBc "Dm"dcB | "Am"cBA "E7"^GAB | "Am"A2z A2B | "Am"cBc "Dm"dcd | "Am"ede "Dm"fed | "Am"cBA "E7"^GAB | "Am"A2z @', 'A2B'];
const T3: [string, string] = ['"C"cBc ece | g2g gag | "G7"g2f fgf | "C"f2e "G7"GAB | "C"cBc ece | g2g g^fg | "G7"bag fed | "C"c2z @', 'GAB'];
const T4: [string, string] = ['"C"g2g a2g | "G7"f2e d2e | f2f g2f | "C"e2d c2e | "A7"g2g a2g | "Dm"f2e d2e | "G7"fgf e2d | "C"c2z @', 'e2f'];
export const TARANTELLA = leggi(cuci([T1, T1, T2, T2, T3, T3, T4, T4]));

// ------------------------------------------------------------------ Funiculì funiculà (Luigi Denza, 1880)

export const FUNICULI = leggi(`
"G"g6- | g2g f2f | d2d e2e | B3 B3- | B2B "D7"A2G | "G"G6 | z2B "D7"A2G | "G"G6 | G2z z2d |
"G"g6- | g2g f2f | d2d e2e | B3 B3- | B2B "D7"A2G | "G"G6 | z2B "D7"A2G | "G"G6 | G2z z2B |
"Bm"B6- | B2B "F#7"^c2^c | "Bm"B2B "F#7"^c2^c | "Bm"B3 B3- | B2F "F#7"F2F | "Bm"F6 | z2F "F#7"F2F | "Bm"F6 | F2z z2d |
"D"d6- | d2d "A7"e2e | "D"d2d "A7"e2e | "D"d3 d3- | d2A "A7"A2A | "D"A6 | z2A "A7"A2A | "D"A6 | A2z z3 |
${`"D7"f3 ez2 | f3 ez2 | g2f e2g | f6 | f3 ez2 | f3 ez2 | g2f e2g | "G"d2B B2B |
"B7"B2B B2B | "Em"B2B B2B | "B7"B2B B2B | "Em"g6 | "C"a2g e2g | "G"d2B B2c | "D7"d2c B2A | "G"G3 z3 |`.repeat(2).replace(/z3 \|$/, 'z2d |')}`, 'F');

// ------------------------------------------------------------------ Quadriglia napoletana (tradizionale)

const Q1: [string, string] = ['"G"d2B BAG | d2B BAG | "D7"F2F E2E | "G"D2B Bc^c | "G"d2B BAG | d2B BAG | "D7"FED CB,A, | "G"G,2@', 'B Bc^c'];
const Q2: [string, string] = ['"D7"f2f e2e | "G"d2z gag | "D7"fgf efe | "G"d2B Bc^c | "G"d2B BAG | d2B BAG | "D7"FED CB,A, | "G"G,2@', 'z gag'];
const Q3: [string, string] = ['"C"G2E E=F^F | G2E cdc | "G7"BcB ABA | "C"G2E E=F^F | "C"G2E E=F^F | G2E cdc | "G7"BAG =FED | "C"C2@', 'E E=F^F'];
export const QUADRIGLIA = leggi(cuci([Q1, Q1, Q2, Q2, Q3, Q3]), 'F');

// ------------------------------------------------------------------ Santa Lucia (aria napoletana, Teodoro Cottrau, 1849): lenta, per il menu

const S1 = '"C"G2 G3 c | "G7"cB B4 | "F"F2 F3 A | "C"AG G4 | "A7"E2 A2 G2 | "Dm"G_G F4 | "G7"F2 E2 D2 | "C"A2 G4 |';
const S2 = (coda: string): string => `"C"e2 d2 c2 | "G7"BA d4 | "F"d2 c2 A2 | "C"^FG c4 | "C"ec cG GE | "Dm"Fd d4 | ${coda} |`;
export const SANTA_LUCIA = leggi(`${S1} ${S1} ${S2('"G7"d2 A3 B | "G7"d2 "C"c4')} ${S2('"G7"d2 e3 d | "G7"d2 "C"c4')} "C"z6`);

// ------------------------------------------------------------------ Tarantella dell'Inferno: il «Dies irae» gregoriano (sec. XIII, attribuito a Tommaso da Celano) che piglia il ritmo della tarantella

const D1: [string, string] = ['"Am"c3 "E7"B3 | "Am"c3 A3 | "E7"B3 ^G3 | "Am"A6 | "Am"c2c "Dm"d2c | "E7"B2A ^G2B | "Am"c2B A2B | "Am"A2z @', 'e2e'];
const D2: [string, string] = ['"Am"cec "E7"BeB | "Am"cec AcA | "E7"BeB ^GB^G | "Am"Ace a2z | "Am"c2c "Dm"dcd | "E7"B2A ^GAB | "Am"cBA "E7"^GAB | "Am"A2z @', 'ABc'];
const D3: [string, string] = ['"Dm"dfd "A7"^cg^c | "Dm"dfd ada | "Am"cec AcA | "E7"BeB ^GB^G | "Dm"fef dfd | "Am"ede cec | "E7"BcB ^GAB | "Am"A2z @', 'a2^g'];
const D4: [string, string] = ['"Am"a2e a2e | "F"a2f c2f | "Dm"d2f a2f | "E7"^g2e B2e | "Am"aba ^gag | "Dm"fgf ede | "E7"dcB ^GAB | "Am"A2z @', 'A2B'];
export const DIES_IRAE = leggi(cuci([D1, D2, D2, D3, D4, T1, D1, D2, D3, D4, T2, T2]));

// ------------------------------------------------------------------ chi suona cosa

/** Un percorso, un'aria: parte tranquilla e accelera di continuo fino al traguardo; a ogni livello sale di tono. */
export interface Corsa {
  brano: Brano;
  /** battiti (ottavi puntati) al minuto alla partenza e all'arrivo */
  da: number;
  a: number;
  /** semitoni in più, livello per livello: si comincia bassi */
  toni: number[];
}
export const CORSE: { livelli: [number, number]; corsa: Corsa }[] = [
  { livelli: [1, 6], corsa: { brano: TARANTELLA, da: 94, a: 178, toni: [-7, -6, -5, -4, -3, -2] } },
  { livelli: [7, 9], corsa: { brano: FUNICULI, da: 106, a: 186, toni: [-6, -4, -2] } },
  { livelli: [10, 12], corsa: { brano: QUADRIGLIA, da: 116, a: 196, toni: [-3, -1, 1] } },
  { livelli: [13, 15], corsa: { brano: DIES_IRAE, da: 128, a: 216, toni: [-7, -5, -3] } },
];
/** l'aria e il tono di un livello */
export function aria(livello: number): { corsa: Corsa; tono: number } {
  const r = CORSE.find((c) => livello >= c.livelli[0] && livello <= c.livelli[1]) ?? CORSE[0];
  return { corsa: r.corsa, tono: r.corsa.toni[livello - r.livelli[0]] ?? r.corsa.toni[0] };
}
/** quanto si sente ogni strumento a che punto del percorso (0-1): si aggiungono uno alla volta */
export const entra = (k: number, da: number, in_ = 0.08): number => Math.max(0, Math.min(1, (k - da) / in_));

/** Fanfara dell'arrivo: [ottavi dall'inizio, nota, durata in ottavi] */
export const FANFARA: [number, number, number][] = [
  [0, 67, 1], [1, 71, 1], [2, 74, 1], [3, 79, 3], [6, 76, 1], [7, 76, 1], [8, 79, 1], [9, 83, 3], [12, 81, 1], [13, 79, 1], [14, 78, 1], [15, 79, 6],
];
export const FANFARA_ACCORDI: [number, string][] = [[0, 'G'], [3, 'G'], [6, 'C'], [9, 'G'], [12, 'D7'], [15, 'G']];
