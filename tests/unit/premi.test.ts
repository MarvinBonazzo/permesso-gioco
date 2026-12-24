import { afterAll, describe, expect, it } from 'vitest';
import { makeBot } from '../../src/game/bots';
import { generateCourse, usaPercorso } from '../../src/game/course';
import { COURSE_LEN, LANE_HALF, PERCORSI, PUNTI } from '../../src/game/levels';
import { Sim, type Input, type Premio } from '../../src/game/sim';

/** gioca una partita intera e raccoglie i premi */
function gioca(seme: number, guida: (sim: Sim) => Input, prima?: (sim: Sim) => void): { sim: Sim; premi: Premio[]; punti: number } {
  const sim = new Sim(generateCourse(seme)), premi: Premio[] = [];
  let punti = 0;
  prima?.(sim);
  while (sim.state === 'run' && sim.t < 300) {
    sim.step(guida(sim));
    for (const e of sim.events) if (e.type === 'premio') { premi.push(e.che); punti += e.punti; }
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
});
