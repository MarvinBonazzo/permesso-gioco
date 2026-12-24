/** Gli urti devono essere quelli che si vedono: chi a occhio l'ha schivato non deve perdere un vestito. */
import { describe, expect, it } from 'vitest';
import { generateCourse, type TouristDef } from '../../src/game/course';
import { PLAYER, TELEFONO } from '../../src/game/levels';
import { Sim } from '../../src/game/sim';

/** Un turista solo, fermo in mezzo alla strada; `dove(ds)` dice di quanto stargli di lato quando mancano ds metri. */
function passa(dove: (ds: number, contatto: number) => number, grazia?: number): Sim {
  const c = generateCourse(3), w = c.waves[0], t: TouristDef = { ...w.tourists[0], x: 0, hw: 0.35, moves: [], w: 0, stop: 60, sc: w.sc };
  for (const k of ['sweep', 'giro', 'onda', 'trolley', 'masso', 'fuoco', 'cosa', 'cane'] as const) delete t[k];
  c.waves = [{ ...w, tourists: [t] }];
  c.laundry = [];
  const sim = new Sim(c, grazia === undefined ? {} : { grazia });
  while (sim.state === 'run' && sim.s < t.sc + 3) sim.step({ target: dove(t.sc - sim.s, t.hw + PLAYER.halfFront), dir: 0 });
  return sim;
}

describe('urti onesti', () => {
  it('andargli addosso è un urto', () => {
    expect(passa(() => 0).hits).toBe(1);
    expect(passa((_, contatto) => contatto - 0.12).hits).toBe(1);
  });
  it('sfiorarsi i vestiti non è un urto, ma un pelo sì', () => {
    const s = passa((_, contatto) => contatto - PLAYER.grazia + 0.01);
    expect(s.hits).toBe(0);
    expect(s.nears).toBe(1);
  });
  it('sul telefono, dove il pollice è meno preciso, si perdona di più', () => {
    const lato = (_: number, contatto: number): number => contatto - TELEFONO.grazia + 0.01;
    expect(passa(lato).hits).toBe(1);
    expect(passa(lato, TELEFONO.grazia).hits).toBe(0);
  });
  it('chi si è appena superato non si urta più rientrando in corsia', () => {
    expect(passa((ds, contatto) => (ds > -0.12 ? contatto + 0.05 : 0)).hits).toBe(0);
  });
});
