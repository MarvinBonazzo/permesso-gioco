/** Un pezzo di torneo, eseguito in un thread suo. */
import { parentPort, workerData } from 'node:worker_threads';
import type { BotKind } from '../../src/game/bots';
import type { PercorsoId } from '../../src/game/levels';
import { partite } from './partite';

const { kind, n, from, telefono, percorso } = workerData as { kind: BotKind; n: number; from: number; telefono: boolean; percorso: PercorsoId };
parentPort!.postMessage(partite(kind, n, from, telefono, percorso));
