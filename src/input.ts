/** Tastiera, mouse e dito. Con un pollice solo si fa tutto. */
import { LANE_HALF, PLAYER } from './game/levels';
import { emptyInput, STEP, type Input } from './game/sim';
import { PROVE } from './prove';

/** Col dito basta metà corsa: per attraversare la strada bastano un paio di centimetri di pollice. */
const DITO = 1.45;
const LIM = LANE_HALF - PLAYER.halfFront;

/** i gesti fabbricati da un programma non muovono nessuno: servono un dito, un mouse o una tastiera veri */
const finto = (e: Event): boolean => !e.isTrusted && !PROVE;

interface Ptr {
  id: number;
  x: number;
  /** quanto rende un pixel di trascinamento rispetto al mouse */
  resa: number;
}

/**
 * Il dito non sta mai fermo davvero: trema di un pixel o due e il telefono lo legge a scatti, un po' prima o un po' dopo del fotogramma.
 * Qui il tremolio si spegne: più il gesto è lento più si liscia, più è svelto meno si aspetta (da 6 a 2 centesimi di secondo).
 */
export class Mano {
  private a = 0;
  private b = 0;
  private svelta = 0;
  da(x: number): void {
    this.a = this.b = x;
    this.svelta = 0;
  }
  passo(voluto: number, dt = STEP): number {
    const v = Math.abs(this.a - this.b) * 30;
    this.svelta += (v - this.svelta) * Math.min(1, dt * 25);
    const k = 1 - Math.exp(-dt * (32 + 46 * Math.min(1.6, this.svelta)));
    this.a += (voluto - this.a) * k;
    this.b += (this.a - this.b) * k;
    return this.b;
  }
}

export class Controls {
  readonly input: Input = emptyInput();
  private keys = new Set<string>();
  /** le dita appoggiate, dalla prima all'ultima: guida la prima, e se si alza passa la mano alla seconda */
  private ptrs = new Map<number, Ptr>();
  /** dove il dito vuole il protagonista (m) */
  private voluto = 0;
  /** c'è un trascinamento da finire: anche se il dito si è già alzato lui arriva dove lo si era mandato */
  private segue = false;
  private mano = new Mano();
  /** metri per pixel CSS, aggiornato dalla scena */
  scale = 0.015;
  enabled = false;
  heroX = 0;
  onAnyPress: (() => void) | null = null;
  onKey: ((code: string) => void) | null = null;

  constructor(private el: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (finto(e) || e.repeat || e.target instanceof HTMLInputElement) return; // si sta scrivendo il nome
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && this.enabled) e.preventDefault();
      this.onAnyPress?.();
      this.keys.add(e.code);
      this.onKey?.(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.release());
    const opt = { passive: false } as const;
    el.addEventListener('pointerdown', (e) => this.down(e), opt);
    // il dito può essere rimasto giù dal bottone "Gioca": da lì i movimenti arrivano alla finestra, non alla tela
    addEventListener('pointermove', (e) => this.move(e), opt);
    addEventListener('pointerup', (e) => this.ptrs.delete(e.pointerId), opt);
    addEventListener('pointercancel', (e) => this.ptrs.delete(e.pointerId), opt);
    // niente scroll, zoom o menu mentre si gioca
    for (const ev of ['touchstart', 'touchmove', 'gesturestart', 'gesturechange', 'contextmenu', 'selectstart', 'dblclick']) {
      el.addEventListener(ev, (e) => e.preventDefault(), opt);
    }
  }

  release(): void {
    this.keys.clear();
    this.ptrs.clear();
    this.segue = false;
  }

  private appoggia(e: PointerEvent): void {
    if (!this.ptrs.size) this.riparti(this.heroX);
    this.ptrs.set(e.pointerId, { id: e.pointerId, x: e.clientX, resa: e.pointerType === 'mouse' ? 1 : DITO });
  }
  private riparti(x: number): void {
    this.voluto = x;
    this.mano.da(x);
  }

  private down(e: PointerEvent): void {
    if (finto(e)) return;
    this.onAnyPress?.();
    if (!this.enabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    try {
      this.el.setPointerCapture(e.pointerId);
    } catch {
      /* alcuni browser rifiutano la cattura: si gioca lo stesso */
    }
    this.appoggia(e);
  }

  private move(e: PointerEvent): void {
    if (!this.enabled || finto(e)) return;
    const p = this.ptrs.get(e.pointerId);
    if (!p) {
      // un dito che era già giù quando è cominciata la partita: guida anche quello
      if (e.pointerType !== 'mouse' && e.buttons) this.appoggia(e);
      return;
    }
    const dx = e.clientX - p.x;
    p.x = e.clientX;
    if (p !== this.ptrs.values().next().value) return;
    // si somma pixel per pixel: se la camera si muove, quello che si è già trascinato non cambia. Oltre il muro il dito scivola a vuoto
    this.voluto = Math.max(-LIM, Math.min(LIM, this.voluto + dx * this.scale * p.resa));
    this.segue = true;
  }

  /** Da chiamare una volta per passo di simulazione. */
  poll(simX: number): Input {
    this.heroX = simX;
    const i = this.input;
    const l = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const r = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    i.dir = (r ? 1 : 0) - (l ? 1 : 0);
    i.target = null;
    if (i.dir) {
      this.riparti(simX);
      this.segue = false;
    } else if (this.segue) {
      i.target = this.mano.passo(this.voluto);
      if (!this.ptrs.size && Math.abs(this.voluto - simX) < 0.01) this.segue = false;
    }
    return i;
  }
}
