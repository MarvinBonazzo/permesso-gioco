/**
 * Scheletro comune a tutti i personaggi.
 * In posa di riposo i personaggi guardano verso +Z, braccia lungo i fianchi, e tutte le
 * ossa hanno rotazione nulla: cambia solo la posizione dei giunti da un tipo all'altro.
 * Convenzioni utili: rx negativo = braccio o gamba in avanti; rx positivo sul busto = piegato
 * in avanti; rz positivo apre il braccio sinistro, negativo apre il destro.
 */
export const BONES = [
  'root', 'hips', 'spine', 'chest', 'head',
  'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR',
  'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR',
  'eyes', 'mouth', 'brows', 'belly', 'prop', 'prop2', 'hat', 'lenti',
  // teli di vesti e gonne: davanti, sinistra, dietro, destra
  'teloA', 'teloL', 'teloD', 'teloR',
] as const;
export const NB = BONES.length;
export const B = {
  root: 0, hips: 1, spine: 2, chest: 3, head: 4,
  armL: 5, foreL: 6, handL: 7, armR: 8, foreR: 9, handR: 10,
  legL: 11, shinL: 12, footL: 13, legR: 14, shinR: 15, footR: 16,
  eyes: 17, mouth: 18, brows: 19, belly: 20, prop: 21, prop2: 22, hat: 23, lenti: 24,
  teloA: 25, teloL: 26, teloD: 27, teloR: 28,
} as const;
export const PARENT = [-1, 0, 1, 2, 3, 3, 5, 6, 3, 8, 9, 1, 11, 12, 1, 14, 15, 4, 4, 4, 2, 10, 7, 4, 4, 1, 1, 1, 1];

export type Rest = Float32Array;
/** altezza a cui sono cuciti i teli delle gonne */
export const VITA = 0.72;

/** Giunti di riferimento (m). Ogni tipo li può spostare. */
export function defaultRest(): Rest {
  const r = new Float32Array(NB * 3);
  const set = (b: number, x: number, y: number, z: number): void => {
    r[b * 3] = x; r[b * 3 + 1] = y; r[b * 3 + 2] = z;
  };
  set(B.root, 0, 0, 0);
  set(B.hips, 0, 0.6, 0);
  set(B.spine, 0, 0.7, 0);
  set(B.chest, 0, 0.92, 0);
  set(B.head, 0, 1.2, 0.01);
  set(B.armL, 0.2, 1.1, 0); set(B.foreL, 0.225, 0.86, 0); set(B.handL, 0.235, 0.64, 0.01);
  set(B.armR, -0.2, 1.1, 0); set(B.foreR, -0.225, 0.86, 0); set(B.handR, -0.235, 0.64, 0.01);
  set(B.legL, 0.1, 0.57, 0); set(B.shinL, 0.105, 0.33, 0); set(B.footL, 0.11, 0.08, 0);
  set(B.legR, -0.1, 0.57, 0); set(B.shinR, -0.105, 0.33, 0); set(B.footR, -0.11, 0.08, 0);
  set(B.eyes, 0, 1.45, 0.2);
  set(B.mouth, 0, 1.31, 0.22);
  set(B.brows, 0, 1.53, 0.21);
  set(B.belly, 0, 0.78, 0.1);
  set(B.prop, -0.235, 0.6, 0.02);
  set(B.prop2, 0.235, 0.6, 0.02);
  set(B.hat, 0, 1.62, 0);
  set(B.lenti, 0, 1.49, 0.2);
  set(B.teloA, 0, VITA, 0.2); set(B.teloD, 0, VITA, -0.18);
  set(B.teloL, 0.2, VITA, 0.01); set(B.teloR, -0.2, VITA, 0.01);
  return r;
}

