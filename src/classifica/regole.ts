/** Le regole della classifica: chi ci può stare e in che ordine. Niente rete e niente schermo, così si provano da sole. */
import { INFINITA, LODI, PERCORSI, PUNTI, puntiPelo, type ModoId } from '../game/levels';

/** una partita finita, bene o male */
export interface Impresa {
  punti: number;
  metri: number;
  vestiti: number;
  /** secondi */
  tempo: number;
  tel: boolean;
}
/** Come si dimostra una partita: le regole con cui è stata giocata, il gettone da cui nasce la strada, e dove si è passati. */
export interface Prova { m: number; g: string; p: string }
export interface Voce extends Impresa {
  /** chiave pubblica: un telefono (o un computer) */
  chi: string;
  nome: string;
  /** secondi dal 1970 */
  quando: number;
  /** il messaggio firmato: ogni partita ha il suo */
  id: string;
  /** le partite di prima del 26 dicembre 2026 non ce l'hanno */
  prova?: Prova;
}
/** cambia se cambiano le regole dei punti: una classifica nuova, senza mischiare */
export const VERSIONE = 1;
export const etichetta = (p: ModoId): string => `permesso${VERSIONE}${p}`;
export const scheda = (p: ModoId): string => `permesso-gioco/${VERSIONE}/${p}`;
/** ogni partita ha la sua casella: due partite con lo stesso nome restano due righe, di chiunque siano */
export const casella = (p: ModoId, partita: string): string => `${scheda(p)}/${partita}`;

