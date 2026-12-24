/**
 * La musica: quattro danze in 6/8 scritte per il gioco, suonate da mandolino, fisarmonica, tuba e clarinetto.
 * Sotto c'è solo la partitura; chi suona è audio.ts.
 */
const NOTE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** "D5" -> 74; '-' tiene la nota di prima (0), '.' è pausa (-1) */
function leggi(riga: string): number[] {
  return riga.trim().split(/\s+/).map((t) => {
    if (t === '-') return 0;
    if (t === '.') return -1;
    const m = /^([A-G])(#|b)?(\d)$/.exec(t)!;
    return 12 * (Number(m[3]) + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  });
}
/** accordo -> [basso, quinta al basso, tre note] */
const ACCORDI: Record<string, [number, number, number[]]> = {
  G: [43, 38, [59, 62, 67]], C: [36, 43, [60, 64, 67]], D7: [38, 45, [60, 62, 66]], D: [38, 45, [57, 62, 66]], Em: [40, 47, [59, 64, 67]],
  B7: [47, 42, [57, 63, 66]], A7: [45, 40, [61, 64, 67]], Am: [45, 40, [60, 64, 69]],
  Dm: [38, 45, [57, 62, 65]], F: [41, 36, [57, 60, 65]], E7: [40, 47, [56, 62, 64]],
};
export interface Brano {
  /** una nota ogni ottavo, 6 per battuta */
  canto: number[];
  accordi: [number, number, number[]][];
}
const brano = (righe: string[], accordi: string): Brano => ({ canto: leggi(righe.join(' ')), accordi: accordi.trim().split(/\s+/).map((a) => ACCORDI[a]) });

/** Via dei Servi: allegra, da banda di paese */
export const PASSEGGIO = brano([
  'D5 D5 D5 E5 D5 B4', 'D5 - B4 G4 - -', 'C5 C5 C5 D5 C5 A4', 'B4 - D5 B4 - -',
  'E5 E5 E5 G5 E5 C5', 'D5 - B4 G4 - B4', 'A4 B4 C5 D5 E5 F#5', 'G5 - D5 G5 - -',
  'B5 - G5 E5 - G5', 'A5 F#5 D#5 B4 - -', 'G5 - E5 B4 - E5', 'G5 F#5 E5 D5 - -',
  'E5 - G5 C6 - G5', 'B5 - G5 D5 - G5', 'A5 G5 F#5 E5 D5 C#5', 'D5 D#5 E5 F5 F#5 -',
], 'G G D7 G C G D7 G Em B7 Em Em C G A7 D7');

/** Lungarno: più scura e affannata, i turisti ora arrivano a frotte */
export const LUNGARNO = brano([
  'E5 F#5 G5 E5 B4 E5', 'G5 F#5 E5 F#5 D#5 B4', 'E5 F#5 G5 E5 G5 B5', 'A5 G5 F#5 D#5 - B4',
  'G5 E5 C5 E5 G5 C6', 'B5 G5 D5 G5 B5 D6', 'C6 A5 E5 F#5 D#5 B4', 'E5 - B4 E5 - -',
  'G5 G5 G5 B5 - G5', 'F#5 F#5 F#5 A5 - F#5', 'E5 E5 E5 G5 - E5', 'D#5 F#5 A5 F#5 D#5 B4',
  'E5 G5 B5 E6 - B5', 'C6 - G5 E5 G5 C6', 'B5 A5 G5 F#5 E5 D#5', 'E5 B4 D#5 E5 - -',
], 'Em B7 Em B7 C G Am Em G D C B7 Em C B7 Em');

/** Uffizi e Signoria: un ballo di corte, col giro della Follia, ballato di corsa */
export const PIAZZALE = brano([
  'D5 - F5 A5 G5 F5', 'E5 - C#5 A4 - C#5', 'D5 E5 F5 G5 F5 D5', 'E5 - C5 G4 - C5',
  'F5 - A5 C6 A5 F5', 'G5 - E5 C5 - E5', 'F5 E5 D5 A5 F5 D5', 'E5 - - C#5 - A4',
  'D5 D5 D5 F5 - D5', 'C#5 C#5 C#5 E5 - C#5', 'D5 F5 A5 D6 - A5', 'C6 - G5 E5 G5 C6',
  'A5 C6 A5 F5 A5 C6', 'G5 - E5 G5 F5 E5', 'E5 F5 E5 C#5 B4 C#5', 'D5 - A4 D5 - -',
], 'Dm A7 Dm C F C Dm A7 Dm A7 Dm C F C A7 Dm');

/** Ponte Vecchio al tramonto: l'ultima corsa */
export const PONTE = brano([
  'A4 C5 E5 A5 - E5', 'G#5 - E5 D5 B4 G#4', 'A4 C5 E5 A5 B5 C6', 'B5 A5 G#5 E5 - -',
  'A5 F5 C5 F5 A5 C6', 'G5 E5 C5 E5 G5 C6', 'A5 F5 D5 F5 E5 D5', 'E5 - G#5 B5 - -',
  'C6 C6 C6 A5 - E5', 'B5 B5 B5 G5 - D5', 'A5 A5 A5 F5 - C5', 'G#5 B5 D6 B5 G#5 E5',
  'A5 - C6 F5 A5 C6', 'G5 - C6 E5 G5 C6', 'D6 C6 B5 A5 G#5 B5', 'A5 E5 G#5 A5 - -',
], 'Am E7 Am E7 F C Dm E7 Am G F E7 F C E7 Am');

export interface Arrangiamento {
  brano: Brano;
  /** battiti (ottavi puntati) al minuto */
  tempo: number;
  /** semitoni in più */
  tono: number;
  fisa: number;
  clarino: number;
  /** 0 niente, 1 sonagli, 2 anche battimani, 3 anche grancassa */
  ritmo: 0 | 1 | 2 | 3;
  /** note corte, in punta di piedi */
  secco: boolean;
}
/** indice = livello; 0 è la schermata iniziale */
export const ARRANGIAMENTI: Arrangiamento[] = [
  { brano: PASSEGGIO, tempo: 96, tono: 0, fisa: 0.35, clarino: 0, ritmo: 0, secco: false },
  { brano: PASSEGGIO, tempo: 116, tono: 0, fisa: 0.6, clarino: 0, ritmo: 1, secco: false },
  { brano: PASSEGGIO, tempo: 125, tono: 0, fisa: 0.8, clarino: 0.6, ritmo: 1, secco: false },
  { brano: PASSEGGIO, tempo: 135, tono: 2, fisa: 0.9, clarino: 0.8, ritmo: 2, secco: false },
  { brano: LUNGARNO, tempo: 143, tono: 0, fisa: 0.9, clarino: 0.7, ritmo: 2, secco: false },
  { brano: LUNGARNO, tempo: 150, tono: 0, fisa: 0.35, clarino: 0.45, ritmo: 1, secco: true },
  { brano: LUNGARNO, tempo: 165, tono: 2, fisa: 1, clarino: 1, ritmo: 3, secco: false },
  { brano: PIAZZALE, tempo: 156, tono: 0, fisa: 0.6, clarino: 0.8, ritmo: 2, secco: false },
  { brano: PIAZZALE, tempo: 164, tono: 0, fisa: 0.35, clarino: 0.5, ritmo: 1, secco: true },
  { brano: PIAZZALE, tempo: 175, tono: 2, fisa: 1, clarino: 1, ritmo: 3, secco: false },
  { brano: PONTE, tempo: 168, tono: 0, fisa: 0.8, clarino: 0.8, ritmo: 2, secco: false },
  { brano: PONTE, tempo: 177, tono: 0, fisa: 0.4, clarino: 0.6, ritmo: 1, secco: true },
  { brano: PONTE, tempo: 188, tono: 2, fisa: 1, clarino: 1, ritmo: 3, secco: false },
];
/** Fanfara dell'arrivo: [ottavi dall'inizio, nota, durata in ottavi] */
export const FANFARA: [number, number, number][] = [
  [0, 67, 1], [1, 71, 1], [2, 74, 1], [3, 79, 3], [6, 76, 1], [7, 76, 1], [8, 79, 1], [9, 83, 3], [12, 81, 1], [13, 79, 1], [14, 78, 1], [15, 79, 6],
];
export const FANFARA_ACCORDI: [number, string][] = [[0, 'G'], [3, 'G'], [6, 'C'], [9, 'G'], [12, 'D7'], [15, 'G']];
export const accordo = (n: string): [number, number, number[]] => ACCORDI[n];
