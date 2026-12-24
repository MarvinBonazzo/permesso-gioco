"""Ponte Vecchio al tramonto: dispone le botteghe vere ai due lati, apre gli archi e la terrazza a metà ponte, cuoce la luce della sera.
blender --background --factory-startup --python blender/ponte.py -- [bozza abc|prova|cuoci]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from citta import *
from rilievi import R
import random, time
T0 = time.time(); ARG = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['bozza']; MODO = ARG[0]
vec = lambda *a: np.array(a, float); Y = vec(0, 1, 0)
S = vec(.923, .242, .30); S = S / np.linalg.norm(S)
XM, STR, COR, ALT, YB, HB = 4.4, 2.95, .22, .12, .11, 5.3          # muro, carreggiata, cordolo, marciapiede, piede e altezza delle botteghe
ZA, ZN, ZS, ZF, ZB = 118., -90., -146., -345., -432.                # inizio, apertura, fine delle botteghe, fondo
XT, XR = 12.4, -9.3; HC = 10.78                                       # parapetto a ovest, a est; cornice del Corridoio
INC = (-352.5, -359.5); PIA = (-391.4, -408.9); XP = 12.9; rnd = random.Random(5)
BT = json.load(open(TEX + '/botteghe.json')); MU = json.load(open(TEX + '/muri.json')); FAC = json.load(open(TEX + '/facciate.json')); LA = 2048.
W = dict(BT['W']); LUCI = BT['luci']

# ---- rilievi delle botteghe: (u0, v0, u1, v1, profondità); quelle di legno hanno il coperchio inclinato sopra il ginocchio ---------------------------
P42, CHIUSE = .42, {}
def madia(k, box, gin, *altri): x0, y0, x1, y1 = box; CHIUSE[k] = (gin, y1); return [('r', x0, y0, x1, gin, P42), ('r', x0, gin, x1, y1, P42)] + [('r', *a) for a in altri]
RL = dict(
    b27=madia('b27', (0, .82, 3.58, 3.3), 2.15, (1.3, 3.77, 2.2, 4.3, -.12)), b28=madia('b28', (0, .7, 3.45, 2.85), 2.2, (1.33, 3.77, 2.05, 4.33, -.12), (1.42, 0, 2.07, .7, .1)), b75=madia('b75', (0, .88, 3.95, 3.5), 2.3, (1.5, 0, 2.55, .88, .15)),
    b43=madia('b43', (.02, 1.0, 3.3, 3.1), 2.4, (1.35, 0, 2.0, 1.0, .1)), b49=madia('b49', (.02, .92, 3.95, 3.3), 2.55, (1.63, 3.7, 2.45, 4.4, -.12), (1.5, 0, 2.45, .92, .1)), b88=madia('b88', (0, .68, 3.37, 3.15), 2.0, (1.15, 0, 1.95, .68, .3)),
    b42=[('r', .07, 0, 1.45, 1.05, .32), ('r', 2.08, 0, 3.45, 1.05, .32), ('r', .1, 1.05, 1.42, 2.3, .28), ('r', 2.1, 1.05, 3.42, 2.3, .28), ('r', .2, 2.35, 1.4, 2.85, .12), ('r', 2.1, 2.35, 3.4, 2.85, .12), ('r', 1.5, 0, 2.03, 2.85, -.25)],
    b44=[('r', 0, 0, 1.43, 1.0, .32), ('r', 2.13, 0, 3.55, 1.0, .32), ('r', .05, 1.02, 1.4, 2.12, .28), ('r', 2.13, 1.02, 3.5, 2.12, .28), ('r', .1, 2.2, 1.4, 2.8, .12), ('r', 2.1, 2.2, 3.5, 2.8, .12), ('r', 1.47, 0, 2.08, 2.75, -.25)],
    b48=[('r', .13, 0, 3.17, 1.0, .3), ('r', .3, 1.17, 3.03, 2.05, .24), ('r', .3, 2.12, 3.1, 2.6, .1)],
    b83=[('r', .1, 0, 2.13, .58, .12), ('r', .1, 2.55, 3.6, 2.7, .18), ('r', .17, .6, 2.17, 2.5, .1), ('r', 2.95, .75, 3.5, 2.5, .1), ('r', 2.2, .1, 2.85, 2.45, -.3), ('r', 1.1, 2.6, 2.55, 3.05, .15)],
    b47=[('r', 0, 0, .5, 3.55, .1), ('r', 3.3, 0, 3.78, 3.55, .1), ('r', .53, 2.55, 3.27, 3.47, .04), ('r', .55, .4, 2.1, 2.47, -.15), ('r', 2.1, .13, 3.25, 2.47, -.5), ('a', .53, 3.7, 3.25, 4.35, -.08)],
    b86=[('r', 0, 0, .22, 3.35, .12), ('r', 2.95, 0, 3.12, 3.35, .12), ('r', .32, .97, 1.05, 2.52, .06), ('r', 2.15, .97, 2.9, 2.52, .06), ('r', .32, .3, 1.05, .8, .06), ('r', 2.2, .3, 2.9, .8, .06), ('r', 1.2, .2, 2.05, 2.5, -.35), ('r', .2, 2.6, 2.95, 3.1, .1), ('r', .72, 3.55, 2.47, 3.95, .08)],
    b71=[('r', 0, 0, 2.42, .78, .1), ('r', .05, .8, 2.38, 2.78, .02), ('r', 2.5, 0, 3.3, 2.8, -.3)],
    b60=[('r', 0, 0, 1.85, 1.0, .38), ('r', 2.68, 0, 4.98, 1.0, .38), ('r', 5.5, 0, 6.92, 1.0, .38), ('r', .1, 1.0, 1.87, 2.28, .35), ('r', 2.66, 1.0, 4.98, 2.28, .35), ('r', 5.52, 1.0, 6.88, 2.28, .35), ('r', .1, 2.28, 6.88, 2.86, .2), ('r', 1.9, 0, 2.62, 2.28, -.25), ('r', 5.02, 0, 5.48, 2.28, -.25), ('r', 0, 2.92, 6.94, 3.4, .5)])
APERTE = [k for k in RL if k not in CHIUSE]; SCRITTE = ('b47', 'b86'); PROF = {'b42': .28, 'b44': .28, 'b48': .24, 'b83': .1, 'b47': -.15, 'b86': .06, 'b71': .02, 'b60': .35}
def geo_bottega(k):
    a, b, n, t, fr, l = rilievo(RL[k], 0, W[k], HB)
    if k in CHIUSE:
        g, y1 = CHIUSE[k]; q = (a[:, 2] > P42 - .01) & (a[:, 1] > g + .01); a = a.copy(); a[q, 2] = .07
    return a, b, n, t, fr, l
G = {k: geo_bottega(k) for k in RL}; G.update({'s' + k: rilievo(R[k]['forme'], *R[k]['u'], R[k]['h']) for k in R if k != 'volta'})

# ---- disposizione delle botteghe -------------------------------------------------------------------------------------------------------------------
def disponi(seme):
    r = random.Random(seme); usi, pen = [], 0
    for za, zb, lato in ((ZA, ZN, -1), (ZA, ZN, 1), (ZS, ZF, -1), (ZS, ZF, 1)):
        L = za - zb; el = []; tot = 0; chiuse = 0
        while tot < L - 1.9:
            def costo(k):
                c = za - tot - W[k] / 2; m = r.uniform(0, 420) + (260 if k in CHIUSE else 0) + (900 if k in CHIUSE and chiuse >= 2 else 0) - (150 if k == 'b60' else 0)
                for kk, zz, ll in usi[-160:] + [(e[0], e[1], lato) for e in el]:
                    if kk == k: d = abs(zz - c) + (9 if ll != lato else 0); m += max(0, 34 - d) ** 2
                return m
            k = min(RL, key=costo); el.append((k, za - tot - W[k] / 2)); pen += costo(k); tot += W[k]; chiuse = chiuse + 1 if k in CHIUSE else 0
        if abs(tot / L - 1) > .02: pen += 1e6
        usi += [(k, c, lato) for k, c in el]
    return pen, usi
pen, usi = min((disponi(i) for i in range(60)), key=lambda q: q[0]); print('costo', round(pen)); BOT = []
for za, zb, lato in ((ZA, ZN, -1), (ZA, ZN, 1), (ZS, ZF, -1), (ZS, ZF, 1)):
    el = sorted([(c, k) for k, c, l in usi if l == lato and zb - 3 < c < za + 3], reverse=True); s = (za - zb) / sum(W[k] for _, k in el); z = za
    for c, k in el: w = W[k] * s; BOT.append(dict(k=k, lato=lato, za=z, zb=z - w, sx=s)); z -= w
P = []
TINTE = [(1, 1, 1), (1, 1, 1), (.92, .88, .84), (1.08, 1.02, .94), (.84, .86, .9), (1.05, .95, .85)]
def metti(k, O, U, N, sx=1., sy=1., tinta=(1, 1, 1), ppm=13.5, cotta=True, w0=None, h0=None): w0 = w0 or W[k]; h0 = h0 or HB; P.append(dict(k=k, O=np.asarray(O, float), U=np.asarray(U, float), N=np.asarray(N, float), sx=sx, sy=sy, w=w0 * sx, h=h0 * sy, tinta=tinta, ppm=ppm, cotta=cotta)); return P[-1]
for b in BOT:
    d = b['lato'] > 0; U = vec(0, 0, 1 if d else -1); O = vec(XM * b['lato'], YB, b['zb'] if d else b['za']); w = b['za'] - b['zb']; b['gira'] = b['k'] not in SCRITTE and rnd.random() < .5
    if b['gira']: O = O + U * w; U = -U
    metti(b['k'], O, U, (-b['lato'], 0, 0), sx=b['sx'], tinta=rnd.choice(TINTE))
# Oltrarno: facciate vere di via dei Servi, dopo l'incrocio; e il fondo alle spalle della partenza
wS = {k: R[k]['u'][1] - R[k]['u'][0] for k in R}; hS = {k: R[k]['h'] for k in R}; SERVI = []
def servi(k, O, U, N, flip=False, sx=1., tinta=(1, 1, 1), ombra=True):
    O, U = vec(*O), vec(*U)
    if flip: O = O + U * wS[k] * sx; U = -U
    p = metti('s' + k, O, U, N, sx=sx, tinta=tinta, ppm=7.5, w0=wS[k], h0=hS[k]); p['ombra'] = ombra; SERVI.append(p)
for lato, el, z in ((-1, ('47', '26', '34', '42', '37', '22', '26', '47'), INC[1]), (1, ('34', '42', '22'), INC[1]), (1, ('42', '37', '26'), PIA[1])):
    s = 1.
    for i, k in enumerate(el):
        w = wS[k] * s; d = lato > 0; servi(k, (4.75 * lato, 0, z - w if d else z), (0, 0, 1 if d else -1), (-lato, 0, 0), i % 2 == 1, s, TINTE[(i * 2 + d) % 6]); z -= w
        if z < ZB: break
# slargo dell'arrivo: il banchino sta qui, con le lampadine appese
for k, O, U, N, f in (('47', (4.75, 0, PIA[0]), (1, 0, 0), (0, 0, -1), 0), ('26', (XP, 0, PIA[0] - 8.48), (0, 0, 1), (-1, 0, 0), 0), ('34', (XP, 0, PIA[1]), (0, 0, 1), (-1, 0, 0), 1), ('26', (4.75, 0, PIA[1]), (1, 0, 0), (0, 0, 1), 1)): servi(k, O, U, N, bool(f))
for k, x, z, n, u in (('42', -4.75, INC[1], 1, -1), ('26', 4.75, INC[1], 1, 1), ('47', -10.65, ZB - 6, 1, 1), ('34', -1.5, ZB - 6, 1, 1), ('26', 7.52, ZB - 6, 1, 1), ('37', 13.3, ZA + 8, -1, -1), ('34', 5.83, ZA + 8, -1, -1), ('26', -3.19, ZA + 8, -1, -1)): servi(k, (x, 0, z), (u, 0, 0), (0, 0, n))

# le case attorno all'incrocio si vedono quando la camera si volta: chiudono la vista ma non tolgono il sole alla strada
for k, x, z, n, u, t in (('34', -17.88, INC[1], 1, -1, 1), ('47', 13.23, INC[1], 1, 1, 2), ('37', 22.38, INC[1], 1, 1, 0), ('26', -4.42, ZF - .6, -1, -1, 3), ('34', -12.9, ZF - .6, -1, -1, 0), ('22', -21.92, ZF - .6, -1, -1, 2), ('37', 4.42, ZF - .6, -1, 1, 4), ('42', 11.89, ZF - .6, -1, 1, 5)): servi(k, (x, 0, z), (u, 0, 0), (0, 0, n), tinta=TINTE[t], ombra=False)
for x in (-25., 25.): servi('42', (x, 0, ZF - .6), (0, 0, -1), (-np.sign(x), 0, 0), x < 0, (ZF - .6 - INC[1]) / wS['42'], TINTE[2 if x < 0 else 5], ombra=False)

# ---- muri: un'unica maglia con l'atlante muri.png ------------------------------------------------------------------------------------------------------
MP, MT, MU0, ML, MN = [], [], [], [], []; CARTE = []
def forma(nome, forme, buca=None):
    w, v0, v1 = MU['mis'][nome]; g = rilievo(forme, 0, w, v1 - v0)
    if buca is not None: a, b, n, t, fr, l = g; via = (np.abs(a[t][:, :, 2] - buca) < 1e-3).all(1) & (n[t][:, :, 2] > .5).all(1); g = (a, b, n, t[~via], fr, l)
    return g
def muro(nome, g, O, U, N, sx=1., sy=1., ppm=8., extra=None):
    """g = rilievo in metri dal piede del pezzo; extra = poligoni in più [(punti u, v)] sullo stesso piano"""
    w, v0, v1 = MU['mis'][nome]; h = v1 - v0; x, y, zw, zh = MU['zone'][nome]; O, U, N = (np.asarray(q, float) for q in (O, U, N)); CARTE.append(dict(w=w * sx, h=h * sy, ppm=ppm)); c = len(CARTE) - 1
    a, b, nn, t, fr, l = g; nn = nn[:, 0:1] * U + nn[:, 1:2] * Y + nn[:, 2:3] * N; gir = np.cross(U, Y) @ N < 0
    def agg(a, b, nn, t, l):
        k = len(MP); MP.extend(O + np.outer(a[:, 0] * sx, U) + np.outer(a[:, 1] * sy, Y) + np.outer(a[:, 2], N)); MT.extend(((t[:, ::-1] if gir else t) + k).tolist()); MU0.extend(np.stack([(x + .5 + np.clip(b[:, 0] / w, 0, 1) * (zw - 1)) / LA, 1 - (y + .5 + (1 - np.clip(b[:, 1] / h, 0, 1)) * (zh - 1)) / LA], 1)); ML.extend([(c, u / w, v / h) for u, v in l]); MN.extend(nn)
    agg(a, b, nn, t, l)
    for p in extra or []: p = np.array(p, float); m = len(p); agg(np.c_[p, np.zeros(m)], p, np.tile(N, (m, 1)), np.array([(0, i, i + 1) for i in range(1, m - 1)]), p)
nudo = lambda nome, *f: forma(nome, list(f)); cor = nudo('corr', ('r', 0, 0, 24.2, 1.43, .05)); Wc = MU['mis']['corr'][0]
for za, zb, n in ((ZA, ZN, 9), (ZS, -316.4, 7)):
    L = (za - zb) / n
    for i in range(n): f = i % 2; muro('corr', cor, (-XM, HB, za - L * (i + (1 if f else 0))), (0, 0, 1 if f else -1), (1, 0, 0), sx=L / Wc)
me = nudo('mens', ('r', 0, 2.62, 3.6, 5.9, .5), ('a', .2, 2.5, 3.4, 3.38, 0), ('r', 0, 0, .13, 2.62, .16), ('r', 3.47, 0, 3.6, 2.62, .16), ('r', 0, 2.05, .2, 2.62, .5), ('r', 3.4, 2.05, 3.6, 2.62, .5), ('r', 0, 1.6, .16, 2.05, .3), ('r', 3.44, 1.6, 3.6, 2.05, .3)); n = 8; L = (-316.4 - ZF) / n
for i in range(n): muro('mens', me, (-XM, HB, -316.4 - L * i), (0, 0, -1), (1, 0, 0), sx=L / 3.6, sy=(HC - HB) / 5.9, ppm=11)
OV = {k: nudo(k) for k in ('ov0', 'ov1', 'alta')}; HO = []
for za, zb in ((ZA, ZN), (ZS, ZF)):
    seq = []; L = za - zb; tot = 0; i = 0
    while tot < L - 4: k = 'alta' if i % 4 == 2 else ('ov0', 'ov1')[(i // 2 + i) % 2]; seq.append(k); tot += MU['mis'][k][0]; i += 1
    s = L / tot; z = za
    for i, k in enumerate(seq):
        w = MU['mis'][k][0] * s; f = i % 3 == 1; muro(k, OV[k], (XM, HB, z if f else z - w), (0, 0, -1 if f else 1), (-1, 0, 0), sx=s); HO.append((z, z - w, HB + MU['mis'][k][2] - MU['mis'][k][1], k)); z -= w
# archi del Corridoio a metà ponte
NA = 8; LAR = (ZN - ZS) / NA; sA, sYa = LAR / 7.1, HC / MU['mis']['arco'][2]; AR = dict(u0=.45, u1=6.65, imp=3.35, cul=6.25)
ar = forma('arco', [('r', .3, 7.62, 6.62, 10.95, -.1), ('r', .2, 7.5, 6.72, 7.64, .06), ('r', AR['u0'], 0, AR['u1'], AR['imp'] + .02, -.5), ('a', AR['u0'], AR['imp'], AR['u1'], AR['cul'], -.5), ('r', 0, 3.08, .55, 3.35, .06), ('r', 6.55, 3.08, 7.1, 3.35, .06)], buca=-.5)
for i in range(NA): muro('arco', ar, (-XM, 0, ZN - LAR * i), (0, 0, -1), (1, 0, 0), sx=sA, sy=sYa, ppm=12)
an = forma('angolo', [('a', 3.02, 0, 4.5, 3.32, -.14), ('r', 0, 5.35, 5.8, 5.62, .09), ('r', 2.4, 7.55, 3.25, 8.4, -.1), ('r', 0, 7.45, 5.8, 9.35, -.3)], buca=-.3); FR = [[(0, 7.45), (5.8, 7.45), (5.8, 8.3), (4.75, 8.62), (2.1, 9.28), (0, 8.72)]]
muro('angolo', an, (10.2, 0, ZS), (-1, 0, 0), (0, 0, 1), ppm=12, extra=FR); muro('angolo', an, (10.2, 0, ZN), (-1, 0, 0), (0, 0, -1), ppm=8, extra=FR)
RIPRESA = [('r', 0, 5.35, 2.6, 5.62, .09), ('r', 0, 7.45, 2.6, 9.35, -.3)]; g_ = rilievo(RIPRESA, 0, 2.6, 9.35); via = (np.abs(g_[0][g_[3]][:, :, 2] + .3) < 1e-3).all(1) & (g_[2][g_[3]][:, :, 2] > .5).all(1); an2 = (*g_[:3], g_[3][~via], *g_[4:]); FR2 = [[(0, 7.45), (2.6, 7.45), (2.6, 8.28), (0, 8.72)]]
for z, s in ((ZS, 1), (ZN, -1)): muro('angolo', an2, (10.2, 0, z), (1, 0, 0), (0, 0, s), ppm=6, extra=FR2)
basso = forma('angolo', [('a', 3.02, 0, 4.5, 3.32, -.14), ('r', 0, 5.3, 5.8, 9.35, -.3)], buca=-.3); muro('angolo', basso, (XR, 0, ZS), (1, 0, 0), (0, 0, 1), sx=(-XM - XR) / 5.8, ppm=10); muro('angolo', basso, (-XM, 0, ZN), (-1, 0, 0), (0, 0, -1), sx=(-XM - XR) / 5.8, ppm=6)
# torre dei Mannelli
to = forma('torre', [('r', 0, 7.0, 7.4, 9.2, -.3), ('r', 1.6, 5.35, 2.65, 7.0, -.12), ('r', 4.1, 5.7, 5.2, 7.0, -.12)], buca=-.3); TW = 8.6; ZT, YT = ZF + 6., 8.8; sT = TW / 7.4; GA = [[(0, 7.0), (7.4, 7.0), (7.4, 8.3), (3.45, 9.02), (0, 7.4)]]
muro('torre', to, (-XM - .3 - TW, YT, ZT), (1, 0, 0), (0, 0, 1), sx=sT, sy=1.45, ppm=7, extra=GA); lis = forma('torre', [('r', 0, 4.0, 7.4, 9.2, -.3)], buca=-.3)
for j in range(3): muro('torre', lis, (-XM - .3, YT + j * 4.0 * 1.15 - .0, ZT), (0, 0, -1), (1, 0, 0), sx=sT, sy=1.15, ppm=7)
print('muri', len(MT), 'tri;', len(CARTE), 'pezzi;', len(BOT), 'botteghe', round(time.time() - T0, 1), 's')

# ---- pezzi con l'atlante delle botteghe: tettoie, tende, pilastri, ribalte, insegne, lanterne ----------------------------------------------------------
za_ = lambda d, m=1.: {n: ((x + m) / LA, 1 - (y + h - m) / LA, (x + w - m) / LA, 1 - (y + m) / LA) for n, (x, y, w, h) in d.items()}
ZK = za_(BT['zone'], 1.5)
def sotto(n, k, u0, v0, u1, v1): x0, y0, x1, y1 = ZK[k]; ZK[n] = (x0 + (x1 - x0) * u0 / W[k], y0 + (y1 - y0) * v0 / HB, x0 + (x1 - x0) * u1 / W[k], y0 + (y1 - y0) * v1 / HB)
sotto('ribalta', 'b28', .12, 2.22, 3.3, 2.82); sotto('tavole', 'b88', .1, 2.1, 1.5, 3.0); sotto('scuro', 'b28', .15, 2.25, 1.55, 2.55); K = Kit(ZK); ACCESE = []          # ACCESE: rettangoli che fanno luce nella cottura
def lanterna(o, N, Z, giu=.0):
    """lanterna accesa appesa a un braccio di ferro"""
    p = lambda n, y, z=0.: o + N * n + Y * y + Z * z; K.tubo([p(0, .12), p(.22, .2), p(.42, .16)], .016, 'ferro', 4); K.tubo([p(.42, .16), p(.42, .02)], .01, 'ferro', 3); c = p(.42, -.46)
    for a, r0, r1, y0, y1, z in ((0, .075, .13, 0, .4, 'lume'), (0, .17, .03, .4, .54, 'ferro'), (0, .02, .075, -.06, 0, 'ferro')):
        for i in range(4): q = lambda j, r: math.sqrt(2) * r * (math.cos(math.pi / 4 + j * math.pi / 2) * N + math.sin(math.pi / 4 + j * math.pi / 2) * Z); K.quad(c + q(i + 1, r0) + Y * y0, c + q(i, r0) + Y * y0, c + q(i, r1) + Y * y1, c + q(i + 1, r1) + Y * y1, z)
    for s in (N, -N, Z, -Z): t = np.cross(Y, s); ACCESE.append((c + s * .15 - t * .09 + Y * .05, t * .18, Y * .3, 26.))
YE, XE = 4.62, 3.14                                                     # orlo della tettoia
for za, zb in ((ZA, ZN), (ZS, ZF)):
    for lato in (-1, 1):
        N = vec(-lato, 0, 0); el = [b for b in BOT if b['lato'] == lato and zb - .1 < (b['za'] + b['zb']) / 2 < za + .1]
        X = lambda d: vec((XM - d) * lato, 0, 0); n = round((za - zb) / 1.9); tt = np.linspace(za, zb, n + 1); e = XM - XE
        for i, (a, b) in enumerate(zip(tt, tt[1:])):
            q = [X(0) + vec(0, 5.36, a), X(0) + vec(0, 5.36, b), X(e) + vec(0, YE, b), X(e) + vec(0, YE, a)]; K.quad(*(q if lato < 0 else q[::-1]), 'tavole' if i % 3 else 'scuro', ((0, 0), (0, 1), (1, 1), (1, 0)) if lato < 0 else ((1, 0), (1, 1), (0, 1), (0, 0)), n=(-lato * .5, -.86, 0))
            K.scatola(X(0) + vec(0, 5.24, a - .05), N * e + Y * (YE - 5.36), Y * .1, vec(0, 0, .1), 'scuro', 'frbd')          # travicelli
            o0, o1 = X(e) + vec(0, YE - .1, a), X(e) + vec(0, YE - .1, b); K.quad(*((o0, o1, o1 + Y * .22, o0 + Y * .22) if lato < 0 else (o1, o0, o0 + Y * .22, o1 + Y * .22)), 'scuro', n=-vec(lato, 0, 0))
        K.tubo([X(e + .08) + vec(0, YE + .06, z) for z in np.linspace(za, zb, max(2, round((za - zb) / 12)))], .075, 'latta', 6)
        for j, b in enumerate(el):
            z0, z1 = b['za'], b['zb']; w = z0 - z1; mz = (z0 + z1) / 2; Z = vec(0, 0, 1)
            K.scatola(X(-.02) + vec(0, 0, z0 - .16), N * .17, Y * 5.2, Z * .32, 'pilastro', 'frb') if lato < 0 else K.scatola(X(-.02) + vec(0, 0, z0 + .16), N * .17, Y * 5.2, -Z * .32, 'pilastro', 'frb')
            if rnd.random() < .84:          # tenda: dall'orlo della tettoia pende un po' in fuori
                fu = rnd.uniform(.02, .3); alta = rnd.uniform(.5, .66); t = f'tenda{rnd.randrange(16)}'; m = .16; nt = 2 if w > 5 else 1
                for i in range(nt):
                    a, c = z0 - m - (w - 2 * m) * i / nt - (.05 if i else 0), z0 - m - (w - 2 * m) * (i + 1) / nt + (.05 if i < nt - 1 else 0); t2 = t if nt == 1 else f'tenda{rnd.randrange(16)}'
                    p0, p1 = X(e + .02) + vec(0, YE - .02, 0), X(e + .02 + fu) + vec(0, YE - alta, 0); q = [p1 + Z * a, p1 + Z * c, p0 + Z * c, p0 + Z * a] if lato < 0 else [p1 + Z * c, p1 + Z * a, p0 + Z * a, p0 + Z * c]; K.quad(*q, t2, n=vec(-lato, -.1, 0))
            if b['k'] in ('b42', 'b44', 'b48', 'b83'):          # ribalta di legno alzata sopra la vetrina
                yr = {'b42': 2.93, 'b44': 2.9, 'b48': 2.7, 'b83': 3.12}[b['k']] + YB
                for i in (0, 1): a, c = z0 - .22 - (w / 2 - .2) * i - .02 * i, z0 - .22 - (w / 2 - .2) * (i + 1); p0, p1 = X(.12) + vec(0, yr, 0), X(.78) + vec(0, yr + .16 + .05 * (j % 3), 0); K.quad(p0 + Z * a, p0 + Z * c, p1 + Z * c, p1 + Z * a, 'ribalta', n=(0, -1, 0)); K.quad(p0 + Z * a + Y * .035, p0 + Z * c + Y * .035, p1 + Z * c + Y * .035, p1 + Z * a + Y * .035, 'ribalta', n=(0, 1, 0)); K.quad(p1 + Z * a, p1 + Z * c, p1 + Z * c + Y * .035, p1 + Z * a + Y * .035, 'scuro', n=-vec(lato, 0, 0))
            if j % 4 == (1 if lato < 0 else 3): lanterna(X(.16) + vec(0, 3.35, z0), N, Z)
            elif j % 4 == (3 if lato < 0 else 1) and w > 3:          # insegna a bandiera: di taglio per la strada, di fronte per chi corre
                t = f'band{rnd.randrange(6)}'; o = X(.2) + vec(0, 3.0, z0 - .02); a, c = o, o + N * .8; K.tubo([X(.12) + vec(0, 3.7, z0), X(1.05) + vec(0, 3.7, z0)], .014, 'ferro', 4)
                q = (a, c) if lato < 0 else (c, a); K.quad(q[0] + Z * .015, q[1] + Z * .015, q[1] + Y * .6 + Z * .015, q[0] + Y * .6 + Z * .015, t, n=(0, 0, 1)); K.quad(q[1] - Z * .015, q[0] - Z * .015, q[0] + Y * .6 - Z * .015, q[1] + Y * .6 - Z * .015, t, n=(0, 0, -1))
                for u in (.1, .7): K.tubo([o + N * u + Y * .6, o + N * u + Y * .7], .008, 'ferro', 3)
# lampadine appese sopra il traguardo
def filo(a, b, freccia, passo=1.05):
    a, b = vec(*a), vec(*b); n = max(3, round(np.linalg.norm(b - a) / passo)); pt = [a + (b - a) * i / n - Y * freccia * 4 * (i / n) * (1 - i / n) for i in range(n + 1)]; K.tubo(pt, .012, 'ferro', 3); r = .08
    for p in pt[1:-1]:
        c = p - Y * .16; K.quad(p + vec(-.02, -.09, 0), p + vec(.02, -.09, 0), p + vec(.02, 0, 0), p + vec(-.02, 0, 0), 'ferro', n=Z_)
        k = len(K.p); x0, y0, x1, y1 = ZK['lume']; giro = [vec(math.cos(i * math.pi / 3), 0, math.sin(i * math.pi / 3)) for i in range(6)]          # pallina: due anelli da sei e due punte
        for q in [Y * 1.12] + [g * .92 + Y * .45 for g in giro] + [g * .92 - Y * .45 for g in giro] + [-Y * 1.12]: K.p.append(c + q * r); K.t.append((x0 + (x1 - x0) * .27, y0 + (y1 - y0) * .4)); K.n.append(q / np.linalg.norm(q))
        for i in range(6): j = (i + 1) % 6; K.f += [(k, k + 1 + j, k + 1 + i), (k + 1 + i, k + 1 + j, k + 7 + i), (k + 1 + j, k + 7 + j, k + 7 + i), (k + 13, k + 7 + i, k + 7 + j)]
        ACCESE.append((c + vec(-r, -.12, -r), vec(2 * r, 0, 0), vec(0, 0, 2 * r), 170.))
Z_ = vec(0, 0, 1)
for z, z2 in ((-392.6, -394.4), (-396.6, -397.8), (-400.6, -400.0), (-404.4, -403.2), (-407.8, -405.8)): filo((-4.7, 7.2, z2), (XP - .1, 7.4, z), 1.05)          # alti: la camera del telefono passa a 4,3 m
for z in (-376., -383.5): filo((-4.7, 6.9, z), (4.7, 6.9, z - 1.2), .7)
# vetrine che illuminano la strada
for p in P:
    if p['k'] in LUCI:
        for u0, v0, u1, v1, q in LUCI[p['k']]:
            if q >= .4: ACCESE.append((p['O'] + p['U'] * u0 * p['sx'] + Y * v0 + p['N'] * (PROF[p['k']] + .03), p['U'] * (u1 - u0) * p['sx'], Y * (v1 - v0), 3.4 * q))
for x, z in ((11.7, -99.), (11.7, -137.), (11.7, -118. + 0)) [:2]:       # lampioni della terrazza
    K.tubo([(x, 0, z), (x, .5, z)], .11, 'ferro', 6); K.tubo([(x, .5, z), (x, .9, z), (x, 3.3, z)], [.09, .05, .04], 'ferro', 6); lanterna(vec(x, 3.35, z), vec(-1, 0, 0), vec(0, 0, 1)); lanterna(vec(x, 3.35, z), vec(1, 0, 0), vec(0, 0, 1))

# ---- pezzi con l'atlante dei muri: cornici, gronde, tetti, archi, parapetti, busto -------------------------------------------------------------------------
KM = Kit(za_(MU['zone'], 1.5)); Z = vec(0, 0, 1)
def lungo(za, zb, passo): n = max(1, round((za - zb) / passo)); t = np.linspace(za, zb, n + 1); return zip(t, t[1:])
for za, zb in ((ZA, ZF),):          # cornice e tetto del Corridoio, da un capo all'altro
    for i, (a, b) in enumerate(lungo(za, zb, 6.2)):
        for y0, y1, d in ((HC - .06, HC + .16, .16), (HC + .16, HC + .34, .42)): KM.scatola(vec(-XM - .1, y0, b), vec(.1 + d, 0, 0), Y * (y1 - y0), Z * (a - b), 'cornice', 'rd') if False else [KM.quad(vec(-XM + d, y0, a), vec(-XM + d, y0, b), vec(-XM + d, y1, b), vec(-XM + d, y1, a), 'cornice', ((0, 0 if y0 < HC else .5), (1, 0 if y0 < HC else .5), (1, .5 if y0 < HC else 1), (0, .5 if y0 < HC else 1)), n=(1, 0, 0)), KM.quad(vec(-XM, y0, a), vec(-XM, y0, b), vec(-XM + d, y0, b), vec(-XM + d, y0, a), 'cornice', n=(0, -1, 0))]
        KM.quad(vec(-XM + .4, HC + .34, a), vec(-XM + .4, HC + .34, b), vec(-XM + .85, HC + .42, b), vec(-XM + .85, HC + .42, a), 'gronda', n=(0, -1, 0)); KM.quad(vec(-XM + .9, HC + .44, a), vec(-XM + .9, HC + .44, b), vec(-XM - 2.6, HC + 1.7, b), vec(-XM - 2.6, HC + 1.7, a), 'coppo', n=(.35, .9, 0)); KM.quad(vec(-XM - 5.8, HC + .44, a), vec(-XM - 5.8, HC + .44, b), vec(-XM - 2.6, HC + 1.7, b), vec(-XM - 2.6, HC + 1.7, a), 'coppo', n=(-.35, .9, 0))
    KM.tubo([vec(-XM + .95, HC + .44, z) for z in np.linspace(za, zb, 34)], .08, 'grondaia', 6)
for z in (104., 78., 41., 12., -22., -58., -172., -206., -238., -271., -302.): KM.tubo([vec(-XM + .9, HC + .36, z), vec(-XM + .12, HC - .5, z), vec(-XM + .12, 5.4, z)], .05, 'rame', 5)
for z0, z1, h, k in HO:               # gronde del lato ovest
    a, b = z0, z1; n = 2 if z0 - z1 > 6 else 1; sp = .72 if k != 'alta' else .5
    for i in range(n): p, q = a + (b - a) * i / n, a + (b - a) * (i + 1) / n; KM.quad(vec(XM, h, q), vec(XM, h, p), vec(XM - sp, h - .12, p), vec(XM - sp, h - .12, q), 'gronda', ((0, 1), (.9, 1), (.9, 0), (0, 0)), n=(0, -1, 0)); KM.quad(vec(XM - sp, h - .12, q), vec(XM - sp, h - .12, p), vec(XM - sp, h - .02, p), vec(XM - sp, h - .02, q), 'trave', n=(-1, 0, 0)); KM.quad(vec(XM - sp - .1, h, p), vec(XM - sp - .1, h, q), vec(8.1, h + 1.05, q), vec(8.1, h + 1.05, p), 'coppo', n=(-.2, .97, 0)); KM.quad(vec(XT + .5, h + .1, p), vec(XT + .5, h + .1, q), vec(8.1, h + 1.05, q), vec(8.1, h + 1.05, p), 'coppo', n=(.2, .97, 0))
    KM.tubo([vec(XM - sp - .1, h - .03, a), vec(XM - sp - .1, h - .03, b)], .07, 'grondaia', 5)
    if k == 'alta':
        for zz, s in ((a, 1), (b, -1)): KM.quad(vec(XM, 6.5, zz), vec(XT, 6.5, zz), vec(8.1, h + 1.02, zz), vec(XM - .1, h, zz), 'muro', n=(0, 0, s))
# interni degli archi
imp, cul, u0, u1 = AR['imp'] * sYa, AR['cul'] * sYa, AR['u0'] * sA, AR['u1'] * sA; ra, cc = (u1 - u0) / 2 - .035, (u0 + u1) / 2; cul -= .035; XB = -XM - .9; u0b, u1b = u0 + .035, u1 - .035; prof = [(cc - ra * math.cos(q), imp + (cul - imp) * math.sin(q)) for q in np.linspace(0, math.pi, 15)]
for i in range(NA):
    z0 = ZN - LAR * i; pt = lambda u, y, x: vec(x, y, z0 - u)
    for (ua, ya), (ub, yb) in zip(prof, prof[1:]):
        for xa, xb, l in ((-XM, XB, 0), (XB, (XB + XR + .9) / 2, 1), ((XB + XR + .9) / 2, XR + .9, 1), (XR + .9, XR, 0)): m = vec(0, 1.5 - (ya + yb) / 2, (z0 - cc) - (z0 - (ua + ub) / 2)); KM.quad(pt(ua, ya, xa), pt(ub, yb, xa), pt(ub, yb, xb), pt(ua, ya, xb), 'muro', ((ua / 8, 0), (ub / 8, 0), (ub / 8, .4), (ua / 8, .4)), n=m)
        KM.quad(pt(ua, ya, XR), pt(ub, yb, XR), pt(ub, HC, XR), pt(ua, HC, XR), 'muro', n=(-1, 0, 0))
    for xa, xb in ((-XM, XB), (XR + .9, XR)):       # pilastri: fronte interno, spalle, retro
        for u, s in ((u0b, -1), (u1b, 1)):
            for y0, y1, v0, v1 in ((0, imp / 2, 0, .9), (imp / 2, imp, .9, 0)): KM.quad(pt(u, y0, xa), pt(u, y0, xb), pt(u, y1, xb), pt(u, y1, xa), 'pietra', ((0, v0), (.9, v0), (.9, v1), (0, v1)), n=(0, 0, s))
        for ua, ub in ((0, u0), (u1, LAR)):
            for y0, y1, v0, v1 in ((0, imp / 2, 0, .9), (imp / 2, imp, .9, 0)): KM.quad(pt(ua, y0, xb), pt(ub, y0, xb), pt(ub, y1, xb), pt(ua, y1, xb), 'pietra', ((0, v0), (.5, v0), (.5, v1), (0, v1)), n=(-1 if xb < -6 and xb == XR else (-1 if xb == XB else 1), 0, 0))
            if xb == XR: [KM.quad(pt(ua, y0, xa), pt(ub, y0, xa), pt(ub, y1, xa), pt(ua, y1, xa), 'pietra', ((0, v0), (.5, v0), (.5, v1), (0, v1)), n=(1, 0, 0)) for y0, y1, v0, v1 in ((0, imp / 2, 0, .9), (imp / 2, imp, .9, 0))]
        KM.scatola(pt(u0 + .1, imp - .27, max(xa, xb) + .06), vec(min(xa, xb) - max(xa, xb) - .12, 0, 0), Y * .27, Z * (u0 + .1), 'pietra', 'fblrd'); KM.scatola(pt(LAR, imp - .27, max(xa, xb) + .06), vec(min(xa, xb) - max(xa, xb) - .12, 0, 0), Y * .27, Z * (LAR - u1 + .1), 'pietra', 'fblrd')
    for ua, ub in ((0, u0), (u1, LAR)): KM.quad(pt(ua, imp, XB), pt(ub, imp, XB), pt(ub, imp, XR + .9), pt(ua, imp, XR + .9), 'muro', n=(0, -1, 0))
    KM.quad(pt(0, HC, XR), pt(LAR, HC, XR), pt(LAR, imp, XR), pt(0, imp, XR), 'muro', n=(-1, 0, 0)) if False else None
def parapetto(a, b, dentro, h=1.05, sp=.34):
    """muretto di pietra fra a e b (x, z); dentro = verso da cui si guarda"""
    a, b, d = vec(a[0], 0, a[1]), vec(b[0], 0, b[1]), vec(*dentro); L = np.linalg.norm(b - a); n = max(1, round(L / 3.9)); t = (b - a) / L
    for i in range(n): p, q = a + t * L * i / n, a + t * L * (i + 1) / n; g = ((0, 0), (1, 0), (1, .86), (0, .86)) if i % 2 else ((1, 0), (0, 0), (0, .86), (1, .86)); KM.quad(p, q, q + Y * h, p + Y * h, 'parapetto', g, n=d); KM.quad(p + Y * h, q + Y * h, q + Y * h - d * sp, p + Y * h - d * sp, 'parapetto', ((0, .88), (1, .88), (1, 1), (0, 1)), n=(0, 1, 0)); KM.quad(q - d * sp - Y * 9, p - d * sp - Y * 9, p - d * sp + Y * h, q - d * sp + Y * h, 'pietra', n=-d)
parapetto((XT, ZN), (XT, ZS), (-1, 0, 0))
for i in range(NA): parapetto((XR + .3, ZN - LAR * i - u0), (XR + .3, ZN - LAR * i - u1), (1, 0, 0))
# corpo della casa d'angolo verso il fiume, sud e nord
for z, s in ((ZS, 1), (ZN, -1)):
    KM.quad(vec(12.8, -9, z), vec(12.8, -9, z - 26 * s), vec(12.8, 8.3, z - 26 * s), vec(12.8, 8.3, z), 'muro', n=(1, 0, 0))
    for x0, y0, x1, y1 in ((4.0, 8.2, 5.65, 8.68), (5.65, 8.68, 8.1, 9.34), (8.1, 9.34, 10.2, 8.8), (10.2, 8.8, XT + .8, 8.3)): KM.quad(vec(x0, y0, z + .35 * s), vec(x1, y1, z + .35 * s), vec(x1, y1, z - 6 * s), vec(x0, y0, z - 6 * s), 'coppo', n=(0, 1, 0)); KM.quad(vec(x0, y0 - .1, z + .35 * s), vec(x1, y1 - .1, z + .35 * s), vec(x1, y1, z + .35 * s), vec(x0, y0, z + .35 * s), 'trave', n=(0, 0, s)); KM.quad(vec(x0, y0 - .06, z + .35 * s), vec(x1, y1 - .06, z + .35 * s), vec(x1, y1 - .06, z - .1 * s), vec(x0, y0 - .06, z - .1 * s), 'gronda', n=(0, -1, 0))
# tetto della torre
yg = lambda v: YT + v * 1.45; tx = lambda u: -XM - .3 - TW + u * sT
for (ua, va), (ub, vb) in (((-.4, 7.2), (3.45, 9.05)), ((3.45, 9.05), (7.9, 8.2))): KM.quad(vec(tx(ua), yg(va), ZT + .5), vec(tx(ub), yg(vb), ZT + .5), vec(tx(ub), yg(vb), ZT - TW - .5), vec(tx(ua), yg(va), ZT - TW - .5), 'coppo', n=(0, 1, 0)); KM.quad(vec(tx(ua), yg(va) - .22, ZT + .5), vec(tx(ub), yg(vb) - .22, ZT + .5), vec(tx(ub), yg(vb), ZT + .5), vec(tx(ua), yg(va), ZT + .5), 'trave', n=(0, 0, 1)); KM.quad(vec(tx(ua), yg(va) - .2, ZT + .5), vec(tx(ub), yg(vb) - .2, ZT + .5), vec(tx(ub), yg(vb) - .2, ZT), vec(tx(ua), yg(va) - .2, ZT), 'gronda', n=(0, -1, 0))
# busto del Cellini: sagoma ritagliata, zoccolo e ringhiera
CX, CZ = 8.7, (ZN + ZS) / 2; zx, zy, zw, zh = MU['zone']['cellini']; sag = []
from mathutils import geometry
def sagoma(cont, porta, n):
    est = [np.array(c, float) for e, c in cont if e]; bu = [np.array(c, float) for e, c in cont if not e]
    for i, e in enumerate(est):
        lis = [e] + ([b for b in bu] if i == 0 else []); T = geometry.tessellate_polygon([[Vector((*p[:2], 0)) for p in c] for c in lis]); tutti = np.concatenate(lis)
        k = len(KM.p); KM.p += [porta(*p[:2]) for p in tutti]; KM.n += [np.asarray(n, float)] * len(tutti); KM.t += [((zx + p[2] * zw) / LA, 1 - (zy + p[3] * zh) / LA) for p in tutti]; t = [tuple(k + i for i in q) for q in T]
        for a, b, c in t: g = np.cross(KM.p[b] - KM.p[a], KM.p[c] - KM.p[a]) @ np.asarray(n, float); KM.f.append((a, b, c) if g > 0 else (a, c, b))
        r = (-len(KM.p)) % 4                                                 # la cottura lavora a gruppi di quattro vertici
        for _ in range(r): KM.p.append(KM.p[-1]); KM.n.append(KM.n[-1]); KM.t.append(KM.t[-1])
def sopra(c, q):
    """taglia il contorno sotto la quota q: lì nella foto c'è la vecchia inferriata, che lo zoccolo nasconde"""
    out = []
    for a, b in zip(c, c[1:] + c[:1]):
        if a[1] >= q: out.append(a)
        if (a[1] >= q) != (b[1] >= q): t = (q - a[1]) / (b[1] - a[1]); out.append([u + (v - u) * t for u, v in zip(a, b)])
    return out
