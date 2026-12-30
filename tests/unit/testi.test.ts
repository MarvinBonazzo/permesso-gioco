/** Le battute: tante, corte, tutte diverse, e ogni personaggio ha le sue. */
import { describe, expect, it } from 'vitest';
import { KINDS } from '../../src/game/course';
import { PERCORSI } from '../../src/game/levels';
import { ASPETTI } from '../../src/render/aspetti';
import { creditiInglesi, RIGHE } from '../../src/text/crediti';
import { EN } from '../../src/text/inglese';
import { IT, type Testi } from '../../src/text/testi';
import CREDITS from '../../CREDITS.md?raw';

for (const [lingua, TESTI] of [['italiano', IT], ['inglese', EN]] as [string, Testi][]) {
  const liste: Record<string, readonly string[]> = {
    ...Object.fromEntries(TESTI.urti.map((l, i) => [`urti ${i}`, l])),
    ...Object.fromEntries(Object.entries(TESTI.colpa).map(([k, l]) => [`colpa ${k}`, l])),
    ...Object.fromEntries(Object.entries(TESTI.corsaLuogo).map(([k, l]) => [`luogo ${k}`, l])),
  };
  for (const k of ['bruciato', 'gelato', 'panni', 'panniPieni', 'corsa', 'corsaInferno', 'corsaGhiaccio', 'corsaQuasi', 'corsaSvestito', 'corsaMutande', 'dribbling', 'bravate', 'ricco', 'dietrofront', 'odorino', 'sconfittaBattute', 'sconfittaInferno', 'vittoria', 'vittoriaInferno'] as const) liste[k] = TESTI[k];
  const tutte = Object.values(liste).flat();

  describe(`battute in ${lingua}`, () => {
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
}

describe('le due lingue', () => {
  /** ogni testo col suo indirizzo: `classifica.errori.corto`, `urti.0.3`… */
  const testi = (o: unknown, via = ''): [string, string][] => (typeof o === 'string' ? [[via, o]] : typeof o === 'object' && o ? Object.entries(o).flatMap(([k, v]) => testi(v, via ? `${via}.${k}` : k)) : []);
  const it_ = testi(IT), en = new Map(testi(EN));
  it('in inglese c’è tutto quello che c’è in italiano', () => {
    expect(it_.filter(([k]) => !en.has(k)).map(([k]) => k)).toEqual([]);
    expect([...en.keys()].filter((k) => !it_.some(([q]) => q === k))).toEqual([]);
    expect(it_.filter(([k, t]) => t && !en.get(k)).map(([k]) => k)).toEqual([]);
  });
  it('e nessuna frase è rimasta in italiano', () => {
    const uguali = it_.filter(([k, t]) => en.get(k) === t && / /.test(t)).map(([, t]) => t);
    expect([...new Set(uguali)].sort()).toEqual(['Lungarno degli Uffizi', 'Piazza della Signoria', 'Piazzale degli Uffizi', 'Ponte Vecchio', 'Via de’ Servi']);
  });
  it('i numeri si leggono come si usa', () => {
    expect([IT.classifica.posto(3, 120), EN.classifica.posto(3, 1120)]).toEqual(['3° su 120', '3rd of 1,120']);
    expect([1, 2, 4, 11, 12, 13, 21, 22, 111].map(EN.classifica.ordinale)).toEqual(['1st', '2nd', '4th', '11th', '12th', '13th', '21st', '22nd', '111th']);
    expect([IT.infinita.traguardo(1000), EN.infinita.traguardo(1000)]).toEqual(['1.000 metri!', '1,000 meters!']);
    expect(EN.condivisione(true, 0, EN.titoliInferno[6], '9', '')).toBe('I made it to the lampredotto! Step aside, Dante! 9 points. Permesso!');
  });
  it('i crediti hanno in inglese ogni riga che non è una fotografia', () => {
    const mie = CREDITS.split(/\r?\n/).filter((r) => r.trim() && !/^# |^- \[/.test(r));
    expect(mie.filter((r) => !RIGHE.some(([it]) => it === r))).toEqual([]);
    expect(creditiInglesi(CREDITS)).toContain('## Photographs of Florence');
  });
});
