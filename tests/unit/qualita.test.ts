import { beforeEach, describe, expect, it } from 'vitest';
import { Quality, type Motore } from '../../src/render/quality';

/** Un telefono finto: si sa quanto ci mette a calcolare e a disegnare, e l'orologio va avanti a mano. */
class Telefono implements Motore {
  t = 0;
  misure = 0;
  /** quante volte più lento del solito: caldo, o appena svegliato */
  lento = 1;
  private w = 1;
  private h = 1;
  private coda = 0;
  private pronto = 0;
  constructor(private o: { js: number; fissa: number; punto: number; schermo?: number; sonno?: number; w?: number; h?: number; dpr?: number }) {}
  ora(): number { return this.t; }
  misura(w: number, h: number): void { this.w = w; this.h = h; this.misure++; }
  get tela(): string { return `${this.w}x${this.h}`; }
  get costo(): number { return (this.o.fissa + (this.o.punto * this.w * this.h) / 1e6) * this.lento * (this.t < (this.o.sonno ?? 0) ? 4 : 1); }
  finito(): void { this.t += this.coda; this.coda = 0; }
  avvia(): Quality {
    const q = new Quality(this, null, true);
    q.resize(this.o.w ?? 1080, this.o.h ?? 2424, this.o.dpr ?? 2.625);
    q.tara(() => { q.applica(); this.t += this.o.js; this.coda = this.costo; });
    return q;
  }
  /** Va avanti per un po'; restituisce i fotogrammi al secondo dell'ultimo secondo. */
  vai(q: Quality, secondi: number, corre = true): number {
    const v = this.o.schermo ?? 1000 / 60, fine = this.t + secondi * 1000, durate: number[] = [];
    this.pronto = Math.max(this.pronto, this.t);
    while (this.t < fine) {
      q.applica();
      const c = this.costo, prima = this.t;
      this.pronto = Math.max(this.pronto, this.t) + Math.max(this.o.js, c);
      const dt = Math.max(1, Math.ceil((this.pronto - this.t) / v - 1e-6)) * v;
      if (this.pronto < this.t + dt) this.pronto = this.t + dt - Math.max(0, v - Math.max(this.o.js, c));
      this.coda = c;
      const m = this.misure;
      q.frame(dt / 1000, this.o.js, corre);
      expect(this.misure, 'la tela non si tocca dopo aver disegnato').toBe(m);
      this.t = prima + dt;
      this.coda = 0;
      durate.push(dt);
    }
    let n = 0, s = 0;
    for (let i = durate.length - 1; i >= 0 && s < 1000; i--, n++) s += durate[i];
    return (n / s) * 1000;
  }
}

describe('qualità automatica', () => {
  let memoria: Map<string, string>;
  beforeEach(() => {
    memoria = new Map();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => memoria.get(k) ?? null, setItem: (k: string, v: string) => void memoria.set(k, v), removeItem: (k: string) => void memoria.delete(k),
    };
  });

  it('un telefono medio disegna alla definizione piena, punto per punto', () => {
    const t = new Telefono({ js: 5, fissa: 2, punto: 1.8 }), q = t.avvia();
    expect(q.level).toBe(0);
    expect(t.vai(q, 3, false)).toBeGreaterThan(59);
    expect(t.vai(q, 90)).toBeGreaterThan(59);
    expect(t.tela).toBe('1080x2424');
    expect(q.magra).toBe(0);
    expect(t.t).toBeLessThan(94_000);
  });

  it('la taratura dura meno di mezzo secondo', () => {
    for (const punto of [0.5, 2, 5, 9]) {
      const t = new Telefono({ js: 6, fissa: 3, punto });
      t.avvia();
      expect(t.t).toBeLessThan(560);
    }
  });

  it('se la scheda video sonnecchia non si fa ingannare', () => {
    const t = new Telefono({ js: 5, fissa: 2, punto: 1.8, sonno: 160 }), q = t.avvia();
    t.vai(q, 4, false);
    expect(q.level).toBe(0);
  });

  it('un telefono debole parte già dal gradino che regge', () => {
    const t = new Telefono({ js: 8, fissa: 4, punto: 7 }), q = t.avvia();
    expect(q.level).toBeGreaterThan(1);
    expect(q.level).toBeLessThan(5);
    const l = q.level;
    expect(t.vai(q, 4, false)).toBeGreaterThan(59);
    expect(t.vai(q, 60)).toBeGreaterThan(59);
    expect(q.level).toBe(l);
  });

  it('se si scalda scende in fretta, e al ritorno non ci ricasca', () => {
    const t = new Telefono({ js: 5, fissa: 2, punto: 3.1 }), q = t.avvia();
    expect(q.level).toBe(0);
    t.vai(q, 20);
    t.lento = 2.1;
    expect(t.vai(q, 3.5)).toBeGreaterThan(58);
    expect(q.level).toBeGreaterThan(0);
    const l = q.level;
    // la scena finale non lo fa risalire oltre dove si è già bloccato
    t.vai(q, 6, false);
    expect(q.level).toBeGreaterThanOrEqual(l);
    expect(memoria.get('permesso.definizione')).toBe(`${q.tetto}.0`);
    // raffreddato: un gradino di grazia al ritorno, e tutto dopo qualche minuto senza inciampi
    t.lento = 1;
    const q2 = t.avvia();
    expect(q2.level).toBe(l - 1);
    for (let i = 0; i < 4; i++) { t.vai(q2, 70); t.vai(q2, 5, false); }
    expect(q2.level).toBe(0);
  });

  it('col risparmio energetico (30 al secondo) non sgrana per niente', () => {
    const t = new Telefono({ js: 5, fissa: 2, punto: 1.8, schermo: 1000 / 30 }), q = t.avvia();
    t.vai(q, 3, false);
    t.vai(q, 40);
    expect(q.level).toBe(0);
    expect(q.magra).toBe(0);
  });

  it('se a non farcela è il processore toglie rifiniture, non definizione', () => {
    const t = new Telefono({ js: 21, fissa: 2, punto: 1.5 }), q = t.avvia();
    t.vai(q, 30);
    expect(q.magra).toBeGreaterThan(2);
    expect(q.level).toBeLessThan(2);
  });

  it('senza scheda video va al minimo e non perde tempo', () => {
    const t = new Telefono({ js: 9, fissa: 60, punto: 90 }), q = t.avvia();
    expect(q.level).toBe(7);
    expect(q.step.extras).toBe(0);
    expect(t.t).toBeLessThan(700);
  });

  it('su un monitor normale non si scende mai sotto i due terzi', () => {
    const t = new Telefono({ js: 9, fissa: 6, punto: 60, w: 1920, h: 1080, dpr: 1 }), q = t.avvia();
    t.vai(q, 20);
    expect(q.parte()).toBeGreaterThanOrEqual(0.65);
  });

  it('uno schermo grandissimo non fa lavorare il telefono per niente', () => {
    const t = new Telefono({ js: 3, fissa: 1, punto: 0.5, w: 2048, h: 2732, dpr: 2 }), q = t.avvia();
    expect(q.level).toBe(0);
    q.applica();
    const [w, h] = t.tela.split('x').map(Number);
    expect(w * h).toBeLessThan(4.2e6);
    // ma se manca poco alla misura giusta si tiene quella esatta
    const u = new Telefono({ js: 3, fissa: 1, punto: 0.5, w: 1440, h: 3120, dpr: 3.5 }), p = u.avvia();
    p.applica();
    expect(u.tela).toBe('1440x3120');
  });
});
