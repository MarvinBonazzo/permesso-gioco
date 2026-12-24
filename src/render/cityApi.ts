/** Contratto fra la scena e la città: provvisoria adesso, modelli veri dopo. */
import type * as THREE from 'three';
import type { WorldId } from './path';
import type { LightRig } from './charMaterial';
import type { Fiamme } from './fuoco';

export interface City {
  group: THREE.Group;
  /** luce del sole che arriva ai personaggi nel punto (x, z): 0 = ombra, 1 = sole */
  sunAt(world: WorldId, x: number, z: number): number;
  /** luce per i personaggi, coerente con quella cotta nella città */
  light(world: WorldId): LightRig;
  show(world: WorldId): void;
  update(dt: number, time: number, s: number, cam: THREE.PerspectiveCamera): void;
  ready(world: WorldId): boolean;
  /** scarica il luogo (una volta sola); `avanza` riceve da 0 a 1 */
  load(world: WorldId, avanza?: (k: number) => void): Promise<void>;
  /** la folla della sconfitta accorre attorno al punto; k = quanto è già arrivata, 0..1 */
  folla(x: number, z: number, k: number): void;
  /** niente cavalletti o statue in questo punto */
  libero(w: WorldId, x: number, z: number): boolean;
  /** quanto restano nitidi muri e lastricato visti di taglio (1..16) */
  filtro(n: number): void;
  /** usciti dall'Inferno: quanto si vedono le stelle, 0..1 */
  stelle(k: number): void;
  /** le fiamme del luogo, per accenderne altre fotogramma per fotogramma */
  fiamme(w: WorldId): Fiamme | undefined;
  /** quanto si stringe l'occhio, se il luogo lo decide da sé */
  esposizione(w: WorldId): number | undefined;
  /** accende o spegne i riflessi veri sull'acqua */
  riflessi(si: boolean): void;
}
