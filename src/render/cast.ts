/** Colori e taglie: ogni turista nasce da un tipo più un seme. */
import { Rng } from '../game/rng';
import type { Kind } from '../game/course';
import { numero, type Aspetto } from './aspetti';
import { SLOT as S, type BoneStore } from './charMaterial';

const SKINS = [0xf2c6a0, 0xe8b48c, 0xf6d3b5, 0xd79b6f, 0xb97a52, 0x8f5a3a, 0xefbf98, 0xc98a60];
const HAIR = [0x2a1d16, 0x4a2f1f, 0x7a4b28, 0xc9a15a, 0xe6cf95, 0x8d8a86, 0xd8d5cf, 0x9c3f1d, 0x1d1a1c];
const TOPS = [0xe4572e, 0xf3a712, 0x2e86ab, 0x3aa17e, 0xd7263d, 0xf46197, 0x5b4fa3, 0xf5f0e6, 0x4fb0c6, 0x8fbf3f, 0xff7f51];
const TOPS2 = [0xffffff, 0xfff1c9, 0x26547c, 0xffd166, 0xf8f8f2, 0x1b3a4b];
const BOTTOMS = [0xcbb48a, 0x3d5a80, 0x5d6d52, 0x8a6f4e, 0xe0d3b8, 0x2f3e56, 0x9a8c7a, 0x6b7f94];
const SHOES = [0xf2f2f2, 0x3a3a3a, 0xc8553d, 0x4d8f8b, 0x9b6a43, 0xffc857];
const ACC = [0xd1495b, 0x00798c, 0xedae49, 0x66a182, 0xff6f59, 0x6a4c93, 0x43aa8b, 0xf94144, 0x577590];

/** tinta della pelle un po' più rossa per naso e guance */
function blush(c: number): number {
  const r = Math.min(255, ((c >> 16) & 255) * 1.04 + 6);
  const g = ((c >> 8) & 255) * 0.8;
  const b = (c & 255) * 0.76;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}

export function base(store: BoneStore, row: number): void {
  store.setColor(row, S.white, 0xfbfaf5);
  store.setColor(row, S.black, 0x17130f);
  store.setColor(row, S.mouth, 0x7a1620);
  store.setColor(row, S.metal, 0x9aa1a8);
}

