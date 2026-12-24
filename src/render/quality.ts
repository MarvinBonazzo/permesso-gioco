/**
 * Qualità automatica: tocca solo l'estetica, mai il numero di turisti da schivare.
 *
 * Si punta sempre alla definizione piena dello schermo, quella delle scritte e delle icone. Quanta ne regge il telefono
 * non si tira a indovinare: mentre carica si disegna la strada qualche volta, si cronometra e si parte dal gradino giusto.
 * Correndo si può solo scendere, e in fretta; si risale a gioco fermo, quando le prove dicono che c'è margine.
 */
import type * as THREE from 'three';

/** Quello che serve sapere della scheda video: separato, così nei test se ne può fingere una lenta. */
export interface Motore {
  /** nuova misura della tela, in punti dello schermo: la cancella */
  misura(w: number, h: number): void;
  /** torna quando la scheda video ha finito quello che stava disegnando */
  finito(): void;
  /** orologio, in millisecondi */
  ora(): number;
}

/** Quanto è curata la scena, a parte la definizione. */
export interface Cura {
  shadows: boolean;
  /** quante comparse di contorno, 0..1 */
  extras: number;
  reflect: boolean;
  /** fin dove (m) i personaggi sono rifiniti, e oltre quanto ne resta solo la sagoma */
  vicino: number;
  lontano: number;
}
const CURE: Cura[] = [
  // i turisti spuntano a 60-80 m: a piena cura sono già rifiniti, così nessuno cambia aspetto avvicinandosi
  { shadows: true, extras: 1, reflect: true, vicino: 22, lontano: 78 },
  { shadows: true, extras: 0.8, reflect: true, vicino: 12, lontano: 36 },
  { shadows: true, extras: 0.55, reflect: true, vicino: 8, lontano: 26 },
  { shadows: true, extras: 0.3, reflect: false, vicino: 6, lontano: 18 },
  { shadows: true, extras: 0.15, reflect: false, vicino: 4, lontano: 14 },
  { shadows: false, extras: 0, reflect: false, vicino: 3, lontano: 11 },
];
/** Gradini: quanta parte della definizione piena (per lato), e con quale cura. */
const PARTI = [1, 0.85, 0.72, 0.61, 0.52, 0.44, 0.36, 0.28];
const CURA_DI = [0, 0, 1, 1, 2, 3, 4, 5];
const ULTIMO = PARTI.length - 1;
/** Oltre questi punti non si distingue più niente, e il telefono scalda: [telefono, computer]. */
const PIENO = [4.1e6, 8.4e6];
/** Millisecondi di scheda video per fotogramma: a 60 al secondo sarebbero 16,7, ma ci vuole margine per il browser e per il caldo. */
const MARGINE = 11.5;
/** ogni quanto si tirano le somme (s) */
const FINESTRA = 0.8;
const CHIAVE = 'permesso.definizione';

const mediana = (t: number[]): number => (t.length ? [...t].sort((a, b) => a - b)[t.length >> 1] : Infinity);

export class Quality {
  /** gradino attuale: 0 = definizione piena */
  level = 0;
  /** passi di cura in meno, quando a non farcela è il processore e non la scheda video */
  magra = 0;
  /** gradino più alto permesso: su quello di sopra, su questo telefono, si è già rallentato */
  tetto = 0;
  fps = 60;
  /** ms per fotogramma all'ultima prova: calcoli del gioco e disegno */
  js = 0;
  disegno = 0;
  private w = 1;
  private h = 1;
  private dpr = 1;
  private fissa: boolean;
  private daApplicare = true;
  /** costo del disegno: una parte fissa e una per ogni milione di punti */
  private a = 2;
  private b = 1;
  private tempi: number[] = [];
  private somma = 0;
  /** finestre da non contare: appena si parte o si cambia misura il telefono ha altro da fare */
  private aspetta = 1;
  private lente = 0;
  private innocenti = 0;
  private buone = 0;
  private margini = 0;
  private sonda = 0;
  /** quanti fotogrammi concede lo schermo: 60, o 30 col risparmio energetico */
  private passo = 60;
  private corre = false;

  constructor(private m: Motore, chiesta: string | null, private dito = false) {
    this.fissa = chiesta !== null;
    if (this.fissa) this.level = chiesta === 'alta' ? 0 : chiesta === 'media' ? 3 : 5;
    else {
      // un gradino di grazia a ogni ritorno: magari l'altra volta il telefono era solo caldo
      const [t, g] = leggi();
      this.tetto = Math.max(0, t - 1);
      this.magra = Math.max(0, g - 1);
      if (t || g) scrivi(this.tetto, this.magra);
      this.level = this.tetto;
    }
  }

