/**
 * Animazioni procedurali, pensate per corpi da cartone: testa grande, pancia, gambe corte.
 * Ogni funzione scrive o modifica una Pose; l'appoggio dei piedi lo fa rig.ground().
 */
import { B, Pose, VITA, ground, type Rest } from './rig';
import type { Kind } from '../game/course';

const sin = Math.sin;
const cos = Math.cos;
const max = Math.max;
const PI = Math.PI;

export function ease(t: number): number {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  return k * k * (3 - 2 * k);
}
/** 0→1 con rimbalzo oltre il bersaglio */
export function backOut(t: number): number {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  const c = 1.9;
  return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2;
}
export function wobble(t: number, freq: number, damp: number): number {
  return sin(t * freq) * Math.exp(-t * damp);
}

export interface Gait {
  /** ampiezza del passo (rad) */
  amp: number;
  knee: number;
  arm: number;
  elbow: number;
  lean: number;
  hop: number;
  /** ondeggiamento delle anche */
  sway: number;
  squash: number;
  /** ginocchia in dentro */
  pinch: number;
  /** cammina in punta di piedi */
  tip: number;
}
export const WALK: Gait = { amp: 0.55, knee: 0.75, arm: 0.55, elbow: 0.35, lean: 0.03, hop: 0.012, sway: 0.09, squash: 0.03, pinch: 0, tip: 0 };
export const RUN: Gait = { amp: 0.98, knee: 1.5, arm: 0.95, elbow: 1.45, lean: 0.16, hop: 0.15, sway: 0.1, squash: 0.075, pinch: 0, tip: 0 };

function leg(p: Pose, legB: number, shin: number, foot: number, f: number, g: Gait, side: number): void {
  const s = sin(f);
  const a = -g.amp * s - g.amp * 0.12;
  const swing = max(0, cos(f));
  const k = 0.1 + g.knee * swing * (0.55 + 0.45 * swing);
  const fw = s < 0 ? 0.8 * s * s * min1(g.amp * 1.3) : -0.34 * s * s;
  p.rot(legB, a, 0, -side * g.pinch);
  p.rot(shin, k, 0, side * g.pinch * 1.5);
  p.rot(foot, fw + g.tip - a - k, 0, 0);
}
function min1(v: number): number {
  return v > 1 ? 1 : v;
}

/** Ciclo di camminata o corsa: ph in radianti, 2π = due passi. */
export function gait(p: Pose, ph: number, g: Gait): void {
  leg(p, B.legL, B.shinL, B.footL, ph, g, 1);
  leg(p, B.legR, B.shinR, B.footR, ph + PI, g, -1);
  const s = sin(ph);
  const c2 = cos(2 * ph);
  p.rot(B.hips, g.lean * 0.3, -s * g.sway * 1.6, cos(ph) * g.sway);
  p.rot(B.spine, g.lean * 0.5, s * g.sway * 1.4, -cos(ph) * g.sway * 0.9);
  p.rot(B.chest, g.lean * 0.4, s * g.sway * 1.6, -cos(ph) * g.sway * 0.5);
  p.rot(B.head, -g.lean * 0.9 + 0.05 * cos(2 * ph + 0.6), -s * g.sway * 1.3, cos(ph) * g.sway * 0.5);
  p.rot(B.armL, g.arm * s, 0, 0.16 + g.arm * 0.08);
  p.rot(B.foreL, -g.elbow - 0.25 * g.arm * max(0, -s), 0, 0);
  p.rot(B.armR, -g.arm * s, 0, -0.16 - g.arm * 0.08);
  p.rot(B.foreR, -g.elbow - 0.25 * g.arm * max(0, s), 0, 0);
  const q = g.squash * cos(2 * ph + 0.5);
  p.scale(B.root, 1 - q * 0.6, 1 + q, 1 - q * 0.6);
  // pancia e cappello arrivano in ritardo
  p.move(B.belly, 0, -0.03 * cos(2 * ph - 0.9) * (0.4 + g.hop * 6), 0.01 * c2);
  p.move(B.hat, 0, 0.018 * cos(2 * ph - 1.4) * (0.5 + g.hop * 5), 0);
  p.rot(B.hat, 0.05 * cos(2 * ph - 1.2), 0, 0.03 * sin(ph - 0.6));
}

// ------------------------------------------------------------------ turisti

export interface TouristPoseInput {
  kind: Kind;
  /** fase del passo */
  ph: number;
  /** tempo in secondi, sfasato per ogni turista */
  t: number;
  /** 0 = cammina, 1 = fermo */
  still: number;
  /** 0..1: si è fermato a guardare in su, girato verso la Cupola */
  gawk: number;
  /** intenzione di spostarsi: -1..1, + = verso la destra di chi arriva */
  eyes: number;
  shoulders: number;
  feet: number;
  /** velocità laterale (m/s) per l'inclinazione */
  vx: number;
  /** bastone da selfie: 0 avanti, 1 di lato; side come in Sweep */
  sweep: number;
  sweepSide: number;
  /** sta portando in testa un vestito rubato: secondi dall'urto, o -1 */
  bump: number;
  seed: number;
}

