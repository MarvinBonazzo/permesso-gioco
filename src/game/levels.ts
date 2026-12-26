/**
 * Regole del gioco: tutti i numeri che contano stanno qui.
 * I valori sono stati regolati con i giocatori finti (vedi tests/unit/giocatori.test.ts).
 */
import { exp } from './esatti';

/** Lunghezza del percorso scelto (m): cambia con `scegliPercorso`. */
export let COURSE_LEN = 600;
/** Quant'è larga ognuna delle cinque corsie disegnate a terra (m). */
export const CORSIA = 1.1;
/** Il centro di ogni corsia (m dalla mezzeria). Chi viene incontro sta sempre in mezzo a una di queste. */
export const CORSIE = [-2 * CORSIA, -CORSIA, 0, CORSIA, 2 * CORSIA] as const;
/** Mezza larghezza della strada giocabile (m): le cinque corsie, arrotondate alle caselle da 4 cm del generatore. */
export const LANE_HALF = 2.76;
/** Come si gioca (scia, velo rosso e due frasi) si spiega una volta sola: nei primi `metri` del primo livello, poi in altri `sfuma` svanisce. La scia compare `anticipo` secondi prima della fila. */
export const GUIDA = { metri: 45, sfuma: 15, anticipo: 2 } as const;

export const PLAYER = {
  halfFront: 0.3,
  halfDepth: 0.16,
  /** velocità laterale massima (m/s) */
  latMax: 4.8,
  /** accelerazione laterale da tastiera (m/s²) */
  latAcc: 46,
  protect: 1.2,
  nearMiss: 0.2,
  /** chi passa con uno per parte, a meno di così (m) da tutt'e due, s'è infilato: preciso in mezzo alla corsia ne ha mezzo metro per lato */
  infilata: 0.7,
  /** sfiorarsi non è urtarsi: fino a qui (m) i vestiti si toccano e basta, e vale come "Per un pelo!" */
  grazia: 0.04,
  /** chi si è già superato con le spalle non conta più: quanto ne resta di traverso (m) */
  dietro: 0.2,
} as const;

/**
 * Sul telefono il pollice è meno preciso e lo schermo più piccolo: il tempo scorre un filo più piano
 * e per contare come urto bisogna prendersi un po' di più. Percorso e turisti sono gli stessi.
 */
export const TELEFONO = { tempo: 0.88, grazia: 0.08, preavviso: 1.25 } as const;

/**
 * Nessuna fila è mai una parete chiusa: negli ultimi `da` secondi prima dell'incontro
 * si vede sempre un passaggio largo almeno `min` (il protagonista ne occupa 0,6 m).
 */
export const PORTA = { min: 0.8, da: 1.3 } as const;
/**
 * Dietro a un varco unico non spunta nessuno: chi lo attraversa e tira dritto ha la strada libera
 * per almeno `dietro` secondi. `unico` = larghezza oltre la quale un varco non è più una strettoia (m).
 */
export const STRETTOIA = { dietro: 0.66, unico: 1.7 } as const;
/** Il muro: uno per corsia, con una porta sempre aperta che però, spesso, si sposta all'ultimo. */
export const MURO = { scorre: 0.85, ultimi: 34 } as const;

/**
 * Punti: ogni metro, ogni sfiorata (in serie vale di più, fino a cinque volte), l'arrivo e i vestiti rimasti. Arrivare conta più di tutto.
 * Poi i premi: passare in mezzo a due, dribblare un calciante, i fiorini d'oro (e il tris), i panni presi quando si è già vestiti,
 * un livello senza urti, un percorso intero senza urti.
 */
