/** Da chi gioca e da un gettone a caso nasce il seme della partita: la strada di uno non può passare per quella di un altro. */
import { sha256 } from '@noble/hashes/sha2.js';
import { utf8ToBytes } from '@noble/hashes/utils.js';

export const gettoneBuono = (g: unknown): g is string => typeof g === 'string' && /^[a-z0-9]{8,16}$/.test(g);
export function semeDi(chi: string, gettone: string): number {
  const b = sha256(utf8ToBytes(`permesso ${chi} ${gettone}`));
  return (((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 1) + 1;
}