type Tinte = Partial<Record<keyof typeof S, number>>;
const LANA = 0xf1ebdf, ORO = 0xb8740f, ALLORO = 0x2f7a1c, CUOIO = 0x2a1a14;
/** Colori, taglia e fantasie dei personaggi speciali. */
const SPECIALI: Record<Aspetto, { taglia: [number, number]; tinte: (r: Rng) => Tinte; fantasia?: Tinte }> = {
  sposa: { taglia: [0.96, 1.02], tinte: (r) => ({ top: LANA, vivo: 0xff6fa5, panno: 0xd0143c, accA: 0x2f6b22, shoes: r.pick([0xff2d6b, 0x00a6c8]) }) },
  sposo: { taglia: [1.03, 1.09], tinte: () => ({ top: 0x1a1d2b, bottom: 0x3a3d48, accA: 0x14141a, vivo: 0xff6fa5, vivo2: 0xd0143c, shoes: 0xf4f4f0 }) },
  beatrice: { taglia: [0.96, 1.01], tinte: () => ({ top: 0xc23a08, vivo: 0xf04a12, vivo2: 0x1f8a45, accA: 0x5c7a1a, accB: ORO, hair: 0xa8671c, fluo: 0xc8ecff, shoes: 0x5a2a12 }) },
  dante: { taglia: [1.02, 1.07], tinte: () => ({ panno: 0xc8141c, accA: ALLORO, accB: ORO, accD: 0x3a1a12, top: 0xa30c12, hair: 0x7a0c10 }) },
  virgilio: { taglia: [1.04, 1.1], tinte: (r) => ({ top: LANA, panno: 0x8a1470, accC: ALLORO, accB: ORO, vivo: 0xff7a14, accA: r.pick([0xd1495b, 0xd98a10, 0x00798c]), hair: 0x8d8a86, shoes: 0x6b4222 }) },
  laureato: { taglia: [0.98, 1.06], tinte: () => ({ top: 0x16244a, panno: 0xd0141c, vivo2: 0x3aa52c, accB: ORO, hat: 0x12501f, shoes: 0x17130f }) },
  vigile: { taglia: [1.02, 1.08], tinte: () => ({ top: 0x10204a, accB: 0xc08a18, shoes: 0x120f0d }) },
  cameriere: { taglia: [1.0, 1.06], tinte: () => ({ top: LANA, bottom: 0x16141c, accD: LANA, accB: 0xc8891c, vivo: 0xff7a14, panno: 0xd0141c, hair: 0x17110e, shoes: 0x120f0d }) },
  tamburino: { taglia: [0.98, 1.05], tinte: () => ({ top: 0xa80f15, bottom: LANA, panno: 0xc8141b, accD: LANA, accB: 0x8a5a2c, shoes: CUOIO }) },
  alfiere: { taglia: [1.02, 1.08], tinte: () => ({ top: 0x7a1f8a, bottom: LANA, panno: 0x7a1f8a, accD: 0xffc21c, vivo: 0xd0141c, accB: 0x8a5a2c, hair: 0x2a1d16, shoes: CUOIO }) },
  mimo: { taglia: [1.0, 1.05], tinte: () => ({ skin: 0xf6f2ea, blush: 0xf0c8c0, top: LANA, top2: 0x1c1b22, bottom: 0x1f1e26, vivo: 0xd8141f, accB: ORO, hair: 0x1a1518, mouth: 0xb8121c, shoes: 0x17130f }), fantasia: { top: 1 } },
  bagnante: { taglia: [0.98, 1.04], tinte: (r) => ({ top: LANA, top2: r.pick([0x1456a8, 0xc02418]), vivo: 0xff5c9e, vivo2: 0xff9ccb, fluo: r.pick([0x00d0e0, 0xffd400]), accB: 0x5fb4d8 }), fantasia: { top: 1 } },
  corridore: { taglia: [0.98, 1.04], tinte: (r) => ({ ...r.pick([{ fluo: 0xff5a00, top: 0xd84a00 }, { fluo: 0x00d0a8, top: 0x009a7a }, { fluo: 0xff2f8d, top: 0xd01c6a }]), vivo: 0xffe600, vivo2: 0x00a6e8, bottom: 0x17161c }) },
  monopattino: { taglia: [0.98, 1.04], tinte: (r) => ({ top: r.pick([0xa9cdec, LANA]), bottom: 0x2b3a5a, vivo2: r.pick([0x12b09a, 0xff8a10, 0x7a3fd0]), accB: 0x3a3f4a, panno: 0xd0141c, shoes: 0x3a2414 }) },
  nonna: { taglia: [0.87, 0.92], tinte: (r) => ({ vivo2: r.pick([0x9a4fd0, 0x1d7fd8, 0xe0406a]), top: r.pick([0x7b355c, 0x2f6a4a]), bottom: 0xa8241c, accC: 0xc98a3a, accA: 0x3a2014, accB: 0xc8993a, accD: 0xb98a68, vivo: 0x3f9a2c, hair: 0xe4e1da, shoes: CUOIO }), fantasia: { bottom: 2 } },
  fisarmonica: { taglia: [0.98, 1.05], tinte: () => ({ top: LANA, top2: 0x23408e, accB: 0x3a2a20, bottom: 0x5a4632, panno: 0xd0141c, accA: 0x5a4c40, vivo2: 0xd81836, accC: 0x7a1420, shoes: CUOIO }), fantasia: { top: 5 } },
  statua: { taglia: [1.0, 1.03], tinte: () => ({ skin: 0xcfcabd, blush: 0xc6c0b2, top: 0xcfcabd, hair: 0xbdb7a9, mouth: 0x8f897c, accC: 0x8f8a80, accA: 0x2a2a30 }) },
  diavolo: { taglia: [1.0, 1.1], tinte: (r) => ({ skin: 0xc21a14, blush: 0x8e0f0d, hair: 0x120a0c, top: r.pick([0x0aa39a, 0xf2b31a, 0x5a2fb0]), top2: 0xfff1c9, bottom: r.pick([0xe8dcc0, 0x24406a]), fluo: r.pick([0xffd400, 0xff2f8d]), metal: 0x3a3536 }), fantasia: { top: 4 } },
  caronte: { taglia: [1.06, 1.12], tinte: () => ({ skin: 0xc9b8a2, blush: 0xb09a86, hair: 0xf2efe8, top: 0x2c2b3a, vivo: 0xff3a08, accB: 0xd9b870, accC: 0x7a4e28 }) },
  fantasma: { taglia: [0.98, 1.08], tinte: (r) => ({ skin: 0xf4f2ec, blush: 0xe2ded4, top: 0xf6f4ee, bottom: 0xf6f4ee, shoes: r.pick([0xd0141c, 0x1d7fd8, 0xffb400]), accA: 0x2a2a30, vivo: r.pick([0xff2f8d, 0x00a6e8, 0xffb400]) }) },
};
const CHIOME = [0x2a1d16, 0x4a2f1f, 0x7a4b28, 0xa8671c, 0x1d1a1c, 0x9c3f1d];

function vestiSpeciale(store: BoneStore, row: number, chi: Aspetto, seed: number): number {
  const r = new Rng(seed ^ 0x51), { taglia, tinte, fantasia } = SPECIALI[chi];
  const skin = r.pick(SKINS), t: Tinte = { skin, blush: blush(skin), hair: r.pick(CHIOME), shoes: CUOIO, ...tinte(r) };
  // da lontano resta solo la sagoma, che ha sempre maglia e calzoni: chi porta la tonaca li ha dello stesso colore
  t.bottom ??= chi === 'bagnante' ? t.skin : t.top;
  for (const k in t) store.setColor(row, S[k as keyof Tinte], t[k as keyof Tinte]!, fantasia?.[k as keyof Tinte] ?? 0);
  return r.range(...taglia);
}

