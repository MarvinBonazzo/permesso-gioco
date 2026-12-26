/** Direttore d'orchestra: stati, tempo, eventi della simulazione, camera e schermate. */
import * as THREE from 'three';
import { generaTappa, generateCourse, usaPercorso, usaTappa, type Course } from './game/course';
import { COURSE_LEN, GARMENTS, LEVELS, livello, livelliInfiniti, MODI, modo, PERCORSI, PERCORSO, percorsoDi, percorsoDiTappa, PUNTI, puntiPelo, siSpiega, TAPPA, TELEFONO, type ModoId, type PercorsoId } from './game/levels';
import { Tappe } from './game/tappe';
import { Sim, STEP, type Premio, type SimEvent, type SimOptions } from './game/sim';
import { makeBot, type Bot, type BotKind } from './game/bots';
import { GameView } from './render/view';
import { GameCamera } from './render/camera';
import { cameraYaw, mondoDi, SWAP_S, UTURN, UTURN_END, type WorldId } from './render/path';
import { greyCast } from './render/assets';
import { createCity } from './render/city';
import type { City } from './render/cityApi';
import { motore, Quality } from './render/quality';
import { Controls } from './input';
import { Ui } from './ui/ui';
import type { Esito } from './ui/soprannome';
import { credibile } from './classifica/regole';
import { GameAudio } from './audio/audio';
import { TESTI } from './text/testi';
import { PROVE } from './prove';
import { Segnapassi } from './traccia';
import type { Finita } from './classifica/pannello';
import { aperto, load, primato, sbloccati, store, type Primato, type Save } from './save';
import { ease } from './render/anim';

export type AppState = 'load' | 'title' | 'run' | 'paused' | 'lost' | 'won' | 'menu';

const params = new URLSearchParams(location.search);
/** dove ci si ferma ad aspettare il Lungarno, se la rete è lenta */
const ATTESA_S = 259;
const inizio = (id: ModoId): WorldId => mondoDi(PERCORSI.find((p) => p.id === (id === 'infinita' ? percorsoDiTappa(0) : id))!.livelli[0].place);
/** percorso chiesto dall'indirizzo: serve ai test e a chi condivide un link */
const CHIESTO: ModoId | null = MODI.find((p) => p === params.get('percorso')) ?? (params.get('level') ? percorsoDi(Number(params.get('level'))) : null);

/** partite truccate dall'indirizzo (prove, allenamenti, aiuti): non valgono per la classifica */
const TRUCCATA = ['bot', 'seed', 'level', 'speed', 'vestiti', 'fino'].some((k) => params.has(k));

/** la festa all'arrivo secondo i vestiti rimasti: coriandoli e fuochi al secondo, e quanto dura prima dei punti */
const FESTA = [
  { coriandoli: 0, fuochi: 0, dura: 2.6 },
  { coriandoli: 1.2, fuochi: 0, dura: 2.8 },
  { coriandoli: 9, fuochi: 0, dura: 2.9 },
  { coriandoli: 18, fuochi: 0.5, dura: 3.1 },
  { coriandoli: 26, fuochi: 1.2, dura: 3.4 },
  { coriandoli: 34, fuochi: 2.1, dura: 3.8 },
  { coriandoli: 46, fuochi: 3.6, dura: 4.6 },
] as const;
/** corsa infinita: il sipario si chiude e si riapre in questi secondi, e ogni tanti metri si festeggia */
const SIPARIO = { chiude: 0.42, apre: 0.5 } as const, TRAGUARDI = 1000;
/** quando capitano insieme, la scritta del premio che pesa di più vince */
const PESO: Record<Premio, number> = { fiorino: 1, scarto: 3.5, infilata: 4, mimo: 5.5, bravo: 6.5, calciante: 5, tris: 6, pieno: 7, pulito: 8, intatto: 9 };

export class App {
  readonly canvas = document.getElementById('gioco') as HTMLCanvasElement;
  readonly renderer: THREE.WebGLRenderer;
  readonly cam = new GameCamera();
  readonly ui = new Ui();
  readonly controls: Controls;
  readonly audio = new GameAudio();
  readonly quality: Quality;
  save: Save = load();
  /** percorso scelto sul titolo: vale appena il suo luogo è pronto */
  percorso: ModoId = CHIESTO ?? ((this.save.percorso === 'infinita' ? sbloccati(this.save) : aperto(this.save, this.save.percorso)) ? this.save.percorso : PERCORSI[0].id);
  state: AppState = 'load';
  view!: GameView;
  city!: City;
  course!: Course;
  sim!: Sim;
  bot: Bot | null = null;
  botKind = PROVE ? (params.get('bot') as BotKind | null) : null;
  seed = 1;
  training = 0;
  /** si gioca col dito: tempo un filo più lento, segni a terra che compaiono prima, sfiorate perdonate */
  readonly dito = matchMedia('(pointer: coarse)').matches;
  speed = Number(params.get('speed') ?? (this.dito ? TELEFONO.tempo : 1));
  time = 0;
  /** secondi reali dall'inizio della scena finale */
  endT = 0;
  errors: string[] = [];
  /** camera libera, per fotografare la città dai test */
  libera: { x: number; y: number; z: number; a: number; b: number; c: number; f: number } | null = null;
  private acc = 0;
  private last = 0;
  private slow = 0;
  private intro = 1;
  private chatT = 6;
  private lostShown = false;
  private laughed = false;
  private wonShown = false;
  private brindato = false;
  private readonly tappe = new Tappe();
  /** quanto è chiuso il sipario fra una tappa e l'altra, 0..1 */
  private sipario = 0;
  private migliaia = 0;
  private place = '';
  private contextLost = false;
  private attesa = false;
  private v = new THREE.Vector3();
  /** le battute escono come da un mazzo di carte: finché non son finite un se ne ripete nessuna */
  private mazzi = new WeakMap<readonly string[], string[]>();
  private annusato = false;
  private battutaA = 0;

