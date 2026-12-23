/** Scrive ogni suono del gioco come onda grezza, per misurarlo e "guardarlo" (vedi scripts/spettro.py). */
import { writeFileSync } from 'node:fs';
import * as S from '../src/audio/sintesi';
const D = '.cache/suoni/';
const tutti: Record<string, () => S.Onda> = {
  corda74: () => S.corda(74), corda60: () => S.corda(60, 1.3), corda88: () => S.corda(88, 0.7), tuba: () => S.tuba(43), ancia: () => S.ancia(64), clarino: () => S.clarino(67), trombone: () => S.trombone(58, 0.42, 0.4),
  sonagli: S.sonagli, mani: S.battimano, cassa: S.grancassa, campana: () => S.campana(233), passo: () => S.passo(false, 1), nudo: () => S.passo(true, 1), botta: S.botta, sproing: () => S.sproing(), stoffa: S.stoffa,
  su: () => S.fruscio(700, 2600, 0.2), fischio: () => S.coulisse(520, 1500, 0.34), frena: S.frenata, tin: () => S.tin(84), scatto: S.scatto, bucato: S.bucato, piccione: S.piccione,
  riso0: () => S.risata(150, 'a', 9, 0.165, 1), riso2: () => S.risata(330, 'i', 12, 0.12, 1.2, 1), riso3: () => S.risata(112, 'o', 7, 0.2, 0.94),
  parla: () => S.borbottio('Oh icché tu fai?! La mi’ sciarpa viola!', 132, 0.074, 1.03), applausi: () => S.applausi(), fiume: () => S.fiume(),
};
const elenco: Record<string, number> = {};
const t0 = performance.now();
for (const [n, f] of Object.entries(tutti)) {
  const t = performance.now(), o = f();
  elenco[n] = Math.round((performance.now() - t) * 10) / 10;
  writeFileSync(`${D}${n}.f32`, Buffer.from(o.buffer));
}
const t = performance.now(), o = S.folla();
elenco.folla = Math.round(performance.now() - t);
writeFileSync(`${D}folla.f32`, Buffer.from(o.buffer));
console.log('millisecondi per crearli:', JSON.stringify(elenco), 'totale', Math.round(performance.now() - t0));
