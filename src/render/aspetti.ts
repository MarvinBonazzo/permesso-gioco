/**
 * I personaggi speciali: chi in centro a Firenze non ti aspetti, o ti aspetti benissimo.
 *
 * Sono solo un vestito. Chi li porta resta un turista normale, con la stessa larghezza e gli stessi movimenti:
 * né la difficoltà né i percorsi cambiano. Ognuno ha la sua geometria, leggera quanto quella di un turista.
 */
import * as THREE from 'three';
import { KINDS, type Course, type Kind, type TouristDef } from '../game/course';
import { Rng } from '../game/rng';
import { SLOT as S } from './charMaterial';
import { arms, face, legs } from './greybox';
import { PrimBuilder } from './prim';
import { B } from './rig';

export const ASPETTI = [
  'sposa', 'sposo', 'beatrice', 'dante', 'virgilio', 'laureato', 'vigile', 'cameriere',
  'tamburino', 'bagnante', 'corridore', 'monopattino', 'nonna', 'fisarmonica', 'statua',
  'diavolo', 'caronte', 'fantasma', 'mimo', 'alfiere',
] as const;
/** Questi stanno solo all'Inferno: a Firenze non si devono vedere mai, se no il segreto è finito. */
export const DANNATI: readonly string[] = ['diavolo', 'caronte', 'fantasma'];
/** Questi vengono con la loro mossa, e la mossa c'è solo da Ponte Vecchio in poi. */
export const DEL_MESTIERE: readonly string[] = ['mimo', 'alfiere'];
export type Aspetto = (typeof ASPETTI)[number];
/** Tutto quello che si può disegnare: i tipi di turista e i personaggi speciali. */
export type Figura = Kind | Aspetto;

/** Con che numero ognuno compare nella sagoma comune e nel suo guardaroba: prima i tipi, poi gli speciali. */
export const numero = (f: Figura): number => {
  const i = KINDS.indexOf(f as Kind);
  return i >= 0 ? i + 1 : KINDS.length + 1 + ASPETTI.indexOf(f as Aspetto);
};

/** Chi può vestirsi da chi: a parità di larghezza e senza togliere di mano quello che serve alla mossa. */
const PARTI: Partial<Record<Kind, readonly Aspetto[]>> = {
  selfie: ['dante'], mappa: ['fisarmonica'], gelato: ['laureato'], trolley: ['nonna'], cappellone: ['vigile'], guida: ['virgilio'],
  fotografo: ['cameriere'], zaino: ['tamburino'], telefono: ['corridore', 'monopattino', 'beatrice'], calzini: ['bagnante'], buste: ['sposa'],
};
/** All'Inferno: chi guida è Caronte, il resto lo fanno diavoli in ferie e anime in gita. */
const PARTI_INFERNO: typeof PARTI = {
  selfie: ['diavolo', 'dante'], mappa: ['fantasma', 'diavolo'], gelato: ['fantasma', 'laureato'], trolley: ['nonna'], cappellone: ['diavolo', 'caronte'], guida: ['caronte', 'virgilio'],
  fotografo: ['fantasma', 'diavolo'], zaino: ['diavolo'], telefono: ['fantasma', 'corridore', 'beatrice'], calzini: ['bagnante', 'diavolo'], buste: ['fantasma', 'sposa'], bastoncini: ['diavolo'],
};
const COPPIE: readonly (readonly [Aspetto, Aspetto])[] = [['sposa', 'sposo'], ['beatrice', 'dante']];
/** metri fra due apparizioni dello stesso personaggio, e quanto spesso ne arriva uno */
const RARI = 70, SPESSO = 0.45, RARI_INFERNO = 7;

/** Decide in anticipo chi è chi per tutta la partita: dallo stesso seme, sempre gli stessi, mai due uguali vicini. */
export function assegna(corso: Course): Map<number, Aspetto> {
  const out = new Map<number, Aspetto>(), ultimo = new Map<Aspetto, number>();
  const giu = corso.percorso === 'inferno', parti = giu ? PARTI_INFERNO : PARTI;
  const libero = (a: Aspetto, s: number): boolean => s - (ultimo.get(a) ?? -1e9) > (DANNATI.includes(a) ? RARI_INFERNO : RARI);
  const dai = (t: TouristDef, a: Aspetto): void => { ultimo.set(a, t.sc); out.set(t.id, a); };
  for (const w of corso.waves) {
    for (const t of w.tourists) {
      if (t.fuoco || t.cosa) continue;
      const r = new Rng(t.seed ^ 0x1265);
      if (t.kind === 'innamorata') {
        const lui = w.tourists.find((q) => q.kind === 'innamorato');
        const c = COPPIE.filter(([a, b]) => libero(a, t.sc) && libero(b, t.sc));
        if (lui && c.length && r.chance(0.7)) { const [a, b] = r.pick(c); dai(t, a); dai(lui, b); }
        continue;
      }
      if (t.statua) { dai(t, 'statua'); continue; }
      if (t.mimo) { dai(t, 'mimo'); continue; }
      // laggiù l'insegna la porta un ignavo: è condannato a correrle dietro
      if (t.bandiera) { dai(t, giu ? 'fantasma' : 'alfiere'); continue; }
      if (t.vetrina || t.vagone !== undefined) continue;
      // in posa per la foto c'è spesso una statua vivente
      if (t.posa) { if (libero('statua', t.sc) && r.chance(0.65)) dai(t, 'statua'); continue; }
      if (t.giro || t.spalle || t.masso || t.cane || t.catena !== undefined) continue;
      const l = (parti[t.kind] ?? []).filter((a) => libero(a, t.sc) && !(t.onda && a === 'corridore') && !(a === 'nonna' && !t.trolley));
      if (l.length && r.chance(giu ? 0.72 : SPESSO)) dai(t, r.pick(l));
    }
  }
  return out;
}

// ------------------------------------------------------------------ mattoni

type V = [number, number, number];
/** Sagoma del busto o di una gonna: [altezza, raggio x, raggio z, centro z] dall'alto in basso. */
type Sagoma = [number, number, number, number][];
const PI = Math.PI;
const LATI = [[1, B.armL, B.foreL, B.handL, B.legL, B.shinL, B.footL], [-1, B.armR, B.foreR, B.handR, B.legR, B.shinR, B.footR]] as const;

const GIACCA: Sagoma = [
  [1.2, 0.1, 0.092, 0.004], [1.165, 0.166, 0.128, 0], [1.09, 0.222, 0.162, 0], [1.0, 0.228, 0.172, 0.003], [0.9, 0.224, 0.196, 0.016],
  [0.8, 0.224, 0.21, 0.03], [0.72, 0.216, 0.196, 0.022], [0.6, 0.214, 0.188, 0.008], [0.52, 0.218, 0.19, 0.006],
];
const CORPETTO: Sagoma = [
  [1.19, 0.1, 0.09, 0.004], [1.15, 0.17, 0.13, 0], [1.08, 0.217, 0.158, 0], [1.0, 0.222, 0.166, 0.003], [0.9, 0.212, 0.186, 0.015],
  [0.8, 0.212, 0.2, 0.029], [0.72, 0.208, 0.19, 0.022],
];
const allarga = (s: Sagoma, d: number): Sagoma => s.map(([y, a, b, c]) => [y, a + d, b + d, c]);
const fra = (s: readonly number[][], v: number): number[] => {
  const n = s.length - 1, q = Math.min(n - 1e-4, Math.max(0, v * n)), i = Math.floor(q);
  return s[i].map((c, j) => c + (s[i + 1][j] - c) * (q - i));
};
const morbido = (t: number): number => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

