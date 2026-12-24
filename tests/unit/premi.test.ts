import { afterAll, describe, expect, it } from 'vitest';
import { makeBot } from '../../src/game/bots';
import { generateCourse, usaPercorso } from '../../src/game/course';
import { COURSE_LEN, LANE_HALF, LODI, PERCORSI, PUNTI, SCARTO } from '../../src/game/levels';
import { TESTI } from '../../src/text/testi';
import { Sim, type Input, type Premio } from '../../src/game/sim';

/** gioca una partita intera e raccoglie i premi */
function gioca(seme: number, guida: (sim: Sim) => Input, prima?: (sim: Sim) => void): { sim: Sim; premi: Premio[]; punti: number } {
  const sim = new Sim(generateCourse(seme)), premi: Premio[] = [];
  let punti = 0;
  prima?.(sim);
  while (sim.state === 'run' && sim.t < 300) {
    sim.step(guida(sim));
    for (const e of sim.events) if (e.type === 'premio') { premi.push(e.che); punti += e.punti / e.grado; }
    sim.events.length = 0;
  }
  return { sim, premi, punti };
}

describe('modi di fare punti', () => {
  afterAll(() => usaPercorso('duomo'));

  it.each(PERCORSI.map((p) => p.id))('fiorini: a gruppi di tre, in strada, e presi valgono: %s', (id) => {
    usaPercorso(id);
    for (let seme = 1; seme <= 12; seme++) {
      const f = generateCourse(seme).fiorini;
      expect(f.length % 3).toBe(0);
      expect(f.length).toBeGreaterThanOrEqual(6);
      for (const [i, m] of f.entries()) {
        expect(Math.abs(m.x)).toBeLessThanOrEqual(LANE_HALF - 0.4);
        expect(m.s).toBeGreaterThan(0);
        expect(m.s).toBeLessThan(COURSE_LEN);
        if (i) expect(m.s).toBeGreaterThan(f[i - 1].s);
      }
      expect(generateCourse(seme).fiorini).toEqual(f); // stesso seme, stessi fiorini
    }
  });

  it('chi li va a prendere li prende: tre di fila fanno il tris', () => {
    usaPercorso('duomo');
    let gruppi = 0, presi = 0;
    for (let seme = 1; seme <= 10; seme++) {
      const c = generateCourse(seme), bot = makeBot('perfetto', c, seme), f = c.fiorini.slice(0, 3);
      const { sim, premi, punti } = gioca(seme, (s) => (s.s > f[0].s - 8 && s.s < f[2].s ? { target: f[0].x, dir: 0 } : bot.think(s)));
      gruppi++;
      if (premi.includes('tris')) presi++;
      expect(premi.filter((p) => p === 'fiorino').length).toBe(sim.presi.size);
      expect(punti).toBe(premi.reduce((t, p) => t + PUNTI[p], 0));
    }
    expect(presi / gruppi).toBeGreaterThan(0.75);
  });

  it('chi non si fa mai toccare prende il premio di ogni livello e quello dell’arrivo', () => {
    usaPercorso('duomo');
    let infilate = 0, dribbling = 0;
    for (let seme = 1; seme <= 8; seme++) {
      const bot = makeBot('perfetto', generateCourse(seme), seme), { sim, premi } = gioca(seme, (s) => bot.think(s));
      expect(sim.state).toBe('won');
      expect(sim.hits).toBe(0);
      expect(premi.filter((p) => p === 'pulito')).toHaveLength(6);
      expect(premi.filter((p) => p === 'intatto')).toHaveLength(1);
      infilate += sim.premi.infilata;
      dribbling += sim.premi.calciante;
    }
    // non capitano in ogni partita, ma capitano
    expect(infilate).toBeGreaterThan(0);
    expect(dribbling).toBeGreaterThan(0);
  });

  it('i panni presi da vestito valgono come un vestito in più, da svestito lo rendono', () => {
    usaPercorso('duomo');
    for (const addosso of [6, 4]) {
      const c = generateCourse(9), panno = c.laundry[0], sim = new Sim(c);
      sim.worn = addosso;
      sim.s = panno.s - 0.6;
      sim.x = panno.x;
      const prima = sim.points;
      const visti: string[] = [];
      for (let i = 0; i < 60 && sim.state === 'run'; i++) {
        sim.step({ target: panno.x, dir: 0 });
        for (const e of sim.events) visti.push(e.type === 'premio' ? e.che : e.type);
        sim.events.length = 0;
      }
      expect(visti).toContain('laundry');
      expect(visti.includes('pieno')).toBe(addosso === 6);
      if (addosso === 4) expect(sim.worn).toBeGreaterThanOrEqual(4);
      expect(sim.points - prima).toBeGreaterThanOrEqual(addosso === 6 ? PUNTI.pieno : PUNTI.panni);
    }
    expect(PUNTI.pieno).toBe(PUNTI.vestito);
  });

  it('le lodi: una dopo l’altra sempre più grosse, e un urto fa ripartire da capo', () => {
    usaPercorso('duomo');
    const c = generateCourse(4), sim = new Sim(c), bot = makeBot('perfetto', c, 4), gradi: number[] = [];
    let colpito = false;
    while (sim.state === 'run') {
      // a metà strada ci si butta addosso a qualcuno
      sim.step(sim.s > 300 && !colpito ? { target: (sim.tourists.find((q) => q.tau > 0)?.x ?? 0), dir: 0 } : bot.think(sim));
      for (const e of sim.events) {
        if (e.type === 'hit') { colpito = true; expect(sim.filotto).toBe(0); }
        if (e.type === 'premio' && e.che === 'bravo') { gradi.push(e.grado); expect(e.punti).toBe(PUNTI.bravo * e.grado); }
      }
      sim.events.length = 0;
    }
    expect(colpito).toBe(true);
    const daCapo = gradi.lastIndexOf(1);
    expect(daCapo, 'dopo l’urto si ricomincia da Bravo!').toBeGreaterThan(0);
    for (const l of [gradi.slice(0, daCapo), gradi.slice(daCapo)]) expect(l).toEqual(l.map((_, i) => Math.min(i + 1, LODI.length)));
    expect(TESTI.lodi.length).toBe(LODI.length);
  });

  it('dribbling: solo se restando dov’eri ti prendeva, e mai due appiccicati', () => {
    usaPercorso('duomo');
    let quanti = 0;
    for (let seme = 1; seme <= 6; seme++) {
      const c = generateCourse(seme), sim = new Sim(c), bot = makeBot('perfetto', c, seme), dove: number[] = [];
      let ultimo = -9;
      while (sim.state === 'run') {
        sim.step(bot.think(sim));
        dove.push(sim.x);
        for (const e of sim.events) if (e.type === 'premio' && e.che === 'scarto') {
          quanti++;
          expect(sim.t - ultimo).toBeGreaterThan(SCARTO.ogni);
          ultimo = sim.t;
          const poco = dove.slice(-110);
          expect(Math.max(...poco) - Math.min(...poco), 'si è spostato davvero').toBeGreaterThan(0.12);
        }
        sim.events.length = 0;
      }
    }
    expect(quanti / 6).toBeGreaterThan(4);
  });
});