VB = vec(-.62, 0, .785); VB = VB / np.linalg.norm(VB); DB = np.cross(-VB, Y)          # girato verso chi arriva correndo; DB = la destra di chi lo guarda
K1 = Kit(KM.z); BUSTO = (len(KM.p),); sagoma([(e, sopra(c, .98)) for e, c in MU['cellini']], lambda x, y: vec(CX, .3 + y, CZ) + DB * x, VB); BUSTO += (len(KM.p),)
for a, b, y0, h in ((.6, .5, .3, .92), (.7, .6, 1.2, .12)): KM.scatola(vec(CX - b, y0, CZ - a), vec(2 * b, 0, 0), Y * h, Z * 2 * a, 'pietra', 'frblud')
for a, b, h in ((2.05, 1.75, .28), (1.0, .85, .4)): KM.scatola(vec(CX - b, ALT, CZ - a), vec(2 * b, 0, 0), Y * h, Z * 2 * a, 'pietra', 'frblu')
for x0, z0, x1, z1 in ((-1.6, -1.9, -1.6, 1.9), (1.6, -1.9, 1.6, 1.9), (-1.6, -1.9, 1.6, -1.9), (-1.6, 1.9, 1.6, 1.9)):
    a, b = vec(CX + x0, .4, CZ + z0), vec(CX + x1, .4, CZ + z1); L = np.linalg.norm(b - a)
    for y in (.08, .92): KM.tubo([a + Y * y, b + Y * y], .014, 'ferro', 3)
    for t in np.linspace(0, 1, round(L / .24) + 1): p = a + (b - a) * t; KM.tubo([p, p + Y * 1.05], .009, 'ferro', 3)
