/** Il modulino del soprannome: si sceglie a ogni partita, nella scheda dell'arrivo oppure in cima alla classifica. */
import { controllaNome, NOME_MAX, pulisciNome } from '../classifica/regole';
import { TESTI } from '../text/testi';

const T = TESTI.classifica;

/** com'è andata: la riga da mostrare al posto del modulo, oppure perché non è partito */
export interface Esito {
  ok: boolean;
  testo: string;
  /** "3° su 120" */
  posto?: string;
}

/** l'ultimo soprannome usato su questo telefono: si ritrova già scritto, da confermare o cambiare */
export function ultimoNome(): string {
  try {
    const n = (JSON.parse(localStorage.getItem('permesso.io') ?? 'null') as { nome?: unknown } | null)?.nome;
    return typeof n === 'string' ? n : '';
  } catch {
    return '';
  }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, testo: string, parent: Element): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.textContent = testo;
  parent.append(e);
  return e;
}

let conta = 0;
export class Soprannome {
  readonly box: HTMLElement;
  private campo: HTMLInputElement | null = null;
  private fatto = '';

  /** `scrive`: il campo è stato toccato (sul telefono si apre la tastiera) o lasciato */
  constructor(parent: Element, private manda: (nome: string) => Promise<Esito>, private scrive: (si: boolean) => void = () => undefined) {
    this.box = el('div', 'soprannome', '', parent);
    this.box.setAttribute('role', 'status');
  }

  /** il soprannome che si legge adesso: mandato, oppure scritto e non ancora mandato */
  get nome(): string {
    if (this.fatto) return this.fatto;
    const n = pulisciNome(this.campo?.value ?? '');
    return n && controllaNome(n) === 'ok' ? n : '';
  }

  vuoto(): void {
    this.box.replaceChildren();
    this.box.style.minHeight = '';
    this.campo = null;
    this.fatto = '';
  }

  /** Il modulo pronto per una partita nuova. */
  pronto(): void {
    this.vuoto();
    const f = el('form', '', '', this.box);
    f.noValidate = true;
    const lab = el('label', '', T.nome, f);
    const campo = (this.campo = el('input', '', '', f));
    lab.htmlFor = `soprannome${++conta}`;
    Object.assign(campo, { id: lab.htmlFor, type: 'text', maxLength: NOME_MAX, autocomplete: 'off', spellcheck: false, name: 'soprannome', enterKeyHint: 'send', placeholder: T.esempio, value: ultimoNome() });
    campo.setAttribute('autocapitalize', 'words');
    const b = el('button', 'bottone', T.manda, f);
    b.type = 'submit';
    const avviso = el('small', '', T.avviso, f);
    const dico = (t: string): void => { avviso.textContent = t; avviso.classList.add('male'); };
    campo.addEventListener('input', () => { avviso.textContent = T.avviso; avviso.classList.remove('male'); });
    let t = 0;
    campo.addEventListener('focus', () => { clearTimeout(t); campo.select(); this.scrive(true); });
    // un attimo di ritardo: se la scheda si rimettesse a posto subito, il dito che va sul bottone lo mancherebbe
    campo.addEventListener('blur', () => { t = window.setTimeout(() => this.scrive(false), 400); });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      if (b.disabled) return;
      const nome = pulisciNome(campo.value), esito = controllaNome(nome);
      if (esito !== 'ok') { dico(T.errori[esito]); return; }
      b.disabled = campo.readOnly = true;
      b.textContent = T.attimo;
      void this.manda(nome)
        .catch((): Esito => ({ ok: false, testo: T.errori.rete }))
        .then((r) => {
          if (!f.isConnected) return; // intanto è cominciata un'altra partita
          if (!r.ok) {
            b.disabled = campo.readOnly = false;
            b.textContent = T.manda;
            dico(r.testo);
            return;
          }
          this.condivisa(nome, r.testo);
        });
    });
  }

  /** La partita è in classifica, mandata da qui o dalla schermata della classifica: al posto del modulo resta com'è andata. */
  condivisa(nome: string, testo: string): void {
    if (!this.campo) return;
    this.campo.blur();
    // la scheda resta alta uguale, così i bottoni sotto non si spostano
    this.box.style.minHeight = `${this.box.offsetHeight}px`;
    this.campo = null;
    this.fatto = nome;
    this.box.replaceChildren();
    el('p', 'fatto', testo, this.box);
  }
}
