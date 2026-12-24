import { describe, expect, it } from 'vitest';
import { makeBot } from '../../src/game/bots';
import { generateCourse, usaPercorso } from '../../src/game/course';
import { PERCORSI, PUNTI } from '../../src/game/levels';
import { Sim } from '../../src/game/sim';
import { casella, chiaveNome, controllaNome, credibile, idVoce, leggiVoce, nomiMostrati, ordina, pulisciNome, scheda, scriviVoce, type Impresa, type Voce } from '../../src/classifica/regole';

const impresa = (o: Partial<Impresa> = {}): Impresa => ({ punti: 9000, metri: 300, vestiti: 0, tempo: 55, tel: false, ...o });
const voce = (chi: string, nome: string, punti: number, o: Partial<Voce> = {}): Voce => ({ chi, nome, quando: 1000, dal: o.quando ?? 1000, ...impresa({ punti }), ...o });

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
    expect(leggiVoce('ab', 7, scriviVoce('Gosto', i), 'duomo')).toEqual({ ...i, tempo: 55.2, chi: 'ab', nome: 'Gosto', quando: 7, dal: 7 });
    expect(leggiVoce('ab', 70, scriviVoce('Gosto', i, 12), 'duomo')!.dal).toBe(12);
    for (const dal of [99, -4, 1.5, NaN]) expect(leggiVoce('ab', 70, scriviVoce('Gosto', i, dal), 'duomo')!.dal, String(dal)).toBe(70); // date impossibili
    for (const t of ['', 'ciao', '{}', '[]', 'null', '{"nome":"<img>","punti":5,"metri":1,"vestiti":0,"tempo":1}', scriviVoce('cazzo', i), scriviVoce('Gosto', i) + ' '.repeat(500)]) expect(leggiVoce('ab', 7, t, 'duomo'), t.slice(0, 40)).toBeNull();
  });
  it('un soprannome, una riga: vale la partita migliore; in cima chi ha più punti', () => {
    const l = ordina([voce('a', 'Gosto', 100), voce('b', 'Nora', 300), voce('a', 'Gosto', 500, { quando: 2000 }), voce('c', 'Beppe', 300, { tempo: 40 }), voce('b', 'nora', 200, { quando: 1900 })]);
    expect(l.map((v) => `${v.chi}${v.punti}`)).toEqual(['a500', 'c300', 'b300']);
    expect(l[0].dal).toBe(1000); // da quando lo usa, non da quando ha fatto il record
  });
  it('sullo stesso telefono si può giocare con più soprannomi: ognuno ha il suo posto', () => {
    const l = ordina([voce('a', 'Gosto', 100), voce('a', 'La Nora', 300), voce('a', 'gosto', 250, { quando: 2000 })]);
    expect(l.map((v) => `${v.nome} ${v.punti}`)).toEqual(['La Nora 300', 'gosto 250']);
    expect(new Set(l.map(idVoce)).size).toBe(2);
    expect(casella('duomo', 'La Nora')).toBe(casella('duomo', 'la.nora'));
    expect(casella('duomo', 'La Nora')).not.toBe(casella('duomo', 'Gosto'));
    expect(casella('duomo', 'La Nora').startsWith(`${scheda('duomo')}/`)).toBe(true);
  });
  it('due telefoni con lo stesso soprannome si distinguono, e resta pulito chi l’ha usato per primo', () => {
    const l = [voce('aaa111', 'Gosto', 100, { quando: 95, dal: 50 }), voce('bbb222', 'GOSTO', 900, { quando: 90 }), voce('ccc333', 'Nora', 5)], n = nomiMostrati(l);
    expect(l.map((v) => n.get(idVoce(v)))).toEqual(['Gosto', 'GOSTO ·bbb', 'Nora']);
  });
});