export const PUNTI = {
  metro: 20, pelo: 100, serie: 5, arrivo: 10000, vestito: 2000,
  infilata: 150, scarto: 100, mimo: 300, bravo: 250, calciante: 300, fiorino: 100, tris: 200, panni: 250, pieno: 2000, pulito: 1000, intatto: 5000,
} as const;
/** Le lodi: dopo quante file di seguito senza farsi toccare arriva la prossima. Ognuna vale `PUNTI.bravo` per il suo grado. */
export const LODI = [7, 15, 25, 36, 48, 62] as const;
/** Uno scarto è uno scarto se `prima` secondi fa si era ancora sulla strada di chi si è evitato; non se ne contano due a meno di `ogni` secondi. */
export const SCARTO = { prima: 0.36, ogni: 2.6 } as const;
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
  | 'masso'
  | 'piccioni'
  | 'tombino'
  | 'bassotto'
  | 'botte'
  | 'mimo'
  | 'bandiera'
  | 'trenino'
  | 'trecarte';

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
  /** quanto bisogna essere svelti di lato perché il passaggio garantito basti (m/s); se manca vale `COMFORT` */
  lesto?: number;
  /** le mosse arrivano più tardi e più secche: moltiplica tutti i loro tempi (1 = come sono scritte) */
  tardi?: number;
  /** secondi di strada libera dietro a un varco unico; se manca vale `STRETTOIA.dietro` */
  dietro?: number;
  /** la calca: quante persone ogni 10 metri. Chi manca si aggiunge fra una fila e l'altra; se non c'è, restano solo le file */
  calca?: number;
  /** quanti, nella calca, cambiano corsia invece di tirare dritto, 0..1 */
  muove?: number;
  /** qui nessuno fa sorprese: ogni mossa si vede a terra almeno questi secondi prima dell'incontro. Chi legge la strada fa in tempo a schivare */
  avviso?: number;
  /** secondi in più prima della fila dopo, quando in questa qualcuno s'è spostato: schivato uno che taglia, c'è il tempo di pensare alla mossa dopo */
  respiro?: number;
  /** nessuno taglia la strada in obliquo per più di una corsia alla volta */
  corti?: boolean;
  /** quanto è smaliziata la gente, sulla scala dei livelli normali (1-15); se manca vale `id` */
  grado?: number;
}

const DUOMO: LevelDef[] = [
  {
    id: 1, place: 'servi', from: 0, to: 80, speed: 5.1, speedEnd: 5.5,
    warn: 0.9, warnChance: 1, minGap: 1.0, beat: [1.1, 0.88], free: 14, tail: 1.2,
    fill: 0.6, move: 0.76,
    weights: { singolo: 0.9, fila: 0.6, piccioni: 0.5 }, laundry: false,
  },
  {
    id: 2, place: 'servi', from: 80, to: 172, speed: 5.9, speedEnd: 6.2,
    warn: 0.7, warnChance: 1, minGap: 1.0, beat: [0.83, 0.7], free: 11, tail: 1.2,
    fill: 0.88, move: 0.78,
    weights: { singolo: 0.2, fila: 0.7, fermo: 0.9, trolley: 0.9, zigzag: 0.55, piccioni: 0.55, bassotto: 0.7 }, laundry: false,
  },
  {
    id: 3, place: 'servi', from: 172, to: 278, speed: 6.5, speedEnd: 6.8,
    warn: 0.58, warnChance: 1, minGap: 1.0, beat: [0.65, 0.54], free: 11, tail: 17,
    fill: 0.92, move: 0.81,
    weights: { fila: 0.5, fermo: 0.3, trolley: 0.4, selfie: 0.9, coppia: 1.25, finta: 0.8, indietro: 0.7, tombino: 0.8, bassotto: 0.6 }, laundry: true,
  },
  {
    id: 4, place: 'lungarno-est', from: 278, to: 380, speed: 7.2, speedEnd: 7.5,
    warn: 0.5, warnChance: 1, minGap: 0.8, beat: [0.66, 0.56], free: 28, tail: 1.2,
    fill: 1, move: 0.81,
    weights: { comitiva: 1.3, fila: 0.4, coppia: 0.42, selfie: 0.4, trolley: 0.3, muro: 0.55, catena: 0.9, giravolta: 0.6, zigzag: 0.33, botte: 0.75, bassotto: 0.55 }, laundry: true, difesa: 0.5,
  },
  {
    id: 5, place: 'lungarno-est', from: 380, to: 460, speed: 7.7, speedEnd: 8,
    warn: 0, warnChance: 0, minGap: 0.8, beat: [0.66, 0.56], free: 11, tail: 1.2, chiuso: 458,
    fill: 1, move: 0.94,
    weights: { attraversa: 0.9, fila: 0.7, coppia: 0.7, selfie: 0.4, fermo: 0.3, slalom: 0.84, muro: 0.7, finta: 0.7, trappola: 0.84, zigzag: 0.42, indietro: 0.3, tombino: 0.8, piccioni: 0.5 }, laundry: true, difesa: 0.55,
  },
  {
    id: 6, place: 'lungarno-ovest', from: 460, to: 600, speed: 8.2, speedEnd: 9.3,
    warn: 0.45, warnChance: 0.4, minGap: 0.8, beat: [0.56, 0.44], free: 20, tail: 1.2,
    fill: 1, move: 0.91,
    weights: { comitiva: 0.7, fila: 0.5, muro: 1.96, selfie: 0.4, coppia: 0.7, slalom: 0.98, trolley: 0.3, attraversa: 0.5, trappola: 0.84, finta: 0.5, catena: 0.5, giravolta: 0.4, tombino: 0.65, botte: 0.55, piccioni: 0.4, bassotto: 0.35 },
    laundry: true, difesa: 0.6,
  },
];
const SIGNORIA: LevelDef[] = [
  {
    id: 7, place: 'uffizi', from: 0, to: 170, speed: 7.6, speedEnd: 8,
    warn: 0.42, warnChance: 0.6, minGap: 0.8, beat: [0.69, 0.6], free: 16, tail: 1.2,
    fill: 1, move: 0.91,
    weights: { comitiva: 0.8, fila: 0.6, selfie: 0.6, muro: 0.72, slalom: 0.3, zigzag: 0.42, catena: 0.8, giravolta: 0.8, fermo: 0.5, coppia: 0.65, bassotto: 0.7, piccioni: 0.6, botte: 0.55 }, laundry: true, difesa: 0.55,
  },
  {
    id: 8, place: 'uffizi', from: 170, to: 345, speed: 8.4, speedEnd: 8.9,
    warn: 0, warnChance: 0, minGap: 0.8, beat: [0.685, 0.58], free: 12, tail: 1.2,
    fill: 1, move: 0.96,
    weights: { attraversa: 0.8, finta: 0.9, trappola: 1.04, muro: 1.04, slalom: 0.65, indietro: 0.7, zigzag: 0.52, selfie: 0.5, coppia: 0.65, giravolta: 0.4, tombino: 0.95, bassotto: 0.5, piccioni: 0.4 }, laundry: true, difesa: 0.6,
  },
  {
    id: 9, place: 'signoria', from: 345, to: 500, speed: 9.2, speedEnd: 9.9,
    warn: 0.38, warnChance: 0.35, minGap: 0.8, beat: [0.62, 0.51], free: 14, tail: 1.2,
    fill: 1, move: 0.94,
    weights: { muro: 2.25, comitiva: 0.7, slalom: 1.05, trappola: 1.05, finta: 0.6, catena: 0.6, giravolta: 0.5, attraversa: 0.5, zigzag: 0.6, coppia: 0.52, piccioni: 0.8, tombino: 0.75, botte: 0.65 }, laundry: true, difesa: 0.65,
  },
];

