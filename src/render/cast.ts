/** Colori e taglie: ogni turista nasce da un tipo più un seme. */
import { Rng } from '../game/rng';
import { KINDS, type Kind } from '../game/course';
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

/** Ritorna la taglia. */
export function dressTourist(store: BoneStore, row: number, kind: Kind, seed: number): number {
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
  // nella sagoma comune ognuno mostra solo il suo accessorio
  store.setAspetto(row, KINDS.indexOf(kind) + 1);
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
