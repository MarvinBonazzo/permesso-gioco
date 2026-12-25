/**
 * I giocatori finti, su semi mai usati per la messa a punto. Per un pezzo il bravo ha perso per colpa sua: puntava dritto
 * alla mossa dopo e tagliava la strada addosso a chi stava ancora passando. Corretto quello, i primi due percorsi li vince
 * sempre (e così chi gioca davvero): il difficile comincia da Ponte Vecchio. Lì però ogni mossa si deve poter leggere:
 * il bravo arriva in fondo, ma prende il quadruplo degli urti che prende agli Uffizi.
 */
import { describe, expect, it } from 'vitest';
import type { BotKind, RunResult } from '../../src/game/bots';
import type { PercorsoId } from '../../src/game/levels';
import { squadra } from './torneo';

const gioca = squadra();
const torneo = (kind: BotKind, n: number, telefono = false, percorso: PercorsoId = 'duomo'): Promise<RunResult[]> => gioca({ kind, telefono, percorso }, n);

describe('giocatori finti', () => {
  it('il perfetto finisce senza urti su 200 semi diversi, in meno di due minuti', async () => {
    const r = await torneo('perfetto', 200);
    expect(r.length).toBe(200);
    expect(r.filter((x) => !x.won)).toEqual([]);
    expect(r.reduce((a, x) => a + x.hits, 0)).toBe(0);
    const t = r.reduce((a, x) => a + x.time, 0) / r.length;
    expect(t).toBeGreaterThan(80);
    expect(t).toBeLessThan(110);
  }, 240000);

  it('il medio (280 ms) arriva di solito al livello 3 o 4', async () => {
    const r = await torneo('medio', 200);
    const lv = [0, 0, 0, 0, 0, 0];
    for (const x of r) lv[x.level - 1]++;
    const w = r.filter((x) => x.won).length;
    process.stdout.write(`medio: fine partita per livello ${lv.join(' ')}, vittorie ${w} su ${r.length}\n`);
    expect((lv[2] + lv[3]) / r.length).toBeGreaterThan(0.55);
    expect((lv[0] + lv[1]) / r.length).toBeLessThan(0.25);
    expect(w / r.length).toBeLessThan(0.03);
  }, 240000);

  // Il percorso d'ingresso e gli Uffizi restano alla portata di chi ha la mano ferma: si comincia a soffrire da Ponte Vecchio.
  it.each([['duomo', false], ['duomo', true], ['signoria', false]] as const)('il bravo sul percorso %s (telefono: %s) ce la fa quasi sempre', async (percorso, telefono) => {
    const r = await torneo('bravo', 120, telefono, percorso);
    expect(r.filter((x) => x.won).length / r.length).toBeGreaterThan(0.9);
  }, 240000);

  it('agli Uffizi si può sempre finire senza urti', async () => {
    const p = await torneo('perfetto', 200, false, 'signoria');
    expect(p.filter((x) => !x.won || x.hits)).toEqual([]);
    expect(p[0].hitsPerLevel.length).toBe(3);
  }, 240000);

  // [urti ogni 100 m sul PC], [sul telefono]: agli Uffizi il bravo ne prende 0,1, con la gente che non si capiva dove andava ne prendeva 1,2
  it.each([['ponte', [0.3, 0.6], [0.2, 0.5]], ['inferno', [0.42, 0.8], [0.32, 0.7]]] as const)('percorso %s: si può sempre finire senza urti, ma anche il bravo ci lascia i vestiti', async (percorso, pc, tel) => {
    const p = await torneo('perfetto', 300, false, percorso);
    expect(p.length).toBe(300);
    expect(p.filter((x) => !x.won || x.hits)).toEqual([]);
    const b = await torneo('bravo', 400, false, percorso), t = await torneo('bravo', 250, true, percorso);
    const vince = (r: RunResult[]): number => r.filter((x) => x.won).length / r.length;
    const urti = (r: RunResult[]): number => (100 * r.reduce((a, x) => a + x.hits, 0)) / r.reduce((a, x) => a + x.s, 0);
    process.stdout.write(`${percorso}: bravo ${urti(b).toFixed(2)} urti ogni 100 m e vince ${(vince(b) * 100).toFixed(1)}%, sul telefono ${urti(t).toFixed(2)} e ${(vince(t) * 100).toFixed(1)}%, durata ${(p.reduce((a, x) => a + x.time, 0) / p.length).toFixed(0)} s\n`);
    for (const [u, [min, max]] of [[urti(b), pc], [urti(t), tel]] as const) { expect(u).toBeGreaterThan(min); expect(u).toBeLessThan(max); }
    // chi legge bene la strada arriva in fondo quasi sempre: quello che cambia è con quanti vestiti
    expect(vince(b)).toBeGreaterThan(0.85);
  }, 240000);
});