export function touristPose(p: Pose, rest: Rest, i: TouristPoseInput): void {
  p.reset();
  const g = WALK;
  gait(p, i.ph, g);
  if (i.still > 0) {
    tmp.reset();
    idle(tmp, i.t);
    p.blend(tmp, i.still);
  }
  armsFor(p, i);

  // linguaggio del corpo: prima gli occhi e la testa, poi le spalle, infine i piedi
  p.d[B.eyes * 9 + 3] += i.eyes * 0.03;
  p.add(B.head, 0, i.eyes * 0.75, -i.eyes * 0.06);
  p.add(B.chest, 0, i.shoulders * 0.5, -i.shoulders * 0.08);
  p.add(B.spine, 0, i.shoulders * 0.25, 0);
  p.add(B.hips, 0, i.feet * 0.55, 0);
  const lean = Math.max(-0.22, Math.min(0.22, i.vx * 0.09));
  p.add(B.root, 0, 0, -lean);

  if (i.gawk > 0) {
    // guarda in su verso la Cupola, che ha alle spalle, con la bocca aperta
    const k = i.gawk;
    const s = i.seed & 1 ? 1 : -1;
    p.add(B.hips, 0, s * 0.7 * k, 0);
    p.add(B.spine, -0.12 * k, s * 0.5 * k, 0);
    p.add(B.chest, -0.2 * k, s * 0.5 * k, 0);
    p.add(B.head, -0.55 * k, s * 0.55 * k, 0);
    p.scale(B.mouth, 1, 1 + 4.5 * k, 1);
    if (i.kind !== 'fotografo' && i.kind !== 'mappa') {
      const arm = s > 0 ? B.armL : B.armR;
      const fore = s > 0 ? B.foreL : B.foreR;
      tmp.copy(p).rot(arm, -2.5, 0, s * 0.35).rot(fore, -0.15);
      p.blendBones(tmp, k, [arm, fore]);
    }
  }
  if (i.bump >= 0) {
    // appena urtato: gira la testa col vestito sopra e barcolla
    const b = i.bump;
    const w = wobble(b, 15, 3.2);
    p.add(B.root, 0, 0, w * 0.22);
    p.add(B.chest, -0.25 * Math.exp(-b * 2.5), w * 0.8, 0);
    p.add(B.head, 0, wobble(b + 0.1, 13, 2.2) * 0.7, w * 0.35);
    const up = Math.exp(-b * 1.6);
    tmp.copy(p).rot(B.armL, -2.4 + w * 0.6, 0, 0.5).rot(B.armR, -2.4 - w * 0.6, 0, -0.5).rot(B.foreL, -0.7).rot(B.foreR, -0.7);
    p.blendBones(tmp, up, [B.armL, B.armR, B.foreL, B.foreR]);
    p.scale(B.mouth, 1.1, 3.2, 1);
    const sq = wobble(b, 24, 6) * 0.22;
    p.d[B.root * 9 + 7] *= 1 - sq;
    p.d[B.root * 9 + 6] *= 1 + sq * 0.6;
    p.d[B.root * 9 + 8] *= 1 + sq * 0.6;
  }
  ground(p, rest, g.hop * Math.abs(sin(i.ph)) * (1 - i.still));
}
const tmp = new Pose();

export function idle(p: Pose, t: number): void {
  const b = sin(t * 2.1);
  p.rot(B.spine, 0.02 + b * 0.012, sin(t * 0.7) * 0.06, sin(t * 0.9) * 0.03);
  p.rot(B.chest, b * 0.02, 0, -sin(t * 0.9) * 0.03);
  p.rot(B.head, sin(t * 1.3) * 0.05, sin(t * 0.8 + 1) * 0.2, 0);
  p.rot(B.armL, 0.05, 0, 0.17 + b * 0.02);
  p.rot(B.armR, 0.05, 0, -0.17 - b * 0.02);
  p.rot(B.foreL, -0.3);
  p.rot(B.foreR, -0.3);
  p.rot(B.legL, 0, 0, 0.05);
  p.rot(B.legR, 0, 0, -0.05);
  p.scale(B.chest, 1 + b * 0.012, 1 + b * 0.01, 1 + b * 0.02);
}

