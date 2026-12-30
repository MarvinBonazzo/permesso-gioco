/** Interfaccia: pochissima roba, grande e leggibile al sole. */
import './style.css';
import { COURSE_LEN, GARMENTS, GUIDA, MODI, PERCORSI, type Garment, type ModoId, type PercorsoId } from '../game/levels';
import { creditiInglesi } from '../text/crediti';
import { cambiaLingua, LINGUA, mille } from '../text/lingua';
import { TESTI } from '../text/testi';
import { cieloStellato } from './stelle';
import { ICONS, LUCCHETTO, PAUSE, FIAMMA, PEPERONE, RITRATTO, SOUND_OFF, SOUND_ON } from './icons';
import { Soprannome, type Esito } from './soprannome';
import CREDITS from '../../CREDITS.md?raw';
import FOTO_SIGNORIA from '../assets/percorsi/signoria.webp';
import FOTO_PONTE from '../assets/percorsi/ponte.webp';
import FOTO_INFERNO from '../assets/percorsi/inferno.webp';

/** l'otto coricato della corsa infinita */
const INFINITO = '<svg viewBox="0 0 48 24" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" aria-hidden="true"><path d="M24 12c-4-6-8-8.5-12-8.5a8.5 8.5 0 0 0 0 17c4 0 8-2.5 12-8.5s8-8.5 12-8.5a8.5 8.5 0 0 1 0 17c-4 0-8-2.5-12-8.5z"/></svg>';
const FOTO: Partial<Record<PercorsoId, string>> = { signoria: FOTO_SIGNORIA, ponte: FOTO_PONTE };

const COLORS: Record<Garment, string> = {
  sciarpa: '#a44cff', giacca: '#e0202b', camicia: '#8fc6f6', scarpe: '#ffffff', pantaloni: '#3f70c4', mutande: '#ffffff',
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, html = '', parent?: Element): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  parent?.append(e);
  return e;
}
const touch = (): boolean => matchMedia('(pointer: coarse)').matches;
/** le sei icone dei vestiti, piene quelle che ha addosso */
const vestiti = (addosso: number): string =>
  `<div class="vestiti">${GARMENTS.map((g, i) => `<i class="${i < GARMENTS.length - addosso ? 'via' : ''}" style="--c:${COLORS[g]};--i:${i}">${ICONS[g]}</i>`).join('')}</div>`;
function retrigger(e: Element, cls = 'on'): void {
  e.classList.remove(cls);
  void (e as HTMLElement).offsetWidth;
  e.classList.add(cls);
}

export interface WinData {
  title: string;
  worn: number;
  nears: number;
  streak: number;
  points: number;
  time: number;
  record: boolean;
  fiorini: number;
  dribblati: number;
  /** partita vera: si può mettere in classifica col nome che si vuole */
  condividi: boolean;
}

export class Ui {
  readonly root = document.getElementById('ui')!;
  private hud = el('div', 'hud', '', this.root);
  private icons = {} as Record<Garment, HTMLElement>;
  private meters: HTMLElement;
  private meterBox: HTMLElement;
  private rotte!: HTMLElement;
  /** "Avanti" al percorso dopo: sulla scheda dell'arrivo e sotto la classifica */
  private avanti: HTMLButtonElement[] = [];
  /** i bottoni sotto alla classifica, secondo da dove ci si arriva */
  private sotto!: Record<'riprova' | 'allenamento' | 'condividi' | 'esci' | 'indietro', HTMLButtonElement>;
  /** il soprannome da scegliere all'arrivo */
  soprannome!: Soprannome;
  /** il bottone della classifica dopo una sconfitta */
  private posto!: HTMLButtonElement;
  /** dove si disegna la classifica */
  tavola!: HTMLElement;
  private card = el('div', 'cartello', '', this.root);
  private plate = el('div', 'targa', '', this.root);
  private flashEl = el('div', 'lampo', '', this.root);
  private gloriaEl = el('div', 'gloria', '', this.root);
  private istruzioni = el('p', 'aiuto', '', this.root);
  private bubble = el('div', 'vignetta', `<i>${RITRATTO}</i><div><b>${TESTI.nome}</b><p></p></div>`, this.root);
  private waitEl = el('div', 'attesa', TESTI.attesa, this.root);
  private screens = new Map<string, HTMLElement>();
  private muteBtns: HTMLElement[] = [];
  private bubbleT = 0;
  private lastMeters = -1;

