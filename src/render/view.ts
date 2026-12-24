/**
 * Mette in scena la simulazione: turisti, protagonista, vestiti, segni a terra.
 * Legge lo stato della Sim e non lo modifica mai.
 */
import * as THREE from 'three';
import { CORSIA, GARMENTS, LANE_HALF, LEVELS, PLAYER, type Garment } from '../game/levels';
import { CANE_AVANTI, KINDS, MASSO_AVANTI, MIMO, bandieraAmount, caneAmount, giroAmount, sweepAmount, touristS, touristX, TROLLEY_BACK, VETRINA_X, TROLLEY_LAG, type Course, type Fuoco, type Kind, type TouristDef } from '../game/course';
import { Rng, clamp, lerp } from '../game/rng';
import type { Premio, Sim, Tourist } from '../game/sim';
import { BoneStore, CharMaterials, CharMesh, MAX_ROWS, PAL, SLOT, type Finezza } from './charMaterial';
import { B, NB, Pose, lastBonePoint, lastBonePos, solve } from './rig';
import {
  clapPose, comparsaPose, ease, eatPose, frozenPose, heroPose, idle, IN_MUTANDE, laughPose, ostePose, touristPose, waitPose, type LaughStyle,
} from './anim';
import { ASPETTI, DANNATI, assegna, numero, type Aspetto, type Figura } from './aspetti';
import { dressFilo, dressHero, dressInferno, dressOste, dressTourist } from './cast';
import { frameAt, toWorld, cameraYaw, SWAP_S, type Frame, type WorldId } from './path';
import { FILO, type CastAssets, type PropId } from './assets';
import type { City } from './cityApi';
import { Fiorini } from './fiorini';
import { Marks } from './marks';
import { Ostacoli } from './ostacoli';
import { DisegnoCorsie } from './corsie';
import { Censor, FX, Particles } from './fx';
import { scarto, type GameCamera } from './camera';
import { calpestabile, creaComparse, scalino } from './comparse';
import { alBanchino, arrivo } from './arrivo';

const HERO = 0;
const OSTE = 11;
/** tavolozza di massi e spuntoni di ghiaccio */
const INFERNO = 12;
const STRIDE = 1.25;
/** chi cuoce, dietro al banco (misure del Lungarno, si veda arrivo.ts) */
const BANCO = { x: 27.75, z: 11.15 };
/** posti di chi applaude: (verso destra, verso il fondo) visti dalla camera della vittoria */
const PLATEA: readonly [number, number][] = [
  [1.15, 0.7], [-2.35, 0.75], [1.95, 0.1], [1.55, 1.95], [2.5, 1.2], [-2.05, -0.35], [2.2, 2.95], [3.05, 0.1], [3.4, 1.95], [-2.85, -0.45],
  [3.15, 3.2], [4.1, 0.9], [4.05, 2.9], [2.9, 4.2], [4.9, 1.9], [4.0, 4.3],
];

interface Actor {
  row: number;
  size: number;
  ph: number;
  t: number;
  still: number;
  gawk: number;
  bump: number;
  lastX: number;
  vx: number;
  seen: number;
  sun: number;
  /** la posa è già stata calcolata almeno una volta */
  fatto: boolean;
  /** 0..1: in fondo alla via nessuno compare di colpo, si cresce in un secondo */
  cresce: number;
}
/** secondi per comparire in fondo alla via, e metri oltre i quali chi è di troppo se ne va subito */
const COMPARE = 1.1, LARGO = 42;

/** Persona ferma nella scena di sconfitta o vittoria. */
interface Extra {
  kind: Kind;
  chi?: Aspetto;
  row: number;
  size: number;
  /** da dove parte e dove arriva (mondo) */
  x0: number; z0: number;
  x1: number; z1: number;
  delay: number;
  style: LaughStyle;
  seed: number;
  yaw: number;
  flash: number;
  nextFlash: number;
  garment: Garment | null;
  sun: number;
  still: boolean;
}

interface Cloth {
  g: Garment;
  row: number;
  mode: 'worn' | 'fly' | 'head' | 'back' | 'gone';
  t: number;
  from: THREE.Vector3;
  owner: number;
  /** l'ha preso una fiammata */
  brucia?: boolean;
  spin: THREE.Vector3;
  pos: THREE.Vector3;
}

export type SceneMode = 'run' | 'lost' | 'won' | 'title';

const v3 = new THREE.Vector3();
const p3 = { x: 0, y: 0, z: 0 };
const vede = new THREE.Vector3();
const q4 = new THREE.Quaternion();
const m4 = new THREE.Matrix4();
const e3 = new THREE.Euler();
const one = new THREE.Vector3(1, 1, 1);
const ROTOLA = new THREE.Quaternion(), BRUCIA = new THREE.Vector3();
const big = new THREE.Vector3(1.15, 1.15, 1.15);
/** distanza fra le mollette e il centro del vestito steso */
const APPESO: Record<Garment, number> = { sciarpa: 0.04, giacca: 0.2, camicia: 0.23, scarpe: 0.05, pantaloni: 0.24, mutande: 0.08 };
/** da che altezza parte ogni vestito quando vola via */
const PARTE: Record<Garment, number> = { sciarpa: 1.2, giacca: 0.95, camicia: 0.95, scarpe: 0.15, pantaloni: 0.5, mutande: 0.62 };

const ORO = [0xffd23f, 0xffb81c, 0xfff3b0], FESTOSI = [0xffb81c, 0x8b3fd1, 0xd6281f, 0xffffff, 0x3aa17e], FUOCHI = [0xffb81c, 0xff5964, 0xb05cff, 0x4fd1ff, 0x5fe08a];
const p3dSu = new THREE.Vector3(), p3dDx = new THREE.Vector3();

export class GameView {
  readonly scene = new THREE.Scene();
  readonly store = new BoneStore();
  readonly mats = new CharMaterials(this.store);
  readonly marks = new Marks();
  readonly corsie = new DisegnoCorsie();
  private fiorini = new Fiorini();
  readonly fx = new Particles();
  readonly censor = new Censor();
  /** una per ogni tipo di turista e per ogni personaggio speciale */
  private figure = {} as Record<Figura, CharMesh>;
  /** tutta la gente lontanissima e tutte le ombre: una sagoma per i turisti, una per gli speciali */
  private folla: [CharMesh, CharMesh];
  /** chi è chi in questa partita: numero del turista -> personaggio speciale */
  private aspetti = new Map<number, Aspetto>();
  /** chi è, a vederlo: il personaggio speciale di cui è vestito, o il suo tipo */
  chi(d: TouristDef): Figura { return d.statua ? 'statua' : this.aspetti.get(d.id) ?? d.kind; }
  private heroBody: CharMesh;
  private heroPeli: CharMesh;
  private heroParts = {} as Record<Garment, CharMesh>;
  private props = {} as Record<PropId, CharMesh>;
  /** piccioni, tombini, cani e botti */
  readonly ostacoli: Ostacoli;
  private oste: CharMesh;
  private osteRest;
  private fly = {} as Record<Garment, CharMesh>;
  private actors = new Map<number, Actor>();
  private free: number[] = [];
  private extras: Extra[] = [];
  /** chi non entra nel cerchio: resta impietrito dov'era finché la camera non lo perde di vista */
  private resto: { kind: Kind; chi?: Aspetto; row: number; x: number; z: number; sun: number; terra: number }[] = [];
  private cloths: Cloth[] = [];
  private pose = new Pose();
  private heroPh = 0;
  /** velocità di lato lisciata: serve solo a inclinare il corpo, e a ogni tremolio del dito quella vera salta */
  private vxLiscia = 0;
  /** a che distanza dalla mezzeria è disegnato il protagonista */
  heroX = 0;
  private bump = -1;
  private bumpSide = 1;
  private palDirty = true;
  private stamp = 0;
  /** posizione del protagonista nel mondo, aggiornata a ogni fotogramma */
  readonly hero = new THREE.Vector3();
  heroYaw = 0;
  readonly headTop = new THREE.Vector3();
  /** quanto si allunga il preavviso dei segni a terra (più di 1 solo sul telefono) */
  preavviso = 1;
  mode: SceneMode = 'run';
  modeT = 0;
  shadows = true;
  /** quante comparse di città si vedono, 0..1: lo decide la qualità automatica */
  vita = 1;
  /** fin dove (m) i personaggi sono rifiniti, e oltre quanto ne resta solo la sagoma */
  vicino = 15;
  lontano = 34;
  /** numero massimo di persone nelle scene finali */
  crowdMax = 20;
  onFlash: (() => void) | null = null;
  /** si è aperta la terra: fuoco o ghiaccio, e da che parte */
  onFuoco: ((ghiaccio: boolean, lato: number) => void) | null = null;
  private accesi = new Set<number>();
  onStep: ((foot: number, bare: boolean) => void) | null = null;
  private frame: Frame = { world: 'servi', x: 0, z: 0, yaw: 0 };
  private litFor: WorldId | null = null;
  /** la scena in cui si è adesso */
  get mondo(): WorldId { return this.frame.world; }
  private heroRest;
  private rests;
  private laundryRow = 0;
  private comparse = creaComparse();
  private fermi = new Map<number, { row: number; size: number; sun: number; fatto: boolean; cresce: number }>();
  private propRows = new Map<number, number>();

  constructor(cast: CastAssets, private city: City) {
    const s = this.scene;
    s.add(city.group);
    // i personaggi si muovono con le ossa, non con la scena: inutile ricalcolarne le posizioni a ogni fotogramma
    const attori = new THREE.Group();
    attori.updateMatrixWorld = (): void => {};
    s.add(attori);
    for (const k of [...KINDS, ...ASPETTI]) {
      const m = new CharMesh(cast.tourists[k].geo, this.mats, 30, cast.tourists[k].lontano);
      this.figure[k] = m;
      attori.add(m.group);
    }
    this.folla = [new CharMesh(cast.sagoma, this.mats, MAX_ROWS), new CharMesh(cast.sagomaSpeciali, this.mats, MAX_ROWS)];
    attori.add(this.folla[0].group, this.folla[1].group);
    this.rests = cast.tourists;
    this.heroRest = cast.hero.rest;
    this.heroBody = new CharMesh(cast.hero.body, this.mats, 1, cast.heroOmbra.body);
    this.heroPeli = new CharMesh(cast.hero.peli, this.mats, 1);
    attori.add(this.heroBody.group, this.heroPeli.group);
    for (const g of GARMENTS) {
      const m = new CharMesh(cast.hero.parts[g], this.mats, 1, cast.heroOmbra.parts[g]);
      this.heroParts[g] = m;
      attori.add(m.group);
      const f = new CharMesh(cast.flying[g], this.mats, 2);
      this.fly[g] = f;
      attori.add(f.group);
    }
    for (const id in cast.props) {
      const m = new CharMesh(cast.props[id as PropId]!, this.mats, 16);
      this.props[id as PropId] = m;
      attori.add(m.group);
    }
    this.ostacoli = new Ostacoli(this.store, this.mats, this.free, attori, (x, z) => this.city.sunAt(this.frame.world, x, z));
    this.oste = new CharMesh(cast.oste.geo, this.mats, 1);
    this.osteRest = cast.oste.rest;
    attori.add(this.oste.group);
    s.add(this.corsie.mesh, this.marks.mesh, this.fiorini.mesh, this.fx.mesh, this.censor.mesh);
    dressHero(this.store, HERO);
    dressOste(this.store, OSTE);
    dressFilo(this.store, 8);
    dressInferno(this.store, INFERNO);
    this.reset();
  }

