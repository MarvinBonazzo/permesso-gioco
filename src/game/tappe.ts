/** La tappa dopo della corsa infinita: si prepara mentre si corre quella di adesso. */
import { generaTappa, type Course } from './course';
import type { Richiesta, Risposta } from './tappe.worker';

export class Tappe {
  private operaio: Worker | null = null;
  private attesa: Richiesta | null = null;
  private corso: Course | null = null;

  /** Comincia a preparare una tappa: quando serve la si prende con `prendi`. */
  chiedi(tappa: number, seme: number): void {
    this.attesa = { tappa, seme };
    this.corso = null;
    try {
      if (!this.operaio) {
        this.operaio = new Worker(new URL('./tappe.worker.ts', import.meta.url), { type: 'module' });
        this.operaio.onmessage = (e: MessageEvent<Risposta>) => {
          const a = this.attesa;
          if (a && e.data.tappa === a.tappa && e.data.seme === a.seme) this.corso = e.data.corso;
        };
        this.operaio.onerror = () => { this.operaio = null; };
      }
      this.operaio.postMessage(this.attesa);
    } catch {
      this.operaio = null; // il browser non vuole: ci pensa `prendi`
    }
  }
  /** La tappa chiesta. Se l'aiutante non ha ancora finito (o non c'è) la prepara qui: a sipario chiuso non se ne accorge nessuno. */
  prendi(tappa: number, seme: number): Course {
    const a = this.attesa, c = a?.tappa === tappa && a.seme === seme ? this.corso : null;
    this.attesa = this.corso = null;
    return c ?? generaTappa(tappa, seme);
  }
}
