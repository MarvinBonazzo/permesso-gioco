/** Le battute: tante, corte, tutte diverse, e ogni personaggio ha le sue. */
import { describe, expect, it } from 'vitest';
import { KINDS } from '../../src/game/course';
import { PERCORSI } from '../../src/game/levels';
import { ASPETTI } from '../../src/render/aspetti';
import { TESTI } from '../../src/text/testi';

const liste: Record<string, readonly string[]> = {
  ...Object.fromEntries(TESTI.urti.map((l, i) => [`urti ${i}`, l])),
  ...Object.fromEntries(Object.entries(TESTI.colpa).map(([k, l]) => [`colpa ${k}`, l])),
  ...Object.fromEntries(Object.entries(TESTI.corsaLuogo).map(([k, l]) => [`luogo ${k}`, l])),
};
for (const k of ['bruciato', 'gelato', 'panni', 'panniPieni', 'corsa', 'corsaInferno', 'corsaGhiaccio', 'corsaQuasi', 'corsaSvestito', 'corsaMutande', 'dribbling', 'bravate', 'ricco', 'dietrofront', 'odorino', 'sconfittaBattute', 'sconfittaInferno', 'vittoria', 'vittoriaInferno'] as const) liste[k] = TESTI[k];
const tutte = Object.values(liste).flat();

describe('battute', () => {
  it('sono tante, e nella stessa lista non ce n’è di doppie', () => {
    expect(new Set(tutte).size).toBeGreaterThan(300);
    for (const [k, l] of Object.entries(liste)) expect(new Set(l).size, k).toBe(l.length);
  });
  it('si leggono al volo: corte, e con l’apostrofo giusto', () => {
    for (const t of tutte) {
      expect(t.length, t).toBeLessThanOrEqual(48);
      expect(t, t).not.toMatch(/['"]|\s$|^\s|  /);
    }
  });
  it('chi urta si piglia la sua, chiunque sia', () => {
    const cose = ['piccioni', 'tombino', 'bassotto', 'botte', 'cerbero', 'arca', 'masso', 'trenino', 'trecarte', 'insegna'];
    expect(Object.keys(TESTI.colpa).filter((k) => !cose.includes(k) && !(KINDS as readonly string[]).includes(k) && !(ASPETTI as readonly string[]).includes(k))).toEqual([]);
    expect([...KINDS, ...ASPETTI, ...cose].filter((k) => !TESTI.colpa[k]?.length)).toEqual([]);
  });
  it('ogni posto di Firenze ha le sue', () => {
    for (const p of PERCORSI) if (!p.segreto) for (const l of p.livelli) expect(TESTI.corsaLuogo[l.place.split('-')[0]]?.length, l.place).toBeGreaterThan(3);
  });
});