  reset(worn: number = GARMENTS.length, corso?: Course): void {
    this.actors.clear();
    this.propRows.clear();
    this.kindOf.clear();
    this.aspetti = corso ? assegna(corso) : new Map();
    // chi sta alla vetrina per finta lascia il posto a chi poi fa il passo indietro davvero
    this.scansate.clear();
    const f: Frame = { world: 'servi', x: 0, z: 0, yaw: 0 };
    for (const w of corso?.waves ?? []) for (const t of w.tourists) if (t.vetrina) {
      const p = toWorld(frameAt(t.sc, f), t.vetrina * VETRINA_X);
      this.comparse.forEach((c, i) => { if (c.luogo === f.world && Math.hypot(c.x - p.x, c.z - p.z) < 0.95) this.scansate.add(i); });
    }
    this.accesi.clear();
    this.fermi.clear();
    this.passati.clear();
    this.extras.length = 0;
    this.resto.length = 0;
    this.free.length = 0;
    for (let r = MAX_ROWS - 1; r >= 14; r--) this.free.push(r);
    this.ostacoli.reset();
    this.cloths = GARMENTS.map((g, i) => ({
      g, row: 1 + i, mode: i < GARMENTS.length - worn ? 'gone' : 'worn', t: 0,
      from: new THREE.Vector3(), owner: -1, spin: new THREE.Vector3(), pos: new THREE.Vector3(),
    }));
    for (let r = 1; r <= 7; r++) dressHero(this.store, r);
    this.laundryRow = 7;
    this.palDirty = true;
    this.mode = 'run';
    this.modeT = 0;
    this.bump = -1;
    this.vxLiscia = 0;
    this.censor.hide();
    this.corsie.reset();
    // chi riparte nel mezzo di un lampo se lo porterebbe dietro per tutta la partita
    this.flash = 0;
    this.ultimoLampo = -9;
    this.fx.clear();
  }

  private actor(def: TouristDef): Actor | null {
    let a = this.actors.get(def.id);
    if (!a) {
      const row = this.free.pop();
      if (row === undefined) return null;
      const size = dressTourist(this.store, row, def.kind, def.seed, this.aspetti.get(def.id));
      this.palDirty = true;
      const r = new Rng(def.seed ^ 77);
      a = { row, size, ph: r.range(0, 6.28), t: r.range(0, 20), still: 0, gawk: 0, bump: -1, lastX: def.x, vx: 0, seen: 0, sun: 1, fatto: false, cresce: this.modeT < 0.2 ? 1 : 0 };
      this.actors.set(def.id, a);
      this.kindOf.set(def.id, def.kind);
    }
    return a;
  }

  // ---------------------------------------------------------------- eventi

  onHit(q: Tourist, g: Garment, side: number): void {
    const cosa = !!q.def.cosa, fuoco = !!q.def.fuoco || cosa, a = fuoco ? null : this.actor(q.def);
    if (a) a.bump = 0;
    this.bump = 0;
    this.bumpSide = side;
    const c = this.cloths.find((k) => k.g === g)!;
    c.mode = 'fly';
    c.t = 0;
    c.owner = fuoco ? -1 : q.def.id;
    c.brucia = fuoco && !cosa && q.s < 400;
    c.from.set(this.hero.x, PARTE[g], this.hero.z);
    c.spin.set(Math.random() * 6 + 5, Math.random() * 8 - 4, Math.random() * 6 - 3);
    this.fx.burst(FX.star, this.hero.x, 1.15, this.hero.z, 12, 3.4, [0xffd23f, 0xff8c42, 0xffffff, 0xff5964], { life: 0.55, s: 0.17, g: 5 });
    this.fx.burst(FX.puff, this.hero.x, 0.8, this.hero.z, fuoco ? 12 : 6, 1.6, c.brucia ? [0x2a2220, 0x4a3a34] : q.def.cosa === 'piccioni' ? [0xffffff, 0x9aa3b2, 0xd9d9d6] : [0xffffff], { life: fuoco ? 0.8 : 0.5, s: 0.25, ds: 0.6 });
  }

  onLaundry(g: Garment | null, x: number, y: number, z: number): void {
    this.fx.burst(FX.heart, x, y, z, 8, 2.2, [0xffffff, 0xbfe3ff, 0xffd1e8], { life: 0.7, s: 0.1, g: 2 });
    if (!g) return;
    const c = this.cloths.find((k) => k.g === g)!;
    c.mode = 'back';
    c.t = 0;
    c.owner = -1;
    c.from.set(x, y, z);
  }

  onNear(q: Tourist): void {
    const w = toWorld(frameAt(q.s), q.x);
    this.fx.burst(FX.drop, w.x, 1.5, w.z, 4, 1.7, [0x9fdcff], { life: 0.5, s: 0.07, g: 6 });
  }

  setMode(m: SceneMode, sim: Sim): void {
    this.mode = m;
    this.modeT = 0;
    if (m === 'lost') this.gather(sim, true);
    if (m === 'won') this.gather(sim, false);
  }

  /** I turisti lasciano quello che stavano facendo e fanno cerchio attorno al protagonista. */
  private gather(sim: Sim, laugh: boolean): void {
    const rng = new Rng(Math.floor(sim.s * 100) + 3);
    const near = sim.tourists
      .filter((q) => !q.def.fuoco && !q.def.cosa && Math.abs(q.s - sim.s) < 40)
      .sort((a, b) => Math.abs(a.s - sim.s) - Math.abs(b.s - sim.s));
    const want = laugh ? Math.max(11, Math.min(this.crowdMax, 20)) : PLATEA.length;
    const list: { kind: Kind; chi?: Aspetto; seed: number; x: number; z: number; garment: Garment | null; row: number; size: number; sun?: number }[] = [];
    const T = arrivo();
    // chi era fuori corsia ma proprio lì accanto si unisce agli altri: il posto serve a chi fa cerchio
    for (const [i, a] of this.fermi) {
      const c = this.comparse[i], d = Math.min(Math.hypot(c.x - this.hero.x, c.z - this.hero.z), laugh ? 99 : Math.hypot(c.x - T.x, c.z - T.z));
      if (d > 5.4) continue;
      this.store.setAspetto(a.row, numero(c.chi ?? c.kind), true);
      list.push({ kind: c.kind, chi: c.chi, seed: c.seed, x: c.x, z: c.z, garment: null, row: a.row, size: a.size, sun: a.sun });
      this.fermi.delete(i);
    }
    const presi = new Set<number>();
    for (const q of near) {
      if (list.length >= want) break;
      presi.add(q.def.id);
      const a = this.actor(q.def);
      if (!a) continue;
      const w = toWorld(frameAt(q.s), q.x);
      const chi = this.aspetti.get(q.def.id);
      this.store.setAspetto(a.row, numero(chi ?? q.def.kind), true);
      list.push({ kind: q.def.kind, chi, seed: q.def.seed, x: w.x, z: w.z, garment: q.garment, row: a.row, size: a.size, sun: a.sun });
    }
    // chi ha rubato i vestiti prima deve esserci: arriva di corsa anche lui
    const f = frameAt(sim.s);
    const fw = { x: -Math.sin(f.yaw), z: -Math.cos(f.yaw) };
    const rt = { x: Math.cos(f.yaw), z: -Math.sin(f.yaw) };
    while (list.length < want) {
      const row = this.free.pop();
      if (row === undefined) break;
      const kind = rng.pick(KINDS);
      const seed = Math.floor(rng.next() * 1e9);
      // qualche personaggio speciale c'è sempre, mai due volte lo stesso
      const speciali = ASPETTI.filter((a) => (this.frame.world === 'inferno' || !DANNATI.includes(a)) && !list.some((l) => l.chi === a));
      const chi = speciali.length && rng.chance(0.4) ? rng.pick(speciali) : undefined;
      const size = dressTourist(this.store, row, kind, seed, chi);
      this.store.setAspetto(row, numero(chi ?? kind), true);
      const d = rng.range(9, 15) * (rng.chance(0.65) ? 1 : -1);
      const l = rng.range(-2.4, 2.4);
      list.push({ kind, chi, seed, row, size, garment: null, x: f.x + fw.x * d + rt.x * l, z: f.z + fw.z * d + rt.z * l });
    }
    const missing = this.cloths.filter((c) => c.mode === 'head' || c.mode === 'gone' || c.mode === 'fly').map((c) => c.g).filter((g) => !list.some((l) => l.garment === g));
    for (const g of missing) {
      const t = list.find((l) => !l.garment);
      if (t) t.garment = g;
    }
    this.palDirty = true;
    this.resto = [];
    for (const q of sim.tourists) {
      const a = this.actors.get(q.def.id);
      if (!a || presi.has(q.def.id) || !a.fatto || this.stamp - a.seen > 1) continue;
      const w = toWorld(frameAt(q.s), q.x);
      this.resto.push({ kind: q.def.kind, chi: this.aspetti.get(q.def.id), row: a.row, x: w.x, z: w.z, sun: a.sun, terra: scalino(this.frame.world, w.x, w.z) });
    }
    this.actors.clear();
    this.extras = [];
    const hx = laugh ? this.hero.x : T.x;
    const hz = laugh ? this.hero.z : T.z;
    // posti sul cerchio: il davanti resta aperto per la camera
    const camA = Math.atan2(fw.x, fw.z) + scarto(sim.x);
    const n = list.length;
    const slots: { a: number; r: number }[] = [];
    if (laugh) {
      // anelli via via più larghi: chi finirebbe nel muro o in Arno prende posto più indietro
      for (const [r, m, vuoto] of [[1.75, 11, 0.72], [2.75, 13, 0.95], [3.7, 15, 1.05], [4.6, 17, 1.1]]) {
        for (let i = 0; i < m && slots.length < n; i++) {
          const a = camA + vuoto + ((Math.PI * 2 - 2 * vuoto) * (i + 0.5)) / m;
          const qx = hx + Math.sin(a) * r, qz = hz + Math.cos(a) * r;
          if (calpestabile(f.world, sim.s, qx, qz) && this.city.libero(f.world, qx, qz)) slots.push({ a, r });
        }
      }
    } else {
      // platea: mezza luna aperta verso la camera, senza coprire il banchino né Ponte Vecchio
      const vx = Math.sin(T.yaw), vz = Math.cos(T.yaw);
      for (const [d, l] of PLATEA) {
        const x = vz * d - vx * l, z = -vx * d - vz * l;
        slots.push({ a: Math.atan2(x, z), r: Math.hypot(x, z) });
      }
    }
    const styles: LaughStyle[] = [0, 5, 2, 0, 1, 4, 5, 0, 2, 5, 4, 0, 1, 0, 4, 5, 2, 0, 4, 1];
    const lying = 2 + Math.floor(rng.range(0, 1.99));
    slots.forEach((sl, i) => {
      // assegna il posto a chi è già più vicino a quell'angolo
      let bi = 0;
      let bd = Infinity;
      const tx = hx + Math.sin(sl.a) * sl.r;
      const tz = hz + Math.cos(sl.a) * sl.r;
      list.forEach((l, k) => {
        const d = (l.x - tx) ** 2 + (l.z - tz) ** 2;
        if (d < bd) { bd = d; bi = k; }
      });
      const l = list.splice(bi, 1)[0];
      if (!l) return;
      const style = laugh ? (i === lying ? 3 : styles[i % styles.length]) : 0;
      const r = sl.r * rng.range(0.94, 1.08) + (style === 3 ? 0.25 : 0);
      this.extras.push({
        kind: l.kind, chi: l.chi, row: l.row, size: l.size, x0: l.x, z0: l.z,
        x1: hx + Math.sin(sl.a) * r, z1: hz + Math.cos(sl.a) * r,
        delay: laugh ? 0.35 + rng.range(0, 0.25) : rng.range(0, 0.12), style, seed: l.seed % 1000, yaw: 0, flash: 0,
        nextFlash: rng.range(1.2, 2.6), garment: l.garment, sun: 1, still: false,
      });
    });
    // per qualcuno non c'è posto: se si vedeva già, resta dov'è anche lui
    for (const l of list) if (l.sun !== undefined) this.resto.push({ kind: l.kind, chi: l.chi, row: l.row, x: l.x, z: l.z, sun: l.sun, terra: scalino(this.frame.world, l.x, l.z) });
    for (const c of this.cloths) {
      const e = this.extras.findIndex((x) => x.garment === c.g);
      if (e >= 0 && c.mode !== 'worn') {
        c.owner = -100 - e;
        if (c.mode !== 'fly') c.mode = 'head';
      }
    }
  }

