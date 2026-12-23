/** Prepara i suoni lontano dal gioco, così non si perde nemmeno un fotogramma. */
import { borbottio, SUONI, type Suono } from './sintesi';

export interface Richiesta { id: number; testo: string; f0: number; ritmo: number; taglia: number }
export type Risposta = { nome: Suono; onda: Float32Array } | { id: number; onda: Float32Array };

const qui = self as unknown as { postMessage(m: Risposta, t: Transferable[]): void; onmessage: ((e: MessageEvent<Richiesta>) => void) | null };
const manda = (m: Risposta): void => qui.postMessage(m, [m.onda.buffer as ArrayBuffer]);
qui.onmessage = (e) => {
  const { id, testo, f0, ritmo, taglia } = e.data;
  manda({ id, onda: borbottio(testo, f0, ritmo, taglia) });
};
const nomi = Object.keys(SUONI) as Suono[];
const avanti = (i: number): void => {
  if (i >= nomi.length) return;
  manda({ nome: nomi[i], onda: SUONI[nomi[i]]() });
  // fra un suono e l'altro si risponde a chi ha chiesto una voce
  setTimeout(() => avanti(i + 1), 0);
};
avanti(0);
