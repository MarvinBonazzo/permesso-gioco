"""Ponte Vecchio al tramonto: dai dati di ponte.py ai file per il gioco (.cache/uscita/ponte/*). Si lancia con il Python del progetto."""
import sys, json, os, base64; sys.path[:0] = ['blender', 'blender/foto']
import numpy as np, cv2
from esporta import *
OUT = '.cache/uscita/ponte'; os.makedirs(OUT, exist_ok=True); COT = '.cache/cotto'; TEX = '.cache/tex'
D = json.load(open(COT + '/ponte.json')); M = np.load(COT + '/ponte_mesh.npz'); GEO = np.load(COT + '/ponte_tipi.npz'); LV = dict(np.load(COT + '/ponte_luce.npz')); BT = json.load(open(TEX + '/botteghe.json')); MU = json.load(open(TEX + '/muri.json')); RI = json.load(open(TEX + '/riva2.json')); FAC = json.load(open(TEX + '/facciate.json'))
SC, LA = 4.6, 2048.; CALDO = np.array([1., .86, .62], np.float32); 
for k in LV: LV[k] = scopri(M[k + '_p'], M[k + '_n'], M[k + '_t'], LV[k])
def chiaro(L):
    """ombra un po' più chiara; il sole basso resta d'oro invece di sbiancare: un po' meno luce e più colore"""
    L = schiarisci(L, .75, .18); l = np.maximum(L @ LUMA, 1e-5)[..., None]; k = np.clip((l - .9) / 1.6, 0, 1); return np.maximum(l + (L - l) * (1 + .55 * k), 0) / (1 + .30 * np.maximum(l - .8, 0))
def liscia(n, L, soglia=.72):
    """la luce dei vertici che si toccano si fonde, se le facce guardano quasi dalla stessa parte: volte e tubi senza gradini"""
    p, nn = M[n + '_p'], M[n + '_n']; nn = nn / np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-6); _, inv = np.unique(np.round(p * 50).astype(int), axis=0, return_inverse=True); inv = inv.ravel(); o = np.argsort(inv, kind='stable'); out = L.copy()
    for g in np.split(o, np.where(np.diff(inv[o]))[0] + 1):
        if len(g) > 1: w = (nn[g] @ nn[g].T > soglia).astype(np.float32); out[g] = w @ L[g] / w.sum(1, keepdims=True)
    return out
# ---- carta della luce: le vetrine accese hanno la luce loro, uguale per tutte
f = np.load(COT + '/ponte_f.npy').astype(np.float32); f = riempi(f, f.sum(-1) < .012, 40); f = chiaro(cv2.bilateralFilter(f, 5, .25, 1.6)); LH, LW = f.shape[:2]; HB = D['HB']
for p in D['facciate']:
    if p['k'] not in D['luci']: continue
    x, y, w, h = p['lm']; W = D['W'][p['k']]
    for u0, v0, u1, v1, q in D['luci'][p['k']]: a, b, c, d = (int(round(t)) for t in (x + u0 / W * w, x + u1 / W * w, y + v0 / HB * h, y + v1 / HB * h)); f[c:d, a:b] = 2.35 * q * CALDO