  // ---------------------------------------------------------------- fotogramma

  update(sim: Sim, dt: number, lag: number, time: number, cam: GameCamera): void {
    this.stamp++;
    this.occhio = cam.cam;
    this.modeT += dt;
    const run = this.mode === 'run' || this.mode === 'title';
    const s = run ? sim.s + sim.v * lag : sim.s;
    const x = run ? clamp(sim.x + sim.vx * lag, -LANE_HALF + 0.2, LANE_HALF - 0.2) : sim.x;
    this.heroX = x;
    const f = frameAt(s, this.frame);
    const w = toWorld(f, x);
    this.hero.set(w.x, 0, w.z);
    if (this.mode === 'won') {
      // gli ultimi passi li fa da solo, fino al banco
      const k = 1 - (1 - Math.min(1, this.modeT / 0.75)) ** 2, T = arrivo();
      this.hero.set(w.x + (T.x - w.x) * k, 0, w.z + (T.z - w.z) * k);
    }
    this.heroYaw = f.yaw;
    this.city.show(f.world);
    if (this.litFor !== f.world || f.world === 'inferno') {
      this.litFor = f.world;
      this.mats.setLight(this.city.light(f.world));
    }

    for (const k in this.figure) this.figure[k as Figura].begin();
    for (const f of this.folla) f.begin();
    this.heroBody.begin();
    this.heroPeli.begin();
    for (const g of GARMENTS) { this.heroParts[g].begin(); this.fly[g].begin(); }
    for (const id in this.props) this.props[id as PropId].begin();
    this.oste.begin();
    this.ostacoli.begin();
    this.marks.begin(time);
    this.fiorini.begin(time);
    const fiamme = this.city.fiamme(f.world);
    fiamme?.inizio();
    this.infernali = 0;

    if (this.mode === 'lost' || this.mode === 'won') {
      this.drawExtras(dt, time, this.mode === 'lost', cam);
      this.ostacoli.fermi(this.hero.x, this.hero.z, this.mode === 'lost' ? 4.2 : 9, dt);
    }
    else this.drawTourists(sim, dt, lag, s, f.world);
    this.drawHero(sim, dt, x, f, time);
    this.drawCloths(sim, dt, time, f.world);
    if (this.mode !== 'won') this.drawLaundry(sim, s, time, dt);
    if (this.mode === 'run') this.drawFiorini(sim, s, f.world);
    this.drawComparse(run, s, f, dt, time);
    if (f.world === arrivo().mondo) this.drawOste(time);
    this.city.folla(this.hero.x, this.hero.z, this.mode === 'lost' ? clamp((this.modeT - 0.5) / 0.55, 0, 1) : 0);

    for (const k in this.figure) this.figure[k as Figura].end(false);
    for (const f of this.folla) f.end(this.shadows);
    this.heroBody.end(this.shadows);
    this.heroPeli.end(false);
    for (const g of GARMENTS) { this.heroParts[g].end(this.shadows); this.fly[g].end(this.shadows); }
    for (const id in this.props) this.props[id as PropId].end(this.shadows);
    this.oste.end(this.shadows && this.mode === 'won');
    this.ostacoli.end(this.shadows);
    if (this.ostacoli.tinta) { this.palDirty = true; this.ostacoli.tinta = false; }
    this.marks.end();
    fiamme?.fine();
    this.corsie.update(sim, s, dt, time, this.preavviso, this.mode === 'run');
    this.fiorini.end();
    this.fx.update(dt);
    this.store.flush(this.palDirty);
    this.palDirty = false;
  }

  private scansate = new Set<number>();
  /** Chi guarda le vetrine, fotografa o si affaccia sull'Arno: fuori corsia, fermi. */
  private drawComparse(run: boolean, s: number, f: Frame, dt: number, time: number): void {
    const fx = -Math.sin(f.yaw), fz = -Math.cos(f.yaw);
    for (let i = 0; i < this.comparse.length; i++) {
      const c = this.comparse[i];
      const dx = c.x - this.hero.x, dz = c.z - this.hero.z;
      const d = Math.hypot(dx, dz);
      let a = this.fermi.get(i);
      // se la qualità scende nessuno sparisce sotto al naso: chi è vicino resta finché non lo si passa
      const troppo = c.peso > this.vita && (!a || d > LARGO);
      if (troppo && a) a.cresce = Math.min(1, a.cresce) - dt * 2.5;
      if (c.luogo !== f.world || this.scansate.has(i) || d > 78 || (troppo && (!a || a.cresce <= 0)) || s > c.fino || s < c.da || (!run && d < 5.4)) {
        if (a) {
          this.release(a.row);
          this.fermi.delete(i);
        }
        continue;
      }
      if (run && dx * fx + dz * fz < -9) {
        // chi è rimasto alle spalle lascia il posto a chi sta davanti
        if (a && this.free.length < 40) { this.release(a.row); this.fermi.delete(i); }
        continue;
      }
      if (!a) {
        // i turisti da schivare hanno sempre la precedenza
        if (this.free.length < 16) continue;
        const row = this.free.pop()!;
        a = { row, size: dressTourist(this.store, row, c.kind, c.seed, c.chi), sun: this.city.sunAt(c.luogo, c.x, c.z), fatto: false, cresce: this.modeT < 0.2 || !run || !this.inVista(c.x, c.z) ? 1 : 0 };
        this.palDirty = true;
        this.fermi.set(i, a);
      }
      // stanno fermi: basta ricalcolarli ogni tanto
      if (!troppo && a.cresce < 1) a.cresce = Math.min(1, a.cresce + dt / COMPARE);
      const fermo = a.cresce === 1;
      if (!a.fatto || !fermo || (this.stamp + i) % (d > 13 ? 5 : 2) === 0) {
        const rest = this.rests[c.kind].rest;
        comparsaPose(this.pose, rest, time, c.posa, c.kind, c.seed, c.chi);
        solve(this.pose, rest, c.x, c.y, c.z, c.yaw, a.size * ease(a.cresce), this.store.data, this.store.rowOffset(a.row));
        a.fatto = fermo;
      }
      this.gente(c.kind, c.chi, a.row, a.sun, d, 0, c.y);
    }
  }

  /** Disegna una persona alla `distanza` giusta: rifinita, leggera o solo sagoma. L'ombra è sempre quella della sagoma. */
  private gente(kind: Kind, chi: Aspetto | undefined, row: number, sun: number, distanza: number, flash = 0, terra = 0): void {
    const f: Finezza = distanza <= this.vicino ? 0 : distanza <= this.lontano ? 1 : 2;
    if (f < 2) this.figure[chi ?? kind].push(row, sun, flash, terra, f);
    this.folla[chi ? 1 : 0].push(row, sun, flash, terra, f < 2 ? 9 : 0);
  }

  private osteA = { sun: 0.12 };
  /** Dietro al banco c'è chi cuoce: rimesta da solo, e alla fine fa festa anche lui. */
  private drawOste(time: number): void {
    const T = arrivo(), b = alBanchino(T, BANCO.x, BANCO.z);
    if (Math.hypot(this.hero.x - b.x, this.hero.z - b.z) > 70) return;
    let { x, z } = b, y = 0.06, yaw = Math.PI + T.giro, festa = 0;
    if (this.mode === 'won') {
      // salta il banco a piè pari e atterra accanto a lui
      const k = clamp((this.modeT - 0.35) / 0.6, 0, 1);
      const vx = Math.sin(T.yaw), vz = Math.cos(T.yaw);
      const a = { x: T.x - vz * 1.12 - vx * 0.42, z: T.z + vx * 1.12 - vz * 0.42 };
      x += (a.x - x) * k;
      z += (a.z - z) * k;
      y = 0.06 * (1 - k) + Math.sin(k * Math.PI) * 1.35;
      yaw += (T.yaw - 0.25 - yaw) * k;
      festa = ease(this.modeT / 0.35);
    }
    ostePose(this.pose, this.osteRest, time, festa);
    solve(this.pose, this.osteRest, x, y, z, yaw, 1.06, this.store.data, this.store.rowOffset(OSTE));
    this.osteA.sun += ((this.mode === 'won' ? this.city.sunAt(T.mondo, x, z) : 0.12) - this.osteA.sun) * 0.2;
    this.oste.push(OSTE, this.osteA.sun);
  }

