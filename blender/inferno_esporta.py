"""Il percorso segreto: dai dati di inferno.py ai file per il gioco (.cache/uscita/inferno/*). Si lancia con il Python del progetto."""
import sys, json, os; sys.path[:0] = ['blender', 'blender/foto']
import numpy as np, cv2
from esporta import *
OUT = '.cache/uscita/inferno'; os.makedirs(OUT, exist_ok=True); COT = '.cache/cotto'; TEX = '.cache/tex'
D = json.load(open(COT + '/inferno.json')); M = np.load(COT + '/inferno_mesh.npz'); LV = dict(np.load(COT + '/inferno_luce.npz')); FAC = json.load(open(TEX + '/facciate.json')); IT = json.load(open(TEX + '/inferno.json')); SC, LA = 5.2, 2048.
def morbida(L, tetto=3.2):
    """i punti accanto al fuoco non bruciano: sopra a `tetto`/2 la luce si comprime e tiene il suo colore"""
    L = np.maximum(np.asarray(L, np.float32), 0); m = np.maximum(L.max(-1), 1e-5)[..., None]; a = tetto / 2; return L * np.where(m > a, (a + (tetto - a) * (1 - np.exp(-(m - a) / (tetto - a)))) / m, 1)
def netta(L, perno=.30, forza=.5, colore=1.18):
    """più stacco fra dove arriva il fuoco e dove no, e un filo più di colore"""
    l = np.maximum(L @ LUMA, 1e-5)[..., None]; k = np.clip(l / perno, .02, 4) ** forza; return np.maximum(l + (L - l) * colore, 0) * k
def normali(p, t): n = np.zeros_like(p); q = p[t]; f = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); [np.add.at(n, t[:, i], f) for i in range(3)]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def saldata(p, L):
    """i vertici divisi solo per il disegno prendono la stessa luce"""
    _, inv = np.unique(np.round(p * 100).astype(int), axis=0, return_inverse=True); inv = inv.ravel(); s = np.zeros((inv.max() + 1, 3)); n = np.zeros(inv.max() + 1); np.add.at(s, inv, L); np.add.at(n, inv, 1); return (s / n[:, None])[inv].astype(np.float32)