  constructor() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, stencil: true, powerPreference: 'high-performance', alpha: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setClearColor(0xbfd9f2);
    // il controllo degli errori ferma il telefono a ogni programma nuovo: serve solo mentre si sviluppa
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    this.quality = new Quality(motore(this.renderer), params.get('q'), this.dito);
    this.controls = new Controls(this.canvas);
    this.bindUi();
    // cambiare misura alla tela la cancella: qui si prende solo nota, ci pensa il prossimo fotogramma un attimo prima di disegnare
    const cambiata = (): void => { this.cambiata = true; };
    addEventListener('resize', cambiata);
    addEventListener('orientationchange', () => setTimeout(cambiata, 120));
    if (typeof ResizeObserver !== 'undefined') {
      const oss = new ResizeObserver((e) => {
        const b = e[0].devicePixelContentBoxSize?.[0];
        this.punti = b ? [b.inlineSize, b.blockSize] : null;
        cambiata();
      });
      try { oss.observe(this.canvas, { box: 'device-pixel-content-box' }); } catch { oss.observe(this.canvas); }
    }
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
      this.quality.rimetti();
    });
  }

  async boot(): Promise<void> {
    this.ui.show('load');
    this.ui.prova(true);
    this.audio.setMuted(this.save.muted || params.has('mute'));
    this.ui.setMuted(this.save.muted);
    this.scegli(this.percorso);
    // la chiave di chi gioca serve prima di partire: da lei nasce la strada
    const registro = import('./classifica/archivio').then((a) => a.registro()).then((r) => { this.registro = r; }).catch(() => undefined);
    this.city = await createCity(this.renderer, (k) => this.ui.progress(k), inizio(this.percorso));
    const cast = greyCast();
    this.view = new GameView(cast, this.city);
    this.view.prime(this.renderer, this.cam.cam);
    if (this.dito) this.view.preavviso = TELEFONO.preavviso;
    this.view.onFlash = () => this.audio.flash();
    this.view.onFuoco = (ghiaccio, lato) => this.audio.fiammata(ghiaccio, lato);
    this.view.ostacoli.onSuono = (o, lato) => { if (this.state === 'run') this.audio.ostacolo(o, lato); };
    this.view.onStep = (f, bare) => this.audio.step(f, bare);
    await Promise.race([registro, new Promise((ok) => setTimeout(ok, 4000))]);
    this.ui.prova(false);
    this.home();
    this.tara();
    if (params.has('fps')) this.contagiri();
    this.last = performance.now();
    this.renderer.setAnimationLoop((t) => this.frame(t));
    this.audio.prepara();
    void this.codicePerTelefono();
    const auto = params.get('auto');
    if (auto !== null || this.botKind) this.start(Number(params.get('level') ?? 0) || undefined, Number(params.get('seed') ?? 0) || undefined);
  }

  /** Prova quanto disegna in fretta questo telefono, sulla strada vista come quando si corre: è ancora coperta dalla schermata di caricamento. */
  private tara(): void {
    this.intro = 0;
    this.quality.tara(() => this.tick(0));
    this.intro = 1;
    if (this.quality.comoda) this.city.filtro(8);
  }

  /** `?fps` nell'indirizzo: quanto va veloce e a che definizione, per capire cosa succede su un telefono che non ho sottomano. */
  private contagiri(): void {
    const d = document.createElement('div'), q = this.quality;
    d.style.cssText = 'position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom) + 4px);transform:translateX(-50%);z-index:99;padding:3px 9px;border-radius:9px;background:#000b;color:#fff;font:12px/1.4 monospace;text-align:center;pointer-events:none;white-space:nowrap';
    document.body.append(d);
    setInterval(() => {
      const c = this.canvas;
      d.innerHTML = `${q.fps.toFixed(0)} fps &middot; ${c.width}x${c.height} (${Math.round(q.parte() * 100)}%)<br>gradino ${q.level} &middot; cura ${q.magra} &middot; calcoli ${q.js.toFixed(1)} &middot; disegno ${q.disegno.toFixed(1)} ms`;
    }, 500);
  }

  /** Avviato da GIOCA.bat: sul titolo compare il QR per aprirlo dal telefono sulla stessa rete. */
  private async codicePerTelefono(): Promise<void> {
    const url = params.get('telefono');
    if (!url || !/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || !/^http:\/\/[\d.]+:\d+\/$/.test(url)) return;
    const { default: qrcode } = await import('qrcode-generator');
    const q = qrcode(0, 'M');
    q.addData(url);
    q.make();
    this.ui.setQr(q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }), `<span>${TESTI.telefono}</span>`);
  }

  // ---------------------------------------------------------------- comandi dell'interfaccia

  private bindUi(): void {
    const u = this.ui.on;
    u.play = () => {
      this.schermoIntero();
      this.start();
    };
    u.retry = () => this.start(this.training || undefined);
    u.route = (id) => void this.cambia(id);
    u.next = () => {
      const n = this.dopo;
      if (n) void this.cambia(n, true);
    };
    u.home = () => this.home();
    u.mute = () => this.toggleMute();
    u.pause = () => this.pause();
    u.resume = () => this.resume();
    u.training = () => {
      this.state = 'menu';
      this.ui.training(this.percorsi, this.aperto);
    };
    u.credits = () => {
      this.state = 'menu';
      this.ui.show('credits');
    };
    u.level = (n) => this.start(n);
    u.back = () => this.indietro();
    u.board = () => this.classifica();
    // dalla scheda dell'arrivo: mandato il nome si vede la classifica, coi bottoni sotto
    u.nick = async (nome) => {
      const r = await this.manda(nome);
      if (r.ok && this.state === 'won') this.classifica(r.testo);
      return r;
    };
    u.skip = () => {
      this.partita = null;
      this.ui.chiede(false);
      this.ui.soprannome.vuoto();
      this.classifica();
    };
    u.opened = () => (this.state === 'won' ? this.scheda() : this.home());
    u.share = () => void this.share();
    this.controls.onAnyPress = () => this.audio.unlock();
    this.controls.onKey = (code) => {
      if (code === 'KeyM') this.toggleMute();
      if (code === 'Escape' || code === 'KeyP') {
        if (this.state === 'run') this.pause();
        else if (this.state === 'paused') this.resume();
        else if (this.state === 'menu') this.indietro();
      }
      if (code === 'Enter' || code === 'Space') {
        const focused = document.activeElement instanceof HTMLButtonElement;
        if (focused && code === 'Space') return;
        if (this.state === 'title') this.start();
        else if (this.state === 'lost' && this.lostShown) this.start(this.training || undefined);
        else if (this.state === 'won' && (this.ui.isOpen('aperti') || this.ui.isOpen('botola'))) this.scheda();
        // finché c'è da scrivere il nome, Invio porta al campo: non deve far ripartire la corsa e buttare via i punti
        else if (this.state === 'won' && this.wonShown && this.partita) this.ui.soprannome.box.querySelector('input')?.focus();
        else if (this.state === 'won' && this.wonShown) this.start(this.training || undefined);
        else if (this.state === 'paused') this.resume();
      }
    };
    addEventListener('pointerdown', () => {
      this.audio.unlock();
      if (this.state === 'won' && this.endT > 1.4) this.salta = true; // chi ha fretta tocca e la festa lascia il posto ai punti
    }, { capture: true });
  }

  /** Sul telefono le barre del browser rubano spazio e pollice: dove si può (Android) si va a schermo intero. */
  private schermoIntero(): void {
    const d = document.documentElement;
    if (!this.dito || document.fullscreenElement || !d.requestFullscreen) return;
    d.requestFullscreen({ navigationUI: 'hide' }).catch(() => { /* il browser non vuole: si gioca lo stesso */ });
  }

  toggleMute(): void {
    this.save.muted = !this.audio.muted;
    this.audio.setMuted(this.save.muted);
    this.ui.setMuted(this.save.muted);
    store(this.save);
  }

  private classifica(fatto?: string): void {
    this.daDove = this.state === 'lost' || this.state === 'won' ? this.state : 'title';
    this.state = 'menu';
    this.ui.setProssimo(this.training ? undefined : this.dopo);
    this.ui.board(this.daDove);
    void import('./classifica/pannello')
      .then((m) => m.apri(this.ui.tavola, { percorso: this.partita?.percorso ?? this.percorso, aperti: this.percorsi, punti: this.partita?.v.punti ?? null, fatto, manda: this.manda }))
      .catch(() => { this.ui.tavola.textContent = TESTI.classifica.zitta; });
  }

  /** Chi non è mai arrivato in fondo ha solo il primo percorso; poi si aprono anche gli altri. */
  private get percorsi(): ModoId[] {
    const tutti = params.has('tutto');
    const p: ModoId[] = PERCORSI.filter((p) => tutti || p.id === CHIESTO || aperto(this.save, p.id)).map((p) => p.id);
    return tutti || sbloccati(this.save) || CHIESTO === 'infinita' ? [...p, 'infinita'] : p;
  }
  /** i livelli da provare in allenamento: quelli già raggiunti, e il primo di ogni percorso */
  private aperto = (id: PercorsoId, n: number): boolean =>
    params.has('tutto') || n <= primato(this.save, id).reached || n === PERCORSI.find((p) => p.id === id)!.livelli[0].id;
  /** il percorso che viene dopo questo */
  private get dopo(): PercorsoId | undefined {
    if (TAPPA >= 0) return undefined;
    const n = PERCORSI[PERCORSI.findIndex((p) => p.id === PERCORSO.id) + 1]?.id;
    return n && this.percorsi.includes(n) ? n : undefined;
  }
  /** i primati del percorso su cui si sta giocando */
  get primato(): Primato {
    return primato(this.save, modo());
  }

  /** Cambia percorso: il luogo si scarica (la prima volta) e compare dietro al titolo. */
  async cambia(id: ModoId, subito = false): Promise<void> {
    this.percorso = id;
    this.save.percorso = id;
    store(this.save);
    const w = inizio(id);
    if (subito) return this.start();
    this.ui.setPercorso(id, this.city.ready(w) ? 1 : 0);
    if (!this.city.ready(w)) await this.city.load(w, (k) => { if (this.percorso === id) this.ui.setPercorso(id, k); });
    // intanto può aver cambiato idea, o essere già partito
    if (this.percorso === id && this.state === 'title' && modo() !== id) this.home();
  }
  /** Mette in scena il percorso scelto; quello che gli serve più avanti si scarica mentre si gioca. */
  private applica(id: ModoId): void {
    this.scegli(id);
    if (this.pronto?.modo !== id) this.pronto = null;
    this.precarica();
  }
  private scegli(id: ModoId): void {
    if (id === 'infinita') usaTappa(0);
    else usaPercorso(id);
  }
  private precarica(): void {
    const livelli = TAPPA < 0 ? LEVELS : [...LEVELS, ...livelliInfiniti(TAPPA + 1)];
    for (const l of livelli) void this.city.load(mondoDi(l.place));
  }

  /** Chiude un pannello: si torna alla scena finale se si veniva da lì, sennò al titolo. */
  private indietro(): void {
    const d = this.daDove;
    this.daDove = 'title';
    if (d === 'title') return this.home();
    this.state = d;
    this.ui.show(d);
  }
  home(): void {
    this.daDove = 'title';
    this.tenda(0);
    this.ui.wait((this.attesa = false), '');
    if (this.city.ready(inizio(this.percorso))) this.applica(this.percorso);
    this.ui.setPercorso(this.percorso);
    // i percorsi aperti e mai provati si fanno notare
    this.ui.setAperti(this.percorsi, sbloccati(this.save) ? this.percorsi.filter((p) => !primato(this.save, p).games) : []);
    this.partita = null;
    this.state = 'title';
    this.training = 0;
    this.controls.enabled = false;
    this.seed = 1;
    this.course = this.nuova(this.seed);
    this.sim = new Sim(this.course);
    this.sim.events.length = 0;
    this.view.reset(undefined, this.course);
    this.view.mode = 'title';
    this.cam.front = 0;
    this.cam.pull = 0;
    this.cam.festa = 0;
    this.intro = 1;
    this.ui.hideCards();
    this.ui.show('title');
    this.audio.menu();
    const r = this.primato;
    this.ui.setRecord(r.games ? (TAPPA >= 0 ? TESTI.infinita.record(Math.floor(r.bestMeters), r.bestPoints) : r.wins ? `${TESTI.record}: ${r.bestPoints} punti, ${r.bestWorn} vestiti su 6` : `${TESTI.record}: ${Math.floor(r.bestMeters)} metri su ${COURSE_LEN}`) : '');
    setTimeout(() => this.prepara(), 500);
    // chi aveva già battuto l'ultimo percorso prima che ci fosse quello segreto
    if (!this.bot && !this.botKind && !this.save.botola && !CHIESTO && !params.has('tutto') && PERCORSI.some((p) => p.segreto && aperto(this.save, p.id))) {
      this.state = 'menu';
      this.botola();
    }
  }

  /** la prossima partita si prepara mentre si guarda il titolo o si è appena perso: su un telefono lento ci vuole mezzo secondo */
  private pronto: { modo: ModoId; seme: number; gettone: string | null; corso: Course } | null = null;
  /** dal gettone al seme, per la chiave di chi gioca qui */
  private registro: ((gettone: string) => number) | null = null;
  /** da questo nasce la strada; senza, la partita non può andare in classifica */
  private gettone: string | null = null;
  private readonly passi = new Segnapassi();
  private prepara(): void {
    if ((this.state !== 'title' && (this.state !== 'lost' || this.training)) || this.pronto) return;
    const { seme, gettone } = this.unSeme();
    this.pronto = { modo: modo(), seme, gettone, corso: this.nuova(seme) };
  }
  private unSeme(): { seme: number; gettone: string | null } {
    if (!this.registro) return { seme: ((Math.random() * 0x7fffffff) | 0) + 1, gettone: null };
    const gettone = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join('');
    return { seme: this.registro(gettone), gettone };
  }
  /** la partita di quel seme, dal primo metro: nella corsa infinita è la prima tappa, a qualunque punto si sia adesso */
  private nuova(seme: number): Course {
    return TAPPA < 0 ? generateCourse(seme) : generaTappa(0, seme);
  }

  start(level?: number, seed?: number): void {
    const id: ModoId = level ? percorsoDi(level) : this.percorso;
    const l0 = PERCORSI.find((p) => p.id === id)?.livelli.find((l) => l.id === level);
    const luogo = l0 ? mondoDi(l0.place) : inizio(id);
    if (!this.city.ready(luogo)) {
      // percorso o allenamento chiesto prima che il luogo sia arrivato
      this.audio.stop();
      this.state = 'load';
      this.ui.show('load');
      void this.city.load(luogo, (k) => this.ui.progress(k)).then(() => this.start(level, seed));
      return;
    }
    this.applica(id);
    if (this.state === 'paused') {
      // si ricomincia dalla pausa: l'audio era fermo e l'orologio pure
      this.audio.suspend(false);
      this.last = performance.now();
    }
    this.training = level ?? 0;
    const p = seed === undefined && (this.pronto?.gettone || !this.registro) ? this.pronto : null, nato = p ?? (seed === undefined ? this.unSeme() : { seme: seed, gettone: null });
    this.pronto = null;
    this.seed = nato.seme;
    this.gettone = nato.gettone;
    this.passi.azzera();
    this.course = p?.corso ?? this.nuova(this.seed);
    if (TAPPA >= 0) this.tappe.chiedi(TAPPA + 1, this.seed);
    this.tenda(0);
    this.migliaia = 0;
    const opts: SimOptions = level ? { startLevel: level, endLevel: params.has('fino') ? LEVELS[LEVELS.length - 1].id : level } : {};
    if (this.dito) opts.grazia = TELEFONO.grazia;
    this.sim = new Sim(this.course, opts);
    const worn: number = Number(params.get('vestiti') ?? 6);
    this.sim.worn = worn;
    this.bot = this.botKind ? makeBot(this.botKind, this.course, this.seed) : null;
    this.view.reset(worn, this.course);
    this.acc = 0;
    this.slow = 0;
    this.endT = 0;
    this.annuncio.quando = -9;
    this.lostShown = this.laughed = this.wonShown = this.annusato = this.brindato = false;
    this.partita = null;
    this.nome = '';
    this.esito = null;
    this.salta = this.festeggiato = this.contato = false;
    this.cam.front = 0;
    this.cam.frontSpin = 0;
    this.cam.pull = 0;
    this.cam.festa = 0;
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
    this.ui.setConto(TAPPA >= 0);
    this.ui.show(null);
    this.audio.unlock();
    this.audio.start(this.sim.level.id, this.avanzata());
    this.drain();
  }

  /** a che punto si è, 0..1: la musica accelera con questo. Nella corsa infinita non arriva mai in fondo */
  private avanzata(): number {
    return TAPPA < 0 ? Math.min(1, this.sim.s / COURSE_LEN) : 1 - Math.exp(-this.sim.metri / 1900);
  }

  /** Corsa infinita: a sipario chiuso si passa alla tappa dopo, coi vestiti, i punti e la posizione di prima. */
  passaTappa(): void {
    const n = TAPPA + 1, corso = this.tappe.prendi(n, this.seed);
    usaTappa(n);
    this.course = corso;
    this.sim = new Sim(corso, { ...this.sim.opts, dopo: this.sim });
    this.bot = this.botKind ? makeBot(this.botKind, corso, this.seed + n) : null;
    this.view.reset(this.sim.worn, corso);
    this.acc = 0;
    this.slow = 0;
    this.cam.shake = 0;
    this.tappe.chiedi(n + 1, this.seed);
    this.precarica();
    this.drain();
  }
  /** Il sipario tondo dei cartoni animati: si chiude attorno a lui e si riapre nel posto nuovo. */
  private tenda(k: number): void {
    if (k === this.sipario && !k) return;
    this.sipario = k;
    if (!k) {
      this.canvas.style.clipPath = '';
      return;
    }
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.v.copy(this.view.hero).setY(0.9).project(this.cam.cam);
    const x = THREE.MathUtils.clamp((this.v.x + 1) / 2, 0.1, 0.9) * w, y = THREE.MathUtils.clamp((1 - this.v.y) / 2, 0.1, 0.9) * h;
    const largo = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
    this.canvas.style.clipPath = `circle(${((1 - ease(k)) * largo).toFixed(1)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`;
  }
  /** Fra una tappa e l'altra: il sipario si chiude negli ultimi metri, e si riapre quando il posto nuovo è pronto. */
  private cambioTappa(real: number): void {
    const sim = this.sim, fine = sim.state === 'won';
    if (fine && this.sipario === 1) {
      const pronto = this.city.ready(mondoDi(livelliInfiniti(TAPPA + 1)[0].place));
      this.ui.wait(!pronto, TESTI.infinita.attesa);
      if (pronto) this.passaTappa();
      return;
    }
    const chiude = fine || COURSE_LEN - sim.s < sim.v * SIPARIO.chiude;
    if (chiude || this.sipario) this.tenda(THREE.MathUtils.clamp(this.sipario + (chiude ? real / SIPARIO.chiude : -real / SIPARIO.apre), 0, 1));
    const k = Math.floor(sim.metri / TRAGUARDI);
    if (k > this.migliaia) {
      this.migliaia = k;
      this.ui.pop(TESTI.infinita.traguardo(k * TRAGUARDI), innerWidth / 2, innerHeight * 0.34, '', 'var(--ocra)');
      this.audio.premio('tris', 0);
    }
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

  /** l'immagine da condividere, per i test */
  async condividi(): Promise<HTMLCanvasElement> {
    return (await import('./ui/share')).componi(this);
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
    let m = this.mazzi.get(lines);
    if (!m?.length) {
      this.mazzi.set(lines, (m = [...lines]));
      for (let i = m.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [m[i], m[j]] = [m[j], m[i]]; }
    }
    const t = m.pop()!;
    this.ui.say(t, secs);
    this.audio.mumble(t);
    this.chatT = 4.5 + Math.random() * 4;
  }
  /** Commenta qualcosa di appena successo, se non sta già parlando: non ogni volta, se no viene a noia. */
  private commenta(lines: readonly string[], quanto: number): void {
    if (!this.ui.talking && Math.random() < quanto) this.say(lines, 1.4);
  }
  /** Di che si parla correndo: di quanto manca, di come s'è vestiti, di dove si è, o di nulla in particolare. */
  private chiacchiera(): readonly string[] {
    const s = this.sim.s, addosso = this.sim.worn, giu = PERCORSO.id === 'inferno';
    if (TAPPA < 0 && COURSE_LEN - s < 65 && Math.random() < 0.6) return TESTI.corsaQuasi;
    if (addosso <= 3 && Math.random() < 0.35) return addosso === 1 ? TESTI.corsaMutande : TESTI.corsaSvestito;
    if (giu) return s > 410 ? TESTI.corsaGhiaccio : TESTI.corsaInferno;
    return Math.random() < 0.45 ? TESTI.corsaLuogo[this.sim.level.place.split('-')[0]] : TESTI.corsa;
  }

  private onEvent(e: SimEvent): void {
    const sim = this.sim;
    switch (e.type) {
      case 'level': {
        const pl = TESTI.livelli[e.level.id - 1].luogo;
        const giro = Math.floor(TAPPA / PERCORSI.length) + 1;
        if (pl !== this.place) this.ui.levelCard(e.level.id, giro > 1 && e.level === LEVELS[0] && TAPPA % PERCORSI.length === 0 ? TESTI.infinita.giro(giro) : undefined);
        this.place = pl;
        this.audio.level(e.level.id);
        if (TAPPA < 0 && e.level.id > this.primato.reached) {
          this.primato.reached = e.level.id;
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
          // o se la prende con chi l'ha urtato, o piange il vestito
          const d = e.tourist.def, giu = PERCORSO.id === 'inferno';
          const cosa = d.cosa === 'tombino' && giu ? 'arca' : d.cosa ?? (d.botte ? 'botte' : d.cane ? (giu ? 'cerbero' : 'bassotto') : d.masso ? 'masso' : d.bandiera ? (giu ? 'insegna' : 'alfiere') : d.mimo ? 'mimo' : d.vagone !== undefined ? 'trenino' : d.group === 6 && Math.random() < 0.4 ? 'trecarte' : '');
          const suo = cosa ? TESTI.colpa[cosa] : Math.random() < 0.5 ? TESTI.colpa[this.view.chi(d)] : undefined;
          this.say(d.fuoco && !cosa ? (sim.s > 400 ? TESTI.gelato : TESTI.bruciato) : suo ?? TESTI.urti[GARMENTS.length - e.left - 1], 1.8);
        }
        if (navigator.vibrate && !this.bot) {
          try { navigator.vibrate(e.left > 0 ? 60 : [80, 60, 200]); } catch { /* niente vibrazione */ }
        }
        break;
      }
      case 'near': {
        this.view.onNear(e.tourist);
        const names = TESTI.peloSerie, prima = e.clear < 0.03 ? TESTI.sfioratissimo : this.aCaso(TESTI.sfiorate);
        this.annuncia(e.streak === 1 ? prima : names[Math.min(e.streak - 1, names.length - 1)], puntiPelo(e.streak), e.streak > 2 ? 3 : 2, e.side, e.streak > 2);
        this.audio.near(e.streak);
        if (e.streak >= 4) this.commenta(TESTI.bravate, 0.5);
        break;
      }
      case 'premio': {
        this.view.onPremio(e.che, e.x, e.s, e.lato, e.grado);
        const lode = e.che === 'bravo';
        this.annuncia(lode ? TESTI.lodi[e.grado - 1] : e.che === 'scarto' ? this.aCaso(TESTI.scarti) : TESTI.premi[e.che], e.punti, PESO[e.che], e.lato, e.che !== 'infilata' && e.che !== 'scarto', lode ? e.grado : 0);
        this.audio.premio(e.che, e.grado);
        if (lode) { this.ui.gloria(e.grado); if (e.grado > 1) this.commenta(TESTI.bravate, 0.6); }
        else if (e.che === 'calciante' || e.che === 'mimo') this.commenta(TESTI.dribbling, 0.3);
        else if (e.che === 'tris') this.commenta(TESTI.ricco, 0.8);
        break;
      }
      case 'laundry': {
        const p = this.view.laundryAt;
        this.view.onLaundry(e.garment, p.x, p.y, p.z);
        this.ui.setWorn(sim.worn);
        this.audio.laundry();
        if (e.garment) this.annuncia(TESTI.premi.panni, PUNTI.panni, 5, 0, true);
        this.say(e.garment ? TESTI.panni : TESTI.panniPieni, 1.4);
        break;
      }
      case 'lost': this.lose(); break;
      case 'won': if (TAPPA < 0) this.win(); break; // nella corsa infinita non si arriva mai: si cambia posto
      default: break;
    }
  }

  /** una parola a caso, ma mai la stessa due volte di fila */
  private aCaso(parole: readonly string[]): string {
    let t = '';
    do t = parole[(Math.random() * parole.length) | 0]; while (t === this.ultimaParola);
    return (this.ultimaParola = t);
  }
  private ultimaParola = '';
  private annuncio = { quando: -9, punti: 0, peso: 0, testo: '', oro: false, lode: 0 };
  /** I punti volano sopra la testa. Più cose nello stesso momento fanno una scritta sola: vince la più bella e i punti si sommano. */
  private annuncia(testo: string, punti: number, peso: number, lato: number, oro: boolean, lode = 0): void {
    const a = this.annuncio, insieme = this.time - a.quando < 0.42;
    if (insieme) punti += a.punti;
    if (insieme && a.peso > peso) ({ testo, peso, oro, lode } = a);
    this.annuncio = { quando: this.time, punti, peso, testo, oro, lode };
    this.v.copy(this.view.headTop).project(this.cam.cam);
    this.ui.pop(testo, (this.v.x * 0.5 + 0.5) * innerWidth + lato * 40, (-this.v.y * 0.5 + 0.5) * innerHeight - 24, `+${punti}`, oro ? 'var(--ocra)' : '', insieme, lode);
  }

  private lose(): void {
    this.state = 'lost';
    this.endT = 0;
    this.battutaA = 3.1;
    this.controls.enabled = false;
    this.view.setMode('lost', this.sim);
    this.audio.lose();
    this.ui.hideCards();
    this.registra();
    if (!this.training) {
      const r = this.primato;
      r.games++;
      r.bestMeters = Math.max(r.bestMeters, TAPPA < 0 ? this.sim.s : this.sim.metri);
      this.record = TAPPA >= 0 && this.score() > r.bestPoints;
      if (this.record) r.bestPoints = this.score();
      store(this.save);
    }
  }

  private win(): void {
    if (this.training && livello(this.training).to < COURSE_LEN) {
      this.ui.trainingDone(TESTI.allenamentoFatto);
      this.controls.enabled = false;
      this.state = 'menu';
      this.audio.stop();
      setTimeout(() => {
        if (this.state === 'menu') this.ui.training(this.percorsi, this.aperto);
      }, 1100);
      return;
    }
    this.state = 'won';
    this.endT = 0;
    this.controls.enabled = false;
    this.view.setMode('won', this.sim);
    this.ui.setMeters(0);
    this.audio.win(this.sim.worn);
    this.ui.hideCards();
    this.registra();
    this.conta();
  }

  score(): number {
    const s = this.sim;
    return s.points + Math.floor(s.metri) * PUNTI.metro + (s.state === 'won' && TAPPA < 0 ? PUNTI.arrivo + s.worn * PUNTI.vestito : 0);
  }

  /** la partita appena finita, finché non la si mette in classifica col soprannome scelto */
  private partita: Finita | null = null;
  /** il nome di questa partita e com'è finita in classifica: vanno anche sull'immagine da condividere */
  private nome = '';
  esito: Esito | null = null;
  get chi(): string {
    return this.nome || (this.sim.state === 'won' ? this.ui.soprannome.nome : '');
  }
  /** la schermata da cui si è aperta la classifica: "Indietro" ci riporta, così "Riprova" resta a portata di dito */
  private daDove: 'title' | 'lost' | 'won' = 'title';
  /** Partita vera, finita bene o male: si tiene da parte, e chi ha giocato sceglie se e con che nome metterla in classifica. */
  private registra(): void {
    this.ui.setPosto(TESTI.classifica.titolo);
    this.partita = null;
    const s = this.sim, vinto = s.state === 'won', { gettone } = this, xs = this.passi.copia();
    if (this.training || this.bot || TRUCCATA || !gettone || !xs) return;
    this.partita = { percorso: modo(), gettone, xs, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), v: { punti: this.score(), metri: Math.floor(s.metri), vestiti: vinto ? s.worn : 0, tempo: Math.round(s.tempo * 10) / 10, tel: this.dito } };
    if (!credibile(this.partita.v, modo())) this.partita = null; // zero punti: non c'è niente da condividere
    else {
      this.ui.setPosto(TESTI.classifica.invito);
      // la prova si prepara intanto che c'è la scena finale: quando si preme Invio è già pronta
      const p = this.partita;
      setTimeout(() => void import('./classifica/pannello').then((m) => m.prepara(p)).catch(() => undefined), 2500);
    }
  }
  private manda = async (nome: string): Promise<Esito> => {
    const p = this.partita;
    if (!p) return { ok: false, testo: TESTI.classifica.errori.rete };
    const r = await (await import('./classifica/pannello')).condividi(p, nome);
    if (r.ok && this.partita === p) {
      this.partita = null;
      this.nome = nome;
      this.esito = r;
      this.ui.chiede(false);
      this.ui.setPosto(`${TESTI.classifica.titolo}: ${r.posto}`);
      this.ui.soprannome.condivisa(nome, r.testo); // mandata dalla classifica: il modulo sulla scheda dell'arrivo non serve più
    }
    return r;
  };

  // ---------------------------------------------------------------- fotogramma

  private cambiata = true;
  /** la tela in punti veri dello schermo, se il browser li dice: anche mezzo punto di differenza sfoca tutto */
  private punti: [number, number] | null = null;
  /** Mette a misura tela e inquadratura. */
  resize(): void {
    this.cambiata = false;
    const c = this.canvas, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight, d = window.devicePixelRatio || 1, p = this.punti;
    this.largo = Math.max(1, innerWidth);
    if (p && Math.abs(p[0] - w * d) < 2 && Math.abs(p[1] - h * d) < 2) this.quality.resize(p[0], p[1], d);
    else this.quality.resize(Math.round(w * d), Math.round(h * d), d);
    this.cam.resize(w, h);
  }

  private frame(now: number): void {
    // schermi a 120 Hz: sul telefono bastano 60, il doppio lo scalda e poi rallenta
    if (this.dito && now - this.last < 10.5) return;
    const vero = (now - this.last) / 1000;
    // un telefono lento, mentre si corre, rallenta la partita; nelle scene finali invece i passi si recuperano, sennò i bottoni arrivano tardi
    const passi = this.state === 'won' || this.state === 'lost' ? Math.min(5, Math.max(1, Math.ceil(vero / 0.05))) : 1;
    const real = Math.min(0.05, Math.max(0, vero / passi));
    this.last = now;
    if (this.contextLost) return;
    const t0 = performance.now();
    for (let i = 1; i < passi; i++) this.tick(real, false);
    this.tick(real);
    this.quality.frame(vero, performance.now() - t0, this.state === 'run' && !this.attesa);
  }

  /** Un fotogramma di `real` secondi. I test lo chiamano a mano per avere scatti ripetibili. */
  tick(real: number, draw = true): void {
    if (draw) {
      if (this.cambiata) this.resize();
      this.quality.applica();
    }
    let dt = real * this.speed;
    let sim = this.sim, duomo = PERCORSO.id === 'duomo';
    if (this.state === 'paused') dt = 0;
    this.time += dt;

    // rete lenta: si aspetta all'imbocco del sottopasso, non a metà strada
    const attesa = duomo && this.state === 'run' && sim.s > ATTESA_S && !this.city.ready('lungarno');
    if (attesa !== this.attesa) {
      this.attesa = attesa;
      this.ui.wait(attesa, TESTI.attesa);
    }
    if (attesa) dt = 0;

    if (this.state === 'run') {
      let k = 1;
      if (this.slow > 0) {
        this.slow -= real;
        k = 0.12;
      }
      this.acc += dt * k;
      let guard = 0;
      while (this.acc >= STEP && this.state === 'run' && sim.state === 'run' && guard++ < 60) {
        this.acc -= STEP;
        const inp = this.bot ? this.bot.think(sim) : this.controls.poll(sim.x);
        sim.step(inp);
        this.passi.segna(sim.x);
        if (sim.events.length) this.drain();
      }
      if (guard >= 60) this.acc = 0;
      dt *= k;
      this.intro = Math.max(0, this.intro - real * 1.25);
      // il lampredotto era lì accanto, ma lui corre dalla parte sbagliata
      if (duomo && !this.annusato && sim.s > 312 && sim.s < 330) {
        this.annusato = true;
        this.say(TESTI.odorino, 1.9);
      }
      this.chatT -= dt;
      if (this.chatT <= 0 && !this.ui.talking) {
        this.say(this.chiacchiera(), 1.4);
      }
    } else if (this.state === 'lost') this.lostScene(real);
    else if (this.state === 'won') this.wonScene(real);

    if (TAPPA >= 0 && this.state === 'run') {
      this.cambioTappa(dt > 0 ? real : 0);
      ({ sim } = this); // a sipario chiuso la partita passa alla tappa dopo
      duomo = PERCORSO.id === 'duomo';
    }
    const view = this.view;
    const frozen = this.state === 'lost' && this.endT < 0.5 ? 0.0001 : dt;
    view.update(sim, this.state === 'lost' ? (this.endT < 0.5 ? Math.max(real * 0.9, 0.0001) : dt) : frozen, this.state === 'run' ? this.acc : 0, this.time, this.cam);

    // camera
    const s = sim.s + (this.state === 'run' ? sim.v * this.acc : 0);
    this.cam.tunnel = duomo && s > 266 && s < 303 ? Math.min(ease((s - 266) / 7), 1 - ease((s - 294) / 8)) : 0;
    this.cam.tight = duomo && s > UTURN.at - 4 && s < UTURN_END + 9 ? Math.min(ease((s - UTURN.at + 4) / 4), 1 - ease((s - UTURN_END - 2) / 7)) : 0;
    this.cam.intro = ease(this.intro);
    this.cam.alTraguardo = !duomo || s > SWAP_S;
    this.inquadra(real);
    this.cam.update(real, view.hero.x, view.hero.z, cameraYaw(s), view.heroX);
    if (duomo && s > SWAP_S && s < 312) this.cam.verone();
    this.ui.flash(view.flash * 0.3);

    // interfaccia
    if (this.state === 'run' || this.state === 'lost') {
      this.ui.setMeters(TAPPA < 0 ? COURSE_LEN - sim.s : this.sim.metri);
    }
    this.ui.aiuto(this.state === 'run' && siSpiega(sim.startS) ? sim.s : -1);
    this.ui.updateBubble(real);
    this.controls.scale = this.metersPerPixel();

    this.audio.update(real, { running: this.state === 'run', crowd: sim.tourists.length, fiume: this.fiume(s), avanti: this.avanzata() });
    view.shadows = this.quality.shadows;
    ({ extras: view.vita, vicino: view.vicino, lontano: view.lontano } = this.quality.step);
    if (!draw) return;
    if (this.libera) {
      const f = this.libera, c = this.cam.cam;
      c.position.set(f.x, f.y, f.z);
      c.fov = f.f;
      c.up.set(0, 1, 0);
      c.lookAt(f.a, f.b, f.c);
      c.updateProjectionMatrix();
    }
    // l'occhio si abitua: dal vicolo in ombra al lungarno, o alla piazza, pieni di sole
    this.renderer.toneMappingExposure = this.city.esposizione(this.view.mondo) ?? (PERCORSO.id === 'ponte'
      // sul ponte la strada è in ombra: l'occhio si stringe dove si apre sul tramonto e si allarga di nuovo in Oltrarno
      ? 1.24 - 0.2 * Math.min(ease((s - 182) / 16), 1 - ease((s - 238) / 16)) + 0.12 * ease((s - 352) / 24)
      : THREE.MathUtils.lerp(1.08, 0.86, ease(duomo ? (s - 281) / 17 : (s - 402) / 22)));
    const stelle = this.state === 'won' && PERCORSO.id === 'inferno' ? ease((this.endT - 0.9) / 2.2) : 0;
    this.city.stelle(stelle);
    this.ui.stelle(stelle);
    this.city.riflessi(this.quality.step.reflect);
    this.city.update(dt, this.time, s, this.cam.cam);
    this.renderer.render(view.scene, this.cam.cam);
  }

  /** Sposta l'immagine quando le scritte coprirebbero la scena: scheda a sinistra su PC, in basso sul telefono. */
  private inquadra(real: number): void {
    const c = this.cam, alto = c.portrait;
    if (this.state !== 'won' && this.state !== 'lost') {
      // titolo: lui sta fra la scritta e i bottoni, poi l'immagine torna al centro mentre parte la corsa
      const k = c.intro;
      c.spostaX = alto ? 0 : 0.2 * k;
      c.spostaY = alto ? (this.percorsi.length > 1 ? 0.215 : 0.175) * k : 0; // con quattro percorsi i bottoni cominciano più in alto
      return;
    }
    let x = 0, y = 0;
    if (this.state === 'won' && !this.wonShown && !alto) y = -0.13; // sullo schermo largo la scritta della festa sta sopra la testa
    if (this.state === 'won' && this.wonShown) {
      if (!alto) x = 0.15;
      else if (this.ui.scrive) y = c.spostaY;
      else {
        // i piedi appena dietro alla scheda, alta o bassa che sia
        c.cam.updateMatrixWorld();
        this.v.copy(this.view.hero).setY(0.1).project(c.cam);
        y = THREE.MathUtils.clamp((1 - this.v.y) / 2 + c.spostaY - this.ui.cima('won'), 0.05, 0.5);
      }
    }
    if (this.state === 'lost' && this.lostShown) {
      // il mosaico (sul telefono anche i piedi) resta sempre sopra la scritta
      c.cam.updateMatrixWorld();
      this.v.copy(this.view.hero).setY(alto ? 0 : 0.24).project(c.cam);
      y = THREE.MathUtils.clamp((1 - this.v.y) / 2 + c.spostaY - this.ui.cima('lost') + (alto ? 0.02 : 0.05), 0, 0.5);
    }
    const k = Math.min(1, real * 5);
    c.spostaX += (x - c.spostaX) * k;
    c.spostaY += (y - c.spostaY) * k;
  }

  /** quanto si sente l'Arno: dal Lungarno bene, sul ponte solo dove le botteghe si aprono */
  private fiume(s: number): number {
    if (PERCORSO.id === 'duomo') return s > 278 && this.state !== 'title' ? 0.22 : 0;
    if (PERCORSO.id === 'inferno') return this.state === 'title' ? 0.1 : 0.3 * (1 - ease((s - 396) / 16)); // qui è il fuoco che brontola
    if (PERCORSO.id !== 'ponte') return 0;
    return s > 352 ? 0 : 0.06 + 0.26 * Math.min(ease((s - 178) / 14), 1 - ease((s - 244) / 14));
  }
  /** larghezza dello schermo: chiederla a ogni fotogramma costa più di tutta la fisica */
  private largo = Math.max(1, innerWidth);
  private metersPerPixel(): number {
    // quanto è larga la strada sullo schermo all'altezza del protagonista
    const c = this.cam.cam;
    const d = c.position.distanceTo(this.view.hero);
    const wide = 2 * Math.tan(THREE.MathUtils.degToRad(c.fov / 2)) * c.aspect * d;
    const k = wide / this.largo;
    return k * (this.cam.portrait ? 1.3 : 1.55);
  }

  private lostScene(real: number): void {
    const t = (this.endT += real);
    // mentre tutto è fermo e zitto si prepara la prossima partita: così "Riprova" parte subito anche su un telefono lento
    if (t > 0.1 && t < 0.45) this.prepara();
    // mezzo secondo di silenzio, poi la camera gli gira davanti
    this.cam.front = ease((t - 0.32) / 0.62);
    this.cam.frontSpin = Math.sin((t - 1) * 0.5) * 0.2 * ease((t - 1.2) / 1.5);
    this.cam.pull = ease((t - 1.1) / 1.6) * 0.55;
    if (!this.lostShown && t > 0.85) {
      this.lostShown = true;
      this.ui.lost(TAPPA < 0 ? TESTI.sconfittaSotto(Math.max(1, Math.ceil(COURSE_LEN - this.sim.s))) : TESTI.infinita.fine(Math.floor(this.sim.metri), this.score(), this.record));
    }
    if (!this.laughed && t > 0.95) {
      this.laughed = true;
      this.audio.laugh();
    }
    // poi, impietrito com'è, trova anche il coraggio di commentare
    if (t > this.battutaA) {
      this.battutaA = t + 5.5;
      this.say(PERCORSO.id === 'inferno' ? TESTI.sconfittaInferno : TESTI.sconfittaBattute, 4.6);
    }
  }

  private wonScene(real: number): void {
    const t = (this.endT += real);
    this.cam.festa = ease((t - 0.2) / (PERCORSO.id === 'duomo' ? 1.2 : 1.6)); // dove c'è da girargli intorno ci mette un po' di più
    this.cam.festaSpin = Math.sin(t * 0.4) * 0.09;
    const sim = this.sim, addosso = sim.worn, f = FESTA[addosso];
    // la festa: più vestiti ha addosso, più scoppia; dopo, piano, continua dietro alla scheda
    if (t > 0.55) {
      const k = t < f.dura ? 1 : t < 16 ? 0.35 : 0;
      for (let n = real * f.coriandoli * k + Math.random(); n >= 1; n--) this.view.coriandolo(this.cam.cam, addosso); // tanti uguale anche se il telefono fa pochi fotogrammi
      if (Math.random() < real * f.fuochi * k) this.audio.botto(this.view.fuoco(this.cam.cam, addosso));
    }
    if (!this.festeggiato && t > 0.55) {
      this.festeggiato = true;
      this.ui.festa(addosso, !sim.hits && !this.training, PERCORSO.id === 'inferno' ? TESTI.festaInferno : '');
      this.view.botta(addosso);
      if (addosso >= 5) for (let i = 0; i < addosso - 3; i++) this.audio.botto(this.view.fuoco(this.cam.cam, addosso));
    }
    if (!this.brindato && t > 0.75) {
      this.brindato = true;
      const l = PERCORSO.id === 'inferno' ? TESTI.vittoriaInferno : TESTI.vittoria;
      this.say(l, 1.5);
    }
    if (!this.contato && (t > f.dura || (this.salta && t > 1.5))) {
      this.contato = true;
      if (this.cam.portrait) this.ui.hideCards(); // la scheda finale prende il suo posto
      if (this.novita) {
        this.ui.hideCards();
        if (this.novita === 'botola') this.botola();
        else {
          this.ui.apri(this.nuovi, !this.nuovi.includes(PERCORSI[2].id));
          this.audio.aperti();
        }
      } else this.scheda();
    }
  }
  private salta = false;
  private festeggiato = false;
  private contato = false;
  private record = false;
  /** con questo arrivo s'è aperto un altro percorso: dopo la festa si fa vedere */
  private nuovi: PercorsoId[] = [];
  private novita: 'aperti' | 'botola' | null = null;
  /** sotto Firenze c'è dell'altro: la prima volta si fa vedere */
  private botola(): void {
    this.save.botola = true;
    store(this.save);
    this.ui.show('botola');
    this.audio.botola();
  }
  /** I primati si salvano appena si arriva: chi chiude il gioco durante la festa non perde né punti né percorsi. */
  private conta(): void {
    const sim = this.sim, points = this.score(), r = this.primato, prima = this.percorsi;
    this.record = !this.training && points > r.bestPoints;
    if (!this.training) {
      r.games++;
      r.wins++;
      r.bestMeters = COURSE_LEN;
      r.bestPoints = Math.max(points, r.bestPoints);
      r.bestWorn = Math.max(sim.worn, r.bestWorn);
      store(this.save);
    }
    const nuovi = PERCORSI.filter((p) => this.percorsi.includes(p.id) && !prima.includes(p.id));
    this.nuovi = nuovi.map((p) => p.id);
    this.novita = nuovi.some((p) => p.segreto) ? 'botola' : nuovi.length ? 'aperti' : null;
  }
  /** la scheda dell'arrivo: punti, nome da scrivere e poi i bottoni */
  private scheda(): void {
    const sim = this.sim;
    this.wonShown = true;
    this.ui.setProssimo(this.training ? undefined : this.dopo);
    this.ui.won({ title: TESTI.titoloFinale(sim.worn, PERCORSO.id === 'inferno'), worn: sim.worn, nears: sim.nears, streak: sim.bestStreak, points: this.score(), time: sim.t, record: this.record, fiorini: sim.premi.fiorino, dribblati: sim.premi.calciante, condividi: !!this.partita });
  }

  /** Fotografa la scena a una misura qualsiasi: serve per l'immagine da condividere. */
  scatta(w: number, h: number, su: number): HTMLCanvasElement {
    const r = this.renderer, c = this.cam;
    const era = [c.spostaX, c.spostaY] as const;
    this.endT = Math.max(this.endT, 1.8);
    this.resize();
    this.quality.applica(); // niente misure in sospeso: cambierebbero la foto
    r.setSize(w, h, false);
    c.resize(w, h);
    c.spostaX = 0;
    c.spostaY = su;
    this.tick(0);
    const foto = document.createElement('canvas');
    foto.width = w;
    foto.height = h;
    foto.getContext('2d')!.drawImage(r.domElement, 0, 0);
    [c.spostaX, c.spostaY] = era;
    this.quality.rimetti();
    this.cambiata = true;
    this.tick(0);
    return foto;
  }

  /** usato dai test per giocare da soli */
  readonly makeBot = makeBot;
  static get levels(): typeof LEVELS { return LEVELS; }
}