/** Posa: per ogni osso rx ry rz tx ty tz sx sy sz. */
export class Pose {
  readonly d = new Float32Array(NB * 9);
  constructor() {
    this.reset();
  }
  reset(): this {
    const d = this.d;
    d.fill(0);
    for (let b = 0; b < NB; b++) d[b * 9 + 6] = d[b * 9 + 7] = d[b * 9 + 8] = 1;
    return this;
  }
  rot(b: number, rx: number, ry = 0, rz = 0): this {
    const i = b * 9;
    this.d[i] = rx; this.d[i + 1] = ry; this.d[i + 2] = rz;
    return this;
  }
  add(b: number, rx: number, ry = 0, rz = 0): this {
    const i = b * 9;
    this.d[i] += rx; this.d[i + 1] += ry; this.d[i + 2] += rz;
    return this;
  }
  move(b: number, x: number, y: number, z: number): this {
    const i = b * 9 + 3;
    this.d[i] = x; this.d[i + 1] = y; this.d[i + 2] = z;
    return this;
  }
  scale(b: number, x: number, y: number, z: number): this {
    const i = b * 9 + 6;
    this.d[i] = x; this.d[i + 1] = y; this.d[i + 2] = z;
    return this;
  }
  copy(o: Pose): this {
    this.d.set(o.d);
    return this;
  }
  /** this = this*(1-k) + o*k */
  blend(o: Pose, k: number): this {
    if (k <= 0) return this;
    const a = this.d;
    const b = o.d;
    for (let i = 0; i < a.length; i++) a[i] += (b[i] - a[i]) * k;
    return this;
  }
  /** mescola solo alcune ossa */
  blendBones(o: Pose, k: number, bones: readonly number[]): this {
    if (k <= 0) return this;
    for (const b of bones) for (let i = b * 9; i < b * 9 + 9; i++) this.d[i] += (o.d[i] - this.d[i]) * k;
    return this;
  }
}

export const ARM_BONES = [B.armL, B.foreL, B.handL, B.armR, B.foreR, B.handR] as const;
export const LEG_BONES = [B.legL, B.shinL, B.footL, B.legR, B.shinR, B.footR] as const;

const W = new Float32Array(NB * 12);

/**
 * Calcola le matrici 3x4 di pelle (riga per riga) e le scrive in out da off.
 * La radice è posta in (x, y, z) con angolo yaw e scala size.
 */
