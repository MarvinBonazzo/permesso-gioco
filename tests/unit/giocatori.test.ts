/** I giocatori finti: gli stessi numeri chiesti nel progetto, su semi mai usati per la messa a punto. */
import { availableParallelism } from 'node:os';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { rolldown } from 'rolldown';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { BotKind, RunResult } from '../../src/game/bots';

let dir = '';
let file = '';
beforeAll(async () => {
  dir = mkdtempSync(join(process.cwd(), '.cache', 'giocatori-'));
  file = join(dir, 'worker.mjs');
  const b = await rolldown({ input: 'tests/unit/gioca.worker.ts', platform: 'node' });
  await b.write({ file, format: 'esm' });
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** Divide n partite fra i thread, lasciando liberi un paio di core. */
async function torneo(kind: BotKind, n: number): Promise<RunResult[]> {
  const k = Math.max(1, Math.min(9, availableParallelism() - 3));
  const parts = Array.from({ length: k }, (_, i) => [Math.floor((n * i) / k), Math.floor((n * (i + 1)) / k)]);
  const out = await Promise.all(
    parts.map(
      ([a, b]) =>
        new Promise<RunResult[]>((ok, ko) => {
          const w = new Worker(file, { workerData: { kind, n: b - a, from: a } });
          w.once('message', ok);
          w.once('error', ko);
        }),
    ),
  );
  return out.flat();
}

describe('giocatori finti', () => {
  it('il perfetto finisce senza urti su 200 semi diversi, in circa due minuti', async () => {
    const r = await torneo('perfetto', 200);
    expect(r.length).toBe(200);
    expect(r.filter((x) => !x.won)).toEqual([]);
    expect(r.reduce((a, x) => a + x.hits, 0)).toBe(0);
    const t = r.reduce((a, x) => a + x.time, 0) / r.length;
    expect(t).toBeGreaterThan(100);
    expect(t).toBeLessThan(135);
  }, 60000);

  it('il medio (280 ms) arriva di solito al livello 3 o 4', async () => {
    const r = await torneo('medio', 200);
    const lv = [0, 0, 0, 0, 0, 0];
    for (const x of r) lv[x.level - 1]++;
    const w = r.filter((x) => x.won).length;
    process.stdout.write(`medio: fine partita per livello ${lv.join(' ')}, vittorie ${w} su ${r.length}\n`);
    expect((lv[2] + lv[3]) / r.length).toBeGreaterThan(0.55);
    expect((lv[0] + lv[1]) / r.length).toBeLessThan(0.2);
    expect(w / r.length).toBeLessThan(0.03);
  }, 60000);

  it('il bravo vince circa una volta su dieci', async () => {
    const r = await torneo('bravo', 400);
    const w = r.filter((x) => x.won).length / r.length;
    process.stdout.write(`bravo: vittorie ${(w * 100).toFixed(1)}% su ${r.length}\n`);
    expect(w).toBeGreaterThan(0.06);
    expect(w).toBeLessThan(0.15);
  }, 60000);
});