  /** definizione piena con parecchio margine: ci si può permettere anche il resto */
  get comoda(): boolean {
    return this.level === 0 && this.prevedi(0) < MARGINE * 0.6;
  }
  get step(): Cura {
    return CURE[Math.min(CURE.length - 1, Math.max(CURA_DI[this.level], this.magra))];
  }
  get shadows(): boolean {
    return this.step.shadows;
  }
  /** parte della definizione piena a un certo gradino; sugli schermi poco fitti non si scende oltre misura */
  parte(l = this.level): number {
    const piena = Math.sqrt(PIENO[this.dito ? 0 : 1] / (this.w * this.h));
    // se manca poco alla misura esatta si tiene quella: riscalare di un soffio sfoca e basta
    return Math.max(PARTI[l], Math.min(1, 0.65 / this.dpr)) * (piena > 0.9 ? 1 : piena);
  }
  /** milioni di punti da colorare a un certo gradino */
  private punti(l: number): number {
    return (this.w * this.h * this.parte(l) ** 2) / 1e6;
  }
  private prevedi(l: number): number {
    return this.a + this.b * this.punti(l);
  }

  /** Lo schermo in punti veri. Cambiare misura cancella la tela: qui si prende solo nota. */
  resize(w: number, h: number, dpr: number): void {
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this.dpr = dpr;
    this.daApplicare = true;
  }
  /** Da chiamare un attimo prima di ridisegnare, mai dopo: altrimenti si vedrebbe un lampo nero. */
  applica(): void {
    if (!this.daApplicare) return;
    this.daApplicare = false;
    const f = this.parte();
    this.m.misura(Math.max(1, Math.round(this.w * f)), Math.max(1, Math.round(this.h * f)));
  }
  /** Qualcuno ha usato la tela per altro (la foto da condividere): la prossima volta si rimette a misura. */
  rimetti(): void {
    this.daApplicare = true;
  }

  private vai(level: number): void {
    level = Math.max(0, Math.min(ULTIMO, level));
    if (level === this.level) return;
    if (this.parte(level) !== this.parte()) this.daApplicare = true;
    this.level = level;
    this.aspetta = 1;
    this.lente = this.margini = 0;
    this.vuota();
  }
  private vuota(): void {
    this.tempi.length = this.somma = 0;
  }

  /**
   * Mentre carica: `disegna` è un fotogramma di gioco vero. Si prova in piccolo e a definizione piena, aspettando ogni
   * volta la scheda video; quella dei telefoni all'inizio sonnecchia, quindi si insiste finché i tempi non smettono di calare.
   */
  tara(disegna: () => void): void {
    if (this.fissa) return;
    const m = this.m, inizio = m.ora(), fine = 420;
    const giro = (l: number, n: number): number => {
      this.level = l;
      this.daApplicare = true;
      const t: number[] = [], js: number[] = [];
      for (let i = 0; i <= n; i++) {
        const t0 = m.ora();
        disegna();
        const t1 = m.ora();
        m.finito();
        // il primo dopo un cambio di misura non conta
        if (i) { js.push(t1 - t0); t.push(m.ora() - t1); }
        if (i > 1 && m.ora() - inizio > fine) break;
      }
      this.js = mediana(js);
      return mediana(t);
    };
    const piccolo = 6, tetto = this.tetto;
    let p = giro(piccolo, 3);
    // niente scheda video, o quasi: inutile insistere
    if (p > 40) {
      this.disegno = p;
      this.level = ULTIMO;
      this.magra = CURE.length - 1;
      return;
    }
    let g = giro(0, 4);
    for (let i = 0; i < 5 && m.ora() - inizio < fine; i++) {
      const n = giro(0, 4), basta = n > g * 0.93;
      g = Math.min(g, n);
      if (basta) break;
    }
    p = Math.min(p, giro(piccolo, 3));
    this.b = Math.max(0.05, (g - p) / Math.max(0.05, this.punti(0) - this.punti(piccolo)));
    this.a = Math.max(0.3, g - this.b * this.punti(0));
    let l = 0;
    while (l < ULTIMO && this.prevedi(l) > MARGINE) l++;
    // se pesa la parte fissa, sgranare non serve a niente: ci si ferma prima e si toglie qualche rifinitura
    const giusto = PARTI.findIndex((_, i) => this.b * this.punti(i) < MARGINE * 0.55);
    if (l > giusto && giusto >= 0) l = giusto;
    this.magra = Math.max(this.magra, this.a > 12 ? 4 : this.a > 9 ? 3 : this.a > 6.5 ? 2 : this.a > 4.5 ? 1 : 0, this.js > 13 ? 3 : this.js > 9 ? 2 : 0);
    this.level = Math.max(l, tetto);
    this.disegno = this.prevedi(this.level);
    this.daApplicare = true;
  }

