/** Segna dov'è passato chi corre, passo per passo: serve a dimostrare la partita a chi guarda la classifica. */
import { PASSI_MAX } from './arbitro/traccia';

export class Segnapassi {
  private xs = new Float32Array(1 << 14);
  private n = 0;
  azzera(): void {
    this.n = 0;
  }
  segna(x: number): void {
    if (this.n === this.xs.length) {
      const piu = new Float32Array(this.n * 2);
      piu.set(this.xs);
      this.xs = piu;
    }
    this.xs[this.n++] = x;
  }
  /** null se la corsa è durata troppo per entrare in una prova */
  copia(): Float32Array | null {
    return this.n && this.n <= PASSI_MAX ? this.xs.slice(0, this.n) : null;
  }
}