def spiana(p, t, L, giri=2):
    """via il rumore della cottura e i vertici finiti dentro ad altre rocce"""
    _, i, inv = np.unique(np.round(p * 100).astype(int), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); q = inv[t]; l = saldata(p, L)[i]; e = np.concatenate([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
    for g in range(giri):
        w = np.where(l[e[:, 1]].mean(-1) < .012, .02, 1.); s = np.zeros_like(l); n = np.zeros(len(l)); np.add.at(s, e[:, 0], l[e[:, 1]] * w[:, None]); np.add.at(n, e[:, 0], w); m = s / np.maximum(n, 1e-6)[:, None]; k = np.where(l.mean(-1) < .012, .95, .45)[:, None]; l = l * (1 - k) + m * k
    return l[inv].astype(np.float32)
# ---- carte della luce
f = np.load(COT + '/inferno_f.npy').astype(np.float32); f = riempi(f, f.sum(-1) < .006, 40); f = morbida(netta(cv2.bilateralFilter(f, 5, .3, 1.8), .24)); cv2.imwrite(OUT + '/luce_f.png', codifica(f, SC)[..., ::-1])
s = np.load(COT + '/inferno_s.npy').astype(np.float32); s = riempi(s, s.sum(-1) < .006, 8); s = morbida(netta(cv2.bilateralFilter(s, 5, .3, 1.8), .26, .35)); cv2.imwrite(OUT + '/luce_s.png', codifica(s, SC)[..., ::-1]); print('luce terra', np.percentile(s @ LUMA, [5, 50, 95]).round(3), 'facciate', np.percentile(f @ LUMA, [5, 50, 95]).round(3))
# quanto è accesa la strada a ogni metro, e di che colore: serve ai personaggi
u, p = M['terra_l'], M['terra_p']; H, W = s.shape[:2]; luci = []
for z in np.arange(108, -521, -4.):
    v = []
    for q in M['terra_t']:
        a = p[q]
        if a[:, 2].max() < z or a[:, 2].min() > z: continue
        A = np.array([a[1] - a[0], a[2] - a[0]])[:, [0, 2]].T
        for x in (-2., -1, 0, 1, 2.):
            b = np.linalg.solve(A, np.array([x, z]) - a[0, [0, 2]])
            if b.min() > -1e-6 and b.sum() < 1 + 1e-6: c = u[q[0]] + b[0] * (u[q[1]] - u[q[0]]) + b[1] * (u[q[2]] - u[q[0]]); v.append(s[min(H - 1, int(c[1] * H)), min(W - 1, int(c[0] * W))])
    luci.append([round(float(t), 3) for t in np.mean(v, 0)] if v else luci[-1])
# ---- modelli
mm = {}
RN = normali(M['rocce_p'], M['rocce_t']); RL = morbida(netta(spiana(M['rocce_p'], M['rocce_t'], LV['rocce']), .34, .7)); col = np.sqrt(np.clip(RL / SC, 0, 1))
# la gola è a fette: quelle rimaste alle spalle non si disegnano
FETTE = [200, 92, 52, 14, -24, -62, -200]; cz = M['rocce_p'][M['rocce_t']].mean(1)[:, 2]; ghiaccio = M['rocce_c'] == 2
for n, q in [(f'gola_{i}', ~ghiaccio & (cz <= FETTE[i]) & (cz > FETTE[i + 1])) for i in range(6)] + [('cocito', ghiaccio)]: t = M['rocce_t'][q]; k, r = np.unique(t, return_inverse=True); mm['r_' + n] = dict(pos=M['rocce_p'][k], uv=M['rocce_u'][k] * [1, -1] + [0, 1], col=col[k], tri=r.reshape(-1, 3))
t = M['terra_t']; m = M['terra_m']
for i, n in ((0, 'strada'), (1, 'ghiaccio')): k, r = np.unique(t[m == i], return_inverse=True); mm[n] = dict(pos=p[k], uv=M['terra_u'][k] * [1, -1], uv1=u[k], tri=r.reshape(-1, 3))
KL = scopri(M['kit_p'], M['kit_n'], M['kit_t'], LV['kit']); KL = morbida(netta(KL, .3, .5)); ku = M['kit_u']; g = lambda z, m_=.002: (lambda x, y, w, h: (ku[:, 0] > x / LA - m_) & (ku[:, 0] < (x + w) / LA + m_) & (1 - ku[:, 1] > y / LA - m_) & (1 - ku[:, 1] < (y + h) / LA + m_))(*IT['mura'][z])
KL[g('brace', 0)] = SC * .9; KL[g('scritta')] = np.array([1.5, .92, .56])
kp, kt = M['kit_p'].copy(), M['kit_t']
# mai due facce sullo stesso piano: tremolano. Avanti di tre centimetri i conci in mezzo sopra gli archi, su di otto millimetri i lati corti dei bordi delle arche
qk = kp[:len(kp) // 4 * 4].reshape(-1, 4, 3); ax = np.abs(qk[..., 0]); zm = qk[..., 2].mean(1); ym = qk[..., 1].min(1); est = np.ptp(qk, axis=1)
for z, sp in ((86., 2.6), (-100., 3.), (-300., 3.)):
    m = (ax.max(1) < .605) & ((ax.min(1) > .5) | (est[:, 0] > 1.)) & (ym > 7.8) & (ym < 12.6); av = m & (np.abs(zm - z) < .5); di = m & (np.abs(zm - z + sp) < .5); qk[av, :, 2] += .03; qk[di, :, 2] -= .03; print('conci in mezzo', int(av.sum()), int(di.sum()))
m = (np.abs(qk[..., 1] - .74) < .006).all(1) & (est[:, 0] > est[:, 2]); qk[m, :, 1] += .008; print('bordi', int(m.sum()))
# il retro della lastra scritta: a conci come il resto del muro
m = (np.abs(qk[..., 2] - 83.1) < .03).all(1) & (est[:, 0] > 7.9); assert m.sum() == 1, m.sum(); r = qk[m][0]; ra, rb = r.min(0), r.max(0); kn = M['kit_n'].reshape(-1, 4, 3)[:, 0]
vicini = (kn[:, 2] < -.9) & (np.abs(zm - 83.4) < .4) & (ym > 5) & (ym < 9) & (ax.min(1) < 6); lm = np.median(KL.reshape(-1, 4, 3)[vicini].reshape(-1, 3), 0); print('retro', int(vicini.sum()), lm.round(2)); via = np.nonzero(m)[0][0]
x0, y0, w0, h0 = IT['mura']['conci']; rr = np.random.default_rng(5); np_, nu_, nl_, nt_ = [], [], [], []
def lastra(xa, xb, ya, yb, z, l):
    n = len(np_) * 4; a, b = min(.98, (xb - xa) / 3.4), min(.98, (yb - ya) / 3.4); s, t = rr.uniform(.01, .99 - a), rr.uniform(.01, .99 - b)
    np_.append([(xb, ya, z), (xa, ya, z), (xa, yb, z), (xb, yb, z)]); nu_.append([((x0 + u * w0) / LA, 1 - (y0 + v * h0) / LA) for u, v in ((s, t + b), (s + a, t + b), (s + a, t), (s, t))]); nl_.append([l] * 4); nt_.extend([(n, n + 1, n + 2), (n, n + 2, n + 3)])
lastra(ra[0], rb[0], ra[1], rb[1], 83.14, lm * .12)
for i in range(3):
    hh = (rb[1] - ra[1]) / 3; xs = [ra[0]] + [ra[0] + (rb[0] - ra[0]) * (j + (.5 if i % 2 else 0)) / 6 for j in range(0 if i % 2 else 1, 6)] + [rb[0]]
    for a, b in zip(xs, xs[1:]): lastra(a + .02, b - .02, ra[1] + i * hh + .02, ra[1] + (i + 1) * hh - .02, 83.06, lm * rr.uniform(.88, 1.1))
kt = kt[~(kt // 4 == via).all(1)]; b = len(kp); kp = np.concatenate([kp, np.reshape(np_, (-1, 3))]); ku = np.concatenate([ku, np.reshape(nu_, (-1, 2))]); KL = np.concatenate([KL, np.reshape(nl_, (-1, 3))]); kt = np.concatenate([kt, np.array(nt_) + b]); cz = kp[kt].mean(1)[:, 2]
for n, q in (('k_gola', cz > -92), ('k_dite', (cz <= -92) & (cz > -296)), ('k_cocito', cz <= -296)): k, r = np.unique(kt[q], return_inverse=True); mm[n] = dict(pos=kp[k], uv=ku[k] * [1, -1] + [0, 1], col=np.sqrt(np.clip(KL[k] / SC, 0, 1)), tri=r.reshape(-1, 3))
SL = morbida(spiana(M['statue_p'], M['statue_t'], LV['statue'], 1)); k0 = mm['k_gola']; b = len(k0['pos']); mm['k_gola'] = dict(pos=np.concatenate([k0['pos'], M['statue_p']]), uv=np.concatenate([k0['uv'], M['statue_u'] * [1, -1] + [0, 1]]), col=np.concatenate([k0['col'], np.sqrt(np.clip(SL * 1.2 / SC, 0, 1))]), tri=np.concatenate([k0['tri'], M['statue_t'] + b]))
# insegne inventate davanti a quelle vere delle foto, con la luce della facciata dove stanno
from rilievi import R as RIL
qp, qu, qc, qt = [], [], [], []; Y = np.array([0, 1., 0]); LH, LW = f.shape[:2]; rnd = np.random.default_rng(12); giro = list(rnd.permutation(12))
def quad(a, b, c, d, z, l):
    x, y, w, h = IT['mura'][z]; n = len(qp) * 4; qp.append([a, b, c, d]); qu.append([[(x + i * w) / LA, (y + j * h) / LA] for i, j in ((.004, .985), (.996, .985), (.996, .015), (.004, .015))]); qc.append([l] * 4); qt.extend([[n, n + 1, n + 2], [n, n + 2, n + 3]])
for i, p in enumerate(D['facciate']):
    r = RIL[p['k']]; O, U, N = (np.array(p[q], float) for q in 'OUN'); u0 = r['u'][0]; w = (r['u'][1] - u0) * p['sx']; E = np.cross(Y, N); dx = U @ E > 0; A = O if dx else O + U * w; g = lambda u, v, d: A + E * u + Y * v + N * d
    lx, ly, lw, lh = (int(q) for q in p['lm']); luce = np.median(f[ly:ly + lh, lx:lx + lw].reshape(-1, 3), 0) * 1.15 + np.array([.10, .035, .012])
    for a, b, c, d in list(r['insegne']) + [(a, v - .52, c, v + .10) for a, c, v in r.get('tende') or []]:
        a, c = (a - u0) * p['sx'], (c - u0) * p['sx']; l = a if dx else w - c; b, d = b * p['sy'], d * p['sy']; x0, x1, y0, y1 = l - .04, l + c - a + .04, b - .03, d + .03; z = f'ins{giro[len(qp) // 5 % 12]}'; e = .13 + .02 * (len(qp) // 5 % 4) # sporgono un po' diverse: dove si accavallano una sta davanti
        quad(g(x0, y0, e), g(x1, y0, e), g(x1, y1, e), g(x0, y1, e), z, luce)
        for q in ((g(x0, y0, 0), g(x0, y0, e), g(x0, y1, e), g(x0, y1, 0)), (g(x1, y0, e), g(x1, y0, 0), g(x1, y1, 0), g(x1, y1, e)), (g(x0, y1, e), g(x1, y1, e), g(x1, y1, 0), g(x0, y1, 0)), (g(x0, y0, 0), g(x1, y0, 0), g(x1, y0, e), g(x0, y0, e))): quad(*q, 'ferro', luce * .8)
k0 = mm['k_dite']; b = len(k0['pos']); mm['k_dite'] = dict(pos=np.concatenate([k0['pos'], np.reshape(qp, (-1, 3))]), uv=np.concatenate([k0['uv'], np.reshape(qu, (-1, 2))]), col=np.concatenate([k0['col'], np.sqrt(np.clip(np.reshape(qc, (-1, 3)) / SC, 0, 1))]), tri=np.concatenate([k0['tri'], np.array(qt) + b])); print('insegne', len(qp) // 5)
BL = morbida(scopri(M['banco_p'], M['banco_n'], M['banco_t'], LV['banco'])) * 1.5 + np.array([.5, .4, .3]); mm['banco'] = dict(pos=M['banco_p'], uv=M['banco_u'] * [1, -1] + [0, 1], col=np.sqrt(np.clip(BL / SC, 0, 1)), tri=M['banco_t'])
w = M['luc_w']; c = M['luc_c']; vivo = c.max(1) > 1; LL = morbida(spiana(M['luc_p'], M['luc_t'], LV['luc']))
# è nero come la pece e la luce della caverna non gli arriva: un chiarore freddo dall'alto, uno caldo davanti e il rosso da sotto
ln = normali(M['luc_p'], M['luc_t']); verso = lambda *v: np.clip(ln @ (np.array(v) / np.linalg.norm(v)), 0, 1)[:, None]; ly = M['luc_p'][:, 1:2]
LL = LL + np.array([.13, .17, .25]) * (.55 + .45 * ln[:, 1:2]) + np.array([.62, .50, .46]) * verso(.55, .6, .75) + np.array([.95, .24, .07]) * verso(-.3, -.75, .6) * np.exp(-ly / 9) + np.array([.10, .20, .38]) * verso(-1, .35, -.1) ** 2
q = LL * np.minimum(c, 1); q[vivo] = SC * np.array([1., .62, .12]) * .95; mm['lucifero'] = dict(pos=M['luc_p'], col=np.sqrt(np.clip(q / SC, 0, 1)), uv=np.stack([w[:, 0] / 3 + .5, w[:, 1]], 1), tri=M['luc_t'])
mm['lava'] = dict(pos=M['lava_p'], uv=M['lava_u'], uv1=np.stack([M['lava_c'], np.zeros(len(M['lava_c']))], 1), tri=M['lava_t'])
for k in mm: mm[k]['tri'] = np.asarray(mm[k]['tri']).astype(int)
scrivi_glb(OUT + '/modelli.glb', mm); LH, LW = D['LH'], D['LW']
json.dump(dict(scala=SC, luci=luci, fiamme=D['fiamme'], muri={k: FAC[k]['muro'] for k in {q['k'] for q in D['facciate']}}, facciate=[dict(k=q['k'], O=[round(x, 3) for x in q['O']], U=q['U'], N=q['N'], s=[round(q['sx'], 5), round(q['sy'], 4)], lm=[round(q['lm'][0] / LW, 6), round(q['lm'][1] / LH, 6), round(q['lm'][2] / LW, 6), round(q['lm'][3] / LH, 6)], t=q['tinta']) for q in D['facciate']]), open(OUT + '/dati.json', 'w'), separators=(',', ':'))
print({k: len(v['tri']) for k, v in mm.items()}, os.path.getsize(OUT + '/modelli.glb') // 1024, 'KB', os.path.getsize(OUT + '/dati.json') // 1024, 'KB'); print('luci', luci[::12])
