import { generateCourse } from '../../src/game/course';
import { Sim } from '../../src/game/sim';
import { makeBot, playOut, type BotKind, type RunResult } from '../../src/game/bots';

/** Gioca le partite [from, from+n): semi tutti diversi fra loro e da quelli usati per regolare i numeri. */
export function partite(kind: BotKind, n: number, from = 0): RunResult[] {
  const out: RunResult[] = [];
  for (let i = from + 1; i <= from + n; i++) {
    const c = generateCourse(i * 7919 + 31);
    out.push(playOut(new Sim(c), makeBot(kind, c, i)));
  }
  return out;
}
