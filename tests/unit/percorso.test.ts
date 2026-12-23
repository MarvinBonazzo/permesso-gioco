import { describe, expect, it } from 'vitest';
import { generateCourse, passaggio, touristBoxes, ownTau, type Box } from '../../src/game/course';
import { LEVELS, LANE_HALF, COURSE_LEN, PLAYER, PORTA } from '../../src/game/levels';
import { Sim, emptyInput } from '../../src/game/sim';

describe('percorso', () => {
  it('lo stesso seme dà la stessa partita', () => {
    const a = generateCourse(42);
    const b = generateCourse(42);
    expect(a.waves.length).toBe(b.waves.length);
    expect(JSON.stringify(a.waves)).toBe(JSON.stringify(b.waves));
    expect(JSON.stringify(generateCourse(43).waves)).not.toBe(JSON.stringify(a.waves));
  });

  it('i livelli coprono 600 m senza buchi e rispettano varchi minimi', () => {
    expect(LEVELS[0].from).toBe(0);
    expect(LEVELS[5].to).toBe(COURSE_LEN);
    for (let i = 1; i < LEVELS.length; i++) expect(LEVELS[i].from).toBe(LEVELS[i - 1].to);
    for (const l of LEVELS) expect(l.minGap).toBe(l.id <= 3 ? 1.0 : 0.85);
  });

  it('i turisti stanno in strada e i livelli hanno tutti almeno un’ondata', () => {
    for (let seed = 1; seed < 20; seed++) {
      const c = generateCourse(seed);
      const per = new Map<number, number>();
      for (const w of c.waves) {
        per.set(w.level, (per.get(w.level) ?? 0) + 1);
        for (const t of w.tourists) {
          expect(Math.abs(t.x)).toBeLessThanOrEqual(LANE_HALF);
        }
      }
      for (const l of LEVELS) expect(per.get(l.id) ?? 0).toBeGreaterThan(5);
      expect(c.laundry.map((l) => l.level)).toEqual([3, 4, 5, 6]);
    }
  });

  it('nessuna fila è mai una parete: da vicino si vede sempre un passaggio più largo del protagonista', () => {
    let file = 0;
    for (let seed = 1; seed <= 60; seed++) {
      for (const w of generateCourse(seed * 7919 + 31).waves) {
        for (const t of w.tourists) {
          for (let tau = PORTA.da; tau > -0.05; tau -= 0.03) {
            file++;
            // un filo di tolleranza: il generatore controlla ogni 0,05 s, qui si guarda anche in mezzo
            if (passaggio(w.tourists, t.sc, tau) < PORTA.min - 0.06) throw new Error(`seme ${seed}, livello ${w.level}, ${w.pattern}: fila chiusa ${tau.toFixed(1)} s prima`);
          }
        }
      }
    }
    expect(file).toBeGreaterThan(10000);
    expect(PORTA.min).toBeGreaterThan(PLAYER.halfFront * 2 + 0.25);
  }, 30000);

  it('sei urti e si perde', () => {
    const c = generateCourse(7);
    const sim = new Sim(c);
    let hits = 0;
    let guard = 0;
    while (sim.state === 'run' && guard++ < 60 * 240) {
      // si butta apposta addosso al turista più vicino
      let best: number | null = null;
      let bd = Infinity;
      for (const t of sim.tourists) {
        const d = t.s - sim.s;
        if (d > 0 && d < bd) { bd = d; best = t.x; }
      }
      sim.step({ ...emptyInput(), target: best });
      for (const e of sim.events) if (e.type === 'hit') hits++;
      sim.events.length = 0;
    }
    expect(sim.state).toBe('lost');
    expect(hits).toBe(6);
    expect(sim.worn).toBe(0);
  });

  it('le scatole d’urto hanno misure sensate', () => {
    const c = generateCourse(11);
    const boxes: Box[] = [];
    for (const w of c.waves) for (const t of w.tourists) {
      const n = touristBoxes(t, ownTau(t, w, 0.5), boxes);
      expect(n).toBeGreaterThan(0);
      for (let i = 0; i < n; i++) expect(boxes[i].hw).toBeLessThan(0.4);
    }
  });
});
