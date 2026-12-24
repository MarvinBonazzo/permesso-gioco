import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { generateCourse, usaPercorso } from '../../src/game/course';
import { leggiCorsie, nuoveCorsie } from '../../src/game/corsie';
import { CORSIE, LANE_HALF, LEVELS, PERCORSI } from '../../src/game/levels';
import { Sim } from '../../src/game/sim';

describe.each(PERCORSI.map((p) => [p.id] as const))('corsie a terra, percorso %s', (id) => {
  beforeAll(() => usaPercorso(id));
  afterAll(() => usaPercorso('duomo'));

  it('ogni varco si apre in mezzo a una corsia, e i fiorini ci stanno al centro', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const c = generateCourse(seed * 7919 + 31);
      for (const w of c.waves) {
        // nelle corsie di bordo un varco grande si appoggia al muro: al più si scosta di quel tanto
        const scarto = Math.min(...CORSIE.map((x) => Math.abs(x - w.golden)));
        expect(scarto, `seme ${seed}, ${w.pattern} a ${w.sc.toFixed(0)} m`).toBeLessThanOrEqual(Math.max(0, 2 - (LANE_HALF - w.gap / 2)) + 1e-6);
      }
      for (const f of c.fiorini) expect(CORSIE).toContain(Math.abs(f.x) === 0 ? 0 : f.x);
    }
  });

  it('la scia non inganna: chi segue solo quella arriva in fondo, quasi sempre senza urti', () => {
    const N = 24;
    let urti = 0;
    for (let seed = 1; seed <= N; seed++) {
      const sim = new Sim(generateCourse(seed * 104729 + 7)), g = nuoveCorsie();
      let x = 0;
      while (sim.state === 'run') {
        leggiCorsie(sim, g);
        if (g.fra < sim.level.guida && g.buona >= 0) x = CORSIE[g.buona];
        sim.step({ target: x, dir: 0 });
        sim.events.length = 0;
      }
      expect(sim.state, `seme ${seed}`).toBe('won');
      urti += sim.hits;
    }
    expect(urti / N).toBeLessThan(0.8);
  }, 30_000);

  it('più si va avanti, più tardi compare', () => {
    expect(LEVELS[LEVELS.length - 1].guida).toBeLessThan(LEVELS[0].guida);
    for (const l of LEVELS) expect(l.guida).toBeGreaterThan(1);
  });
});