/** Quanto sporge davanti una sagoma nel punto (x, y). */
function sporge(s: Sagoma, x: number, y: number, fuori: number): number {
  let i = 1;
  while (i < s.length - 1 && y < s[i][0]) i++;
  const A = s[i - 1], Z = s[i], k = Math.max(0, Math.min(1, (y - A[0]) / (Z[0] - A[0])));
  const [, rx, rz, zc] = A.map((c, j) => c + (Z[j] - c) * k);
  return zc + rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)) + fuori;
}
/** Pannello di stoffa appoggiato sul davanti: sparati, cravatte, pettorine. `righe` = [altezza, da x, a x]. */
function pannello(p: PrimBuilder, slot: number, s: Sagoma, righe: [number, number, number][], fuori = 0.007, nu = 2): void {
  const k = (y: number, g: number, h: number): number => Math.max(0, Math.min(1, (y - g) / (h - g)));
  p.tela(
    slot, nu, righe.length - 1,
    (u, v) => { const [y, a, b] = fra(righe, v), x = a + (b - a) * u; return [x, y, sporge(s, x, y, fuori)]; },
    (_, v) => { const y = fra(righe, v)[0]; return y > 0.86 ? [B.chest, B.belly, k(y, 0.86, 1.02)] : [B.belly, B.hips, k(y, 0.7, 0.86)]; },
    () => 1,
  );
}
/** Gonne, tonache e grembiuli: seguono il bacino, con le pieghe che si aprono verso l'orlo. */
function gonna(p: PrimBuilder, slot: number, s: Sagoma, pieghe = 0.022, seg = 30, onde = 7, da = 0): void {
  p.tela(
    slot, Math.max(9, Math.round(seg * p.k)), s.length - 1,
    (u, v) => {
      const t = da + u * (2 * PI - 2 * da), [y, rx, rz, zc] = fra(s, v), o = Math.cos(onde * t) * pieghe * v ** 1.3;
      return [Math.sin(t) * (rx + o), y, zc + Math.cos(t) * (rz + o)];
    },
    () => [B.hips, 0, 1], (u, v) => 1 - 0.3 * v * (0.5 - 0.5 * Math.cos(onde * (da + u * (2 * PI - 2 * da)))),
  );
}
/** Maniche e mani: `su` e `giu` sono i colori sopra e sotto il gomito, `polso` quanto si apre la manica in fondo. */
function braccia(p: PrimBuilder, su: number, giu: number, largo = 1, polso = 1): void {
  for (const [s, U, E, H] of LATI) {
    p.tube(U, su, [s * 0.2, 1.1, 0], [s * 0.225, 0.86, 0], 0.067 * largo, 0.056 * largo, 9);
    p.tube(E, giu, [s * 0.225, 0.86, 0], [s * 0.2345, 0.68, 0.008], 0.051 * largo, 0.044 * largo * polso, 8);
    p.ball(H, S.skin, [s * 0.235, 0.61, 0.01], [0.045, 0.06, 0.045], 9);
  }
}
/** Quello che spunta sotto una gonna lunga: stinchi e scarpe. */
function stinchi(p: PrimBuilder, slot: number, scarpa: number = S.shoes): void {
  for (const [s, , , , , K, F] of LATI) p.tube(K, slot, [s * 0.105, 0.33, 0], [s * 0.11, 0.09, 0], 0.056, 0.047, 7).ball(F, scarpa, [s * 0.115, 0.05, 0.045], [0.062, 0.05, 0.12], 10);
}
/** i particolari piccoli si disegnano solo da vicino */
const vicino = (p: PrimBuilder): boolean => p.k > 0.6;
const chioma = (p: PrimBuilder): void => { p.ball(B.head, S.hair, [0, 1.55, -0.04], [0.217, 0.162, 0.207], 14); };
/** Capelli lunghi che scendono dietro le spalle. */
const lunghi = (p: PrimBuilder, y = 1.32, h = 0.26): void => { chioma(p); p.ball(B.head, S.hair, [0, y, -0.11], [0.208, h, 0.115], 11); };
const baffi = (p: PrimBuilder, r = 0.022): void => { for (const s of [1, -1]) p.tube(B.head, S.hair, [0, 1.352, 0.228], [s * 0.1, 1.336, 0.195], r, r * 0.45, 6); };
const barba = (p: PrimBuilder): void => { p.ball(B.head, S.hair, [0, 1.285, 0.055], [0.178, 0.125, 0.165], 11); };
const lacci = (p: PrimBuilder, slot: number, y = 1.18): void => { for (const s of [1, -1]) p.ball(B.chest, slot, [s * 0.043, y, 0.142], [0.042, 0.03, 0.018], 7); };
/** Corona di foglie: due rametti che dalla nuca arrivano alle tempie. */
function corona(p: PrimBuilder, foglia: number, bacca: number, y = 1.585, rx = 0.222, rz = 0.214): void {
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), g = new THREE.OctahedronGeometry(1, 0);
  for (const s of [1, -1]) for (let i = 0; i < 6; i++) {
    const a = PI - 0.2 - (i / 5) * (PI - 0.45), pos = new THREE.Vector3(s * Math.sin(a) * rx, y + (i % 2) * 0.016, 0.002 + Math.cos(a) * rz);
    const fuori = new THREE.Vector3(s * Math.sin(a), 0.35, Math.cos(a)).normalize();
    Y.set(-s * Math.cos(a), i % 2 ? 0.42 : -0.12, Math.sin(a)).addScaledVector(fuori, 0.22).normalize();
    Z.copy(fuori).addScaledVector(Y, -fuori.dot(Y)).normalize();
    X.crossVectors(Y, Z);
    p.add(g, new THREE.Matrix4().makeBasis(X, Y, Z).scale(new THREE.Vector3(0.034, 0.082, 0.014)).setPosition(pos.clone().addScaledVector(Y, 0.024)), B.hat, foglia, i % 2 ? 1 : 0.78);
    if (i % 2 && vicino(p)) p.add(g, new THREE.Matrix4().makeScale(0.02, 0.02, 0.02).setPosition(pos.addScaledVector(fuori, 0.028)), B.hat, bacca);
  }
}
/** Mazzo di palline: fiori, spuma, riccioli. */
function mazzo(p: PrimBuilder, bone: number, c: V, R: number, r: number, colori: number[], n: number): void {
  if (!vicino(p)) { n = Math.ceil(n / 2); r *= 1.3; }
  for (let i = 0; i < n; i++) {
    const q = i ? 1 : 0, a = i * ((2 * PI) / (n - 1));
    p.ball(bone, colori[i % colori.length], [c[0] + Math.sin(a) * R * q, c[1] + (1 - q) * R * 0.6, c[2] + Math.cos(a) * R * q], r, 7);
  }
}
/** Cifra a segmenti, per il pettorale: x cresce verso la sinistra di chi lo porta. */
function cifra(p: PrimBuilder, n: number, x: number, y: number, h: number, z: number): void {
  const SEG = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f][n], w = h * 0.5, g = h * 0.16;
  const pos: [number, number, boolean][] = [[0, h / 2, true], [w / 2, h / 4, false], [w / 2, -h / 4, false], [0, -h / 2, true], [-w / 2, -h / 4, false], [-w / 2, h / 4, false], [0, 0, true]];
  const f = new THREE.PlaneGeometry(1, 1);
  pos.forEach(([dx, dy, piatto], i) => { if (SEG & (1 << i)) p.add(f, new THREE.Matrix4().makeScale(piatto ? w : g, piatto ? g : h / 2, 1).setPosition(x + dx, y + dy, z), B.chest, S.black); });
}

/** Il costume del corteo storico: mezzo d'un colore e mezzo dell'altro, gorgiera e berretto con la piuma. */
function corteo(p: PrimBuilder): void {
  face(p, 0.06, p.k);
  chioma(p);
  const F: Sagoma = [...GIACCA.slice(0, 7), [0.62, 0.23, 0.21, 0.014], [0.53, 0.262, 0.244, 0.008]];
  p.busto(S.panno, F, 11, 1, 0, 0.5).busto(S.accD, F, 11, 1, 0.5, 1);
  for (const [s, U, E, H, L, K, Fo] of LATI) {
    const a = s > 0 ? S.accD : S.panno, b = s > 0 ? S.panno : S.accD;
    p.tube(U, a, [s * 0.2, 1.1, 0], [s * 0.225, 0.86, 0], 0.068, 0.058, 8).tube(E, a, [s * 0.225, 0.86, 0], [s * 0.2345, 0.68, 0.008], 0.052, 0.044, 8).ball(H, S.skin, [s * 0.235, 0.61, 0.01], [0.045, 0.06, 0.045], 9);
    p.ball(U, b, [s * 0.21, 1.04, 0], [0.108, 0.1, 0.105], 9);
    p.tube(L, a, [s * 0.1, 0.57, 0], [s * 0.105, 0.33, 0], 0.092, 0.076, 9).tube(K, a, [s * 0.105, 0.33, 0], [s * 0.11, 0.09, 0], 0.072, 0.056, 9).ball(Fo, S.shoes, [s * 0.115, 0.05, 0.045], [0.062, 0.05, 0.13], 9);
  }
  // gorgiera
  if (!vicino(p)) p.anello(B.chest, S.white, [0, 1.195, 0.006], 0.13, 0.034, [1, 1, 1], 14);
  else for (let i = 0; i < 9; i++) { const a = (i / 9) * 2 * PI; p.ball(B.chest, S.white, [Math.sin(a) * 0.125, 1.19 + (i % 2) * 0.016, 0.006 + Math.cos(a) * 0.12], [0.052, 0.03, 0.052], 6); }
  // berretto a sghembo con la piuma
  p.add(new THREE.SphereGeometry(1, 12, 7), new THREE.Matrix4().compose(new THREE.Vector3(0.03, 1.66, -0.01), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0, -0.2)), new THREE.Vector3(0.285, 0.09, 0.275)), B.hat, S.panno);
  p.serpe(B.hat, S.white, [[-0.2, 1.64, 0.13], [-0.29, 1.8, 0.07], [-0.3, 1.95, -0.07], [-0.21, 2.0, -0.24]], [0.018, 0.044, 0.046, 0.008], 6, 3, [0, 0, 1]);
}