  /** Scrive una matrice rigida in una riga libera e disegna l'oggetto. */
  private rigid(mesh: CharMesh | undefined, row: number, pos: THREE.Vector3, q: THREE.Quaternion, scale: THREE.Vector3, sun: number): void {
    if (!mesh) return;
    m4.compose(pos, q, scale);
    const e = m4.elements;
    const d = this.store.data;
    const o = this.store.rowOffset(row);
    d[o] = e[0]; d[o + 1] = e[4]; d[o + 2] = e[8]; d[o + 3] = e[12];
    d[o + 4] = e[1]; d[o + 5] = e[5]; d[o + 6] = e[9]; d[o + 7] = e[13];
    d[o + 8] = e[2]; d[o + 9] = e[6]; d[o + 10] = e[10]; d[o + 11] = e[14];
    mesh.push(row, sun);
  }
  /** Gli oggetti usano le ossa in coda alla riga del loro proprietario: stessa tavolozza, nessuna riga in più. */
  private propOn(mesh: CharMesh | undefined, ownerRow: number, pos: THREE.Vector3, q: THREE.Quaternion, scale: THREE.Vector3, sun: number): void {
    if (!mesh) return;
    let row = this.propRows.get(ownerRow * 8 + this.propSlot);
    if (this.ferma && row !== undefined) {
      this.propSlot++;
      mesh.push(row, sun);
      return;
    }
    if (row === undefined) {
      row = this.free.pop();
      if (row === undefined) return;
      this.propRows.set(ownerRow * 8 + this.propSlot, row);
      const P = this.store.pal;
      const riga = PAL * 4;
      P.copyWithin(row * riga, ownerRow * riga, (ownerRow + 1) * riga);
      this.palDirty = true;
    }
    this.propSlot++;
    this.rigid(mesh, row, pos, q, scale, sun);
  }
  private propSlot = 0;
  /** la posa del proprietario non è cambiata in questo fotogramma: gli oggetti restano dove sono */
  private ferma = false;

  private release(row: number): void {
    this.free.push(row);
    for (let i = 0; i < 8; i++) {
      const r = this.propRows.get(row * 8 + i);
      if (r !== undefined) {
        this.free.push(r);
        this.propRows.delete(row * 8 + i);
      }
    }
  }

  private sunFor(a: { sun: number }, world: WorldId, x: number, z: number, dt: number): number {
    const t = this.city.sunAt(world, x, z);
    a.sun += (t - a.sun) * Math.min(1, dt * 14);
    return a.sun;
  }

  private occhio: THREE.Camera | null = null;
  /** Una persona in quel punto si vedeva, un attimo fa? Chi arriva fuori campo è già a grandezza naturale, e chi se ne va se ne va da lì. */
  private inVista(x: number, z: number): boolean {
    if (!this.occhio) return true;
    const d = Math.hypot(x - this.occhio.position.x, z - this.occhio.position.z), m = 1.04 + 0.9 / Math.max(1, d);
    for (const y of [0.05, 1.8]) {
      vede.set(x, y, z).project(this.occhio);
      if (vede.z < 1 && Math.abs(vede.x) < m && Math.abs(vede.y) < m) return true;
    }
    return false;
  }

  /** chi si è lasciato indietro sul Lungarno e non deve più comparire dopo il dietrofront */
  private passati = new Set<number>();
  private drawTourists(sim: Sim, dt: number, lag: number, s: number, world: WorldId): void {
    const p = this.pose;
    const f: Frame = { world, x: 0, z: 0, yaw: 0 };
    this.passoT = dt;
    this.passoS = s;
    for (const q of sim.tourists) {
      const d = q.def;
      const tau = q.tau - lag;
      const qs = d.stop !== undefined ? d.sc + d.w * Math.max(0, tau - d.stop) : d.sc + d.w * tau;
      const ds = qs - s;
      if (ds < -9 || ds > 82) continue;
      frameAt(qs, f);
      if (f.world !== world) continue;
      const qx = d.mimo ? q.x : touristX(d, tau);
      // sul Lungarno andata e ritorno si sfiorano: chi aspetta dopo il dietrofront non si vede prima, chi è già passato se ne va appena esce dall'inquadratura
      if (world === 'lungarno') {
        if ((d.sc > 462 && s < 458.5) || this.passati.has(d.id)) continue;
        if (d.sc < 462 && s > 459.5) {
          const q = toWorld(f, qx);
          if (s > 470 || !this.inVista(q.x, q.z)) { this.passati.add(d.id); continue; }
        }
      }
      if (d.cosa) { this.drawCosa(d, tau, f, qx, ds, dt, q.hit); continue; }
      if (d.fuoco) { this.drawFuoco(d, d.fuoco, tau, f); continue; }
      const a = this.actor(d);
      if (!a) continue;
      if (!a.fatto && a.cresce < 1) { const q = toWorld(f, qx); if (!this.inVista(q.x, q.z)) a.cresce = 1; }
      a.seen = this.stamp;
      if (dt > 0) {
        const vx = clamp((qx - a.lastX) / dt, -4, 4);
        a.vx += (vx - a.vx) * Math.min(1, dt * 12);
      }
      a.lastX = qx;
      a.t += dt;
      const nuovo = a.cresce < 1;
      if (nuovo) a.cresce = Math.min(1, a.cresce + dt / COMPARE);
      const stopped = d.stop !== undefined && tau <= d.stop && !(d.vetrina && Math.abs(a.vx) > 0.3);
      const speed = stopped ? 0 : d.w, bottega = d.vetrina ?? 0, m0 = d.moves[0];
      a.still += ((stopped ? 1 : 0) - a.still) * Math.min(1, dt * 14);
      a.gawk += ((stopped ? 1 : 0) - a.gawk) * Math.min(1, dt * 9);
      const verso = d.spalle || bottega ? -1 : 1;
      a.ph += (verso * (speed + Math.abs(a.vx) * 0.7) * dt * Math.PI * 2) / (STRIDE * a.size);
      if (a.bump >= 0) a.bump += dt;

      // linguaggio del corpo: occhi, poi spalle, poi piedi
      let eyes = 0;
      let sh = 0;
      let ft = 0;
      const lesto = d.scatto ?? 1;
      for (const m of d.moves) {
        const dir = clamp((m.x1 - m.x0) / 0.6, -1, 1);
        const until = m.from - tau;
        const after = m.to - tau;
        const off = 1 - ease((after + 0.05) / 0.35);
        eyes += dir * ease((until + 0.8 * lesto) / 0.16) * off;
        sh += dir * ease((until + 0.5 * lesto) / 0.18) * off;
        ft += dir * ease((until + 0.28 * lesto) / 0.18) * off;
      }
      const sw = d.sweep;
      const sa = sw ? sweepAmount(sw, tau) : 0;
      if (sw && eyes === 0) eyes = sw.side * ease((sw.from + 0.7 * lesto - tau) / 0.2) * 0.8;
      // prima di sbandierare guarda di là e carica il colpo, un po' più giù
      const bn = d.bandiera, ba = bn ? bandieraAmount(bn, tau) : 0;
      let asta = 0;
      if (bn) {
        const carica = ease((bn.from + 0.42 * lesto - tau) / 0.2) * (tau > bn.from ? 1 : 0);
        asta = bn.side * (ba - carica * 0.12);
        eyes = bn.side * ease((bn.from + 0.6 * lesto - tau) / 0.16) * (1 - ease((bn.to - tau) / 0.3));
      }
      const piantato = d.mimo ? ease((d.mimo.fermo - tau) / 0.1) : undefined;
      if ((d.vagone === 0 && ds < 26 && ds > 0) || (piantato ?? 0) > 0.5) {
        if (!this.accesi.has(d.id)) { this.accesi.add(d.id); this.ostacoli.onSuono?.(d.mimo ? 'mimo' : 'trenino', qx / 2.5); }
      }

      // chi ondeggia sul telefono si gira dove lo portano i piedi
      if (d.onda) ft = clamp(a.vx * 0.55, -1, 1);
      const giro = d.giro ? giroAmount(d.giro, tau) : 0;
      let yaw = f.yaw + (d.spalle ? Math.PI : 0);
      if (d.giro) yaw += (d.seed & 1 ? 1 : -1) * Math.PI * 2 * ease((d.giro.from - tau) / (d.giro.from - d.giro.to));

      // al marciapiede si sta uno scalino più su; la statua salta davvero
      let su = bottega ? 0.12 * ease((Math.abs(qx) - 2.75) / 0.3) : 0;
      if (bottega) { yaw += (bottega * Math.PI) / 2; eyes = sh = ft = 0; }
      if (d.statua) su = 0.34 * Math.sin(Math.PI * clamp((m0.from - tau) / (m0.from - m0.to), 0, 1));

      const pt = toWorld(f, qx);
      // da lontano un passo di due centimetri non si vede: la posa si ricalcola un fotogramma sì e uno (o due) no
      const passo = ds > 44 ? 3 : ds > 24 ? 2 : 1, chi = this.aspetti.get(d.id);
      this.ferma = a.fatto && !nuovo && (this.stamp + a.row) % passo !== 0;
      if (!this.ferma) {
        touristPose(p, this.rests[d.kind].rest, {
          kind: d.kind, chi, ph: a.ph, t: a.t, still: a.still, gawk: d.posa || d.statua || bottega ? 0 : a.gawk, eyes: eyes * verso, shoulders: sh * verso, feet: ft * verso, vx: bottega ? 0 : a.vx * verso,
          sweep: sa, sweepSide: sw?.side ?? 1, bump: a.bump, seed: d.seed, giro, bandiera: bn ? asta : undefined, mimo: piantato, vagone: d.vagone, catena: d.catena, mano: d.group === 1 ? (d.kind === 'innamorata' ? 1 : -1) : undefined, posa: d.posa, spinge: !!d.masso, tira: d.cane ? d.cane.side * (0.15 + 0.85 * caneAmount(d.cane, tau)) : undefined, vetrina: bottega ? ease((m0.from + 0.75 - tau) / 0.3) : undefined,
        });
        solve(p, this.rests[d.kind].rest, pt.x, su, pt.z, yaw, a.size * ease(a.cresce), this.store.data, this.store.rowOffset(a.row));
        a.fatto = true;
      }
      const sun = this.sunFor(a, world, pt.x, pt.z, dt || 1);
      this.gente(d.kind, chi, a.row, sun, Math.abs(ds), 0, bottega ? su : 0);
      if (a.cresce > 0.6) this.drawHeld(d, a, tau, qs, qx, f, sun, sa, asta);
      this.ferma = false;
      this.drawMarks(d, tau, f, qx);
    }
    for (const [id, a] of this.actors) {
      if (a.seen !== this.stamp && this.stamp - a.seen > 30) {
        if (this.cloths.some((c) => c.owner === id && c.mode === 'head')) {
          for (const c of this.cloths) if (c.owner === id) c.mode = 'gone';
        }
        this.release(a.row);
        this.actors.delete(id);
      }
    }
  }

