import { describe, expect, it } from 'vitest';
import { makeBot } from '../../src/game/bots';
import { generateCourse, usaPercorso } from '../../src/game/course';
import { PERCORSI, PUNTI } from '../../src/game/levels';
import { Sim } from '../../src/game/sim';
import { casella, chiaveNome, chiaviDi, controllaNome, credibile, leggiVoce, ordina, pulisciNome, scheda, scriviVoce, type Impresa, type Voce } from '../../src/classifica/regole';

const impresa = (o: Partial<Impresa> = {}): Impresa => ({ punti: 9000, metri: 300, vestiti: 0, tempo: 55, tel: false, ...o });
const voce = (chi: string, nome: string, punti: number, o: Partial<Voce> = {}): Voce => ({ chi, nome, quando: 1000, id: `${chi}${punti}`, ...impresa({ punti }), ...o });

describe('classifica', () => {
  it('nomi buoni: normali, accentati, col numero, e quelli che per caso contengono una parolaccia', () => {
    for (const n of ['Gosto', 'La Nora', 'Nicolò', 'Dell’Olmo', "D'Artagnan", 'Bobi 77', 'Claudio', 'Penelope', 'Negroni', 'Candido', 'Ercole', 'Nigel', 'Cristiano', 'Dionigi', 'Magnifica', 'Finocchiona', 'Penisola', 'J.R.', 'Zoé'])
      expect(controllaNome(n), n).toBe('ok');
  });
  it('nomi vietati: parolacce, bestemmie, insulti, anche travestiti', () => {
    for (const n of ['cazzone', 'C4zz0', 'c a z z o', 'caaazzzo', 'Porco Dio', 'dioporco', 'Porcodd1o', 'Dio', 'stronzo', 'str0nz0', 'vaffanculo', 'Culo', 'puttana', 'troia', 'fuck you', 'negro', 'Hitler', 'madonna'])
      expect(controllaNome(n), n).toBe('vietato');
  });
  it('niente numeri di telefono, indirizzi, disegnini, righe lunghe', () => {
    expect(controllaNome('a')).toBe('corto');
    expect(controllaNome(' . - ')).toBe('corto');
    expect(controllaNome('Lorenzo il Magnifico')).toBe('lungo');
    for (const n of ['333 123456', 'io@posta.it', 'www/sito', '<b>io</b>', 'Gino😂', 'Ива́н']) expect(controllaNome(n), n).toBe('segni');
  });
  it('due nomi sono lo stesso anche se scritti in un altro modo', () => {
    expect(chiaveNome('Nicolò')).toBe(chiaveNome('NICOLO'));
    expect(chiaveNome('La Nora')).toBe(chiaveNome('la.nora'));
    expect(pulisciNome("  D'  Artagnan ")).toBe('D’ Artagnan');
  });
  it('due browser della stessa persona si riconoscono, gli altri restano da soli', () => {
    const [a, b] = chiaviDi('6c313fb865cd7bbe01ef7db8d8ad521e38b6caebf967ef43728e70d78798b368');
    expect(chiaviDi(a)).toEqual(chiaviDi(b));
    expect(a).not.toBe(b);
    expect(chiaviDi('f'.repeat(64))).toEqual(['f'.repeat(64)]);
  });
  it('solo punteggi che nel gioco possono esistere', () => {
    expect(credibile(impresa(), 'duomo')).toBe(true);
    expect(credibile(impresa({ metri: 600, vestiti: 4, tempo: 96, punti: 40000 }), 'duomo')).toBe(true);
    for (const o of [{ punti: 999999 }, { punti: 0 }, { punti: 12.5 }, { metri: 700 }, { metri: -3 }, { vestiti: 6 }, { tempo: 3 }, { tempo: NaN }, { punti: '9000' as unknown as number }])
      expect(credibile(impresa(o), 'duomo'), JSON.stringify(o)).toBe(false);
    expect(credibile(impresa({ metri: 600, tempo: 80 }), 'signoria')).toBe(false); // quel percorso è lungo 500
  });
  it.each(PERCORSI.map((p) => [p.id, p.lungo] as const))('le partite vere passano tutte: %s', { timeout: 60_000 }, (id, lungo) => {
    usaPercorso(id);
    const medie: number[] = [];
    for (const tipo of ['perfetto', 'medio'] as const) for (let seme = 1; seme <= 8; seme++) {
      const c = generateCourse(seme), sim = new Sim(c), bot = makeBot(tipo, c, seme);
      while (sim.state === 'run') sim.step(bot.think(sim));
      const vinto = sim.state === 'won';
      const v = impresa({
        metri: Math.min(lungo, Math.floor(sim.s)), vestiti: vinto ? sim.worn : 0, tempo: Math.round(sim.t * 10) / 10,
        punti: sim.points + Math.floor(Math.min(lungo, sim.s)) * PUNTI.metro + (vinto ? PUNTI.arrivo + sim.worn * PUNTI.vestito : 0),
      });
      expect(credibile(v, id), `${tipo} ${seme}: ${JSON.stringify(v)}`).toBe(true);
      medie.push(v.punti);
    }
    expect(medie[0]).toBeGreaterThan(Math.max(...medie.slice(8))); // chi arriva sta sopra a chi si ferma per strada
  });
  it('un messaggio si rilegge uguale; quelli strani si buttano', () => {
    const i = impresa({ tempo: 55.23 });
    expect(leggiVoce('ab', 7, scriviVoce('Gosto', i), 'duomo', 'x1')).toEqual({ ...i, tempo: 55.2, chi: 'ab', nome: 'Gosto', quando: 7, id: 'x1' });
    const prova = { m: 1, g: 'gettone001', p: 'AbC-_9' };
    expect(leggiVoce('ab', 7, scriviVoce('Gosto', i, prova), 'duomo')!.prova).toEqual(prova);
    for (const storta of [{ ...prova, m: 0 }, { ...prova, m: 1.5 }, { ...prova, p: 7 }]) expect(leggiVoce('ab', 7, scriviVoce('Gosto', i, storta as typeof prova), 'duomo')!.prova).toBeUndefined();
    // le schede di prima avevano una data in più: si leggono lo stesso
    expect(leggiVoce('ab', 7, scriviVoce('Gosto', i).replace('}', ',"dal":3}'), 'duomo')!.nome).toBe('Gosto');
    for (const t of ['', 'ciao', '{}', '[]', 'null', '{"nome":"<img>","punti":5,"metri":1,"vestiti":0,"tempo":1}', scriviVoce('cazzo', i), scriviVoce('Gosto', i) + ' '.repeat(130_000)]) expect(leggiVoce('ab', 7, t, 'duomo'), t.slice(0, 40)).toBeNull();
  });
  it('in cima chi ha più punti; a pari punti chi ci ha messo meno', () => {
    const l = ordina([voce('a', 'Gosto', 100), voce('b', 'Nora', 300), voce('c', 'Beppe', 300, { tempo: 40 })]);
    expect(l.map((v) => `${v.chi}${v.punti}`)).toEqual(['c300', 'b300', 'a100']);
  });
  it('due persone con lo stesso nome sono due righe con lo stesso nome, anche sullo stesso telefono', () => {
    const l = ordina([voce('a', 'Gosto', 100), voce('b', 'Gosto', 900), voce('a', 'Gosto', 250)]);
    expect(l.map((v) => `${v.nome} ${v.punti}`)).toEqual(['Gosto 900', 'Gosto 250', 'Gosto 100']);
    expect(casella('duomo', 'p1')).not.toBe(casella('duomo', 'p2'));
    expect(casella('duomo', 'p1').startsWith(`${scheda('duomo')}/`)).toBe(true);
  });
});
