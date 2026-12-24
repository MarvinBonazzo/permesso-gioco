/**
 * Camera: dietro e un po' sopra. Il campo visivo si calcola dalla forma dello schermo
 * perché tutta la larghezza della strada si veda sempre, in verticale e in orizzontale.
 */
import * as THREE from 'three';
import { LANE_HALF } from '../game/levels';
import { arrivo, dalBanchino, alBanchino } from './arrivo';

/**
 * Inquadratura di corsa: [telefono in verticale, schermo largo]. `bassa` = quanto sta sotto al centro il
 * protagonista, in mezze altezze di schermo; `campo` = angolo minimo e massimo in verticale.
 * Sul telefono la camera è più alta e lontana, e lui sta più in su: sotto resta il posto per il pollice.
 */
export const VISTA = { dist: [8.6, 7.0], alta: [4.72, 3.95], bassa: [0.455, 0.74], campo: [54, 70] };

/** Nella scena di sconfitta la camera sta un po' verso il centro della strada, non contro il muro o il parapetto. */
export function scarto(roadX: number): number {
  return Math.max(-0.3, Math.min(0.3, roadX * 0.13));
}

export class GameCamera {
  /** il piano vicino è lontano quanto si può: più è vicino, meno la profondità distingue due muri laggiù in fondo, e sfarfallano */
  readonly cam = new THREE.PerspectiveCamera(60, 1, 0.4, 1200);
  /** per provare altre inquadrature dai test */
  readonly vista = VISTA;
  private aspect = 1;
  shake = 0;
  private t = 0;
  /** scena di sconfitta: 0 = gioco, 1 = davanti al protagonista */
  front = 0;
  frontSpin = 0;
  /** da che parte gira: mai contro il muro più vicino */
  private giro = 1;
  pull = 0;
  /** passaggio coperto: camera più bassa e vicina */
  tunnel = 0;
  /** dietrofront: camera più vicina, per non finire dentro ai palazzi */
  tight = 0;
  viewX = 0;
  /** schermata iniziale: 1 = vicino al protagonista, con la Cupola alle sue spalle */
  intro = 0;
  /** scena di vittoria: 0 = gioco, 1 = davanti al banchino */
  festa = 0;
  festaSpin = 0;
  /** quanto si sposta l'immagine per lasciare posto alle scritte: +x verso destra, +y verso l'alto (frazione di schermo) */
  spostaX = 0;
  spostaY = 0;

  resize(w: number, h: number): void {
    this.aspect = w / Math.max(1, h);
    this.cam.aspect = this.aspect;
  }
  get portrait(): boolean {
    return this.aspect < 1;
  }

  /** All'uscita dal Verone la camera passa in mezzo all'arco, senza infilarsi nelle colonne. */
  verone(): void {
    const p = this.cam.position;
    if (p.z >= 2.4) return; // è già fuori: di qui in poi segue la strada senza limiti, se no si ferma e poi salta avanti
    const lim = 1.95 + 9 * THREE.MathUtils.smoothstep(p.z, 0.35, 2.4);
    p.x = THREE.MathUtils.clamp(p.x, -lim, lim);
  }

  /** La camera della sconfitta non deve finire dentro al banchino. */
  alTraguardo = false;
  private banco(): void {
    if (!this.alTraguardo) return;
    const p = this.cam.position, a = arrivo(), q = dalBanchino(a, p.x, p.z);
    if (q.x < 24.6 || q.x > 31 || q.z < 8.6) return;
    const r = alBanchino(a, q.x, 8.6);
    p.x = r.x;
    p.z = r.z;
  }

