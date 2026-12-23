/** Tastiera, mouse e dito. Con un pollice solo si fa tutto. */
import { LANE_HALF } from './game/levels';
import { emptyInput, type Input } from './game/sim';

interface Ptr {
  id: number;
  x: number;
  y: number;
  t: number;
  /** posizione laterale da cui è partito il trascinamento */
  base: number;
  startX: number;
  moved: number;
  drag: boolean;
  hist: { t: number; x: number; y: number }[];
  locked: number;
  flicked: boolean;
}

export class Controls {
  readonly input: Input = emptyInput();
  private keys = new Set<string>();
  private ptrs = new Map<number, Ptr>();
  private side = false;
  private dash = false;
  private brake = false;
  /** metri per pixel CSS, aggiornato dalla scena */
  scale = 0.015;
  enabled = false;
  heroX = 0;
  onAnyPress: (() => void) | null = null;
  onKey: ((code: string) => void) | null = null;

  constructor(private el: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && this.enabled) e.preventDefault();
      this.onAnyPress?.();
      this.keys.add(e.code);
      if (this.enabled) {
        if (e.code === 'Space') this.side = true;
        if (e.code === 'KeyW' || e.code === 'ArrowUp') this.dash = true;
        if (e.code === 'KeyS' || e.code === 'ArrowDown') this.brake = true;
      }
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
    this.side = this.dash = this.brake = false;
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
      id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, base: this.heroX, startX: e.clientX,
      moved: 0, drag, hist: [{ t: e.timeStamp, x: e.clientX, y: e.clientY }], locked: 0, flicked: false,
    });
  }

  private move(e: PointerEvent): void {
    const p = this.ptrs.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    const evs = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
    for (const q of evs.length ? evs : [e]) {
      p.moved += Math.hypot(q.clientX - p.x, q.clientY - p.y);
      p.x = q.clientX;
      p.y = q.clientY;
      p.hist.push({ t: q.timeStamp, x: q.clientX, y: q.clientY });
    }
    while (p.hist.length > 2 && p.hist[0].t < e.timeStamp - 110) p.hist.shift();
    const a = p.hist[0];
    const dt = Math.max(8, e.timeStamp - a.t);
    const dx = p.x - a.x;
    const dy = p.y - a.y;
    const vy = dy / dt;
    if (p.locked !== 0) {
      // si riarma quando il dito rallenta o cambia verso
      if (Math.abs(vy) < 0.16 || Math.sign(vy) !== p.locked) p.locked = 0;
    } else if (Math.abs(dy) > 30 && Math.abs(vy) > 0.42 && Math.abs(dy) > Math.abs(dx) * 1.35) {
      if (dy < 0) this.dash = true;
      else this.brake = true;
      p.locked = Math.sign(dy);
      p.flicked = true;
    }
  }

  private up(e: PointerEvent): void {
    const p = this.ptrs.get(e.pointerId);
    if (!p) return;
    this.ptrs.delete(e.pointerId);
    if (!p.flicked && e.timeStamp - p.t < 230 && p.moved < 14) this.side = true;
  }

  /** Da chiamare una volta per passo di simulazione: gli impulsi valgono una volta sola. */
  poll(simX: number): Input {
    this.heroX = simX;
    const i = this.input;
    i.side = this.side;
    i.dash = this.dash;
    i.brake = this.brake;
    this.side = this.dash = this.brake = false;
    const l = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const r = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    i.dir = (r ? 1 : 0) - (l ? 1 : 0);
    i.target = null;
    if (i.dir === 0) {
      for (const p of this.ptrs.values()) {
        if (!p.drag) continue;
        const lim = LANE_HALF - 0.3;
        let want = p.base + (p.x - p.startX) * this.scale;
        // oltre il muro il dito scivola a vuoto: appena torna indietro il personaggio risponde
        if (want > lim) { p.base -= want - lim; want = lim; }
        if (want < -lim) { p.base -= want + lim; want = -lim; }
        i.target = want;
      }
    } else for (const p of this.ptrs.values()) { p.base = simX; p.startX = p.x; }
    return i;
  }
}
