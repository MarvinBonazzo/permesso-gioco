/**
 * L'arbitro della classifica: con il seme e la strada fatta rigioca la partita e guarda se i punti tornano.
 * Gira a parte, in un file congelato per ogni versione delle regole (`public/arbitri/N.js`, lo fa `npm run arbitro`): così una partita di oggi
 * si può controllare anche quando il gioco sarà cambiato.
 */
import { NOMINAL_S, generaTappa, generateCourse, usaPercorso, usaTappa, type Course } from '../game/course';
import { CORSIA, PLAYER, PUNTI, TELEFONO, type ModoId } from '../game/levels';
import { GRIGLIA, STEP, Sim, emptyInput, type SimOptions } from '../game/sim';
import { gettoneBuono, semeDi } from './seme';
import { codifica, decodifica } from './traccia';

export interface Esito { punti: number; metri: number; vestiti: number; tempo: number }
export interface Partita extends Esito {
  /** la chiave pubblica di chi ha giocato */
  chi: string;
  percorso: ModoId;
  tel: boolean;
  /** da questo e dalla chiave nasce la strada: la partita di uno non può passare per quella di un altro */
  gettone: string;
}
/** Come si muoveva: basta per accorgersi di un programma che va dritto alla soluzione, a velocità di macchina o col righello. */
class Andatura {
  private vicino = 0;
  private passi = 0;
  private i = 0;
  private vel: number[] = [];
  private fermo = 0;
  private preciso = 0;
  private posti = 0;
  private era = 9;
  constructor(private xs: Float64Array) {}
  guarda(k: number, sim: Sim, corso: Course): void {
    const S = NOMINAL_S;
    if (!(S[this.i] <= sim.s)) this.i = 0; // la corsa infinita è passata a un'altra tappa
    while (this.i < S.length - 2 && S[this.i + 1] <= sim.s) this.i++;
    this.passi++;
    this.vicino += Math.abs(sim.x - (corso.safe[this.i] ?? sim.x));
    if (k % 6 || k < 12) return;
    const x = this.xs[k], v = Math.abs(x - this.xs[k - 6]) / (6 * STEP);
    if (v > 0.6) this.vel.push(v);
    else if (Math.abs(x - this.xs[k - 12]) < 0.003) {
      const c = Math.round(x / CORSIA) * CORSIA, giusto = Math.abs(x - c) < 0.012;
      this.fermo++;
      if (giusto) this.preciso++;
      if (Math.abs(x - this.era) > 0.3) { this.posti++; this.era = x; }
    }
  }
  /** Mai per caso: con una mano vera si resta lontanissimi da queste soglie (le misura `tests/unit/arbitro.test.ts`). */
  macchina(): string {
    if (this.passi * STEP < 30) return ''; // in una corsa corta può capitare di tutto
    // una mano vera non scende mai sotto i 27 centimetri di media dalla via che ha in mente il generatore; chi la copia, anche tremando, non arriva a 18
    if (this.vicino / this.passi < 0.16) return 'soluzione';
    if (this.posti >= 8 && this.preciso > this.fermo * 0.85) return 'righello';
    // la tastiera ha la sua velocità e chi fa uno scatto col dito arriva alla massima: quelle non dicono niente
    const v = this.vel.filter((q) => Math.abs(q - PLAYER.latMax) > 0.15 && Math.abs(q - PLAYER.latMax * 0.92) > 0.15).sort((a, b) => a - b);
    if (v.length >= 60 && v.length > this.vel.length * 0.5) {
      let piu = 0;
      for (let a = 0, b = 0; b < v.length; b++) {
        while (v[a] < v[b] * 0.95) a++;
        piu = Math.max(piu, b - a + 1);
      }
      if (piu > v.length * 0.55) return 'motore';
    }
    return '';
  }
}

/** Quello che cambia la corsa: un urto o un panno ripreso, e il passo in cui succede. */
type Svolta = readonly [passo: number, cosa: string];
interface Replica extends Esito { svolte: Svolta[]; macchina: string; finita: boolean }