  /** durata del fotogramma e punto in cui si è, per chi disegna gli oggetti */
  private passoT = 0;
  private passoS = 0;
  /** Piccioni e tombini: si vedono da lontano, e un segno a terra dice quando sta per succedere qualcosa. */
  private drawCosa(d: TouristDef, tau: number, f: Frame, qx: number, ds: number, dt: number, preso: boolean): void {
    if (ds > 66) return;
    const subito = this.modeT < 0.2, p = toWorld(f, qx);
    if (d.cosa === 'piccioni') {
      const m = d.moves[0], salto = m ? clamp((m.from - tau) / (m.from - m.to), 0, 1) : 0;
      // quando gli si passa accanto scappano tutti; se gli si va addosso, anche prima
      this.ostacoli.piccioni(d.id, d.seed, f, qx, m ? salto : 0, m ? Math.sign(m.x1 - m.x0) : 0, preso ? Math.max(0.12, 0.2 - tau) : 0.02 - tau, dt, ds, subito || (ds < 60 && !this.inVista(p.x, p.z)));
      this.drawMarks(d, tau, f);
      return;
    }
    const u = d.fuoco!, da = u.from + u.warn * this.preavviso, trema = clamp((da - tau) / (da - u.from), 0, 1);
    const fuori = tau >= u.from ? 0 : clamp((u.from - tau) / 0.13, 0, 1), R = d.hw * 2 + 0.34;
    if (tau < da && tau > -0.1) this.marks.add(2, p.x, p.z, f.yaw, R, R, trema, Math.min(1, (da - tau) / 0.09));
    this.ostacoli.tombino(d.id, d.seed, f, qx, trema > 0 ? 0.35 + 0.65 * trema : 0, fuori, f.world === 'inferno', f.world === 'inferno' && d.sc > 400, dt, ds, subito || !this.inVista(p.x, p.z));
  }

  private drawHeld(d: TouristDef, a: Actor, tau: number, qs: number, qx: number, f: Frame, sun: number, sa: number, asta = 0): void {
    this.propSlot = 0;
    if (d.bandiera) {
      // la impugna a due mani: l'asta passa in mezzo
      let mano: { x: number; y: number; z: number } | null = null;
      if (!this.ferma) {
        lastBonePos(B.handL, p3);
        const { x, y, z } = p3;
        lastBonePos(B.handR, p3);
        mano = { x: (x + p3.x) / 2, y: (y + p3.y) / 2, z: (z + p3.z) / 2 };
      }
      const b = d.bandiera, volo = clamp((b.from - tau) / (b.from - b.to), 0, 1);
      this.ostacoli.bandiera(d.id, d.seed, mano, f.yaw, asta, b.side, volo, f.world === 'inferno', f.world === 'inferno' && d.sc > 400, this.passoT, qs - this.passoS, a.cresce >= 1);
      return;
    }
    if (d.cane) {
      const a1 = caneAmount(d.cane, tau), sinistra = d.cane.side > 0;
      let mano: { x: number; y: number; z: number } | null = null;
      if (!this.ferma) { lastBonePos(sinistra ? B.handL : B.handR, p3); mano = p3; }
      this.ostacoli.cane(d.id, d.seed, f, qx + d.cane.side * CORSIA * a1, lerp(CANE_AVANTI, 0.1, a1), d.cane.side, a1, a1, f.world === 'inferno', mano, this.passoT, qs - this.passoS, a.cresce >= 1);
    }
    if (d.botte) {
      const w = toWorld(f, qx), k = MASSO_AVANTI;
      this.ostacoli.botte(d.id, d.seed, w.x + Math.sin(f.yaw) * k, w.z + Math.cos(f.yaw) * k, f.yaw + clamp(a.vx * 0.35, -0.7, 0.7), d.masso!, d.sc - qs + Math.abs(qx - d.x) * 0.8, this.passoT, qs - this.passoS, a.cresce >= 1);
    } else if (d.masso) {
      // il masso rotola davanti: gira quanto la strada che ha fatto, in avanti e di lato
      const k = MASSO_AVANTI, r = d.masso * 1.06, w = toWorld(f, qx), prima = this.ferma, slot = this.propSlot;
      e3.set(0, f.yaw, 0);
      q4.setFromEuler(e3);
      e3.set((d.sc - qs) / r, 0, -qx / r);
      this.ferma = false;
      this.propSlot = this.infernali++;
      if (this.propSlot < 14) this.propOn(this.props.masso, INFERNO, v3.set(w.x + Math.sin(f.yaw) * k, r * 0.96 + Math.abs(Math.sin(qs * 7 + d.id)) * 0.018, w.z + Math.cos(f.yaw) * k), q4.multiply(ROTOLA.setFromEuler(e3)), new THREE.Vector3(r, r, r), sun);
      this.propSlot = slot;
      this.ferma = prima;
      if (a.vx && Math.random() < 0.12) this.fx.burst(FX.puff, w.x + Math.sin(f.yaw) * k, 0.08, w.z + Math.cos(f.yaw) * k, 1, 0.7, [0x8a7466], { life: 0.5, s: 0.13, ds: 0.4 });
    }
    if (d.sweep) {
      const left = d.sweep.side > 0;
      lastBonePos(left ? B.handL : B.handR, p3);
      const an = sa * (Math.PI / 2);
      // verso il protagonista = +Z del turista
      const lx = Math.sin(an) * d.sweep.side;
      const lz = Math.cos(an);
      v3.set(Math.cos(f.yaw) * lx + Math.sin(f.yaw) * lz, 0.22, -Math.sin(f.yaw) * lx + Math.cos(f.yaw) * lz).normalize();
      q4.setFromUnitVectors(new THREE.Vector3(0, 0, 1), v3);
      const len = Math.max(0.4, d.sweep.len - 0.18);
      const from = new THREE.Vector3(p3.x, p3.y, p3.z);
      this.propOn(this.props.stick, a.row, from, q4, new THREE.Vector3(1, 1, len), sun);
      const tip = from.clone().addScaledVector(v3, len);
      e3.set(-0.1, f.yaw + an * d.sweep.side, 0, 'YXZ');
      this.propOn(this.props.phone, a.row, tip, q4.setFromEuler(e3), one, sun);
    }
    if (d.trolley) {
      const tx = touristX(d, tau + TROLLEY_LAG);
      const w = toWorld(f, tx);
      const k = TROLLEY_BACK;
      const bx = w.x - Math.sin(f.yaw) * k;
      const bz = w.z - Math.cos(f.yaw) * k;
      const bob = Math.abs(Math.sin(a.ph * 2)) * 0.02 * (1 - a.still);
      e3.set(-0.28, f.yaw + clamp((qx - tx) * 0.7, -0.6, 0.6), Math.sin(a.ph) * 0.05, 'YXZ');
      this.propOn(this.aspetti.get(d.id) === 'nonna' ? this.props.carrello : this.props.trolley, a.row, v3.set(bx, bob, bz), q4.setFromEuler(e3), one, sun);
    }
    if (d.kind === 'guida') {
      lastBonePos(B.handR, p3);
      e3.set(Math.sin(a.t * 2.3) * 0.12, 0, Math.sin(a.t * 1.9) * 0.15);
      this.propOn(this.props.ombrello, a.row, v3.set(p3.x, p3.y, p3.z), q4.setFromEuler(e3), one, sun);
    }
    void qs;
  }

  /** Prima le crepe che si accendono, poi la colonna: di fuoco in gola e a Dite, di ghiaccio a Cocito. */
  private drawFuoco(d: TouristDef, u: Fuoco, tau: number, f: Frame): void {
    const da = u.from + u.warn * this.preavviso;
    if (tau > da || tau < u.to - 0.25) return;
    const p = toWorld(f, d.x), k = clamp((da - tau) / (da - u.from), 0, 1), R = d.hw * 2 + 0.24;
    if (tau > -0.1) this.marks.add(2, p.x, p.z, f.yaw, R, R, k, Math.min(1, (da - tau) / 0.09));
    const su = tau >= u.from ? 0 : ease((u.from - tau) / 0.1) * ease((tau - u.to + 0.25) / 0.2);
    if (su > 0 && !this.accesi.has(d.id)) {
      this.accesi.add(d.id);
      this.onFuoco?.(d.sc > 400, d.x / 2.5);
    }
    if (d.sc > 400) {
      // spuntoni di ghiaccio: escono di scatto, con le schegge
      const h = Math.max(su, 0.05 * k);
      if (this.infernali < 14 && h > 0.01) {
        this.propSlot = this.infernali++;
        this.propOn(this.props.punte, INFERNO, v3.set(p.x, 0, p.z), q4.setFromEuler(e3.set(0, d.seed % 7, 0)), new THREE.Vector3(1.12, h * 1.12, 1.12), 0.9);
      }
      if (su > 0.05 && su < 0.9 && Math.random() < 0.6) this.fx.burst(FX.star, p.x, 0.5, p.z, 3, 3, [0xe6f7ff, 0x9fd4ee], { life: 0.5, s: 0.09, g: 8 });
      return;
    }
    const c = this.city.fiamme(f.world), seme = (d.seed % 97) / 97;
    if (!c) return;
    if (su < 0.02) {
      // fiammelle basse nelle crepe
      for (const [x, z] of [[-0.24, 0.1], [0.02, -0.14], [0.25, 0.06]]) c.una(p.x + x, 0.01, p.z + z, 0.2 + 0.24 * k, 0.12 + 0.42 * k, seme + x, 0, 0.55 + 0.45 * k);
      if (Math.random() < 0.25 * k) this.fx.burst(FX.star, p.x, 0.1, p.z, 1, 1.6, [0xffa030, 0xff5010], { life: 0.5, s: 0.06, g: -2 });
      return;
    }
    c.una(p.x, 0, p.z + 0.05, d.hw * 3.0, 3.6 * su, seme, 2, 1);
    c.una(p.x + 0.1, 0, p.z - 0.05, d.hw * 2.3, 2.5 * su, seme + 0.37, 2, 1);
    c.una(p.x - 0.08, 0, p.z + 0.1, d.hw * 2.7, 1.4 * su, seme + 0.71, 0, 1);
    if (Math.random() < 0.5) this.fx.burst(FX.star, p.x, 1.2, p.z, 2, 2.6, [0xffc040, 0xff6010], { life: 0.6, s: 0.07, g: -3 });
  }
  /** quanti massi e spuntoni in questo fotogramma */
  private infernali = 0;

