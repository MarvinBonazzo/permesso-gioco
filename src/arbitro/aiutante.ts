/** L'arbitro visto dal gioco: riceve una partita alla volta e risponde. Sta in un aiutante, così il gioco non si ferma e le sue regole non si toccano. */
import { controlla, prepara, type Partita } from './arbitro';

export type Domanda = { n: number; p: Partita } & ({ xs: Float32Array } | { prova: string });
export type Risposta = { n: number; prova?: string; motivo: string };
const io = self as unknown as { onmessage: (e: { data: Domanda }) => void; postMessage: (r: Risposta) => void };
io.onmessage = ({ data: d }) => {
  let r: Risposta;
  try {
    r = 'xs' in d ? { n: d.n, motivo: '', ...prepara(d.p, d.xs) } : { n: d.n, motivo: controlla(d.p, d.prova) };
  } catch {
    r = { n: d.n, motivo: 'illeggibile' };
  }
  io.postMessage(r);
};