/** Cosa fanno le mani: è qui che ogni turista diventa riconoscibile. */
function armsFor(p: Pose, i: TouristPoseInput): void {
  const { ph, t } = i;
  const s = sin(ph);
  const b = cos(2 * ph) * 0.04;
  switch (i.kind) {
    case 'selfie': {
      const L = i.sweepSide > 0;
      const a = L ? B.armL : B.armR;
      const f = L ? B.foreL : B.foreR;
      const sg = L ? 1 : -1;
      // il braccio segue il bastone: avanti in alto, poi tutto di lato
      p.rot(a, -1.45 + b + i.sweep * 0.2, sg * i.sweep * 1.35, sg * (0.1 + i.sweep * 0.25));
      p.rot(f, -0.12 - (1 - i.sweep) * 0.25);
      p.add(B.head, -0.08, sg * (0.1 + i.sweep * 0.7), sg * 0.16);
      p.add(B.chest, -0.05, sg * i.sweep * 0.35, 0);
      p.scale(B.mouth, 1.25, 1.6, 1);
      break;
    }
    case 'mappa':
      p.rot(B.armL, -0.95 + b, -0.25, 0.32).rot(B.foreL, -0.95, 0, 0);
      p.rot(B.armR, -0.95 + b, 0.25, -0.32).rot(B.foreR, -0.95, 0, 0);
      p.add(B.head, 0.3 + sin(t * 1.7) * 0.06, sin(t * 1.1) * 0.12, sin(t * 0.9) * 0.22);
      break;
    case 'gelato': {
      const lick = max(0, sin(t * 2.6)) ** 3;
      p.rot(B.armR, -0.85, 0.2, -0.22).rot(B.foreR, -1.75 - lick * 0.12);
      p.add(B.head, 0.1 + lick * 0.18, -0.1, -0.05);
      p.scale(B.mouth, 1, 1 + lick * 2.4, 1);
      break;
    }
    case 'telefono':
      p.rot(B.armR, -0.62, 0.1, -0.15).rot(B.foreR, -1.45 + b);
      p.rot(B.armL, -0.55, -0.1, 0.12).rot(B.foreL, -1.45 - b);
      p.add(B.head, 0.42, sin(t * 0.6) * 0.05, 0);
      break;
    case 'fotografo': {
      const up = ease((sin(t * 0.9) + 0.25) * 1.6);
      p.rot(B.armL, -0.55 - up * 0.75, -0.2, 0.35).rot(B.foreL, -1.35 - up * 0.45);
      p.rot(B.armR, -0.55 - up * 0.75, 0.2, -0.35).rot(B.foreR, -1.35 - up * 0.45);
      p.add(B.head, 0.02, sin(t * 0.7) * 0.25 * (1 - up), 0);
      break;
    }
    case 'zaino':
      p.rot(B.armL, -0.35, 0, 0.42).rot(B.foreL, -2.1, -0.4, 0);
      p.rot(B.armR, -0.35, 0, -0.42).rot(B.foreR, -2.1, 0.4, 0);
      p.add(B.spine, 0.16, 0, 0);
      p.add(B.head, -0.12, sin(t * 1.2) * 0.2, 0);
      break;
    case 'buste':
      p.rot(B.armL, s * 0.22, 0, 0.42 + b).rot(B.foreL, -0.12);
      p.rot(B.armR, -s * 0.22, 0, -0.42 - b).rot(B.foreR, -0.12);
      p.rot(B.prop, -s * 0.3, 0, 0.42);
      p.rot(B.prop2, s * 0.3, 0, -0.42);
      p.add(B.root, 0, 0, sin(ph) * 0.05);
      break;
    case 'calzini':
      p.add(B.spine, -0.12, 0, 0);
      p.add(B.head, 0.06, sin(t * 0.9) * 0.35, 0);
      p.rot(B.armL, s * 0.75, 0, 0.34).rot(B.foreL, -0.5);
      p.rot(B.armR, -s * 0.75, 0, -0.34).rot(B.foreR, -0.5);
      break;
    case 'cappellone':
      p.rot(B.armR, -2.55 + b, 0, -0.42).rot(B.foreR, -1.0, 0, 0.35);
      p.add(B.head, -0.05, sin(t * 0.8) * 0.3, 0);
      break;
    case 'bastoncini':
      p.rot(B.armL, s * 0.85 - 0.35, 0, 0.26).rot(B.foreL, -0.75);
      p.rot(B.armR, -s * 0.85 - 0.35, 0, -0.26).rot(B.foreR, -0.75);
      p.rot(B.prop, 1.35 - s * 0.35, 0, 0);
      p.rot(B.prop2, 1.35 + s * 0.35, 0, 0);
      p.add(B.spine, 0.08, 0, 0);
      break;
    case 'guida':
      p.rot(B.armR, -2.75 + b, 0, -0.16 + sin(t * 2.3) * 0.06).rot(B.foreR, -0.18);
      p.rot(B.armL, -1.0 + sin(t * 3.2) * 0.35, 0, 0.75).rot(B.foreL, -1.0 - sin(t * 3.2 + 0.7) * 0.4);
      p.add(B.head, -0.08, sin(t * 1.4) * 0.45, 0);
      p.scale(B.mouth, 1.05, 1.5 + max(0, sin(t * 11)) * 2.2, 1);
      break;
    case 'innamorata':
      // braccio verso il compagno (alla sua sinistra, +X), testa appoggiata
      p.rot(B.armL, -0.25, 0, 0.42).rot(B.foreL, -0.95, -0.5, 0);
      p.add(B.head, 0.02, 0.3, -0.2);
      break;
    case 'innamorato':
      p.rot(B.armR, -0.15, 0, -0.62).rot(B.foreR, -0.75, 0.5, 0);
      p.add(B.head, 0.04, -0.3, 0.16);
      break;
    case 'trolley':
      p.rot(B.armR, 0.62 + b, 0, -0.22).rot(B.foreR, -0.05);
      p.add(B.spine, 0.1, 0, 0);
      p.add(B.head, -0.05, sin(t * 1.5) * 0.25, 0);
      break;
  }
}