  private drawMarks(d: TouristDef, tau: number, f: Frame, qx = d.x): void {
    if (d.moves.length === 0 && d.stopWarn === undefined && !d.mimo && !d.bandiera && !d.sweep && !d.difensore && !d.onda && !d.giro) return;
    const at = (s: number, x: number): { x: number; z: number } => toWorld(frameAt(s, this.tmpF), x);
    // l'asse x locale dei segni = destra di chi corre
    const yaw = f.yaw, P = this.preavviso;
    if ((d.difensore || d.chiude) && tau < 7 && tau > -0.1) {
      // il calciante ha il suo cerchio da lontano, in ogni livello: deve vedersi prima della fila che lo copre
      const c = at(touristS(d, tau), touristX(d, tau));
      this.marks.add(2, c.x, c.z, yaw, 1.5, 1.5, clamp(1 - tau / 3, 0, 1), Math.min(1, (7 - tau) / 0.6));
    }
    if (d.mimo && tau < MIMO.da && tau > -0.1) {
      // il mimo ha il suo cerchio, che gli va dietro: si riempie, e quando è pieno lui si pianta
      const c = at(touristS(d, tau), qx);
      this.marks.add(2, c.x, c.z, yaw, 1.4, 1.4, clamp((MIMO.da - tau) / (MIMO.da - d.mimo.fermo), 0, 1), Math.min(1, (MIMO.da - tau) / 0.3));
    }
    const b = d.bandiera;
    if (b && b.warn > 0 && tau < b.from + b.warn * P && tau > -0.1) {
      const da = b.from + b.warn * P, k = clamp(1 - (tau - b.to) / (da - b.to), 0, 1), show = Math.min(1, (da - tau) / 0.09);
      const c = at(d.sc, d.x + b.side * CORSIA), mid = at(d.sc, d.x);
      this.marks.add(0, c.x, c.z, yaw, 1.0, 2.5, k, show);
      this.marks.add(1, mid.x, mid.z, yaw + (b.side < 0 ? Math.PI : 0), 1.3, 0.86, k, show);
    }
    const o = d.onda, g = d.giro;
    if (o && o.warn > 0 && tau < 0.45 + o.warn * P && tau > -0.1) {
      const c = at(d.sc, d.x);
      this.marks.add(0, c.x, c.z, yaw, d.hw * 2 + 0.24, 2.5, clamp(1 - tau / (0.45 + o.warn * P), 0, 1), Math.min(1, (0.45 + o.warn * P - tau) / 0.09));
    }
    if (g && g.warn > 0 && tau < g.from + g.warn * P && tau > -0.1) {
      const R = (d.hw + g.largo) * 2 + 0.14, c = at(d.sc, d.x);
      this.marks.add(2, c.x, c.z, yaw, R, R, clamp(1 - (tau - g.from * 0.5) / (g.from * 0.5 + g.warn * P), 0, 1), Math.min(1, (g.from + g.warn * P - tau) / 0.09));
    }
    const cn = d.cane;
    if (cn && cn.warn > 0 && tau < cn.from + cn.warn * P && tau > -0.1) {
      const da = cn.from + cn.warn * P, k = clamp(1 - (tau - cn.to) / (da - cn.to), 0, 1), show = Math.min(1, (da - tau) / 0.09);
      const c = at(d.sc, d.x + cn.side * CORSIA), mid = at(d.sc, d.x + (cn.side * CORSIA) / 2);
      this.marks.add(0, c.x, c.z, yaw, 0.86, 2.5, k, show);
      this.marks.add(1, mid.x, mid.z, yaw + (cn.side < 0 ? Math.PI : 0), 0.7, 0.86, k, show);
    }
    for (const m of d.moves) {
      if (m.warn <= 0 || tau > m.from + m.warn * P || tau < m.to - 0.12) continue;
      const k = clamp(1 - (tau - m.to) / (m.from + m.warn * P - m.to), 0, 1);
      const show = Math.min(1, (m.from + m.warn * P - tau) / 0.09) * clamp((tau - m.to + 0.12) / 0.12, 0, 1);
      const c = at(d.sc + d.w * m.to * 0.5, m.x1);
      this.marks.add(0, c.x, c.z, yaw, Math.max(d.hw, d.masso ?? 0) * 2 + 0.24, 2.5, k, show);
      const dx = m.x1 - m.x0;
      const len = Math.abs(dx) - d.hw * 0.6;
      if (len > 0.3) {
        const mid = at(d.sc + d.w * m.to * 0.5, m.x1 - Math.sign(dx) * (Math.abs(dx) / 2 + d.hw * 0.3));
        this.marks.add(1, mid.x, mid.z, yaw + (dx < 0 ? Math.PI : 0), len, 0.86, k, show);
      }
    }
    if (d.stop !== undefined && d.stopWarn && tau < d.stop + d.stopWarn * P && tau > -0.1) {
      const k = clamp(1 - (tau - d.stop) / (d.stopWarn * P), 0, 1);
      const c = at(d.sc, touristX(d, d.stop));
      this.marks.add(2, c.x, c.z, yaw, d.hw * 2 + 0.6, d.hw * 2 + 0.6, k, Math.min(1, (d.stop + d.stopWarn * P - tau) / 0.09));
    }
    const sw = d.sweep;
    if (sw && sw.warn > 0 && tau < sw.from + sw.warn * P && tau > -0.1) {
      const k = clamp(1 - (tau - sw.to) / (sw.from + sw.warn * P - sw.to), 0, 1);
      const L = sw.len + 0.12;
      const c = at(d.sc, d.x + (sw.side * L) / 2);
      this.marks.add(3, c.x, c.z, yaw + (sw.side < 0 ? Math.PI : 0), L, L * 2, k, Math.min(1, (sw.from + sw.warn * P - tau) / 0.09));
    }
  }
  private tmpF: Frame = { world: 'servi', x: 0, z: 0, yaw: 0 };
  private heroA = { sun: 1 };

  private drawHero(sim: Sim, dt: number, x: number, f: Frame, time: number): void {
    const p = this.pose;
    const lost = GARMENTS.length - sim.worn;
    let yaw = Math.PI + f.yaw;
    if (this.mode === 'lost') {
      frozenPose(p, this.heroRest, this.modeT);
    } else if (this.mode === 'won') {
      const T = this.modeT;
      const gira = ease((T - 0.45) / 0.4);
      let dy = arrivo().yaw - yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      yaw += dy * gira;
      if (T < 0.62) {
        this.heroPh += dt * 13 * (1 - T);
        heroPose(p, this.heroRest, { ph: this.heroPh, t: time, lost, vx: 0, bump: -1, bumpSide: 1 });
      } else eatPose(p, this.heroRest, T - 0.35, lost);
    } else if (this.mode === 'title') {
      yaw += Math.PI;
      idle(p, time);
      waitPose(p, this.heroRest, time);
    } else {
      this.vxLiscia += (sim.vx - this.vxLiscia) * (1 - Math.exp(-dt * 11));
      const stride = lost >= IN_MUTANDE ? 1.35 : 2.25;
      const before = this.heroPh;
      this.heroPh += (sim.v * dt * Math.PI * 2) / stride;
      if (Math.floor(before / Math.PI + 0.5) !== Math.floor(this.heroPh / Math.PI + 0.5)) {
        this.onStep?.(Math.floor(this.heroPh / Math.PI + 0.5) & 1, lost >= 4);
      }
      if (this.bump >= 0) this.bump += dt;
      heroPose(p, this.heroRest, {
        ph: this.heroPh, t: time, lost, vx: this.vxLiscia, bump: this.bump, bumpSide: this.bumpSide,
      });
    }
    solve(p, this.heroRest, this.hero.x, 0, this.hero.z, yaw, 1, this.store.data, this.store.rowOffset(HERO));
    lastBonePoint(B.head, 0, 0.62, 0, p3);
    this.headTop.set(p3.x, p3.y, p3.z);
    const sun = this.sunFor(this.heroA, f.world, this.hero.x, this.hero.z, dt || 1);
    // durante la protezione il personaggio lampeggia
    const blink = this.mode === 'run' && sim.protect > 0 && sim.protect < PLAYER.protect - 0.12 ? 0.12 + 0.12 * Math.sin(time * 20) : 0;
    this.heroBody.push(HERO, sun, blink);
    const ha = (g: Garment): boolean => this.cloths.some((c) => c.g === g && c.mode === 'worn');
    // quello che sta sotto a un altro vestito non si disegna
    const coperto = (g: Garment): boolean => g === 'mutande' && ha('pantaloni');
    for (const c of this.cloths) if (c.mode === 'worn' && !coperto(c.g)) this.heroParts[c.g].push(HERO, sun, blink);
    if (!ha('camicia')) this.heroPeli.push(HERO, sun, blink);

    if (this.mode === 'lost') {
      lastBonePoint(B.hips, 0, -0.03, 0, p3);
      this.censor.show(p3.x, p3.y, p3.z, time, 1 + Math.exp(-this.modeT * 9) * 0.5, 1);
    } else this.censor.hide();

    if (this.mode === 'won' && this.modeT > 0.72) {
      lastBonePos(B.handL, p3);
      const l = { ...p3 };
      lastBonePos(B.handR, p3);
      this.propSlot = 6;
      e3.set(0.3, yaw, 0, 'YXZ');
      this.rigid(this.props.panino, 9, v3.set((l.x + p3.x) / 2 + Math.sin(yaw) * 0.05, (l.y + p3.y) / 2 + 0.01, (l.z + p3.z) / 2 + Math.cos(yaw) * 0.05), q4.setFromEuler(e3), one, sun);
    }
    void x;
  }