# gronde delle facciate d'Oltrarno, targhe e fianchi
for p in SERVI:
    O, U, N, w, h = p['O'], p['U'], p['N'], p['w'], p['h']; est = np.cross(Y, N); A = O if U @ est > 0 else O + U * w; g = lambda u, v, d: A + est * u + Y * v + N * d; sp = rnd.uniform(.9, 1.2); yb = h - .3 * sp
    KM.scatola(g(0, h - .16, 0), est * w, Y * .16, N * .13, 'pietra', 'fd'); n = max(1, round(w / 5.))
    for j in range(n): KM.quad(g(j * w / n, h - .02, .1), g((j + 1) * w / n, h - .02, .1), g((j + 1) * w / n, yb, sp), g(j * w / n, yb, sp), 'gronda', ((0, 1), (.9, 1), (.9, 0), (0, 0)), n=-Y)
    KM.scatola(g(0, yb, sp - .02), est * w, Y * .07, N * .05, 'trave', 'fdlr'); KM.tubo([g(0, yb + .06, sp + .09), g(w, yb + .06, sp + .09)], .075, 'grondaia', 6); KM.quad(g(0, h + 1.6, -5), g(0, yb + .1, sp + .06), g(w, yb + .1, sp + .06), g(w, h + 1.6, -5), 'coppo', n=Y)
    for uu, s in ((0, -1), (w, 1)):
        c = g(uu, 0, 0); coperto = False          # se lì c'è già un'altra facciata, il fianco cieco le tapperebbe le finestre
        for q in SERVI:
            if q is p or abs(abs(q['N'] @ est) - 1) > .01 or abs((q['O'] - c) @ est) > .2: continue
            a, b = sorted(((q['O'] - c) @ N, (q['O'] + q['U'] * q['w'] - c) @ N)); coperto |= a < -.5 and b > -9.5 and b > a and min(b, 0) - max(a, -9) > 1
        if not coperto: KM.quad(c, g(uu, 0, -9), g(uu, h + 1.4, -9), g(uu, h + .3, 0), 'muro', n=est * s)
    kk = p['k'][1:]; a0 = R[kk]['u'][0]; davanti = N[0] != 0 or N[2] > 0
    if N[0] and w > 8: lanterna(g(w * .5, 4.3, .1), N, est)
    for a, b, c, d, pr in [(*q, 0) for q in R[kk].get('insegne', []) + ([(-9.75, 2.4, -7.4, 3.1)] if kk == '42' else [])] + [(q[0], q[2] - .5, q[1], q[2] + .15, 1) for q in R[kk].get('tende', [])]:
        a, c = (a - a0) * p['sx'], (c - a0) * p['sx']; l = a if U @ est > 0 else w - c; ww = c - a; e0, e1 = g(l - .08, d + .12, .08), g(l + ww + .08, d + .12, .08); f0, f1 = g(l - .08, b - .1, .62), g(l + ww + .08, b - .1, .62)
        K.quad(f0, f1, e1, e0, f'tenda{rnd.randrange(16)}', n=N * .8 + Y * .5); K.quad(f0 - Y * .01, f1 - Y * .01, e1 - Y * .02, e0 - Y * .02, 'scuro', n=-Y - N * .3)
        for x0, x1 in ((e0, f0), (e1, f1)): K.tubo([x0 - Y * .1, x1], .012, 'ferro', 3)