// ------------------------------------------------------------------ vesti e gonne

/**
 * Muove i quattro teli di vesti e gonne: davanti li spinge il ginocchio, dietro il tallone.
 * `lunga` = lunghezza sotto la vita (m), `alza` = quanto la tiene su con le mani (0..1).
 */
export function teli(p: Pose, lunga: number, alza = 0): void {
  const d = p.d;
  const l = lunga * (1 - 0.3 * alza);
  const spinta = (segno: number, zp: number): number => {
    let q = 0;
    for (const [L, K] of [[B.legL, B.shinL], [B.legR, B.shinR]]) {
      const a = d[L * 9], b = a + d[K * 9];
      const zk = -sin(a) * 0.24, yk = 0.57 - cos(a) * 0.24;
      const za = zk - sin(b) * 0.25, ya = yk - cos(b) * 0.25;
      let best = 0;
      for (const [z, y] of [[zk * 0.6, 0.57 + (yk - 0.57) * 0.6], [zk, yk], [(zk + za) / 2, (yk + ya) / 2], [za, ya]]) {
        const giu = VITA - y, fuori = segno * z + 0.075 - zp;
        const tocca = 1 - ease((Math.hypot(giu, fuori) - l * 0.92) / (l * 0.22));
        best = max(best, Math.atan2(fuori, max(0.14, giu)) * tocca);
      }
      q += best ** 4;
    }
    return Math.min(0.95, q ** 0.25);
  };
  const av = spinta(1, 0.2), di = spinta(-1, 0.18);
  const apre = 0.05 + 0.12 * (av + di) + 0.3 * alza;
  p.rot(B.teloA, -av, 0, 0).rot(B.teloD, di, 0, 0);
  p.rot(B.teloL, 0.3 * d[B.legL * 9], 0, apre).rot(B.teloR, 0.3 * d[B.legR * 9], 0, -apre);
  const su = 1 - 0.27 * alza, lato = 1 - 0.36 * alza;
  p.scale(B.teloA, 1, su, 1).scale(B.teloD, 1, su, 1).scale(B.teloL, 1, lato, 1).scale(B.teloR, 1, lato, 1);
}
const VESTE = 0.66, CAMICIA = 0.32;

// ------------------------------------------------------------------ protagonista

export interface HeroPoseInput {
  ph: number;
  t: number;
  /** vestiti persi: 0..6 */
  lost: number;
  /** 0..1 */
  brake: number;
  vx: number;
  /** secondi dall'ultimo urto, o -1 */
  bump: number;
  bumpSide: number;
}