  private drawCloths(sim: Sim, dt: number, time: number, world: WorldId): void {
    for (const c of this.cloths) {
      if (c.mode === 'worn' || c.mode === 'gone') continue;
      c.t += dt;
      const head = this.headOf(c.owner);
      if (c.mode === 'fly') {
        const T = 0.62;
        const k = Math.min(1, c.t / T);
        // quello bruciato non finisce in testa a nessuno: sale, annerisce e resta un po' di fumo
        const to = head ?? v3.set(c.from.x, c.brucia ? 2.5 : 1.8, c.from.z);
        c.pos.lerpVectors(c.from, to, ease(k));
        c.pos.y += Math.sin(k * Math.PI) * 1.25;
        e3.set(c.spin.x * c.t, c.spin.y * c.t, c.spin.z * c.t);
        q4.setFromEuler(e3);
        this.rigid(this.fly[c.g], c.row, c.pos, q4, c.brucia ? BRUCIA.setScalar(1 - 0.75 * k * k) : one, c.brucia ? 1 - k : 1);
        if (c.brucia) {
          this.city.fiamme(world)?.una(c.pos.x, c.pos.y - 0.18, c.pos.z, 0.55 * (1 - 0.5 * k), 0.8, 0.3, 0, 1);
          if (Math.random() < 0.5) this.fx.burst(FX.puff, c.pos.x, c.pos.y, c.pos.z, 1, 0.5, [0x3a302c, 0x1c1614], { life: 0.8, s: 0.16, ds: 0.5, g: -1 });
        }
        if (k >= 1) {
          c.mode = head ? 'head' : 'gone';
          c.t = 0;
        }
      } else if (c.mode === 'back') {
        const k = Math.min(1, c.t / 0.38);
        c.pos.lerpVectors(c.from, v3.set(this.hero.x, 1.0, this.hero.z), ease(k));
        e3.set(c.t * 9, c.t * 5, 0);
        this.rigid(this.fly[c.g], c.row, c.pos, q4.setFromEuler(e3), one, 1);
        if (k >= 1) {
          c.mode = 'worn';
          this.fx.burst(FX.star, this.hero.x, 1.1, this.hero.z, 6, 2, [0xffffff, 0xbfe3ff], { life: 0.4, s: 0.1 });
        }
      } else {
        if (!head) { c.mode = 'gone'; continue; }
        const sq = Math.exp(-c.t * 9) * Math.sin(c.t * 40) * 0.4;
        e3.set(-0.1, this.headYaw + 0.2, Math.sin(time * 3 + c.row) * 0.06 + 0.1);
        this.rigid(this.fly[c.g], c.row, head, q4.setFromEuler(e3), new THREE.Vector3(1 - sq * 0.5, 1 + sq, 1 - sq * 0.5), 1);
      }
    }
    void sim;
  }
  private headYaw = 0;
  private headV = new THREE.Vector3();
  /** cima della testa di chi porta il vestito, letta dalla texture delle ossa */
  private headOf(owner: number): THREE.Vector3 | null {
    let row = -1;
    let rest: Float32Array | null = null;
    if (owner <= -100) {
      const e = this.extras[-100 - owner];
      if (e) { row = e.row; rest = this.rests[e.kind].rest; }
    } else {
      const a = this.actors.get(owner);
      if (a) {
        row = a.row;
        rest = this.rests[this.kindOf.get(owner) ?? 'mappa'].rest;
      }
    }
    if (row < 0 || !rest) return null;
    const o = this.store.rowOffset(row) + B.head * 12;
    const d = this.store.data;
    const X = 0;
    const Y = rest[B.hat * 3 + 1] + 0.06;
    const Z = rest[B.hat * 3 + 2];
    this.headYaw = Math.atan2(d[o + 2], d[o + 10]);
    return this.headV.set(
      d[o] * X + d[o + 1] * Y + d[o + 2] * Z + d[o + 3],
      d[o + 4] * X + d[o + 5] * Y + d[o + 6] * Z + d[o + 7],
      d[o + 8] * X + d[o + 9] * Y + d[o + 10] * Z + d[o + 11],
    );
  }
  readonly kindOf = new Map<number, Kind>();

  private drawFiorini(sim: Sim, s: number, mondo: string): void {
    const tutti = sim.course.fiorini;
    for (let i = 0; i < tutti.length; i++) {
      const m = tutti[i], ds = m.s - s;
      if (ds < -2) continue;
      if (ds > 34) break;
      if (sim.presi.has(i) || m.s < sim.startS) continue;
      const f = frameAt(m.s, this.tmpF);
      if (f.world !== mondo) continue;
      const w = toWorld(f, m.x);
      // da lontano spuntano crescendo, non di botto
      this.fiorini.add(w.x, 0.5, w.z, i * 0.5, ease((34 - ds) / 5));
    }
  }
  /** un premio appena preso */
  onPremio(che: Premio, x: number, s: number, lato = 0, grado = 1): void {
    if (che === 'scarto' || che === 'mimo' || che === 'calciante') {
      // lo scatto di lato lascia una scia di polvere e qualche stella dalla parte di chi è rimasto lì
      const w = toWorld(this.frame, x + lato * 0.5);
      this.fx.burst(FX.puff, w.x, 0.12, w.z, 4, 1.3, [0xf2e8d5, 0xd9ccb4], { life: 0.45, s: 0.16, ds: 0.5 });
      this.fx.burst(FX.star, w.x, 1.1, w.z, che === 'scarto' ? 5 : 11, 2.4, [0x7df0ff, 0xffffff, 0xffd23f], { life: 0.5, s: 0.1, g: 3 });
      return;
    }
    if (che === 'bravo') {
      // coriandoli dai due lati della strada, sempre di più
      for (const l of [-1, 1]) {
        const w = toWorld(frameAt(s + 3.2, this.tmpF), l * 2.5);
        this.fx.burst(FX.confetti, w.x, 0.7, w.z, 5 + grado * 3, 3 + grado * 0.35, [0xffd23f, 0xe0202b, 0xffffff, 0x9b2bff, 0x3fbf6a], { life: 1.2, s: 0.09, g: 5 });
      }
      this.fx.burst(FX.star, this.hero.x, 1.3, this.hero.z, 6 + grado * 3, 2.6 + grado * 0.2, [0xffd23f, 0xffffff, 0xffb81c], { life: 0.6, s: 0.12, g: 3 });
      return;
    }
    if (che === 'fiorino' || che === 'tris') {
      const w = toWorld(frameAt(s), x);
      this.fx.burst(FX.star, w.x, 0.6, w.z, che === 'tris' ? 16 : 5, che === 'tris' ? 3.2 : 1.9, [0xffd23f, 0xffb81c, 0xfff3b0], { life: 0.5, s: che === 'tris' ? 0.13 : 0.09, g: 4 });
    } else if (che === 'pieno' || che === 'pulito') this.fx.burst(FX.star, this.hero.x, 1.5, this.hero.z, 18, 3.2, [0xffd23f, 0xffffff, 0xffb81c], { life: 0.7, s: 0.14, g: 4 });
  }

  private drawLaundry(sim: Sim, s: number, time: number, dt: number): void {
    for (const l of sim.laundry) {
      const ds = l.def.s - s;
      if (ds < -6 || ds > 60 || l.def.s < sim.startS) continue;
      // nella scena di sconfitta la corda passerebbe davanti alla camera
      if (this.mode === 'lost' && Math.abs(ds) < 10) continue;
      const f = frameAt(l.def.s, this.tmpF);
      if (f.world !== this.frame.world || (f.world === 'lungarno' && l.def.s > 460 && s < 458.5)) continue;
      const w = toWorld(f, l.def.x);
      const sun = this.city.sunAt(f.world, w.x, w.z);
      // preso il vestito, la corda scatta in su e vibra
      if (l.taken) this.presoT += dt;
      const giu = l.taken ? Math.exp(-this.presoT * 3.2) * Math.cos(this.presoT * 17) : 1;
      const y = lerp(FILO.alto - 0.1, 1.66, giu);
      this.drawFilo(f, l.def.x, y, time, sun);
      if (l.taken) break;
      this.presoT = 0;
      const next = sim.worn < GARMENTS.length ? GARMENTS[GARMENTS.length - sim.worn - 1] : 'camicia';
      e3.set(Math.sin(time * 2.6) * 0.16, f.yaw, Math.sin(time * 2.1) * 0.08, 'YXZ');
      q4.setFromEuler(e3);
      v3.set(0, -APPESO[next] * 1.15, 0).applyQuaternion(q4);
      v3.x += w.x; v3.y += y; v3.z += w.z;
      this.laundryAt.copy(v3);
      this.rigid(this.fly[next], this.laundryRow, v3, q4, big, sun);
      if (Math.random() < 0.25) this.fx.emit(FX.star, w.x + (Math.random() - 0.5) * 0.7, y - 0.3 + (Math.random() - 0.5) * 0.6, w.z, { life: 0.5, s: 0.06, color: 0xfff3b0 });
      break;
    }
  }
  readonly laundryAt = new THREE.Vector3();
  private presoT = 0;

