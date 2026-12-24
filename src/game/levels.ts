/**
 * Regole del gioco: tutti i numeri che contano stanno qui.
 * I valori sono stati regolati con i giocatori finti (vedi tests/unit/bilanciamento.test.ts).
 */
export const COURSE_LEN = 600;
/** Mezza larghezza della corsia giocabile (m). */
export const LANE_HALF = 2.5;

export const PLAYER = {
  halfFront: 0.3,
  halfDepth: 0.16,
  /** velocità laterale massima (m/s) */
  latMax: 4.8,
  /** accelerazione laterale da tastiera (m/s²) */
  latAcc: 46,
  brakeTime: 0.5,
  brakeMul: 0.42,
  brakeCd: 1.5,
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
export const PORTA = { min: 0.84, da: 1.3 } as const;
/** Il muro dell'ultimo livello: gomito a gomito, con una porta sempre aperta che però, spesso, si sposta all'ultimo. */
export const MURO = { porta: [0.96, 1.12], finale: [0.92, 1.04], scorre: 0.8 } as const;

/** Il guardaroba di Dante, nell'ordine in cui lo perde. */
export const GARMENTS = ['alloro', 'veste', 'camicia', 'scarpe', 'calzamaglia', 'mutande'] as const;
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
  | 'muro';

export type PlaceId = 'servi' | 'lungarno-est' | 'lungarno-ovest';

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
  /** quanto si riempie il resto della strada, 0..1 */
  fill: number;
  /** probabilità che un turista cambi traiettoria */
  move: number;
  weights: Partial<Record<Pattern, number>>;
  laundry: boolean;
}

export const LEVELS: LevelDef[] = [
  {
    id: 1, place: 'servi', from: 0, to: 80, speed: 4.6, speedEnd: 4.7,
    warn: 1.0, warnChance: 1, minGap: 1.0, gap: [1.3, 1.8], beat: [1.75, 1.4], free: 14, tail: 1.2,
    fill: 0.5, move: 0.6,
    weights: { singolo: 1, fila: 0.35 }, laundry: false,
  },
  {
    id: 2, place: 'servi', from: 80, to: 172, speed: 5.2, speedEnd: 5.2,
    warn: 0.8, warnChance: 1, minGap: 1.0, gap: [1.15, 1.55], beat: [1.48, 1.26], free: 11, tail: 1.2,
    fill: 0.68, move: 0.65,
    weights: { singolo: 0.35, fila: 0.6, fermo: 1, trolley: 1 }, laundry: false,
  },
  {
    id: 3, place: 'servi', from: 172, to: 278, speed: 5.7, speedEnd: 5.7,
    warn: 0.68, warnChance: 1, minGap: 1.0, gap: [1.1, 1.38], beat: [1.32, 1.1], free: 11, tail: 17,
    fill: 0.7, move: 0.65,
    weights: { fila: 0.5, fermo: 0.4, trolley: 0.5, selfie: 1.1, coppia: 1.1 }, laundry: true,
  },
  {
    id: 4, place: 'lungarno-est', from: 278, to: 380, speed: 6.3, speedEnd: 6.3,
    warn: 0.58, warnChance: 1, minGap: 0.8, gap: [0.98, 1.22], beat: [1.28, 1.05], free: 28, tail: 1.2,
    fill: 0.76, move: 0.65,
    weights: { comitiva: 1.6, fila: 0.4, coppia: 0.5, selfie: 0.5, trolley: 0.3 }, laundry: true,
  },
  {
    id: 5, place: 'lungarno-est', from: 380, to: 460, speed: 6.8, speedEnd: 6.8,
    warn: 0, warnChance: 0, minGap: 0.8, gap: [0.94, 1.18], beat: [1.16, 0.96], free: 11, tail: 1.2,
    fill: 0.74, move: 0.8,
    weights: { attraversa: 1, fila: 0.9, coppia: 0.6, selfie: 0.6, fermo: 0.4, slalom: 0.7 }, laundry: true,
  },
  {
    id: 6, place: 'lungarno-ovest', from: 460, to: 600, speed: 6.9, speedEnd: 7.8,
    warn: 0.5, warnChance: 0.45, minGap: 0.8, gap: [0.9, 1.08], beat: [0.94, 0.72], free: 20, tail: 1.2,
    fill: 0.96, move: 0.75,
    weights: { comitiva: 0.8, fila: 0.6, muro: 1.2, selfie: 0.6, coppia: 0.6, slalom: 0.9, trolley: 0.3, attraversa: 0.5 },
    laundry: true,
  },
];

export function levelAt(s: number): LevelDef {
  for (const l of LEVELS) if (s < l.to) return l;
  return LEVELS[LEVELS.length - 1];
}

/** Velocità nominale del protagonista nel punto s, raccordata fra un livello e l'altro. */
export function speedAt(s: number): number {
  const l = levelAt(s);
  const k = Math.max(0, Math.min(1, (s - l.from) / (l.to - l.from)));
  let v = l.speed + (l.speedEnd - l.speed) * k;
  const prev = LEVELS[l.id - 2];
  if (prev && s - l.from < 6) {
    const b = Math.max(0, (s - l.from) / 6);
    v = prev.speedEnd + (v - prev.speedEnd) * b;
  }
  return v;
}
