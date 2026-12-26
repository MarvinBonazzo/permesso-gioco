/** L'arbitro della classifica: chi gioca passa sempre, chi bara no. */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import type { Risposta } from '../../src/arbitro/aiutante';
import { controlla, prepara, type Partita } from '../../src/arbitro/arbitro';
import { MOTORE } from '../../src/arbitro/motore';
import { codifica, decodifica } from '../../src/arbitro/traccia';
import { GRIGLIA } from '../../src/game/sim';
import { HumanBot, SKILLS, makeBot, type Bot } from '../../src/game/bots';
import type { Course } from '../../src/game/course';
import { CORSIA, type ModoId } from '../../src/game/levels';
import { cos, exp, sin } from '../../src/game/esatti';
import { Mano, Tasti } from './mano';
import { partitaVera } from './partite';

const MODI: ModoId[] = ['duomo', 'signoria', 'ponte', 'inferno', 'infinita'];
const IO = 'ab'.repeat(32), ALTRO = 'cd'.repeat(32);
const bravo = (_: Course, s: number): Bot => new HumanBot(SKILLS.bravo, s), medio = (_: Course, s: number): Bot => new HumanBot(SKILLS.medio, s);
const prova = (p: Partita, xs: Float32Array): string => {
  const r = prepara(p, xs);
  expect(r, `${p.percorso} ${p.gettone}`).toHaveProperty('prova');
  return (r as { prova: string }).prova;
};

/** l'arbitro congelato, quello che usa chi guarda la classifica */
function congelato(n: number): (d: object) => Risposta {
  let detto: Risposta | null = null;
  const self = { postMessage: (r: Risposta) => { detto = r; } } as { postMessage: (r: Risposta) => void; onmessage?: (e: object) => void };
  vm.runInNewContext(readFileSync(`public/arbitri/${n}.js`, 'utf8'), { self, atob, btoa, TextEncoder });
  return (d) => { self.onmessage!({ data: { n: 1, ...d } }); return detto!; };
}

describe('la strada scritta in poco posto', () => {
  it('non si allontana mai da quella vera, e le stringhe senza senso si scartano', () => {
    const { xs } = partitaVera({ chi: IO, gettone: 'traccia001', percorso: 'duomo' }, (c, s) => new Mano(bravo(c, s), s));
    const tacche = Array.from(xs, (x) => x * GRIGLIA);
    expect(tacche.every(Number.isInteger), 'di lato ci si muove a tacche').toBe(true);
    for (const largo of [12, 4, 0]) {
      const q = decodifica(codifica(tacche, largo, [[500, 900]]))!, scarti = Array.from(q, (x, k) => Math.abs(x * GRIGLIA - tacche[k]));
      expect(q).toHaveLength(xs.length);
      expect(Math.max(...scarti)).toBeLessThan(Math.max(0.5, largo + 0.01));
      expect(Math.max(...scarti.slice(500, 900)), 'dove serve è esatta').toBeLessThan(0.5);
    }
    const t = codifica(tacche, 12);
    expect(t.length).toBeLessThan(9000);
    for (const q of ['', 'A', '!!', 'AAAA', '____', t.slice(0, -3), t + 'AA', 'Cf' + 'f'.repeat(50)]) expect(decodifica(q), q.slice(0, 20)).toBeNull();
  });
  it('seno, coseno ed esponenziale fatti in casa sono giusti', () => {
    for (let x = -30; x < 30; x += 0.0137) {
      expect(Math.abs(sin(x) - Math.sin(x)) + Math.abs(cos(x) - Math.cos(x))).toBeLessThan(1e-15);
      expect(Math.abs(exp(x / 3) / Math.exp(x / 3) - 1)).toBeLessThan(1e-14);
    }
  });
});

describe('chi gioca passa sempre', () => {
  const MANI: [string, (c: Course, s: number) => Bot][] = [['dito', (c, s) => new Mano(bravo(c, s), s)], ['dito distratto', (c, s) => new Mano(medio(c, s), s)], ['tasti', (c, s) => new Tasti(bravo(c, s))], ['tasti distratti', (c, s) => new Tasti(medio(c, s))]];
  it.each(MODI)('%s', (percorso) => {
    MANI.forEach(([nome, fa], i) => {
      for (const tel of [false, true]) {
        const { p, xs } = partitaVera({ chi: IO, gettone: `onesta${i}${tel ? 't' : 'p'}${percorso}`.slice(0, 16), percorso, tel }, fa);
        expect(controlla(p, prova(p, xs)), `${nome}, ${tel ? 'telefono' : 'PC'}`).toBe('');
      }
    });
  });
  it('anche chi non tocca niente e va addosso a tutti', () => {
    const { p, xs } = partitaVera({ chi: IO, gettone: 'fermo00001', percorso: 'duomo' }, () => ({ think: () => ({ target: null, dir: 0 }) }));
    expect(p.vestiti).toBe(0);
    expect(controlla(p, prova(p, xs))).toBe('');
  });
});

