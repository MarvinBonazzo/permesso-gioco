/** Direttore d'orchestra: stati, tempo, eventi della simulazione, camera e schermate. */
import * as THREE from 'three';
import { generateCourse, type Course } from './game/course';
import { COURSE_LEN, GARMENTS, LEVELS, PLAYER } from './game/levels';
import { Sim, STEP, type SimEvent, type SimOptions } from './game/sim';
import { makeBot, type Bot, type BotKind } from './game/bots';
import './render/look';
import { GameView } from './render/view';
import { GameCamera } from './render/camera';
import { cameraYaw, SWAP_S } from './render/path';
import { greyCast } from './render/assets';
import { createCity } from './render/city';
import type { City } from './render/cityApi';
import { Quality } from './render/quality';
import { Controls } from './input';
import { Ui } from './ui/ui';
import { GameAudio } from './audio/audio';
import { TESTI } from './text/testi';
import { load, store, type Save } from './save';
import { ease } from './render/anim';

export type AppState = 'load' | 'title' | 'run' | 'paused' | 'lost' | 'won' | 'menu';

const params = new URLSearchParams(location.search);

export class App {
  readonly canvas = document.getElementById('gioco') as HTMLCanvasElement;
  readonly renderer: THREE.WebGLRenderer;
  readonly cam = new GameCamera();
  readonly ui = new Ui();
  readonly controls: Controls;
  readonly audio = new GameAudio();
  readonly quality: Quality;
  save: Save = load();
  state: AppState = 'load';
  view!: GameView;
  city!: City;
  course!: Course;
  sim!: Sim;
  bot: Bot | null = null;
  botKind = params.get('bot') as BotKind | null;
  seed = 1;
  training = 0;
  speed = Number(params.get('speed') ?? 1);
  time = 0;
  /** secondi reali dall'inizio della scena finale */
  endT = 0;
  errors: string[] = [];
  private acc = 0;
  private last = 0;
  private slow = 0;
  private intro = 1;
  private chatT = 6;
  private lostShown = false;
  private laughed = false;
  private wonShown = false;
  private place = '';
  private contextLost = false;
  private v = new THREE.Vector3();
  private lineAt = 0;