/** Ritorna la taglia. Con `chi` il turista diventa uno dei personaggi speciali. */
export function dressTourist(store: BoneStore, row: number, kind: Kind, seed: number, chi?: Aspetto): number {
  store.setAspetto(row, numero(chi ?? kind));
  if (chi) {
    base(store, row);
    return vestiSpeciale(store, row, chi, seed);
  }
  const r = new Rng(seed);
  base(store, row);
  const skin = r.pick(SKINS);
  store.setColor(row, S.skin, skin);
  store.setColor(row, S.blush, blush(skin));
  store.setColor(row, S.hair, r.pick(HAIR));
  const pat = r.chance(0.55) ? r.pick([1, 2, 3, 4, 5, 6]) : 0;
  store.setColor(row, S.top, r.pick(TOPS), kind === 'calzini' ? 4 : pat);
  store.setColor(row, S.top2, r.pick(TOPS2));
  store.setColor(row, S.bottom, r.pick(BOTTOMS));
  store.setColor(row, S.shoes, r.pick(SHOES));
  store.setColor(row, S.accA, kind === 'mappa' ? 0xf4ecd2 : kind === 'gelato' ? r.pick([0xf7a8b8, 0xa8d98a, 0x7b4a2d, 0xfff0c2]) : r.pick(ACC));
  store.setColor(row, S.accB, kind === 'gelato' ? 0xd9a25f : r.pick(ACC));
  store.setColor(row, S.accC, r.pick(ACC));
  store.setColor(row, S.accD, r.pick(TOPS2));
  store.setColor(row, S.hat, r.pick([0xf0d9a0, 0xe8c784, 0xf7efe0, 0xd7263d, 0x2e86ab]));
  if (kind === 'calciante') {
    // dei quattro colori del calcio in costume, i due che spiccano sulla pietra e non si confondono col protagonista
    const q = r.pick([0x0b4fd6, 0x0b8a28]);
    store.setColor(row, S.accA, q);
    store.setColor(row, S.top, q);
    store.setColor(row, S.bottom, skin);
    return 1.2;
  }
  return r.range(0.94, 1.1);
}

export function dressOste(store: BoneStore, row: number): void {
  base(store, row);
  store.setColor(row, S.skin, 0xe6ad86);
  store.setColor(row, S.blush, 0xd97f66);
  store.setColor(row, S.hair, 0x8d8a86);
  store.setColor(row, S.top, 0xf6f3ea);
  store.setColor(row, S.top2, 0xf6f3ea);
  store.setColor(row, S.bottom, 0x3a4a63);
  store.setColor(row, S.accA, 0x8e1f1c);
  store.setColor(row, S.shoes, 0xf1efe8);
}

/** pietra dei massi e ghiaccio degli spuntoni */
export function dressInferno(store: BoneStore, row: number): void {
  base(store, row);
  store.setColor(row, S.metal, 0x9fd4ee);
  store.setColor(row, S.white, 0xe6f7ff);
  store.setColor(row, S.accC, 0x6e5a4e);
}

export function dressFilo(store: BoneStore, row: number): void {
  base(store, row);
  store.setColor(row, S.white, 0xf2ead6);
  store.setColor(row, S.accA, 0x8a6a48);
  store.setColor(row, S.accB, 0x8f8b84);
  store.setColor(row, S.accC, 0xd9a86a);
  store.setColor(row, S.top, 0xf4efe2, 1);
  store.setColor(row, S.top2, 0xc9463d);
  store.setColor(row, S.accD, 0x2e86ab);
  store.setColor(row, S.bottom, 0x3aa17e);
}

/** Pelle chiara: va d'accordo coi toni del mosaico (`Censor.colori`) e col ritratto nell'interfaccia. */
export const PELLE_EROE = 0xe6aa84;

/** Un uomo qualunque: giubbotto rosso, sciarpa viola, camicia azzurra, jeans e scarpe da ginnastica bianche. */
export function dressHero(store: BoneStore, row: number): void {
  base(store, row);
  store.setColor(row, S.skin, PELLE_EROE);
  store.setColor(row, S.blush, 0xe08c6a);
  store.setColor(row, S.hair, 0x35200f);
  store.setColor(row, S.sciarpa, 0x9b2bff); // sciarpa
  store.setColor(row, S.panno, 0xd3121b); // giubbotto
  store.setColor(row, S.accA, 0x330305); // maglia di polsini, colletto e fondo
  store.setColor(row, S.accB, 0x4e2a12); // cintura e suole
  store.setColor(row, S.top, 0x3d86d0); // camicia
  store.setColor(row, S.bottom, 0x142b58); // jeans
  store.setColor(row, S.accC, 0x34568c); // risvolti e tasche
  store.setColor(row, S.accD, 0x9c0a10); // cuori
  store.setColor(row, S.shoes, 0xf4f4f0);
}
