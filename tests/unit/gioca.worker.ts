/** Un pezzo di torneo, eseguito in un thread suo. */
import { parentPort, workerData } from 'node:worker_threads';
import type { BotKind } from '../../src/game/bots';
import { partite } from './partite';

const { kind, n, from } = workerData as { kind: BotKind; n: number; from: number };
parentPort!.postMessage(partite(kind, n, from));