# il banchino, girato come in piazza: sta a destra e si mangia guardando indietro, verso il ponte
ZBA = json.load(open(TEX + '/banchino.json')); BN = np.load(TEX + '/banchino.npz'); KB = Kit(ZBA); TAV = vec(2.3, 0, -401.2); RB = np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], float)
for i in range(0, len(BN['p']), 4): k = len(KB.p); KB.p += list(BN['p'][i:i + 4] @ RB.T + TAV); KB.n += list(BN['n'][i:i + 4] @ RB.T); KB.t += [tuple(x) for x in BN['t'][i:i + 4]]; KB.f += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
for x in (-4.2, -2.9, -1.6): a = RB @ vec(x, 2.42, 1.35) + TAV; ACCESE.append((a, RB @ vec(.5, 0, 0), RB @ vec(0, 0, .25), 26.))
print('kit botteghe', len(K.f), 'tri; kit muri', len(KM.f), 'tri; luci', len(ACCESE), round(time.time() - T0, 1), 's')

# ---- terreno: carreggiata, cordoli, marciapiedi, terrazza, portico -----------------------------------------------------------------------------------------
UC, UM = 767 / 1030, 796 / 1030; PER = 26 * .42 * math.sqrt(2); g_p, g_u, g_l, g_t = [], [], [], []; PG = 16.; GW, GH = 2048, 1024; TR = 127.; M1 = XM + .35
def pezzo(q, uv, lm): k = len(g_p); g_p.extend(q); g_u.extend(uv); g_l.extend(lm); g_t.extend([(k, k + 1, k + 2), (k, k + 2, k + 3)])
def striscia(xa, xb, ya, yb, za, zb, ua, ub, riga, z0, vo=0.):
    q = [(xa, ya, za), (xb, yb, za), (xb, yb, zb), (xa, ya, zb)]; L = lambda x, y, z: ((2 + (z0 - z) * PG) / GW, (riga * 176 + 4 + (x + 5.0 + (y if x > 0 else -y)) * PG) / GH)
    pezzo(q, [(ua, -za / PER + vo), (ub, -za / PER + vo), (ub, -zb / PER + vo), (ua, -zb / PER + vo)], [L(*c) for c in q])