/** Quello che si tiene in mano o sotto i piedi: nella scena finale lo lasciano, perché le mani servono per indicare. */
type Molla = (f: () => void) => void;

const MODELLI: Record<Aspetto, (p: PrimBuilder, molla: Molla) => void> = {
  /** Scappa dalla chiesa col bouquet in mano: sotto lo strascico ha le scarpe da corsa. */
  sposa(p, molla) {
    face(p, 0.045, p.k);
    chioma(p);
    p.ball(B.head, S.hair, [0, 1.66, -0.13], 0.1, 9);
    braccia(p, S.top, S.skin);
    for (const [s, U] of LATI) p.ball(U, S.top, [s * 0.207, 1.06, 0], [0.092, 0.086, 0.09], 9);
    p.busto(S.top, CORPETTO, 22);
    gonna(p, S.top, [[0.8, 0.206, 0.196, 0.027], [0.7, 0.226, 0.21, 0.018], [0.54, 0.28, 0.262, 0.004], [0.34, 0.322, 0.304, -0.008], [0.09, 0.34, 0.326, -0.014]], 0.024);
    stinchi(p, S.skin);
    p.anello(B.hips, S.vivo, [0, 0.752, 0.026], 0.214, 0.02, [1.02, 1.3, 0.96], 18);
    for (let i = vicino(p) ? 0 : 1; i < 5; i += vicino(p) ? 1 : 2) { const a = -1.05 + i * 0.525; p.ball(B.hat, i % 2 ? S.white : S.vivo, [Math.sin(a) * 0.2, 1.6 + 0.045 * Math.cos(a), Math.cos(a) * 0.185], 0.044, 6); }
    // velo: largo ai lati della faccia, così si vede anche da davanti
    p.tela(
      S.white, 8, 5,
      (u, v) => { const k = u * 2 - 1, w = 0.17 + 0.2 * morbido(v * 1.3); return [-k * w, 1.68 - 0.05 * v - 0.6 * v ** 1.4, -0.03 - 0.34 * v ** 0.8 + 0.2 * k * k * (1 - 0.5 * v) + 0.02 * v * Math.sin(7 * k)]; },
      (_, v) => [B.hat, B.chest, 1 - morbido(v * 1.15)], () => 1,
    );
    molla(() => {
      p.cyl(B.prop, S.accA, [-0.235, 0.58, 0.03], 0.02, 0.085, 0.16, 8);
      mazzo(p, B.prop, [-0.235, 0.685, 0.03], 0.075, 0.052, [S.vivo, S.white, S.panno, S.white], 7);
    });
  },

  /** Frac, cilindro e fiore all'occhiello. Le scarpe da ginnastica le ha volute lei. */
  sposo(p) {
    face(p, 0.058, p.k);
    chioma(p);
    baffi(p, 0.015);
    braccia(p, S.top, S.top);
    legs(p, S.bottom, S.shoes, true);
    p.busto(S.top, GIACCA, 22);
    pannello(p, S.white, GIACCA, [[1.17, -0.085, 0.085], [1.02, -0.07, 0.07], [0.88, -0.028, 0.028], [0.8, -0.002, 0.002]], 0.008);
    lacci(p, S.vivo2);
    if (vicino(p)) for (const y of [1.06, 0.97]) p.ball(B.chest, S.black, [0, y, sporge(GIACCA, 0, y, 0.01)], 0.012, 5);
    p.ball(B.chest, S.vivo, [0.13, 1.08, sporge(GIACCA, 0.13, 1.08, 0.012)], 0.034, 7);
    p.cyl(B.hat, S.accA, [0, 1.605, 0], 0.315, 0.315, 0.022, 20).cyl(B.hat, S.accA, [0, 1.78, 0], 0.192, 0.212, 0.34, 16).cyl(B.hat, S.vivo2, [0, 1.645, 0], 0.199, 0.2, 0.06, 16);
  },

  /** Dante l'aspetta da settecento anni. Lei sta guardando il telefono. */
  beatrice(p, molla) {
    // «sovra candido vel cinta d'uliva… sotto verde manto, vestita di color di fiamma viva»
    face(p, 0.04, p.k);
    lunghi(p, 1.22, 0.36);
    for (const s of [1, -1]) p.tube(B.head, S.hair, [s * 0.2, 1.42, 0.05], [s * 0.185, 1.08, 0.12], 0.045, 0.036, 7);
    braccia(p, S.vivo, S.vivo, 1.05, 1.25);
    p.busto(S.vivo, CORPETTO, 22);
    gonna(p, S.vivo, [[0.8, 0.208, 0.198, 0.026], [0.68, 0.218, 0.204, 0.016], [0.42, 0.252, 0.236, 0.003], [0.08, 0.282, 0.266, 0]], 0.02);
    stinchi(p, S.skin);
    p.anello(B.hips, S.accB, [0, 0.76, 0.026], 0.21, 0.013, [1.01, 1.3, 0.96], 16);
    // manto verde aperto davanti
    const M: Sagoma = [[1.17, 0.15, 0.13, -0.005], [1.08, 0.262, 0.2, -0.015], [0.86, 0.272, 0.228, -0.03], [0.5, 0.29, 0.27, -0.045], [0.12, 0.305, 0.31, -0.06]];
    p.tela(
      S.vivo2, Math.max(8, Math.round(18 * p.k)), 4,
      (u, v) => { const t = 0.95 + u * (2 * PI - 1.9), [y, rx, rz, zc] = fra(M, v), o = Math.cos(8 * t) * 0.018 * v; return [Math.sin(t) * (rx + o), y, zc + Math.cos(t) * (rz + o)]; },
      (_, v) => [B.chest, B.hips, 1 - morbido(v * 1.7 - 0.2)], (_, v) => 1 - 0.15 * v,
    );
    p.ball(B.chest, S.accB, [0, 1.15, 0.15], 0.026, 7);
    p.tela(
      S.white, 8, 4,
      (u, v) => { const k = u * 2 - 1, w = 0.18 + 0.09 * v; return [-k * w, 1.685 - 0.03 * v - 0.56 * v * v, -0.3 * Math.sin(Math.min(1, v * 1.3) * PI * 0.5) + 0.17 * k * k * (1 - 0.3 * v)]; },
      (_, v) => [B.hat, B.head, 1 - v * 0.6], () => 1,
    );
    corona(p, S.accA, S.accB, 1.6);
    molla(() => p.box(B.prop, S.black, [-0.235, 0.62, 0.075], [0.105, 0.19, 0.018], [0.25, 0, 0]).box(B.prop, S.fluo, [-0.235, 0.622, 0.062], [0.09, 0.165, 0.006], [0.25, 0, 0]));
  },

  /** Ha visto l'Inferno, il Purgatorio e il Paradiso. La fila per gli Uffizi no, quella è troppo. */
  dante(p) {
    face(p, 0, p.k);
    // il naso è lui
    p.ball(B.head, S.blush, [0, 1.42, 0.232], [0.036, 0.085, 0.062], 9).ball(B.head, S.blush, [0, 1.37, 0.268], [0.038, 0.042, 0.046], 9);
    const fino = (g: number, d: number): number => { const a = Math.min(g, 2 * PI - g); return (a < 0.75 ? 0.86 : a < 1.35 ? 0.86 + (a - 0.75) * 2.2 : 2.18 + (a - 1.35) * 0.15) + d; };
    p.calotta(B.head, S.white, [0, 1.436, 0], [0.229, 0.246, 0.222], (g) => fino(g, 0.14), 26, 7);
    p.calotta(B.head, S.panno, [0, 1.44, -0.004], [0.24, 0.258, 0.232], (g) => fino(g, 0), 26, 7);
    p.ball(B.hat, S.panno, [0, 1.63, -0.15], [0.12, 0.09, 0.15], 9);
    corona(p, S.accA, S.accB, 1.6, 0.238, 0.228);
    braccia(p, S.panno, S.panno, 1.12, 1.75);
    p.busto(S.panno, allarga(CORPETTO, 0.012), 22);
    gonna(p, S.panno, [[0.8, 0.222, 0.21, 0.03], [0.68, 0.23, 0.216, 0.018], [0.42, 0.262, 0.246, 0.004], [0.07, 0.296, 0.28, 0]], 0.024);
    p.anello(B.chest, S.white, [0, 1.185, 0.006], 0.112, 0.026, [1, 1, 1], 14).anello(B.hips, S.accB, [0, 0.745, 0.028], 0.226, 0.014, [1, 1.3, 0.96], 18);
    stinchi(p, S.panno, S.accD);
  },

  /** La guida turistica più esperta che c'è: di Dante, prima; di comitive, adesso. */
  virgilio(p) {
    face(p, 0.056, p.k);
    chioma(p);
    barba(p);
    braccia(p, S.top, S.skin, 1.2);
    p.busto(S.top, allarga(CORPETTO, 0.008), 22);
    gonna(p, S.top, [[0.8, 0.22, 0.208, 0.028], [0.66, 0.226, 0.212, 0.017], [0.4, 0.256, 0.24, 0.003], [0.15, 0.278, 0.262, 0]], 0.022);
    gonna(p, S.panno, [[0.15, 0.3, 0.284, 0], [0.07, 0.306, 0.29, 0]], 0.022);
    stinchi(p, S.skin);
    // la toga gira sulla spalla sinistra, col bordo porpora
    const via = (k: number): V[] => [[0.165 + k * 0.03, 1.17, -0.06], [0.15 + k * 0.04, 1.12, 0.15], [0.01 + k * 0.05, 0.96 - k * 0.02, 0.218], [-0.14 + k * 0.03, 0.82 - k * 0.05, 0.2], [-0.215, 0.72 - k * 0.05, 0.06]];
    p.serpe(B.chest, S.top, via(-0.9), [0.04, 0.046, 0.046, 0.044, 0.036], 7, 2, [0, 0, 1]).serpe(B.chest, S.top, via(0.15), [0.04, 0.046, 0.046, 0.044, 0.036], 7, 2, [0, 0, 1]).serpe(B.chest, S.panno, via(1.2), [0.032, 0.038, 0.038, 0.036, 0.03], 7, 2, [0, 0, 1]);
    corona(p, S.accC, S.accB, 1.59);
    // tesserino da guida turistica
    p.box(B.chest, S.white, [-0.02, 0.9, 0.262], [0.115, 0.14, 0.012], [-0.1, 0, 0]).box(B.chest, S.vivo, [-0.02, 0.945, 0.268], [0.117, 0.045, 0.012], [-0.1, 0, 0]);
  },

  /** Dottore da dieci minuti: alloro, cravatta storta, tesi sotto braccio e spumante. */
  laureato(p, molla) {
    face(p, 0.055, p.k);
    chioma(p);
    braccia(p, S.top, S.top);
    legs(p, S.top, S.shoes, true);
    p.busto(S.top, GIACCA, 22);
    pannello(p, S.white, GIACCA, [[1.17, -0.085, 0.085], [1.02, -0.066, 0.066], [0.87, -0.002, 0.002]], 0.007);
    pannello(p, S.panno, GIACCA, [[1.17, -0.022, 0.022], [1.04, -0.02, 0.042], [0.93, 0.0, 0.068], [0.89, 0.036, 0.04]], 0.016);
    corona(p, S.vivo2, S.accB);
    // il nastro rosso della corona scende sulla spalla
    p.striscia(B.head, S.panno, [[0.205, 1.56, -0.03], [0.238, 1.4, 0.02], [0.225, 1.22, 0.07]], 0.05, 0.008).striscia(B.head, S.panno, [[-0.205, 1.56, -0.03], [-0.238, 1.42, 0.02], [-0.23, 1.28, 0.06]], 0.05, 0.008);
    molla(() => {
      const c: V = [-0.235, 0, 0.02];
      p.tornito(B.prop, S.hat, [[0.45, 0.001], [0.45, 0.05], [0.64, 0.052], [0.72, 0.024], [0.8, 0.02]], 10, c).tornito(B.prop, S.accB, [[0.735, 0.026], [0.83, 0.024], [0.84, 0.001]], 9, c).cyl(B.prop, S.white, [c[0], 0.56, c[2]], 0.054, 0.054, 0.08, 10);
      mazzo(p, B.prop, [c[0], 0.87, c[2]], 0.03, 0.034, [S.white], 4);
      p.box(B.prop2, S.panno, [0.27, 0.62, 0.05], [0.05, 0.3, 0.22]).box(B.prop2, S.white, [0.27, 0.62, 0.058], [0.036, 0.284, 0.22]);
    });
  },

  /** Dirige un traffico che non c'è: casco bianco, guanti bianchi, fischietto. */
  vigile(p) {
    face(p, 0.062, p.k);
    baffi(p, 0.03);
    braccia(p, S.top, S.top, 1.03);
    legs(p, S.top, S.shoes, true);
    p.busto(S.top, GIACCA, 22);
    p.anello(B.belly, S.white, [0, 0.735, 0.024], 0.219, 0.024, [1.005, 1.35, 0.93], 18).box(B.belly, S.accB, [0, 0.735, 0.24], [0.064, 0.055, 0.016]);
    p.serpe(B.chest, S.white, [[0.14, 1.165, 0.05], [0.1, 1.06, 0.168], [-0.02, 0.92, 0.206], [-0.19, 0.75, 0.14]], [0.021, 0.022, 0.022, 0.021], 6, 2, [0, 0, 1]);
    if (vicino(p)) for (const y of [1.06, 0.96, 0.86]) p.ball(B.chest, S.accB, [-0.06, y, sporge(GIACCA, -0.06, y, 0.004)], 0.016, 5);
    for (const [s, , E, H] of LATI) p.ball(H, S.white, [s * 0.235, 0.606, 0.01], [0.062, 0.078, 0.06], 9).cyl(E, S.white, [s * 0.2345, 0.69, 0.008], 0.056, 0.074, 0.1, 10);
    p.tornito(B.hat, S.white, [[1.545, 0.325], [1.572, 0.24], [1.66, 0.225], [1.75, 0.15], [1.795, 0.001]], 18, [0, 0, 0.012], 1.04);
    p.ball(B.hat, S.accB, [0, 1.655, 0.232], [0.045, 0.056, 0.02], 8);
    if (vicino(p)) p.ball(B.hat, S.accB, [0, 1.81, 0.01], 0.028, 6).box(B.head, S.metal, [0, 1.312, 0.245], [0.03, 0.02, 0.06]).cyl(B.head, S.metal, [0, 1.3, 0.285], 0.03, 0.03, 0.036, 8, [0, 0, PI / 2]);
  },

  /** Attraversa la folla col vassoio in alto: due spritz e uno spaghetto al pomodoro. */
  cameriere(p, molla) {
    face(p, 0.056, p.k);
    chioma(p);
    baffi(p, 0.014);
    braccia(p, S.top, S.top);
    legs(p, S.bottom, S.shoes, true);
    p.busto(S.bottom, allarga(GIACCA.slice(0, 7), 0.002), 22);
    pannello(p, S.top, GIACCA, [[1.17, -0.09, 0.09], [1.02, -0.07, 0.07], [0.9, -0.02, 0.02], [0.87, -0.002, 0.002]], 0.012);
    lacci(p, S.black, 1.168);
    gonna(p, S.accD, [[0.76, 0.22, 0.207, 0.026], [0.6, 0.234, 0.22, 0.012], [0.2, 0.252, 0.238, 0]], 0.012, 22, 6);
    p.box(B.foreL, S.accD, [0.232, 0.755, -0.06], [0.13, 0.14, 0.19]).box(B.foreL, S.panno, [0.232, 0.74, -0.135], [0.134, 0.144, 0.03]);
    molla(() => {
      const [x, y, z] = [-0.235, 0.69, 0.02];
      p.cyl(B.prop, S.metal, [x, y, z], 0.19, 0.205, 0.022, 16);
      for (const [dx, dz] of [[-0.1, 0.045], [0.0, 0.115]]) {
        const c: V = [x + dx, 0, z + dz];
        if (vicino(p)) p.tornito(B.prop, S.white, [[y + 0.01, 0.036], [y + 0.06, 0.008]], 7, c);
        p.tornito(B.prop, S.vivo, [[y + 0.05, 0.01], [y + 0.075, 0.046], [y + 0.125, 0.054], [y + 0.127, 0.001]], 9, c);
        if (vicino(p)) p.tornito(B.prop, S.white, [[y + 0.12, 0.056], [y + 0.165, 0.052]], 9, c).tube(B.prop, S.panno, [c[0], y + 0.12, c[2]], [c[0] + 0.04, y + 0.24, c[2]], 0.009, 0.009, 4);
      }
      if (vicino(p)) p.cyl(B.prop, S.white, [x + 0.075, y + 0.022, z - 0.06], 0.07, 0.1, 0.022, 12).ball(B.prop, S.accB, [x + 0.075, y + 0.045, z - 0.06], [0.07, 0.045, 0.07], 8).ball(B.prop, S.panno, [x + 0.075, y + 0.085, z - 0.06], [0.044, 0.024, 0.044], 7);
    });
  },

  /** Dal corteo storico: berretto piumato, calze di due colori e tamburo. Ha perso il corteo ma non il ritmo. */
  tamburino(p) {
    corteo(p);
    // tamburo inclinato davanti alla pancia, a tracolla
    const inc = 0.42, asse = new THREE.Vector3(0, Math.cos(inc), Math.sin(inc)), c = new THREE.Vector3(0, 0.66, 0.36), su = (h: number): V => c.clone().addScaledVector(asse, h).toArray() as V;
    p.cyl(B.belly, S.accD, su(0), 0.165, 0.165, 0.2, 16, [inc, 0, 0]).cyl(B.belly, S.white, su(0.119), 0.158, 0.158, 0.008, 16, [inc, 0, 0]);
    for (const h of [-0.1, 0.1]) p.cyl(B.belly, S.panno, su(h), 0.176, 0.176, 0.036, 16, [inc, 0, 0]);
    p.serpe(B.chest, S.white, [[0.13, 1.17, 0.05], [0.07, 1.03, 0.185], [-0.05, 0.9, 0.235], [-0.12, 0.8, 0.27]], [0.02, 0.021, 0.021, 0.02], 5, 2, [0, 0, 1]);
    for (const [s, b] of [[-1, B.prop], [1, B.prop2]] as const) p.tube(b, S.accB, [s * 0.235, 0.6, -0.04], [s * 0.235, 0.6, 0.25], 0.014, 0.012, 4).ball(b, S.accB, [s * 0.235, 0.6, 0.26], 0.026, 6);
  },

  /** Lo sbandieratore: stesso corteo, altri colori. La bandiera la disegna ostacoli.ts, perché sbandiera davvero. */
  alfiere(p) {
    corteo(p);
    baffi(p, 0.024);
    // fusciacca in vita, col nodo da una parte
    p.anello(B.belly, S.vivo, [0, 0.79, 0.022], 0.226, 0.034, [1, 1, 0.94], 16);
    for (const d of [0, 0.07]) p.serpe(B.belly, S.vivo, [[0.17, 0.78, 0.17], [0.19 + d, 0.66, 0.2], [0.18 + d, 0.52, 0.18]], [0.026, 0.03, 0.022], 6, 3, [0, 0, 1]);
  },

  /** Il mimo: faccia bianca, basco, maglia a righe, bretelle e guanti. Fa tutto quello che fai te. */
  mimo(p) {
    face(p, 0, p.k);
    chioma(p);
    p.busto(S.top, allarga(CORPETTO, 0.004), 22);
    braccia(p, S.top, S.top, 1.02);
    for (const [s, , , H, L, K, F] of LATI) {
      p.ball(H, S.white, [s * 0.235, 0.61, 0.01], [0.058, 0.072, 0.056], 10).cyl(H, S.white, [s * 0.235, 0.668, 0.008], 0.05, 0.058, 0.03, 10);
      p.tube(L, S.bottom, [s * 0.1, 0.57, 0], [s * 0.105, 0.33, 0], 0.095, 0.072, 9).tube(K, S.bottom, [s * 0.105, 0.33, 0], [s * 0.11, 0.09, 0], 0.07, 0.058, 9).ball(F, S.shoes, [s * 0.115, 0.05, 0.045], [0.062, 0.05, 0.13], 9);
      // bretelle
      p.serpe(B.chest, S.vivo, [[s * 0.1, 1.18, 0.05], [s * 0.115, 1.05, 0.168], [s * 0.12, 0.9, 0.2]], [0.018, 0.018, 0.018], 5, 3, [1, 0, 0]);
      p.ball(B.belly, S.accB, [s * 0.12, 0.8, 0.232], 0.024, 6);
      // le lacrime nere disegnate sotto agli occhi, e i pomelli rossi
      p.ball(B.head, S.black, [s * 0.082, 1.378, 0.2], [0.014, 0.036, 0.016], 7).ball(B.head, S.vivo, [s * 0.128, 1.352, 0.168], [0.036, 0.034, 0.022], 8);
    }
    p.tornito(B.belly, S.bottom, [[0.55, 0.2], [0.62, 0.222], [0.74, 0.228], [0.82, 0.22]], 18, [0, 0, 0.018], 0.94);
    // fazzoletto al collo e basco storto
    p.anello(B.chest, S.vivo, [0, 1.185, 0.008], 0.112, 0.03, [1, 1, 0.94], 14).ball(B.chest, S.vivo, [0.05, 1.165, 0.135], [0.035, 0.028, 0.026], 7);
    p.add(new THREE.SphereGeometry(1, 14, 8), new THREE.Matrix4().compose(new THREE.Vector3(0.05, 1.655, -0.015), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05, 0, -0.26)), new THREE.Vector3(0.262, 0.075, 0.252)), B.hat, S.black);
    p.tube(B.hat, S.black, [0.065, 1.715, -0.015], [0.08, 1.765, -0.015], 0.014, 0.012, 5);
  },

  /** Cercava il mare: pinne, maschera, crema sul naso e un fenicottero gonfiabile. */
  bagnante(p) {
    face(p, 0, p.k);
    p.ball(B.head, S.white, [0, 1.4, 0.232], [0.06, 0.062, 0.062], 9);
    chioma(p);
    arms(p, S.skin, true);
    p.busto(S.top, CORPETTO, 22).ball(B.hips, S.top, [0, 0.64, 0], [0.19, 0.13, 0.162], 11);
    for (const [s, , , , L, K] of LATI) p.tube(L, S.top, [s * 0.1, 0.57, 0], [s * 0.104, 0.42, 0], 0.102, 0.098, 9).tube(K, S.skin, [s * 0.105, 0.36, 0], [s * 0.11, 0.09, 0], 0.062, 0.048, 7);
    // salvagente a fenicottero
    p.anello(B.belly, S.vivo, [0, 0.73, 0.02], 0.258, 0.085, [1, 1, 1], 20);
    p.serpe(B.belly, S.vivo, [[0, 0.76, 0.33], [0, 0.9, 0.36], [0, 1.03, 0.39], [0, 1.12, 0.4]], [0.064, 0.046, 0.038, 0.04], 8, 2, [1, 0, 0]).ball(B.belly, S.vivo, [0, 1.13, 0.425], [0.06, 0.058, 0.075], 9);
    p.tube(B.belly, S.black, [0, 1.11, 0.49], [0, 1.045, 0.525], 0.03, 0.01, 6);
    if (vicino(p)) for (const s of [1, -1]) p.ball(B.belly, S.black, [s * 0.052, 1.15, 0.45], 0.015, 5).ball(B.belly, S.vivo2, [s * 0.32, 0.8, -0.03], [0.05, 0.055, 0.14], 7);
    // maschera tirata su e boccaglio
    p.box(B.hat, S.fluo, [0, 1.6, 0.178], [0.29, 0.135, 0.06], [-0.42, 0, 0]).box(B.hat, S.accB, [0, 1.614, 0.208], [0.235, 0.086, 0.02], [-0.42, 0, 0]);
    p.serpe(B.hat, S.fluo, [[0.17, 1.36, 0.17], [0.25, 1.42, 0.09], [0.262, 1.62, 0.02], [0.255, 1.9, -0.03]], [0.022, 0.022, 0.022, 0.022], 6, 2, [1, 0, 0]);
    for (const [s, , , , , , F] of LATI) p.ball(F, S.fluo, [s * 0.118, 0.05, 0.04], [0.07, 0.05, 0.1], 8).box(F, S.fluo, [s * 0.14, 0.03, 0.2], [0.17, 0.022, 0.24], [0, s * 0.18, 0]);
  },

  /** Corre anche in mezzo alla fila: fascetta, occhiali e pettorale 1265, l'anno di nascita di Dante. */
  corridore(p) {
    face(p, 0.052, p.k);
    chioma(p);
    braccia(p, S.fluo, S.skin);
    p.busto(S.fluo, allarga(CORPETTO, 0.003), 22).ball(B.hips, S.bottom, [0, 0.64, 0], [0.186, 0.13, 0.158], 11);
    for (const [s, , , , L, K, F] of LATI) {
      p.tube(L, S.bottom, [s * 0.1, 0.57, 0], [s * 0.104, 0.44, 0], 0.102, 0.098, 9).tube(K, S.skin, [s * 0.105, 0.38, 0], [s * 0.11, 0.09, 0], 0.064, 0.048, 7);
      p.cyl(K, S.vivo, [s * 0.109, 0.17, 0], 0.056, 0.062, 0.14, 9).ball(F, S.vivo2, [s * 0.115, 0.055, 0.05], [0.07, 0.058, 0.135], 9);
      if (vicino(p)) p.ball(F, S.white, [s * 0.115, 0.022, 0.052], [0.074, 0.024, 0.142], 8);
    }
    pannello(p, S.white, CORPETTO, [[1.05, -0.13, 0.13], [0.95, -0.13, 0.13], [0.85, -0.125, 0.125]], 0.016, 4);
    [1, 2, 6, 5].forEach((n, i) => cifra(p, n, -0.084 + i * 0.056, 0.957, 0.086, sporge(CORPETTO, -0.084 + i * 0.056, 0.95, 0.034)));
    p.anello(B.head, S.vivo, [0, 1.56, 0.002], 0.208, 0.03, [1.02, 1.4, 1.0], 18, [-0.06, 0, 0]);
    for (const s of [1, -1]) p.ball(B.head, S.black, [s * 0.232, 1.44, 0.005], [0.03, 0.05, 0.045], 7);
  },

  /** In ritardo alla riunione, sul monopattino, a passo d'uomo. */
  monopattino(p, molla) {
    face(p, 0.052, p.k);
    chioma(p);
    braccia(p, S.top, S.top);
    legs(p, S.bottom, S.shoes, true);
    p.busto(S.top, GIACCA.slice(0, 7), 22).ball(B.hips, S.bottom, [0, 0.63, 0], [0.19, 0.13, 0.165], 11);
    // la cravatta è rimasta indietro
    p.striscia(B.chest, S.panno, [[0, 1.17, 0.145], [0.08, 1.2, 0.12], [0.15, 1.245, 0.0], [0.22, 1.27, -0.16], [0.3, 1.24, -0.3]], 0.062, 0.012).ball(B.chest, S.panno, [0, 1.17, 0.148], 0.03, 7);
    p.ball(B.chest, S.accB, [0, 0.99, -0.235], [0.19, 0.22, 0.12], 10);
    for (const s of [1, -1]) p.tube(B.chest, S.accB, [s * 0.14, 1.16, 0.02], [s * 0.165, 0.92, 0.155], 0.024, 0.024, 5);
    p.tornito(B.hat, S.vivo2, [[1.525, 0.238], [1.56, 0.252], [1.66, 0.225], [1.74, 0.12], [1.765, 0.001]], 14, [0, 0, -0.008], 1.06);
    for (const x of [-0.08, 0.08]) p.box(B.hat, S.black, [x, 1.728, 0.05], [0.03, 0.03, 0.17], [0.42, 0, -x * 2.4]);
    molla(() => {
      const r = B.root;
      p.box(r, S.black, [0, 0.1, 0.02], [0.17, 0.04, 0.66]).box(r, S.vivo2, [0, 0.1, 0.02], [0.182, 0.018, 0.67]);
      for (const z of [0.45, -0.37]) p.cyl(r, S.black, [0, 0.082, z], 0.082, 0.082, 0.05, 12, [0, 0, PI / 2]).cyl(r, S.metal, [0, 0.082, z], 0.038, 0.038, 0.056, 7, [0, 0, PI / 2]);
      p.tube(r, S.vivo2, [0, 0.1, 0.42], [0, 0.98, 0.335], 0.028, 0.022, 7).tube(r, S.black, [-0.235, 0.98, 0.33], [0.235, 0.98, 0.33], 0.024, 0.024, 6).ball(r, S.white, [0, 0.88, 0.375], 0.042, 7);
    });
  },

  /** Lei la spesa la fa qui da sempre: fazzoletto in testa, e il carrellino dello stesso scozzese della gonna. */
  nonna(p) {
    face(p, 0.058, p.k);
    if (!vicino(p)) p.ball(B.head, S.hair, [0, 1.59, 0.13], [0.15, 0.06, 0.08], 8);
    else for (let i = 0; i < 5; i++) { const a = -0.6 + i * 0.3; p.ball(B.head, S.hair, [Math.sin(a) * 0.19, 1.6 - 0.05 * a * a, Math.cos(a) * 0.175], 0.058, 6); }
    p.calotta(B.head, S.vivo2, [0, 1.44, -0.008], [0.238, 0.254, 0.228], (g) => { const a = Math.min(g, 2 * PI - g); return a < 0.6 ? 0.76 : a < 1.2 ? 0.76 + (a - 0.6) * 2.4 : 2.2 + (a - 1.2) * 0.12; }, 26, 7);
    for (const s of [1, -1]) {
      p.tube(B.head, S.vivo2, [s * 0.2, 1.36, 0.06], [0, 1.17, 0.15], 0.036, 0.026, 6).tube(B.head, S.vivo2, [0, 1.17, 0.155], [s * 0.075, 1.07, 0.195], 0.03, 0.018, 6);
      if (vicino(p)) p.anello(B.head, S.metal, [s * 0.082, 1.475, 0.222], 0.07, 0.0095, [1, 1, 1], 14, [PI / 2, 0, 0]);
    }
    braccia(p, S.top, S.top, 1.04);
    p.busto(S.top, [...GIACCA.slice(0, 7), [0.6, 0.226, 0.204, 0.012]], 22);
    if (vicino(p)) for (const y of [1.06, 0.95, 0.84]) p.ball(y > 0.9 ? B.chest : B.belly, S.accB, [0, y, sporge(GIACCA, 0, y, 0.004)], 0.018, 5);
    gonna(p, S.bottom, [[0.72, 0.222, 0.206, 0.018], [0.5, 0.256, 0.24, 0.005], [0.27, 0.282, 0.266, 0]], 0.014, 26);
    stinchi(p, S.accD);
    p.box(B.prop2, S.accA, [0.235, 0.38, 0.0], [0.1, 0.19, 0.26]).box(B.prop2, S.accB, [0.29, 0.45, 0.0], [0.014, 0.035, 0.06]).anello(B.prop2, S.accA, [0.235, 0.52, 0], 0.09, 0.013, [0.9, 1, 1], 10, [0, 0, PI / 2]);
  },

  /** Un solo pezzo, sempre quello, a tutte le ore. */
  fisarmonica(p, molla) {
    face(p, 0.062, p.k);
    chioma(p);
    baffi(p, 0.032);
    braccia(p, S.top, S.top);
    legs(p, S.bottom, S.shoes, true);
    p.busto(S.accB, GIACCA.slice(0, 7), 22).ball(B.hips, S.bottom, [0, 0.62, 0], [0.18, 0.12, 0.15], 11);
    pannello(p, S.top, GIACCA, [[1.17, -0.09, 0.09], [1.02, -0.07, 0.07], [0.88, -0.002, 0.002]], 0.012);
    p.anello(B.chest, S.panno, [0, 1.185, 0.012], 0.115, 0.036, [1, 1, 1.05], 14).ball(B.chest, S.panno, [0, 1.15, 0.155], [0.04, 0.034, 0.03], 7);
    // coppola
    p.add(new THREE.SphereGeometry(1, 12, 7), new THREE.Matrix4().compose(new THREE.Vector3(0, 1.635, 0.02), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.14, 0, 0)), new THREE.Vector3(0.252, 0.095, 0.27)), B.hat, S.accA).box(B.hat, S.accA, [0, 1.59, 0.25], [0.24, 0.024, 0.12], [0.25, 0, 0]);
    molla(() => {
      // le due casse seguono le mani, il mantice si tende in mezzo
      for (const [s, b] of [[-1, B.prop], [1, B.prop2]] as const) {
        p.box(b, S.vivo2, [s * 0.235, 0.6, 0.07], [0.085, 0.36, 0.22]).box(b, S.metal, [s * 0.19, 0.6, 0.07], [0.014, 0.375, 0.235]);
        if (!vicino(p)) p.box(b, S.white, [s * 0.28, 0.6, 0.12], [0.02, 0.28, 0.11]);
        else for (let i = 0; i < 6; i++) p.box(b, i % 2 ? S.black : S.white, [s * 0.28, 0.475 + i * 0.05, 0.12], [0.02, 0.046, 0.11]);
      }
      const N = 10, h = 0.165, d = 0.1;
      for (const [ax, sg] of [['z', 1], ['y', 1], ['y', -1]] as const) p.tela(
        S.accC, N, 1,
        (u, v) => {
          const x = (u * 2 - 1) * 0.185, piega = 0.018 * (Math.round(u * N) % 2 ? 1 : -1), t = 1 - 2 * v;
          return ax === 'z' ? [x, 0.6 + t * h, 0.07 + d + piega] : [sg * x, 0.6 + sg * (h + piega), 0.07 - t * d];
        },
        (u) => (ax === 'z' || sg > 0 ? [B.prop2, B.prop, u] : [B.prop, B.prop2, u]), (u) => (Math.round(u * N) % 2 ? 1 : 0.55),
      );
    });
  },

  /** Statua vivente: marmo dalla testa ai piedi, fermo da stamattina. Gli occhi però ti seguono. */
  statua(p, molla) {
    face(p, 0.055, p.k);
    if (!vicino(p)) chioma(p);
    else {
      for (let i = 0; i < 8; i++) { const a = i * 0.785; p.ball(B.head, S.hair, [Math.sin(a) * 0.15, 1.58 + 0.03 * (i % 2), -0.02 + Math.cos(a) * 0.15], 0.088, 7); }
      p.ball(B.head, S.hair, [0, 1.64, -0.02], [0.14, 0.09, 0.14], 9);
    }
    braccia(p, S.top, S.skin, 1.1);
    p.busto(S.top, allarga(CORPETTO, 0.006), 22);
    gonna(p, S.top, [[0.8, 0.22, 0.208, 0.028], [0.66, 0.226, 0.212, 0.017], [0.4, 0.25, 0.234, 0.003], [0.1, 0.268, 0.252, 0]], 0.03, 30, 8);
    stinchi(p, S.skin, S.skin);
    for (const k of [-0.7, 0.5]) p.serpe(B.chest, S.top, [[0.165 + k * 0.03, 1.17, -0.06], [0.15 + k * 0.04, 1.12, 0.15], [0.01 + k * 0.05, 0.96, 0.218], [-0.14 + k * 0.03, 0.82 - k * 0.05, 0.2], [-0.215, 0.72 - k * 0.05, 0.06]], [0.04, 0.05, 0.05, 0.046, 0.036], 7, 2, [0, 0, 1]);
    molla(() => {
      p.box(B.root, S.accC, [0, 0.092, 0], [0.6, 0.18, 0.52]).box(B.root, S.top, [0, 0.187, 0], [0.66, 0.026, 0.58]).box(B.root, S.top, [0, 0.013, 0], [0.66, 0.026, 0.58]);
      // il cappello per le monete
      p.cyl(B.root, S.accA, [0.2, 0.012, 0.42], 0.13, 0.13, 0.012, 12).cyl(B.root, S.accA, [0.2, 0.06, 0.42], 0.075, 0.09, 0.1, 10);
    });
  },

  /** In ferie da sé stesso: corna, coda, camicia a fiori, marsupio, e il forcone che un si sa mai. */
  diavolo(p, molla) {
    face(p, 0.06, p.k);
    chioma(p);
    p.tube(B.head, S.hair, [0, 1.3, 0.2], [0, 1.2, 0.235], 0.036, 0.006, 6);
    for (const s of [1, -1]) {
      p.serpe(B.hat, S.white, [[s * 0.12, 1.6, 0.06], [s * 0.21, 1.7, 0.08], [s * 0.225, 1.81, 0.06], [s * 0.17, 1.9, 0.05]], [0.05, 0.043, 0.028, 0.005], 7, 3, [0, 0, 1]);
      p.tube(B.head, S.skin, [s * 0.205, 1.44, 0], [s * 0.31, 1.52, -0.02], 0.05, 0.006, 6);
    }
    braccia(p, S.top, S.skin, 1.05);
    p.busto(S.top, [...GIACCA.slice(0, 7), [0.62, 0.226, 0.204, 0.012]], 22).ball(B.hips, S.bottom, [0, 0.63, 0], [0.195, 0.13, 0.168], 11);
    pannello(p, S.skin, GIACCA, [[1.17, -0.075, 0.075], [1.06, -0.05, 0.05], [0.96, -0.002, 0.002]], 0.008);
    for (const [s, , , , L, K, F] of LATI) p.tube(L, S.bottom, [s * 0.1, 0.57, 0], [s * 0.104, 0.36, 0], 0.104, 0.1, 9).tube(K, S.skin, [s * 0.105, 0.36, 0], [s * 0.11, 0.09, 0], 0.064, 0.05, 7).ball(F, S.black, [s * 0.115, 0.05, 0.03], [0.07, 0.056, 0.105], 8);
    // marsupio e coda con la punta
    p.ball(B.belly, S.fluo, [0, 0.76, 0.24], [0.13, 0.062, 0.06], 9).anello(B.belly, S.fluo, [0, 0.77, 0.024], 0.219, 0.014, [1.005, 1.2, 0.95], 16);
    p.serpe(B.hips, S.skin, [[0, 0.64, -0.15], [0.05, 0.44, -0.34], [0.16, 0.5, -0.52], [0.22, 0.76, -0.56], [0.17, 0.95, -0.5]], [0.034, 0.03, 0.026, 0.022, 0.018], 6, 3, [1, 0, 0]);
    p.add(new THREE.OctahedronGeometry(1, 0), new THREE.Matrix4().makeScale(0.075, 0.12, 0.02).setPosition(0.155, 1.05, -0.47), B.hips, S.skin);
    molla(() => {
      const x = -0.235, z = 0.03;
      p.tube(B.prop, S.metal, [x, -0.02, z], [x, 1.25, z], 0.017, 0.017, 6).tube(B.prop, S.metal, [x - 0.13, 1.25, z], [x + 0.13, 1.25, z], 0.018, 0.018, 6);
      for (const d of [-0.13, 0, 0.13]) p.tube(B.prop, S.metal, [x + d, 1.24, z], [x + d, 1.46, z], 0.018, 0.004, 6);
    });
  },

  /** «Un vecchio, bianco per antico pelo.» Ora fa le gite in battello: un obolo, ridotto per le comitive. */
  caronte(p, molla) {
    face(p, 0.03, p.k);
    // occhi di bragia, criniera e barba fino alla pancia
    for (const s of [1, -1]) p.anello(B.head, S.vivo, [s * 0.082, 1.475, 0.214], 0.064, 0.014, [1, 1, 1], 14, [PI / 2, 0, 0]).tube(B.head, S.hair, [s * 0.03, 1.565, 0.215], [s * 0.17, 1.6, 0.17], 0.03, 0.014, 6);
    lunghi(p, 1.3, 0.3);
    barba(p);
    p.serpe(B.head, S.hair, [[0, 1.26, 0.17], [0.01, 1.1, 0.24], [-0.01, 0.95, 0.27], [0, 0.8, 0.27]], [0.13, 0.115, 0.08, 0.012], 9, 3, [1, 0, 0]);
    baffi(p, 0.03);
    braccia(p, S.top, S.top, 1.12, 1.6);
    p.busto(S.top, allarga(CORPETTO, 0.01), 22);
    gonna(p, S.top, [[0.8, 0.222, 0.21, 0.03], [0.66, 0.23, 0.216, 0.018], [0.4, 0.262, 0.246, 0.004], [0.16, 0.286, 0.27, 0]], 0.03, 30, 9);
    stinchi(p, S.skin, S.skin);
    p.anello(B.hips, S.accB, [0, 0.75, 0.026], 0.222, 0.018, [1.01, 1.3, 0.96], 16);
    // cappello da battelliere col nastro
    p.cyl(B.hat, S.accB, [0, 1.625, 0], 0.31, 0.31, 0.022, 20).cyl(B.hat, S.accB, [0, 1.69, 0], 0.19, 0.2, 0.13, 16).cyl(B.hat, S.vivo, [0, 1.665, 0], 0.204, 0.206, 0.055, 16);
    molla(() => {
      const x = -0.235, z = 0.03;
      p.tube(B.prop, S.accC, [x, -0.05, z], [x, 1.5, z], 0.021, 0.021, 6).box(B.prop, S.accC, [x, 1.66, z], [0.16, 0.42, 0.024]).box(B.prop, S.vivo, [x, 1.78, z], [0.164, 0.05, 0.028]);
    });
  },

  /** Un'anima in gita: lenzuolo, occhiali da sole, macchina fotografica al collo e calzini bianchi. */
  fantasma(p) {
    const L: Sagoma = [[1.7, 0.03, 0.03, 0], [1.68, 0.12, 0.12, 0], [1.6, 0.205, 0.2, 0], [1.46, 0.245, 0.236, 0.004], [1.3, 0.236, 0.226, 0.006], [1.17, 0.24, 0.2, 0.004]];
    p.tela(S.top, Math.max(10, Math.round(24 * p.k)), L.length - 1, (u, v) => { const t = u * 2 * PI, [y, rx, rz, zc] = fra(L, v); return [Math.sin(t) * rx, y, zc + Math.cos(t) * rz]; }, (_, v) => [B.head, B.chest, 1 - morbido(v * 3 - 2)], () => 1);
    const M: Sagoma = [[1.2, 0.235, 0.198, 0.004], [1.0, 0.268, 0.226, 0.006], [0.76, 0.272, 0.25, 0.014], [0.46, 0.31, 0.286, 0.004], [0.2, 0.345, 0.32, 0]];
    p.tela(S.top, Math.max(12, Math.round(34 * p.k)), M.length - 1, (u, v) => { const t = u * 2 * PI, [y, rx, rz, zc] = fra(M, v), o = Math.cos(8 * t) * 0.03 * v * v, giu = v > 0.98 ? 0.05 * Math.cos(5 * t) : 0; return [Math.sin(t) * (rx + o), y + giu, zc + Math.cos(t) * (rz + o)]; }, (_, v) => [B.chest, B.hips, 1 - morbido(v * 1.6 - 0.1)], (u, v) => 1 - 0.28 * v * (0.5 - 0.5 * Math.cos(8 * u * 2 * PI)));
    for (const [s, U, E, H] of LATI) p.tube(U, S.top, [s * 0.18, 1.1, 0], [s * 0.225, 0.86, 0], 0.09, 0.085, 9).tube(E, S.top, [s * 0.225, 0.86, 0], [s * 0.2345, 0.66, 0.008], 0.084, 0.1, 9).ball(H, S.top, [s * 0.235, 0.63, 0.01], [0.075, 0.075, 0.07], 8);
    for (const [s, , , , , K, F] of LATI) p.tube(K, S.white, [s * 0.105, 0.36, 0], [s * 0.11, 0.09, 0], 0.056, 0.05, 7).ball(F, S.shoes, [s * 0.115, 0.05, 0.045], [0.062, 0.05, 0.12], 9);
    // occhiali da sole, bocca aperta, macchina fotografica
    for (const s of [1, -1]) p.ball(B.head, S.black, [s * 0.09, 1.49, 0.222], [0.078, 0.062, 0.032], 10).tube(B.head, S.black, [s * 0.16, 1.5, 0.19], [s * 0.245, 1.5, 0.02], 0.014, 0.012, 4);
    p.tube(B.head, S.black, [-0.03, 1.5, 0.244], [0.03, 1.5, 0.244], 0.014, 0.014, 4).ball(B.mouth, S.black, [0, 1.345, 0.226], [0.045, 0.05, 0.02], 8);
    p.box(B.chest, S.accA, [0, 0.93, 0.285], [0.2, 0.13, 0.08]).cyl(B.chest, S.black, [0, 0.925, 0.345], 0.05, 0.05, 0.07, 12, [PI / 2, 0, 0]).cyl(B.chest, S.metal, [0, 0.925, 0.382], 0.036, 0.036, 0.008, 10, [PI / 2, 0, 0]);
    for (const s of [1, -1]) p.tube(B.chest, S.vivo, [s * 0.09, 0.98, 0.27], [s * 0.15, 1.18, 0.13], 0.014, 0.014, 4);
  },
};

