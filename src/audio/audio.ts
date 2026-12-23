/** Interfaccia sonora: per ora muta, il motore vero arriva dopo il prototipo. */
export class GameAudio {
  muted = false;
  unlock(): void {}
  setMuted(m: boolean): void { this.muted = m; }
  level(_n: number): void {}
  start(_level: number): void {}
  stop(): void {}
  hit(_left: number): void {}
  near(_streak: number): void {}
  side(): void {}
  dash(): void {}
  brake(): void {}
  step(_foot: number, _bare: boolean): void {}
  laundry(): void {}
  lose(): void {}
  laugh(): void {}
  flash(): void {}
  win(): void {}
  mumble(_text: string): void {}
  update(_dt: number, _s: { running: boolean; crowd: number; place: string }): void {}
  suspend(_on: boolean): void {}
}