  constructor() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, stencil: true, powerPreference: 'high-performance', alpha: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setClearColor(0xbfd9f2);
    this.quality = new Quality(this.renderer, params.get('q'));
    this.controls = new Controls(this.canvas);
    this.bindUi();
    addEventListener('resize', () => this.resize());
    addEventListener('orientationchange', () => setTimeout(() => this.resize(), 120));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.pause();
        this.audio.suspend(true);
      } else this.audio.suspend(false);
    });
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
      this.pause();
      this.ui.say(TESTI.contestoPerso, 3);
    });
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
      this.view.mats.main.needsUpdate = true;
      this.resize();
    });
  }

  async boot(): Promise<void> {
    this.ui.show('load');
    this.audio.setMuted(this.save.muted || params.has('mute'));
    this.ui.setMuted(this.save.muted);
    this.city = await createCity(this.renderer, (k) => this.ui.progress(k));
    const cast = greyCast();
    this.view = new GameView(cast, this.city);
    this.view.prime();
    this.view.onFlash = () => this.audio.flash();
    this.view.onStep = (f, bare) => this.audio.step(f, bare);
    this.resize();
    this.home();
    const auto = params.get('auto');
    if (auto !== null || this.botKind) this.start(Number(params.get('level') ?? 0) || undefined, Number(params.get('seed') ?? 0) || undefined);
    this.last = performance.now();
    this.renderer.setAnimationLoop((t) => this.frame(t));
  }

  // ---------------------------------------------------------------- comandi dell'interfaccia

  private bindUi(): void {
    const u = this.ui.on;
    u.play = () => this.start();
    u.retry = () => this.start(this.training || undefined);
    u.home = () => this.home();
    u.mute = () => this.toggleMute();
    u.pause = () => this.pause();
    u.resume = () => this.resume();
    u.training = () => {
      this.state = 'menu';
      this.ui.training(params.has('tutto') ? 6 : this.save.reached);
    };
    u.credits = () => {
      this.state = 'menu';
      this.ui.show('credits');
    };
    u.level = (n) => this.start(n);
    u.share = () => void this.share();
    this.controls.onAnyPress = () => this.audio.unlock();
    this.controls.onKey = (code) => {
      if (code === 'KeyM') this.toggleMute();
      if (code === 'Escape' || code === 'KeyP') {
        if (this.state === 'run') this.pause();
        else if (this.state === 'paused') this.resume();
        else if (this.state === 'menu') this.home();
      }
      if (code === 'Enter' || code === 'Space') {
        const focused = document.activeElement instanceof HTMLButtonElement;
        if (focused && code === 'Space') return;
        if (this.state === 'title') this.start();
        else if (this.state === 'lost' && this.lostShown) this.start(this.training || undefined);
        else if (this.state === 'won' && this.wonShown) this.start(this.training || undefined);
        else if (this.state === 'paused') this.resume();
      }
    };
    addEventListener('pointerdown', () => this.audio.unlock(), { capture: true });
  }

  toggleMute(): void {
    this.save.muted = !this.audio.muted;
    this.audio.setMuted(this.save.muted);
    this.ui.setMuted(this.save.muted);
    store(this.save);
  }

  home(): void {
    this.state = 'title';
    this.training = 0;
    this.controls.enabled = false;
    this.seed = 1;
    this.course = generateCourse(this.seed);
    this.sim = new Sim(this.course);
    this.sim.events.length = 0;
    this.view.reset();
    this.view.mode = 'title';
    this.cam.front = 0;
    this.cam.pull = 0;
    this.intro = 1;
    this.ui.hideCards();
    this.ui.show('title');
    this.ui.dark(0);
    this.audio.stop();
    const r = this.save;
    this.ui.setRecord(r.games ? (r.wins ? `${TESTI.record}: ${r.bestPoints} punti, ${r.bestWorn} vestiti su 6` : `${TESTI.record}: ${Math.floor(r.bestMeters)} metri su 600`) : '');
  }

  start(level?: number, seed?: number): void {
    this.training = level ?? 0;
    this.seed = seed ?? ((Math.random() * 0x7fffffff) | 0) + 1;
    this.course = generateCourse(this.seed);
    const opts: SimOptions = level ? { startLevel: level, endLevel: params.has('fino') ? 6 : level } : {};
    this.sim = new Sim(this.course, opts);
    const worn: number = Number(params.get('vestiti') ?? 6);
    this.sim.worn = worn;
    this.bot = this.botKind ? makeBot(this.botKind, this.course, this.seed) : null;
    this.view.reset(worn);
    this.acc = 0;
    this.slow = 0;
    this.endT = 0;
    this.lostShown = this.laughed = this.wonShown = false;
    this.cam.front = 0;
    this.cam.frontSpin = 0;
    this.cam.pull = 0;
    this.cam.shake = 0;
    if (this.state !== 'title') this.intro = Math.min(this.intro, 0);
    this.place = '';
    this.chatT = 5;
    this.state = 'run';
    this.controls.release();
    this.controls.enabled = true;
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.ui.hideCards();
    this.ui.setWorn(worn, false);
    this.ui.show(null);
    this.audio.unlock();
    this.audio.start(this.sim.level.id);
    this.drain();
  }

  pause(): void {
    if (this.state !== 'run') return;
    this.state = 'paused';
    this.controls.enabled = false;
    this.controls.release();
    this.ui.show('pause');
    this.audio.suspend(true);
  }
  resume(): void {
    if (this.state !== 'paused' || this.contextLost) return;
    this.state = 'run';
    this.controls.enabled = true;
    this.ui.show(null);
    this.audio.suspend(false);
    this.last = performance.now();
  }

  private async share(): Promise<void> {
    const { shareResult } = await import('./ui/share');
    await shareResult(this);
  }

  // ---------------------------------------------------------------- eventi

  private drain(): void {
    const ev = this.sim.events;
    for (let i = 0; i < ev.length; i++) this.onEvent(ev[i]);
    ev.length = 0;
  }

  private say(lines: readonly string[], secs = 1.7): void {
    const t = lines[this.lineAt++ % lines.length];
    this.ui.say(t, secs);
    this.audio.mumble(t);
    this.chatT = 7 + Math.random() * 6;
  }

  private onEvent(e: SimEvent): void {
    const sim = this.sim;
    switch (e.type) {
      case 'level': {
        const pl = e.level.place === 'servi' ? 'servi' : e.level.id === 6 ? 'ponte' : 'lungarno';
        this.ui.levelCard(e.level.id, pl !== this.place);
        this.place = pl;
        this.audio.level(e.level.id);
        if (e.level.id > this.save.reached) {
          this.save.reached = e.level.id;
          store(this.save);
        }
        if (e.level.id === 6) this.say(TESTI.dietrofront, 1.6);
        break;
      }
      case 'hit': {
        this.view.onHit(e.tourist, e.garment, e.side);
        this.ui.setWorn(e.left);
        this.cam.shake = 1;
        if (e.left > 0) {
          this.slow = 0.15;
          this.audio.hit(e.left);
          const lines = TESTI.urti[GARMENTS.length - e.left - 1];
          this.lineAt = (Math.random() * lines.length) | 0;
          this.say(lines, 1.8);
        }
        if (navigator.vibrate && !this.bot) {
          try { navigator.vibrate(e.left > 0 ? 60 : [80, 60, 200]); } catch { /* niente vibrazione */ }
        }
        break;
      }
      case 'near': {
        this.view.onNear(e.tourist);
        this.v.copy(this.view.headTop).project(this.cam.cam);
        const names = TESTI.peloSerie;
        const t = e.streak === 1 ? TESTI.pelo : names[Math.min(e.streak - 1, names.length - 1)];
        this.ui.pop(t, (this.v.x * 0.5 + 0.5) * innerWidth + e.side * 40, (-this.v.y * 0.5 + 0.5) * innerHeight - 24, `+${100 * e.streak}`, e.streak > 2 ? 'var(--ocra)' : '');
        this.audio.near(e.streak);
        break;
      }
      case 'laundry': {
        const p = this.view.laundryAt;
        this.view.onLaundry(e.garment, p.x, p.y, p.z);
        this.ui.setWorn(sim.worn);
        this.audio.laundry();
        this.lineAt = (Math.random() * 5) | 0;
        this.say(e.garment ? TESTI.panni : TESTI.panniPieni, 1.4);
        break;
      }
      case 'side': this.audio.side(); break;
      case 'dash':
        this.cam.kick = 1;
        this.audio.dash();
        break;
      case 'brake': this.audio.brake(); break;
      case 'lost': this.lose(); break;
      case 'won': this.win(); break;
      default: break;
    }
  }

  private lose(): void {
    this.state = 'lost';
    this.endT = 0;
    this.controls.enabled = false;
    this.view.setMode('lost', this.sim);
    this.audio.lose();
    this.ui.hideCards();
    if (!this.training) {
      this.save.games++;
      this.save.bestMeters = Math.max(this.save.bestMeters, this.sim.s);
      store(this.save);
    }
  }

  private win(): void {
    if (this.training && this.training < 6) {
      this.ui.trainingDone(TESTI.allenamentoFatto);
      this.controls.enabled = false;
      this.state = 'menu';
      this.audio.stop();
      setTimeout(() => {
        if (this.state === 'menu') this.ui.training(params.has('tutto') ? 6 : this.save.reached);
      }, 1100);
      return;
    }
    this.state = 'won';
    this.endT = 0;
    this.controls.enabled = false;
    this.view.setMode('won', this.sim);
    this.audio.win();
    this.ui.hideCards();
  }

  score(): number {
    const s = this.sim;
    return s.points + Math.round(s.s - s.startS) * 5 + (s.state === 'won' ? s.worn * 500 : 0);
  }

  // ---------------------------------------------------------------- fotogramma

  resize(): void {
    const w = this.canvas.clientWidth || innerWidth;
    const h = this.canvas.clientHeight || innerHeight;
    this.quality.resize(w, h);
    this.cam.resize(w, h);
  }

  private frame(now: number): void {
    const real = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (this.contextLost) return;
    this.tick(real);
    this.quality.frame(real, this.state === 'run');
  }

  /** Un fotogramma di `real` secondi. I test lo chiamano a mano per avere scatti ripetibili. */
  tick(real: number, draw = true): void {
    let dt = real * this.speed;
    const sim = this.sim;
    if (this.state === 'paused') dt = 0;
    this.time += dt;

    if (this.state === 'run') {
      let k = 1;
      if (this.slow > 0) {
        this.slow -= real;
        k = 0.12;
      }
      this.acc += dt * k;
      let guard = 0;
      while (this.acc >= STEP && this.state === 'run' && guard++ < 60) {
        this.acc -= STEP;
        const inp = this.bot ? this.bot.think(sim) : this.controls.poll(sim.x);
        sim.step(inp);
        if (sim.events.length) this.drain();
      }
      if (guard >= 60) this.acc = 0;
      dt *= k;
      this.intro = Math.max(0, this.intro - real * 1.25);
      this.chatT -= dt;
      if (this.chatT <= 0 && !this.ui.talking) {
        this.lineAt = (Math.random() * TESTI.corsa.length) | 0;
        this.say(TESTI.corsa, 1.4);
      }
    } else if (this.state === 'lost') this.lostScene(real);
    else if (this.state === 'won') this.wonScene(real);

    const view = this.view;
    const frozen = this.state === 'lost' && this.endT < 0.5 ? 0.0001 : dt;
    view.update(sim, this.state === 'lost' ? (this.endT < 0.5 ? Math.max(real * 0.9, 0.0001) : dt) : frozen, this.state === 'run' ? this.acc : 0, this.time, this.cam);

    // camera
    const s = sim.s + (this.state === 'run' ? sim.v * this.acc : 0);
    const yaw = cameraYaw(s);
    this.cam.tunnel = s > 266 && s < 300 ? Math.min(ease((s - 266) / 7), 1 - ease((s - 291) / 7)) : 0;
    this.cam.intro = ease(this.intro);
    this.cam.update(real, view.hero.x, view.hero.z, yaw, sim.x);
    this.ui.dark(s > SWAP_S - 5 && s < SWAP_S + 5 ? Math.max(0, 1 - Math.abs(s - SWAP_S) / 3.2) : 0);
    this.ui.flash(view.flash * 0.55);

    // interfaccia
    if (this.state === 'run' || this.state === 'lost') {
      this.ui.setMeters(COURSE_LEN - sim.s);
      this.ui.setSide(sim.side / PLAYER.sideTime, sim.sideCd / PLAYER.sideCd);
    }
    this.v.copy(view.headTop).project(this.cam.cam);
    this.ui.updateBubble(real, (this.v.x * 0.5 + 0.5) * innerWidth, (-this.v.y * 0.5 + 0.5) * innerHeight);
    this.controls.scale = this.metersPerPixel();

    this.city.update(dt, this.time, s, this.cam.cam);
    this.audio.update(real, { running: this.state === 'run', crowd: sim.tourists.length, place: this.place });
    view.shadows = this.quality.shadows;
    if (draw) this.renderer.render(view.scene, this.cam.cam);
  }

  private metersPerPixel(): number {
    // quanto è larga la strada sullo schermo all'altezza del protagonista
    const c = this.cam.cam;
    const d = c.position.distanceTo(this.view.hero);
    const wide = 2 * Math.tan(THREE.MathUtils.degToRad(c.fov / 2)) * c.aspect * d;
    const k = wide / Math.max(1, innerWidth);
    return k * (this.cam.portrait ? 1.3 : 1.55);
  }

  private lostScene(real: number): void {
    const t = (this.endT += real);
    // mezzo secondo di silenzio, poi la camera gli gira davanti
    this.cam.front = ease((t - 0.32) / 0.62);
    this.cam.frontSpin = Math.sin((t - 1) * 0.5) * 0.2 * ease((t - 1.2) / 1.5);
    this.cam.pull = ease((t - 1.1) / 1.6) * 0.55;
    if (!this.lostShown && t > 0.85) {
      this.lostShown = true;
      this.ui.lost(Math.max(1, Math.ceil(COURSE_LEN - this.sim.s)), '');
    }
    if (!this.laughed && t > 0.95) {
      this.laughed = true;
      this.audio.laugh();
    }
  }

  private wonScene(real: number): void {
    const t = (this.endT += real);
    this.cam.front = ease(t / 1.1);
    this.cam.frontSpin = Math.sin(t * 0.45) * 0.22;
    this.cam.pull = ease((t - 1) / 1.5) * 0.4;
    if (t < 3 && Math.random() < real * 26) this.view.confetti();
    if (!this.wonShown && t > 1.9) {
      this.wonShown = true;
      const sim = this.sim;
      const points = this.score();
      const record = !this.training && points > this.save.bestPoints;
      if (!this.training) {
        this.save.games++;
        this.save.wins++;
        this.save.bestMeters = COURSE_LEN;
        this.save.bestPoints = Math.max(points, this.save.bestPoints);
        this.save.bestWorn = Math.max(sim.worn, this.save.bestWorn);
        store(this.save);
      }
      this.ui.won({ title: TESTI.titoli[sim.worn], worn: sim.worn, nears: sim.nears, streak: sim.bestStreak, points, time: sim.t, record });
    }
  }

  /** usato dai test per giocare da soli */
  readonly makeBot = makeBot;
  static readonly levels = LEVELS;
}
