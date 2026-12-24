/** Costruisce corpi con sfere, capsule e scatole, già legati alle ossa. Serve per il prototipo e per i piccoli oggetti. */
import * as THREE from 'three';
import { B } from './rig';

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
  anello(bone: number, slot: number, c: V3, R: number, r: number, s: V3 = [1, 1, 1], seg = 22, rot: V3 = [0, 0, 0], ao = 1): this {
    const g = new THREE.TorusGeometry(R, r, r < 0.02 ? Math.max(4, Math.round(6 * this.k)) : Math.max(5, Math.round(9 * this.k)), Math.max(8, Math.round(seg * this.k)));
    g.rotateX(Math.PI / 2);
    return this.add(g, new THREE.Matrix4().compose(new THREE.Vector3(...c), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...s)), bone, slot, ao);
  }
  /**
   * Superficie a griglia: `f(u, v)` è il punto (u gira da davanti verso la sua sinistra, v scende),
   * `ossa` dice a quali due ossa è legato e quanto alla prima.
   */
  tela(slot: number, nu: number, nv: number, f: (u: number, v: number) => V3, ossa: (u: number, v: number) => [number, number, number], ao: (u: number, v: number) => number, norm?: (p: V3) => V3): this {
    const base = this.pos.length / 3, e = 1e-3;
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const u = i / nu, v = j / nv, p = f(u, v);
        const n = new THREE.Vector3();
        if (norm) n.set(...norm(p));
        else {
          const du = new THREE.Vector3(...f(u + e, v)).sub(new THREE.Vector3(...f(u - e, v)));
          const dv = new THREE.Vector3(...f(u, Math.min(1, v + e))).sub(new THREE.Vector3(...f(u, Math.max(0, v - e))));
          n.crossVectors(dv, du);
        }
        n.normalize();
        this.pos.push(...p);
        this.nor.push(n.x, n.y, n.z);
        this.uv.push(slot, ao(u, v) * (0.82 + 0.18 * n.y));
        const [b0, b1, w] = ossa(u, v);
        this.si.push(b0, b1, 0, 0);
        this.sw.push(w, 1 - w, this.asp, 0);
      }
    }
    const r = nu + 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * r + i;
      this.idx.push(a, a + r, a + 1, a + 1, a + r, a + r + 1);
    }
    return this;
  }
  /**
   * Gonna o veste, legata ai quattro teli che si muovono col passo. `pts` = [altezza, raggio x, raggio z, centro z]
   * dall'alto in basso; `pieghe` = quanto sono profonde all'orlo (m).
   */
  gonna(slot: number, pts: [number, number, number, number][], pieghe = 0.03, seg = 56, ao = 1): this {
    const giro = [B.teloA, B.teloL, B.teloD, B.teloR];
    const a = (v: number): [number, number, number, number] => {
      const q = Math.min(pts.length - 1.0001, Math.max(0, v * (pts.length - 1))), i = Math.floor(q), k = q - i;
      return pts[i].map((c, j) => c + (pts[i + 1][j] - c) * k) as [number, number, number, number];
    };
    const onda = (t: number): number => 0.66 * Math.cos(11 * t + 0.9 * Math.sin(2 * t)) + 0.34 * Math.cos(17 * t + 1.3);
    return this.tela(
      slot, Math.max(12, Math.round(seg * this.k)), pts.length - 1,
      (u, v) => {
        const t = u * Math.PI * 2, [y, rx, rz, zc] = a(v), o = onda(t) * pieghe * v ** 1.3;
        return [Math.sin(t) * (rx + o), y, zc + Math.cos(t) * (rz + o)];
      },
      (u) => {
        const q = u * 4, i = Math.floor(q), k = q - i;
        return [giro[i % 4], giro[(i + 1) % 4], 1 - k * k * (3 - 2 * k)];
      },
      (u, v) => ao * (1 - 0.34 * Math.min(1, pieghe * 40) * v * (0.5 - 0.5 * onda(u * Math.PI * 2))),
    );
  }
  /** Busto di stoffa liscio, dal collo alla vita: segue petto, pancia e bacino senza la piega in mezzo. `pts` come in gonna(). */
  busto(slot: number, pts: [number, number, number, number][], seg = 40, ao = 1): this {
    const n = pts.length - 1;
    const a = (v: number): [number, number, number, number] => {
      const q = Math.min(n - 1e-4, Math.max(0, v * n)), i = Math.floor(q), k = q - i;
      const c = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(n, i + 2)]];
      return pts[i].map((_, j) => 0.5 * (2 * c[1][j] + (c[2][j] - c[0][j]) * k + (2 * c[0][j] - 5 * c[1][j] + 4 * c[2][j] - c[3][j]) * k * k + (3 * c[1][j] - c[0][j] - 3 * c[2][j] + c[3][j]) * k ** 3)) as [number, number, number, number];
    };
    return this.tela(
      slot, Math.max(10, Math.round(seg * this.k)), Math.max(6, Math.round(14 * this.k)),
      (u, v) => { const t = u * Math.PI * 2, [y, rx, rz, zc] = a(v); return [Math.sin(t) * rx, y, zc + Math.cos(t) * rz]; },
      (_, v) => {
        const y = a(v)[0], k = (g: number, h: number): number => Math.max(0, Math.min(1, (y - g) / (h - g)));
        return y > 0.86 ? [B.chest, B.belly, k(0.86, 1.02)] : [B.belly, B.hips, k(0.7, 0.86)];
      },
      () => ao,
    );
  }
  /** Tubo che passa liscio per i punti dati, col raggio che cambia: cordoni, punte, montature. `rif` = una direzione mai parallela al percorso. */
  serpe(bone: number, slot: number, pts: V3[], r: number[], seg = 8, passi = 5, rif: V3 = [0, 1, 0]): this {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), n = pts.length - 1;
    const R = new THREE.Vector3(...rif), T = new THREE.Vector3(), A = new THREE.Vector3(), D = new THREE.Vector3();
    this.tela(
      slot, Math.max(4, Math.round(seg * this.k)), Math.max(n, Math.round(n * passi * this.k)),
      (u, v) => {
        const q = Math.min(1, Math.max(0, v)), i = Math.min(n - 1, Math.floor(q * n)), k = q * n - i, t = u * Math.PI * 2;
        const o = c.getPoint(q);
        c.getTangent(q, T);
        A.crossVectors(R, T).normalize();
        D.crossVectors(A, T);
        const g = r[i] + (r[i + 1] - r[i]) * k;
        return [o.x + g * (Math.cos(t) * A.x + Math.sin(t) * D.x), o.y + g * (Math.cos(t) * A.y + Math.sin(t) * D.y), o.z + g * (Math.cos(t) * A.z + Math.sin(t) * D.z)];
      },
      () => [bone, 0, 1], () => 1,
    );
    for (const i of [0, n]) if (r[i] > 0.004) this.ball(bone, slot, pts[i], r[i], seg);
    return this;
  }
  /** Calotta che segue un ellissoide e finisce dove dice `fino` (radianti dalla cima): attaccature dei capelli, cuffie. */
  calotta(bone: number, slot: number, c: V3, r: V3, fino: (giro: number) => number, seg = 40, righe = 12, ao = 1): this {
    return this.tela(
      slot, Math.max(10, Math.round(seg * this.k)), Math.max(4, Math.round(righe * this.k)),
      (u, v) => {
        const g = u * Math.PI * 2, t = 0.02 + v * (fino(g) - 0.02);
        return [c[0] + r[0] * Math.sin(t) * Math.sin(g), c[1] + r[1] * Math.cos(t), c[2] + r[2] * Math.sin(t) * Math.cos(g)];
      },
      () => [bone, 0, 1],
      () => ao,
      (p) => [(p[0] - c[0]) / r[0] ** 2, (p[1] - c[1]) / r[1] ** 2, (p[2] - c[2]) / r[2] ** 2],
    );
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