describe('chi bara no', () => {
  const { p, xs } = partitaVera({ chi: IO, gettone: 'barare0001', percorso: 'duomo' }, (c, s) => new Mano(bravo(c, s), s));
  const buona = prova(p, xs);
  it('punti, vestiti o metri inventati', () => {
    expect(controlla(p, buona)).toBe('');
    expect(controlla({ ...p, punti: p.punti + 3000 }, buona)).toBe('non torna');
    expect(controlla({ ...p, vestiti: (p.vestiti + 1) % 7 }, buona)).toBe('non torna');
    expect(controlla({ ...p, metri: p.metri - 40, vestiti: 0 }, buona)).toBe('non torna');
    expect(controlla({ ...p, tempo: p.tempo + 9 }, buona)).toBe('non torna');
  });
  it('la partita di un altro, o la strada giusta sul seme sbagliato', () => {
    expect(controlla({ ...p, chi: ALTRO }, buona)).toBe('non torna');
    expect(controlla({ ...p, gettone: 'barare0002' }, buona)).toBe('non torna');
    expect(controlla({ ...p, percorso: 'signoria' }, buona)).toBe('non torna');
    expect(controlla({ ...p, gettone: 'Corto' }, buona)).toBe('illeggibile');
  });
  it('una strada senza senso', () => {
    for (const t of ['', 'AAAA', buona.slice(0, 400), buona.slice(0, -40)]) expect(controlla(p, t)).not.toBe('');
  });
  const PROGRAMMI: [string, string, (c: Course, s: number) => Bot][] = [
    ['il giocatore perfetto', 'soluzione', (c, s) => makeBot('perfetto', c, s)],
    ['il giocatore perfetto che finge di tremare', 'soluzione', (c, s) => new Mano(makeBot('perfetto', c, s), s, 0.04)],
    ['chi salta da una corsia all\u2019altra col righello', 'righello', (c, s) => { const b = bravo(c, s); return { think: (sim) => ({ target: Math.round((b.think(sim).target ?? sim.x) / CORSIA) * CORSIA, dir: 0 }) }; }],
    ['chi si sposta sempre alla stessa velocità', 'motore', (c, s) => { const b = bravo(c, s); let m = 0.13; return { think: (sim) => { const v = b.think(sim).target ?? sim.x; if (Math.abs(v - m) > 0.45) m = v; return { target: sim.x + Math.max(-0.025, Math.min(0.025, m - sim.x)), dir: 0 }; } }; }],
  ];
  it.each(PROGRAMMI)('%s', (_, motivo, fa) => {
    const visti = MODI.flatMap((percorso) => [0, 1].map((k) => { const g = partitaVera({ chi: IO, gettone: `robot${k}${percorso}`, percorso, tappe: 2 }, fa); return g.p.tempo > 32 ? (prepara(g.p, g.xs) as { motivo?: string }).motivo ?? 'passato' : motivo; }));
    expect(visti.filter((v) => v !== motivo)).toEqual([]);
  });
});

describe('l\u2019arbitro congelato', () => {
  // Se questa prova non passa, è cambiata la strada, la difficoltà o il modo di fare punti: va fatto un arbitro nuovo con `npm run arbitro`.
  // Senza, chi gioca non riuscirebbe più a mettersi in classifica.
  it.each(MODI)('giudica con le regole di adesso (sennò: npm run arbitro): %s', (percorso) => {
    const arbitro = congelato(MOTORE);
    for (const k of [0, 1, 2]) {
      const fa = k ? (c: Course, s: number): Bot => new Mano(bravo(c, s), s) : (c: Course, s: number): Bot => makeBot('perfetto', c, s);
      const { p, xs } = partitaVera({ chi: IO, gettone: `congelato${k}`, percorso, tel: k === 1, tappe: 8 }, fa), r = arbitro({ p, xs });
      if (!k) expect(r.motivo, 'il giocatore perfetto torna, ma si vede che è un programma').toBe('soluzione');
      else {
        expect(r.motivo).toBe('');
        expect(arbitro({ p, prova: r.prova }).motivo).toBe('');
        expect(controlla(p, r.prova!)).toBe('');
      }
    }
  });
});
