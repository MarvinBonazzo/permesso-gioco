/** Interfaccia: pochissima roba, grande e leggibile al sole. */
import './style.css';
import { COURSE_LEN, GARMENTS, PERCORSI, type Garment, type PercorsoId } from '../game/levels';
import { TESTI } from '../text/testi';
import { ICONS, LUCCHETTO, PAUSE, PEPERONE, RITRATTO, SOUND_OFF, SOUND_ON } from './icons';
import { Soprannome, type Esito } from './soprannome';
import CREDITS from '../../CREDITS.md?raw';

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
  /** il percorso dopo, se c'è */
  next?: PercorsoId;
  /** la prima volta che si arriva: si sono appena aperti gli altri percorsi */
  aperti: boolean;
  /** partita vera: si può mettere in classifica col soprannome che si vuole */
  condividi: boolean;
}

export class Ui {
  readonly root = document.getElementById('ui')!;
  private hud = el('div', 'hud', '', this.root);
  private icons = {} as Record<Garment, HTMLElement>;
  private meters: HTMLElement;
  private meterBox: HTMLElement;
  private rotte!: HTMLElement;
  private chiusi!: HTMLElement;
  private avanti!: HTMLButtonElement;
  /** il soprannome da scegliere all'arrivo */
  soprannome!: Soprannome;
  /** il bottone della classifica dopo una sconfitta */
  private posto!: HTMLButtonElement;
  /** dove si disegna la classifica */
  tavola!: HTMLElement;
  private card = el('div', 'cartello', '', this.root);
  private plate = el('div', 'targa', '', this.root);
  private flashEl = el('div', 'lampo', '', this.root);
  private bubble = el('div', 'vignetta', `<i>${RITRATTO}</i><div><b>${TESTI.nome}</b><p></p></div>`, this.root);
  private waitEl = el('div', 'attesa', TESTI.attesa, this.root);
  private screens = new Map<string, HTMLElement>();
  private muteBtns: HTMLElement[] = [];
  private bubbleT = 0;
  private lastMeters = -1;

  on: Partial<Record<'play' | 'retry' | 'next' | 'mute' | 'pause' | 'resume' | 'home' | 'training' | 'credits' | 'share' | 'board' | 'back', () => void>> & { level?: (n: number) => void; route?: (id: PercorsoId) => void; nick?: (nome: string) => Promise<Esito> } = {};

  constructor() {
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
      b.querySelector('i')!.innerHTML = PEPERONE.repeat(PERCORSI.indexOf(p) + 1);
    }
    this.chiusi = el('p', 'chiusi', LUCCHETTO + TESTI.chiusi, g);
    this.btn(g, TESTI.gioca, 'bottone', () => this.on.play?.(), 'gioca');
    const touch = matchMedia('(pointer: coarse)').matches;
    const righe: string[] = [...(touch ? TESTI.comandiTel : TESTI.comandiPc)];
    // su iPhone lo schermo intero si ottiene solo mettendo il gioco fra le app
    const mela = /iPhone|iPod/.test(navigator.userAgent) && !(navigator as { standalone?: boolean }).standalone;
    if (mela) righe.push(TESTI.schermoIntero);
    el('div', 'comandi', righe.map((c) => `<span>${c}</span>`).join(''), g);
    const r = el('div', 'fila', '', g);
    this.btn(r, TESTI.classifica.titolo, 'bottone due', () => this.on.board?.(), 'classifica');
    this.btn(r, TESTI.allenamento, 'bottone due', () => this.on.training?.(), 'allenamento');
    this.btn(r, TESTI.crediti, 'bottone due', () => this.on.credits?.(), 'crediti');
    this.muteButton(r);
    el('div', 'record', '', g);
    el('div', 'qr', '', t);

