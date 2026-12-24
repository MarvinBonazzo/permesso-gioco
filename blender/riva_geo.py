"""Geometria dell'altra riva: palazzi di Lungarno Torrigiani, argine, Ponte alle Grazie, case alte vicino a Ponte Vecchio, colline.
Una sola maglia con l'atlante riva.png; uv1 = (velo di foschia, luminosità). x = est, z = sud; i palazzi guardano verso di noi (a nord)."""
import json, random
import numpy as np
D = json.load(open('.cache/tex/riva.json')); PVJ = json.load(open('.cache/tex/pv.json')); L = float(D['lato']); PM = D['pm']; C = np.array([100., 4.3, 8.]); rnd = random.Random(4)
ZF = 125.; YA = -7.5

class Maglia:
    def __init__(s): s.p, s.u, s.w, s.f = [], [], [], []
    def quad(s, q, uv, forza=1., velo=None):
        q = [np.asarray(c, float) for c in q]; k = len(s.p); s.p += q; s.u += uv; s.w += [(velo if velo is not None else 1 - np.exp(-max(np.linalg.norm(c - C) - 14, 0) * .00035), forza) for c in q]; s.f += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
def zu(n, a, b, m=1.):          # a: 0 = sinistra, 1 = destra; b: 0 = basso, 1 = alto
    x, y, w, h = D['zone'][n]; return ((x + m + a * (w - 2 * m)) / L, (y + h - m - b * (h - 2 * m)) / L)
def ret(n, a0=0, a1=1, b0=0, b1=1): return [zu(n, a0, b0), zu(n, a1, b0), zu(n, a1, b1), zu(n, a0, b1)]
def rdp(p, e):
    a, b = p[0], p[-1]; d = b - a; l = np.hypot(*d) + 1e-9; q = np.abs(d[0] * (p[:, 1] - a[1]) - d[1] * (p[:, 0] - a[0])) / l; i = int(q.argmax()); return np.array([a, b]) if q[i] < e or len(p) < 3 else np.concatenate([rdp(p[:i + 1], e)[:-1], rdp(p[i:], e)])

FIANCO = dict(ocra='t_ocrap', archi='t_crema', angolo='t_chiaro', bianco='t_chiaro', timpani='t_crema', basso='t_crema', rosso='t_rossop', rosa='t_rossop', torre='t_crema', loggia='t_crema', giallo='t_ocrap', villa='t_crema', spigolo='t_ocrap')
def palazzo(m, n, a, b, h, z=ZF, tetto=True, sporto=1.0):
    m.quad([(b, 0, z), (a, 0, z), (a, h, z), (b, h, z)], ret(n)); t = FIANCO[n]
    for x in (a, b): m.quad([(x, 0, z), (x, 0, z + 12), (x, h, z + 12), (x, h, z)], ret(t), .66 if x == a else .8)
    if not tetto: m.quad([(b, h, z - .15), (a, h, z - .15), (a, h + .3, z - .15), (b, h + .3, z - .15)], ret(t), .8); return
    e = .35; m.quad([(b + e, h, z), (a - e, h, z), (a - e, h - .05, z - sporto), (b + e, h - .05, z - sporto)], ret('t_scuro'), .8); m.quad([(b + e, h - .05, z - sporto), (a - e, h - .05, z - sporto), (a - e, h + .2, z - sporto), (b + e, h + .2, z - sporto)], ret('t_scuro'), 1.)
    w = b - a + 2 * e; k = max(1, round(w / 20)); ins = min(4., w * .3); y0, y1, z0, z1 = h + .2, h + 2.5, z - sporto, z + 7
    for i in range(k):
        s0, s1 = i / k, (i + 1) / k; X = lambda s: b + e - w * s; T = lambda s: b + e - ins - (w - 2 * ins) * s; m.quad([(X(s0), y0, z0), (X(s1), y0, z0), (T(s1), y1, z1), (T(s0), y1, z1)], ret('tetto', 0, 1) if i % 2 == 0 else ret('tetto', 1, 0), 1.05)
    for xe, xt in ((b + e, b + e - ins), (a - e, a - e + ins)): m.quad([(xe, y0, z0), (xe, y0, z1 + 5), (xt, y1, z1), (xt, y1, z1)], ret('tetto', 0, .6), .8)
    for _ in range(max(1, round(w / 9))):            # comignoli: spezzano la linea dei tetti
        x = rnd.uniform(a + 2.5, b - 2.5); q = rnd.uniform(.25, .8); y = y0 + (y1 - y0) * q; zz = z0 + (z1 - z0) * q; l, al = rnd.uniform(.5, .9), rnd.uniform(1., 1.7)
        m.quad([(x + l, y - .4, zz), (x, y - .4, zz), (x, y + al, zz), (x + l, y + al, zz)], ret('muro'), 1.5); m.quad([(x, y - .4, zz), (x, y - .4, zz + .6), (x, y + al, zz + .6), (x, y + al, zz)], ret('muro'), 1.1); m.quad([(x + l, y - .4, zz), (x + l, y - .4, zz + .6), (x + l, y + al, zz + .6), (x + l, y + al, zz)], ret('muro'), 1.7)
        m.quad([(x + l + .12, y + al, zz - .1), (x - .12, y + al, zz - .1), (x - .12, y + al + .18, zz - .1), (x + l + .12, y + al + .18, zz - .1)], ret('tetto', .1, .2, .2, .6), 1.)

