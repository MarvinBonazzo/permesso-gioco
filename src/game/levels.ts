/**
 * Regole del gioco: tutti i numeri che contano stanno qui.
 * I valori sono stati regolati con i giocatori finti (vedi tests/unit/bilanciamento.test.ts).
 */
/** Lunghezza del percorso scelto (m): cambia con `scegliPercorso`. */
export let COURSE_LEN = 600;
/** Mezza larghezza della corsia giocabile (m). */
export const LANE_HALF = 2.5;
/** Le cinque corsie disegnate a terra, larghe un metro: il centro di ognuna (m dalla mezzeria). Ogni varco si apre in mezzo a una di queste. */
export const CORSIE = [-2, -1, 0, 1, 2] as const;
/** Le corsie si vedono solo nei primi `metri` della partita, poi in altri `sfuma` svaniscono e ci si arrangia. La scia compare `anticipo` secondi prima della fila. */
export const GUIDA = { metri: 45, sfuma: 15, anticipo: 2 } as const;

export const PLAYER = {
  halfFront: 0.3,
  halfDepth: 0.16,
  /** velocità laterale massima (m/s) */
  latMax: 4.8,
  /** accelerazione laterale da tastiera (m/s²) */
  latAcc: 46,
  protect: 1.2,
  nearMiss: 0.15,
} as const;

/**
 * Sul telefono il pollice è meno preciso e lo schermo più piccolo: il tempo scorre un filo più piano
 * e le sfiorate di pochi centimetri non contano come urti. Percorso e turisti sono gli stessi.
 */
export const TELEFONO = { tempo: 0.88, grazia: 0.03, preavviso: 1.25 } as const;

/**
 * Nessuna fila è mai una parete chiusa: negli ultimi `da` secondi prima dell'incontro
 * si vede sempre un passaggio largo almeno `min` (il protagonista ne occupa 0,6 m).
 */
export const PORTA = { min: 0.8, da: 1.3 } as const;
/**
 * Dietro a un varco unico non spunta nessuno: chi lo attraversa e tira dritto ha la strada libera
 * per almeno `dietro` secondi. `unico` = larghezza oltre la quale un varco non è più una strettoia (m).
 */
export const STRETTOIA = { dietro: 0.85, unico: 1.4 } as const;
/** Il muro: gomito a gomito, con una porta sempre aperta che però, spesso, si sposta all'ultimo. */
export const MURO = { porta: [0.88, 1.04], finale: [0.86, 0.96], scorre: 0.85, ultimi: 34 } as const;

/**
 * Punti: ogni metro, ogni sfiorata (in serie vale di più, fino a cinque volte), l'arrivo e i vestiti rimasti. Arrivare conta più di tutto.
 * Poi i premi: passare in mezzo a due, dribblare un calciante, i fiorini d'oro (e il tris), i panni presi quando si è già vestiti,
 * un livello senza urti, un percorso intero senza urti.
 */
export const PUNTI = {
  metro: 20, pelo: 100, serie: 5, arrivo: 10000, vestito: 2000,
  infilata: 150, calciante: 300, fiorino: 100, tris: 200, panni: 250, pieno: 2000, pulito: 1000, intatto: 5000,
} as const;
export const puntiPelo = (serie: number): number => PUNTI.pelo * Math.min(PUNTI.serie, serie);

/** I vestiti del protagonista, nell'ordine in cui li perde. */
export const GARMENTS = ['sciarpa', 'giacca', 'camicia', 'scarpe', 'pantaloni', 'mutande'] as const;
export type Garment = (typeof GARMENTS)[number];

export type Pattern =
  | 'singolo'
  | 'fila'
  | 'fermo'
  | 'trolley'
  | 'selfie'
  | 'coppia'
  | 'comitiva'
  | 'attraversa'
  | 'slalom'
  | 'muro'
  | 'finta'
  | 'zigzag'
  | 'indietro'
  | 'catena'
  | 'giravolta'
  | 'trappola'
  | 'vetrine'
  | 'statua'
  | 'fiammata'
  | 'masso';

export type PlaceId = 'servi' | 'lungarno-est' | 'lungarno-ovest' | 'uffizi' | 'signoria' | 'ponte' | 'gola' | 'dite' | 'cocito';