export function heroPose(p: Pose, rest: Rest, i: HeroPoseInput): void {
  p.reset();
  const n = i.lost;
  const g: Gait = { ...RUN };
  if (n >= 2) { g.arm = 0.8; g.lean = 0.12; }
  if (n >= 3) { g.amp = 0.86; g.hop = 0.12; }
  if (n >= 4) { g.tip = 0.35; g.knee = 1.75; g.hop = 0.17; g.amp = 0.8; g.squash = 0.1; }
  if (n >= 5) { g.pinch = 0.2; g.amp = 0.66; g.knee = 1.35; g.tip = 0.28; g.sway = 0.17; g.lean = 0.2; g.hop = 0.1; }
  g.amp *= 1 - i.brake * 0.5;
  g.lean -= i.brake * 0.42;
  gait(p, i.ph, g);
  const s = sin(i.ph);

  if (n <= 1) {
    // petto in fuori, e la veste tenuta su con tutte e due le mani per non inciampare
    p.add(B.chest, -0.08, 0, 0);
    p.add(B.head, -0.05, 0, 0);
    tmp.copy(p);
    tmp.rot(B.armL, 0.14 + s * 0.13, 0, 0.44).rot(B.foreL, -0.62 - s * 0.1, 0, -0.5);
    tmp.rot(B.armR, 0.14 - s * 0.13, 0, -0.44).rot(B.foreR, -0.62 + s * 0.1, 0, 0.5);
    p.blendBones(tmp, 0.94, [B.armL, B.foreL, B.armR, B.foreR]);
  }
  if (n === 3 || n === 4) {
    // si copre il petto
    tmp.copy(p);
    tmp.rot(B.armL, -0.72 + s * 0.08, -0.35, -0.12).rot(B.foreL, -1.75, -0.7, 0);
    tmp.rot(B.armR, -0.6 - s * 0.08, 0.35, 0.12).rot(B.foreR, -1.75, 0.7, 0);
    p.blendBones(tmp, 0.92, [B.armL, B.foreL, B.armR, B.foreR]);
    p.add(B.spine, 0.12, 0, 0);
    p.add(B.head, 0.02, sin(i.t * 5) * 0.28, 0);
  }
  if (n >= 5) {
    // una mano davanti e una dietro
    tmp.copy(p);
    tmp.rot(B.armL, -0.62 + s * 0.06, 0, 0.3).rot(B.foreL, -0.12, 0, -0.95).scale(B.armL, 1, 1.12, 1).scale(B.foreL, 1, 1.32, 1).scale(B.handL, 1.25, 1.0, 1.25);
    tmp.rot(B.armR, 0.62 - s * 0.06, 0, -0.3).rot(B.foreR, -0.1, 0, 0.95).scale(B.armR, 1, 1.12, 1).scale(B.foreR, 1, 1.32, 1).scale(B.handR, 1.25, 1.0, 1.25);
    p.blendBones(tmp, 0.95, [B.armL, B.foreL, B.armR, B.foreR, B.handL, B.handR]);
    p.add(B.spine, 0.2, 0, 0);
    p.add(B.head, -0.05, sin(i.t * 6.5) * 0.5, 0);
  }

  if (i.brake > 0) {
    const w = sin(i.t * 34) * 0.35;
    tmp.copy(p);
    tmp.rot(B.armL, -1.5 + w, 0, 0.9).rot(B.armR, -1.5 - w, 0, -0.9).rot(B.foreL, -0.4).rot(B.foreR, -0.4);
    tmp.rot(B.legL, -0.75).rot(B.shinL, 0.15).rot(B.footL, 0.25);
    tmp.rot(B.legR, -0.45).rot(B.shinR, 0.2).rot(B.footR, 0);
    p.blendBones(tmp, i.brake, n < 3 ? [5, 6, 8, 9, 11, 12, 13, 14, 15, 16] : [11, 12, 13, 14, 15, 16]);
  }
  const lean = Math.max(-0.34, Math.min(0.34, i.vx * 0.075));
  p.add(B.root, 0, -lean * 0.9, -lean);
  p.add(B.head, 0, 0, lean * 0.6);

  if (i.bump >= 0 && i.bump < 0.9) {
    const b = i.bump;
    const w = wobble(b, 21, 5);
    p.add(B.root, -0.25 * Math.exp(-b * 6), i.bumpSide * Math.exp(-b * 5) * 0.8, w * 0.3 * i.bumpSide);
    const up = Math.exp(-b * 4.5);
    tmp.copy(p).rot(B.armL, -2.2, 0, 1.0).rot(B.armR, -2.2, 0, -1.0).rot(B.foreL, -0.6).rot(B.foreR, -0.6);
    p.blendBones(tmp, up, [B.armL, B.armR, B.foreL, B.foreR]);
    const q = wobble(b, 26, 6) * 0.3;
    p.d[B.root * 9 + 7] *= 1 - q;
    p.d[B.root * 9 + 6] *= 1 + q * 0.6;
    p.d[B.root * 9 + 8] *= 1 + q * 0.6;
    p.scale(B.mouth, 1.2, 1 + 5 * Math.exp(-b * 3), 1);
    p.scale(B.eyes, 1, 1.2, 1);
    // gli occhiali saltano via dal naso e ricadono
    p.rot(B.lenti, -0.3 * Math.exp(-b * 5), 0, w * 0.35).move(B.lenti, 0, 0.07 * Math.exp(-b * 5) * Math.abs(cos(b * 14)), 0.02 * Math.exp(-b * 5));
  } else if (n >= 3) {
    p.scale(B.mouth, 0.9, 1.6 + 0.5 * sin(i.t * 7), 1);
  }
  if (n <= 2) teli(p, n <= 1 ? VESTE : CAMICIA, n <= 1 ? (1 - i.brake) * (i.bump >= 0 ? 1 - 0.6 * Math.exp(-i.bump * 4.5) : 1) : 0);
  ground(p, rest, g.hop * sin(i.ph) ** 2 * (1 - i.brake));
}

/** Impietrito: braccia rigide, occhi sbarrati, un tremito. t = secondi dall'inizio della scena. */
export function frozenPose(p: Pose, rest: Rest, t: number): void {
  p.reset();
  const k = ease(t / 0.18);
  const j = sin(t * 47) * 0.012 * (t > 0.5 ? 1 : 0);
  p.rot(B.legL, 0, 0, -0.13 * k).rot(B.legR, 0, 0, 0.13 * k);
  p.rot(B.shinL, 0.12, 0, 0.16).rot(B.shinR, 0.12, 0, -0.16);
  p.rot(B.footL, -0.12, 0.35, 0).rot(B.footR, -0.12, -0.35, 0);
  p.rot(B.armL, 0.02 + j, 0, 0.62 * k).rot(B.armR, 0.02 - j, 0, -0.62 * k);
  p.rot(B.foreL, -0.12, 0, 0.12).rot(B.foreR, -0.12, 0, -0.12);
  p.rot(B.handL, 0, 0, 0.7).rot(B.handR, 0, 0, -0.7);
  p.rot(B.spine, -0.05, j, 0);
  p.rot(B.chest, -0.05, 0, 0);
  // abbassa lo sguardo, poi lo rialza verso di noi
  const down = ease((t - 0.55) / 0.35) * (1 - ease((t - 1.35) / 0.3));
  p.rot(B.head, down * 0.55, j * 2, 0);
  p.move(B.eyes, sin(t * 3.1) * 0.012 * (t > 1.7 ? 1 : 0), -down * 0.015, 0);
  p.scale(B.mouth, 0.55 + 0.3 * down, 1.2 + 2.2 * k, 1);
  p.move(B.brows, 0, 0.05 * k, 0);
  // gli occhiali gli cascano sulla punta del naso: si devono vedere gli occhi sbarrati
  const giu = ease((t - 0.06) / 0.22);
  p.scale(B.eyes, 1 + 0.3 * giu, 1 + 0.45 * giu, 1);
  p.move(B.lenti, 0, -0.098 * giu + 0.05 * sin(PI * giu), 0.05 * giu).rot(B.lenti, 0.3 * giu, 0, 0.13 * giu + j);
  p.scale(B.root, 1, 1 + wobble(t, 28, 7) * 0.12, 1);
  ground(p, rest);
}

