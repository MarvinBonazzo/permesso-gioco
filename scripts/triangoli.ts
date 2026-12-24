/** Quanti triangoli ha ogni personaggio, da vicino e da lontano.
 *  npx rolldown scripts/triangoli.ts --file .cache/triangoli.mjs --platform node --format esm && node .cache/triangoli.mjs */
import { greyCast } from '../src/render/assets';
const n = (g?: { index: { count: number } | null }): number => (g?.index?.count ?? 0) / 3;
const elenco = (o: object): string => Object.entries(o).map(([k, g]) => `${k} ${n(g)}`).join(', ');
for (const k of [1, 0.8]) {
const c = greyCast(k);
console.log('finezza', k, '| sagoma', n(c.sagoma), n(c.sagomaSpeciali));
for (const [k, a] of Object.entries(c.tourists)) console.log(k.padEnd(12), n(a.geo), n(a.lontano));
console.log('protagonista', n(c.hero.body), elenco(c.hero.parts), '| peli', n(c.hero.peli), '| oste', n(c.oste.geo));
console.log('per l\'ombra', n(c.heroOmbra.body), elenco(c.heroOmbra.parts));
console.log('oggetti', elenco(c.props), '| in volo', elenco(c.flying));
}