  on: Partial<Record<'play' | 'retry' | 'next' | 'mute' | 'pause' | 'resume' | 'home' | 'training' | 'credits' | 'share' | 'board' | 'back' | 'skip' | 'opened', () => void>> & { level?: (n: number) => void; route?: (id: ModoId) => void; nick?: (nome: string) => Promise<Esito> } = {};

  constructor() {
    document.getElementById('gioco')?.setAttribute('aria-label', TESTI.scena);
    const v = el('div', 'vestiti', '', this.hud);
    for (const g of GARMENTS) {
      const i = el('i', '', ICONS[g], v);
      i.style.setProperty('--c', COLORS[g]);
      this.icons[g] = i;
    }
    this.meterBox = el('div', 'metri', `<b>${COURSE_LEN}<small>m</small></b><span>${TESTI.metri}</span>`, this.hud);
    this.meters = this.meterBox.querySelector('b')!;
    const t = el('div', 'tasti', '', this.hud);
    this.muteButton(t);
    const p = el('button', 'tondo', PAUSE, t);
    p.setAttribute('aria-label', TESTI.pausa);
    p.addEventListener('click', () => this.on.pause?.());
    this.buildScreens();
  }

  private muteButton(parent: Element): void {
    const b = el('button', 'tondo', SOUND_ON, parent);
    b.setAttribute('aria-label', TESTI.muto);
    b.addEventListener('click', () => this.on.mute?.());
    this.muteBtns.push(b);
  }
  setMuted(m: boolean): void {
    for (const b of this.muteBtns) {
      b.innerHTML = m ? SOUND_OFF : SOUND_ON;
      b.setAttribute('aria-pressed', String(m));
    }
  }

