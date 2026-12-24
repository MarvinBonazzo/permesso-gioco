import { generaTappa, generateCourse, usaPercorso, usaTappa } from '../../src/game/course';
import { PUNTI, TELEFONO, type PercorsoId } from '../../src/game/levels';
import { Sim } from '../../src/game/sim';
import { HumanBot, SKILLS, makeBot, playOut, type BotKind, type HumanSkill, type RunResult } from '../../src/game/bots';

/** Lo stesso giocatore sul telefono: il gioco scorre più piano, quindi per lui i suoi riflessi valgono di più. */
function sulTelefono(s: HumanSkill): HumanSkill {
  const k = TELEFONO.tempo;
  return { ...s, reaction: s.reaction * k, tick: s.tick * k, look: s.look * k, lat: s.lat / k, lapseEvery: s.lapseEvery * k, lapseTime: s.lapseTime * k };
}

/** Gioca le partite [from, from+n): semi tutti diversi fra loro e da quelli usati per regolare i numeri. */
export function partite(kind: BotKind, n: number, from = 0, telefono = false, percorso: PercorsoId = 'duomo'): RunResult[] {
  usaPercorso(percorso);
  const out: RunResult[] = [];
  for (let i = from + 1; i <= from + n; i++) {
    const c = generateCourse(i * 7919 + 31);
    const bot = telefono && kind !== 'perfetto' ? new HumanBot(sulTelefono(SKILLS[kind]), i) : makeBot(kind, c, i);
    out.push(playOut(new Sim(c, telefono ? { grazia: TELEFONO.grazia } : {}), bot));
  }
  return out;
}

export interface Corsa { metri: number; tempo: number; urti: number; tappa: number; punti: number; nudo: boolean; insieme: number }
/** Corse infinite, fermate dopo `tappe` tappe se il giocatore è ancora vestito. */
export function corse(kind: BotKind, n: number, from: number, telefono: boolean, tappe: number): Corsa[] {
  return Array.from({ length: n }, (_, j) => {
    const seme = (from + j + 1) * 7919 + 31;
    let sim: Sim | undefined, tappa = 0, insieme = 0;
    for (; tappa < tappe && sim?.state !== 'lost'; tappa++) {
      const c = generaTappa(tappa, seme);
      usaTappa(tappa);
      const bot = telefono && kind !== 'perfetto' ? new HumanBot(sulTelefono(SKILLS[kind]), seme + tappa) : makeBot(kind, c, seme + tappa);
      sim = new Sim(c, { ...(telefono ? { grazia: TELEFONO.grazia } : {}), dopo: sim });
      while (sim.state === 'run') {
        sim.step(bot.think(sim));
        sim.events.length = 0;
        insieme = Math.max(insieme, sim.tourists.length);
      }
    }
    const s = sim!;
    return { metri: s.metri, tempo: s.tempo, urti: s.hits, tappa: tappa - 1, punti: s.points + Math.floor(s.metri) * PUNTI.metro, nudo: s.state === 'lost', insieme };
  });
}