  /** (px, pz) protagonista, yaw direzione di marcia, roadX = scostamento del protagonista dalla mezzeria */
  update(dt: number, px: number, pz: number, yaw: number, roadX: number): void {
    this.t += dt;
    const portrait = this.aspect < 1;
    const land = Math.min(1, Math.max(0, (this.aspect - 0.62) / 0.7));
    let dist = THREE.MathUtils.lerp(VISTA.dist[0], VISTA.dist[1], land);
    let height = THREE.MathUtils.lerp(VISTA.alta[0], VISTA.alta[1], land);
    const low = THREE.MathUtils.lerp(VISTA.bassa[0], VISTA.bassa[1], land);
    // mezza larghezza da vedere all'altezza del protagonista
    const half = LANE_HALF + 0.45;
    let v = 2 * Math.atan(half / (dist + 0.6) / this.aspect);
    const vMin = THREE.MathUtils.degToRad(VISTA.campo[0]);
    const vMax = THREE.MathUtils.degToRad(VISTA.campo[1]);
    if (v > vMax) {
      dist = half / (Math.tan(vMax / 2) * this.aspect) - 0.6;
      v = vMax;
    }
    v = Math.max(v, vMin);
    dist *= (1 - 0.26 * this.tunnel) * (1 - 0.2 * this.tight);
    height = THREE.MathUtils.lerp(height, 2.7, this.tunnel);
    const alpha = Math.atan(height / dist);
    const pitch = alpha - Math.atan(low * Math.tan(v / 2));

    // la camera segue di lato solo in parte, così la strada resta al suo posto
    const follow = portrait ? 0.12 : 0.2;
    this.viewX += (roadX * follow - this.viewX) * Math.min(1, dt * 9);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const bx = Math.sin(yaw);
    const bz = Math.cos(yaw);
    const cx = px - rx * roadX + rx * this.viewX;
    const cz = pz - rz * roadX + rz * this.viewX;

    const c = this.cam;
    c.fov = THREE.MathUtils.radToDeg(v);
    const s = this.shake * this.shake;
    const ox = Math.sin(this.t * 61) * s * 0.22;
    const oy = Math.sin(this.t * 73 + 1) * s * 0.2;
    c.position.set(cx + bx * dist + rx * ox, height + oy, cz + bz * dist + rz * ox);
    c.rotation.set(-pitch, yaw, Math.sin(this.t * 53) * s * 0.03, 'YXZ');

    if (this.intro > 0) {
      const k = this.intro;
      const D = portrait ? 5.4 : 4.3;
      c.position.lerp(new THREE.Vector3(px + bx * D, 1.5, pz + bz * D), k);
      const up = portrait ? 0.16 : 0.1;
      c.rotation.set(THREE.MathUtils.lerp(-pitch, up, k), yaw, 0, 'YXZ');
      c.fov = THREE.MathUtils.lerp(c.fov, portrait ? 61 : 47, k);
    }

    if (this.front > 0) {
      // giro davanti al protagonista
      const k = this.front;
      if (k < 0.02) this.giro = roadX > 0 ? -1 : 1;
      const a = yaw + this.giro * Math.PI * k + scarto(roadX) * k + this.frontSpin;
      // a metà giro si stringe, così resta dentro la strada
      const D = THREE.MathUtils.lerp(dist, portrait ? 5.6 : 4.6, k) * (1 - 0.42 * Math.sin(Math.PI * k)) + this.pull;
      const H = THREE.MathUtils.lerp(height, 1.75, k) + this.pull * 0.4;
      const look = THREE.MathUtils.lerp(0, portrait ? 1.0 : 0.95, k);
      const fx = px + Math.sin(a) * D;
      const fz = pz + Math.cos(a) * D;
      const blend = Math.min(1, k * 1.6);
      c.position.set(
        THREE.MathUtils.lerp(c.position.x, fx, blend),
        THREE.MathUtils.lerp(c.position.y, H, k),
        THREE.MathUtils.lerp(c.position.z, fz, blend),
      );
      c.fov = THREE.MathUtils.lerp(c.fov, portrait ? 58 : 46, k);
      const m = new THREE.Matrix4().lookAt(c.position, new THREE.Vector3(px, look, pz), new THREE.Vector3(0, 1, 0));
      const q = new THREE.Quaternion().setFromRotationMatrix(m);
      c.quaternion.slerp(q, Math.min(1, k * 1.8));
    }
    if (this.front > 0) this.banco();
    if (this.festa > 0) {
      // lui davanti, il banchino dietro, in fondo Ponte Vecchio o il palazzo
      const k = this.festa;
      const a = arrivo().camera[portrait ? 0 : 1] - this.festaSpin;
      const D = portrait ? 5.9 : 5.3;
      const mira = new THREE.Vector3(px, portrait ? 1.12 : 1.05, pz);
      // gli gira attorno dalla parte libera, mai sopra al banchino o alla sua testa; e scende per ultima, sopra a chi corre a prendere posto
      const dx = c.position.x - px, dz = c.position.z - pz, a0 = Math.atan2(dx, dz), r0 = Math.hypot(dx, dz);
      let da = a - a0;
      while (da > 2.2) da -= Math.PI * 2;
      while (da < 2.2 - Math.PI * 2) da += Math.PI * 2;
      const largo = Math.abs(da) > 1.5, an = a0 + da * k, r = (r0 + (D - r0) * k) * (1 - (largo ? 0.3 : 0) * Math.sin(Math.PI * k));
      c.position.set(px + Math.sin(an) * r, c.position.y + (1.55 - c.position.y) * k ** 1.7, pz + Math.cos(an) * r);
      c.fov = THREE.MathUtils.lerp(c.fov, portrait ? 56 : 44, k);
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(c.position, mira, new THREE.Vector3(0, 1, 0)));
      c.quaternion.slerp(q, Math.min(1, k * (largo ? 4 : 1.5)));
    }
    if (this.spostaX || this.spostaY) c.setViewOffset(1000 * this.aspect, 1000, -this.spostaX * 1000 * this.aspect, this.spostaY * 1000, 1000 * this.aspect, 1000);
    else if (c.view) c.clearViewOffset();
    c.updateProjectionMatrix();
    this.shake = Math.max(0, this.shake - dt * 2.6);
  }
}
