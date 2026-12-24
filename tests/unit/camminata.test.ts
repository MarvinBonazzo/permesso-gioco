import { describe, expect, it } from 'vitest';
import { heroPose, IN_MUTANDE } from '../../src/render/anim';
import { B, defaultRest, lastBonePoint, NB, Pose, solve } from '../../src/render/rig';

const rest = defaultRest(), fuori = new Float32Array(NB * 12);
const fasi = Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2);
const posa = (ph: number, lost: number): Pose => {
  const p = new Pose();
  heroPose(p, rest, { ph, t: ph, lost, vx: 0, bump: -1, bumpSide: 1 });
  return p;
};
/** tutto il corpo tranne la bocca, che si apre dallo stupore */
const corpo = (p: Pose): number[] => [...p.d].filter((_, i) => Math.floor(i / 9) !== B.mouth);

describe('camminata del protagonista', () => {
  it('è sempre la stessa, vestito o a petto nudo', () => {
    for (const ph of fasi) {
      const vestito = corpo(posa(ph, 0));
      for (let lost = 1; lost < IN_MUTANDE; lost++) expect(corpo(posa(ph, lost)), `${lost} vestiti persi`).toEqual(vestito);
    }
  });
  it('in mutande si copre il sedere con tutte e due le mani, a ogni passo', () => {
    const q = { x: 0, y: 0, z: 0 }, mano = (ph: number, b: number, h: number, lato: number): number => {
      const p = posa(ph, IN_MUTANDE);
      solve(p, rest, 0, 0, 0, 0, 1, fuori, 0);
      lastBonePoint(h, 0, -0.012, 0, q);
      const m = { ...q };
      // il punto da coprire, che si muove coi fianchi
      lastBonePoint(b, lato * 0.08, -0.012, -0.182, q);
      return Math.hypot(m.x - q.x, m.y - q.y, m.z - q.z);
    };
    for (const ph of fasi) {
      expect(mano(ph, B.hips, B.handL, 1), `sinistra, passo ${ph.toFixed(1)}`).toBeLessThan(0.06);
      expect(mano(ph, B.hips, B.handR, -1), `destra, passo ${ph.toFixed(1)}`).toBeLessThan(0.06);
    }
  });
});
