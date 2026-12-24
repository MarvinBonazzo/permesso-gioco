/** La corsa infinita: i luoghi in fila, la difficoltà che sale sempre, e un passaggio che c'è sempre. */
import { afterEach, describe, expect, it } from 'vitest';
import { credibile } from '../../src/classifica/regole';
import { makeBot } from '../../src/game/bots';
import { generaTappa, generateCourse, usaPercorso, usaTappa } from '../../src/game/course';
import { COURSE_LEN, durezza, INFINITA, LEVELS, livelliInfiniti, metriDiTappa, modo, PERCORSI, PERCORSO, passo, siSpiega, speedAt, TAPPA } from '../../src/game/levels';
import { Sim } from '../../src/game/sim';
import type { Corsa } from './partite';
import { squadra } from './torneo';

const gioca = squadra();
const corri = (kind: string, n: number, telefono: boolean, tappe: number): Promise<Corsa[]> => gioca<Corsa>({ kind, telefono, tappe }, n);
const GIRO = PERCORSI.length;
afterEach(() => usaPercorso('duomo'));

describe('corsa infinita', () => {
  it('passa da tutti i luoghi, uno dopo l’altro, e poi ricomincia', () => {
    const giro = Array.from({ length: GIRO * 2 }, (_, t) => { usaTappa(t); return [PERCORSO.id, metriDiTappa(t)] as const; });
    expect(giro.map(([id]) => id)).toEqual([...PERCORSI, ...PERCORSI].map((p) => p.id));
    expect(giro.map(([, m]) => m)).toEqual([0, 600, 1100, 1600, 2200, 2800, 3300, 3800]);
    expect([modo(), siSpiega(0)]).toEqual(['infinita', false]);
  });

  it('la velocità sale sempre, senza mai un salto fra una tappa e l’altra', () => {
    let prima = 0;
    for (let t = 0; t < 16; t++) {
      usaTappa(t);
      expect(speedAt(0), `tappa ${t}`).toBeCloseTo(passo(metriDiTappa(t)), 5);
      for (const l of LEVELS) {
        expect(l.speed).toBeGreaterThanOrEqual(prima - 1e-9);
        expect(l.speedEnd).toBeGreaterThan(l.speed);
        expect(l.speedEnd).toBeLessThan(INFINITA.tetto);
        prima = l.speedEnd;
      }
    }
  });

  it('dal secondo giro la gente è quella dell’ultimo livello, e diventa sempre più fitta e più svelta', () => {
    const ultimo = PERCORSI[GIRO - 1].livelli.at(-1)!;
    let q = -1, beat = Infinity, calca = 0, avviso = Infinity;
    for (let t = GIRO; t < GIRO * 4; t++) for (const l of livelliInfiniti(t)) {
      const k = durezza(metriDiTappa(t) + l.from);
      expect(k).toBeGreaterThan(q);
      expect(l.beat[0]).toBeLessThan(beat);
      expect(l.beat[1]).toBeLessThan(l.beat[0]);
      expect(l.calca!).toBeGreaterThan(calca);
      expect(l.avviso!).toBeLessThan(avviso);
      expect(l.calca!).toBeGreaterThanOrEqual(ultimo.calca!);
      expect(l.beat[0]).toBeLessThanOrEqual(ultimo.beat[0]);
      expect(l.grado).toBe(15);
      [q, beat, calca, avviso] = [k, l.beat[0], l.calca!, l.avviso!];
    }
  });

  it('alle svolte strette si rallenta, e solo lì', () => {
    usaTappa(GIRO);
    expect(speedAt(465)).toBeLessThan(9.5);
    expect(speedAt(280)).toBeLessThan(10.7);
    for (const s of [100, 200, 360, 430, 520, 590]) expect(speedAt(s), String(s)).toBeGreaterThan(13);
    usaPercorso('duomo');
    expect(speedAt(465)).toBeGreaterThan(8);
  });

  it('preparare la tappa dopo non tocca il percorso su cui si corre', () => {
    usaTappa(1);
    const qui = [PERCORSO.id, TAPPA, COURSE_LEN, LEVELS];
    const c = generaTappa(3, 5);
    expect(c.percorso).toBe('inferno');
    expect([PERCORSO.id, TAPPA, COURSE_LEN, LEVELS]).toEqual(qui);
    expect(generaTappa(3, 5).waves).toEqual(c.waves); // stesso seme, stessa gente
    expect(generaTappa(7, 5).waves).not.toEqual(c.waves);
    usaPercorso('ponte');
    const ponte = generateCourse(9).waves;
    generaTappa(2, 9);
    expect(generateCourse(9).waves).toEqual(ponte);
  });

  it('a sipario che si chiude o che si apre non c’è nessuno da schivare', () => {
    for (let t = 0; t < 9; t++) {
      const c = generaTappa(t, 77 + t);
      usaTappa(t);
      const tutti = c.waves.flatMap((w) => w.tourists.map((q) => q.sc)), v = LEVELS.at(-1)!.speedEnd;
      expect(Math.min(...tutti) / LEVELS[0].speed, `tappa ${t}`).toBeGreaterThan(1.35);
      expect((COURSE_LEN - Math.max(...tutti)) / v, `tappa ${t}`).toBeGreaterThan(0.5);
    }
  });

  it('vestiti, punti, metri e posizione passano da una tappa all’altra', () => {
    const c = generaTappa(0, 3);
    usaTappa(0);
    const a = new Sim(c), bot = makeBot('perfetto', c, 3);
    a.worn = 4;
    a.hits = 2;
    while (a.state === 'run') a.step(bot.think(a));
    const d = generaTappa(1, 3);
    usaTappa(1);
    const b = new Sim(d, { dopo: a });
    expect(b.worn).toBeGreaterThanOrEqual(4);
    expect([b.worn, b.points, b.nears, b.x, b.v, b.hits, b.filotto]).toEqual([a.worn, a.points, a.nears, a.x, a.v, a.hits, a.filotto]);
    expect(b.metri).toBe(600);
    expect(b.tempo).toBe(a.t);
    expect(a.premi.intatto).toBe(0); // due urti li aveva presi
    const bot2 = makeBot('perfetto', d, 3);
    while (b.state === 'run') b.step(bot2.think(b));
    expect(b.metri).toBe(1100);
    expect(b.premi.intatto).toBe(1); // ma in questa tappa nessuno
  });

  it('un passaggio c’è sempre: il giocatore perfetto non prende un urto neanche al secondo giro', async () => {
    const r = await corri('perfetto', 6, false, 7);
    expect(r.map((x) => x.urti)).toEqual(r.map(() => 0));
    expect(r.every((x) => Math.round(x.metri) === 3800)).toBe(true);
    for (const x of r) {
      expect(x.insieme).toBeLessThanOrEqual(194); // tanti ne stanno in scena
      const v = { punti: x.punti, metri: Math.floor(x.metri), vestiti: 0, tempo: x.tempo, tel: false };
      expect(credibile(v, 'infinita'), JSON.stringify(v)).toBe(true);
      expect(credibile({ ...v, tempo: x.metri / 20 }, 'infinita')).toBe(false);
      expect(credibile({ ...v, punti: x.punti * 4 }, 'infinita')).toBe(false);
      expect(credibile({ ...v, vestiti: 3 }, 'infinita')).toBe(false);
      expect(credibile(v, 'inferno')).toBe(false);
    }
  }, 240_000);

  it('chi gioca bene va lontano, chi è distratto si ferma prima; nessuno corre per sempre', async () => {
    const medio = await corri('medio', 24, false, 10), bravo = await corri('bravo', 12, false, 10);
    const meta = (l: Corsa[]): number => l.map((x) => x.metri).sort((a, b) => a - b)[l.length >> 1];
    process.stdout.write(`corsa infinita: medio ${Math.round(meta(medio))} m, bravo ${Math.round(meta(bravo))} m (max ${Math.round(Math.max(...bravo.map((x) => x.metri)))})\n`);
    expect([...medio, ...bravo].every((x) => x.nudo)).toBe(true);
    expect(meta(medio)).toBeGreaterThan(200);
    expect(meta(medio)).toBeLessThan(700);
    expect(meta(bravo)).toBeGreaterThan(1200);
    expect(meta(bravo)).toBeLessThan(2400);
    for (const x of [...medio, ...bravo]) expect(credibile({ punti: x.punti, metri: Math.floor(x.metri), vestiti: 0, tempo: x.tempo, tel: false }, 'infinita')).toBe(true);
  }, 240_000);
});
