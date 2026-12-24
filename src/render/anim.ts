/**
 * Animazioni procedurali, pensate per corpi da cartone: testa grande, pancia, gambe corte.
 * Ogni funzione scrive o modifica una Pose; l'appoggio dei piedi lo fa rig.ground().
 */
import { B, Pose, ground, type Rest } from './rig';
import type { Kind } from '../game/course';
import type { Aspetto } from './aspetti';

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

/** Gonne lunghe, passi corti. */
const PASSETTI: Gait = { ...WALK, amp: 0.38, knee: 0.55, sway: 0.11 };
const CORSETTA: Gait = { ...RUN, amp: 0.72, knee: 1.25, hop: 0.07, lean: 0.1, squash: 0.05 };
const ANDATURA: Partial<Record<Aspetto, Gait>> = {
  sposa: { ...PASSETTI, amp: 0.5, hop: 0.03 }, beatrice: PASSETTI, dante: PASSETTI, virgilio: PASSETTI, nonna: PASSETTI, caronte: PASSETTI, fantasma: PASSETTI, corridore: CORSETTA,
};
/** quanto stanno più in alto di terra: sul monopattino e sul piedistallo */
const RIALZO: Partial<Record<Aspetto, number>> = { monopattino: 0.12, statua: 0.2, fantasma: 0.1 };

export interface TouristPoseInput {
  /** spinge un masso, o una botte */
  spinge?: boolean;
  /** ha un cane che lo tira: di quanto e da che lato, -1..1 */
  tira?: number;
  kind: Kind;
  /** personaggio speciale: stessi movimenti, altre braccia */
  chi?: Aspetto;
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
  /** 0..1: braccia larghe mentre gira con lo zaino */
  giro?: number;
  /** a braccetto: 1 con chi ha a sinistra (+X), -1 a destra, 0 tutt'e due */
  catena?: number;
  /** in posa per la foto */
  posa?: boolean;
  /** dà la mano a chi ha accanto: 1 = braccio sinistro, -1 = destro */
  mano?: -1 | 1;
  /** la bandiera: -1 = tutta alla sua destra, 0 = sopra la testa, 1 = tutta alla sua sinistra */
  bandiera?: number;
  /** il mimo: 0 = sta copiando, 1 = s'è piantato */
  mimo?: number;
  /** che posto ha nel trenino: 0 è il capotreno */
  vagone?: number;
  /** 0..1: guarda la vetrina, poi alza il telefono e s'inarca all'indietro per farla entrare tutta */
  vetrina?: number;
}