def riva():
    m = Maglia()
    # ---- case alte sull'acqua, fino a Ponte Vecchio ----
    c = D['case']; W = D['dim']['case'][0]; top = np.array(c['top'], float); pr = rdp(np.stack([np.arange(len(top)) * c['passo'], top], 1), 1.0); hz = D['zone']['case'][3]; wz = D['zone']['case'][2]
    def casa(pos, u0, u1, forza=1.):         # pos(u) -> (x, z); solo il tratto fra u0 e u1
        P = pr.copy(); uu = P[:, 0] / PM; tagli = np.unique(np.clip(np.concatenate([[u0, u1], uu]), min(u0, u1), max(u0, u1))); ti = np.interp(tagli, uu, P[:, 1])
        for (a, ta), (b, tb) in zip(zip(tagli, ti), zip(tagli[1:], ti[1:])):
            if b - a < .02: continue
            ta2 = np.interp(a + 1e-3, uu, P[:, 1]); tb2 = np.interp(b - 1e-3, uu, P[:, 1]); y = lambda t: c['v1'] - t / PM - .3; xa, za = pos(a); xb, zb = pos(b); g = lambda q, t: zu('case', q * PM / wz, 1 - t / hz, .5)
            m.quad([(xa, y(hz), za), (xb, y(hz), zb), (xb, y(tb2), zb), (xa, y(ta2), za)], [g(a, hz), g(b, hz), g(b, tb2), g(a, ta2)], forza)
    # la seconda metà, a specchio, comincia 4 cm dentro alla prima: solo accostate lasciavano una fila di puntini di cielo
    casa(lambda u: (-12 - u, 111.5), 0, W); casa(lambda u: (-11.96 - W - (W - u) * (17.86 / 17.8), 111.51), W, W - 17.8); casa(lambda u: (-75., 111.5 - (W - 17.8 - u)), W - 17.8, W - 17.8 - 13.5, .92)
    casa(lambda u: (-12., 124. - (u - 3.4)), 3.4, 15.9, .8)      # il fianco che si vede arrivando da est, e le case dietro
    m.quad([(-12.02, 0, 144.5), (-12.02, 0, 124), (-12.02, 15.4, 124), (-12.02, 15.4, 144.5)], ret('timpani'), .85); m.quad([(-12.02, 0, 163), (-12.02, 0, 144.5), (-12.02, 19, 144.5), (-12.02, 19, 163)], ret('angolo'), .85)
    m.quad([(-1., 0, 143), (-17., 0, 143), (-17., 19, 143), (-1., 19, 143)], ret('vicolo'), 1.25)
    # ---- palazzi: a sinistra nella foto = est ----
    for n, a, b, h, t in (('ocra', -4, 41, 23, 1), ('archi', 41.6, 57.6, 17, 1), ('angolo', 58, 78, 19, 1), ('bianco', 78, 99.5, 24, 1), ('timpani', 99.5, 120, 15.4, 1), ('basso', 120, 133, 6.6, 1), ('rosso', 133, 150.5, 14, 0), ('rosa', 150.5, 160, 13, 1), ('torre', 160, 164.2, 16, 1), ('loggia', 164.2, 181.2, 12, 0), ('giallo', 181.2, 193.2, 11.4, 1), ('villa', 193.2, 201.8, 15, 1), ('spigolo', 249, 258, 19, 1)): palazzo(m, n, a, b, h, tetto=bool(t), z=ZF + (.4 if n in ('basso', 'torre') else 0))
    m.quad([(248.95, 0, ZF), (248.95, 0, ZF + 11), (248.95, 18, ZF + 11), (248.95, 18, ZF)], ret('fianco'))
    g = np.array(D['giardino']); g = g[np.argsort(g[:, 0], kind='stable')]; gw, gh = D['dim']['giardino']
    for (xa, ya), (xb, yb) in zip(g, g[1:]):
        if xb - xa > .02: m.quad([(248.8 - xa, 0, 127), (248.8 - xb, 0, 127), (248.8 - xb, yb, 127), (248.8 - xa, ya, 127)], [zu('giardino', xa / gw, 0), zu('giardino', xb / gw, 0), zu('giardino', xb / gw, yb / gh), zu('giardino', xa / gw, ya / gh)])
    # ---- argine, Ponte alle Grazie ----
    x = -12.
    for i in range(7): x1 = min(x + 80, 520); e = (x1 - x) / 80; m.quad([(x1, -7.95, 113), (x, -7.95, 113), (x, 1.05, 113), (x1, 1.05, 113)], ret('argine', 0, e) if i % 2 == 0 else ret('argine', e, 0)); x = x1
    m.quad([(262, -7.6, 12.9), (262, -7.6, 113), (262, 1.0, 113), (262, 1.0, 12.9)], ret('grazie'), 1.0); m.quad([(278, -.5, 12.9), (278, -.5, 113), (278, 1.0, 113), (278, 1.0, 12.9)], ret('grazie', 0, 1, .9, .98), .9); m.quad([(262, .99, 12.9), (262, .99, 113), (262.4, .99, 113), (262.4, .99, 12.9)], ret('t_crema'), .9)
    m.quad([(330, -.04, -60), (330, -.04, 12.9), (520, -.04, 12.9), (520, -.04, -60)], ret('t_asfalto'), .8); m.quad([(330, -7.6, 12.9), (520, -7.6, 12.9), (520, .4, 12.9), (330, .4, 12.9)], ret('argine', 0, 1), .8)
    # ---- colline: cilindro attorno al lungarno ----
    pn = D['pan']; R, O = 420., np.array([85., 4., 7.]); top = np.array(pn['top'], float); col = np.arange(len(top)) * pn['passo']; n = pn['n']; col = np.minimum(col, n); H = 375.
    pt = lambda i, r: (lambda a: O + (R * np.cos(a), R * np.tan(np.radians(pn['q1'] - r / pn['gq'])), R * np.sin(a)))(np.radians(pn['az0'] + i / pn['gx']))
    for j, (z, a) in enumerate(zip(('pan0', 'pan1'), pn['tagli'])):
        b = pn['tagli'][j + 1] if j + 1 < len(pn['tagli']) else n; s = (col >= a) & (col <= b); q = np.stack([col[s], top[s]], 1); q = np.concatenate([[[a, np.interp(a, col, top)]], q, [[b, np.interp(b, col, top)]]]); q = q[np.concatenate([[True], np.diff(q[:, 0]) > 0])]; r = rdp(q, 1.3); extra = np.arange(a, b, 90.); xs = np.unique(np.concatenate([r[:, 0], extra])); ys = np.interp(xs, r[:, 0], r[:, 1]); zx, zy = D['zone'][z][:2]; g = lambda i, r_: ((zx + i - a) / L, (zy + r_) / L)
        for i0, i1, t0, t1 in zip(xs, xs[1:], ys, ys[1:]):
            m.quad([pt(i0, H), pt(i1, H), pt(i1, t1), pt(i0, t0)], [g(i0, H - 1), g(i1, H - 1), g(i1, t1), g(i0, t0)], 1., .05)
            # fin sotto al pelo dell'acqua, a specchio: se no fra il fiume e le colline resta un filo di cielo
            m.quad([pt(i0, H + 20), pt(i1, H + 20), pt(i1, H), pt(i0, H)], [g(i0, H - 21), g(i1, H - 21), g(i1, H - 1), g(i0, H - 1)], 1., .05)
    print('riva', len(m.p), 'vertici', len(m.f), 'triangoli'); return dict(pos=np.array(m.p), uv=np.array(m.u), uv1=np.clip(np.array(m.w) * [1, .5], 0, 1), tri=np.array(m.f))

def ponte():
    """Ponte Vecchio: una lastra sola, ritagliata sul profilo dei tetti"""
    P = np.array(PVJ['profilo']); (u0, u1), (v0, v1) = PVJ['u'], PVJ['v']; p, u, f = [], [], []; pos = lambda a, b: (-75., YA + .87 * b, 94 - .87 * a); w = lambda a, b: ((a - u0) / (u1 - u0), (v1 - b) / (v1 - v0))
    for (a, ta), (b, tb) in zip(P, P[1:]):
        if b - a < .01: continue
        k = len(p); p += [pos(a, v0), pos(b, v0), pos(b, tb), pos(a, ta)]; u += [w(a, v0), w(b, v0), w(b, tb), w(a, ta)]; f += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    return dict(pos=np.array(p), uv=np.array(u), tri=np.array(f))
if __name__ == '__main__': r = riva(); p = ponte(); print(r['pos'].min(0), r['pos'].max(0), p['pos'].min(0), p['pos'].max(0))