export const NOME_MIN = 2, NOME_MAX = 14;
const liscia = (s: string): string => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** la forma con cui si confrontano due nomi: senza accenti, maiuscole, spazi e punti */
export const chiaveNome = (s: string): string => liscia(s).replace(/[^a-z0-9]/g, '');
export const pulisciNome = (s: string): string => s.replace(/\s+/g, ' ').replace(/'/g, '’').trim();

/** Parolacce, bestemmie e insulti: dentro a una parola qualsiasi, oppure (`SOLE`) solo come parola a sé, perché "Penelope" e "Negroni" vanno benissimo. */
const DENTRO =
  /cazz|stronz|merd|puttan|mignott|zoccola|bagasci|coglion|minchi|vaffan|incul|bocchin|pompin|froci|ricchion|terron|bastard|pedofil|stupr|porno|vagin|clitorid|sborr|scopat|leccac|mongoloid|hitler|mussolin|nazis|fuck|shit|cunt|nigg|faggot|bitch|whore|pussy|slut|rapist|mierda|joder|madonn|(porc|can|boia|besti|ladr|maial|merd|zozz|sudici)[aeio]*d?dio|dio(porc|can|boia|besti|ladr|maial|merd|zozz|sudici)|(porc|can|maial|besti)[aeio]*(gesu|cristo)|(gesu|cristo)(porc|can|maial|besti)/;
const SOLE = /^(dio|gesu|cristo|allah|troi[aeo]|fic[ah]e?|figa|culo|culi|negr[oai]|pene|cul|duce|puta|dick|cock|rape|kike|retard|sesso|sex|penis|anal|ano|tette|zizze)$/;
const CIFRE: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b' };
export function nomeVietato(nome: string): boolean {
  const l = liscia(nome).replace(/[0134578]/g, (c) => CIFRE[c] ?? c);
  const unito = l.replace(/[^a-z]/g, '');
  const corto = unito.replace(/(.)\1+/g, '$1'); // "caaazzzo" -> "cazo"
  if (DENTRO.test(unito) || /cazo|stronzo|merda|putana|coglion|minchia|vafan|bastardo/.test(corto)) return true;
  return SOLE.test(unito) || SOLE.test(corto) || l.split(/[^a-z]+/).some((p) => SOLE.test(p));
}
export type Esito = 'ok' | 'corto' | 'lungo' | 'segni' | 'vietato';
export function controllaNome(s: string): Esito {
  const n = pulisciNome(s);
  // lettere latine, numeri e poco altro; pochi numeri, così non ci finisce un telefono
  if (/[^\p{Script=Latin}\d ’.\-_]/u.test(n) || (n.match(/\d/g)?.length ?? 0) > 4) return 'segni';
  if (chiaveNome(n).length < NOME_MIN) return 'corto';
  if ([...n].length > NOME_MAX) return 'lungo';
  return nomeVietato(n) ? 'vietato' : 'ok';
}

const intero = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max;
/** Un punteggio che nel gioco può esistere davvero? (chi se ne intende può sempre inventarne uno credibile) */
export function credibile(v: Impresa, percorso: ModoId): boolean {
  // la corsa infinita non ha una fine: conta quanto ci si è messo a fare quei metri
  const p = PERCORSI.find((q) => q.id === percorso), lungo = p?.lungo ?? 50_000, corre = p ? Math.max(11, ...p.livelli.map((l) => l.speedEnd)) : INFINITA.tetto;
  if (!intero(v.punti, p ? 1e6 : 2e7) || !intero(v.metri, lungo) || !intero(v.vestiti, 6) || typeof v.tempo !== 'number') return false;
  const arrivato = v.vestiti > 0; // all'ultimo vestito si è perso: chi arriva ne ha sempre almeno uno
  if (v.punti < 1 || (arrivato && v.metri !== lungo) || !(v.tempo >= v.metri / corre && v.tempo < (p ? 600 : 7200))) return false;
  if (!p && arrivato) return false;
  // al massimo una sfiorata, un'infilata e uno scarto ogni quattro metri, un mimo ogni dodici, una lode piena ogni venti, un calciante ogni dodici, tre fiorini ogni venticinque
  const strada = Math.ceil(v.metri / 4) * (puntiPelo(PUNTI.serie) + PUNTI.infilata + PUNTI.scarto) + v.metri * PUNTI.metro + Math.ceil(v.metri / 12) * (PUNTI.calciante + PUNTI.mimo) + Math.ceil(v.metri / 20) * PUNTI.bravo * LODI.length + Math.ceil(v.metri / 25) * (3 * PUNTI.fiorino + PUNTI.tris);
  const livelli = p ? p.livelli.filter((l) => l.from < v.metri).length * (PUNTI.pieno + PUNTI.pulito) : Math.ceil(v.metri / 80) * (PUNTI.pieno + PUNTI.pulito) + Math.floor(v.metri / 500) * PUNTI.intatto;
  return v.punti <= strada + livelli + (arrivato ? PUNTI.arrivo + PUNTI.intatto + v.vestiti * PUNTI.vestito : 0);
}

/** oltre questa lunghezza gli archivi non prendono più niente: basta per più di mezz'ora di corsa */
const PROVA_MAX = 120_000;
const leggiProva = (d: Record<string, unknown>): Prova | undefined =>
  Number.isInteger(d.m) && (d.m as number) > 0 && (d.m as number) < 1000 && typeof d.g === 'string' && typeof d.p === 'string' ? { m: d.m as number, g: d.g, p: d.p } : undefined;
/** Dal testo di un messaggio firmato a una voce della classifica; null se qualcosa non torna. */
export function leggiVoce(chi: string, quando: number, testo: string, percorso: ModoId, id = ''): Voce | null {
  try {
    if (testo.length > PROVA_MAX) return null;
    const d = JSON.parse(testo) as Record<string, unknown>;
    if (typeof d.nome !== 'string' || controllaNome(d.nome) !== 'ok') return null;
    const v: Voce = { chi, quando, id, nome: pulisciNome(d.nome), punti: d.punti as number, metri: d.metri as number, vestiti: d.vestiti as number, tempo: d.tempo as number, tel: d.tel === true, prova: leggiProva(d) };
    return credibile(v, percorso) ? v : null;
  } catch {
    return null;
  }
}
export const scriviVoce = (nome: string, v: Impresa, prova?: Prova): string =>
  JSON.stringify({ nome, punti: v.punti, metri: v.metri, vestiti: v.vestiti, tempo: Math.round(v.tempo * 10) / 10, tel: v.tel, ...prova });

/** la stessa persona su browser diversi: ognuno ha la sua chiave (qui ci sono solo quelle pubbliche), ma le righe si colorano tutte insieme */
const STESSI: readonly (readonly string[])[] = [
  ['77a93846fdb01956a6174e2985c0de8294520e4c1ab18b9d881b480d3fef7fa6', '6c313fb865cd7bbe01ef7db8d8ad521e38b6caebf967ef43728e70d78798b368'],
];
/** tutte le chiavi di chi gioca con questa */
export const chiaviDi = (chi: string): readonly string[] => STESSI.find((g) => g.includes(chi)) ?? [chi];

/** prima chi ha più punti; a pari punti chi ci ha messo meno, poi chi è arrivato prima in classifica */
export const confronta = (a: Voce, b: Voce): number => b.punti - a.punti || a.tempo - b.tempo || a.quando - b.quando || (a.chi < b.chi ? -1 : 1);
/** La classifica: ogni partita mandata è una riga, anche quando il nome è lo stesso. */
export const ordina = (voci: Iterable<Voce>): Voce[] => [...voci].sort(confronta);
