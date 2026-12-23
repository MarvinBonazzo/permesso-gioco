/** Statistiche dei giocatori finti: node scripts/bilancia.ts [partite] */
import { generateCourse } from '../src/game/course';
import { Sim } from '../src/game/sim';
import { makeBot, playOut, type BotKind } from '../src/game/bots';

const n = Number(process.argv[2] ?? 100);
const t0 = Date.now();
let retries = 0;
let waves = 0;
const out: Record<string, { won: number; levels: number[]; per: number[]; hits: number; nears: number; time: number; s: number[] }> = {};
for (let seed = 1; seed <= n; seed++) {
  const c = generateCourse(seed * 9973);
  retries += c.retries;
  waves += c.waves.length;
  for (const kind of ['perfetto', 'medio', 'bravo'] as BotKind[]) {
    const r = playOut(new Sim(c), makeBot(kind, c, seed));
    const o = (out[kind] ??= { won: 0, levels: [0, 0, 0, 0, 0, 0], per: [0, 0, 0, 0, 0, 0], hits: 0, nears: 0, time: 0, s: [] });
    if (r.won) o.won++;
    else o.levels[r.level - 1]++;
    r.hitsPerLevel.forEach((h, i) => (o.per[i] += h));
    o.hits += r.hits;
    o.nears += r.nears;
    o.time += r.time;
    o.s.push(r.s);
  }
}
console.log(`partite ${n}, ondate medie ${(waves / n).toFixed(1)}, rifatte ${(retries / n).toFixed(1)} a partita, ${Date.now() - t0} ms`);
for (const k in out) {
  const o = out[k];
  o.s.sort((a, b) => a - b);
  console.log(k.padEnd(9), `vinte ${((o.won / n) * 100).toFixed(1)}%`, 'perse nel livello', o.levels.join(' '), '| urti/livello', o.per.map((x) => (x / n).toFixed(2)).join(' '),
    `| pelo ${(o.nears / n).toFixed(1)} | mediana ${o.s[n >> 1].toFixed(0)} m | durata ${(o.time / n).toFixed(0)} s`);
}