const clampa = (x: number): number => Math.max(-1, Math.min(1, x));
export function touristPose(p: Pose, rest: Rest, i: TouristPoseInput): void {
  p.reset();
  const g = (i.chi && ANDATURA[i.chi]) || WALK;
  gait(p, i.chi === 'corridore' ? i.ph * 1.7 : i.ph, g);
  if (i.still > 0 && i.chi !== 'corridore') {
    tmp.reset();
    idle(tmp, i.t);
    p.blend(tmp, i.still);
  }
  armsFor(p, i);
  if (i.catena !== undefined) {
    // per mano, uno per corsia: braccia larghe che dondolano, teste che ciondolano a tempo e bocche che cantano
    const su = 1.12 + sin(i.t * 4.2) * 0.2;
    if (i.catena >= 0) p.rot(B.armL, -0.12, 0, su).rot(B.foreL, 0, 0, 0.12);
    if (i.catena <= 0) p.rot(B.armR, -0.12, 0, -su).rot(B.foreR, 0, 0, -0.12);
    p.rot(B.head, -0.12, 0, sin(i.t * 4.2 + i.catena) * 0.2);
    p.scale(B.mouth, 1.15, 1.6 + max(0, sin(i.t * 8.4)) * 2.6, 1);
  }
  // la coppia cammina una corsia per uno: si tengono per mano, o ci provano
  if (i.mano === 1) p.rot(B.armL, -0.1, 0, 0.98).rot(B.foreL, 0, 0, 0.1);
  if (i.mano === -1) p.rot(B.armR, -0.1, 0, -0.98).rot(B.foreR, 0, 0, -0.1);
  if (i.tira !== undefined) {
    // il braccio va dove va il cane, lui si pianta dall'altra parte
    const s = i.tira > 0 ? 1 : -1, k = Math.abs(i.tira), [arm, fore] = s > 0 ? [B.armL, B.foreL] : [B.armR, B.foreR];
    p.rot(arm, -1.05 + 0.85 * k, 0, s * (0.12 + 1.15 * k)).rot(fore, -0.35 * (1 - k), 0, 0);
    p.add(B.spine, -0.1, 0, s * 0.2 * k).add(B.head, 0.06, s * 0.35 * k, s * -0.1 * k);
    p.scale(B.mouth, 1.2, 1.4 + k * 1.6, 1);
  }
  if (i.spinge) {
    // mani sul masso, testa bassa e gambe che spingono
    p.rot(B.armL, -1.5, -0.12, 0.12).rot(B.foreL, -0.35).rot(B.armR, -1.5, 0.12, -0.12).rot(B.foreR, -0.35);
    p.add(B.spine, 0.3, 0, 0).add(B.chest, 0.18, sin(i.ph) * 0.14, 0).add(B.head, -0.34, 0, sin(i.ph) * 0.08);
    p.scale(B.mouth, 1.5, 1.7 + max(0, sin(i.t * 6)) * 1.4, 1);
  }
  if (i.bandiera !== undefined) {
    // tutt'e due le mani sull'asta: di lato le braccia si stendono, al centro vanno sopra la testa
    const b = i.bandiera, k = Math.abs(b), su = 1 - k;
    p.rot(B.armL, -1.35 - su * 1.25, b * 0.5, 0.05 + b * 0.35).rot(B.foreL, -0.75 + su * 0.35, -0.35, 0);
    p.rot(B.armR, -1.35 - su * 1.25, b * 0.5, -0.05 + b * 0.35).rot(B.foreR, -0.75 + su * 0.35, 0.35, 0);
    p.rot(B.chest, -0.06, b * 0.42, -b * 0.16).rot(B.spine, -0.04, b * 0.2, -b * 0.1).rot(B.head, -0.05 - su * 0.25, b * 0.3, b * 0.1);
    p.scale(B.mouth, 1.35, 1.3 + su * 1.9, 1);
  }
  if (i.mimo !== undefined) {
    // copia: tasta un muro che un c'è, a palme aperte. Quando si pianta, allarga le mani e strabuzza gli occhi.
    const f = i.mimo, a = sin(i.t * 7), v = clampa(i.vx * 0.5);
    p.rot(B.armL, -1.15 - a * 0.22 * (1 - f), 0, 0.42 + f * 0.25).rot(B.foreL, -1.15 + a * 0.2 * (1 - f) + f * 0.2, 0.1, 0).rot(B.handL, -0.7);
    p.rot(B.armR, -1.15 + a * 0.22 * (1 - f), 0, -0.42 - f * 0.25).rot(B.foreR, -1.15 - a * 0.2 * (1 - f) + f * 0.2, -0.1, 0).rot(B.handR, -0.7);
    p.add(B.head, -0.04, v * 0.3, sin(i.t * 3.5) * 0.14 * (1 - f)).add(B.chest, 0, 0, -v * 0.14);
    p.scale(B.mouth, 1.1 + f * 0.3, 1.1 + f * 2.2, 1).scale(B.eyes, 1 + f * 0.14, 1 + f * 0.3, 1);
    p.move(B.brows, 0, 0.018 + f * 0.022, 0);
  }
  if (i.vagone !== undefined) {
    // mani sulle spalle di chi è davanti, e un calcetto di qua e uno di là; il capotreno tira il fischio
    const c = sin(i.t * 7.4 - i.vagone * 0.55), giu = max(0, c);
    if (i.vagone) p.rot(B.armL, -1.38, 0, 0.06).rot(B.foreL, -0.14).rot(B.armR, -1.38, 0, -0.06).rot(B.foreR, -0.14);
    else p.rot(B.armR, -2.75 + giu * 0.4, 0, -0.18).rot(B.foreR, -0.35 - giu * 0.9, 0, 0).rot(B.armL, 0.05 + c * 0.5, 0, 0.3).rot(B.foreL, -1.45, 0, 0);
    p.add(B.head, -0.08, 0, c * 0.2).add(B.spine, 0, 0, c * 0.12).add(B.hips, 0, 0, -c * 0.1);
    p.scale(B.mouth, 1.35, 1.5 + max(0, sin(i.t * 7.4)) * 2.3, 1);
  }
  if (i.posa && i.chi !== 'statua') {
    // sorriso tirato e braccia al cielo, o mano sul fianco e ditino
    const s = i.seed & 1 ? 1 : -1, su = i.seed & 2, b = sin(i.t * 3) * 0.06;
    if (su) p.rot(B.armL, -0.1, 0, 2.55 + b).rot(B.foreL, 0, 0, 0.2).rot(B.armR, -0.1, 0, -2.55 - b).rot(B.foreR, 0, 0, -0.2);
    else {
      p.rot(s > 0 ? B.armL : B.armR, 0.15, 0, s * 0.95).rot(s > 0 ? B.foreL : B.foreR, -0.5, 0, -s * 1.75);
      p.rot(s > 0 ? B.armR : B.armL, -1.9, 0, -s * 0.6).rot(s > 0 ? B.foreR : B.foreL, -1.1, 0, 0);
    }
    p.rot(B.head, -0.08, 0, s * 0.22);
    p.rot(B.hips, 0, s * 0.25, s * 0.07);
    p.scale(B.mouth, 1.7, 1.5, 1);
  }
  if (i.vetrina !== undefined) {
    const k = i.vetrina;
    tmp.copy(p).rot(B.armL, -1.45, -0.2, 0.1).rot(B.foreL, -0.65).rot(B.armR, -1.45, 0.2, -0.1).rot(B.foreR, -0.65);
    p.blendBones(tmp, k, [B.armL, B.armR, B.foreL, B.foreR]);
    p.add(B.spine, 0.14 - 0.42 * k, 0, 0).add(B.head, 0.12 - 0.1 * k + sin(i.t * 0.9 + i.seed) * 0.1 * (1 - k), sin(i.t * 0.6 + i.seed) * 0.4 * (1 - k), 0);
  }
  if (i.giro) {
    tmp.copy(p).rot(B.armL, 0, 0, 1.42).rot(B.foreL, -0.1).rot(B.armR, 0, 0, -1.42).rot(B.foreR, -0.1).rot(B.head, -0.1, 0, 0);
    p.blendBones(tmp, i.giro, [B.armL, B.foreL, B.armR, B.foreR, B.head]);
    p.scale(B.mouth, 1.2, 1 + 3 * i.giro, 1);
  }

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
  ground(p, rest, g.hop * Math.abs(sin(i.ph)) * (1 - i.still) + ((i.chi && RIALZO[i.chi]) || 0));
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

/** Il mestiere dei personaggi speciali. Ritorna falso per chi muove le braccia come il tipo di turista che lo porta. */
function mestiere(p: Pose, i: TouristPoseInput, chi: Aspetto): boolean {
  const { ph, t } = i, s = sin(ph);
  switch (chi) {
    case 'diavolo': {
      // il forcone nella destra, e con la sinistra fa largo
      const q = sin(t * 3.3);
      p.rot(B.armR, -0.95 + q * 0.06, 0.1, -0.42).rot(B.foreR, -1.1, 0, 0).rot(B.prop, 2.05 - q * 0.06, 0, 0.4);
      if (i.kind !== 'selfie') p.rot(B.armL, -1.9, 0, 0.7).rot(B.foreL, -0.5 + q * 0.35, 0, 0);
      p.add(B.head, -0.06, sin(t * 1.1) * 0.3, 0);
      p.scale(B.mouth, 1.7, 1.3 + max(0, q) * 1.8, 1);
      return true;
    }
    case 'caronte': {
      // rema anche a terra: una mano in alto e una in basso
      p.rot(B.armR, -1.35 + s * 0.3, 0.1, -0.25).rot(B.foreR, -0.75, 0, 0).rot(B.prop, 2.1 - s * 0.3, 0, 0.12);
      p.rot(B.armL, -0.8 + s * 0.3, -0.5, 0.1).rot(B.foreL, -0.9, -0.3, 0);
      p.add(B.spine, 0.08, s * 0.12, 0).add(B.head, 0.02, sin(t * 0.8) * 0.3, 0);
      p.scale(B.mouth, 1.2, 1.4 + max(0, sin(t * 7)) * 2, 1);
      return true;
    }
    case 'fantasma': {
      const q = sin(t * 2.6) * 0.14;
      p.rot(B.armL, -1.5 + q, 0, 0.3).rot(B.foreL, -0.25, 0, 0).rot(B.armR, -1.5 - q, 0, -0.3).rot(B.foreR, -0.25, 0, 0);
      p.add(B.head, 0, sin(t * 0.9) * 0.4, sin(t * 1.7) * 0.12);
      return true;
    }
    case 'laureato': {
      // brinda a sé stesso: la bottiglia resta dritta qualunque cosa faccia il braccio
      const su = sin(t * 3.1) * 0.12;
      p.rot(B.armR, -2.25 + su, 0, -0.28).rot(B.foreR, -0.55, 0, 0).rot(B.prop, 2.65 - su, 0, 0.1);
      p.rot(B.armL, 0.12, 0, 0.26).rot(B.foreL, -1.15, -0.5, 0).rot(B.prop2, 1.0, 0, 0);
      p.add(B.head, -0.14, sin(t * 1.2) * 0.25, sin(t * 3.1) * 0.08);
      p.scale(B.mouth, 1.25, 1.5 + max(0, sin(t * 8.5)) * 2.6, 1);
      return true;
    }
    case 'vigile': {
      // una mano ferma tutti, l'altra fa circolare
      const q = sin(t * 5.2);
      p.rot(B.armR, -2.95, 0, -0.12).rot(B.foreR, -0.1);
      p.rot(B.armL, -1.05, -0.15, 0.3).rot(B.foreL, -0.75 + q * 0.6, -0.35, 0);
      p.add(B.head, -0.05, sin(t * 1.6) * 0.5, 0).add(B.spine, -0.07, 0, 0);
      p.scale(B.mouth, 0.6, 1.4 + max(0, q) * 0.8, 1);
      return true;
    }
    case 'cameriere': {
      const q = sin(t * 2.3) * 0.05;
      p.rot(B.armR, -2.5 + q, 0, -0.34).rot(B.foreR, -0.62, 0, 0).rot(B.prop, 3.12 - q, 0, -0.32 + sin(ph) * 0.07);
      p.rot(B.armL, -0.3, 0, 0.2).rot(B.foreL, -1.45, -0.55, 0);
      p.add(B.head, -0.1, sin(t * 0.9) * 0.2, 0).add(B.spine, -0.06, 0, 0);
      return true;
    }
    case 'tamburino': {
      const l = max(0, sin(t * 12.5)), r = max(0, -sin(t * 12.5));
      p.rot(B.armL, -0.42, 0, 0.3).rot(B.foreL, -0.95 - l * 0.42, -0.42, 0).rot(B.prop2, 1.62 - l * 0.3, 0.1, 0);
      p.rot(B.armR, -0.42, 0, -0.3).rot(B.foreR, -0.95 - r * 0.42, 0.42, 0).rot(B.prop, 1.62 - r * 0.3, -0.1, 0);
      p.add(B.head, -0.08 + (l + r) * 0.07, sin(t * 0.8) * 0.2, 0).add(B.spine, -0.08, 0, 0);
      return true;
    }
    case 'bagnante': {
      // le mani tengono su il salvagente, e con le pinne si alzano le ginocchia
      p.rot(B.armL, -0.22, 0, 0.62).rot(B.foreL, -0.72, -0.2, -0.38).rot(B.armR, -0.22, 0, -0.62).rot(B.foreR, -0.72, 0.2, 0.38);
      if (i.still < 0.5) p.add(B.legL, -0.42 * max(0, cos(ph))).add(B.shinL, 0.5 * max(0, cos(ph))).add(B.legR, -0.42 * max(0, -cos(ph))).add(B.shinR, 0.5 * max(0, -cos(ph)));
      p.add(B.head, -0.04, sin(t * 0.7) * 0.6, 0).add(B.root, 0, 0, s * 0.06);
      return true;
    }
    case 'corridore': {
      const c = sin(ph * 1.7);
      p.rot(B.armL, c * 0.85, 0, 0.2).rot(B.foreL, -1.75, -0.2, 0).rot(B.armR, -c * 0.85, 0, -0.2).rot(B.foreR, -1.75, 0.2, 0);
      p.scale(B.mouth, 0.7, 1.6 + max(0, sin(t * 6)) * 2.2, 1);
      return true;
    }
    case 'monopattino': {
      // un piede sulla pedana, l'altro ogni tanto dà la spinta
      const u = (t * 0.55) % 1, spinta = u < 0.4 && i.still < 0.5 ? sin((u / 0.4) * PI) : 0;
      p.rot(B.hips, 0.05, 0, 0).rot(B.spine, 0.1, 0, sin(t * 1.9) * 0.05).rot(B.chest, 0.04).rot(B.root, 0, 0, sin(t * 1.9) * 0.04);
      p.rot(B.legL, -0.22 - spinta * 0.18, 0, -0.1).rot(B.shinL, 0.3 + spinta * 0.35).rot(B.footL, -0.08 - spinta * 0.17);
      p.rot(B.legR, 0.12 + spinta * 0.55, 0, 0.1 - spinta * 0.3).rot(B.shinR, 0.16 + spinta * 0.3).rot(B.footR, -0.28 + spinta * 0.2);
      p.rot(B.armL, -0.52, 0, 0.1).rot(B.foreL, -0.98, 0, 0).rot(B.armR, -0.52, 0, -0.1).rot(B.foreR, -0.98, 0, 0);
      p.add(B.head, 0, sin(t * 0.9) * 0.3, 0);
      return true;
    }
    case 'nonna':
      // il carrellino dietro, la borsetta al braccio
      p.rot(B.armR, 0.62, 0, -0.22).rot(B.foreR, -0.05);
      p.rot(B.armL, -0.35, 0, 0.2).rot(B.foreL, -1.45, -0.35, 0).rot(B.prop2, 1.62, 0.3, s * 0.12);
      p.add(B.spine, 0.2, 0, 0).add(B.head, -0.14, sin(t * 1.1) * 0.3, 0);
      return true;
    case 'fisarmonica': {
      const q = sin(t * 2.7);
      p.rot(B.armL, -0.6, 0, 0.3 + q * 0.16).rot(B.foreL, -1.0, -0.5 + q * 0.3, 0).rot(B.prop2, 1.6, 0.25 - q * 0.1, 0);
      p.rot(B.armR, -0.6, 0, -0.3 - q * 0.16).rot(B.foreR, -1.0, 0.5 - q * 0.3, 0).rot(B.prop, 1.6, -0.25 + q * 0.1, 0);
      p.add(B.spine, -0.08, 0, q * 0.05).add(B.head, -0.05, 0, sin(t * 1.35) * 0.24);
      p.scale(B.mouth, 1.2, 1.2 + max(0, sin(t * 5.4)) * 2.4, 1);
      return true;
    }
    case 'statua': {
      // fermo come il marmo: si muovono solo gli occhi, e ogni tanto una palpebra
      const occhi = p.d[B.eyes * 9 + 3];
      p.reset();
      p.d[B.eyes * 9 + 3] = occhi + sin(t * 0.7) * 0.022;
      if ((t * 0.31) % 1 < 0.035) p.scale(B.eyes, 1, 0.1, 1);
      p.rot(B.armR, -2.35, 0, -0.5).rot(B.foreR, -0.5, 0, 0.25).rot(B.armL, 0.2, 0, 0.5).rot(B.foreL, -1.1, -0.9, 0);
      p.rot(B.head, -0.16, -0.35, 0.05).rot(B.chest, 0, 0.12, 0.05).rot(B.hips, 0, -0.1, -0.06).rot(B.legL, -0.12, 0, 0.1).rot(B.shinL, 0.2).rot(B.footL, -0.08);
      return true;
    }
    default:
      return false;
  }
}

/** Cosa fanno le mani: è qui che ogni turista diventa riconoscibile. */
function armsFor(p: Pose, i: TouristPoseInput): void {
  if (i.chi && mestiere(p, i, i.chi)) return;
  tipo(p, i);
  // il bouquet e il telefono si tengono anche a braccetto
  if (i.chi === 'sposa') {
    p.rot(B.armR, -0.75, 0.15, -0.12).rot(B.foreR, -1.25, 0.15, 0).rot(B.prop, 1.75, 0, 0);
    if (i.kind !== 'innamorata') p.rot(B.armL, -0.25, 0, 0.4).rot(B.foreL, -0.55, 0, 0);
  } else if (i.chi === 'beatrice') {
    p.rot(B.armR, -0.62, 0.1, -0.12).rot(B.foreR, -1.4, 0.25, 0).rot(B.prop, 1.2, 0, 0);
    p.add(B.head, 0.3, -0.12, 0);
  }
}
function tipo(p: Pose, i: TouristPoseInput): void {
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
    case 'calciante': {
      // braccia al cielo che sventolano e gambe larghe: di qui un si passa
      const q = sin(t * 7.5);
      p.rot(B.armL, -0.1, 0, 2.5 + q * 0.26).rot(B.foreL, 0, 0, 0.35 - q * 0.35);
      p.rot(B.armR, -0.1, 0, -2.5 + q * 0.26).rot(B.foreR, 0, 0, -0.35 - q * 0.35);
      p.add(B.legL, 0, 0, 0.2).add(B.legR, 0, 0, -0.2).add(B.shinL, 0, 0, -0.1).add(B.shinR, 0, 0, 0.1);
      // quando corre a tappare una porta ci si butta di traverso
      p.add(B.root, 0, 0, sin(t * 3.75) * 0.07 - Math.max(-0.42, Math.min(0.42, i.vx * 0.13)));
      p.scale(B.mouth, 1.3, 2 + max(0, sin(t * 9)) * 2, 1);
      break;
    }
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

// ------------------------------------------------------------------ protagonista

export interface HeroPoseInput {
  ph: number;
  t: number;
  /** vestiti persi: 0..6 */
  lost: number;
  vx: number;
  /** secondi dall'ultimo urto, o -1 */
  bump: number;
  bumpSide: number;
}

/** vestiti persi quando addosso restano solo le mutande */
export const IN_MUTANDE = 5;
export function heroPose(p: Pose, rest: Rest, i: HeroPoseInput): void {
  p.reset();
  const n = i.lost;
  const g: Gait = { ...RUN };
  // la camminata è sempre la stessa, anche a petto nudo; cambia solo quando restano le mutande
  if (n >= IN_MUTANDE) { g.pinch = 0.2; g.amp = 0.66; g.knee = 1.35; g.tip = 0.28; g.sway = 0.17; g.lean = 0.2; g.hop = 0.1; }
  gait(p, i.ph, g);

  if (n >= IN_MUTANDE) {
    // le mani dietro, a coprirsi il sedere: busto e fianchi si muovono insieme, così restano dove devono
    p.rot(B.spine, g.lean * 0.5 + 0.2).rot(B.chest, g.lean * 0.4);
    for (const [k, arm, fore, hand] of [[1, B.armL, B.foreL, B.handL], [-1, B.armR, B.foreR, B.handR]] as const) {
      p.rot(arm, 0.477, k * -0.028, k * 0.255).rot(fore, -0.389, k * 0.309, k * -1.12);
      p.scale(arm, 1, 1.3, 1).scale(fore, 1, 1.555, 1).scale(hand, 1.55, 0.72, 0.9);
    }
    p.add(B.head, -0.05, sin(i.t * 6.5) * 0.5, 0);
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
  } else if (n >= 3) {
    p.scale(B.mouth, 0.9, 1.6 + 0.5 * sin(i.t * 7), 1);
  }
  ground(p, rest, g.hop * sin(i.ph) ** 2);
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
  // occhi sbarrati
  const giu = ease((t - 0.06) / 0.22);
  p.scale(B.eyes, 1 + 0.3 * giu, 1 + 0.45 * giu, 1);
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

/** `gioia` da 0 a 1: applausi composti, poi salti, poi braccia al cielo */
export function clapPose(p: Pose, rest: Rest, t: number, seed: number, gioia = 0): void {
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
  if (gioia > 0.6 && (seed * 7) % 10 < gioia * 6) {
    // ola: braccia in alto che sventolano
    p.rot(B.armL, -2.75, -0.35 + q * 0.2, 0.3 + q * 0.25).rot(B.foreL, -0.3, 0, 0);
    p.rot(B.armR, -2.75, 0.35 + q * 0.2, -0.3 + q * 0.25).rot(B.foreR, -0.3, 0, 0);
  }
  ground(p, rest, max(0, sin(t * 7.3 + seed)) * (0.06 + 0.24 * gioia * gioia));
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
  if (lost >= 5) p.rot(B.legL, 0, 0, -0.12).rot(B.legR, 0, 0, 0.12);
  ground(p, rest, j);
}

/** Gente ferma per strada: vetrine, foto, chiacchiere, gomiti sul parapetto. */
export function comparsaPose(p: Pose, rest: Rest, t: number, posa: string, kind: Kind, seed: number, chi?: Aspetto): void {
  const x = { kind, chi, ph: 0, t, still: 1, gawk: 0, eyes: 0, shoulders: 0, feet: 0, vx: 0, sweep: 0, sweepSide: 1, bump: -1, seed };
  const u = t + (seed % 97);
  if (posa === 'cupola') x.gawk = ease((sin(u * 0.45) + 0.55) * 1.5);
  touristPose(p, rest, x);
  // chi fa il suo mestiere lo fa e basta
  if (posa === 'mestiere') return;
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

/** Schermata iniziale: aspetta impaziente, guarda l'orologio, batte il piede e si gratta il mento. */
export function waitPose(p: Pose, rest: Rest, t: number): void {
  p.reset();
  idle(p, t);
  const cyc = t % 9;
  const watch = ease((cyc - 1) / 0.35) * (1 - ease((cyc - 3) / 0.35));
  const mento = ease((cyc - 5) / 0.35) * (1 - ease((cyc - 7.2) / 0.35));
  const tap = max(0, sin(t * 9)) * (1 - mento);
  p.rot(B.legL, 0, 0, 0.1).rot(B.legR, 0, 0, -0.1);
  p.rot(B.footR, -0.35 * tap, -0.25, 0).rot(B.footL, 0, 0.25, 0);
  tmp.copy(p);
  tmp.rot(B.armL, -0.95, -0.55, 0.12).rot(B.foreL, -1.35, -0.75, 0).rot(B.armR, 0.1, 0, -0.55).rot(B.foreR, -1.4, 0.9, 0);
  tmp.rot(B.head, 0.38, 0.22, 0);
  p.blendBones(tmp, watch, [B.armL, B.foreL, B.armR, B.foreR, B.head]);
  tmp.copy(p);
  tmp.rot(B.armR, -1.25, 0.35, -0.18).rot(B.foreR, -2.0 + sin(t * 7) * 0.12, 0.2, 0).rot(B.head, -0.1, -0.12, 0.08 * sin(t * 3.5));
  p.blendBones(tmp, mento, [B.armR, B.foreR, B.head]);
  if (watch > 0.5) p.scale(B.eyes, 1.1, 1.25, 1);
  if (watch < 0.1 && mento < 0.1) {
    const h = 0.9;
    tmp.copy(p).rot(B.armL, 0.12, 0, 0.55).rot(B.foreL, -1.45, -0.95, 0).rot(B.armR, 0.12, 0, -0.55).rot(B.foreR, -1.45, 0.95, 0);
    p.blendBones(tmp, h, [B.armL, B.foreL, B.armR, B.foreR]);
  }
  ground(p, rest);
}
