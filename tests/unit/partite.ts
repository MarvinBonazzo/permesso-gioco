import { generateCourse, usaPercorso } from '../../src/game/course';
import { TELEFONO, type PercorsoId } from '../../src/game/levels';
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