    const l = mk('lost', 'perso', `<h1 class="grido">${TESTI.sconfitta.replace(/i’ \S+$/, '<span class="insieme">$&</span>')}</h1><div class="riga"><div class="sotto"></div><div class="fila"></div></div>`);
    const lf = l.querySelector('.fila')!;
    this.btn(lf, TESTI.riprova, 'bottone', () => this.on.retry?.(), 'riprova');
    this.posto = this.btn(lf, TESTI.classifica.titolo, 'bottone due', () => this.on.board?.(), 'classifica');
    this.btn(lf, TESTI.foto, 'bottone due', () => this.on.share?.(), 'condividi').setAttribute('aria-label', TESTI.condividiFoto);
    this.btn(lf, TESTI.esci, 'bottone due', () => this.on.home?.(), 'esci');

    const w = mk('won', 'vinto', `<div class="scheda"><p class="aperti">${TESTI.apertura}</p><h1></h1><dl></dl><div class="fila"></div><div class="fila piccola"></div></div>`);
    const [wf, wp] = w.querySelectorAll('.fila');
    const nessuno: Esito = { ok: false, testo: TESTI.classifica.errori.rete };
    // mentre si scrive, sul telefono la tastiera copre mezzo schermo: la scheda sale in cima e resta solo il campo
    this.soprannome = new Soprannome(w.querySelector('.scheda')!, async (nome) => (await this.on.nick?.(nome)) ?? nessuno, (si) => {
      w.classList.toggle('scrive', si && touch);
      if (!si) scrollTo(0, 0);
    });
    wf.before(this.soprannome.box);
    this.btn(wf, TESTI.rigioca, 'bottone', () => this.on.retry?.(), 'rigioca');
    this.avanti = this.btn(wf, '', 'bottone due avanti', () => this.on.next?.(), 'avanti');
    this.btn(wp, TESTI.classifica.titolo, 'bottone due', () => this.on.board?.(), 'classifica');
    this.btn(wp, TESTI.foto, 'bottone due', () => this.on.share?.(), 'condividi').setAttribute('aria-label', TESTI.condividiFoto);
    this.btn(wp, TESTI.allenamento, 'bottone due', () => this.on.training?.(), 'allenamento');

    const p = mk('pause', 'pannello', `<h1 class="grido">${TESTI.pausa}</h1><div class="fila"></div>`);
    const pf = p.querySelector('.fila')!;
    this.btn(pf, TESTI.riprendi, 'bottone', () => this.on.resume?.(), 'riprendi');
    this.btn(pf, TESTI.esci, 'bottone due', () => this.on.home?.(), 'esci');
    this.muteButton(pf);

    const a = mk('training', 'pannello', `<h1 class="grido">${TESTI.allenamentoTitolo}</h1><p>${TESTI.allenamentoNota}</p><div class="livelli"></div>`);
    this.btn(a, TESTI.indietro, 'bottone due', () => this.on.home?.(), 'indietro');

    const k = mk('board', 'pannello classifica', `<h1 class="grido">${TESTI.classifica.titolo}</h1><div class="tavola"></div>`);
    this.tavola = k.querySelector('.tavola')!;
    this.btn(k, TESTI.indietro, 'bottone due', () => this.on.back?.(), 'indietro');

    const c = mk('credits', 'pannello crediti', `<h1 class="grido">${TESTI.crediti}</h1><div class="testo"></div>`);
    c.querySelector('.testo')!.innerHTML = markdown(CREDITS);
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

