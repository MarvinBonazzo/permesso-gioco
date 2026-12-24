import { afterEach, describe, expect, it, vi } from 'vitest';
import { load, primato, sbloccati, store } from '../../src/save';

/** la memoria del browser, finta */
function memoria(dentro: Record<string, string> = {}): Record<string, string> {
  vi.stubGlobal('localStorage', { getItem: (k: string) => dentro[k] ?? null, setItem: (k: string, v: string) => { dentro[k] = v; } });
  return dentro;
}
afterEach(() => vi.unstubAllGlobals());

describe('memoria delle partite', () => {
  it('chi comincia ha un percorso solo; gli altri si aprono arrivando in fondo al primo', () => {
    memoria();
    const s = load();
    expect(sbloccati(s)).toBe(false);
    const p = primato(s, 'duomo');
    p.games = 12;
    p.reached = 6;
    p.bestMeters = 590;
    expect(sbloccati(s), 'non basta arrivarci vicino').toBe(false);
    p.wins = 1;
    expect(sbloccati(s)).toBe(true);
    store(s);
    expect(sbloccati(load()), 'resta così anche domani').toBe(true);
  });
  it('chi era già arrivato in fondo prima di questa versione ha tutto aperto', () => {
    memoria({ 'permesso.v1': JSON.stringify({ bestPoints: 30000, wins: 2, games: 40, reached: 6, muted: true, percorso: 'ponte', regole: 2, altri: {} }) });
    expect(sbloccati(load())).toBe(true);
    memoria({ 'permesso.v1': JSON.stringify({ wins: 0, games: 9, regole: 2, altri: { signoria: { bestPoints: 1, bestWorn: 1, bestMeters: 500, wins: 1, games: 3, reached: 9 } } }) });
    expect(sbloccati(load()), 'ha già vinto quello più difficile').toBe(true);
  });
  it('memoria rovinata o vietata: si gioca lo stesso, dal primo percorso', () => {
    memoria({ 'permesso.v1': '{non è json' });
    expect(load()).toMatchObject({ wins: 0, percorso: 'duomo' });
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('vietato'); }, setItem: () => { throw new Error('vietato'); } });
    const s = load();
    expect(() => store(s)).not.toThrow();
    expect(sbloccati(s)).toBe(false);
  });
});