  private btn(parent: Element, label: string, cls: string, act: () => void, id = ''): HTMLButtonElement {
    const b = el('button', cls, label, parent);
    if (id) b.dataset.id = id;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      act();
    });
    return b;
  }

  private buildScreens(): void {
    const mk = (name: string, cls: string, html = ''): HTMLElement => {
      const s = el('section', `schermo ${cls}`, html, this.root);
      this.screens.set(name, s);
      return s;
    };
    mk('load', 'carica', `<h1 class="grido">${TESTI.titolo}</h1><div class="barra"><i></i></div><p>${TESTI.caricamento}</p>`);

    const t = mk('title', 'titolo', `<h1 class="grido">${TESTI.titolo}</h1><h2>${TESTI.sottotitolo}</h2><div class="giu"></div>`);
    const g = t.querySelector('.giu')!;
    this.rotte = el('div', 'percorsi', '', g);
    this.rotte.setAttribute('role', 'group');
    this.rotte.setAttribute('aria-label', TESTI.scegli);
    for (const p of PERCORSI) {
      const q = TESTI.percorsi[p.id];
      const b = this.btn(this.rotte, `<b>${q.nome}</b><i></i><span>${p.lungo} m · ${q.nota}</span>`, '', () => this.on.route?.(p.id), `percorso-${p.id}`);
      b.querySelector('i')!.innerHTML = p.segreto ? FIAMMA.repeat(3) : PEPERONE.repeat(PERCORSI.indexOf(p) + 1);
      if (p.segreto) b.classList.add('segreto');
    }
    // sotto, larghi: il percorso segreto (quando c'è) e la corsa infinita
    const larghi = el('div', 'larghi', '', this.rotte), q = TESTI.percorsi.infinita;
    const inf = this.btn(larghi, `<b>${q.nome}</b><i>${INFINITO}</i><span>${q.nota}</span>`, 'infinita', () => this.on.route?.('infinita'), 'percorso-infinita');
    inf.before(this.rotte.querySelector('.segreto')!);
    this.btn(g, TESTI.gioca, 'bottone', () => this.on.play?.(), 'gioca');
    // su iPhone lo schermo intero si ottiene solo mettendo il gioco fra le app
    const mela = /iPhone|iPod/.test(navigator.userAgent) && !(navigator as { standalone?: boolean }).standalone;
    if (mela) el('div', 'comandi', `<span>${TESTI.schermoIntero}</span>`, g);
    const r = el('div', 'fila', '', g);
    this.btn(r, TESTI.classifica.titolo, 'bottone due', () => this.on.board?.(), 'classifica');
    this.btn(r, TESTI.allenamento, 'bottone due', () => this.on.training?.(), 'allenamento');
    this.btn(r, TESTI.crediti, 'bottone due', () => this.on.credits?.(), 'crediti');
    // si legge quello che si ottiene, nella lingua di chi lo cerca
    const altra = this.btn(r, LINGUA === 'it' ? 'English' : 'Italiano', 'bottone due', cambiaLingua, 'lingua');
    altra.lang = LINGUA === 'it' ? 'en' : 'it';
    this.muteButton(r);
    el('div', 'record', '', g);
    el('div', 'qr', '', t);

    const l = mk('lost', 'perso', `<h1 class="grido">${TESTI.sconfitta[0]} <span class="insieme">${TESTI.sconfitta[1]}</span></h1><div class="riga"><div class="sotto"></div><div class="fila"></div></div>`);
    const lf = l.querySelector('.fila')!;
    this.btn(lf, TESTI.riprova, 'bottone', () => this.on.retry?.(), 'riprova');
    this.posto = this.btn(lf, TESTI.classifica.titolo, 'bottone due', () => this.on.board?.(), 'classifica');
    this.btn(lf, TESTI.condividi, 'bottone due', () => this.on.share?.(), 'condividi');
    this.btn(lf, TESTI.esci, 'bottone due', () => this.on.home?.(), 'esci');

    const w = mk('won', 'vinto', `<div class="scheda"><h1></h1><div class="addosso"></div><p class="punti"></p><dl></dl><div class="fila"></div><div class="fila piccola"></div></div>`);
    const [wf, wp] = w.querySelectorAll('.fila');
    const nessuno: Esito = { ok: false, testo: TESTI.classifica.errori.rete };
    // mentre si scrive, sul telefono la tastiera copre mezzo schermo: la scheda sale in cima e resta solo il campo
    this.soprannome = new Soprannome(w.querySelector('.scheda')!, async (nome) => (await this.on.nick?.(nome)) ?? nessuno, (si) => {
      w.classList.toggle('scrive', si && touch());
      if (!si) scrollTo(0, 0);
    });
    wf.before(this.soprannome.box);
    wf.before(this.btn(this.soprannome.box.parentElement!, TESTI.classifica.salta, 'salta', () => this.on.skip?.(), 'salta'));
    this.btn(wf, TESTI.rigioca, 'bottone', () => this.on.retry?.(), 'rigioca');
    this.avanti.push(this.btn(wf, '', 'bottone due avanti', () => this.on.next?.(), 'avanti'));
    this.btn(wp, TESTI.classifica.titolo, 'bottone due', () => this.on.board?.(), 'classifica');
    this.btn(wp, TESTI.condividi, 'bottone due', () => this.on.share?.(), 'condividi');
    this.btn(wp, TESTI.allenamento, 'bottone due', () => this.on.training?.(), 'allenamento');

    // appena arrivato: la festa, più grande quanti più vestiti sono rimasti
    mk('festa', 'festa', '<div class="raggi"></div><div class="su"><h1 class="grido"></h1><div class="addosso"></div><p></p></div>');

    // la prima volta che si arriva in fondo: si vede quale percorso s'è aperto
    const ap = mk('aperti', 'pannello aperti', `<h1 class="grido">${TESTI.apertura.titolo}</h1><p>${TESTI.apertura.sotto}</p><div class="nuovi"></div>`);
    for (const r of PERCORSI) {
      if (!FOTO[r.id]) continue;
      const q = TESTI.percorsi[r.id], n = r.livelli;
      const c = el('div', 'nuovo', `<img src="${FOTO[r.id]}" alt="" decoding="async"><i>${LUCCHETTO}</i><div><b>${q.nome}</b><span>${TESTI.apertura.livelli(n[0].id, n[n.length - 1].id)} · ${q.nota}</span></div>`, ap.querySelector('.nuovi')!);
      c.dataset.id = r.id;
    }
    el('p', 'anche', TESTI.infinita.anche, ap);
    this.btn(ap, TESTI.apertura.continua, 'bottone', () => this.on.opened?.(), 'continua');

    // battuto l'ultimo: sotto Firenze c'è dell'altro
    const bo = mk('botola', 'pannello botola', `<h1 class="grido">${TESTI.botola.titolo}</h1><p>${TESTI.botola.sotto}</p><div class="buco"><img src="${FOTO_INFERNO}" alt="" decoding="async"><s></s><s></s><div><b>${TESTI.percorsi.inferno.nome}</b><span>${TESTI.percorsi.inferno.nota}</span></div></div>`);
    this.btn(bo, TESTI.botola.continua, 'bottone', () => this.on.opened?.(), 'continua');

    const p = mk('pause', 'pannello', `<h1 class="grido">${TESTI.pausa}</h1><div class="fila"></div>`);
    const pf = p.querySelector('.fila')!;
    this.btn(pf, TESTI.riprendi, 'bottone', () => this.on.resume?.(), 'riprendi');
    this.btn(pf, TESTI.ricomincia, 'bottone due', () => this.on.retry?.(), 'ricomincia');
    this.btn(pf, TESTI.esci, 'bottone due', () => this.on.home?.(), 'esci');
    this.muteButton(pf);

    const a = mk('training', 'pannello', `<h1 class="grido">${TESTI.allenamentoTitolo}</h1><p>${TESTI.allenamentoNota}</p><div class="livelli"></div>`);
    this.btn(a, TESTI.indietro, 'bottone due', () => this.on.home?.(), 'indietro');

    const k = mk('board', 'pannello classifica', `<h1 class="grido">${TESTI.classifica.titolo}</h1><div class="tavola"></div>`);
    this.tavola = k.querySelector('.tavola')!;
    const kf = el('div', 'fila', '', k);
    const riprova = this.btn(kf, TESTI.rigioca, 'bottone', () => this.on.retry?.(), 'rigioca');
    this.avanti.push(this.btn(kf, '', 'bottone due avanti', () => this.on.next?.(), 'avanti'));
    this.sotto = {
      riprova,
      allenamento: this.btn(kf, TESTI.allenamento, 'bottone due', () => this.on.training?.(), 'allenamento'),
      condividi: this.btn(kf, TESTI.condividi, 'bottone due', () => this.on.share?.(), 'condividi'),
      esci: this.btn(kf, TESTI.esci, 'bottone due', () => this.on.home?.(), 'esci'),
      indietro: this.btn(kf, TESTI.indietro, 'bottone due', () => this.on.back?.(), 'indietro'),
    };

    const c = mk('credits', 'pannello crediti', `<h1 class="grido">${TESTI.crediti}</h1><div class="testo"></div>`);
    c.querySelector('.testo')!.innerHTML = markdown(LINGUA === 'en' ? creditiInglesi(CREDITS) : CREDITS);
    this.btn(c, TESTI.indietro, 'bottone due', () => this.on.home?.(), 'indietro');
  }

  /** Dietro la schermata di caricamento si disegna una volta quello che comparirà in corsa, così poi è già pronto. */
  prova(si: boolean): void {
    this.root.classList.toggle('prova', si);
    if (!si) return;
    const l = TESTI.livelli[0];
    this.card.innerHTML = `<div class="grido">${l.titolo}</div>`;
    this.plate.textContent = l.luogo;
    this.bubble.querySelector('p')!.textContent = TESTI.corsa[0];
  }
  show(name: string | null): void {
    for (const [k, s] of this.screens) s.classList.toggle('on', k === name);
    this.hud.classList.toggle('on', name === null || name === 'lost');
    this.root.dataset.schermo = name ?? 'gioco';
  }
  /** La classifica: dal titolo si torna indietro, dopo una partita ci sono sotto i bottoni per andare avanti. */
  board(da: 'title' | 'lost' | 'won'): void {
    const b = this.sotto, fine = da !== 'title';
    for (const k of ['riprova', 'allenamento', 'condividi', 'esci'] as const) b[k].hidden = !fine;
    b.indietro.hidden = fine;
    b.riprova.textContent = da === 'lost' ? TESTI.riprova : TESTI.rigioca;
    this.avanti[1].hidden = da !== 'won' || this.avanti[0].hidden;
    this.show('board');
  }
  private cielo: HTMLElement | null = null;
  /** il cielo di quando si esce dall'Inferno, 0..1: due strati che luccicano a turno */
  stelle(k: number): void {
    if (!k && !this.cielo) return;
    if (!this.cielo) {
      this.cielo = el('div', 'stelle');
      for (const quale of [0, 1]) {
        const t = el('canvas', '', '', this.cielo) as HTMLCanvasElement, d = Math.min(devicePixelRatio || 1, 2);
        t.width = Math.round(innerWidth * d);
        t.height = Math.round(innerHeight * 0.42 * d);
        cieloStellato(t.getContext('2d')!, t.width, t.height, quale, !quale);
      }
      this.root.prepend(this.cielo);
    }
    if (k) this.cielo.style.opacity = String(k);
    else {
      this.cielo.remove();
      this.cielo = null;
    }
  }
  /** la scritta della festa: `addosso` vestiti rimasti, `intatto` se nessuno l'ha mai toccato */
  festa(addosso: number, intatto: boolean, verso = ''): void {
    const s = this.screens.get('festa')!, [grido, riga] = intatto ? TESTI.festaIntatto : TESTI.festa[addosso];
    s.className = `schermo festa f${addosso}`;
    s.querySelector('h1')!.textContent = grido;
    s.style.setProperty('--n', String(Math.max(...grido.split(' ').map((p) => p.length)))); // la parola più lunga deve starci anche sul telefono
    s.querySelector('.addosso')!.innerHTML = vestiti(addosso);
    s.querySelector('p')!.textContent = verso ? `«${verso}»` : riga;
    this.show('festa');
  }
  /** a che altezza comincia la scritta di una schermata (0 = in cima, 1 = in fondo) */
  cima(name: string): number {
    const s = this.screens.get(name), h = s?.querySelector<HTMLElement>('.scheda') ?? s?.querySelector('h1');
    return h ? h.offsetTop / Math.max(1, innerHeight) : 1;
  }
  /** si sta scrivendo il soprannome con la tastiera del telefono aperta */
  get scrive(): boolean {
    return this.screens.get('won')!.classList.contains('scrive');
  }
  /** avviso breve, sopra a tutto */
  avviso(testo: string): void {
    this.pop(testo, innerWidth / 2, innerHeight * 0.3, '', 'var(--ocra)');
  }
  isOpen(name: string): boolean {
    return this.screens.get(name)?.classList.contains('on') ?? false;
  }
  progress(k: number): void {
    (this.screens.get('load')!.querySelector('.barra i') as HTMLElement).style.width = `${Math.round(k * 100)}%`;
  }
  setRecord(html: string): void {
    this.screens.get('title')!.querySelector('.record')!.innerHTML = html;
  }
  setQr(svg: string, label: string): void {
    const q = this.screens.get('title')!.querySelector('.qr')!;
    q.innerHTML = svg + label;
    q.classList.add('on');
  }

  /** cosa contano i metri in alto: quelli che mancano, o quelli già corsi */
  setConto(corsi: boolean): void {
    this.corsi = corsi;
    this.lastMeters = -1;
    this.meterBox.querySelector('span')!.textContent = corsi ? TESTI.infinita.metri : TESTI.metri;
  }
  private corsi = false;
  setMeters(m: number): void {
    const v = Math.max(0, this.corsi ? Math.floor(m) : Math.ceil(m));
    if (v === this.lastMeters) return;
    this.lastMeters = v;
    this.meters.innerHTML = `${this.corsi ? mille(v) : v}<small>m</small>`;
    this.meterBox.classList.toggle('vicino', !this.corsi && v <= 50 && v > 0);
  }
  setWorn(worn: number, animate = true): void {
    this.bubble.dataset.v = String(worn);
    GARMENTS.forEach((g, i) => {
      const gone = i < GARMENTS.length - worn;
      const e = this.icons[g];
      if (e.classList.contains('via') === gone) return;
      e.classList.toggle('via', gone);
      e.classList.remove('appena', 'torna');
      if (animate) {
        void e.offsetWidth;
        e.classList.add(gone ? 'appena' : 'torna');
      }
    });
  }

  /** si arriva in un posto nuovo: la targa della strada e una scritta grande */
  levelCard(id: number, titolo?: string): void {
    const l = TESTI.livelli[id - 1];
    this.card.innerHTML = `<div class="grido">${titolo ?? l.titolo}</div>`;
    retrigger(this.card);
    this.plate.textContent = l.luogo;
    retrigger(this.plate);
  }
  /** Come si gioca, in piccolo sotto ai piedi: una riga alla volta e solo nei primi metri. `fatti` = metri dalla partenza, -1 = via. */
  aiuto(fatti: number): void {
    const n: number = fatti < 0 || fatti > GUIDA.metri + GUIDA.sfuma / 2 ? -1 : fatti < 26 ? 0 : fatti < 30 ? -1 : 1;
    if (n === this.quale) return;
    this.quale = n;
    if (n >= 0) this.istruzioni.textContent = (touch() ? TESTI.comandiTel : TESTI.comandiPc)[n]!;
    this.istruzioni.classList.toggle('on', n >= 0);
  }
  private quale = -1;
  hideCards(): void {
    this.aiuto(-1);
    this.card.classList.remove('on');
    this.plate.classList.remove('on');
    this.gloriaEl.classList.remove('on');
    this.bubble.classList.remove('on');
    this.bubbleT = 0;
    for (const f of this.root.querySelectorAll('.volante')) f.remove();
  }

  /** scritta che vola via da un punto dello schermo */
  pop(text: string, x: number, y: number, extra = '', color = '', aggiorna = false, lode = 0): void {
    const html = text + (extra ? `<em>${extra}</em>` : ''), gia = this.root.querySelector<HTMLElement>('.volante');
    if (aggiorna && gia) {
      // la scritta di un attimo fa: si aggiorna senza farla ripartire
      gia.innerHTML = html;
      gia.style.color = color;
      gia.classList.toggle('lode', lode > 0);
      this.dentro(gia, x);
      return;
    }
    // una scritta alla volta: quando i turisti sono tanti si coprirebbero fra loro
    for (const v of this.root.querySelectorAll('.volante')) v.remove();
    const e = el('div', `grido volante${lode ? ' lode' : ''}`, html, this.root);
    this.dentro(e, x);
    e.style.setProperty('--y', `${y}px`);
    if (color) e.style.color = color;
    e.addEventListener('animationend', () => e.remove());
  }

  /** le scritte lunghe non escono dallo schermo, nemmeno quando si corre rasente al muro */
  private dentro(e: HTMLElement, x: number): void {
    const w = innerWidth, m = Math.min(w / 2, Math.max(w * 0.24, e.offsetWidth * 0.58 + 10));
    e.style.setProperty('--x', `${Math.max(m, Math.min(w - m, x))}px`);
  }

  /** una lode: i bordi dello schermo s'accendono d'oro, sempre di più */
  gloria(grado: number): void {
    this.gloriaEl.style.setProperty('--g', String(Math.min(1, 0.4 + grado * 0.12)));
    retrigger(this.gloriaEl);
  }

  say(text: string, secs: number): void {
    this.bubble.querySelector('p')!.textContent = text;
    retrigger(this.bubble);
    // il tempo di leggerla, anche se la frase è lunga
    this.bubbleT = Math.max(secs, 0.75 + text.length * 0.045);
  }
  get talking(): boolean {
    return this.bubbleT > 0;
  }
  /** le vignette stanno ferme in basso al centro: qui si conta solo quanto restano */
  updateBubble(dt: number): void {
    if (this.bubbleT <= 0) return;
    this.bubbleT -= dt;
    if (this.bubbleT <= 0) this.bubble.classList.remove('on');
  }

  flash(v: number): void {
    this.flashEl.style.opacity = String(v);
  }
  /** rete lenta: il prossimo luogo non è ancora arrivato */
  wait(on: boolean, testo: string): void {
    if (on) this.waitEl.textContent = testo;
    this.waitEl.classList.toggle('on', on);
  }

  /** `sotto`: quanto mancava, o quanta strada s'è fatta */
  lost(sotto: string): void {
    const s = this.screens.get('lost')!;
    s.querySelector('.sotto')!.textContent = sotto;
    const h = s.querySelector('h1')!;
    h.style.setProperty('--d', '0.12s');
    h.style.animation = 'none';
    void h.offsetWidth;
    h.style.animation = '';
    this.show('lost');
  }
  /** i percorsi fra cui scegliere: quale è scelto, e quanto manca se si sta ancora scaricando */
  setPercorso(id: ModoId, avanza = 1): void {
    for (const p of MODI) {
      const b = this.rotte.querySelector<HTMLElement>(`[data-id=percorso-${p}]`)!;
      b.setAttribute('aria-pressed', String(p === id));
      const carica = p === id && avanza < 1;
      b.toggleAttribute('data-carica', carica);
      if (carica) b.style.setProperty('--k', avanza.toFixed(3));
    }
  }

  /** Fa vedere i percorsi appena aperti; `infinita`: con loro s'è aperta anche la corsa infinita. */
  apri(ids: readonly PercorsoId[], infinita: boolean): void {
    const s = this.screens.get('aperti')!;
    for (const c of s.querySelectorAll<HTMLElement>('.nuovo')) {
      const i = ids.indexOf(c.dataset.id as PercorsoId);
      c.hidden = i < 0;
      c.style.setProperty('--i', String(i));
    }
    s.querySelector<HTMLElement>('.anche')!.hidden = !infinita;
    this.show('aperti');
  }
  /** Finché non si è arrivati in fondo una volta il percorso è uno solo: niente da scegliere. Che se ne aprono altri è una sorpresa. */
  setAperti(ids: readonly ModoId[], nuovi: readonly ModoId[]): void {
    this.rotte.hidden = ids.length < 2;
    for (const p of MODI) this.rotte.querySelector<HTMLElement>(`[data-id=percorso-${p}]`)!.hidden = !ids.includes(p);
    for (const b of this.rotte.querySelectorAll('.etichetta')) b.remove();
    for (const id of nuovi) el('em', 'etichetta', TESTI.nuovo, this.rotte.querySelector(`[data-id=percorso-${id}]`)!);
  }

  won(d: WinData): void {
    const s = this.screens.get('won')!;
    this.chiede(d.condividi);
    if (d.condividi) this.soprannome.pronto(); else this.soprannome.vuoto();
    s.querySelector('h1')!.textContent = d.title;
    const row = (k: string, v: string): string => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    s.querySelector('dl')!.innerHTML =
      row(TESTI.scegli, '100%') + row(TESTI.tempo, `${Math.floor(d.time / 60)}:${String(Math.floor(d.time % 60)).padStart(2, '0')}`) +
      row(TESTI.schivate, String(d.nears)) + row(TESTI.serie, String(d.streak)) + row(TESTI.fiorini, String(d.fiorini)) + row(TESTI.dribblati, String(d.dribblati));
    s.querySelector('.addosso')!.innerHTML = vestiti(d.worn);
    s.querySelector('.punti')!.innerHTML = `<b>${mille(d.points)}</b> ${TESTI.punti.toLowerCase()}${d.record ? ` <span class="nuovo">${TESTI.record}!</span>` : ''}`;
    this.show('won');
  }
  /** prima il nome, poi i bottoni: finché c'è il modulo il resto aspetta */
  chiede(si: boolean): void {
    this.screens.get('won')!.querySelector('.scheda')!.classList.toggle('chiede', si);
  }
  /** il percorso dopo, se c'è */
  setProssimo(id?: PercorsoId): void {
    for (const b of this.avanti) {
      b.hidden = !id;
      if (id) b.innerHTML = `${TESTI.prossimo}<small>${TESTI.percorsi[id].nome}</small>`;
    }
  }
  /** cosa dice il bottone della classifica dopo una sconfitta: l'invito a metterci i punti, poi il posto */
  setPosto(testo: string): void {
    this.posto.textContent = testo;
  }
  trainingDone(title: string): void {
    this.pop(title, innerWidth / 2, innerHeight * 0.4, '', 'var(--ocra)');
  }
  training(percorsi: readonly ModoId[], aperto: (percorso: PercorsoId, livello: number) => boolean): void {
    const box = this.screens.get('training')!.querySelector('.livelli')!;
    box.innerHTML = '';
    for (const p of PERCORSI) if (percorsi.includes(p.id)) for (const l of p.livelli) {
      const t = TESTI.livelli[l.id - 1];
      if (l === p.livelli[0] && percorsi.length > 1) el('h3', '', TESTI.percorsi[p.id].nome, box);
      const ok = aperto(p.id, l.id);
      const b = this.btn(box, `<b>${l.id}</b>${ok ? t.titolo : TESTI.chiuso}`, '', () => this.on.level?.(l.id), `livello-${l.id}`);
      b.disabled = !ok;
    }
    this.show('training');
  }
}

/** Il minimo indispensabile per mostrare CREDITS.md dentro al gioco. */
function markdown(src: string): string {
  const esc = src.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return esc
    .split(/\r?\n/)
    .map((l) => {
      l = l
        .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
        .replace(/\*(\S[^*]*)\*/g, '<i>$1</i>')
        .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
        .replace(/`([^`]+)`/g, '$1');
      if (/^# /.test(l)) return '';
      if (/^#+ /.test(l)) return `<h3>${l.replace(/^#+ /, '')}</h3>`;
      if (/^[-*] /.test(l)) return `<p>• ${l.slice(2)}</p>`;
      if (/^\|/.test(l)) {
        const c = l.split('|').slice(1, -1).map((x) => x.trim());
        if (c.every((x) => /^:?-+:?$/.test(x))) return '';
        return `<p>${c.filter(Boolean).join(' — ')}</p>`;
      }
      return l.trim() ? `<p>${l}</p>` : '';
    })
    .join('');
}
