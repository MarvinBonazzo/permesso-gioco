/**
 * I giocatori finti, su semi mai usati per la messa a punto. Per un pezzo il bravo ha perso per colpa sua: puntava dritto
 * alla mossa dopo e tagliava la strada addosso a chi stava ancora passando. Corretto quello, i primi due percorsi li vince
 * sempre (e così chi gioca davvero): il difficile comincia da Ponte Vecchio, e lì i numeri sono quelli qui sotto.
 */
import { availableParallelism } from 'node:os';
import { mkdtempSync, rmSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { rolldown } from 'rolldown';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { BotKind, RunResult } from '../../src/game/bots';
import type { PercorsoId } from '../../src/game/levels';

let dir = '';
let file = '';
beforeAll(async () => {
  mkdirSync(join(process.cwd(), '.cache'), { recursive: true }); // in una copia appena scaricata non c'è
  dir = mkdtempSync(join(process.cwd(), '.cache', 'giocatori-'));
  file = join(dir, 'worker.mjs');
  const b = await rolldown({ input: 'tests/unit/gioca.worker.ts', platform: 'node' });
  await b.write({ file, format: 'esm' });
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** Divide n partite fra i thread, lasciando liberi un paio di core sui PC che ne hanno tanti. */
async function torneo(kind: BotKind, n: number, telefono = false, percorso: PercorsoId = 'duomo'): Promise<RunResult[]> {
  const core = availableParallelism();
  const k = Math.max(1, Math.min(9, core > 6 ? core - 3 : core)); // su GitHub i core sono pochi: si usano tutti
  const parts = Array.from({ length: k }, (_, i) => [Math.floor((n * i) / k), Math.floor((n * (i + 1)) / k)]);
  const out = await Promise.all(
    parts.map(
      ([a, b]) =>
        new Promise<RunResult[]>((ok, ko) => {
          const w = new Worker(file, { workerData: { kind, n: b - a, from: a, telefono, percorso } });
          w.once('message', ok);
          w.once('error', ko);
        }),
    ),
  );
  return out.flat();
}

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

  it.each([['ponte', 12, [0.005, 0.1], [0.03, 0.25]], ['inferno', 15, [0, 0.03], [0, 0.08]]] as const)('percorso %s: si può sempre finire senza urti, ma anche il bravo ci lascia i vestiti', async (percorso, ultimo, pc, tel) => {
    const p = await torneo('perfetto', 300, false, percorso);
    expect(p.length).toBe(300);
    expect(p.filter((x) => !x.won || x.hits)).toEqual([]);
    const b = await torneo('bravo', 400, false, percorso), t = await torneo('bravo', 250, true, percorso);
    const vince = (r: RunResult[]): number => r.filter((x) => x.won).length / r.length;
    const infondo = b.filter((x) => x.level === ultimo).length / b.length;
    process.stdout.write(`${percorso}: bravo ${(vince(b) * 100).toFixed(1)}%, sul telefono ${(vince(t) * 100).toFixed(1)}%, vede l'ultimo livello ${(infondo * 100).toFixed(0)}%, durata ${(p.reduce((a, x) => a + x.time, 0) / p.length).toFixed(0)} s\n`);
    for (const [w, [min, max]] of [[vince(b), pc], [vince(t), tel]] as const) { expect(w).toBeGreaterThanOrEqual(min); expect(w).toBeLessThan(max); }
    // non dev'essere un muro: l'ultimo livello si deve vedere spesso
    expect(infondo).toBeGreaterThan(percorso === 'inferno' ? 0.12 : 0.4);
  }, 240000);
});
