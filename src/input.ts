/** Tastiera, mouse e dito. Con un pollice solo si fa tutto. */
import { LANE_HALF } from './game/levels';
import { emptyInput, type Input } from './game/sim';

/** Col dito basta metà corsa: per attraversare la strada bastano un paio di centimetri di pollice. */
const DITO = 1.45;

interface Ptr {
  id: number;
  x: number;
  /** quanto rende un pixel di trascinamento rispetto al mouse */
  resa: number;
  /** posizione laterale da cui è partito il trascinamento */
  base: number;
  startX: number;
  drag: boolean;
  hist: { t: number; x: number; y: number }[];
  /** ha già frenato con questo gesto: si riarma quando il dito rallenta */
  frenato: boolean;
}

export class Controls {
  readonly input: Input = emptyInput();
  private keys = new Set<string>();
  private ptrs = new Map<number, Ptr>();
  private brake = false;
  /** metri per pixel CSS, aggiornato dalla scena */
  scale = 0.015;
  enabled = false;
  heroX = 0;
  onAnyPress: (() => void) | null = null;
  onKey: ((code: string) => void) | null = null;

  constructor(private el: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (e.repeat || e.target instanceof HTMLInputElement) return; // si sta scrivendo il nome
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && this.enabled) e.preventDefault();
      this.onAnyPress?.();
      this.keys.add(e.code);
      if (this.enabled && (e.code === 'KeyS' || e.code === 'ArrowDown')) this.brake = true;
      this.onKey?.(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.release());
    const opt = { passive: false } as const;
    el.addEventListener('pointerdown', (e) => this.down(e), opt);
    el.addEventListener('pointermove', (e) => this.move(e), opt);
    el.addEventListener('pointerup', (e) => this.up(e), opt);
    el.addEventListener('pointercancel', (e) => this.ptrs.delete(e.pointerId), opt);
    // niente scroll, zoom o menu mentre si gioca
    for (const ev of ['touchstart', 'touchmove', 'gesturestart', 'gesturechange', 'contextmenu', 'selectstart', 'dblclick']) {
      el.addEventListener(ev, (e) => e.preventDefault(), opt);
    }
  }

  release(): void {
    this.keys.clear();
    this.ptrs.clear();
    this.brake = false;
  }

  private down(e: PointerEvent): void {
    this.onAnyPress?.();
    if (!this.enabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    try {
      this.el.setPointerCapture(e.pointerId);
    } catch {
      /* alcuni browser rifiutano la cattura: si gioca lo stesso */
    }
    const drag = ![...this.ptrs.values()].some((p) => p.drag);
    this.ptrs.set(e.pointerId, {
      id: e.pointerId, x: e.clientX, resa: e.pointerType === 'mouse' ? 1 : DITO, base: this.heroX, startX: e.clientX,
      drag, hist: [{ t: e.timeStamp, x: e.clientX, y: e.clientY }], frenato: false,
    });
  }

  private move(e: PointerEvent): void {
    const p = this.ptrs.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    const evs = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
    for (const q of evs.length ? evs : [e]) {
      p.x = q.clientX;
      p.hist.push({ t: q.timeStamp, x: q.clientX, y: q.clientY });
    }
    while (p.hist.length > 2 && p.hist[0].t < e.timeStamp - 110) p.hist.shift();
    const a = p.hist[0];
    const dt = Math.max(8, e.timeStamp - a.t);
    const dx = p.x - a.x;
    const dy = e.clientY - a.y;
    const vy = dy / dt;
    // strisciata decisa verso il basso: di traverso non conta, se no si frena schivando
    if (p.frenato) p.frenato = vy > 0.16;
    else if (dy > 38 && vy > 0.5 && dy > Math.abs(dx) * 1.8) this.brake = p.frenato = true;
  }

  private up(e: PointerEvent): void {
    this.ptrs.delete(e.pointerId);
  }

  /** Da chiamare una volta per passo di simulazione: gli impulsi valgono una volta sola. */
  poll(simX: number): Input {
    this.heroX = simX;
    const i = this.input;
    i.brake = this.brake;
    this.brake = false;
    const l = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const r = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    i.dir = (r ? 1 : 0) - (l ? 1 : 0);
    i.target = null;
    if (i.dir === 0) {
      for (const p of this.ptrs.values()) {
        if (!p.drag) continue;
        const lim = LANE_HALF - 0.3;
        let want = p.base + (p.x - p.startX) * this.scale * p.resa;
        // oltre il muro il dito scivola a vuoto: appena torna indietro il personaggio risponde
        if (want > lim) { p.base -= want - lim; want = lim; }
        if (want < -lim) { p.base -= want + lim; want = -lim; }
        i.target = want;
      }
    } else for (const p of this.ptrs.values()) { p.base = simX; p.startX = p.x; }
    return i;
  }
}