// Da qui in poi si fa sul serio: file fittissime, mosse tardive e secche, e le quattro mosse che negli altri percorsi non ci sono.
// È difficile perché c'è tanta gente e si corre, non perché si va a caso: ogni mossa si vede a terra in tempo (`avviso`) e il passaggio non chiede mai uno scarto impossibile (`lesto`).
const PONTE: LevelDef[] = [
  {
    id: 10, place: 'ponte', from: 0, to: 176, speed: 9, speedEnd: 9.5,
    warn: 0.38, warnChance: 0.3, minGap: 0.8, beat: [0.56, 0.5], free: 16, tail: 1.2,
    fill: 1, move: 0.9, calca: 5.4, muove: 0.14, avviso: 0.95, respiro: 0.12, corti: true,
    weights: { muro: 1.5, comitiva: 0.6, slalom: 1.2, coppia: 1, selfie: 1.1, catena: 0.9, fila: 0.9, giravolta: 0.8, bandiera: 1.5, trenino: 0.6, mimo: 0.8, botte: 1.1, bassotto: 1.1 }, laundry: true, tardi: 0.58, dietro: 0.43, lesto: 4,
  },
  {
    id: 11, place: 'ponte', from: 176, to: 338, speed: 10, speedEnd: 10.6,
    warn: 0, warnChance: 0, minGap: 0.8, beat: [0.44, 0.38], free: 14, tail: 1.2,
    fill: 1, move: 0.92, calca: 6.2, muove: 0.15, avviso: 0.9, respiro: 0.1, corti: true,
    weights: { muro: 2, comitiva: 0.6, slalom: 1.6, coppia: 0.9, selfie: 0.9, catena: 0.9, fila: 0.6, giravolta: 0.7, bandiera: 2, trenino: 1, mimo: 1.1, trecarte: 0.8, botte: 0.9, bassotto: 0.7, attraversa: 0.5 }, laundry: true, tardi: 0.56, dietro: 0.43, lesto: 4,
  },
  {
    id: 12, place: 'ponte', from: 338, to: 500, speed: 11, speedEnd: 11.8,
    warn: 0.34, warnChance: 0.2, minGap: 0.8, beat: [0.33, 0.29], free: 14, tail: 1.2,
    fill: 1, move: 0.94, calca: 7.2, muove: 0.16, avviso: 0.86, respiro: 0.08, corti: true,
    weights: { muro: 2.6, comitiva: 1, slalom: 2, coppia: 0.6, selfie: 0.7, catena: 0.9, giravolta: 0.6, bandiera: 2.4, trenino: 1.8, mimo: 1.4, trecarte: 1.5, botte: 1, bassotto: 0.7, attraversa: 0.5 }, laundry: true, tardi: 0.52, dietro: 0.42, lesto: 4.1,
  },
];