  /** Due pali ai bordi della corsia e la corda fra loro, coi panni degli altri appesi in cima. */
  private drawFilo(f: Frame, x: number, y: number, time: number, sun: number): void {
    const mesh = this.props.filo;
    if (!mesh) return;
    const d = this.store.data, o = this.store.rowOffset(8);
    const osso = (b: number, at: number, h: number, rx: number): void => {
      const p = toWorld(f, at);
      m4.compose(v3.set(p.x, h, p.z), q4.setFromEuler(e3.set(rx, f.yaw, 0, 'YXZ')), one);
      const e = m4.elements, i = o + b * 12;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) d[i + r * 4 + c] = e[c * 4 + r];
    };
    // andando verso Ponte Vecchio il palo di sinistra sta sul parapetto
    const muretto = f.world === 'lungarno' && Math.cos(f.yaw - Math.PI / 2) > 0.7 ? 1.09 : 0;
    osso(0, -FILO.pali, muretto, 0);
    osso(1, FILO.pali, 0, 0);
    osso(2, x, y, 0);
    const alto = FILO.alto - 0.04;
    osso(3, lerp(-FILO.pali, x, 0.13), lerp(alto + muretto, y, 0.13), Math.sin(time * 1.9) * 0.13);
    osso(4, lerp(FILO.pali, x, 0.13), lerp(alto, y, 0.13), Math.sin(time * 2.3 + 1) * 0.15);
    mesh.push(8, sun);
  }

  private drawExtras(dt: number, time: number, laugh: boolean, cam: GameCamera): void {
    const p = this.pose;
    const T = this.modeT;
    for (let i = this.resto.length - 1; i >= 0; i--) {
      const q = this.resto[i];
      if (!this.inVista(q.x, q.z)) { this.release(q.row); this.resto.splice(i, 1); continue; }
      this.gente(q.kind, q.chi, q.row, q.sun, Math.hypot(q.x - this.hero.x, q.z - this.hero.z), 0, q.terra);
    }
    for (const e of this.extras) {
      const go = clamp((T - e.delay) / (laugh ? 0.75 : 0.62), 0, 1);
      const k = ease(go);
      const x = e.x0 + (e.x1 - e.x0) * k;
      const z = e.z0 + (e.z1 - e.z0) * k;
      const target = Math.atan2(this.hero.x - x, this.hero.z - z);
      const rest = this.rests[e.kind].rest;
      let yaw = target;
      if (go < 1) {
        const mv = Math.hypot(e.x1 - e.x0, e.z1 - e.z0);
        p.reset();
        touristPose(p, rest, {
          kind: 'calzini', ph: T * Math.min(16, 5 + mv * 2.2) + e.seed, t: T, still: go <= 0 ? 1 : 0, gawk: 0, eyes: 0, shoulders: 0, feet: 0, vx: 0,
          sweep: 0, sweepSide: 1, bump: -1, seed: e.seed,
        });
        if (go > 0 && go < 0.75 && mv > 1) yaw = Math.atan2(e.x1 - e.x0, e.z1 - e.z0);
      } else if (laugh) laughPose(p, rest, T + e.seed, e.style, e.seed);
      else clapPose(p, rest, T, e.seed, this.gioia);
      let dy = yaw - e.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      e.yaw += dy * Math.min(1, dt * 12);
      if (T < 0.05) e.yaw = yaw;
      const terra = scalino(this.frame.world, x, z);
      solve(p, rest, x, terra, z, e.yaw, e.size, this.store.data, this.store.rowOffset(e.row));
      e.flash = Math.max(0, e.flash - dt * 7);
      if (laugh && e.style === 4 && go >= 1) {
        this.propSlot = 0;
        lastBonePos(B.handL, p3);
        const l = { ...p3 };
        lastBonePos(B.handR, p3);
        v3.set((l.x + p3.x) / 2, (l.y + p3.y) / 2 + 0.06, (l.z + p3.z) / 2);
        const ph = v3.clone();
        e3.set(0, e.yaw, 0);
        this.propOn(this.props.phone, e.row, ph, q4.setFromEuler(e3), one, 1);
        e.nextFlash -= dt;
        if (e.nextFlash <= 0) {
          e.nextFlash = 0.7 + Math.random() * 1.5;
          this.fx.emit(FX.flash, ph.x + Math.sin(e.yaw) * 0.05, ph.y, ph.z + Math.cos(e.yaw) * 0.05, { life: 0.22, s: 0.55, rot: 0 });
          // lo schermo intero sbianca poco e mai più di due volte al secondo
          if (time - this.ultimoLampo > 0.6) {
            this.ultimoLampo = time;
            this.flash = 1;
          }
          this.onFlash?.();
        }
      }
      if (laugh && go >= 1 && Math.random() < dt * 1.6) {
        lastBonePos(B.eyes, p3);
        this.fx.emit(FX.drop, p3.x, p3.y, p3.z, { life: 0.55, s: 0.05, vx: (Math.random() - 0.5) * 2, vz: (Math.random() - 0.5) * 2, vy: 2, g: 7, color: 0x9fdcff });
      }
      if (laugh) {
        // mentre la camera gli gira davanti, chi si trova in mezzo non deve coprire la scena
        const c = cam.cam.position, ux = this.hero.x - c.x, uz = this.hero.z - c.z;
        const q = ((x - c.x) * ux + (z - c.z) * uz) / Math.max(0.01, ux * ux + uz * uz);
        if (q > -0.12 && q < 0.8 && Math.hypot(x - c.x - ux * q, z - c.z - uz * q) < 0.5) continue;
      }
      e.sun = this.sunFor(e, this.frame.world, x, z, dt || 1);
      this.gente(e.kind, e.chi, e.row, e.sun, 0, 0, terra);
    }
    this.flash = Math.max(0, this.flash - dt * 6);
    if (this.props.piccione && laugh) {
      // il piccione guarda, serissimo
      const a = this.frame.yaw + 0.5;
      const px = this.hero.x - Math.sin(a) * 1.35;
      const pz = this.hero.z - Math.cos(a) * 1.35;
      const inn = ease((T - 0.7) / 0.5);
      const tilt = Math.sin(Math.floor(T * 1.7) * 2.4) * 0.5;
      e3.set(0, Math.atan2(this.hero.x - px, this.hero.z - pz) + tilt * 0.35, 0);
      this.rigid(this.props.piccione, 10, v3.set(px, (1 - inn) * 2.2, pz), q4.setFromEuler(e3), new THREE.Vector3(1.25, 1.25, 1.25), 1);
      this.pigeonColor();
    }
    void time; void cam;
  }
  flash = 0;
  private ultimoLampo = -9;
  private pigeonColor(): void {
    if (this.pigeonDone) return;
    this.pigeonDone = true;
    this.store.setColor(10, 11, 0x8a93a6);
    this.store.setColor(10, 6, 0x4f6d7a);
    this.store.setColor(10, 10, 0xd9604c);
    this.store.setColor(10, 9, 0x222222);
    this.store.setColor(9, 7, 0xd9a25f);
    this.store.setColor(9, 6, 0x7a4a3a);
    this.store.setColor(9, SLOT.accC, 0x5d9433);
    this.palDirty = true;
  }
  private pigeonDone = false;

  /** quanto esulta il pubblico: 0 batte le mani, 1 salta con le braccia al cielo */
  private gioia = 0;
  /** il primo momento della festa: chi arriva vestito fa scintille, chi arriva in mutande una nuvoletta */
  botta(addosso: number): void {
    this.gioia = [0, 0, 0.1, 0.3, 0.5, 0.75, 1][addosso];
    const h = this.hero;
    if (addosso >= 3) this.fx.burst(FX.star, h.x, 1.3, h.z, addosso * 7, 2.2 + addosso * 0.45, addosso === 6 ? ORO : FESTOSI, { life: 1, s: 0.15, g: 3.5 });
    else this.fx.burst(FX.puff, h.x, 0.7, h.z, 5, 1.1, [0xffffff], { life: 0.8, s: 0.28, ds: 0.6 });
    if (addosso === 6) this.flash = 1;
  }
  /** Un coriandolo: per chi è mezzo svestito cade lì attorno, per chi è vestito piove su tutta la scena. D'oro solo a chi ha tutto. */
  coriandolo(cam: THREE.PerspectiveCamera, addosso: number): void {
    const c = addosso === 6 && Math.random() < 0.7 ? ORO : FESTOSI, colore = c[(Math.random() * c.length) | 0];
    const moto = { life: 3.2, s: 0.055, g: 1.6, drag: 0.9, vx: (Math.random() - 0.5) * 1.5, vz: (Math.random() - 0.5) * 1.5, vr: 5, color: colore };
    if (addosso < 4 || Math.random() < 0.4) {
      const a = Math.random() * 6.28;
      this.fx.emit(FX.confetti, this.hero.x + Math.sin(a) * 1.8, 3.2 + Math.random(), this.hero.z + Math.cos(a) * 1.8, moto);
      return;
    }
    v3.set(Math.random() * 2.2 - 1.1, 1.08, 0.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(3 + Math.random() * 4).add(cam.position);
    this.fx.emit(FX.confetti, v3.x, v3.y, v3.z, { ...moto, life: 4 });
  }
  /** Un fuoco d'artificio sopra alla gente, sempre dentro l'inquadratura. Dice da che parte è, per il suono. */
  fuoco(cam: THREE.PerspectiveCamera, addosso: number): number {
    const lato = Math.random() * 1.7 - 0.85, lontano = 9 + Math.random() * 6, grande = 0.75 + addosso * 0.07;
    v3.set(lato, 0.25 + Math.random() * 0.62, 0.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(lontano).add(cam.position);
    const { x, y, z } = v3, su = p3dSu.setFromMatrixColumn(cam.matrixWorld, 1), destra = p3dDx.setFromMatrixColumn(cam.matrixWorld, 0);
    const c = addosso === 6 && Math.random() < 0.6 ? ORO : [FUOCHI[(Math.random() * FUOCHI.length) | 0], 0xffffff];
    this.fx.emit(FX.flash, x, y, z, { life: 0.3, s: 1.5 * grande, rot: 0, color: c[0] });
    for (let i = 0; i < 30; i++) {
      // due corone, una larga e una stretta
      const a = (i / 15) * Math.PI * 2 + Math.random() * 0.2, k = (i < 15 ? 5.4 : 3.1) * grande * (0.9 + Math.random() * 0.2), co = Math.cos(a) * k, se = Math.sin(a) * k;
      this.fx.emit(FX.star, x, y, z, { vx: destra.x * co + su.x * se, vy: destra.y * co + su.y * se, vz: destra.z * co + su.z * se, drag: 2.4, g: 1.3, life: 1 + Math.random() * 0.5, s: 0.13 * grande, color: c[i % c.length] });
    }
    return lato;
  }

  /** Prepara i colori fissi (panino, piccione). */
  /**
   * Prova generale dietro la schermata di caricamento: disegna una volta tutto quello che può comparire (segni a terra,
   * coriandoli, mosaico, vestiti in volo...). Così in corsa non c'è più niente da compilare o da caricare.
   */
  prime(r: THREE.WebGLRenderer, cam: THREE.Camera): void {
    this.pigeonDone = false;
    this.pigeonColor();
    const prima: (() => void)[] = [];
    this.scene.traverse((o) => {
      const { visible, frustumCulled } = o, g = (o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry | undefined, n = g?.instanceCount;
      prima.push(() => {
        o.visible = visible;
        o.frustumCulled = frustumCulled;
        if (g && n !== undefined) g.instanceCount = n;
      });
      o.visible = true;
      o.frustumCulled = false;
      if (g?.isInstancedBufferGeometry && !g.instanceCount) g.instanceCount = 1;
    });
    r.render(this.scene, cam);
    for (const f of prima) f();
  }

  cameraYaw(s: number): number {
    return cameraYaw(s);
  }
  static readonly swap = SWAP_S;
  static get levels(): typeof LEVELS { return LEVELS; }
  static readonly nb = NB;
}
