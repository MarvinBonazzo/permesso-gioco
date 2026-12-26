/** Una mano vera al posto di quella di un programma: arriva dove vuole il giocatore finto, ma con la molla del polso, il tremolio e un po' d'imprecisione. */
import type { Bot } from '../../src/game/bots';
import { Rng } from '../../src/game/rng';
import { STEP, type Input, type Sim } from '../../src/game/sim';

export class Mano implements Bot {
  private x = 0;
  private v = 0;
  private rng: Rng;
  private fase: number[];
  private storta = 0;
  private molla = 20;
  private t = 0;
  constructor(private testa: Bot, seme: number, private ampia = 0.07) {
    this.rng = new Rng(seed(seme));
    this.fase = [0, 0, 0].map(() => this.rng.range(0, 6.28));
  }
  think(sim: Sim): Input {
    const inp = this.testa.think(sim), meta = inp.target ?? sim.x;
    this.t += STEP;
    // ogni tanto cambia quanto è svelta e quanto sbaglia
    if (this.rng.chance(STEP * 1.5)) { this.molla = this.rng.range(16, 30); this.storta = this.rng.gauss() * this.ampia * 0.6; }
    const [a, b, c] = this.fase, trema = this.ampia * (0.7 * Math.sin(this.t * 1.3 + a) + 0.3 * Math.sin(this.t * 3.7 + b)) + 0.004 * Math.sin(this.t * 55 + c);
    const w = this.molla;
    this.v += ((meta + this.storta + trema - this.x) * w * w - 2 * w * this.v) * STEP;
    this.x += this.v * STEP;
    return { target: Math.round(this.x * 400) / 400, dir: 0 };
  }
}
const seed = (s: number): number => (s ^ 0x2545f491) >>> 0;

/** La tastiera: tiene premuto verso la mira finché non ci arriva. */
export class Tasti implements Bot {
  private giu: -1 | 0 | 1 = 0;
  constructor(private testa: Bot) {}
  think(sim: Sim): Input {
    const d = (this.testa.think(sim).target ?? sim.x) - sim.x;
    if (this.giu && d * this.giu < 0.05) this.giu = 0;
    else if (!this.giu && Math.abs(d) > 0.24) this.giu = d > 0 ? 1 : -1;
    return { target: null, dir: this.giu };
  }
}