export type LaughStyle = 0 | 1 | 2 | 3 | 4 | 5;
/** 0 indica, 1 mani sulle ginocchia, 2 si batte la coscia, 3 a terra, 4 fa la foto, 5 si tiene la pancia e indica */
export function laughPose(p: Pose, rest: Rest, t: number, style: LaughStyle, seed: number): void {
  p.reset();
  const f = 9.5 + (seed % 7) * 0.45;
  const q = sin(t * f);
  const q2 = sin(t * f * 0.5 + seed);
  const wave = 0.5 + 0.5 * sin(t * 1.15 + (seed % 13));
  const bend = 0.32 + 0.62 * wave;
  p.scale(B.mouth, 1.5, 4.6 + q * 1.1, 1);
  p.scale(B.eyes, 1, 0.16, 1);
  p.move(B.brows, 0, 0.03, 0);
  p.rot(B.legL, -0.22 * wave, 0, 0.12).rot(B.legR, -0.22 * wave, 0, -0.12);
  p.rot(B.shinL, 0.42 * wave).rot(B.shinR, 0.42 * wave);
  p.rot(B.footL, -0.2 * wave).rot(B.footR, -0.2 * wave);
  p.scale(B.belly, 1, 1 + q * 0.05, 1 + q * 0.07);
  p.move(B.belly, 0, q * 0.015, 0);
  p.move(B.hat, 0, max(0, q) * 0.03, 0);
  const sq = q * 0.022;
  p.scale(B.root, 1 - sq, 1 + sq, 1 - sq);
  if (style === 3) {
    // sulla schiena, gambe che pedalano
    p.rot(B.root, -PI / 2 + 0.12, 0, q2 * 0.14);
    p.move(B.root, 0, 0.2, -0.35);
    p.rot(B.legL, -1.25 + sin(t * 8.5) * 0.6, 0, 0.2).rot(B.legR, -1.25 - sin(t * 8.5) * 0.6, 0, -0.2);
    p.rot(B.shinL, 1.25 + cos(t * 8.5) * 0.5).rot(B.shinR, 1.25 - cos(t * 8.5) * 0.5);
    p.rot(B.spine, 0.18 + q * 0.09).rot(B.chest, 0.2 + q * 0.09);
    p.rot(B.head, 0.25 + q * 0.12, q2 * 0.35, 0);
    p.rot(B.armL, -0.75, -0.35, 0.05).rot(B.foreL, -1.35, -0.6, 0);
    p.rot(B.armR, -0.75, 0.35, -0.05).rot(B.foreR, -1.35, 0.6, 0);
    return;
  }
  p.rot(B.spine, bend * 0.55 + q * 0.05, q2 * 0.08, 0);
  p.rot(B.chest, bend * 0.5 + q * 0.06, q2 * 0.06, 0);
  p.rot(B.head, -bend * 0.55 + q * 0.09, q2 * 0.12, q2 * 0.12);
  const point = (): void => {
    // il dito indica in basso, verso il centro del cerchio
    p.rot(B.armR, -1.12 - bend * 0.55 + q * 0.05, 0.12, -0.05).rot(B.foreR, -0.08).rot(B.handR, 0.1);
  };
  const belly = (): void => {
    p.rot(B.armL, -0.55 - bend * 0.2, -0.45, 0.12).rot(B.foreL, -1.35, -0.75, 0);
  };
  switch (style) {
    case 0:
      point();
      p.rot(B.armL, 0.1, 0, 0.32).rot(B.foreL, -0.5);
      break;
    case 1:
      p.rot(B.spine, 0.55 + q * 0.06).rot(B.chest, 0.5 + q * 0.07).rot(B.head, -0.5 + q * 0.1, q2 * 0.2, 0);
      p.rot(B.armL, -1.2, 0, 0.18).rot(B.armR, -1.2, 0, -0.18).rot(B.foreL, 0.0).rot(B.foreR, 0.0);
      break;
    case 2: {
      const sl = max(0, sin(t * f * 0.5));
      belly();
      p.rot(B.armR, -0.25 - sl * 1.5, 0, -0.35).rot(B.foreR, -0.5 - sl * 0.4);
      p.add(B.root, 0, 0, q2 * 0.06);
      break;
    }
    case 4:
      p.rot(B.spine, 0.12 + q * 0.03).rot(B.chest, 0.12 + q * 0.04).rot(B.head, 0.05, 0, q2 * 0.1);
      p.rot(B.armL, -1.25, -0.22, 0.12).rot(B.foreL, -0.75).rot(B.armR, -1.25, 0.22, -0.12).rot(B.foreR, -0.75);
      break;
    default:
      belly();
      point();
  }
  ground(p, rest, max(0, q) * 0.02);
}