export interface LevelDef {
  id: number;
  place: PlaceId;
  from: number;
  to: number;
  speed: number;
  speedEnd: number;
  /** secondi di preavviso a terra; 0 = nessun segno */
  warn: number;
  /** probabilità che il segno ci sia davvero (livello 6: misto) */
  warnChance: number;
  minGap: number;
  /** larghezza del varco buono (m) */
  gap: [number, number];
  /** secondi fra un'ondata e la successiva, a inizio e fine livello */
  beat: [number, number];
  /** metri liberi all'inizio del livello */
  free: number;
  /** metri liberi alla fine (svolte e passaggi) */
  tail: number;
  /** da qui in poi non c'è nessuno, neanche le ultime file di un'ondata: dietro una svolta stretta non li si vedrebbe arrivare */
  chiuso?: number;
  /** quanto si riempie il resto della strada, 0..1 */
  fill: number;
  /** probabilità che un turista cambi traiettoria */
  move: number;
  weights: Partial<Record<Pattern, number>>;
  laundry: boolean;
  /** quante volte dietro a un varco unico c'è un calciante a fare la guardia, 0..1 */
  difesa?: number;
}

const DUOMO: LevelDef[] = [
  {
    id: 1, place: 'servi', from: 0, to: 80, speed: 4.9, speedEnd: 5.3,
    warn: 0.9, warnChance: 1, minGap: 1.0, gap: [1.2, 1.6], beat: [1.6, 1.28], free: 14, tail: 1.2,
    fill: 0.6, move: 0.7,
    weights: { singolo: 0.9, fila: 0.6 }, laundry: false,
  },
  {
    id: 2, place: 'servi', from: 80, to: 172, speed: 5.7, speedEnd: 6.0,
    warn: 0.7, warnChance: 1, minGap: 1.0, gap: [1.08, 1.4], beat: [1.36, 1.14], free: 11, tail: 1.2,
    fill: 0.76, move: 0.72,
    weights: { singolo: 0.2, fila: 0.7, fermo: 0.9, trolley: 0.9, zigzag: 0.55 }, laundry: false,
  },
  {
    id: 3, place: 'servi', from: 172, to: 278, speed: 6.3, speedEnd: 6.6,
    warn: 0.58, warnChance: 1, minGap: 1.0, gap: [1.04, 1.26], beat: [1.24, 1.02], free: 11, tail: 17,
    fill: 0.8, move: 0.75,
    weights: { fila: 0.5, fermo: 0.3, trolley: 0.4, selfie: 0.9, coppia: 1.25, finta: 0.8, indietro: 0.7 }, laundry: true,
  },
  {
    id: 4, place: 'lungarno-est', from: 278, to: 380, speed: 7.0, speedEnd: 7.3,
    warn: 0.5, warnChance: 1, minGap: 0.8, gap: [0.92, 1.12], beat: [1.16, 0.96], free: 28, tail: 1.2,
    fill: 0.86, move: 0.75,
    weights: { comitiva: 1.3, fila: 0.4, coppia: 0.42, selfie: 0.4, trolley: 0.3, muro: 0.5, catena: 0.9, giravolta: 0.6, zigzag: 0.3 }, laundry: true, difesa: 0.4,
  },
  {
    id: 5, place: 'lungarno-est', from: 380, to: 460, speed: 7.5, speedEnd: 7.8,
    warn: 0, warnChance: 0, minGap: 0.8, gap: [0.88, 1.08], beat: [1.06, 0.9], free: 11, tail: 1.2, chiuso: 458,
    fill: 0.85, move: 0.88,
    weights: { attraversa: 0.9, fila: 0.7, coppia: 0.7, selfie: 0.4, fermo: 0.3, slalom: 0.6, muro: 0.5, finta: 0.7, trappola: 0.6, zigzag: 0.3, indietro: 0.3 }, laundry: true, difesa: 0.45,
  },
  {
    id: 6, place: 'lungarno-ovest', from: 460, to: 600, speed: 8.0, speedEnd: 9.0,
    warn: 0.45, warnChance: 0.4, minGap: 0.8, gap: [0.84, 1.0], beat: [0.88, 0.7], free: 20, tail: 1.2,
    fill: 0.98, move: 0.85,
    weights: { comitiva: 0.7, fila: 0.5, muro: 1.4, selfie: 0.4, coppia: 0.7, slalom: 0.7, trolley: 0.3, attraversa: 0.5, trappola: 0.6, finta: 0.5, catena: 0.5, giravolta: 0.4 },
    laundry: true, difesa: 0.5,
  },
];
const SIGNORIA: LevelDef[] = [
  {
    id: 7, place: 'uffizi', from: 0, to: 170, speed: 7.4, speedEnd: 7.8,
    warn: 0.42, warnChance: 0.6, minGap: 0.8, gap: [0.9, 1.1], beat: [1.22, 1.04], free: 16, tail: 1.2,
    fill: 0.92, move: 0.85,
    weights: { comitiva: 0.8, fila: 0.6, selfie: 0.6, muro: 0.6, slalom: 0.25, zigzag: 0.35, catena: 0.8, giravolta: 0.8, fermo: 0.5, coppia: 0.65 }, laundry: true, difesa: 0.45,
  },
  {
    id: 8, place: 'uffizi', from: 170, to: 345, speed: 8.2, speedEnd: 8.6,
    warn: 0, warnChance: 0, minGap: 0.8, gap: [0.88, 1.06], beat: [1.12, 0.94], free: 12, tail: 1.2,
    fill: 0.94, move: 0.9,
    weights: { attraversa: 0.8, finta: 0.9, trappola: 0.8, muro: 0.8, slalom: 0.5, indietro: 0.7, zigzag: 0.4, selfie: 0.5, coppia: 0.65, giravolta: 0.4 }, laundry: true, difesa: 0.5,
  },
  {
    id: 9, place: 'signoria', from: 345, to: 500, speed: 8.9, speedEnd: 9.6,
    warn: 0.38, warnChance: 0.35, minGap: 0.8, gap: [0.85, 1.0], beat: [1.0, 0.8], free: 14, tail: 1.2,
    fill: 1, move: 0.88,
    weights: { muro: 1.5, comitiva: 0.7, slalom: 0.7, trappola: 0.7, finta: 0.6, catena: 0.6, giravolta: 0.5, attraversa: 0.5, zigzag: 0.4, coppia: 0.52 }, laundry: true, difesa: 0.55,
  },
];

