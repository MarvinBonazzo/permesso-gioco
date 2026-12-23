/** Qualità automatica: tocca solo l'estetica, mai il numero di turisti da schivare. */
import type * as THREE from 'three';

interface Step {
  dpr: number;
  shadows: boolean;
  extras: number;
  reflect: boolean;
}
const STEPS: Step[] = [
  { dpr: 2, shadows: true, extras: 1, reflect: true },
  { dpr: 1.6, shadows: true, extras: 1, reflect: true },
  { dpr: 1.3, shadows: true, extras: 0.7, reflect: true },
  { dpr: 1.05, shadows: true, extras: 0.5, reflect: false },
  { dpr: 0.85, shadows: false, extras: 0.3, reflect: false },
  { dpr: 0.65, shadows: false, extras: 0, reflect: false },
];

export class Quality {
  level: number;
  private w = 1;
  private h = 1;
  private acc = 0;
  private frames = 0;
  private slowRuns = 0;
  private fastRuns = 0;
  private fixed: boolean;
  fps = 60;
  constructor(private r: THREE.WebGLRenderer, forced: string | null) {
    const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
    this.fixed = forced !== null;
    this.level = forced === 'alta' ? 0 : forced === 'media' ? 2 : forced === 'bassa' ? 4 : coarse ? 1 : 0;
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
  /** Una finestra di un secondo sotto soglia fa scendere di un gradino; per risalire ne servono otto buone. */
  frame(dt: number, playing: boolean): void {
    if (!playing || dt <= 0) return;
    this.acc += dt;
    this.frames++;
    if (this.acc < 1) return;
    this.fps = this.frames / this.acc;
    this.acc = 0;
    this.frames = 0;
    if (this.fixed) return;
    if (this.fps < 50) {
      this.fastRuns = 0;
      if (++this.slowRuns >= 2 || this.fps < 34) {
        this.slowRuns = 0;
        if (this.level < STEPS.length - 1) {
          this.level++;
          this.apply();
        }
      }
    } else {
      this.slowRuns = 0;
      if (this.fps > 57 && ++this.fastRuns >= 8 && this.level > 0) {
        this.fastRuns = -20;
        this.level--;
        this.apply();
      }
    }
  }
}