export function solve(
  pose: Pose, rest: Rest, x: number, y: number, z: number, yaw: number, size: number, out: Float32Array, off: number,
): void {
  const d = pose.d;
  for (let b = 0; b < NB; b++) {
    const i = b * 9;
    const rx = d[i];
    const ry = d[i + 1];
    const rz = d[i + 2];
    const sx = d[i + 6];
    const sy = d[i + 7];
    const sz = d[i + 8];
    const cx = Math.cos(rx), snx = Math.sin(rx);
    const cy = Math.cos(ry), sny = Math.sin(ry);
    const cz = Math.cos(rz), snz = Math.sin(rz);
    // R = Ry * Rx * Rz
    const m00 = (cy * cz + sny * snx * snz) * sx;
    const m01 = (-cy * snz + sny * snx * cz) * sy;
    const m02 = sny * cx * sz;
    const m10 = cx * snz * sx;
    const m11 = cx * cz * sy;
    const m12 = -snx * sz;
    const m20 = (-sny * cz + cy * snx * snz) * sx;
    const m21 = (sny * snz + cy * snx * cz) * sy;
    const m22 = cy * cx * sz;
    const p = PARENT[b];
    const w = b * 12;
    if (p < 0) {
      const c = Math.cos(yaw) * size;
      const s = Math.sin(yaw) * size;
      const tx = d[i + 3], ty = d[i + 4], tz = d[i + 5];
      W[w] = c * m00 + s * m20; W[w + 1] = c * m01 + s * m21; W[w + 2] = c * m02 + s * m22; W[w + 3] = x + c * tx + s * tz;
      W[w + 4] = m10 * size; W[w + 5] = m11 * size; W[w + 6] = m12 * size; W[w + 7] = y + ty * size;
      W[w + 8] = -s * m00 + c * m20; W[w + 9] = -s * m01 + c * m21; W[w + 10] = -s * m02 + c * m22; W[w + 11] = z - s * tx + c * tz;
    } else {
      const q = p * 12;
      const lx = rest[b * 3] - rest[p * 3] + d[i + 3];
      const ly = rest[b * 3 + 1] - rest[p * 3 + 1] + d[i + 4];
      const lz = rest[b * 3 + 2] - rest[p * 3 + 2] + d[i + 5];
      for (let r = 0; r < 3; r++) {
        const a = W[q + r * 4];
        const e = W[q + r * 4 + 1];
        const f = W[q + r * 4 + 2];
        W[w + r * 4] = a * m00 + e * m10 + f * m20;
        W[w + r * 4 + 1] = a * m01 + e * m11 + f * m21;
        W[w + r * 4 + 2] = a * m02 + e * m12 + f * m22;
        W[w + r * 4 + 3] = a * lx + e * ly + f * lz + W[q + r * 4 + 3];
      }
    }
    const o = off + w;
    const X = rest[b * 3];
    const Y = rest[b * 3 + 1];
    const Z = rest[b * 3 + 2];
    for (let r = 0; r < 3; r++) {
      const a = W[w + r * 4];
      const e = W[w + r * 4 + 1];
      const f = W[w + r * 4 + 2];
      out[o + r * 4] = a;
      out[o + r * 4 + 1] = e;
      out[o + r * 4 + 2] = f;
      out[o + r * 4 + 3] = W[w + r * 4 + 3] - (a * X + e * Y + f * Z);
    }
  }
}

/** Posizione nel mondo di un osso dopo l'ultima chiamata a solve(). */
export function lastBonePos(b: number, out: { x: number; y: number; z: number }): void {
  const w = b * 12;
  out.x = W[w + 3];
  out.y = W[w + 7];
  out.z = W[w + 11];
}
/** Trasforma un punto locale dell'osso (relativo al giunto) dopo l'ultima solve(). */
export function lastBonePoint(b: number, lx: number, ly: number, lz: number, out: { x: number; y: number; z: number }): void {
  const w = b * 12;
  out.x = W[w] * lx + W[w + 1] * ly + W[w + 2] * lz + W[w + 3];
  out.y = W[w + 4] * lx + W[w + 5] * ly + W[w + 6] * lz + W[w + 7];
  out.z = W[w + 8] * lx + W[w + 9] * ly + W[w + 10] * lz + W[w + 11];
}

/**
 * Appoggia i piedi: abbassa (o alza) il bacino perché il piede più basso tocchi terra.
 * `hop` aggiunge un saltello.
 */
export function ground(pose: Pose, rest: Rest, hop = 0): void {
  const d = pose.d;
  const low = (leg: number, shin: number, foot: number): number => {
    const lt = rest[leg * 3 + 1] - rest[shin * 3 + 1];
    const ls = rest[shin * 3 + 1] - rest[foot * 3 + 1];
    const a = d[leg * 9] + d[B.hips * 9];
    const b = a + d[shin * 9];
    const c = b + d[foot * 9];
    const side = Math.cos(d[leg * 9 + 2]);
    // punta e tacco: il più basso dei due
    const h = rest[foot * 3 + 1];
    const toe = Math.sin(c) * 0.13;
    const heel = -Math.sin(c) * 0.07;
    return (lt * Math.cos(a) + ls * Math.cos(b)) * side + h * Math.cos(c) + Math.max(toe, heel, 0);
  };
  const full = rest[B.legL * 3 + 1];
  const reach = Math.max(low(B.legL, B.shinL, B.footL), low(B.legR, B.shinR, B.footR));
  d[B.hips * 9 + 4] += reach - full + hop;
}
