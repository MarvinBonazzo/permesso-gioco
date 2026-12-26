/**
 * Congela le regole di adesso in `public/arbitri/<N>.js`: è il programma che rigioca le partite in classifica per vedere se sono vere.
 * Va lanciato ogni volta che cambia la strada, la difficoltà o il modo di fare punti (se serve lo dice `tests/unit/arbitro.test.ts`):
 * nasce un arbitro nuovo, e quelli vecchi restano, perché le partite di ieri si giudicano con le regole di ieri.
 *   npm run arbitro              un arbitro nuovo, se le regole sono cambiate
 *   npm run arbitro -- --rifai   riscrive l'ultimo: solo se non è mai stato pubblicato
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { rolldown } from 'rolldown';

const DOVE = 'src/arbitro/motore.ts', testo = readFileSync(DOVE, 'utf8'), ora = Number(/MOTORE = (\d+)/.exec(testo)[1]);
const b = await rolldown({ input: 'src/arbitro/aiutante.ts', platform: 'browser', transform: { target: 'es2020' }, logLevel: 'warn' });
const { output } = await b.generate({ format: 'iife', minify: true });
const codice = `/* Permesso! L'arbitro della classifica: lo scrive scripts/arbitro.mjs, non si tocca a mano. */\n${output[0].code}`;
const file = (n) => `public/arbitri/${n}.js`;
mkdirSync('public/arbitri', { recursive: true });
if (existsSync(file(ora)) && readFileSync(file(ora), 'utf8') === codice) console.log(`Le regole sono quelle dell'arbitro ${ora}: non c'è niente da fare.`);
else {
  const n = !existsSync(file(ora)) || process.argv.includes('--rifai') ? ora : ora + 1;
  writeFileSync(file(n), codice);
  writeFileSync(DOVE, testo.replace(/MOTORE = \d+/, `MOTORE = ${n}`));
  console.log(`Arbitro ${n} pronto: ${file(n)}, ${(codice.length / 1024).toFixed(0)} KB.`);
}