cv2.imwrite(OUT + '/luce_f.png', codifica(f, SC)[..., ::-1])
s = np.load(COT + '/ponte_s.npy').astype(np.float32); s = riempi(s, s.sum(-1) < .012, 8); s = chiaro(cv2.bilateralFilter(s, 5, .3, 1.6)); l = s @ LUMA; c = s / np.maximum(l, 1e-4)[..., None]; m = lambda q: [round(float(v), 3) for v in np.median(c[q], 0)]; TERRA = dict(ombra=m((l > .3) & (l < 1.0)), sole=m(l > 1.45)); cv2.imwrite(OUT + '/luce_s.png', codifica(np.repeat(l[..., None], 3, -1), SC)); print('terra', TERRA)
# ---- sole a terra per i personaggi: solo dove il ponte si apre e all'incrocio, altrove è tutta ombra
sole = cv2.GaussianBlur(np.load(COT + '/ponte_sole.npy').astype(np.float32).mean(-1), (0, 0), 1.2); PG, Z0 = D['PG'], D['Z0']
def mappa(z0, z1, passo=.25):
    xs = np.arange(-4.5, 4.51, passo); zs = np.arange(z0, z1, -passo); X, Z = np.meshgrid(xs, zs); r = np.clip((Z0 - Z + .01) // 127, 0, 4); za = Z0 - r * 127; q = cv2.remap(sole, (2 + (za - Z) * PG).astype(np.float32), (r * 176 + 4 + (X + 5.0) * PG).astype(np.float32), cv2.INTER_LINEAR); q = np.clip(q / 1.12 * 255, 0, 255).astype(np.uint8); q[0] = q[-1] = 0
    return dict(x0=-4.5, z0=z0, passo=passo, w=len(xs), h=len(zs), d=base64.b64encode(q.tobytes()).decode()), q
s1, q1 = mappa(-84., -162.); s2, q2 = mappa(-346., -372.)
# ---- modelli
mm = {}
for k in GEO['nomi']:
    k = str(k); a, b, n, t, l = (GEO[f'{k}_{c}'] for c in 'abntl'); W = D['W'][k]; x, y, w, h = BT['zone'][k]
    mm['f_' + k] = dict(pos=a, nor=n, uv=np.stack([(x + .5 + np.clip(b[:, 0] / W, 0, 1) * (w - 1)) / LA, (y + .5 + (1 - np.clip(b[:, 1] / HB, 0, 1)) * (h - 1)) / LA], 1), uv1=np.clip(np.stack([l[:, 0] / W, l[:, 1] / HB], 1), .006, .994), tri=t)
mm['strada'] = dict(pos=M['strada_p'], uv=M['strada_u'] * [1, -1], uv1=M['strada_l'], tri=M['strada_t'])
# i fianchi delle cornici dei pilastri li disegna già 'kim', larghi quanto il pilastro
q = M['muri_p'][M['muri_t']]; nz = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); nz = np.abs(nz[:, 2]) / np.maximum(np.linalg.norm(nz, axis=1), 1e-9); x = np.abs(q[:, :, 0]); via = (nz > .9) & (x > 4.32).all(1) & (x < 4.92).all(1) & (q[:, :, 1] > 2.99).all(1) & (q[:, :, 1] < 3.285).all(1); print('cornici doppie tolte', int(via.sum()))
mm['muri'] = dict(pos=M['muri_p'], uv=M['muri_u'] * [1, -1] + [0, 1], uv1=M['muri_l'], tri=M['muri_t'][~via])
# travicelli 2 cm più corti dell'orlo della tettoia, e il muro cieco di Borgo San Jacopo appena dentro la sua casa: sullo stesso filo sfarfallavano
POS = {n: M[n + '_p'].copy() for n in ('kit', 'kim', 'banco')}; p = POS['kit']; k = (np.abs(np.abs(p[:, 0]) - 3.14) < .002) & ((np.abs(p[:, 1] - 4.5) < .004) | (np.abs(p[:, 1] - 4.6) < .004)); p[k, 0] += .02 * np.sign(p[k, 0])
# i fianchi ciechi di due case vicine sono lo stesso muro disegnato due volte: ognuno rientra di un dito nella sua casa
p = POS['kim']; nn = M['kim_n']; t = M['kim_t']; alti = np.unique(t[(np.ptp(p[t], axis=1)[:, 1] > 8) & (np.abs(np.abs(nn[t][:, 0]).max(1) - 1) < .001)]); p[alti] -= nn[alti] * .015; print('fianchi', len(alti))
j = (np.abs(p[:, 0] - 13.23) < .003) & (M['kim_n'][:, 0] > .9); p[j, 0] -= .025; print('travicelli', k.sum(), 'muro cieco', j.sum())
def pezzo(n, L, tri=None): return dict(pos=POS[n], nor=M[n + '_n'], uv=M[n + '_u'] * [1, -1] + [0, 1], col=np.sqrt(np.clip(L / SC, 0, 1)), tri=(M[n + '_t'] if tri is None else tri).astype(int))
def dentro(n, zona, z, m=.004): x0, y0, x1, y1 = z[zona]; u = M[n + '_u']; return (u[:, 0] > x0 / LA - m) & (u[:, 0] < x1 / LA + m) & (u[:, 1] > y0 - m) & (u[:, 1] < y1 + m)
K = chiaro(liscia('kit', LV['kit'].astype(np.float32))); x, y, w, h = BT['zone']['lume']; u = M['kit_u']; acceso = (u[:, 0] > x / LA) & (u[:, 0] < (x + w) / LA) & (1 - u[:, 1] > y / LA) & (1 - u[:, 1] < (y + h) / LA); K[acceso] = SC * .98 * np.array([1, .80, .48]); print('vetri accesi', int(acceso.sum()) // 4); mm['kit'] = pezzo('kit', K)
KI = chiaro(liscia('kim', LV['kim'].astype(np.float32))); b0, b1 = D['busto']; KI[b0:b1] = np.maximum(KI[b0:b1], .55) * 1.25; mm['kim'] = pezzo('kim', KI); mm['banco'] = pezzo('banco', chiaro(LV['banco']) * 1.15)
# ---- le rive: case di Borgo San Jacopo a sud, le stesse girate e in ombra a nord; Ponte Santa Trinita in fondo; uv1 = (velo, metà della luminosità)
p, u, w1, t = [], [], [], []
def striscia(nome, x0, z, verso, luce, scala=1., y0=-8.2):
    """x0 = da dove parte; verso = +1 verso ovest, -1 verso est"""
    st = RI['strisce'][nome]; X, Yy, W, H = st['zona']; pr = st['profilo']
    for (xa, ya, ua, va), (xb, yb, ub, vb) in zip(pr, pr[1:]):
        if xb - xa < .01: continue
        k = len(p)
        for xx, yy, uu, vv in ((xa, 0, ua, 1), (xb, 0, ub, 1), (xb, yb, ub, vb), (xa, ya, ua, va)): p.append((x0 + verso * xx * scala, y0 + yy * scala, z)); u.append(((X + uu * W) / RI['lx'], (Yy + vv * (H - 1)) / RI['ly'])); d = np.hypot(x0 + verso * xx * scala, z + 118); w1.append((1 - np.exp(-max(d - 14, 0) * .0009), luce))
        t.extend([(k, k + 1, k + 2), (k, k + 2, k + 3)])
    return x0 + verso * st['largo'] * scala
st = RI['strisce']['case']; X, Yy, W, H = st['zona']
for (za, zb), (ua, ub), h in (((-168., -176.5), (.18, .325), -8.2 + st['profilo'][0][1] * .86), ((-176.5, -185.), (.325, .18), -8.4 + st['profilo'][0][1] * .86)):
    k = len(p); p.extend([(11., -8.2, zb), (11., -8.2, za), (11., h, za), (11., h - .2, zb)]); vh = lambda y: 1 - (y + 8.2) / st['alto']; u.extend([((X + a * W) / RI['lx'], (Yy + vh(y) * (H - 1)) / RI['ly']) for a, y in ((ub, -8.2), (ua, -8.2), (ua, 22.), (ub, 22.))]); w1.extend([(.05, .34)] * 4); t.extend([(k, k + 1, k + 2), (k, k + 2, k + 3)])
x = 11.
for i, (n, v) in enumerate((('case', 1), ('chiare', 1), ('case', 1), ('chiare', 1))): x = striscia(n, x, -168. + (i % 2) * .6, 1, .5 if i < 2 else .47, .86 if i < 2 else .8)
x = 12.6
for i, n in enumerate(('chiare', 'case', 'chiare', 'case')): x = striscia(n, x, -71. - (i % 2) * .6, 1, .2, .84 if i % 2 else .8)
x = -9.4
for i, n in enumerate(('case', 'chiare', 'case', 'chiare', 'case')): x = striscia(n, x, -71. - (i % 2) * .6, -1, .24, .82 if i % 2 else .78)
mm['rive'] = dict(pos=np.array(p), uv=np.array(u), uv1=np.clip(np.array(w1), 0, 1), tri=np.array(t))
X, Yy, W, H = MU['zone']['trinita']; tr = MU['trinita']; q, uu, tt = [], [], []; m = .1825; zp = lambda a: -171. + a * W * m
for (a, va), (b, vb) in zip(tr, tr[1:]):
    if b - a < 1e-4: continue
    k = len(q); g = lambda a_, v_: ((X + 1 + a_ * (W - 2)) / LA, (Yy + 1 + (1 - v_) * (H - 2)) / LA); q += [(230., -13., zp(a)), (230., -13., zp(b)), (230., -13. + vb * H * m, zp(b)), (230., -13. + va * H * m, zp(a))]; uu += [g(a, 0), g(b, 0), g(b, vb), g(a, va)]; tt += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
mm['trinita'] = dict(pos=np.array(q), uv=np.array(uu), tri=np.array(tt))
# verso est la riva è quella del primo percorso (riva_geo.py), girata: là si guardava il ponte, qui ci si sta sopra
import riva_geo
rv = riva_geo.riva(); q = np.stack([-(rv['pos'][:, 0] + 75), rv['pos'][:, 1], -rv['pos'][:, 2] - 55], 1); g = q[rv['tri']]; tt = rv['tri'][(g[:, :, 0] < -11.5).all(1) & ~((np.hypot(g[:, :, 0] + 160, g[:, :, 2] + 62) > 400) & (g[:, :, 0] > -75)).any(1)]; i, r = np.unique(tt, return_inverse=True); mm['riva'] = dict(pos=q[i], uv=rv['uv'][i], uv1=rv['uv1'][i], tri=r.reshape(-1, 3))
scrivi_glb(OUT + '/modelli.glb', mm)
json.dump(dict(scala=SC, terra=TERRA, S=D['S'], muri={k: FAC[k[1:]]['muro'] for k in {p['k'] for p in D['facciate']} if k[0] == 's'},
     facciate=[dict(k=p['k'], O=[round(x, 3) for x in p['O']], U=p['U'], N=p['N'], s=[round(p['sx'], 5), p['sy']], lm=[round(p['lm'][0] / LW, 6), round(p['lm'][1] / LH, 6), round(p['lm'][2] / LW, 6), round(p['lm'][3] / LH, 6)], t=p['tinta']) for p in D['facciate']], sole=s1, sole2=s2), open(OUT + '/dati.json', 'w'), separators=(',', ':'))
print({k: len(v['tri']) for k, v in mm.items()}, os.path.getsize(OUT + '/modelli.glb') // 1024, 'KB', os.path.getsize(OUT + '/dati.json') // 1024, 'KB')
