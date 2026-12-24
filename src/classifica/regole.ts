/** Le regole della classifica: chi ci può stare e in che ordine. Niente rete e niente schermo, così si provano da sole. */
import { PERCORSI, PUNTI, puntiPelo, type PercorsoId } from '../game/levels';

/** una partita finita, bene o male */
export interface Impresa {
  punti: number;
  metri: number;
  vestiti: number;
  /** secondi */
  tempo: number;
  tel: boolean;
}
export interface Voce extends Impresa {
  /** chiave pubblica: un telefono (o un computer) */
  chi: string;
  nome: string;
  /** secondi dal 1970 */
  quando: number;
  /** da quando quel telefono usa questo soprannome */
  dal: number;
}
/** cambia se cambiano le regole dei punti: una classifica nuova, senza mischiare */
export const VERSIONE = 1;
export const etichetta = (p: PercorsoId): string => `permesso${VERSIONE}${p}`;
export const scheda = (p: PercorsoId): string => `permesso-gioco/${VERSIONE}/${p}`;
/** il soprannome si sceglie a ogni partita: ognuno ha il suo posto, anche sullo stesso telefono */
export const casella = (p: PercorsoId, nome: string): string => `${scheda(p)}/${chiaveNome(nome)}`;
/** la stessa persona: stesso telefono e stesso soprannome */
export const idVoce = (v: { chi: string; nome: string }): string => `${v.chi}/${chiaveNome(v.nome)}`;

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
export function credibile(v: Impresa, percorso: PercorsoId): boolean {
  const p = PERCORSI.find((q) => q.id === percorso)!, lungo = p.lungo;
  if (!intero(v.punti, 1e6) || !intero(v.metri, lungo) || !intero(v.vestiti, 6) || typeof v.tempo !== 'number') return false;
  const arrivato = v.vestiti > 0; // all'ultimo vestito si è perso: chi arriva ne ha sempre almeno uno
  if (v.punti < 1 || (arrivato && v.metri !== lungo) || !(v.tempo >= v.metri / 11 && v.tempo < 600)) return false;
  // al massimo una sfiorata e un'infilata ogni quattro metri, un calciante ogni dodici, tre fiorini ogni venticinque
  const strada = Math.ceil(v.metri / 4) * (puntiPelo(PUNTI.serie) + PUNTI.infilata) + v.metri * PUNTI.metro + Math.ceil(v.metri / 12) * PUNTI.calciante + Math.ceil(v.metri / 25) * (3 * PUNTI.fiorino + PUNTI.tris);
  const livelli = p.livelli.filter((l) => l.from < v.metri).length * (PUNTI.pieno + PUNTI.pulito);
  return v.punti <= strada + livelli + (arrivato ? PUNTI.arrivo + PUNTI.intatto + v.vestiti * PUNTI.vestito : 0);
}

/** Dal testo di un messaggio firmato a una voce della classifica; null se qualcosa non torna. */
export function leggiVoce(chi: string, quando: number, testo: string, percorso: PercorsoId): Voce | null {
  try {
    if (testo.length > 400) return null;
    const d = JSON.parse(testo) as Record<string, unknown>;
    if (typeof d.nome !== 'string' || controllaNome(d.nome) !== 'ok') return null;
    const dal = typeof d.dal === 'number' && Number.isInteger(d.dal) && d.dal > 0 && d.dal < quando ? d.dal : quando;
    const v: Voce = { chi, quando, dal, nome: pulisciNome(d.nome), punti: d.punti as number, metri: d.metri as number, vestiti: d.vestiti as number, tempo: d.tempo as number, tel: d.tel === true };
    return credibile(v, percorso) ? v : null;
  } catch {
    return null;
  }
}
export const scriviVoce = (nome: string, v: Impresa, dal?: number): string =>
  JSON.stringify({ nome, punti: v.punti, metri: v.metri, vestiti: v.vestiti, tempo: Math.round(v.tempo * 10) / 10, tel: v.tel, dal });

/** prima chi ha più punti; a pari punti chi ci ha messo meno, poi chi è arrivato prima in classifica */
export const confronta = (a: Voce, b: Voce): number => b.punti - a.punti || a.tempo - b.tempo || a.quando - b.quando || (a.chi < b.chi ? -1 : 1);
/** Mette insieme le risposte dei vari archivi: di ogni soprannome di ogni telefono vale una voce sola, la migliore. */
export function ordina(voci: Iterable<Voce>): Voce[] {
  const per = new Map<string, Voce>();
  for (const v of voci) {
    const k = idVoce(v), c = per.get(k);
    if (!c) per.set(k, v);
    else per.set(k, { ...(confronta(v, c) < 0 ? v : c), dal: Math.min(v.dal, c.dal) });
  }
  return [...per.values()].sort(confronta);
}
/** Due telefoni con lo stesso soprannome: chi l'ha usato per primo resta pulito, agli altri si aggiunge una sigla presa dalla chiave. */
export function nomiMostrati(voci: Voce[]): Map<string, string> {
  const primi = new Map<string, Voce>();
  for (const v of voci) {
    const k = chiaveNome(v.nome), c = primi.get(k);
    if (!c || v.dal < c.dal) primi.set(k, v);
  }
  return new Map(voci.map((v) => [idVoce(v), primi.get(chiaveNome(v.nome)) === v ? v.nome : `${v.nome} ·${v.chi.slice(0, 3)}`]));
}