const PONTE: LevelDef[] = [
  {
    id: 10, place: 'ponte', from: 0, to: 176, speed: 8.7, speedEnd: 9.2,
    warn: 0.38, warnChance: 0.55, minGap: 0.8, gap: [0.86, 1.02], beat: [0.94, 0.8], free: 16, tail: 1.2,
    fill: 1, move: 0.88,
    weights: { vetrine: 1.7, comitiva: 0.6, selfie: 0.5, muro: 0.7, slalom: 0.5, zigzag: 0.5, catena: 0.6, giravolta: 0.6, coppia: 0.7, fermo: 0.3 }, laundry: true, difesa: 0.5,
  },
  {
    id: 11, place: 'ponte', from: 176, to: 338, speed: 9.5, speedEnd: 10.0,
    warn: 0, warnChance: 0, minGap: 0.8, gap: [0.84, 1.0], beat: [0.88, 0.74], free: 14, tail: 1.2,
    fill: 1, move: 0.92,
    weights: { statua: 1.6, attraversa: 0.6, finta: 0.8, trappola: 0.8, muro: 0.9, slalom: 0.6, indietro: 0.6, zigzag: 0.5, selfie: 0.4, giravolta: 0.5 }, laundry: true, difesa: 0.55,
  },
  {
    id: 12, place: 'ponte', from: 338, to: 500, speed: 10.3, speedEnd: 11.0,
    warn: 0.34, warnChance: 0.35, minGap: 0.8, gap: [0.83, 0.96], beat: [0.8, 0.66], free: 14, tail: 1.2,
    fill: 1, move: 0.9,
    weights: { muro: 1.4, statua: 0.9, vetrine: 0.8, comitiva: 0.6, slalom: 0.8, trappola: 0.8, finta: 0.5, catena: 0.6, giravolta: 0.5, attraversa: 0.4, zigzag: 0.5 }, laundry: true, difesa: 0.6,
  },
];

