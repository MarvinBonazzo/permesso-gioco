/** Il suono del gioco: musica che accelera, versi buffi e folla. Tutto sintetizzato, nasce al primo tocco. */
import * as S from './sintesi';
import type { Premio } from '../game/sim';
import type { Richiesta, Risposta } from './suoni.worker';
import { accordo, aria, entra, FANFARA, FANFARA_ACCORDI, SANTA_LUCIA, type Corsa } from './musica';

type Nome = S.Suono;
const CORDE: [Nome, number][] = [['corda46', 46], ['corda53', 53], ['corda60', 60], ['corda67', 67], ['corda74', 74], ['corda81', 81], ['corda88', 88]];
const VUOTO = 0.0001;
/** la musica resta bassa, sotto a voci e passi; verso la fine si fa un po' più avanti */
const PIANO = 0.24, FORTE = 0.32;

export class GameAudio {
  muted = false;
  private c: AudioContext | null = null;
  private uscita!: GainNode;
  private musica!: GainNode;
  /** la musica passa da qui: allungando il ritardo si "strozza" come un giradischi che si ferma */
  private freno!: DelayNode;
  private effetti!: GainNode;
  private voci!: GainNode;
  private fondo!: GainNode;
  private suoni: Partial<Record<Nome, AudioBuffer>> = {};
  /** onde pronte, in attesa che il browser conceda l'audio */
  private onde = new Map<Nome, S.Onda>();
  private operaio: Worker | null = null;
  private voce = 0;
  private attese = new Map<number, (o: S.Onda) => void>();
  private livello = 0;
  private suonando: '' | 'corsa' | 'menu' = '';
  private passo = 0;
  private prossima = 0;
  private corsa: Corsa = aria(1).corsa;
  private tono = aria(1).tono;
  /** il tono nuovo entra alla prossima battuta */
  private tonoDopo = this.tono;
  /** a che punto del percorso si è, da 0 a 1: più avanti, più in fretta */
  private avanti = 0;
  /** la musica del menu ha il suo volume: sfuma mentre parte la corsa */
  private salotto!: GainNode;
  private fermo = false;
  private folla: GainNode | null = null;
  private fiume: GainNode | null = null;
  private chiacchiera = 3;
  private rintocco = 14;
  private vocine: AudioBufferSourceNode | null = null;
  private ultimaVoce = 0;

  // ---------------------------------------------------------------- accensione