  setMeters(m: number): void {
    const v = Math.max(0, Math.ceil(m));
    if (v === this.lastMeters) return;
    this.lastMeters = v;
    this.meters.innerHTML = `${v}<small>m</small>`;
    this.meterBox.classList.toggle('vicino', v <= 50 && v > 0);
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
  levelCard(id: number): void {
    const l = TESTI.livelli[id - 1];
    this.card.innerHTML = `<div class="grido">${l.titolo}</div>`;
    retrigger(this.card);
    this.plate.textContent = l.luogo;
    retrigger(this.plate);
  }
  hideCards(): void {
    this.card.classList.remove('on');
    this.plate.classList.remove('on');
    this.bubble.classList.remove('on');
    this.bubbleT = 0;
    for (const f of this.root.querySelectorAll('.volante')) f.remove();
  }

  /** scritta che vola via da un punto dello schermo */
  pop(text: string, x: number, y: number, extra = '', color = '', aggiorna = false): void {
    const html = text + (extra ? `<em>${extra}</em>` : ''), gia = this.root.querySelector<HTMLElement>('.volante');
    if (aggiorna && gia) {
      // la scritta di un attimo fa: si aggiorna senza farla ripartire
      gia.innerHTML = html;
      gia.style.color = color;
      return;
    }
    // una scritta alla volta: quando i turisti sono tanti si coprirebbero fra loro
    for (const v of this.root.querySelectorAll('.volante')) v.remove();
    const e = el('div', 'grido volante', html, this.root);
    const w = innerWidth;
    e.style.setProperty('--x', `${Math.max(w * 0.24, Math.min(w * 0.76, x))}px`);
    e.style.setProperty('--y', `${y}px`);
    if (color) e.style.color = color;
    e.addEventListener('animationend', () => e.remove());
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
  wait(on: boolean): void {
    this.waitEl.classList.toggle('on', on);
  }

  lost(m: number, line: string): void {
    const s = this.screens.get('lost')!;
    s.querySelector('.sotto')!.textContent = TESTI.sconfittaSotto(m);
    const h = s.querySelector('h1')!;
    h.style.setProperty('--d', '0.12s');
    h.style.animation = 'none';
    void h.offsetWidth;
    h.style.animation = '';
    this.show('lost');
    void line;
  }
  /** i percorsi fra cui scegliere: quale è scelto, e quanto manca se si sta ancora scaricando */
  setPercorso(id: PercorsoId, avanza = 1): void {
    for (const p of PERCORSI) {
      const b = this.rotte.querySelector<HTMLElement>(`[data-id=percorso-${p.id}]`)!;
      b.setAttribute('aria-pressed', String(p.id === id));
      const carica = p.id === id && avanza < 1;
      b.toggleAttribute('data-carica', carica);
      if (carica) b.style.setProperty('--k', avanza.toFixed(3));
    }
  }

  /** Finché non si è arrivati in fondo una volta il percorso è uno solo: niente da scegliere, e si dice come aprire gli altri. */
  setAperti(ids: readonly PercorsoId[]): void {
    this.rotte.hidden = ids.length < 2;
    this.chiusi.hidden = !this.rotte.hidden;
    for (const p of PERCORSI) this.rotte.querySelector<HTMLElement>(`[data-id=percorso-${p.id}]`)!.hidden = !ids.includes(p.id);
  }

  won(d: WinData): void {
    const s = this.screens.get('won')!;
    this.avanti.hidden = !d.next;
    if (d.next) this.avanti.innerHTML = `${TESTI.prossimo}<small>${TESTI.percorsi[d.next].nome}</small>`;
    s.querySelector<HTMLElement>('.aperti')!.hidden = !d.aperti;
    if (d.condividi) this.soprannome.pronto(); else this.soprannome.vuoto();
    s.querySelector('h1')!.textContent = d.title;
    const row = (k: string, v: string): string => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    s.querySelector('dl')!.innerHTML =
      row(TESTI.vestitiRimasti, `${d.worn} su 6`) + row('Percorso', '100%') + row(TESTI.schivate, String(d.nears)) +
      row(TESTI.serie, String(d.streak)) + row(TESTI.tempo, `${Math.floor(d.time / 60)}:${String(Math.floor(d.time % 60)).padStart(2, '0')}`) +
      row(TESTI.punti, `${d.points}${d.record ? ` <span class="nuovo">${TESTI.record}!</span>` : ''}`);
    this.show('won');
  }
  /** cosa dice il bottone della classifica dopo una sconfitta: l'invito a metterci i punti, poi il posto */
  setPosto(testo: string): void {
    this.posto.textContent = testo;
  }
  trainingDone(title: string): void {
    this.pop(title, innerWidth / 2, innerHeight * 0.4, '', 'var(--ocra)');
  }
  training(percorsi: readonly PercorsoId[], aperto: (percorso: PercorsoId, livello: number) => boolean): void {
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
