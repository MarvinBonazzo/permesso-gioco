/** Le quattro mosse che cominciano da Ponte Vecchio: il mimo, lo sbandieratore, il trenino e le tre carte. */
import { afterAll, describe, expect, it } from 'vitest';
import { bandieraAmount, BANDIERA_BASSA, generateCourse, MIMO, ownTau, touristBoxes, usaPercorso, type Box, type TouristDef, type WaveDef } from '../../src/game/course';
import { CORSIA, LEVELS, PLAYER, siSpiega } from '../../src/game/levels';
import { Sim, type Tourist } from '../../src/game/sim';

const NUOVE = ['mimo', 'bandiera', 'trenino', 'trecarte'];
const file = function* (semi: number): Generator<[WaveDef, TouristDef, number]> {
  for (let s = 1; s <= semi; s++) for (const w of generateCourse(s).waves) for (const t of w.tourists) yield [w, t, s];
};
/** corre finché non incontra un mimo, poi fa quello che gli si dice */
function daUnMimo(seme: number, guida: (sim: Sim, q: Tourist) => number): { urto: boolean; premio: boolean; seguito: number } | null {
  const c = generateCourse(seme), w = c.waves.find((w) => w.pattern === 'mimo' && w.sc > 40);
  if (!w) return null;
  const t = w.tourists.find((t) => t.mimo)!;
  // in strada resta solo lui
  c.waves = [{ ...w, tourists: [t] }];
  c.laundry.length = c.fiorini.length = 0;
  const sim = new Sim(c), fuori = { urto: false, premio: false, seguito: 0 };
  while (sim.state === 'run' && sim.s < t.sc + 4) {
    const q = sim.tourists.find((q) => q.def === t);
    sim.step({ target: q ? guida(sim, q) : t.x, dir: 0 });
    if (q && q.tau > t.mimo!.fermo + 0.05 && q.tau < MIMO.da - 0.5) fuori.seguito = Math.max(fuori.seguito, Math.abs(q.x - Math.min(t.mimo!.a, Math.max(t.mimo!.da, sim.x))));
    for (const e of sim.events) { if (e.type === 'hit') fuori.urto = true; if (e.type === 'premio' && e.che === 'mimo') fuori.premio = true; }
    sim.events.length = 0;
  }
  return fuori;
}

describe('mosse da Ponte Vecchio in poi', () => {
  afterAll(() => usaPercorso('duomo'));

  it('nei primi nove livelli non ce n’è traccia, e i tempi sono quelli di sempre', () => {
    for (const p of ['duomo', 'signoria'] as const) {
      usaPercorso(p);
      expect(LEVELS.filter((l) => l.tardi || l.dietro || l.lesto || NUOVE.some((m) => m in l.weights))).toEqual([]);
      for (const [w, t] of file(12)) { expect(NUOVE).not.toContain(w.pattern); expect(t.scatto ?? 1).toBe(1); }
    }
  });
  it.each(['ponte', 'inferno'] as const)('%s: ci sono tutte e quattro in ogni livello; le tre carte dal secondo livello del ponte', (p) => {
    usaPercorso(p);
    const viste = new Set<string>();
    for (const [w] of file(12)) viste.add(`${w.level} ${w.pattern}`);
    for (const l of LEVELS) for (const m of NUOVE) expect(viste.has(`${l.id} ${m}`), `${l.id} ${m}`).toBe(l.id !== 10 || m !== 'trecarte');
  });
  it('le istruzioni a terra ci sono solo dove si comincia: il primo livello', () => {
    usaPercorso('duomo');
    expect(siSpiega(0)).toBe(true);
    expect(siSpiega(LEVELS[1].from)).toBe(false);
    for (const p of ['signoria', 'ponte', 'inferno'] as const) { usaPercorso(p); expect(siSpiega(0), p).toBe(false); }
  });

  it('il mimo ti copia, poi si pianta: se resti lì ti prende, se lo scarti no', () => {
    usaPercorso('ponte');
    let visti = 0;
    for (let seme = 1; seme <= 12; seme++) {
      // si balla da una corsia all'altra: lui dietro
      const balla = (sim: Sim, q: Tourist): number => (Math.sin(sim.t * 2.4) > 0 ? q.def.mimo!.a : q.def.mimo!.da);
      const fermo = daUnMimo(seme, (sim, q) => (q.tau > q.def.mimo!.fermo ? balla(sim, q) : (q.meta ?? q.x)));
      if (!fermo) continue;
      visti++;
      expect(fermo.urto, `seme ${seme}: restargli davanti`).toBe(true);
      const via = daUnMimo(seme, (sim, q) => (q.tau > q.def.mimo!.fermo ? balla(sim, q) : q.meta! - CORSIA > q.def.mimo!.da - 0.1 ? q.meta! - CORSIA : q.meta! + CORSIA))!;
      expect(via.urto, `seme ${seme}: scartarlo`).toBe(false);
      expect(via.premio, `seme ${seme}: premio`).toBe(true);
      expect(via.seguito, 'gli va dietro').toBeLessThan(CORSIA * 2.3);
    }
    expect(visti).toBeGreaterThan(7);
  });
  it('il mimo si pianta in tempo per scartarlo e resta fra le sue corsie', () => {
    for (const p of ['ponte', 'inferno'] as const) {
      usaPercorso(p);
      for (const [, t] of file(10)) if (t.mimo) {
        // il tempo di accorgersene (un quarto di secondo) e di levarsi di mezzo
        expect(t.mimo.fermo).toBeGreaterThan(0.25 + (PLAYER.halfFront + t.hw) / PLAYER.latMax);
        expect(t.mimo.a - t.mimo.da).toBeGreaterThan(CORSIA * 0.9);
        expect(Math.abs(Math.round(t.mimo.da / CORSIA) - t.mimo.da / CORSIA)).toBeLessThan(1e-9);
      }
    }
  });
  it('la bandiera chiude una corsia intera alla volta, sempre in mezzo, e quando passa sopra la testa non tocca nessuno', () => {
    usaPercorso('inferno');
    const box: Box[] = [];
    let n = 0;
    for (const [w, t] of file(6)) if (t.bandiera) {
      n++;
      for (let tau = 1; tau >= -0.05; tau -= 0.01) {
        const a = bandieraAmount(t.bandiera, tau), k = touristBoxes(t, tau, box);
        expect(k).toBe(Math.abs(a) > BANDIERA_BASSA ? 2 : 1);
        if (k === 2) expect(box[1].x).toBeCloseTo(t.x + Math.sign(a) * t.bandiera.side * CORSIA, 6);
      }
      // all'incontro ha già finito
      expect(bandieraAmount(t.bandiera, ownTau(t, w, 0))).toBe(1);
    }
    expect(n).toBeGreaterThan(10);
  });
  it('il trenino è di cinque, in fila uno dietro l’altro', () => {
    usaPercorso('ponte');
    let n = 0;
    for (let s = 1; s <= 10; s++) for (const w of generateCourse(s).waves) if (w.pattern === 'trenino') {
      n++;
      const v = w.tourists.filter((t) => t.vagone !== undefined).sort((a, b) => a.vagone! - b.vagone!);
      expect(v.map((t) => t.vagone)).toEqual([0, 1, 2, 3, 4]);
      for (let i = 1; i < 5; i++) expect(v[i].sc - v[i - 1].sc).toBeCloseTo(0.72, 5);
    }
    expect(n).toBeGreaterThan(5);
  });
});