  /** I browser fanno partire l'audio solo dopo un tocco: si chiama a ogni pressione, costa nulla. */
  unlock(): void {
    if (!this.c) {
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!C) return;
      try {
        this.c = new C({ latencyHint: 'interactive' });
      } catch {
        return;
      }
      this.collega(this.c);
      this.prepara();
      this.carica();
    }
    if (this.c.state !== 'running' && !this.fermo) this.c.resume().catch(() => {});
  }

  private collega(c: BaseAudioContext): void {
    const g = (v: number, a: AudioNode): GainNode => {
      const n = c.createGain();
      n.gain.value = v;
      n.connect(a);
      return n;
    };
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.18;
    comp.connect(c.destination);
    this.uscita = g(this.muted ? 0 : 0.9, comp);
    this.effetti = g(0.8, this.uscita);
    this.voci = g(0.75, this.uscita);
    this.fondo = g(0.5, this.uscita);
    this.freno = c.createDelay(3);
    this.freno.delayTime.value = 0;
    this.freno.connect(this.uscita);
    this.musica = g(PIANO, this.freno);
    this.salotto = g(0, this.uscita);
  }

  /** Si chiama appena il gioco è carico: i suoni si preparano mentre si guarda la schermata iniziale. */
  prepara(): void {
    if (this.operaio || this.onde.size) return;
    try {
      const w = (this.operaio = new Worker(new URL('./suoni.worker.ts', import.meta.url), { type: 'module' }));
      w.onmessage = (e: MessageEvent<Risposta>) => {
        const m = e.data;
        if ('nome' in m) this.arrivato(m.nome, m.onda);
        else {
          this.attese.get(m.id)?.(m.onda);
          this.attese.delete(m.id);
        }
      };
      w.onerror = () => {
        this.operaio = null;
        void this.daSolo();
      };
    } catch {
      void this.daSolo();
    }
  }
  /** senza processo a parte: un suono alla volta, a pezzetti */
  private async daSolo(): Promise<void> {
    for (const n of Object.keys(S.SUONI) as Nome[]) {
      if (this.onde.has(n) || this.suoni[n]) continue;
      this.arrivato(n, S.SUONI[n]());
      await new Promise((ok) => setTimeout(ok, 16));
    }
  }
  private arrivato(n: Nome, o: S.Onda): void {
    this.onde.set(n, o);
    if (this.c) this.carica();
  }
  private carica(): void {
    const c = this.c!;
    for (const [n, o] of this.onde) {
      if (this.suoni[n]) continue;
      const b = c.createBuffer(1, o.length, S.FREQ);
      b.getChannelData(0).set(o);
      this.suoni[n] = b;
    }
    this.onde.clear();
    if (!this.folla && this.suoni.folla) this.folla = this.gira('folla');
    if (!this.fiume && this.suoni.fiume) this.fiume = this.gira('fiume');
  }

  /** folla e fiume girano sempre, si alzano e si abbassano */
  private gira(n: Nome): GainNode {
    const c = this.c!, g = c.createGain(), s = c.createBufferSource();
    g.gain.value = 0;
    g.connect(this.fondo);
    s.buffer = this.suoni[n]!;
    s.loop = true;
    s.connect(g);
    s.start();
    return g;
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.c) this.uscita.gain.setTargetAtTime(m ? 0 : 0.9, this.c.currentTime, 0.02);
  }
  suspend(on: boolean): void {
    this.fermo = on;
    if (!this.c) return;
    if (on) this.c.suspend().catch(() => {});
    else this.c.resume().catch(() => {});
  }

  // ---------------------------------------------------------------- suonare un suono

  private da(n: Nome, dove: AudioNode, vol = 1, tono = 1, quando = 0, lato = 0, taglio = 0): AudioBufferSourceNode | null {
    const c = this.c, b = this.suoni[n];
    if (!c || !b || this.fermo) return null;
    const t = Math.max(c.currentTime, quando || c.currentTime);
    const s = c.createBufferSource();
    s.buffer = b;
    s.playbackRate.value = tono;
    const g = c.createGain();
    g.gain.value = vol;
    s.connect(g);
    s.start(t);
    if (taglio > 0) {
      g.gain.setValueAtTime(vol, t + taglio);
      g.gain.exponentialRampToValueAtTime(VUOTO, t + taglio + 0.07);
      s.stop(t + taglio + 0.09);
    }
    if (lato && c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, lato));
      g.connect(p).connect(dove);
    } else g.connect(dove);
    return s;
  }
  private fx(n: Nome, vol = 1, tono = 1, fra = 0, lato = 0): void {
    if (this.c) this.da(n, this.effetti, vol, tono, this.c.currentTime + fra, lato);
  }

  // ---------------------------------------------------------------- musica

  level(n: number): void {
    this.livello = n;
    const { corsa, tono } = aria(n);
    if (corsa !== this.corsa) this.passo = 0;
    this.corsa = corsa;
    this.tonoDopo = tono;
    if (!this.c) return;
    if (n > 1) this.fx('cassa', 0.7);
    if (n === 1) this.campane(3, 1.9);
    if (n === 4) this.campane(2, 1.6, 0.5);
    if (n >= 13) for (let i = 0; i < 2; i++) this.da('campana', this.fondo, 0.4, 0.5, this.c.currentTime + 0.1 + i * 1.3);
    if (n > 13) this.fx('piatto', 0.5, 0.8);
  }
  start(level: number, avanti = 0): void {
    this.livello = level;
    this.avanti = avanti;
    ({ corsa: this.corsa, tono: this.tono } = aria(level));
    this.tonoDopo = this.tono;
    this.passo = 0;
    this.prossima = 0;
    this.suonando = 'corsa';
    if (!this.c) return;
    const t = this.c.currentTime;
    this.salotto.gain.setTargetAtTime(0, t, 0.08);
    this.freno.delayTime.cancelScheduledValues(t);
    this.freno.delayTime.setValueAtTime(0, t);
    this.musica.gain.cancelScheduledValues(t);
    this.musica.gain.setTargetAtTime(PIANO, t, 0.03);
    this.vocine?.stop();
    this.vocine = null;
  }
  stop(): void {
    this.suonando = '';
    if (!this.c) return;
    this.musica.gain.setTargetAtTime(0, this.c.currentTime, 0.12);
    this.salotto.gain.setTargetAtTime(0, this.c.currentTime, 0.2);
  }
  /** Schermata iniziale: una barcarola lenta, e la folla tace. */
  menu(): void {
    if (this.suonando === 'menu') return;
    this.stop();
    this.suonando = 'menu';
    this.passo = 0;
    this.prossima = 0;
  }

  private corda(m: number, t: number, vol: number, dura: number, dove: AudioNode = this.musica): void {
    let best = CORDE[0];
    for (const k of CORDE) if (Math.abs(k[1] - m) < Math.abs(best[1] - m)) best = k;
    this.da(best[0], dove, vol, 2 ** ((m - best[1]) / 12), t, 0, dura);
  }
  /** suona un ottavo della corsa: gli strumenti si aggiungono uno alla volta, man mano che ci si avvicina */
  private ottavo(p: number, t: number, d: number): void {
    if (this.corsa.brano.battuta === 8) return this.antro(p, t, d);
    const b = this.corsa.brano, k = this.avanti, e = p % 6, meta = Math.floor(p / 3);
    if (e === 0) this.tono = this.tonoDopo;
    const n = b.canto[p], tenuta = b.tenuta[p], tono = this.tono, forte = e === 0 ? 1 : e === 3 ? 0.88 : 0.72;
    const acc = b.accordi[meta], [basso, quinta, voci] = acc, stesso = e >= 3 && b.accordi[meta - 1][0] === basso;
    if (n > 0) {
      let lunga = 1;
      while (lunga < 6 && b.canto[(p + lunga) % b.canto.length] === 0) lunga++;
      const m = n + tono;
      this.corda(m, t, 0.62 * forte, d * lunga);
      if (lunga > 1) this.corda(m, t + d / 2, 0.3 * forte, d * 0.6);
      const ottava = entra(k, 0.8);
      if (ottava) this.corda(m + 12, t, 0.26 * ottava * forte, d * lunga);
      const cl = entra(k, 0.32);
      if (cl) {
        const giu = m > 79 ? m - 12 : m, [nome, base]: [Nome, number] = giu > 72 ? ['clarino79', 79] : ['clarino67', 67];
        this.da(nome, this.musica, 0.22 * cl * forte, 2 ** ((giu - base) / 12), t, 0, Math.min(0.5, d * lunga * 0.85));
      }
    } else if (!n) {
      // le note lunghe del mandolino si tengono vive ribattendole, e sotto un secondo mandolino corre sull'accordo
      for (const mezzo of [0, 0.5]) this.corda(tenuta + tono, t + mezzo * d, 0.26, d * 0.6);
      if (k > 0.2) this.corda(voci[e % 3] + tono + 12, t, 0.2, d * 0.8);
    }
    if (e === 0 || e === 3) this.da('tuba', this.musica, 0.7, 2 ** (((stesso ? quinta : basso) + tono - 43) / 12), t, 0, d * 1.7);
    else if (e === 2 || e === 5 || k > 0.5) for (const v of voci) this.da('ancia', this.musica, (0.08 + 0.05 * k) * (e === 2 || e === 5 ? 1 : 0.55), 2 ** ((v + tono - 64) / 12), t, 0, d * 0.42);
    const tamburello = entra(k, 0.05), mani = entra(k, 0.5), cassa = entra(k, 0.66);
    if (tamburello) this.da('sonagli', this.musica, [0.4, 0.13, 0.24, 0.36, 0.13, 0.27][e] * tamburello, 1, t);
    if (mani && e === 3) this.da('mani', this.musica, 0.34 * mani, 1, t);
    if (cassa && (e === 0 || e === 3 || e === 5)) this.da('cassa', this.musica, (e ? 0.3 : 0.55) * cassa, 1, t);
  }
  /** L'Inferno: comincia in punta di piedi, fagotto e corde basse, e a ogni livello si aggiunge gente finché non viene giù la caverna */
  private antro(p: number, t: number, d: number): void {
    const b = this.corsa.brano, k = this.avanti, e = p % 8, giro = Math.floor(p / 8) % 4;
    if (e === 0) this.tono = this.tonoDopo;
    const n = b.canto[p], tono = this.tono, forte = e === 4 ? 1 : e === 0 ? 0.92 : e % 2 ? 0.66 : 0.78;
    const [basso, quinta, voci] = b.accordi[Math.floor(p / 4)];
    const alto = entra(k, 0.3, 0.05), pieno = entra(k, 0.62, 0.06), folle = entra(k, 0.82, 0.05);
    const fagotto = (m: number, vol: number, dura: number): void => void this.da('fagotto', this.musica, vol, 2 ** ((m - 55) / 12), t, 0, dura);
    if (n > 0) {
      let lunga = 1;
      while (lunga < 8 && b.canto[(p + lunga) % b.canto.length] === 0) lunga++;
      const m = n + tono, dura = d * lunga;
      fagotto(m - 12, (0.5 - 0.2 * pieno) * forte, Math.min(0.6, dura * 0.7));
      this.corda(m - 12, t, (0.66 - 0.2 * alto) * forte, dura);
      if (alto) {
        this.corda(m, t, 0.52 * alto * forte, dura);
        const [nome, base]: [Nome, number] = m > 72 ? ['clarino79', 79] : ['clarino67', 67];
        this.da(nome, this.musica, 0.2 * alto * forte, 2 ** ((m - base) / 12), t, 0, Math.min(0.5, dura * 0.7));
      }
      if (pieno && m < 82) this.corda(m + 12, t, 0.3 * pieno * forte, dura);
      if (lunga > 3) for (const v of voci) this.da('mantice', this.musica, 0.13, 2 ** ((v + tono - 71) / 12), t, 0, dura * 0.95);
    } else if (!n) this.corda(b.tenuta[p] + tono - (alto ? 0 : 12), t, 0.3, d * 0.8); // le note tenute tremano
    // basso che cammina: fondamentale, quinta, fondamentale, quinta
    if (e % 2 === 0) this.da('tuba', this.musica, e % 4 ? 0.5 : 0.72, 2 ** (((e % 4 ? quinta : basso) + tono - 43) / 12), t, 0, d * 1.5);
    else if (k > 0.16) for (const v of voci) this.da('ancia', this.musica, 0.06 + 0.08 * k, 2 ** ((v + tono - 64) / 12), t, 0, d * 0.4);
    const timpano = (vol: number, quando = t): void => void this.da('timpano', this.musica, vol, 2 ** ((basso + tono - 45) / 12), quando);
    if (giro === 3 && e >= 4 && k > 0.2) for (const mezzo of [0, 0.5]) timpano((0.16 + 0.08 * (e - 4) + 0.03 * mezzo) * (0.6 + 0.4 * k), t + mezzo * d); // il rullo che porta alla frase dopo
    else if (e === 0 || (e === 4 && alto)) timpano((e ? 0.34 : 0.5) * (0.5 + 0.5 * k));
    if (giro === 0 && e === 0 && alto) this.da('piatto', this.musica, 0.34 * alto, 1, t);
    if (pieno && e === 4) this.da('piatto', this.musica, 0.2 * pieno, 1.18, t, 0, 0.3);
    if (pieno && e % 2) this.da('sonagli', this.musica, 0.26 * pieno, 1, t);
    if (folle && e % 2 === 0) this.da('cassa', this.musica, (e % 4 ? 0.3 : 0.5) * folle, 1, t);
    if (folle && e === 4) this.da('mani', this.musica, 0.3 * folle, 1, t);
  }
  /** Santa Lucia, piano piano: chitarra ad arpeggio, fisarmonica dolce e un mandolino che la segue da lontano */
  private barcarola(p: number, t: number, d: number): void {
    const b = SANTA_LUCIA, e = p % 6, n = b.canto[p], [basso, , voci] = b.accordi[Math.floor(p / 3)], g = this.salotto;
    if (e === 0) this.corda(basso + 12, t, 0.5, d * 5, g);
    else this.corda(voci[[0, 0, 1, 2, 1, 2][e]], t, e % 2 ? 0.2 : 0.26, d * 3, g);
    if (n <= 0) return;
    let lunga = 1;
    while (lunga < 6 && b.canto[(p + lunga) % b.canto.length] === 0) lunga++;
    this.da('mantice', g, 0.3, 2 ** ((n - 71) / 12), t, 0, d * lunga * 0.96);
    this.corda(n, t + 0.02, 0.24, d * lunga + 0.3, g);
  }
  private batti(): void {
    const c = this.c!, menu = this.suonando === 'menu';
    if (!this.suoni[menu ? 'mantice' : 'ancia'] || this.fermo || c.state !== 'running') return;
    if (!this.prossima || this.prossima < c.currentTime - 0.12) {
      // il menu aspetta un attimo: chi ha già premuto "Gioca" non deve sentirne un pezzetto
      this.prossima = c.currentTime + (menu ? 0.6 : 0.06);
      if (menu) this.salotto.gain.setTargetAtTime(0.42, c.currentTime + 0.5, 0.5);
    }
    while (this.prossima < c.currentTime + 0.18) {
      const { da, a } = this.corsa, d = menu ? 0.33 : 60 / ((da + (a - da) * this.avanti) * (this.corsa.brano.battuta / 2));
      if (menu) this.barcarola(this.passo, this.prossima, d);
      else this.ottavo(this.passo, this.prossima, d);
      this.prossima += d;
      this.passo = (this.passo + 1) % (menu ? SANTA_LUCIA : this.corsa.brano).canto.length;
    }
  }
  /** la musica rallenta di colpo fino a fermarsi, come un disco spento */
  private strozza(sec: number): void {
    const c = this.c!, t = c.currentTime, n = 48, curva = new Float32Array(n);
    for (let i = 0; i < n; i++) curva[i] = ((i / (n - 1)) ** 2 * sec) / 2;
    this.suonando = '';
    try {
      this.freno.delayTime.cancelScheduledValues(t);
      this.freno.delayTime.setValueCurveAtTime(curva, t, sec);
    } catch {
      /* se il browser non regge la curva basta abbassare il volume */
    }
    this.musica.gain.cancelScheduledValues(t);
    this.musica.gain.setValueAtTime(this.musica.gain.value, t);
    this.musica.gain.setValueAtTime(this.musica.gain.value, t + sec * 0.6);
    this.musica.gain.linearRampToValueAtTime(0, t + sec);
  }

  private campane(colpi: number, passo: number, vol = 1): void {
    if (!this.c) return;
    for (let i = 0; i < colpi; i++) this.da('campana', this.fondo, 0.42 * vol, i % 2 ? 0.94 : 1, this.c.currentTime + 0.15 + i * passo, -0.2);
  }

  // ---------------------------------------------------------------- quello che succede in strada

  step(foot: number, bare: boolean): void {
    const k = (Math.random() * 3) | 0;
    this.fx(`${bare ? 'nudo' : 'passo'}${k}` as Nome, bare ? 0.5 : 0.34, 0.94 + Math.random() * 0.14, 0, foot ? 0.14 : -0.14);
  }
  hit(left: number): void {
    this.fx('botta', 1);
    this.fx('sproing', 0.6, 1.25 - left * 0.06, 0.05);
    this.fx('stoffa', 0.6, 0.9 + left * 0.04, 0.12);
    this.vocina(['Oh!', 'Ops!', 'Eh?', 'Oi oi!'][(Math.random() * 4) | 0], 0.12);
  }
  near(streak: number): void {
    const scala = [0, 2, 4, 7, 9, 12, 14, 16];
    this.fx('su', 0.4, 1.2);
    this.fx('tin', 0.5, 2 ** (scala[Math.min(streak - 1, scala.length - 1)] / 12), 0.02);
    if (streak > 2) this.fx('tin', 0.3, 2 ** ((scala[Math.min(streak - 1, scala.length - 1)] + 7) / 12), 0.09);
  }
  laundry(): void { this.fx('bucato', 0.75); }
  private monete = 0;
  /** ogni modo di fare punti ha il suo suonino */
  premio(che: Premio, grado = 1): void {
    const nota = (semi: number, vol: number, fra = 0): void => this.fx('tin', vol, 2 ** (semi / 12), fra);
    if (che === 'fiorino') {
      const k = this.monete++ % 3;
      nota(7 + k * 2, 0.32);
      nota(12 + k * 2, 0.34, 0.06);
    } else if (che === 'tris') [12, 16, 19, 24].forEach((n, i) => nota(n, 0.32, 0.12 + i * 0.06));
    else if (che === 'infilata') this.fx('su', 0.5, 0.85);
    else if (che === 'scarto') { this.fx('su', 0.45, 1.05); nota(5, 0.3, 0.05); nota(9, 0.26, 0.11); }
    else if (che === 'mimo') { this.fx('su', 0.5, 0.7); this.fx('trombone', 0.16, 1.1, 0.06); nota(12, 0.3, 0.2); nota(16, 0.3, 0.28); }
    else if (che === 'bravo') {
      // ogni lode parte un gradino più su della precedente, e gli applausi si fanno più fitti
      [0, 4, 7, 12].forEach((n, i) => nota(n + grado * 2 - 2, 0.34, i * 0.06));
      for (let i = 0; i < 2 + grado; i++) this.fx('mani', 0.42, 0.95 + Math.random() * 0.15, 0.1 + i * 0.11);
    }
    else if (che === 'calciante') { this.fx('su', 0.5, 0.7); this.fx('mani', 0.6, 1, 0.08); this.fx('mani', 0.6, 1.05, 0.24); }
    else { this.monete = 0; [0, 4, 7, 12, 16].forEach((n, i) => nota(n, 0.36, i * 0.075)); }
  }
  /** la terra si apre: una vampata, o il ghiaccio che schizza su */
  fiammata(ghiaccio: boolean, lato: number): void {
    if (ghiaccio) { this.fx('tin', 0.3, 0.42 + Math.random() * 0.1, 0, lato); this.fx('tin', 0.2, 0.63, 0.04, lato); this.fx('botta', 0.35, 1.5, 0, lato); }
    else { this.fx('stoffa', 0.8, 0.4 + Math.random() * 0.08, 0, lato); this.fx('botto', 0.22, 0.55 + Math.random() * 0.1, 0, lato); }
  }
  /** piccioni che s'alzano, cani che tirano, coperchi che saltano */
  ostacolo(o: string, lato: number): void {
    if (o === 'piccioni') { this.fx('stoffa', 0.5, 1.7, 0, lato); this.fx('stoffa', 0.35, 2.1, 0.07, -lato); }
    else if (o === 'bassotto') this.fx('bau', 0.4, 1 + Math.random() * 0.2, 0, lato);
    else if (o === 'cerbero') [0.62, 0.55, 0.7].forEach((r, i) => this.fx('bau', 0.34, r, i * 0.09, lato));
    else if (o === 'tombino') { this.fx('campana', 0.16, 2.6, 0, lato); this.fx('sproing', 0.3, 1.2, 0.02, lato); }
    else if (o === 'bandiera' || o === 'insegna') { this.fx('stoffa', 0.7, 0.75, 0, lato); this.fx('stoffa', 0.5, 1.15, 0.14, -lato); }
    else if (o === 'mimo') { this.fx('sproing', 0.3, 1.7, 0, lato); this.fx('tin', 0.14, 1.5, 0.03, lato); }
    else if (o === 'trenino') for (const [r, t] of [[1.5, 0], [1.5, 0.16], [1.9, 0.3]]) this.fx('trombone', 0.16, r, t, lato);
    else if (o === 'arca') { this.fx('botta', 0.4, 0.6, 0, lato); this.fx('trombone', 0.16, 0.6, 0.03, lato); }
  }
  flash(): void { this.fx('scatto', 0.35, 0.9 + Math.random() * 0.3, 0, Math.random() * 1.4 - 0.7); }

  // ---------------------------------------------------------------- finali

  lose(): void {
    if (!this.c) return;
    this.fx('botta', 1);
    this.fx('stoffa', 0.7, 0.85, 0.02);
    this.strozza(0.34);
    this.zitti(0.3);
  }
  /** abbassa anche la folla: mezzo secondo di silenzio vero */
  private zitti(sec: number): void {
    const t = this.c!.currentTime;
    this.fondo.gain.cancelScheduledValues(t);
    this.fondo.gain.setTargetAtTime(0, t, 0.05);
    this.fondo.gain.setTargetAtTime(0.5, t + sec + 0.6, 0.4);
  }
  laugh(): void {
    const c = this.c;
    if (!c) return;
    const t = c.currentTime;
    // parte uno, poi scoppiano tutti
    this.da('riso2', this.voci, 0.75, 1.05, t, 0.35);
    for (let i = 0; i < 22; i++) {
      const k = i % 5, fra = 0.3 + (i < 10 ? i * 0.07 : 1.0 + (i - 10) * 0.33) + Math.random() * 0.12;
      this.da(`riso${k}` as Nome, this.voci, (0.62 - i * 0.012) * (0.75 + Math.random() * 0.5), 0.88 + Math.random() * 0.3, t + fra, Math.random() * 1.6 - 0.8);
    }
    // la tromba della vergogna
    [0, -1, -2].forEach((n, i) => this.da('trombone', this.effetti, 0.34, 2 ** (n / 12), t + 1.25 + i * 0.4));
    this.da('trombone', this.effetti, 0.38, 2 ** (-3.4 / 12) * 0.98, t + 2.45);
    this.da('giu', this.effetti, 0.2, 0.9, t + 2.75);
    this.da('piccione', this.effetti, 0.5, 1, t + 4.6, -0.4);
    this.da('piccione', this.effetti, 0.35, 1.06, t + 7.2, -0.4);
  }
  /** un fuoco d'artificio: prima sale fischiando, poi scoppia */
  botto(lato: number): void {
    this.fx('botto', 0.34 + Math.random() * 0.16, 0.8 + Math.random() * 0.45, 0, lato);
    if (Math.random() < 0.3) this.fx('fischio', 0.1, 0.9 + Math.random() * 0.4, 0, -lato);
  }
  /** due lucchetti che si aprono e un accordo che sale */
  aperti(): void {
    for (const [i, fra] of [0.45, 0.95].entries()) {
      this.fx('scatto', 0.7, 0.7, fra);
      [0, 4, 7, 12].forEach((n, k) => this.fx('tin', 0.34, 2 ** ((n + i * 5) / 12), fra + 0.08 + k * 0.07));
    }
    this.fx('mani', 0.5, 1, 1.5);
  }
  /** la botola: due colpi di pietra, il fuoco che soffia e tre note da brivido */
  botola(): void {
    this.fx('botta', 0.8, 0.5, 0.1);
    this.fx('stoffa', 0.9, 0.3, 0.75);
    this.fx('botto', 0.4, 0.4, 0.85);
    [0, -1, 0, -3].forEach((n, i) => this.fx('trombone', 0.32, 2 ** ((n - 5) / 12), 1.2 + i * 0.34));
    this.fx('campana', 0.3, 0.5, 1.2);
  }
  /** L'arrivo: fanfara per tutti, ma applausi, campane e grida secondo i vestiti rimasti. */
  win(addosso: number): void {
    const c = this.c;
    if (!c) return;
    this.suonando = '';
    const t = c.currentTime + 0.05, d = 0.145;
    this.musica.gain.cancelScheduledValues(t);
    this.musica.gain.setTargetAtTime(0.38, t, 0.02);
    for (const [q, n, l] of FANFARA) {
      this.da('clarino79', this.musica, 0.5, 2 ** ((n - 79) / 12), t + q * d, 0, Math.min(0.5, l * d * 0.85));
      this.corda(n + 12 > 91 ? n : n + 12, t + q * d, 0.5, l * d);
      this.da('trombone', this.musica, 0.4, 2 ** ((n - 12 - 58) / 12), t + q * d, 0, Math.min(0.36, l * d * 0.8));
    }
    for (const [q, a] of FANFARA_ACCORDI) {
      const [b, , v] = accordo(a);
      this.da('tuba', this.musica, 0.9, 2 ** ((b - 43) / 12), t + q * d);
      this.da('cassa', this.musica, 0.6, 1, t + q * d);
      for (const x of v) this.da('ancia', this.musica, 0.2, 2 ** ((x - 64) / 12), t + q * d, 0, 0.32);
    }
    this.da('applausi', this.voci, 0.12 + addosso * 0.11, 1, t + 0.7);
    if (addosso >= 3) this.da('applausi', this.voci, 0.1 + addosso * 0.07, 0.93, t + 3.6);
    if (addosso === 6) this.da('applausi', this.voci, 0.45, 1.06, t + 6.4);
    // in mutande applaudono in pochi, e il trombone ci scherza su
    if (addosso === 1) [0, -2].forEach((n, i) => this.da('trombone', this.effetti, 0.2, 2 ** (n / 12), t + 2.6 + i * 0.36));
    if (addosso >= 5) for (let i = 0; i < 7; i++) this.vocina(['Bravo!', 'Uau!', 'Evviva!', 'Olè!'][i % 4], 0.9 + i * 0.33);
    // campane a festa
    for (let i = 0; i < [0, 0, 0, 3, 5, 9, 15][addosso]; i++) this.da('campana', this.fondo, 0.34, [1, 1.26, 1.5, 0.84][i % 4], t + 2.4 + i * 0.46, 0.3 - (i % 3) * 0.3);
    // un morso, e il mugolio di chi ha fame
    window.setTimeout(() => this.parla('Mmmm… bono!', 118, 0.12, 0.9), 2700);
  }

  // ---------------------------------------------------------------- voci

  /** chiede l'onda al processo a parte e la suona appena arriva */
  private parla(testo: string, f0: number, ritmo: number, vol: number, taglia = 1.03, lato = 0, protagonista = false): void {
    const c = this.c;
    if (!c || this.fermo || this.muted || c.state !== 'running') return;
    const id = ++this.voce, t0 = performance.now();
    if (protagonista) this.ultimaVoce = id;
    const suona = (o: S.Onda): void => {
      // una battuta in ritardo o già superata non fa più ridere
      if (performance.now() - t0 > 500 || this.fermo || (protagonista && this.ultimaVoce !== id)) return;
      const b = c.createBuffer(1, o.length, S.FREQ);
      b.getChannelData(0).set(o);
      const s = c.createBufferSource(), g = c.createGain();
      s.buffer = b;
      g.gain.value = vol;
      s.connect(g);
      if (lato && c.createStereoPanner) {
        const p = c.createStereoPanner();
        p.pan.value = lato;
        g.connect(p).connect(this.voci);
      } else g.connect(this.voci);
      s.start();
      if (protagonista) {
        this.vocine?.stop();
        this.vocine = s;
      }
    };
    if (this.operaio) {
      this.attese.set(id, suona);
      this.operaio.postMessage({ id, testo, f0, ritmo, taglia } satisfies Richiesta);
    } else suona(S.borbottio(testo, f0, ritmo, taglia));
  }
  /** il protagonista brontola */
  mumble(text: string): void {
    this.parla(text, 132, 0.074, 0.8, 1.03, 0, true);
  }
  /** un turista qualunque dice la sua */
  private vocina(testo: string, fra = 0): void {
    const donna = Math.random() < 0.5;
    const f = (): void => this.parla(testo, donna ? 215 + Math.random() * 60 : 120 + Math.random() * 45, 0.09, 0.34, donna ? 1.18 : 0.98, Math.random() * 1.4 - 0.7);
    if (fra) window.setTimeout(f, fra * 1000);
    else f();
  }

  // ---------------------------------------------------------------- a ogni fotogramma

  update(dt: number, s: { running: boolean; crowd: number; fiume: number; avanti: number }): void {
    const c = this.c;
    if (!c || c.state !== 'running') return;
    if (s.running) this.avanti = s.avanti;
    if (this.suonando) this.batti();
    const t = c.currentTime;
    if (this.suonando === 'corsa') this.musica.gain.setTargetAtTime(PIANO + (FORTE - PIANO) * this.avanti, t, 0.3);
    this.folla?.gain.setTargetAtTime(s.running ? 0.16 + Math.min(0.42, s.crowd * 0.026) : this.suonando === 'menu' ? 0 : 0.2, t, 0.5);
    this.fiume?.gain.setTargetAtTime(s.fiume, t, 0.8);
    if (!s.running) return;
    this.chiacchiera -= dt;
    if (this.chiacchiera <= 0) {
      this.chiacchiera = 2.4 + Math.random() * 4;
      if (s.crowd > 2) this.vocina(['Uau!', 'Bellissimo!', 'Selfie?', 'La foto!', 'Dove andiamo?', 'Oh, sorri!', 'Un gelato?'][(Math.random() * 7) | 0]);
    }
    this.rintocco -= dt;
    if (this.rintocco <= 0) {
      this.rintocco = 26 + Math.random() * 14;
      if (this.livello < 13) this.campane(2, 1.7, this.livello > 3 ? 0.45 : 0.8);
    }
  }
}
