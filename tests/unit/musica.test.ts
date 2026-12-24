import { describe, expect, it } from 'vitest';
import { accordo, ANTRO, aria, CORSE, FUNICULI, leggi, QUADRIGLIA, SANTA_LUCIA, TARANTELLA } from '../../src/audio/musica';

const N = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const scrivi = (c: number[]): string => c.map((n) => (n > 0 ? N[n % 12] + (Math.floor(n / 12) - 1) : n ? '.' : '-')).join(' ');

describe('musica', () => {
  it('legge la notazione ABC: durate, alterazioni in battuta, legature e accordi', () => {
    const b = leggi('"Am"^GAB "E7"c3- | c2G, F z2 |', 'F');
    expect(scrivi(b.canto)).toBe('G#4 A4 B4 C5 - - - - G3 F#4 . .');
    expect(b.tenuta[6]).toBe(72);
    expect(b.accordi).toEqual([accordo('Am'), accordo('E7'), accordo('E7'), accordo('E7')]);
    expect(() => leggi('abc de |')).toThrow(/battuta storta/);
  });
  it('gli accordi: basso, quinta e tre note vicine', () => {
    for (const [n, voci] of [['G', [59, 62, 67]], ['Am', [57, 60, 64]], ['D7', [60, 62, 66]], ['F#7', [58, 64, 66]]] as const) expect(accordo(n)[2], n).toEqual(voci);
  });
  it('la tarantella comincia come quella che conoscono tutti', () => {
    expect(scrivi(TARANTELLA.canto.slice(0, 24))).toBe('E5 - E5 A5 - A5 E5 - E5 E5 - E5 F5 - F5 F5 G5 F5 F5 - E5 E5 F5 E5');
    expect(scrivi(SANTA_LUCIA.canto.slice(0, 12))).toBe('G4 - G4 - - C5 C5 B4 B4 - - -');
  });
  it('l’Inferno ha una musica tutta sua: le note di Grieg, dallo spartito', () => {
    expect(scrivi(ANTRO.canto.slice(0, 32))).toBe('A4 B4 C5 D5 E5 C5 E5 - D#5 B4 D#5 - D5 A#4 D5 - A4 B4 C5 D5 E5 C5 E5 A5 G5 E5 C5 E5 G5 - . .');
    expect(CORSE.filter((c) => c.corsa.brano === ANTRO).map((c) => c.livelli)).toEqual([[13, 15]]);
    expect(new Set(CORSE.map((c) => c.corsa.brano)).size).toBe(CORSE.length);
  });
  it('ogni brano ha battute intere, un accordo ogni mezza battuta e sta nel registro degli strumenti', () => {
    for (const b of [TARANTELLA, FUNICULI, QUADRIGLIA, SANTA_LUCIA, ANTRO]) {
      expect(b.battuta).toBe(b === ANTRO ? 8 : 6);
      expect(b.canto.length % b.battuta).toBe(0);
      expect(b.accordi).toHaveLength(b.canto.length / (b.battuta / 2));
      for (const n of b.canto) if (n > 0) expect(n > 52 && n < 85, String(n)).toBe(true);
    }
  });
  it('ogni livello ha la sua aria; andando avanti si accelera e si sale di tono', () => {
    for (const { livelli, corsa } of CORSE) {
      expect(corsa.a).toBeGreaterThan(corsa.da * 1.6);
      expect(corsa.toni).toHaveLength(livelli[1] - livelli[0] + 1);
      for (let n = livelli[0]; n <= livelli[1]; n++) {
        expect(aria(n).corsa).toBe(corsa);
        if (n > livelli[0]) expect(aria(n).tono).toBeGreaterThan(aria(n - 1).tono);
      }
    }
  });
});
