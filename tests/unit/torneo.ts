/** Tante partite insieme, divise fra i core del computer. */
import { availableParallelism } from 'node:os';
import { mkdtempSync, rmSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { rolldown } from 'rolldown';
import { afterAll, beforeAll } from 'vitest';

/** Prepara i thread per le prove di un file. Quello che torna gioca `n` partite di seguito, lasciando liberi un paio di core sui PC che ne hanno tanti. */
export function squadra(): <T>(che: Record<string, unknown>, n: number) => Promise<T[]> {
  let dir = '', file = '';
  beforeAll(async () => {
    mkdirSync(join(process.cwd(), '.cache'), { recursive: true }); // in una copia appena scaricata non c'è
    dir = mkdtempSync(join(process.cwd(), '.cache', 'giocatori-'));
    file = join(dir, 'worker.mjs');
    const b = await rolldown({ input: 'tests/unit/gioca.worker.ts', platform: 'node' });
    await b.write({ file, format: 'esm' });
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  return async <T>(che: Record<string, unknown>, n: number): Promise<T[]> => {
    const core = availableParallelism();
    const k = Math.min(n, Math.max(1, Math.min(9, core > 6 ? core - 3 : core))); // su GitHub i core sono pochi: si usano tutti
    const parts = Array.from({ length: k }, (_, i) => [Math.floor((n * i) / k), Math.floor((n * (i + 1)) / k)]);
    const out = await Promise.all(parts.map(([a, b]) => new Promise<T[]>((ok, ko) => {
      const w = new Worker(file, { workerData: { ...che, n: b - a, from: a } });
      w.once('message', ok);
      w.once('error', ko);
    })));
    return out.flat();
  };
}
