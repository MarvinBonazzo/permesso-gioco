/** Quanti triangoli ha ogni personaggio, da vicino e da lontano. */
import { greyHero, greyOste } from '../src/render/greybox';
import { greyCast, greyFlying, greyProps } from '../src/render/assets';
import { KINDS } from '../src/game/course';
const n = (g?: { index: { count: number } | null }): number => (g?.index?.count ?? 0) / 3;
const c = greyCast();
for (const k of KINDS) console.log(k.padEnd(12), n(c.tourists[k].geo), n(c.tourists[k].lontano));
const h = greyHero();
console.log('protagonista', n(h.body), Object.entries(h.parts).map(([k, g]) => `${k} ${n(g)}`).join(', '), '| oste', n(greyOste().geo));
console.log('oggetti', Object.entries(greyProps()).map(([k, g]) => `${k} ${n(g)}`).join(', '), '| in volo', Object.entries(greyFlying()).map(([k, g]) => `${k} ${n(g)}`).join(', '));
