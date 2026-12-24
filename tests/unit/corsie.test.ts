import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { generateCourse, touristBoxes, touristX, usaPercorso, type Box } from '../../src/game/course';
import { leggiCorsie, nuoveCorsie } from '../../src/game/corsie';
import { CORSIE, GUIDA, PERCORSI, PLAYER } from '../../src/game/levels';
import { Sim } from '../../src/game/sim';

describe.each(PERCORSI.map((p) => [p.id] as const))('corsie a terra, percorso %s', (id) => {
  beforeAll(() => usaPercorso(id));
  afterAll(() => usaPercorso('duomo'));

  it('all’incontro ognuno sta in mezzo alla sua corsia, anche chi si è appena spostato', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const c = generateCourse(seed * 7919 + 31);
      for (const w of c.waves) {
        expect(CORSIE).toContain(w.golden);
        for (const t of w.tourists) for (const tau of [6, 0.1, 0, -0.1]) {
          // prima di spostarsi sta in mezzo a un'altra corsia, o alla vetrina sul marciapiede
          const x = touristX(t, tau), fuori = Math.min(...CORSIE.map((q) => Math.abs(q - x)));
          if (tau === 6 && (t.vetrina || t.onda)) continue;
          expect(fuori, `seme ${seed}, ${w.pattern} a ${w.sc.toFixed(0)} m, ${tau} s prima`).toBeLessThan(1e-6);
        }
      }
      for (const f of c.fiorini) expect(CORSIE).toContain(f.x);
      for (const l of c.laundry) expect(CORSIE).toContain(l.x);
    }
  }, 90_000);

  it('chi corre in mezzo a una corsia libera non tocca chi sta in quelle accanto', () => {
    const scatole: Box[] = [];
    for (let seed = 1; seed <= 40; seed++) for (const w of generateCourse(seed * 7919 + 31).waves) for (const t of w.tourists) {
      // il bastone da selfie si allunga apposta nella corsia accanto
      const n = touristBoxes(t, 0, scatole);
      for (let b = 0; b < (t.sweep ? 1 : n); b++) for (const x of CORSIE) {
        const q = scatole[b], aria = Math.abs(q.x - x) - q.hw - PLAYER.halfFront;
        // o ce l'ha proprio davanti, o fra i due resta aria che si vede
        if (aria > 0) expect(aria, `seme ${seed}, ${w.pattern}, ${t.kind}`).toBeGreaterThan(0.2);
        else expect(Math.abs(q.x - x)).toBeLessThan(0.4);
      }
    }
  }, 90_000);

  // la scia si vede solo all'inizio del primo percorso: dove le mosse arrivano all'ultimo, da sola non basterebbe
  it.runIf(id === 'duomo' || id === 'signoria')('la scia non inganna: chi segue solo quella arriva in fondo, quasi sempre senza urti', () => {
    const N = 24;
    let urti = 0;
    for (let seed = 1; seed <= N; seed++) {
      const sim = new Sim(generateCourse(seed * 104729 + 7)), g = nuoveCorsie();
      let x = 0;
      while (sim.state === 'run') {
        leggiCorsie(sim, g);
        if (g.fra < GUIDA.anticipo && g.buona >= 0) x = CORSIE[g.buona];
        sim.step({ target: x, dir: 0 });
        sim.events.length = 0;
      }
      expect(sim.state, `seme ${seed}`).toBe('won');
      urti += sim.hits;
    }
    expect(urti / N).toBeLessThan(0.8);
  }, 90_000);
});