/** Il percorso segreto, l'Inferno: quasi impossibile, ma un passaggio c'è sempre. */
const INFERNO: LevelDef[] = [
  {
    id: 13, place: 'gola', from: 0, to: 200, speed: 10.6, speedEnd: 11.2,
    warn: 0.36, warnChance: 0.5, minGap: 0.8, gap: [0.84, 0.98], beat: [0.84, 0.7], free: 20, tail: 1.2,
    fill: 1, move: 0.92,
    weights: { fiammata: 1.5, masso: 1.0, muro: 1.0, comitiva: 0.5, selfie: 0.6, slalom: 0.6, zigzag: 0.5, catena: 0.6, giravolta: 0.6, coppia: 0.6, finta: 0.4 }, laundry: true, difesa: 0.55,
  },
  {
    id: 14, place: 'dite', from: 200, to: 400, speed: 11.4, speedEnd: 12.0,
    warn: 0, warnChance: 0, minGap: 0.8, gap: [0.83, 0.96], beat: [0.78, 0.66], free: 16, tail: 1.2,
    fill: 1, move: 0.94,
    weights: { fiammata: 1.8, masso: 0.6, statua: 1.0, attraversa: 0.6, finta: 0.8, trappola: 0.9, muro: 1.1, slalom: 0.6, indietro: 0.6, zigzag: 0.5, giravolta: 0.5, coppia: 0.5 }, laundry: true, difesa: 0.6,
  },
  {
    id: 15, place: 'cocito', from: 400, to: 600, speed: 12.2, speedEnd: 13.0,
    warn: 0.32, warnChance: 0.3, minGap: 0.8, gap: [0.82, 0.92], beat: [0.72, 0.58], free: 16, tail: 1.2,
    fill: 1, move: 0.92,
    weights: { fiammata: 1.5, masso: 0.9, muro: 1.6, comitiva: 0.6, slalom: 0.9, trappola: 0.9, statua: 0.7, catena: 0.6, giravolta: 0.5, attraversa: 0.4, zigzag: 0.5, coppia: 0.5 }, laundry: true, difesa: 0.65,
  },
];

/** I percorsi: ognuno è una partita a sé, dal primo metro al suo banchino. `segreto`: non se ne parla finché non si batte quello prima. */
export type PercorsoId = 'duomo' | 'signoria' | 'ponte' | 'inferno';
export interface PercorsoDef { id: PercorsoId; lungo: number; livelli: LevelDef[]; segreto?: true }
export const PERCORSI: readonly PercorsoDef[] = [
  { id: 'duomo', lungo: 600, livelli: DUOMO },
  { id: 'signoria', lungo: 500, livelli: SIGNORIA },
  { id: 'ponte', lungo: 500, livelli: PONTE },
  { id: 'inferno', lungo: 600, livelli: INFERNO, segreto: true },
];
export let PERCORSO: PercorsoDef = PERCORSI[0];
/** I livelli del percorso scelto. */
export let LEVELS: LevelDef[] = DUOMO;
/** Da usare tramite `usaPercorso` di course.ts, che aggiorna anche le tabelle dei tempi. */
export function scegliPercorso(id: PercorsoId): void {
  PERCORSO = PERCORSI.find((p) => p.id === id) ?? PERCORSI[0];
  LEVELS = PERCORSO.livelli;
  COURSE_LEN = PERCORSO.lungo;
}
/** Il percorso a cui appartiene un livello (i livelli sono numerati di seguito). */
export const percorsoDi = (livello: number): PercorsoId => PERCORSI.find((p) => p.livelli.some((l) => l.id === livello))?.id ?? 'duomo';
export const livello = (id: number): LevelDef => LEVELS.find((l) => l.id === id) ?? LEVELS[0];

export function levelAt(s: number): LevelDef {
  for (const l of LEVELS) if (s < l.to) return l;
  return LEVELS[LEVELS.length - 1];
}

/** Velocità nominale del protagonista nel punto s, raccordata fra un livello e l'altro. */
export function speedAt(s: number): number {
  const l = levelAt(s);
  const k = Math.max(0, Math.min(1, (s - l.from) / (l.to - l.from)));
  let v = l.speed + (l.speedEnd - l.speed) * k;
  const prev = LEVELS[LEVELS.indexOf(l) - 1];
  if (prev && s - l.from < 6) {
    const b = Math.max(0, (s - l.from) / 6);
    v = prev.speedEnd + (v - prev.speedEnd) * b;
  }
  return v;
}
