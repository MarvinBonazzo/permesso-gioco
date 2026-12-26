/** La schermata della classifica e l'invio dei punti. Si carica solo quando serve. */
import type { ModoId } from '../game/levels';
import { TESTI } from '../text/testi';
import { Soprannome, type Esito, type Riga } from '../ui/soprannome';
import { MOTORE } from '../arbitro/motore';
import { chiavePubblica, chiSono, pubblica, scarica, type Classifica } from './archivio';
import { provaDi, segna } from './giudice';
import { chiaviDi, type Impresa, type Prova, type Voce } from './regole';

const T = TESTI.classifica;

/** I nomi li scrivono gli altri: qui dentro passa solo testo, mai HTML. */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, testo: string, parent: Element): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.textContent = testo;
  parent.append(e);
  return e;
}
const punti = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, '.');

const viste = new Map<ModoId, Classifica>();
let giro = 0;

/** la riga dell'ultima partita mandata: resta sempre in vista */
let ultima = '';
/** una partita finita e ancora da mandare: `xs` è dove si è passati, passo per passo */
export interface Finita { percorso: ModoId; id: string; v: Impresa; gettone: string; xs: Float32Array; prova?: Promise<Prova | null> }
/** Prepara la prova della partita: la si rigioca subito, per essere sicuri che torni anche a chi guarda la classifica. */
export const prepara = (f: Finita): Promise<Prova | null> => (f.prova ??= (async () => {
  const io = await chiSono();
  const p = io && (await provaDi({ ...f.v, chi: chiavePubblica(io), percorso: f.percorso, gettone: f.gettone }, f.xs));
  return p ? { m: MOTORE, g: f.gettone, p } : null;
})());
/** Mette in classifica la partita col nome scelto e dice a che posto è arrivata. */
export async function condividi(f: Finita, nome: string): Promise<Esito> {
  const { percorso } = f, prova = await prepara(f);
  if (!prova) return { ok: false, testo: T.errori.prova };
  const c = await pubblica(percorso, f.id, nome, f.v, prova);
  segna(c.id, true);
  if (!c.presa) return { ok: false, testo: T.errori.rete };
  const l = await scarica(percorso);
  if (l.risposte) viste.set(percorso, l);
  ultima = c.id;
  const n = Math.max(l.voci.findIndex((x) => x.id === c.id), 0), posto = T.posto(n + 1, Math.max(l.voci.length, 1));
  // le prime tre righe, o le prime due più questa: finiscono sull'immagine da condividere
  const quali = n < 3 ? [0, 1, 2] : [0, 1, n];
  const podio: Riga[] = quali.filter((i) => l.voci[i]).map((i) => ({ n: i + 1, nome: l.voci[i].nome, punti: l.voci[i].punti, ora: i === n }));
  return { ok: true, posto, podio, testo: T.fatto(nome, posto) };
}

export interface Apertura {
  /** quale classifica si vede per prima, e fra quali si può scegliere */
  percorso: ModoId;
  aperti: readonly ModoId[];
  /** punti della partita appena finita, se è ancora da mandare */
  punti: number | null;
  /** la partita è appena andata in classifica: com'è finita */
  fatto?: string;
  manda: (nome: string) => Promise<Esito>;
}
export async function apri(box: HTMLElement, o: Apertura): Promise<void> {
  box.replaceChildren();
  const schede = el('div', 'percorsi', '', box), sopra = el('div', 'io', '', box), lista = el('ol', 'lista', '', box), nota = el('p', 'nota', '', box);
  nota.setAttribute('role', 'status');
  schede.hidden = o.aperti.length < 2;
  let percorso = o.percorso;
  let io = await chiSono();
  const bottoni = o.aperti.map((id) => {
    const b = el('button', '', TESTI.percorsi[id].nome, schede);
    b.type = 'button';
    b.addEventListener('click', () => void mostra(id));
    return { b, id };
  });

  const disegna = (c: Classifica): void => {
    // le righe di chi gioca qui sono colorate, anche quelle fatte da un altro suo browser; quella della partita appena mandata resta sempre in vista
    const mie = io ? chiaviDi(chiavePubblica(io)) : [];
    const riga = (v: Voce, i: number): void => {
      const r = el('li', !mie.includes(v.chi) ? '' : v.id === ultima ? 'mia ora' : 'mia', '', lista);
      el('b', '', String(i + 1), r);
      el('span', 'nome', v.nome, r);
      el('span', 'come', (v.vestiti ? T.arrivato(v.vestiti) : T.metri(v.metri)) + (v.tel ? T.telefono : ''), r);
      el('strong', '', punti(v.punti), r);
    };
    lista.replaceChildren();
    c.voci.slice(0, 50).forEach(riga);
    const n = c.voci.findIndex((v) => v.id === ultima);
    if (n >= 50) { el('li', 'salto', '…', lista); riga(c.voci[n], n); }
    nota.textContent = c.voci.length ? '' : c.risposte ? T.vuota : T.zitta;
  };

  if (o.fatto) el('p', 'fatto grido', o.fatto, sopra);
  else if (o.punti === null) el('p', '', T.prima, sopra);
  else {
    el('p', '', T.questi(punti(o.punti)), sopra);
    new Soprannome(sopra, async (nome) => {
      const r = await o.manda(nome);
      if (r.ok) {
        io = await chiSono();
        void mostra(o.percorso);
      }
      return r;
    }).pronto();
  }

  const mostra = async (p: ModoId): Promise<void> => {
    percorso = p;
    const mio = ++giro;
    for (const { b, id } of bottoni) b.setAttribute('aria-pressed', String(id === p));
    const gia = viste.get(p);
    if (gia) disegna(gia); else { lista.replaceChildren(); nota.textContent = T.aspetta; }
    const c = await scarica(p, (x) => { if (mio === giro && box.isConnected && x.voci.length) disegna(x); });
    if (c.risposte) viste.set(p, c);
    if (mio === giro && (c.risposte || !gia)) disegna(c);
  };
  await mostra(percorso);
}