export function clapPose(p: Pose, rest: Rest, t: number, seed: number): void {
  p.reset();
  const f = 11 + (seed % 5);
  const c = Math.abs(sin(t * f + seed));
  const q = sin(t * 5.5 + seed);
  idle(p, t + seed);
  p.rot(B.armL, -1.15 + q * 0.12, -0.35 - 0.3 * (1 - c), 0.12).rot(B.foreL, -1.05, -0.45 * (1 - c) - 0.1, 0);
  p.rot(B.armR, -1.15 + q * 0.12, 0.35 + 0.3 * (1 - c), -0.12).rot(B.foreR, -1.05, 0.45 * (1 - c) + 0.1, 0);
  p.scale(B.mouth, 1.4, 3.4 + q, 1);
  p.scale(B.root, 1 - q * 0.02, 1 + q * 0.03, 1 - q * 0.02);
  p.add(B.head, -0.08, 0, q * 0.1);
  ground(p, rest, max(0, sin(t * 7.3 + seed)) * 0.09);
}

/** Al banchino: panino in mano, morso e sospiro di felicità. */
export function eatPose(p: Pose, rest: Rest, t: number, lost: number): void {
  p.reset();
  idle(p, t);
  // un morso ogni tanto, e fra l'uno e l'altro mastica a occhi chiusi
  const m = t < 2.6 ? t : 2.6 + ((t - 2.6) % 3);
  const bite = ease((m - 0.7) / 0.35) * (1 - ease((m - 1.5) / 0.4)) + ease((m - 2.6) / 0.3) * (1 - ease((m - 3.3) / 0.4));
  p.rot(B.armL, -0.95 - bite * 0.28, -0.42, 0.1).rot(B.foreL, -1.35 - bite * 0.42, -0.15, 0);
  p.rot(B.armR, -0.95 - bite * 0.28, 0.42, -0.1).rot(B.foreR, -1.35 - bite * 0.42, 0.15, 0);
  p.rot(B.head, 0.1 + bite * 0.12, 0, sin(t * 1.8) * 0.06);
  p.scale(B.mouth, 1.2, 1.4 + bite * 4 + (1 - bite) * max(0, sin(t * 13)) * 1.3, 1);
  if (bite < 0.2 && t > 1.5) p.scale(B.eyes, 1, 0.2, 1);
  const j = max(0, sin(t * 6)) * 0.05;
  if (lost <= 2) teli(p, lost <= 1 ? VESTE : CAMICIA);
  if (lost >= 5) p.rot(B.legL, 0, 0, -0.12).rot(B.legR, 0, 0, 0.12);
  ground(p, rest, j);
}

/** Gente ferma per strada: vetrine, foto, chiacchiere, gomiti sul parapetto. */
export function comparsaPose(p: Pose, rest: Rest, t: number, posa: string, kind: Kind, seed: number): void {
  const x = { kind, ph: 0, t, still: 1, gawk: 0, eyes: 0, shoulders: 0, feet: 0, vx: 0, sweep: 0, sweepSide: 1, bump: -1, seed };
  const u = t + (seed % 97);
  if (posa === 'cupola') x.gawk = ease((sin(u * 0.45) + 0.55) * 1.5);
  touristPose(p, rest, x);
  switch (posa) {
    case 'foto': {
      // alza il telefono, scatta, controlla com'è venuta
      const su = ease((sin(u * 0.55) + 0.6) * 1.8);
      tmp.copy(p);
      for (const b of [B.armL, B.armR, B.foreL, B.foreR]) tmp.d.fill(0, b * 9, b * 9 + 3);
      tmp.rot(B.armL, -1.35, -0.2, 0.1).rot(B.foreL, -0.7).rot(B.armR, -1.35, 0.2, -0.1).rot(B.foreR, -0.7).rot(B.head, -0.2);
      p.blendBones(tmp, su, [B.armL, B.armR, B.foreL, B.foreR, B.head]);
      break;
    }
    case 'chiacchiera': {
      const parla = max(0, sin(u * 0.8 + (seed & 1) * PI));
      p.add(B.head, sin(u * 3.1) * 0.08 * parla, sin(u * 1.3) * 0.12, 0);
      if (kind !== 'gelato') p.rot(B.armL, -0.55 - 0.45 * parla * sin(u * 4.3) ** 2, 0, 0.3).rot(B.foreL, -1.25 + 0.4 * parla * sin(u * 5.1), -0.3, 0);
      p.scale(B.mouth, 1.1, 1 + 2.6 * parla * Math.abs(sin(u * 8.5)), 1);
      break;
    }
    case 'affacciato':
      p.add(B.hips, 0.14, 0, sin(u * 0.5) * 0.05).add(B.spine, 0.3, 0, 0).add(B.head, -0.28, sin(u * 0.35) * 0.55, 0);
      p.rot(B.armL, -1.1, 0, 0.3).rot(B.foreL, -0.75, -0.75, 0);
      if (kind !== 'gelato') p.rot(B.armR, -1.1, 0, -0.3).rot(B.foreR, -0.75, 0.75, 0);
      p.rot(B.legR, 0.1).rot(B.shinR, 0.35);
      break;
    case 'vetrina':
      p.add(B.spine, 0.12, 0, 0).add(B.head, 0.1 + sin(u * 0.6) * 0.12, sin(u * 0.4) * 0.45, 0);
      break;
    default:
      p.add(B.head, 0, sin(u * 0.5) * 0.7, 0);
  }
  ground(p, rest);
}

