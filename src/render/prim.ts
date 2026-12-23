/** Costruisce corpi con sfere, capsule e scatole, già legati alle ossa. Serve per il prototipo e per i piccoli oggetti. */
import * as THREE from 'three';

type V3 = [number, number, number];

export class PrimBuilder {
  private pos: number[] = [];
  private nor: number[] = [];
  private uv: number[] = [];
  private si: number[] = [];
  private sw: number[] = [];
  private idx: number[] = [];
  private asp = 0;
  /** k = finezza: 1 da vicino, circa la metà per chi è lontano */
  constructor(private k = 1) {}

  add(g: THREE.BufferGeometry, m: THREE.Matrix4, bone: number, slot: number, ao = 1): this {
    g = g.clone().applyMatrix4(m);
    const base = this.pos.length / 3;
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nor.push(n.getX(i), n.getY(i), n.getZ(i));
      const shade = ao * (0.82 + 0.18 * Math.max(-1, Math.min(1, n.getY(i))));
      this.uv.push(slot, shade);
      this.si.push(bone, 0, 0, 0);
      this.sw.push(1, 0, this.asp, 0);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(base + g.index.getX(i));
    else for (let i = 0; i < p.count; i++) this.idx.push(base + i);
    return this;
  }
  /** Da qui in poi le forme sono di un solo personaggio del guardaroba (0 = di tutti); `mezzo` = le lascia quando scende. */
  solo(id: number, mezzo = false): this {
    this.asp = id ? id + (mezzo ? 64 : 0) : 0;
    return this;
  }
  /** Solido di rivoluzione: gonne, grembiuli, bottiglie. `pts` = [altezza, raggio] dal basso in alto. */
  tornito(bone: number, slot: number, pts: [number, number][], seg = 18, c: V3 = [0, 0, 0], prof = 1, ao = 1): this {
    seg = Math.max(7, Math.round(seg * this.k));
    const g = new THREE.LatheGeometry(pts.map(([y, r]) => new THREE.Vector2(r, y)), seg);
    return this.add(g, new THREE.Matrix4().compose(new THREE.Vector3(...c), new THREE.Quaternion(), new THREE.Vector3(1, 1, prof)), bone, slot, ao);
  }
  /** Anello sdraiato attorno al corpo; `s` lo schiaccia per seguire una testa o una pancia. */
  anello(bone: number, slot: number, c: V3, R: number, r: number, s: V3 = [1, 1, 1], seg = 22, rot: V3 = [0, 0, 0]): this {
    const g = new THREE.TorusGeometry(R, r, Math.max(5, Math.round(9 * this.k)), Math.max(8, Math.round(seg * this.k)));
    g.rotateX(Math.PI / 2);
    return this.add(g, new THREE.Matrix4().compose(new THREE.Vector3(...c), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...s)), bone, slot);
  }
  ball(bone: number, slot: number, c: V3, r: V3 | number, seg = 14): this {
    const s = typeof r === 'number' ? [r, r, r] : r;
    seg = Math.max(6, Math.round(seg * this.k));
    return this.add(new THREE.SphereGeometry(1, seg, Math.max(this.k < 1 ? 4 : 6, (seg * 0.7) | 0)), new THREE.Matrix4().compose(new THREE.Vector3(...c), new THREE.Quaternion(), new THREE.Vector3(s[0], s[1], s[2])), bone, slot);
  }
  tube(bone: number, slot: number, a: V3, b: V3, r0: number, r1 = r0, seg = 10): this {
    const A = new THREE.Vector3(...a);
    const D = new THREE.Vector3(...b).sub(A);
    const len = D.length();
    seg = Math.max(5, Math.round(seg * this.k));
    const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, this.k < 1);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.clone().normalize());
    this.add(g, new THREE.Matrix4().compose(A.clone().addScaledVector(D, 0.5), q, new THREE.Vector3(1, 1, 1)), bone, slot);
    seg = Math.round(seg / this.k);
    // da lontano basta una pallina per giuntura
    if (this.k >= 1) this.ball(bone, slot, a, r0, seg);
    return this.ball(bone, slot, b, r1, seg);
  }
  /** Guscio aperto: ellissoide che copre solo da `da` a `a` radianti attorno al corpo (0 = davanti, positivo = sinistra di chi lo porta). */
  guscio(bone: number, slot: number, c: V3, r: V3, da: number, a: number, t0 = 0, t1 = Math.PI, seg = 18, ao = 1): this {
    seg = Math.max(6, Math.round(seg * this.k));
    const g = new THREE.SphereGeometry(1, seg, Math.max(6, (seg * 0.7) | 0), Math.PI / 2 + da, a - da, t0, t1 - t0);
    return this.add(g, new THREE.Matrix4().compose(new THREE.Vector3(...c), new THREE.Quaternion(), new THREE.Vector3(...r)), bone, slot, ao);
  }
  /** Striscia di stoffa che passa per i punti dati (larga lungo x). */
  striscia(bone: number, slot: number, pts: V3[], w: number, sp: number, ao = 1): this {
    for (let i = 1; i < pts.length; i++) {
      const A = new THREE.Vector3(...pts[i - 1]), D = new THREE.Vector3(...pts[i]).sub(A), len = D.length();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), D.clone().normalize());
      this.add(new THREE.BoxGeometry(w, len + sp * 0.8, sp), new THREE.Matrix4().compose(A.addScaledVector(D, 0.5), q, new THREE.Vector3(1, 1, 1)), bone, slot, ao);
    }
    return this;
  }
  box(bone: number, slot: number, c: V3, s: V3, rot: V3 = [0, 0, 0]): this {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot));
    return this.add(new THREE.BoxGeometry(...s), new THREE.Matrix4().compose(new THREE.Vector3(...c), q, new THREE.Vector3(1, 1, 1)), bone, slot);
  }
  cyl(bone: number, slot: number, c: V3, r0: number, r1: number, h: number, seg = 14, rot: V3 = [0, 0, 0]): this {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot));
    seg = Math.max(6, Math.round(seg * this.k));
    return this.add(new THREE.CylinderGeometry(r1, r0, h, seg), new THREE.Matrix4().compose(new THREE.Vector3(...c), q, new THREE.Vector3(1, 1, 1)), bone, slot);
  }
  /** Corda tesa fra due ossa diverse: ogni capo segue il suo. */
  fune(slot: number, b0: number, a: V3, b1: number, b: V3, r: number, seg = 5): this {
    const base = this.pos.length / 3;
    for (const [bone, c] of [[b0, a], [b1, b]] as [number, V3][]) {
      for (let i = 0; i < seg; i++) {
        const t = (i / seg) * Math.PI * 2;
        this.pos.push(c[0], c[1] + Math.cos(t) * r, c[2] + Math.sin(t) * r);
        this.nor.push(0, Math.cos(t), Math.sin(t));
        this.uv.push(slot, 0.95);
        this.si.push(bone, 0, 0, 0);
        this.sw.push(1, 0, this.asp, 0);
      }
    }
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      this.idx.push(base + i, base + j, base + seg + i, base + j, base + seg + j, base + seg + i);
    }
    return this;
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.idx);
    return g;
  }
}