  /** Aspetta la scheda video e dice quanto ci ha messo (ms). Va chiamata subito dopo aver disegnato. */
  private cronometra(): number {
    const t = this.m.ora();
    this.m.finito();
    return (this.disegno = this.m.ora() - t);
  }

  /** Da chiamare dopo ogni fotogramma: quanto è durato davvero (s), quanto sono durati i calcoli (ms) e se si sta correndo. */
  frame(dt: number, js: number, corre: boolean): void {
    if (dt <= 0 || dt > 1) return this.vuota();
    if (corre !== this.corre) {
      this.corre = corre;
      this.aspetta = 1;
      this.lente = this.margini = this.sonda = 0;
      this.vuota();
      return;
    }
    this.js += (js - this.js) * 0.1;
    this.tempi.push(dt);
    this.somma += dt;
    if (!corre && !this.fissa) this.risali(dt);
    if (this.somma < FINESTRA) return;
    const n = this.tempi.length, media = this.somma / n;
    const lunghi = this.tempi.filter((t) => t > 1.4 / this.passo).length / n;
    this.fps = 1 / mediana(this.tempi);
    this.vuota();
    if (this.fissa) return;
    if (this.fps > this.passo * 1.1) this.passo = Math.min(60, this.fps);
    if (lunghi < 0.15) {
      this.lente = this.innocenti = 0;
      if (corre && (this.buone += FINESTRA) > 60) this.perdona();
      return;
    }
    if (this.aspetta > 0 && lunghi < 0.9) {
      this.aspetta--;
      return;
    }
    // un inciampo solo non conta; se però va piano davvero non si aspetta
    if (++this.lente < 2 && lunghi < 0.5) return;
    this.buone = 0;
    const video = this.cronometra(), calcoli = this.js > video * 1.3, essenziale = this.magra >= CURE.length - 1;
    if (Math.max(js, this.js, video) < media * 1000 * 0.55 || (calcoli && essenziale)) {
      // si è disegnato in un attimo: è lo schermo che va a questo passo (risparmio energetico), o il processore. Sgranare non serve
      if (++this.innocenti >= 2) {
        this.passo = Math.min(60, Math.max(20, 1 / media));
        this.innocenti = this.lente = 0;
      }
      return;
    }
    if (calcoli) {
      this.magra = Math.max(this.magra, CURA_DI[this.level]) + 1;
      this.aspetta = 1;
      this.lente = 0;
    } else {
      const r = media * this.passo;
      this.vai(this.level + (r > 2.6 ? 3 : r > 1.7 ? 2 : 1));
      this.tetto = this.level;
    }
    scrivi(this.tetto, this.magra);
  }

  /** Un minuto di corsa senza inciampi: si può riprovare un gradino più su. */
  private perdona(): void {
    this.buone = 0;
    if (!this.tetto && !this.magra) return;
    this.tetto = Math.max(0, this.tetto - 1);
    this.magra = Math.max(0, this.magra - 1);
    scrivi(this.tetto, this.magra);
  }

  /** A gioco fermo, due volte al secondo: se il gradino di sopra ci sta comodo si sale. */
  private risali(dt: number): void {
    if (this.level <= this.tetto || (this.sonda += dt) < 0.5) return;
    this.sonda = 0;
    const vero = this.cronometra(), k = vero / this.prevedi(this.level);
    // la prova di adesso vale più di quella fatta mentre caricava
    if (this.prevedi(this.level - 1) * k > MARGINE) {
      this.margini = 0;
      return;
    }
    if (++this.margini >= 2) this.vai(this.level - 1);
  }
}

export const motore = (r: THREE.WebGLRenderer): Motore => {
  const px = new Uint8Array(4);
  return {
    misura: (w, h) => r.setSize(w, h, false),
    finito: () => {
      const gl = r.getContext();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    },
    ora: () => performance.now(),
  };
};

/** Fin dove è arrivato questo telefono le altre volte: [gradino, cura]. */
function leggi(): [number, number] {
  try {
    const v = /^([0-7])\.([0-5])$/.exec(localStorage.getItem(CHIAVE) ?? '');
    return v ? [Number(v[1]), Number(v[2])] : [0, 0];
  } catch {
    return [0, 0];
  }
}
function scrivi(tetto: number, magra: number): void {
  try {
    localStorage.setItem(CHIAVE, `${tetto}.${magra}`);
    localStorage.removeItem('permesso.qualita');
  } catch {
    /* memoria non disponibile */
  }
}