/** Le strade di una partita: si generano una volta sola, anche se la si rigioca più volte. */
function strade(percorso: ModoId, seme: number): (tappa: number) => Course {
  const fatte: Course[] = [];
  return (n) => (fatte[n] ??= percorso === 'infinita' ? generaTappa(n, seme) : generateCourse(seme));
}
export function rigioca(p: Pick<Partita, 'percorso' | 'tel'>, strada: (tappa: number) => Course, xs: Float64Array): Replica {
  const infinita = p.percorso === 'infinita', opts: SimOptions = p.tel ? { grazia: TELEFONO.grazia } : {}, inp = emptyInput(), come = new Andatura(xs), svolte: Svolta[] = [];
  if (p.percorso === 'infinita') usaTappa(0); else usaPercorso(p.percorso);
  let corso = strada(0), sim = new Sim(corso, opts);
  for (let k = 0, n = 0; k < xs.length && sim.state !== 'lost'; k++) {
    if (sim.state === 'won') {
      if (!infinita) break;
      corso = strada(++n);
      usaTappa(n);
      sim = new Sim(corso, { ...opts, dopo: sim });
    }
    inp.target = xs[k];
    sim.step(inp);
    for (const e of sim.events) if (e.type === 'hit' || (e.type === 'laundry' && e.garment)) svolte.push([k, `${e.type}${e.garment}`]);
    sim.events.length = 0;
    come.guarda(k, sim, corso);
  }
  const vinto = sim.state === 'won' && !infinita, metri = Math.floor(sim.metri);
  return {
    punti: sim.points + metri * PUNTI.metro + (vinto ? PUNTI.arrivo + sim.worn * PUNTI.vestito : 0),
    metri, vestiti: vinto ? sim.worn : 0, tempo: sim.tempo, svolte, macchina: come.macchina(), finita: sim.state !== 'run',
  };
}
/** Vestiti, metri e tempo devono tornare giusti; nei punti può ballare qualche premio dato per un capello. */
const torna = (a: Replica, b: Esito, largo: number): boolean =>
  a.finita && a.vestiti === b.vestiti && a.metri === b.metri && Math.abs(a.tempo - b.tempo) < 0.11 && Math.abs(a.punti - b.punti) <= (460 + a.punti * 0.005) * largo;

/**
 * Per chi ha appena giocato: la prova da allegare al punteggio. Si comincia da una traccia corta e un po' larga; dove rigiocandola un urto cambia,
 * o arriva anche un solo passo prima o dopo, quel pezzo si riscrive esatto. Se non basta si scrive esatto tutto: allora torna per forza, perché la partita è la stessa.
 */
export function prepara(p: Partita, xs: ArrayLike<number>): { prova: string } | { motivo: string } {
  const tacche = Array.from(xs, (x) => Math.round(x * GRIGLIA)), strada = strade(p.percorso, semeDi(p.chi, p.gettone));
  const vera = rigioca(p, strada, Float64Array.from(tacche, (t) => t / GRIGLIA));
  if (!torna(vera, p, 1)) return { motivo: 'non torna' };
  if (vera.macchina) return { motivo: vera.macchina };
  for (const largo of [12, 4]) {
    const giusti: [number, number][] = [];
    let prima = -1, indietro = 60;
    for (let giro = 0; giro < 14; giro++) {
      const prova = codifica(tacche, largo, giusti), r = rigioca(p, strada, decodifica(prova)!);
      let i = 0;
      while (i < vera.svolte.length && vera.svolte[i][0] === r.svolte[i]?.[0] && vera.svolte[i][1] === r.svolte[i][1]) i++;
      if (i === vera.svolte.length && i === r.svolte.length) {
        if (torna(r, p, 1) && !r.macchina) return { prova };
        break;
      }
      const k = Math.min(vera.svolte[i]?.[0] ?? Infinity, r.svolte[i]?.[0] ?? Infinity);
      indietro = k <= prima ? indietro * 2 : 60; // non è bastato: la causa era più indietro
      prima = k;
      giusti.push([k - indietro, k + 60]);
    }
  }
  return { prova: codifica(tacche, 0) };
}
/** Per chi guarda la classifica: vuoto se la partita è buona, sennò cosa non va. */
export function controlla(p: Partita, prova: string): string {
  const xs = decodifica(prova);
  if (!xs || !gettoneBuono(p.gettone)) return 'illeggibile';
  const r = rigioca(p, strade(p.percorso, semeDi(p.chi, p.gettone)), xs);
  return torna(r, p, 1.5) ? r.macchina : 'non torna';
}
