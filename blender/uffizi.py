"""Piazzale degli Uffizi e piazza della Signoria: dispone le facciate vere, costruisce la loggia di pietra, la torre e le statue, cuoce il sole del pomeriggio.
blender --background --factory-startup --python blender/uffizi.py -- [bozza|cuoci]        (misure e coordinate: STATO.md)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from citta import *
from rilievi_uff import RL
import random, time
T0 = time.time(); MODO = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'bozza'
S = np.array([-.333, .866, .373]); S = S / np.linalg.norm(S); Y = np.array([0, 1., 0])
FAC = json.load(open(TEX + '/facciate.json')); PZ = json.load(open(TEX + '/pezzi.json'))
MURO, GL, Z0, NC, PASSO, IR = 7.0, 6.4, 143.0, 40, 11.0, 24; ZF = Z0 - NC * PASSO               # ali del piazzale: 40 campate da z = 143 a z = -297
rnd = random.Random(7); vec = lambda *q: np.array(q, float)
MERLI = [(-1.4, -.9), (.77, 2.39), (4.3, 5.9), (7.81, 9.34), (11.23, 12.74), (14.76, 16.29), (18.34, 19.52), (21.9, 23.2), (31.98, 33.58), (35.77, 37.32), (39.6, 41.09), (43.39, 44.88)]
RL['pv']['forme'] += [('r', x, 41.95, y, 44.2, -.5) for x, y in MERLI]      # vuoti fra i merli
RL['lans'] = dict(RL['lan'], u=(0, 13.8), tex='lan')                                            # il fianco della loggia: un arco solo, stessa foto
# versioni semplici: per le campate lontane e per chiudere gli scorci in fondo alle strade
larghe = [f for f in RL['uffizi']['forme'] if f[0] == 'r' and f[3] - f[1] > 10.9 and f[5] > .12]
for k, t, q in (('uffizi_s', 'uffizi', dict(forme=larghe)), ('case_s', 'case', dict(forme=[f for f in RL['case']['forme'] if f[-1] == -.5])), ('nord_s', 'nord', dict(forme=[f for f in RL['nord']['forme'] if f[-1] == -.5])), ('gen_s', 'gen', dict(forme=[])), ('lan_f', 'lan', dict(forme=[])), ('lans_f', 'lan', dict(forme=[], u=(23.2, 37)))): RL[k] = dict(RL[t], tex=t, **q)
G = {k: rilievo(q['forme'], *q['u'], q['h']) for k, q in RL.items()}
_z = np.load(COTTO + '/lungarno_tipi.npz'); _a, _b, _n, _t, _l = (_z['uff_' + c] for c in 'abntl'); RL['uff'] = dict(u=(0, 16.15), h=22.6); G['uff'] = (_a, _b, _n, _t, _n[:, 2] > .5, _l)          # la Serliana verso l'Arno, già fatta per il Lungarno
def buca(g, fondo=-.5): a, b, n, t, fr, l = g; via = (np.abs(a[t][:, :, 2] - fondo) < 1e-3).all(1) & (n[t][:, :, 2] > .5).all(1); return a, b, n, t[~via], fr, l
for k in ('pv', 'gen', 'case', 'case_s', 'nord', 'nord_s', 'lan', 'lans'): G[k] = buca(G[k])

# ---- facciate: O = punto (u0, 0), U = verso della texture, N = fuori dal muro -------------------------------------------------------------
P = []; est = lambda N: np.cross(Y, N)
def facciata(k, O, N, flip=False, ppm=14., lm=True, sy=1., tinta=(1, 1, 1), d=0.):
    """O = spigolo sinistro per chi guarda la facciata"""
    N = np.asarray(N, float); N = N / np.linalg.norm(N); E = est(N); w = RL[k]['u'][1] - RL[k]['u'][0]; O = np.asarray(O, float) + N * d
    P.append(dict(k=k, O=O + E * w if flip else O, U=-E if flip else E, N=N, w=w, h=RL[k]['h'] * sy, sy=sy, sx=1., tinta=tinta, ppm=ppm, cotta=lm, flip=flip))
RIF = {(-1, False): IR, (-1, True): IR + 1, (1, False): IR, (1, True): IR + 1}                          # la luce si cuoce su queste campate e vale per tutte
for i in range(NC):
    z = Z0 - PASSO * i; fl = i % 2 == 1
    for l in (-1, 1): facciata('uffizi', (MURO * l, GL, z if l < 0 else z - PASSO), (-l, 0, 0), fl, 36., RIF[l, fl] == i, tinta=[(1, 1, 1), (1.02, .99, .95), (.97, .98, 1.0)][(i // 2 + (l > 0)) % 3])
PA = vec(5, 0, -310); dN = vec(-.127, 0, -.992); dN /= np.linalg.norm(dN); NW = vec(-dN[2] * -1, 0, dN[0] * -1); NW = vec(dN[2], 0, -dN[0])            # facciata sulla piazza: guarda a ovest
PN = PA + dN * 44.9; facciata('pv', PA + dN * 46.2, NW, ppm=19.); facciata('pv', PA - est(-dN) * 1.3, -dN, ppm=10.); facciata('pv', PN - est(dN) * 46.2, dN, ppm=6., tinta=(.98, .97, .97))
facciata('lan', (-7, 0, -310), (0, 0, -1)); facciata('lans', (-7, 0, ZF), (1, 0, 0), ppm=16.)
A, B = vec(-67.6, 0, -330.9), vec(-79.9, 0, -366.8); q = (B - A) / np.linalg.norm(B - A); facciata('gen', A, (-q[2], 0, q[0]))
q = vec(.946, 0, -.324); n = vec(.324, 0, .946); facciata('nord', (-69.6, 0, -383), n); facciata('case', vec(-69.6, 0, -383) + q * 48.5, n, flip=True, ppm=10.); facciata('nord', vec(-69.6, 0, -383) + q * 88, n, ppm=6., tinta=(1.02, .95, .86))
facciata('case', (-46.5, 0, -311), (.25, 0, -.97), ppm=12.)
# scorci in fondo alle strade laterali, fianco del palazzo di fronte, testata dell'ala destra, arco verso l'Arno dietro la partenza
NG = (A - B) / np.linalg.norm(A - B); facciata('gen_s', A - est(NG) * 37.88, NG, ppm=6.); facciata('case_s', (-93, 0, -300), (1, 0, 0), ppm=4.); facciata('nord_s', (-112, 0, -383.5), (.74, 0, .67), ppm=4.); facciata('case_s', (-137.7, 0, -355.1), (.74, 0, .67), ppm=4.)
facciata('case_s', vec(-69.6, 0, -383) + q * 26 - n * 24, n, ppm=4., tinta=(1, .95, .85)); facciata('case_s', (52, 0, -322), (-1, 0, 0), ppm=4.); facciata('nord_s', (54, 0, -426), (-1, 0, 0), ppm=4.); facciata('case_s', (54, 0, -384), (-1, 0, 0), ppm=4., tinta=(1, .93, .82)); facciata('uffizi_s', (18, GL, ZF), (0, 0, -1), ppm=8.); facciata('uff', (8.075, 0, Z0 + 2), (0, 0, -1), ppm=12.); facciata('nord_s', (21, -4, Z0 + 95), (0, 0, -1), ppm=4., tinta=(.95, .97, 1.04))
FO = -304.0; facciata('lan_f', (-7, 0, FO), (0, 0, -1), ppm=8.); facciata('lans_f', (-9.7, 0, ZF - .1), (1, 0, 0), ppm=8.)     # fondali della loggia: la foto stessa, qualche metro più indietro
LM = 2048
for fat in np.arange(1.04, .6, -.02):       # la densità più alta che entra nella carta
    x = y = riga = 0
    for h, i in sorted((-p['h'] * p['ppm'], i) for i, p in enumerate(P) if p['cotta']):
        p = P[i]; w, h = int(math.ceil(p['w'] * p['ppm'] * fat)), int(math.ceil(p['h'] * p['ppm'] * fat))
        if x + w + 4 > LM: x = 0; y += riga; riga = 0
        p['lm'] = (x + 2, y + 2, w, h); x += w + 4; riga = max(riga, h + 4)
    if y + riga <= LM: break
print('carta della luce facciate: usata fino a', y + riga, 'di', LM, 'fattore', round(fat, 2)); assert y + riga <= LM
for i, p in enumerate(P):
    if p['k'] == 'uffizi' and not p['cotta']: l = 1 if p['N'][0] < 0 else -1; p['lm'] = P[2 * RIF[l, p['flip']] + (l > 0)]['lm']

# ---- la loggia di una campata, in coordinate locali: x = distanza dall'asse del piazzale (sempre positiva), z da 0 a -11 ------------------------
def loggia(q, k):
    """q = Kit dell'atlante `pezzi`, k = Kit dell'atlante comune (gronde, tetti)"""
    ex, ez = vec(1, 0, 0), vec(0, 0, -1); p = lambda x, y, z: vec(x, y, -z)                    # z locale cresce lungo la corsa
    def muro(z0, z1, x, y0, y1, zona, uv=((0, 0), (1, 0), (1, 1), (0, 1))): q.quad(p(x, y0, z1), p(x, y0, z0), p(x, y1, z0), p(x, y1, z1), zona, uv, n=vec(-1, 0, 0))
    def piano(x0, x1, y, z0, z1, zona, su=True, uv=((0, 0), (1, 0), (1, 1), (0, 1))): q.quad(p(x0, y, z0), p(x1, y, z0), p(x1, y, z1), p(x0, y, z1), zona, uv, n=vec(0, 1 if su else -1, 0))
    L = PASSO; n = 3
    for i, (x, y) in enumerate(((5.8, .15), (6.2, .3), (6.6, .45))):                               # tre gradini
        for j in range(n):
            a, b = L * j / n, L * (j + 1) / n; muro(a, b, x, y - .15, y, 'colonna', ((0, .52), (1, .52), (1, .56), (0, .56))); piano(x, x + .42 if i < 2 else 7.4, y, a, b, 'colonna', uv=((0, .1), (1, .1), (1, .5), (0, .5)))
    for j in range(4): piano(7.4, 12.6, .45, L * j / 4, L * (j + 1) / 4, 'bugna')
    # muro di fondo: intonaco, lesene, porte; volta a botte ribassata
    for j in range(4):
        a, b = L * j / 4, L * (j + 1) / 4
        for y0, y1 in ((.45, 2.4), (2.4, 5.2)): muro(a, b, 12.5, y0, y1, 'intonaco', ((0, .2), (1, .2), (1, .8), (0, .8)))
        pr = [(12.5, 5.2), (11.9, 6.25), (10.1, 6.85), (8.6, 6.25), (7.95, 5.7)]
        for (xa, ya), (xb, yb) in zip(pr, pr[1:]): q.quad(p(xa, ya, a), p(xa, ya, b), p(xb, yb, b), p(xb, yb, a), 'intonaco', ((0, .25), (1, .25), (1, .8), (0, .8)), n=vec(xa - 10.2, -1.5, 0) / np.hypot(xa - 10.2, 1.5) * vec(-1, 1, 1))
    for z in (0., 3.96, 7.24, 11.): muro(max(0, z - .35), min(L, z + .35), 12.4, .45, 5.2, 'colonna')
    muro(4.75, 6.45, 12.38, .45, 3.9, 'bugna'); muro(4.95, 6.25, 12.36, .45, 3.7, 'porta')
    piano(6.95, 7.95, 6.4, 0, L, 'fascia', su=False); q.quad(p(7.95, 5.7, 0), p(7.95, 5.7, L), p(7.95, 6.4, L), p(7.95, 6.4, 0), 'fascia', n=vec(1, 0, 0))
    # pilastro con la nicchia, a cavallo dell'inizio della campata
    zp, X = .82, 6.9; vb, vt, r = 2.15, 4.55, .60; arco = [(r * math.cos(t), vt + r * math.sin(t)) for t in np.linspace(math.pi, 0, 9)]; T = lambda z, y: ((z + zp) / (2 * zp), (y - .45) / 5.95)
    def fronte(z0, y0, z1, y1): muro(z0, z1, X, y0, y1, 'bugna', (T(z1, y0), T(z0, y0), T(z0, y1), T(z1, y1)))
    fronte(-zp, 1.0, zp, vb); fronte(-zp, vb, -r, vt); fronte(r, vb, zp, vt); fronte(-zp, vt + r, zp, 5.95)
    for (za, ya), (zb, yb) in zip(arco, arco[1:]):
        q.quad(p(X, ya, za), p(X, yb, zb), p(X, vt + r, zb), p(X, vt + r, za), 'bugna', (T(za, ya), T(zb, yb), T(zb, vt + r), T(za, vt + r)), n=vec(-1, 0, 0)); q.quad(p(X, ya, za), p(X, yb, zb), p(X + .5, yb, zb), p(X + .5, ya, za), 'colonna', n=vec(0, -(ya - vt + .01), 0) / (abs(ya - vt) + .01))
    fronte(-zp, vt, -r, vt + r); fronte(r, vt, zp, vt + r)
    curva = [(X, -r), (X + .32, -r * .92), (X + .52, -r * .45), (X + .56, 0), (X + .52, r * .45), (X + .32, r * .92), (X, r)]
    for (xa, za), (xb, zb) in zip(curva, curva[1:]): m = vec(X - (xa + xb) / 2 - .1, 0, (za + zb) / 2); q.quad(p(xa, vb, za), p(xb, vb, zb), p(xb, vt + r, zb), p(xa, vt + r, za), 'colonna', n=m / np.linalg.norm(m))
    piano(X, X + .6, vb, -r, r, 'colonna'); q.scatola(p(X - .14, vb - .16, -.72), vec(.14, 0, 0), vec(0, .16, 0), vec(0, 0, -1.44), 'cornice', 'lud')
    for y, h, s in ((.45, .55, .09), (5.95, .45, .1)): q.scatola(p(X - s, y, -zp - s), vec(1.4, 0, 0), vec(0, h, 0), vec(0, 0, -2 * (zp + s)), 'fascia' if y > 1 else 'cornice', 'lfbud')
    for ya, yb in ((1.0, 2.2), (2.2, 3.4), (3.4, 4.7), (4.7, 5.95)):         # i fianchi stanno fra base e capitello, a pezzi: metà al sole e metà all'ombra
        va, vb_ = (ya - .45) / 5.95, (yb - .45) / 5.95
        for z, n in ((-zp, 1), (zp, -1)):
            for xa, xb, ua, ub in ((X, X + .55, 0, .46), (X + .55, X + 1.2, .46, 1)): q.quad(p(xa, ya, z), p(xb, ya, z), p(xb, yb, z), p(xa, yb, z), 'bugna', ((ua, va), (ub, va), (ub, vb_), (ua, vb_)), n=vec(0, 0, n))
        q.quad(p(X + 1.2, ya, -zp), p(X + 1.2, ya, zp), p(X + 1.2, yb, zp), p(X + 1.2, yb, -zp), 'bugna', ((0, va), (1, va), (1, vb_), (0, vb_)), n=vec(1, 0, 0))
    # due colonne toscane su plinto
    for z in (3.96, 7.24):
        c = p(7.42, 0, z); q.scatola(c + vec(-.46, .45, .46), vec(.92, 0, 0), vec(0, .72, 0), vec(0, 0, -.92), 'bugna', 'lrfbu')
        giri = [(1.17, .45), (1.27, .47), (1.36, .37), (3.2, .355), (5.62, .30), (5.70, .345), (5.76, .31), (5.9, .32), (6.06, .43)]; m = 10
        for (y0, r0), (y1, r1) in zip(giri, giri[1:]):
            for j in range(m):
                a, b = 2 * math.pi * j / m, 2 * math.pi * (j + 1) / m; f = lambda t, r, y: c + vec(r * math.cos(t), y, r * math.sin(t)); g = (a + b) / 2; k0 = len(q.p); v0, v1 = (y0 - 1.1) / 5, (y1 - 1.1) / 5
                q.quad(f(b, r0, y0), f(a, r0, y0), f(a, r1, y1), f(b, r1, y1), 'colonna', (((j + 1) % 5 / 5 if (j + 1) % 5 else 1, v0), (j % 5 / 5, v0), (j % 5 / 5, v1), ((j + 1) % 5 / 5 if (j + 1) % 5 else 1, v1)), n=vec(math.cos(g), 0, math.sin(g)))
                for h, t in zip(range(k0, k0 + 4), (b, a, a, b)): q.n[h] = vec(math.cos(t), 0, math.sin(t))
        q.scatola(c + vec(-.46, 6.06, .46), vec(.92, 0, 0), vec(0, .34, 0), vec(0, 0, -.92), 'cornice', 'lrfbd')
    # gronda e tetto (atlante comune)
    h, sp = GL + 16.3, 1.75; xm = MURO; g = lambda s, y, z: p(xm - s, y, z)
    for j in range(2):
        a, b = L * j / 2, L * (j + 1) / 2; k.quad(g(.1, h, b), g(.1, h, a), g(sp, h - .35, a), g(sp, h - .35, b), 'gronda', ((0, 1), (.9, 1), (.9, 0), (0, 0)), n=vec(0, -1, 0)); k.quad(g(-6.5, h + 2.1, b), g(-6.5, h + 2.1, a), g(sp + .06, h - .22, a), g(sp + .06, h - .22, b), 'coppo', ((0, 0), (1, 0), (1, 1), (0, 1)), n=vec(-.3, .95, 0))
        k.quad(g(sp, h - .35, b), g(sp, h - .35, a), g(sp, h - .22, a), g(sp, h - .22, b), 'trave', n=vec(-1, 0, 0)); k.quad(g(sp + .14, h - .3, b), g(sp + .14, h - .3, a), g(sp + .08, h - .16, a), g(sp + .08, h - .16, b), 'grondaia', n=vec(-1, .2, 0))
def loggia_s(q):
    """la stessa campata vista da lontano: le masse, senza i dettagli"""
    L = PASSO; p = lambda x, y, z: vec(x, y, -z); I = ((0, 0), (1, 0), (1, 1), (0, 1)); C = ((0, .1), (1, .1), (1, .5), (0, .5))
    def muro(z0, z1, x, y0, y1, zona, uv=I): q.quad(p(x, y0, z1), p(x, y0, z0), p(x, y1, z0), p(x, y1, z1), zona, uv, n=vec(-1, 0, 0))
    def piano(x0, x1, y, zona, su=True, uv=I): q.quad(p(x0, y, 0), p(x1, y, 0), p(x1, y, L), p(x0, y, L), zona, uv, n=vec(0, 1 if su else -1, 0))
    for i, (x, y) in enumerate(((5.8, .15), (6.2, .3), (6.6, .45))): muro(0, L, x, y - .15, y, 'colonna', ((0, .52), (1, .52), (1, .56), (0, .56))); piano(x, x + .42 if i < 2 else 7.4, y, 'colonna', uv=C)
    piano(7.4, 12.6, .45, 'bugna'); muro(0, L, 12.5, .45, 5.2, 'intonaco', ((0, .2), (1, .2), (1, .8), (0, .8))); muro(4.95, 6.25, 12.4, .45, 3.7, 'porta')
    for (xa, ya), (xb, yb) in (((12.5, 5.2), (10.1, 6.85)), ((10.1, 6.85), (7.95, 5.7))): q.quad(p(xa, ya, 0), p(xa, ya, L), p(xb, yb, L), p(xb, yb, 0), 'intonaco', ((0, .25), (1, .25), (1, .8), (0, .8)), n=vec(-.3 if xa > 11 else .3, -.95, 0))
    piano(6.95, 7.95, 6.4, 'fascia', su=False); zp, X = .82, 6.9
    for a, b in ((-zp, 0), (0, zp)): muro(a, b, X, .45, 6.4, 'bugna', ((0, 0), (.5, 0), (.5, 1), (0, 1)))
    muro(-.6, .6, X - .02, 2.15, 4.9, 'colonna', C)
    for z, n in ((-zp, 1), (zp, -1)): q.quad(p(X, .45, z), p(X + 1.2, .45, z), p(X + 1.2, 6.4, z), p(X, 6.4, z), 'bugna', n=vec(0, 0, n))
    q.scatola(p(X - .1, 5.95, -.92), vec(1.4, 0, 0), vec(0, .45, 0), vec(0, 0, -1.84), 'fascia', 'lfb')
    for z in (3.96, 7.24):
        c = p(7.42, 0, z); q.scatola(c + vec(-.46, .45, .46), vec(.92, 0, 0), vec(0, .72, 0), vec(0, 0, -.92), 'bugna', 'lfb'); q.scatola(c + vec(-.46, 6.0, .46), vec(.92, 0, 0), vec(0, .4, 0), vec(0, 0, -.92), 'cornice', 'lfb')
        for j in range(6):
            a, b = math.pi * j / 3, math.pi * (j + 1) / 3; f = lambda t, r, y: c + vec(r * math.cos(t), y, r * math.sin(t)); g = (a + b) / 2; q.quad(f(b, .38, 1.17), f(a, .38, 1.17), f(a, .32, 6.0), f(b, .32, 6.0), 'colonna', n=vec(math.cos(g), 0, math.sin(g)))
    h, sp = GL + 16.3, 1.75; g = lambda s, y, z: p(MURO - s, y, z)
    q.quad(g(.1, h, L), g(.1, h, 0), g(sp, h - .35, 0), g(sp, h - .35, L), 'gronda', ((0, 1), (1, 1), (1, 0), (0, 0)), n=vec(0, -1, 0)); q.quad(g(sp, h - .35, L), g(sp, h - .35, 0), g(sp, h - .16, 0), g(sp, h - .16, L), 'trave', n=vec(-1, 0, 0))
def statua(q, nome, O, X, scala=1., piega=.0):
    """sagoma ritagliata: O = piedi, X = verso destra per chi guarda"""
    from triangola import ritaglio
    X = np.asarray(X, float); X = X / np.linalg.norm(X); N = np.cross(X, Y); o = [c for c in PZ['sagome'][nome] if c['est']]
    for c in o:
        a, uv, t = ritaglio(np.array(c['p']), np.array(c['uv'])); m = np.abs(a[:, 0]).max()
        for f in t:
            k = len(q.p)
            for i in (f[0], f[1], f[2], f[2]): q.p.append(np.asarray(O, float) + X * a[i, 0] * scala + Y * a[i, 1] * scala - N * piega * (a[i, 0] / m) ** 2); q.t.append(tuple(uv[i])); q.n.append(N)
            q.f.append((k, k + 1, k + 2) if np.cross(q.p[k + 1] - q.p[k], q.p[k + 2] - q.p[k]) @ N > 0 else (k, k + 2, k + 1))          # girata verso chi guarda, se no la luce si cuoce sul retro
ZP = dict(PZ['zone']); LG, LS = Kit(ZP), Kit(ZP); loggia(LG, LG); loggia_s(LS); print('loggia', len(LG.f), 'tri per campata, da lontano', len(LS.f))

# ---- tutto il resto: statue, torre, interni della Loggia dei Lanzi -------------------------------------------------------------------------
K = Kit(ZP); KT = Kit(ZP); nomi = ['cosimo_p', 'cellini', 'ferrucci', 'giovanni', 'guido']
for i in range(NC + 1):
    for l in (-1, 1): z = Z0 - PASSO * i; a = .44; statua(K, nomi[(i * 2 + (l > 0) * 3 + i // 5) % 5], (l * (6.9 + .17), 2.17, z), (math.sin(a), 0, l * math.cos(a)), .96, .10)
TC = PA + dN * 17.3 + NW * (1.75 - 4.15); U = est(NW)
def torre():
    X = lambda x: (x - 290) / 130; V = lambda y: 1 - (y - 85) / 615; H = lambda y: 11.8 + (1113 - y) / 13.364
    for f in range(4):
        n = [NW, -U, -NW, U][f]; e = est(n); w = lambda a, y, d: TC + e * a + n * d + Y * y
        def pezzo(a0, a1, d0, d1, y0, y1, x0, x1, s0=None, s1=None):         # quadro da (quota pixel y0, mezza larghezza a0, sporto d0) a (y1, a1, d1), con le quote della striscia s0..s1
            s0, s1 = s0 or y0, s1 or y1; KT.quad(w(-a0, H(y0), d0), w(a0, H(y0), d0), w(a1, H(y1), d1), w(-a1, H(y1), d1), 'torre', ((X(x0[0]), V(s0)), (X(x0[1]), V(s0)), (X(x1[1]), V(s1)), (X(x1[0]), V(s1))))
        b = 4.15; c = 5.5; F = (298, 388)
        if f == 0: pezzo(b, b, b, b, 720, 610, F, F, 699, 610)
        else: pezzo(b, b, b, b, 720, 610, F, F, 604, 500)
        pezzo(b, b, b, b, 610, 430, F, F); pezzo(b, c, b, c, 430, 345, F, (295, 414)); pezzo(c, c, c, c, 345, 256, (295, 414), (295, 414))
        for j in range(5): o = -c + 2 * c * (j + .06) / 5; KT.scatola(w(o, H(256), c) - n * .7, e * 1.45, Y * 2.0, n * .7, 'torre', 'frlbu', ((.25, .32), (.45, .32), (.45, .37), (.25, .37)))
        d = 4.0; pezzo(d, d, d, d, 256, 126, (289, 381), (289, 381), 233, 126); pezzo(d, d + .5, d, d + .5, 126, 118, (289, 381), (289, 381)); pezzo(d + .5, d + .5, d + .5, d + .5, 118, 107, (289, 381), (289, 381))
        for j in range(5): o = -4.5 + 9 * (j + .06) / 5; KT.scatola(w(o, H(107), 4.5) - n * .55, e * 1.15, Y * 1.25, n * .55, 'torre', 'frlbu', ((.25, .32), (.42, .32), (.42, .36), (.25, .36)))
    for h, r in ((H(256) - .1, 5.4), (H(107) - .1, 4.4)): KT.quad(TC + (-U - NW) * r + Y * h, TC + (U - NW) * r + Y * h, TC + (U + NW) * r + Y * h, TC + (-U + NW) * r + Y * h, 'bugna', n=Y)
    KT.tubo([TC + Y * 87.5, TC + Y * 90.2, TC + Y * 90.6, TC + Y * 91.2, TC + Y * 91.6, TC + Y * 94.2], [1.7, .22, .5, .5, .1, .05], 'rame', 8)
torre()
statua(K, 'ercole', (1.9, 0, -315.2), (.94, 0, -.35)); statua(K, 'david', (.3, .0, -325.5), (.90, 0, -.43)); statua(K, 'nettuno', (-9, 1.9, -363), (.80, 0, -.60), 1.0); statua(K, 'cosimo', (-15, 0, -384), (.80, 0, -.60))
q = [vec(-9 + 4.2 * math.cos(t), 0, -363 + 4.2 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 9)]                   # vasca del Nettuno
for a, b in zip(q, q[1:]): c = vec(-9, 0, -363); n = (a + b) / 2 - c; n /= np.linalg.norm(n); K.quad(b, a, a + Y * 1.1, b + Y * 1.1, 'colonna', n=n); K.quad(b + Y * 1.1, a + Y * 1.1, c + (a - c) * .86 + Y * 1.1, c + (b - c) * .86 + Y * 1.1, 'colonna', n=Y); K.quad(c + (b - c) * .3 + Y * .7, c + (a - c) * .3 + Y * .7, c + (a - c) * .22 + Y * 2.0, c + (b - c) * .22 + Y * 2.0, 'colonna', n=n); K.quad(c + (b - c) * .9 + Y * .8, c + (a - c) * .9 + Y * .8, c + Y * .8, c + Y * .8, 'colonna', n=Y)
# interno della Loggia dei Lanzi: pavimento, volta, pareti; il fondale è la foto stessa, sei metri più indietro
for i in range(6):
    x0, x1 = -7 - 37 * i / 6, -7 - 37 * (i + 1) / 6; K.quad(vec(x1, 1.6, -297.4), vec(x0, 1.6, -297.4), vec(x0, 1.6, -310), vec(x1, 1.6, -310), 'bugna', n=Y); K.quad(vec(x0, 17.6, -297.4), vec(x1, 17.6, -297.4), vec(x1, 17.6, -310), vec(x0, 17.6, -310), 'intonaco', ((0, .2), (1, .2), (1, .8), (0, .8)), n=-Y); K.quad(vec(x0, 24.4, -297), vec(x1, 24.4, -297), vec(x1, 24.4, -310.7), vec(x0, 24.4, -310.7), 'bugna', n=Y)
for x0, x1, z0, z1, n in ((-44, -44, -297.4, -310, vec(1, 0, 0)), (-7, -44, -297.2, -297.2, vec(0, 0, -1)), (-44, -44.01, -310, -297, vec(-1, 0, 0))):
    for j in range(3): K.quad(vec(x0, 8.1 * j, z0), vec(x1, 8.1 * j, z1), vec(x1, 8.1 * (j + 1), z1), vec(x0, 8.1 * (j + 1), z0), 'torre', ((.08, .20), (.74, .20), (.74, .42), (.08, .42)), n=n)
for l in (-1, 1):                 # testate dei gradini e delle logge verso la piazza
    for x, y in ((5.8, .15), (6.2, .3), (6.6, .45)): K.quad(vec(l * x, y - .15, ZF), vec(l * 12.6, y - .15, ZF), vec(l * 12.6, y, ZF), vec(l * x, y, ZF), 'cornice', ((0, .1), (1, .1), (1, .8), (0, .8)), n=vec(0, 0, -1))
q = Z0 + 2      # oltre l'arco: la strada, la spalletta e i palazzi dell'altra riva
for x in (-14, 0): K.quad(vec(x, 0, q), vec(x, 0, q + 13), vec(x + 14, 0, q + 13), vec(x + 14, 0, q), 'bugna', n=Y); K.scatola(vec(x + 14, 0, q + 12.6), vec(-14, 0, 0), vec(0, 1.05, 0), vec(0, 0, .4), 'cornice', 'fbu')
K.quad(vec(12.5, .45, ZF), vec(18.2, .45, ZF), vec(18.2, 6.4, ZF), vec(12.5, 6.4, ZF), 'bugna', n=vec(0, 0, -1)); K.quad(vec(12.5, 0, ZF), vec(52, 0, ZF), vec(52, .45, ZF), vec(12.5, .45, ZF), 'cornice', n=vec(0, 0, -1))
for j in range(3): K.quad(vec(18.2 + 11.3 * (j + 1), .3, ZF + .1), vec(18.2 + 11.3 * j, .3, ZF + .1), vec(18.2 + 11.3 * j, 17, ZF + .1), vec(18.2 + 11.3 * (j + 1), 17, ZF + .1), 'torre', ((.08, .20), (.74, .20), (.74, .42), (.08, .42)), n=vec(0, 0, -1))
print('pezzi', len(K.f), 'tri; torre', len(KT.f), 'tri', round(time.time() - T0, 1), 's')

# ---- il banchino all'arrivo e i ritrattisti lungo il piazzale (atlante di foto/banchino.py) ---------------------------------------------------
ZB = json.load(open(TEX + '/banchino.json')); BN = np.load(TEX + '/banchino.npz'); KB, KR = Kit(ZB), Kit(ZB); INGOMBRI = []
ANG = math.radians(49); AV, DE = vec(-math.sin(ANG), 0, -math.cos(ANG)), vec(math.cos(ANG), 0, -math.sin(ANG)); FINE = vec(-58.88, 0, -367.14)      # path.ts: arrivo a 500 m
PSI = ANG + math.pi / 2; TAV = FINE + AV * 1.2 + DE * 2.3; RB = np.array([[math.cos(PSI), 0, math.sin(PSI)], [0, 1, 0], [-math.sin(PSI), 0, math.cos(PSI)]])      # qui il banchino sta a destra e si mangia guardando indietro, verso il palazzo
for i in range(0, len(BN['p']), 4): k = len(KB.p); KB.p += list(BN['p'][i:i + 4] @ RB.T + TAV); KB.n += list(BN['n'][i:i + 4] @ RB.T); KB.t += [tuple(x) for x in BN['t'][i:i + 4]]; KB.f += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
def cavalletto(q, x, z, giro, zona, w, h, y0=.62):
    c, s_ = math.cos(giro), math.sin(giro); ex, nz = vec(c, 0, -s_), vec(s_, 0, c); O = vec(x, 0, z); su = Y * math.cos(.2) - nz * math.sin(.2); b = O + Y * y0 + nz * .215
    q.scatola(b - ex * w / 2 - nz * .035, ex * w, su * h, nz * .03, 'legno', 'rlbu'); a = b - ex * w / 2 + nz * .001; q.quad(a, a + ex * w, a + ex * w + su * h, a + su * h, zona)
    for u in (-.27, .27): q.tubo([O + ex * u + nz * .3, O + ex * u * .25 + Y * 1.62 - nz * .12], .016, 'legno', 3)
    q.tubo([O - nz * .5, O + Y * 1.55 - nz * .1], .016, 'legno', 3); q.scatola(b - ex * (w / 2 + .03) - Y * .03 - nz * .03, ex * (w + .06), Y * .03, nz * .1, 'legno', 'fru'); INGOMBRI.append((round(x, 2), round(z, 2), .55))
MIS = dict(q0=(.8, .6), q1=(.84, .64), q2=(.58, .77), q3=(.86, .6), q4=(.82, .69), **{f'r{j}': (.62, .58) for j in range(5)})
RITRATTISTI = [96, 58, 22, -15, -52, -90, -128, -166, -204, -242, -280]       # comparse.ts: qui ci sono i pittori
for i, z in enumerate(RITRATTISTI):
    for j, (x, dz, g, k) in enumerate(((3.75, 0, -.50, f'r{(i * 2) % 5}'), (4.35, -1.35, -.62, f'q{(i * 3) % 5}'), (3.8, -2.75, -.55, f'r{(i * 2 + 1) % 5}'), (4.4, -4.1, -.75, f'q{(i * 3 + 2) % 5}'))): cavalletto(KR, x + .12 * ((i * 7 + j * 3) % 5 - 2), z + dz, g + .1 * ((i * 5 + j) % 3 - 1), k, *MIS[k])
    x, z1, r, h = 5.0, z - 1.0, 1.2, 2.5; KR.tubo([(x, 0, z1), (x, h, z1)], .02, 'acciaio', 4); m = 8; te = ('telo', 'rosso', 'verde', 'crema')[i % 4]      # ombrellone e sgabello
    for a, b in ((2 * math.pi * e / m, 2 * math.pi * (e + 1) / m) for e in range(m)): f = lambda q, k, y: vec(x + r * k * math.cos(q), y, z1 + r * k * math.sin(q)); KR.quad(f(b, 1, h - .42), f(a, 1, h - .42), f(a, .02, h), f(b, .02, h), te); KR.quad(f(b, 1, h - .55), f(a, 1, h - .55), f(a, 1, h - .42), f(b, 1, h - .42), te); KR.quad(f(a, 1, h - .43), f(b, 1, h - .43), f(b, .02, h - .01), f(a, .02, h - .01), te)
    KR.scatola((x - .55, .42, z1 + .35), (.34, 0, 0), (0, .04, 0), (0, 0, .3), 'legno', 'frblu'); [KR.tubo([(x - .55 + u, 0, z1 + .35 + v), (x - .53 + u * .9, .42, z1 + .35 + v)], .014, 'legno', 3) for u in (.02, .32) for v in (.02, .28)]; INGOMBRI.append((5.0, round(z1, 2), .5))
print('banchino', len(KB.f), 'ritrattisti', len(KR.f))

# ---- terreno: piazzale a strisce da 127 m (16 px/m), piazza (10 px/m) -----------------------------------------------------------------------
g_p, g_u, g_l, g_t = [], [], [], []; PG, PQ, GW, GH = 16., 9.6, 2048, 2048; XP = (-95., 50.); ZP2 = (ZF, -425.)
def pezzo(q, lm): k = len(g_p); g_p.extend(q); g_u.extend([(x / 6., -z / 12.) for x, _, z in q]); g_l.extend(lm); g_t.extend([(k, k + 1, k + 2), (k, k + 2, k + 3)])
tag = [Z0 + 2, Z0 + 2 - 127, Z0 + 2 - 254, Z0 + 2 - 381, ZF]
for r, (za, zb) in enumerate(zip(tag, tag[1:])): L = lambda x, z: ((2 + (za - z) * PG) / GW, (4 + r * 196 + (x + 5.85) * PG) / GH); pezzo([(-5.85, 0, za), (5.85, 0, za), (5.85, 0, zb), (-5.85, 0, zb)], [L(-5.85, za), L(5.85, za), L(5.85, zb), L(-5.85, zb)])
L = lambda x, z: ((4 + (x - XP[0]) * PQ) / GW, (792 + (ZP2[0] - z) * PQ) / GH); a, b, c, d = (XP[0], ZP2[0]), (XP[1], ZP2[0]), (XP[1], ZP2[1]), (XP[0], ZP2[1]); pezzo([(x, 0, z) for x, z in (a, b, c, d)], [L(*o) for o in (a, b, c, d)])

# ---- scena -------------------------------------------------------------------------------------------------------------------------------------
sc = pulisci(); sole_cielo(S, 17.0, k=1.0); ks = list(RL); mats = {k: materiale('f_' + k, f"{TEX}/f_{RL[k].get('tex', k)}.png") for k in ks}; pos, tri, uv, uv2, idx = [], [], [], [], []; n = 0
def aggiungi_facciata(p, O=None):
    global n
    k = p['k']; a, b, nn, t, fr, _ = G[k]; u0, u1 = RL[k]['u']; ut = FAC[RL[k].get('tex', k)]['u']; hh = RL[k]['h']
    pos.append((p['O'] if O is None else O) + np.outer((a[:, 0] - u0) * p['sx'], p['U']) + np.outer(a[:, 1] * p['sy'], Y) + np.outer(a[:, 2], p['N'])); uv.append(np.stack([(b[:, 0] - ut[0]) / (ut[1] - ut[0]), b[:, 1] / hh], 1))
    if p['cotta'] and O is None: lx, ly, lw, lh = p['lm']; l = np.stack([(lx + (b[:, 0] - u0) / (u1 - u0) * lw) / LM, (ly + b[:, 1] / hh * lh) / LM], 1); l[~fr] = -.5
    else: l = np.full((len(b), 2), -.5)
    uv2.append(l); t = t if (np.cross(p['U'], Y) @ p['N'] > 0) else t[:, ::-1]; tri.append(t + n); idx.extend([ks.index(k)] * len(t)); n += len(a)
for p in P: aggiungi_facciata(p)
F = oggetto('facciate', np.concatenate(pos), np.concatenate(tri), np.concatenate(uv), np.concatenate(uv2), mats=[mats[k] for k in ks], idx=idx)
dp, dt = [], []
for p in P:         # muri ciechi dietro le facciate: il sole non passa
    if p['k'] in ('lan', 'lans', 'lan_f', 'lans_f', 'uff'): continue
    o, u, N, w, h = p['O'] - p['N'] * .5, p['U'], p['N'], p['w'], p['h'] - (2.3 if p['k'] == 'pv' else 0); k = len(dp)
    if p['k'] == 'pv': o = o + u * 1.9; w -= 3.8
    y0 = 0 if p['k'].startswith('uffizi') else -.3; dp += [o + Y * y0, o + u * w + Y * y0, o + u * w + Y * h, o + Y * h]; dt += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    k = len(dp); dt += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    if p['k'] == 'uffizi': dp += [o + Y * h, o + u * w + Y * h, o + u * w + Y * (h + .4) - N * 14, o + Y * (h + .4) - N * 14, o + u * w - N * 14, o - N * 14]; dt += [(k + 3, k + 2, k + 4), (k + 3, k + 4, k + 5)]      # tetto e retro: la loggia resta in ombra
    else: dp += [o + Y * h, o + u * w + Y * h, o + u * w * .9 + Y * h - N * 12, o + u * w * .1 + Y * h - N * 12]
oggetto('dietro', np.array(dp), np.array(dt), mats=[materiale('dietro', colore=(.3, .28, .25))])
ST = oggetto('strada', np.array(g_p, float), np.array(g_t), np.array(g_u), np.array(g_l), mats=[materiale('strada', TEX + '/strada_uff.png')]); mp = materiale('pezzi', TEX + '/pezzi.png')
def specchia(q, l, z):          # la campata locale (x positivo) portata a destra (l = 1) o a sinistra (l = -1)
    o = Kit(q.z); o.aggiungi(q, np.diag([l, 1., 1.]), (0, 0, z)); return o
tutto = Kit(ZP); ZR = Z0 - PASSO * IR
for i in range(NC):
    for l in (-1, 1):
        if i != IR: tutto.aggiungi(specchia(LG, l, Z0 - PASSO * i))        # per la luce servono le nicchie vere dappertutto: quelle semplificate murano le statue
ogg = lambda nome, q, m: oggetto(nome, np.array(q.p), np.array(q.f), np.array(q.t), nor=None, mats=[m])
RP = {l: specchia(LG, l, ZR) for l in (-1, 1)}; RO = {l: ogg(f'loggia{l}', a, mp) for l, a in RP.items()}; ogg('altre logge', tutto, mp); KO, TO = ogg('pezzi', K, mp), ogg('torre', KT, mp); mb = materiale('banchino', TEX + '/banchino.png'); BO, QO = ogg('banco', KB, mb), ogg('quadri', KR, mb); print('scena pronta', round(time.time() - T0, 1), 's; facciate tri', {k: len(g[3]) for k, g in G.items()})
if MODO == 'bozza':
    V = dict(a=((0, 3.75, 6), (0, 5.2, -25), 56, 1280, 720), b=((-1.2, 3.75, -292), (-3.0, 8.0, -318), 66, 1100, 760), c=((-66, 3.2, -373), (-24, 13, -330), 60, 1280, 720), d=((-1.5, 3.4, -30), (7, 7.0, -46), 62, 1100, 760), e=((0, 3.75, -225), (0, 12, -260), 66, 760, 1100), f=((-8, 3.75, -318), (-30, 6, -342), 62, 1100, 760))
    V.update(g=((0, 3.75, 112), (0, 9, 60), 62, 1280, 720), h=((0, 3.0, 96), (0, 5.5, 130), 60, 1100, 760), i=((1.5, 3.0, 96), (12, 5.4, 87), 60, 1100, 760))
    ang = 1.13 + PSI; oc = TAV + vec(math.sin(math.pi - 1.13 + PSI), 0, math.cos(math.pi - 1.13 + PSI)) * 5.3 + Y * 1.55; V.update(j=(tuple(oc), tuple(TAV + Y * 1.05), 60, 1280, 720), k=((0, 3.95, 105), (0, 1.0, 88), 56, 1280, 720), l=((*(FINE - AV * 14 + Y * 3.95),), (*(FINE + Y * 1.2),), 60, 1280, 720))
    for k in (sys.argv[sys.argv.index('--viste') + 1] if '--viste' in sys.argv else 'abc'): render(f'uffizi_{k}.jpg', *V[k], 32)
else:
    json.dump(dict(S=S.tolist(), GL=GL, Z0=Z0, ZF=ZF, NC=NC, PASSO=PASSO, IR=IR, PG=PG, PQ=PQ, XP=XP, ZP2=ZP2, ingombri=INGOMBRI, facciate=[dict(k=p['k'], O=np.round(p['O'], 4).tolist(), U=np.round(p['U'], 5).tolist(), N=np.round(p['N'], 5).tolist(), sx=1, sy=p['sy'], lm=[x / LM for x in p['lm']], tinta=p['tinta'], w=p['w'], h=round(p['h'], 3)) for p in P], tex={k: RL[k].get('tex', k) for k in RL}, u={k: list(RL[k]['u']) + [RL[k]['h']] for k in RL}), open(COTTO + '/uffizi.json', 'w'))
    np.savez(COTTO + '/uffizi_tipi.npz', nomi=np.array(sorted({p['k'] for p in P})), **{f'{k}_{c}': np.asarray(v, np.int32 if c == 't' else np.float32) for k, g in G.items() for c, v in zip('abntfl', g) if c != 'f'})
    kk = dict(kit=K, torre=KT, banco=KB, quadri=KR, logd=RP[1], logs=RP[-1], lond=specchia(LS, 1, ZR), lons=specchia(LS, -1, ZR)); np.savez(COTTO + '/uffizi_mesh.npz', strada_p=np.array(g_p, np.float32), strada_u=np.array(g_u, np.float32), strada_l=np.array(g_l, np.float32), strada_t=np.array(g_t), **{f'{n}_{c}': np.asarray(v, np.int32 if c == 't' else np.float32) for n, q in kk.items() for c, v in zip('pnut', (q.p, q.n, q.t, q.f))})
    def luci(nome, o, w, h, passate, **q): t = time.time(); L = bpy.data.images.new('lm_' + nome, w, h, float_buffer=True, is_data=True); cuoci(o, L, passate, 3, **q); np.save(f'{COTTO}/uffizi_{nome}.npy', pixel(L)[..., :3].astype(np.float16)); print('luce', nome, round(time.time() - t), 's', flush=True)
    q = 1 if MODO in ('cuoci', 'pezzi') else 8        # 'prova' = la stessa cosa con pochi raggi; 'pezzi' = solo la luce nei vertici
    if MODO != 'pezzi': luci('f', F, LM, LM, 768 // q); luci('s', ST, GW, GH, 768 // q); luci('sole', ST, GW, GH, 64, filtro={'DIRECT'})
    t = time.time(); np.savez(COTTO + '/uffizi_luce.npz', kit=cuoci_quadri(KO, K, 256 // q), torre=cuoci_quadri(TO, KT, 256 // q), banco=cuoci_quadri(BO, KB, 256 // q), quadri=cuoci_quadri(QO, KR, 256 // q), logd=cuoci_quadri(RO[1], RP[1], 512 // q), logs=cuoci_quadri(RO[-1], RP[-1], 512 // q)); print('luce pezzi', round(time.time() - t), 's')
print('fatto', round(time.time() - T0, 1), 's')