/** Il lampredottaio al lavoro: rimesta, assaggia l'aria e saluta col forchettone. k = 1 quando fa festa. */
export function ostePose(p: Pose, rest: Rest, t: number, k: number): void {
  p.reset();
  idle(p, t);
  const giro = t * 4.2;
  p.rot(B.armR, -0.95 + sin(giro) * 0.1, 0.25 + cos(giro) * 0.14, -0.1).rot(B.foreR, -0.75 + cos(giro) * 0.12, 0, 0).rot(B.handR, 0.5);
  p.rot(B.armL, -0.55, 0, 0.35).rot(B.foreL, -1.0, -0.5, 0);
  p.rot(B.head, 0.16, sin(t * 0.7) * 0.5, sin(t * 1.3) * 0.04);
  p.rot(B.chest, 0.08, sin(giro) * 0.05, 0);
  if (k > 0) {
    const q = sin(t * 9);
    tmp.copy(p);
    tmp.d.set([0, 0, 0], B.armR * 9); tmp.d.set([0, 0, 0], B.foreR * 9); tmp.d.set([0, 0, 0], B.armL * 9); tmp.d.set([0, 0, 0], B.foreL * 9); tmp.d.set([0, 0, 0], B.head * 9);
    tmp.rot(B.armR, -2.5 + q * 0.16, 0, -0.35).rot(B.foreR, -0.35 + q * 0.12).rot(B.armL, -2.4 - q * 0.16, 0, 0.35).rot(B.foreL, -0.35 - q * 0.12).rot(B.head, -0.12, 0, q * 0.08);
    p.blendBones(tmp, k, [B.armR, B.foreR, B.armL, B.foreL, B.head]);
    p.scale(B.mouth, 1 + 0.4 * k, 1 + (3 + q) * k, 1);
  }
  ground(p, rest, k * max(0, sin(t * 8)) * 0.06);
}

/** Schermata iniziale: aspetta impaziente, guarda l'orologio, batte il piede e si liscia i baffi. */
export function waitPose(p: Pose, rest: Rest, t: number): void {
  p.reset();
  idle(p, t);
  const cyc = t % 9;
  const watch = ease((cyc - 1) / 0.35) * (1 - ease((cyc - 3) / 0.35));
  const baffo = ease((cyc - 5) / 0.35) * (1 - ease((cyc - 7.2) / 0.35));
  const tap = max(0, sin(t * 9)) * (1 - baffo);
  p.rot(B.legL, 0, 0, 0.1).rot(B.legR, 0, 0, -0.1);
  p.rot(B.footR, -0.35 * tap, -0.25, 0).rot(B.footL, 0, 0.25, 0);
  tmp.copy(p);
  tmp.rot(B.armL, -0.95, -0.55, 0.12).rot(B.foreL, -1.35, -0.75, 0).rot(B.armR, 0.1, 0, -0.55).rot(B.foreR, -1.4, 0.9, 0);
  tmp.rot(B.head, 0.38, 0.22, 0);
  p.blendBones(tmp, watch, [B.armL, B.foreL, B.armR, B.foreR, B.head]);
  tmp.copy(p);
  tmp.rot(B.armR, -1.25, 0.35, -0.18).rot(B.foreR, -2.0 + sin(t * 7) * 0.12, 0.2, 0).rot(B.head, -0.1, -0.12, 0.08 * sin(t * 3.5));
  p.blendBones(tmp, baffo, [B.armR, B.foreR, B.head]);
  if (watch > 0.5) p.scale(B.eyes, 1.1, 1.25, 1);
  if (watch < 0.1 && baffo < 0.1) {
    const h = 0.9;
    tmp.copy(p).rot(B.armL, 0.12, 0, 0.55).rot(B.foreL, -1.45, -0.95, 0).rot(B.armR, 0.12, 0, -0.55).rot(B.foreR, -1.45, 0.95, 0);
    p.blendBones(tmp, h, [B.armL, B.foreL, B.armR, B.foreR]);
  }
  teli(p, VESTE);
  ground(p, rest);
}