/** Il modello di un personaggio, alla finezza `k`. */
export function creaAspetto(chi: Aspetto, k: number): THREE.BufferGeometry {
  const p = new PrimBuilder(k);
  MODELLI[chi](p, (f) => { p.solo(numero(chi), true); f(); p.solo(0); });
  return p.build();
}

/** Quello che di loro si riconosce anche da lontanissimo: hanno una sagoma comune tutta per loro. */
export function sagomeSpeciali(p: PrimBuilder): void {
  const cono = (chi: Aspetto, slot: number, r: number, fino = 0.07): void => { p.solo(numero(chi)).tornito(B.hips, slot, [[fino, r], [0.73, 0.2]], 8); };
  cono('sposa', S.top, 0.34);
  cono('beatrice', S.vivo, 0.28);
  cono('dante', S.panno, 0.29);
  cono('virgilio', S.top, 0.28);
  cono('statua', S.top, 0.27);
  cono('nonna', S.bottom, 0.28, 0.27);
  cono('caronte', S.top, 0.28);
  cono('fantasma', S.top, 0.33, 0.2);
  p.solo(numero('fantasma')).ball(B.head, S.top, [0, 1.47, 0], [0.245, 0.24, 0.235], 8).box(B.head, S.black, [0, 1.49, 0.23], [0.32, 0.1, 0.05]);
  p.solo(numero('caronte')).ball(B.head, S.hair, [0, 1.1, 0.2], [0.13, 0.24, 0.1], 7).cyl(B.hat, S.accB, [0, 1.66, 0], 0.25, 0.31, 0.1, 9);
  for (const s of [1, -1]) p.solo(numero('diavolo')).tube(B.hat, S.white, [s * 0.15, 1.58, 0.06], [s * 0.2, 1.9, 0.05], 0.05, 0.01, 5);
  p.solo(numero('diavolo'), true).tube(B.prop, S.metal, [-0.235, 0, 0.03], [-0.235, 1.25, 0.03], 0.02, 0.02, 4).box(B.prop, S.metal, [-0.235, 1.34, 0.03], [0.28, 0.2, 0.03]);
  p.solo(numero('caronte'), true).box(B.prop, S.accC, [-0.235, 0.9, 0.03], [0.045, 1.9, 0.03]);
  p.solo(numero('statua'), true).box(B.root, S.accC, [0, 0.1, 0], [0.64, 0.2, 0.54]);
  p.solo(numero('bagnante')).tornito(B.belly, S.vivo, [[0.65, 0.3], [0.73, 0.345], [0.81, 0.3]], 10).box(B.belly, S.vivo, [0, 0.97, 0.38], [0.09, 0.4, 0.09]);
  p.solo(numero('sposo')).box(B.hat, S.accA, [0, 1.78, 0], [0.36, 0.36, 0.36]);
  p.solo(numero('vigile')).tornito(B.hat, S.white, [[1.55, 0.31], [1.76, 0.12], [1.77, 0.001]], 8);
  p.solo(numero('cameriere'), true).box(B.prop, S.metal, [-0.235, 0.7, 0.02], [0.36, 0.05, 0.36]).box(B.prop, S.vivo, [-0.28, 0.79, 0.09], [0.15, 0.12, 0.13]);
  p.solo(numero('mimo')).ball(B.hat, S.black, [0.04, 1.66, 0], [0.27, 0.08, 0.26], 8);
  p.solo(numero('tamburino')).box(B.belly, S.panno, [0, 0.66, 0.36], [0.3, 0.24, 0.3], [0.42, 0, 0]);
  p.solo(numero('monopattino'), true).box(B.root, S.black, [0, 0.08, 0.03], [0.17, 0.1, 0.9]).box(B.root, S.vivo2, [0, 0.54, 0.38], [0.055, 0.9, 0.055], [-0.1, 0, 0]).box(B.root, S.black, [0, 0.98, 0.33], [0.46, 0.045, 0.045]);
  p.solo(numero('fisarmonica'), true).box(B.chest, S.vivo2, [0, 0.93, 0.3], [0.5, 0.36, 0.2]);
}
