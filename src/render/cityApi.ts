/** Contratto fra la scena e la città: provvisoria adesso, modelli veri dopo. */
import type * as THREE from 'three';
import type { WorldId } from './path';

export interface City {
  group: THREE.Group;
  /** luce del sole che arriva ai personaggi nel punto (x, z): 0 = ombra, 1 = sole */
  sunAt(world: WorldId, x: number, z: number): number;
  show(world: WorldId): void;
  update(dt: number, time: number, s: number, cam: THREE.PerspectiveCamera): void;
  ready(world: WorldId): boolean;
}
