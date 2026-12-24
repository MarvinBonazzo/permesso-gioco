/** Immagine da condividere, fatta sul momento: la scena com'è adesso, più il risultato. */
import type { App } from '../app';
import { COURSE_LEN, PERCORSO } from '../game/levels';
import { TESTI } from '../text/testi';

const W = 1080;
const H = 1350;
const NERO = '#1c100b', CARTA = '#fff6e0', OCRA = '#ffb81c', VIOLA = '#5a2391', GIGLIO = '#d6281f';
const GRIDO = "'Permesso Grido', 'Arial Black', sans-serif";
const TESTO = "'Barlow Condensed', 'Arial Narrow', sans-serif";

type C2 = CanvasRenderingContext2D;

/** scritta a contorno spesso, centrata, girata di qualche grado; si restringe se non ci sta */
function grida(c: C2, testo: string, x: number, y: number, corpo: number, colore: string, giro = -3, largo = W - 90): void {
  c.save();
  c.font = `400 ${corpo}px ${GRIDO}`;
  const k = Math.min(1, largo / c.measureText(testo).width);
  c.translate(x, y);
  c.rotate((giro * Math.PI) / 180);
  c.scale(k, k);
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.lineJoin = 'round';
  c.lineWidth = corpo * 0.17;
  c.strokeStyle = NERO;
  c.strokeText(testo, 0, 0);
  c.fillStyle = colore;
  c.fillText(testo, 0, 0);
  c.restore();
}
/** nastro colorato con dentro una riga di testo */
function nastro(c: C2, testo: string, x: number, y: number, corpo: number, fondo: string, colore = CARTA, giro = -1.4): void {
  c.save();
  c.font = `700 ${corpo}px ${TESTO}`;
  const l = c.measureText(testo).width;
  c.translate(x, y);
  c.rotate((giro * Math.PI) / 180);
  const w = l + corpo * 1.3, h = corpo * 1.55;
  c.fillStyle = fondo;
  c.fillRect(-w / 2, -h / 2, w, h);
  c.lineWidth = 7;
  c.strokeStyle = NERO;
  c.strokeRect(-w / 2, -h / 2, w, h);
  c.fillStyle = colore;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(testo, 0, corpo * 0.04);
  c.restore();
}
/** divide un titolo in righe che stanno nella larghezza data */
function righe(c: C2, testo: string, corpo: number, largo: number): string[] {
  c.font = `400 ${corpo}px ${GRIDO}`;
  const out: string[] = [];
  let r = '';
  for (const p of testo.split(' ')) {
    const q = r ? `${r} ${p}` : p;
    if (r && c.measureText(q).width > largo) {
      out.push(r);
      r = p;
    } else r = q;
  }
  if (r) out.push(r);
  return out;
}

/** il nome scelto per la classifica, se c'è */
function nome(): string {
  try {
    return String((JSON.parse(localStorage.getItem('permesso.io') ?? 'null') as { nome?: string } | null)?.nome ?? '');
  } catch {
    return '';
  }
}

export function componi(app: App): HTMLCanvasElement {
  const vinto = app.state === 'won';
  const sim = app.sim;
  const tela = app.scatta(W, H, vinto ? 0.13 : 0.1);
  const c = tela.getContext('2d')!;
  // un velo in alto e in basso, perché le scritte si leggano su qualunque sfondo
  const velo = (y0: number, y1: number, a: number): void => {
    const g = c.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, `rgba(28,16,11,${a})`);
    g.addColorStop(1, 'rgba(28,16,11,0)');
    c.fillStyle = g;
    c.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0));
  };
  velo(0, 230, 0.42);
  velo(H, H - 470, 0.6);
  grida(c, TESTI.titolo, W / 2, 168, 132, OCRA, -4);
  const chi = nome();
  nastro(c, (chi ? `${chi}  •  ` : '') + TESTI.percorsi[PERCORSO.id].nome, W / 2, 240, 40, VIOLA, CARTA, -4);
  if (vinto) {
    const rr = righe(c, TESTI.titoli[sim.worn].toUpperCase(), 92, W - 130);
    rr.forEach((r, i) => grida(c, r, W / 2, H - 205 - (rr.length - 1 - i) * 92, 92, CARTA, -2));
    nastro(c, `${sim.worn} vestiti su 6  •  ${sim.nears} per un pelo  •  ${app.score()} punti`, W / 2, H - 118, 46, VIOLA);
  } else {
    const m = Math.max(1, Math.ceil(COURSE_LEN - sim.s));
    grida(c, 'T’HANNO VISTO', W / 2, H - 300, 128, '#fff', -3);
    grida(c, 'I’ PIPINO!', W / 2, H - 178, 128, '#fff', -3);
    nastro(c, TESTI.sconfittaSotto(m), W / 2, H - 100, 50, GIGLIO);
  }
  if (location.protocol === 'https:') {
    c.font = `700 32px ${TESTO}`;
    c.textAlign = 'center';
    c.fillStyle = CARTA;
    c.fillText((location.host + location.pathname).replace(/\/(index\.html)?$/, ''), W / 2, H - 24);
  }
  return tela;
}

export async function shareResult(app: App): Promise<void> {
  await Promise.all([document.fonts.load(`400 90px ${GRIDO}`), document.fonts.load(`700 40px ${TESTO}`)]).catch(() => undefined);
  const vinto = app.state === 'won';
  const testo = TESTI.condivisione(vinto, Math.max(1, Math.ceil(COURSE_LEN - app.sim.s)), TESTI.titoli[app.sim.worn] ?? '');
  const tela = componi(app);
  const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, 'image/jpeg', 0.9));
  if (!blob) return;
  const file = new File([blob], 'permesso.jpg', { type: 'image/jpeg' });
  const url = location.protocol === 'https:' ? location.href.split(/[?#]/)[0] : '';
  const dati: ShareData = { files: [file], text: url ? `${testo} ${url}` : testo };
  const dito = matchMedia('(pointer: coarse)').matches;
  if (dito && navigator.canShare?.(dati)) {
    try {
      await navigator.share(dati);
      return;
    } catch (e) {
      // chi chiude il pannello non vuole un file scaricato a sorpresa
      if ((e as DOMException).name === 'AbortError') return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'permesso.jpg';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  app.ui.avviso(TESTI.salvata);
}
