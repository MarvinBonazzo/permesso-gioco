/** Prepara le tappe della corsa infinita lontano dal gioco: su un telefono lento ci vuole anche mezzo secondo. */
import { generaTappa, type Course } from './course';

export interface Richiesta { tappa: number; seme: number }
export interface Risposta extends Richiesta { corso: Course }

const qui = self as unknown as { postMessage(m: Risposta): void; onmessage: ((e: MessageEvent<Richiesta>) => void) | null };
qui.onmessage = ({ data: { tappa, seme } }) => qui.postMessage({ tappa, seme, corso: generaTappa(tappa, seme) });