tag = sorted({ZA + 8, ZB - 8, *[ZA + 8 - i * TR for i in range(1, 5)], ZN, ZS, *INC, *PIA}, reverse=True)
for za, zb in zip(tag, tag[1:]):
    r = int((ZA + 8 - za + .01) // TR); z0 = ZA + 8 - r * TR; inc = (za, zb) == INC; ape = zb >= ZS - .01 and za <= ZN + .01; striscia(-STR, STR, 0, 0, za, zb, 0, UC, r, z0)
    for lato in (-1, 1):
        c0, c1 = STR, STR + COR
        if (za, zb) == PIA and lato > 0: continue
        if inc: a, b = (STR, M1 + .3) if lato > 0 else (-M1 - .3, -STR); striscia(a, b, 0, 0, za, zb, .1, .4, r, z0, .3); continue
        m1 = M1 + (.3 if za <= INC[1] else 0)
        if lato > 0: striscia(c0, c0 + .015, 0, ALT, za, zb, UC, UC + .012, r, z0); striscia(c0 + .015, c1, ALT, ALT, za, zb, UC + .004, UM, r, z0); striscia(c1, m1, ALT, ALT, za, zb, UM, 1, r, z0)
        else: striscia(-c0 - .015, -c0, ALT, 0, za, zb, UC + .012, UC, r, z0, .37); striscia(-c1, -c0 - .015, ALT, ALT, za, zb, UM, UC + .004, r, z0, .37); striscia(-m1, -c1, ALT, ALT, za, zb, 1, UM, r, z0, .37)
OT, OP = 5 * 176 + 2, 900           # terrazza e portico stanno nell'ultima riga della carta della luce
def lastre(x0, x1, z0, z1, y, ox, oy, passo=5.6):
    n = max(1, round((z0 - z1) / passo)); t = np.linspace(z0, z1, n + 1)
    for i, (a, b) in enumerate(zip(t, t[1:])): q = [(x0, y, a), (x1, y, a), (x1, y, b), (x0, y, b)]; pezzo(q, [((c[2] - b) / (a - b) * (UC - .02) + .01, c[0] / PER + (i % 3) * .31) for c in q], [((ox + (z0 - c[2]) * PG) / GW, (oy + (c[0] - x0) * PG) / GH) for c in q])
lastre(M1, XT, ZN, ZS, ALT, 2, OT); lastre(XR, -M1, ZN, ZS, ALT, 2 + int((ZN - ZS) * PG) + 6, OT)
lastre(STR, XP, *PIA, 0, 960, 4 * 176 + 8); nb = 0
for lato in (-1, 1): x0, x1 = (M1 + .3, 26) if lato > 0 else (-26, -M1 - .3); q = [(x0, 0, INC[0]), (x1, 0, INC[0]), (x1, 0, INC[1]), (x0, 0, INC[1])]; ox = 1850; oy = OT + nb * 62; nb += 1; pezzo(q, [((c[2] - INC[1]) / 7. * UC, c[0] / PER) for c in q], [((ox + (c[0] - x0) * 8) / GW, (oy + (INC[0] - c[2]) * 8) / GH) for c in q])
for i, (x0, x1) in enumerate(((M1, 26), (-26, -M1))):          # fra le ultime botteghe e l'incrocio
    q = [(x0, 0, ZF + .3), (x1, 0, ZF + .3), (x1, 0, INC[0]), (x0, 0, INC[0])]; ox = 910 + i * 180; h = ZF + .3 - INC[0]; pezzo(q, [((c[2] - INC[0]) / h * (UC - .02) + .01, c[0] / PER + .37 + i * .21) for c in q], [((ox + (c[0] - x0) * 8) / GW, (961 + (ZF + .3 - c[2]) * 7.6) / GH) for c in q])
def alzata(a, b, n):          # il fianco di un gradino di marciapiede, da a a b (x, z)
    global nalz
    L = math.hypot(b[0] - a[0], b[1] - a[1]); ox, oy = 1290 + (nalz % 4) * 130, 962 + nalz // 4 * 11; nalz += 1
    pezzo([(a[0], 0, a[1]), (b[0], 0, b[1]), (b[0], ALT, b[1]), (a[0], ALT, a[1])], [(UC + .004, 0), (UC + .004, L / PER), (UM, L / PER), (UM, 0)], [(ox / GW, oy / GH), ((ox + L * PG) / GW, oy / GH), ((ox + L * PG) / GW, (oy + 4) / GH), (ox / GW, (oy + 4) / GH)])
    p = np.array(g_p[-4:], float)
    if np.cross(p[1] - p[0], p[2] - p[0]) @ vec(n[0], 0, n[1]) < 0: g_t[-2:] = [t[::-1] for t in g_t[-2:]]
nalz = 0
for l in (-1, 1): alzata((STR * l, INC[1]), ((M1 + .3) * l, INC[1]), (0, 1)); alzata((STR * l, INC[0]), (M1 * l, INC[0]), (0, -1)); alzata((M1 * l, ZF), (M1 * l, INC[0]), (l, 0))
alzata((STR, PIA[1]), (M1 + .3, PIA[1]), (0, 1)); alzata((STR, PIA[0]), (M1 + .3, PIA[0]), (0, -1))
print('strada', len(g_t), 'tri')

# ---- carta della luce: sotto le botteghe e le facciate, sopra i muri -------------------------------------------------------------------------------------------
LW, LH = 2048, 1024; x = y = riga = 0
def impila(el, dim):
    global x, y, riga
    for i in sorted(range(len(el)), key=lambda i: -dim(el[i])[1]):
        w, h = (int(math.ceil(q)) for q in dim(el[i]))
        if x + w + 4 > LW: x = 0; y += riga; riga = 0
        el[i]['lm'] = (x + 2, y + 2, w, h); x += w + 4; riga = max(riga, h + 4)
CO = [p for p in P if p['cotta']]; impila(CO, lambda p: (p['w'] * p['ppm'], p['h'] * p['ppm'])); y += riga + 8; x = riga = 0; YM = y; impila(CARTE, lambda c: (c['w'] * c['ppm'], c['h'] * c['ppm'])); print('carta della luce: botteghe fino a', YM, 'muri fino a', y + riga, 'di', LH); assert y + riga <= LH
ML2 = np.array([((CARTE[c]['lm'][0] + np.clip(u, .004, .996) * CARTE[c]['lm'][2]) / LW, (CARTE[c]['lm'][1] + np.clip(v, .004, .996) * CARTE[c]['lm'][3]) / LH) for c, u, v in ML])

# ---- scena -----------------------------------------------------------------------------------------------------------------------------------------------------------
sc = pulisci()
def tramonto(forza, k):
    sole_cielo(S, forza, k=k, ampiezza=1.0, sole=(1.0, .70, .42)); r = next(n for n in sc.world.node_tree.nodes if n.type == 'VALTORGB').color_ramp.elements
    for e, c in zip(sorted(r, key=lambda e: e.position), ((1.0, .80, .62), (.74, .76, .88), (.46, .56, .82))): e.color = (*c, 1)
tramonto(11.5, .95)
def luce(nome, forza):
    m = materiale(nome, colore=(1.0, .74, .44), emetti=True); next(n for n in m.node_tree.nodes if n.type == 'EMISSION').inputs[1].default_value = forza; return m
ks = list(dict.fromkeys(p['k'] for p in P)); chiare = []; mb = materiale('botteghe', TEX + '/botteghe.png'); mats = {k: mb if k in RL else materiale('f_' + k, f'{TEX}/f_{k[1:]}.png') for k in ks}; pos, tri, uv, uv2, idx = [], [], [], [], []; n = 0
for p in P:
    k = p['k']; a, b, nn, t, fr, l0 = G[k]; bt = k in RL; ua = 0. if bt else R[k[1:]]['u'][0]; w0, h0 = (W[k], HB) if bt else (wS[k[1:]], hS[k[1:]])
    pos.append(p['O'] + np.outer((a[:, 0] - ua) * p['sx'], p['U']) + np.outer(a[:, 1] * p['sy'], Y) + np.outer(a[:, 2], p['N'])); q = np.stack([(b[:, 0] - ua) / w0, b[:, 1] / h0], 1)
    if bt: zx_, zy_, zw_, zh_ = BT['zone'][k]; q = np.stack([(zx_ + q[:, 0] * zw_) / LA, 1 - (zy_ + (1 - q[:, 1]) * zh_) / LA], 1)
    uv.append(q); lx, ly, lw, lh = p['lm']; l = np.stack([(lx + (b[:, 0] - ua) / w0 * lw) / LW, (ly + b[:, 1] / h0 * lh) / LH], 1); l[~fr] = -.5; uv2.append(l)
    t = t if (np.cross(p['U'], Y) @ p['N'] > 0) else t[:, ::-1]; tri.append(t + n); chiare += [not p.get('ombra', True)] * len(t); idx += [ks.index(k)] * len(t); n += len(a)
chiare = np.array(chiare); idx = np.array(idx); tri = np.concatenate(tri); F, F2 = (oggetto(nome, np.concatenate(pos), tri[q], np.concatenate(uv), np.concatenate(uv2), mats=[mats[k] for k in ks], idx=idx[q].tolist()) for nome, q in (('facciate', ~chiare), ('facciate senza ombra', chiare))); F2.visible_shadow = False
mm = materiale('muri', TEX + '/muri.png'); MO = oggetto('muri', np.array(MP), np.array(MT), np.array(MU0), ML2, mats=[mm]); KO = oggetto('kit', np.array(K.p), np.array(K.f), np.array(K.t), mats=[mb]); KN = oggetto('kit muri', np.array(KM.p), np.array(KM.f), np.array(KM.t), mats=[mm]); BO = oggetto('banco', np.array(KB.p), np.array(KB.f), np.array(KB.t), mats=[materiale('banchino', TEX + '/banchino.png')]); ST = oggetto('strada', np.array(g_p, float), np.array(g_t), np.array(g_u), np.array(g_l), mats=[materiale('strada', TEX + '/strada_servi.png')])
gr = {}
for o, ex, ey, f in ACCESE: gr.setdefault(round(f, 2), []).append((o, ex, ey))
for f, el in gr.items():
    q, t = [], []
    for o, ex, ey in el: k = len(q); q += [o, o + ex, o + ex + ey, o + ey]; t += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    ol = oggetto(f'luci{f}', np.array(q), np.array(t), mats=[luce(f'luce{f}', f)]); ol.visible_camera = False
dp, dt = [], []
def cieco(*q): k = len(dp); dp.extend(q); dt.extend([(k, k + 1, k + 2), (k, k + 2, k + 3)])
for za, zb in ((ZA + .5, ZN + .02), (ZS - .02, ZF)):          # dietro i muri il sole non passa
    for x, h in ((-XM - .55, HC + .3), (XR, HC + .3), (XM + .55, 7.2), (XT - .2, 8.6)): cieco((x, -.3, za), (x, -.3, zb), (x, h, zb), (x, h, za))
    cieco((-XM - .5, HC + .28, za), (-XM - .5, HC + .28, zb), (XR, HC + .28, zb), (XR, HC + .28, za))
cieco((-XM - .2, 7.0, ZN), (-XM - .2, 7.0, ZS), (-XM - .2, HC, ZS), (-XM - .2, HC, ZN)); cieco((-XM - .1, HC + .28, ZN), (-XM - .1, HC + .28, ZS), (XR, HC + .28, ZS), (XR, HC + .28, ZN)); cieco((-XM - .2, cul + .12, ZN), (-XM - .2, cul + .12, ZS), (XR, cul + .12, ZS), (XR, cul + .12, ZN))
for z, s in ((ZS - .5, 1), (ZN + .5, -1)): cieco((4.9, -.3, z), (XT, -.3, z), (XT, 8.2, z), (4.9, 8.2, z))
cieco((-XM - .9, 9, ZT - .4), (-XM - .3 - TW, 9, ZT - .4), (-XM - .3 - TW, 20, ZT - .4), (-XM - .9, 20, ZT - .4))
for p in [p for p in SERVI if p['ombra']]: o = p['O'] - p['N'] * .5; w = p['U'] * p['w']; cieco(o - Y * .3, o + w - Y * .3, o + w + Y * p['h'], o + Y * p['h']); cieco(o + Y * p['h'], o + w + Y * p['h'], o + w + Y * p['h'] - p['N'] * 10, o + Y * p['h'] - p['N'] * 10)
cieco((-60, -9, 200), (60, -9, 200), (60, -9, -500), (-60, -9, -500)); oggetto('dietro', np.array(dp, float), np.array(dt), mats=[materiale('dietro', colore=(.3, .28, .25))])
print('scena pronta', round(time.time() - T0, 1), 's; tri', {k: len(G[k][3]) for k in ks})
if MODO == 'bozza':
    V = dict(l=((0, 3.95, -337), (0, 1.2, -352), 62, 1280, 720), m=((0, 2.4, -362), (0, 1.2, -345), 50, 1280, 720), n=((-4.2, 2.6, -357), (6, 1.0, -351), 58, 1280, 720), o=((4.2, 2.6, -357), (-6, 1.0, -351), 58, 1280, 720), a=((0, 3.75, 40), (0, 3.6, 10), 56, 1280, 720), b=((0, 3.75, -72), (0, 4.2, -100), 60, 1280, 720), c=((0, 4.3, -160), (0, 4.4, -190), 72, 600, 1080), d=((-1.5, 2.6, -112), (8, 3.0, -128), 62, 1280, 720), e=((1.8, 2.6, -112), (-6, 3.6, -126), 62, 1280, 720), f=((0, 3.75, -318), (0, 5.4, -345), 60, 1280, 720), g=((0, 2.6, 20), (-4.4, 2.6, 13), 60, 1280, 720), h=((0, 2.6, 24), (4.4, 2.6, 17), 60, 1280, 720), i=((0, 3.75, -374), (.6, 3.6, -398), 60, 1280, 720), j=((0, 3.2, 96), (0, 4, 125), 60, 1280, 720), k=((1.2, 2.6, -407.5), (3.2, 1.9, -396), 60, 1280, 720))
    for k in (ARG[1] if len(ARG) > 1 else 'abc'): render(f'pv/r_{k}.jpg', *V[k], 40)
else:
    json.dump(dict(S=S.tolist(), LW=LW, LH=LH, PG=PG, TR=TR, Z0=ZA + 8, OT=OT, ZN=ZN, ZS=ZS, XT=XT, XR=XR, M1=M1, busto=BUSTO, PIA=PIA, XP=XP, INC=INC, W=W, HB=HB, luci=LUCI, ZF=ZF, ZT=ZT, facciate=[dict(k=p['k'], O=np.round(p['O'], 4).tolist(), U=p['U'].tolist(), N=p['N'].tolist(), sx=p['sx'], sy=p['sy'], lm=list(p['lm']), tinta=p['tinta']) for p in P]), open(COTTO + '/ponte.json', 'w'))
    np.savez(COTTO + '/ponte_tipi.npz', nomi=np.array(list(RL)), **{f'{k}_{c}': np.asarray(v, np.int32 if c == 't' else np.float32) for k in RL for c, v in zip('abntfl', G[k]) if c != 'f'})
    np.savez(COTTO + '/ponte_mesh.npz', strada_p=np.array(g_p, np.float32), strada_u=np.array(g_u, np.float32), strada_l=np.array(g_l, np.float32), strada_t=np.array(g_t), muri_p=np.array(MP, np.float32), muri_n=np.array(MN, np.float32), muri_u=np.array(MU0, np.float32), muri_l=ML2.astype(np.float32), muri_t=np.array(MT), **{f'{n}_{c}': np.asarray(v, np.int32 if c == 't' else np.float32) for n, q in dict(kit=K, kim=KM, banco=KB).items() for c, v in zip('pnut', (q.p, q.n, q.t, q.f))})
    q = 1 if MODO == 'cuoci' else 8
    def luci(nome, ogg, w, h, passate, **k): t = time.time(); L = bpy.data.images.new('lm_' + nome, w, h, float_buffer=True, is_data=True); [cuoci(o, L, passate, 3, **k) for o in ogg]; np.save(f'{COTTO}/ponte_{nome}.npy', pixel(L)[..., :3].astype(np.float16)); print('luce', nome, round(time.time() - t), 's', flush=True)
    luci('f', (F, F2, MO), LW, LH, 1024 // q); luci('s', (ST,), GW, GH, 1280 // q); luci('sole', (ST,), GW, GH, 64, filtro={'DIRECT'})
    t = time.time(); np.savez(COTTO + '/ponte_luce.npz', kit=cuoci_quadri(KO, K, 320 // q), kim=cuoci_quadri(KN, KM, 320 // q), banco=cuoci_quadri(BO, KB, 256 // q)); print('luce pezzi', round(time.time() - t), 's')
print('fatto', round(time.time() - T0, 1), 's')