/** Il percorso segreto, l'Inferno: quasi impossibile, ma un passaggio c'è sempre. */
const INFERNO: LevelDef[] = [
  {
    id: 13, place: 'gola', from: 0, to: 200, speed: 11.1, speedEnd: 11.8,
    warn: 0.36, warnChance: 0.2, minGap: 0.8, beat: [0.36, 0.31], free: 20, tail: 1.2,
    fill: 1, move: 0.94, calca: 6.9, muove: 0.17, avviso: 0.82, respiro: 0.09, corti: true,
    weights: { muro: 2.4, comitiva: 1, slalom: 1.8, coppia: 0.6, selfie: 0.7, catena: 0.9, giravolta: 0.6, bandiera: 2, trenino: 1.6, mimo: 1.2, trecarte: 0.8, fiammata: 1.6, masso: 1.2, bassotto: 0.9 }, laundry: true, difesa: 0.2, tardi: 0.52, dietro: 0.42, lesto: 4.1,
  },
  {
    id: 14, place: 'dite', from: 200, to: 400, speed: 12, speedEnd: 12.8,
    warn: 0, warnChance: 0, minGap: 0.8, beat: [0.29, 0.25], free: 16, tail: 1.2,
    fill: 1, move: 0.95, calca: 7.4, muove: 0.19, avviso: 0.78, respiro: 0.07, corti: true,
    weights: { muro: 3, comitiva: 0.9, slalom: 2.4, coppia: 0.5, catena: 0.9, giravolta: 0.6, bandiera: 2.8, trenino: 2, mimo: 1.6, trecarte: 1.6, fiammata: 2.2, masso: 1, bassotto: 0.8, trappola: 0.6 }, laundry: true, difesa: 0.25, tardi: 0.48, dietro: 0.41, lesto: 4.2,
  },
  {
    id: 15, place: 'cocito', from: 400, to: 600, speed: 13.2, speedEnd: 14.5,
    warn: 0.32, warnChance: 0.1, minGap: 0.8, beat: [0.24, 0.2], free: 14, tail: 1.0,
    fill: 1, move: 0.96, calca: 7.8, muove: 0.2, avviso: 0.75, respiro: 0.06, corti: true,
    weights: { muro: 3.4, comitiva: 1, slalom: 3, coppia: 0.4, catena: 0.8, giravolta: 0.6, bandiera: 3.4, trenino: 2.4, mimo: 2, trecarte: 2.2, fiammata: 2.2, masso: 1, bassotto: 1, trappola: 0.7 }, laundry: true, difesa: 0.3, tardi: 0.45, dietro: 0.4, lesto: 4.3,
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
/** Quale tappa della corsa infinita si sta facendo (0, 1, 2…); -1 = un percorso normale. */
export let TAPPA = -1;
/** Da usare tramite `usaPercorso` di course.ts, che aggiorna anche le tabelle dei tempi. */
export function scegliPercorso(id: PercorsoId, tappa = -1): void {
  PERCORSO = PERCORSI.find((p) => p.id === id) ?? PERCORSI[0];
  TAPPA = tappa;
  LEVELS = tappa < 0 ? PERCORSO.livelli : livelliInfiniti(tappa);
  COURSE_LEN = PERCORSO.lungo;
}
/** Quello che si sceglie sul titolo e che ha la sua classifica: un percorso, oppure la corsa infinita. */
export type ModoId = PercorsoId | 'infinita';
export const MODI: readonly ModoId[] = [...PERCORSI.map((p) => p.id), 'infinita'];
/** a che cosa si sta giocando adesso */
export const modo = (): ModoId => (TAPPA < 0 ? PERCORSO.id : 'infinita');

// ---------------------------------------------------------------- la corsa infinita

/**
 * Tutti i luoghi in fila, uno dopo l'altro, e poi da capo, finché si resta vestiti. Ogni luogo è una tappa. Il primo giro
 * ha la gente dei quindici livelli normali, dal più facile al più difficile; dal secondo in poi la gente è dappertutto
 * quella dell'ultimo livello, e continua a farsi più svelta e più fitta. La velocità dipende solo dai metri fatti: sale sempre.
 */
export const INFINITA = {
  /** velocità alla partenza, quella a cui si avvicina senza mai arrivarci (m/s), e in quanti metri ci si avvicina */
  parte: 5.2, tetto: 17, ogni: 1950,
  /** come sopra, per la difficoltà dal secondo giro in poi (in giri) */
  giri: 1.6,
} as const;
const GIRO_LUNGO = PERCORSI.reduce((n, p) => n + p.lungo, 0);
export const percorsoDiTappa = (tappa: number): PercorsoId => PERCORSI[tappa % PERCORSI.length].id;
/** metri già corsi quando comincia una tappa */
export const metriDiTappa = (tappa: number): number =>
  Math.floor(tappa / PERCORSI.length) * GIRO_LUNGO + PERCORSI.slice(0, tappa % PERCORSI.length).reduce((n, p) => n + p.lungo, 0);
/** la velocità nella corsa infinita dopo `metri` */
export const passo = (metri: number): number => INFINITA.tetto - (INFINITA.tetto - INFINITA.parte) * exp(-metri / INFINITA.ogni);
/** quanto si è vicini al massimo della difficoltà, 0..1: zero alla fine del primo giro */
export const durezza = (metri: number): number => 1 - exp(-Math.max(0, metri / GIRO_LUNGO - 1) / INFINITA.giri);

const infiniti = new Map<number, LevelDef[]>();
export function livelliInfiniti(tappa: number): LevelDef[] {
  let livelli = infiniti.get(tappa);
  if (!livelli) infiniti.set(tappa, (livelli = creaTappa(tappa)));
  return livelli;
}
function creaTappa(tappa: number): LevelDef[] {
  const p = PERCORSI[tappa % PERCORSI.length], inizio = metriDiTappa(tappa), top = INFERNO[INFERNO.length - 1];
  return p.livelli.map((l, i): LevelDef => {
    const speed = passo(inizio + l.from), speedEnd = passo(inizio + l.to), ultimo = i === p.livelli.length - 1;
    const n: LevelDef = {
      ...l, speed, speedEnd,
      // chi arriva in un posto nuovo, o esce da una svolta stretta, ha il tempo di guardarsi intorno
      free: Math.max(l.free, speed * (i === 0 || l.id === 4 || l.id === 6 ? 1.7 : 0.9)),
      // la tappa finisce mentre si chiude il sipario: lì non c'è più nessuno da schivare
      ...(ultimo ? { chiuso: l.to - speedEnd * 0.62 } : {}),
    };
    if (tappa < PERCORSI.length) return n;
    const q = durezza(inizio + l.from), q1 = durezza(inizio + l.to), via = (k: number): number => 1 - 0.2 * k;
    const casa = p.id === 'ponte' || p.id === 'inferno';
    return {
      ...n, grado: 15, warn: top.warn, warnChance: 1, minGap: 0.8, fill: 1, move: top.move,
      beat: [top.beat[0] * via(q), top.beat[0] * via(q1)],
      calca: top.calca! * (1 + 0.06 * q), muove: top.muove! * (1 + 0.25 * q), avviso: top.avviso! * (1 - 0.14 * q),
      difesa: top.difesa, tardi: top.tardi! * (1 - 0.1 * q), respiro: top.respiro! * (1 - 0.4 * q), corti: true, dietro: top.dietro! * (1 - 0.08 * q), lesto: Math.min(PLAYER.latMax * 0.95, top.lesto! * (1 + 0.05 * q)),
      // le mosse sono quelle che si leggono anche correndo: fuori dall'Inferno, al posto di fiamme e massi, botti di Chianti
      weights: casa ? l.weights : { ...top.weights, fiammata: 0, masso: 0, botte: 1.4 },
    };
  });
}
/** Nella corsa infinita si arriva alle svolte strette molto più svelti: lì si rallenta, come farebbe chiunque. [da, a, velocità massima] */
const SVOLTE: readonly [number, number, number][] = [[261, 300, 10.5], [457, 467, 9.2]];
function svolta(s: number, v: number): number {
  for (const [da, a, max] of SVOLTE) if (v > max) {
    const k = Math.max(0, Math.min(1, Math.min((s - da + 13) / 13, (a + 12 - s) / 12)));
    v += (max - v) * k * k * (3 - 2 * k);
  }
  return v;
}

/** Le istruzioni a terra ci sono solo dove si comincia: al primo livello, partendo dall'inizio. */
export const siSpiega = (startS: number): boolean => modo() === 'duomo' && startS === 0;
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
  return TAPPA >= 0 && PERCORSO.id === 'duomo' ? svolta(s, v) : v;
}
