/** La schermata della classifica e l'invio dei punti. Si carica solo quando serve. */
import { PERCORSI, type PercorsoId } from '../game/levels';
import { TESTI } from '../text/testi';
import { chiavePubblica, chiSono, iscrivi, libero, pubblica, scarica, type Classifica } from './archivio';
import { controllaNome, NOME_MAX, nomiMostrati, pulisciNome, type Impresa, type Voce } from './regole';

const T = TESTI.classifica;
type Migliori = (p: PercorsoId) => Impresa | undefined;

/** I nomi li scrivono gli altri: qui dentro passa solo testo, mai HTML. */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, testo: string, parent: Element): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.textContent = testo;
  parent.append(e);
  return e;
}
const punti = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, '.');

const viste = new Map<PercorsoId, Classifica>();
let giro = 0;

/** Se questo telefono è iscritto, consegna i punti che ancora non sono in classifica (anche quelli di quando non c'era rete). */
async function allinea(migliori: Migliori): Promise<void> {
  const io = await chiSono();
  if (!io) return;
  await Promise.all(PERCORSI.map(async (p) => {
    const m = migliori(p.id);
    if (!m) return;
    let gia = -1;
    try { gia = (JSON.parse(io.firmate[p.id]?.content ?? '{"punti":-1}') as { punti: number }).punti; } catch { /* si rifirma */ }
    if (m.punti > gia) await pubblica(p.id, m);
  }));
}
/** Fine partita di chi è iscritto: manda i punti e dice a che posto è. */
export async function manda(percorso: PercorsoId, migliori: Migliori): Promise<string | null> {
  const io = await chiSono();
  if (!io) return null;
  await allinea(migliori);
  const c = await scarica(percorso);
  if (c.risposte) viste.set(percorso, c);
  const chi = chiavePubblica(io), n = c.voci.findIndex((v) => v.chi === chi);
  return c.risposte && n >= 0 ? T.posto(n + 1, c.voci.length) : null;
}

export async function apri(box: HTMLElement, iniziale: PercorsoId, migliori: Migliori, dito: boolean): Promise<void> {
  box.replaceChildren();
  const schede = el('div', 'percorsi', '', box), sopra = el('div', 'io', '', box), lista = el('ol', 'lista', '', box), nota = el('p', 'nota', '', box);
  nota.setAttribute('role', 'status');
  let percorso = iniziale;
  let io = await chiSono();
  const bottoni = PERCORSI.map((p) => {
    const b = el('button', '', TESTI.percorsi[p.id].nome, schede);
    b.type = 'button';
    b.addEventListener('click', () => void mostra(p.id));
    return { b, id: p.id };
  });

  const disegna = (c: Classifica): void => {
    const mia = io ? chiavePubblica(io) : '';
    const nomi = nomiMostrati(c.voci);
    const riga = (v: Voce, i: number): void => {
      const r = el('li', v.chi === mia ? 'mia' : '', '', lista);
      el('b', '', String(i + 1), r);
      el('span', 'nome', nomi.get(v.chi)!, r);
      el('span', 'come', (v.vestiti ? T.arrivato(v.vestiti) : T.metri(v.metri)) + (v.tel ? T.telefono : ''), r);
      el('strong', '', punti(v.punti), r);
    };
    lista.replaceChildren();
    c.voci.slice(0, 50).forEach(riga);
    const n = c.voci.findIndex((v) => v.chi === mia);
    if (n >= 50) { el('li', 'salto', '…', lista); riga(c.voci[n], n); }
    if (io) { sopra.replaceChildren(); el('p', '', n >= 0 ? `${io.nome}: ${T.posto(n + 1, c.voci.length)}` : T.ciao(io.nome), sopra); }
    nota.textContent = c.voci.length ? '' : c.risposte ? T.vuota : T.zitta;
  };

  const modulo = (): void => {
    sopra.replaceChildren();
    if (io) { el('p', '', T.ciao(io.nome), sopra); return; }
    if (!PERCORSI.some((p) => migliori(p.id))) { el('p', '', T.prima, sopra); return; }
    const f = el('form', '', '', sopra);
    f.noValidate = true;
    const lab = el('label', '', T.nome, f);
    const campo = el('input', '', '', lab);
    Object.assign(campo, { type: 'text', maxLength: NOME_MAX, autocomplete: 'off', spellcheck: false, name: 'soprannome', enterKeyHint: 'done' });
    campo.setAttribute('autocapitalize', 'words');
    const b = el('button', 'bottone', T.manda, f);
    b.type = 'submit';
    const avviso = el('small', '', T.avviso(dito), f);
    const dico = (t: string): void => { avviso.textContent = t; avviso.classList.add('male'); };
    campo.addEventListener('input', () => { avviso.textContent = T.avviso(dito); avviso.classList.remove('male'); });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      if (b.disabled) return;
      const nome = pulisciNome(campo.value), esito = controllaNome(nome);
      if (esito !== 'ok') { dico(T.errori[esito]); return; }
      b.disabled = campo.readOnly = true;
      b.textContent = T.aspetta;
      void (async () => {
        const si = await libero(nome);
        if (!si) {
          b.disabled = campo.readOnly = false;
          b.textContent = T.manda;
          dico(si === null ? T.errori.rete : T.errori.preso);
          return;
        }
        io = await iscrivi(nome);
        campo.blur();
        await allinea(migliori);
        viste.clear();
        modulo();
        await mostra(percorso);
      })();
    });
  };

  const mostra = async (p: PercorsoId): Promise<void> => {
    percorso = p;
    const mio = ++giro;
    for (const { b, id } of bottoni) b.setAttribute('aria-pressed', String(id === p));
    const gia = viste.get(p);
    if (gia) disegna(gia); else { lista.replaceChildren(); nota.textContent = T.aspetta; }
    const c = await scarica(p, (x) => { if (mio === giro && box.isConnected && x.voci.length) disegna(x); });
    if (c.risposte) viste.set(p, c);
    if (mio === giro && (c.risposte || !gia)) disegna(c);
  };

  modulo();
  void allinea(migliori).then(() => mostra(percorso));
  if (viste.has(percorso)) disegna(viste.get(percorso)!); else nota.textContent = T.aspetta;
}
