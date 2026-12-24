/** Qualità automatica: tocca solo l'estetica, mai il numero di turisti da schivare. */
import type * as THREE from 'three';

interface Step {
  dpr: number;
  shadows: boolean;
  /** quante comparse di contorno, 0..1 */
  extras: number;
  reflect: boolean;
  /** fin dove (m) i personaggi sono rifiniti, e oltre quanto ne resta solo la sagoma */
  vicino: number;
  lontano: number;
}
const STEPS: Step[] = [
  { dpr: 2, shadows: true, extras: 1, reflect: true, vicino: 15, lontano: 36 },
  { dpr: 1.6, shadows: true, extras: 1, reflect: true, vicino: 11, lontano: 30 },
  { dpr: 1.3, shadows: true, extras: 0.7, reflect: true, vicino: 8, lontano: 24 },
  { dpr: 1.05, shadows: true, extras: 0.45, reflect: true, vicino: 6, lontano: 18 },
  { dpr: 0.85, shadows: true, extras: 0.2, reflect: false, vicino: 4, lontano: 14 },
  { dpr: 0.65, shadows: false, extras: 0, reflect: false, vicino: 3, lontano: 11 },
];
const ULTIMO = STEPS.length - 1;
/** Sul telefono si parte leggeri: meglio scoprire che ce la fa, che cominciare a scatti. */
const TELEFONO = { inizio: 2, massimo: 1 };
const CHIAVE = 'permesso.qualita';

export class Quality {
  level: number;
  fps = 60;
  private w = 1;
  private h = 1;
  private fixed: boolean;
  private tempi: number[] = [];
  private somma = 0;
  /** finestre da ignorare: appena si carica o si cambia qualcosa il telefono ha altro da fare */
  private aspetta = 2;
  private lente = 0;
  private buone = 0;
  /** gradino più alto permesso: se salendo rallenta, non ci riprova più */
  private tetto: number;
  private prova = 0;
  /** fotogrammi al secondo prima dell'ultima discesa: se scendere non serve, la colpa non è della grafica */
  private prima = 0;
  private inutili = 0;
  /** quanti fotogrammi concede lo schermo: 60, o 30 col risparmio energetico */
  private passo = 60;

  constructor(private r: THREE.WebGLRenderer, forced: string | null) {
    const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
    this.fixed = forced !== null;
    this.tetto = coarse ? TELEFONO.massimo : 0;
    this.level = forced === 'alta' ? 0 : forced === 'media' ? 2 : forced === 'bassa' ? 4 : (leggi() ?? (coarse ? TELEFONO.inizio : 0));
  }
  get step(): Step {
    return STEPS[this.level];
  }
  get shadows(): boolean {
    return this.step.shadows;
  }
  resize(w: number, h: number): void {
    this.w = w;
    this.h = h;
    this.apply();
  }
  private apply(): void {
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.step.dpr));
    this.r.setSize(this.w, this.h, false);
  }
  private vai(level: number): void {
    this.level = Math.max(0, Math.min(ULTIMO, level));
    this.apply();
    this.aspetta = 1;
    this.lente = this.buone = 0;
  }

  /**
   * Da chiamare a ogni fotogramma con la sua durata vera (s). Conta il fotogramma tipico, non la media:
   * un singolo inciampo non deve far peggiorare l'immagine. `gioca` = si corre; sul titolo si può solo scendere.
   */
  frame(dt: number, gioca: boolean, titolo = false): void {
    if ((!gioca && !titolo) || dt <= 0 || dt > 1) {
      this.tempi.length = this.somma = 0;
      return;
    }
    this.tempi.push(dt);
    this.somma += dt;
    if (this.somma < 0.8) return;
    this.tempi.sort((a, b) => a - b);
    const fps = (this.fps = 1 / this.tempi[this.tempi.length >> 1]);
    this.tempi.length = this.somma = 0;
    if (this.fixed) return;
    if (this.aspetta > 0) {
      this.aspetta--;
      return;
    }
    const k = fps / this.passo;
    if (this.prima) {
      // scendere è servito a qualcosa?
      this.inutili = fps < this.prima * 1.08 ? this.inutili + 1 : 0;
      this.prima = 0;
      if (this.inutili >= 2) {
        // no: è lo schermo (o il processore) che va a questo passo. Si torna su e ci si accontenta.
        this.inutili = 0;
        this.passo = Math.min(60, Math.max(20, fps));
        this.vai(this.level - 2);
        return;
      }
    }
    if (k < 0.85) {
      this.buone = 0;
      if (++this.lente < 2 && k > 0.68) return;
      if (this.prova > 0) this.tetto = this.level + 1;
      if (this.level < ULTIMO) {
        this.prima = fps;
        this.vai(this.level + (k < 0.45 ? 2 : 1));
        scrivi(this.level);
      }
      return;
    }
    this.lente = 0;
    if (this.prova > 0) this.prova--;
    if (!gioca || k < 0.95) return;
    if (++this.buone === 6) scrivi(this.level);
    if (this.buone >= 12 && this.level > this.tetto) {
      this.vai(this.level - 1);
      this.prova = 14;
    }
  }
}

/** Il gradino giusto per questo telefono, trovato la volta prima. */
function leggi(): number | null {
  try {
    const v = localStorage.getItem(CHIAVE);
    return v !== null && /^[0-5]$/.test(v) ? Number(v) : null;
  } catch {
    return null;
  }
}
function scrivi(level: number): void {
  try {
    localStorage.setItem(CHIAVE, String(level));
  } catch {
    /* memoria non disponibile */
  }
}
