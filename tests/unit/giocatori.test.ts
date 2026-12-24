/**
 * I giocatori finti, su semi mai usati per la messa a punto. All'inizio il bravo doveva vincere una volta su
 * dieci: a giocarlo davvero era troppo facile, e lo era ancora a tre su cento. Adesso è una o due su cento.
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

  it('il bravo vince di rado: è più dura della prima versione (dieci su cento)', async () => {
    const r = await torneo('bravo', 400);
    const w = r.filter((x) => x.won).length / r.length;
    process.stdout.write(`bravo: vittorie ${(w * 100).toFixed(1)}% su ${r.length}\n`);
    expect(w).toBeGreaterThan(0.002);
    expect(w).toBeLessThan(0.045);
  }, 240000);

  it('sul telefono lo stesso giocatore se la cava meglio, ma non è una passeggiata', async () => {
    const r = await torneo('bravo', 400, true);
    const w = r.filter((x) => x.won).length / r.length;
    process.stdout.write(`bravo sul telefono: vittorie ${(w * 100).toFixed(1)}% su ${r.length}\n`);
    expect(w).toBeGreaterThan(0.02);
    expect(w).toBeLessThan(0.25);
  }, 240000);

  it.each([['signoria', 3, 9], ['ponte', 3, 12]] as const)('percorso %s: si può sempre finire senza urti, ma il bravo ci riesce ancora più di rado', async (percorso, livelli, ultimo) => {
    const [p, b] = [await torneo('perfetto', 200, false, percorso), await torneo('bravo', 400, false, percorso)];
    expect(p.filter((x) => !x.won || x.hits)).toEqual([]);
    expect(p[0].hitsPerLevel.length).toBe(livelli);
    const w = b.filter((x) => x.won).length / b.length;
    process.stdout.write(`${percorso}: bravo ${(w * 100).toFixed(1)}% su ${b.length}, durata ${(p.reduce((a, x) => a + x.time, 0) / p.length).toFixed(0)} s\n`);
    // le vittorie si contano sulle dita: per sapere che non è un muro si guarda quanti vedono l'ultimo livello
    expect(b.filter((x) => x.level === ultimo).length / b.length).toBeGreaterThan(0.04);
    expect(w).toBeLessThan(0.035);
  }, 240000);

  it('il percorso segreto è quasi impossibile, ma un passaggio c’è sempre', async () => {
    const [p, b] = [await torneo('perfetto', 300, false, 'inferno'), await torneo('bravo', 400, false, 'inferno')];
    expect(p.length).toBe(300);
    expect(p.filter((x) => !x.won || x.hits)).toEqual([]);
    const w = b.filter((x) => x.won).length / b.length, oltre = b.filter((x) => x.level > 13).length / b.length;
    process.stdout.write(`inferno: bravo ${(w * 100).toFixed(1)}% su ${b.length}, oltre il primo livello ${(oltre * 100).toFixed(0)}%\n`);
    expect(w).toBeLessThan(0.006);
    expect(oltre, 'il secondo livello almeno si deve vedere').toBeGreaterThan(0.4);
  }, 240000);
});
