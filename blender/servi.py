"""Via dei Servi: dispone le facciate vere lungo la strada del gioco, cuoce il sole del mattino e scrive i dati.
blender --background --factory-startup --python blender/servi.py -- [bozza|cuoci]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from citta import *
from rilievi import R
import random, time
T0 = time.time(); MODO = sys.argv[-1] if '--' in sys.argv else 'bozza'
S = np.array([-.269, .819, .507]); S = S / np.linalg.norm(S)
MURO, STR, COR = 4.75, 2.95, .22; ALT = .12; PER = 26 * .42 * math.sqrt(2)
INCROCI = [(-84, -91), (-176, -183)]; ZA, ZB = 62, -335
VZ = -268.2; VOLTA = (VZ + 9.73 / 2, VZ - 9.73 / 2); PASSO = (VZ + 2.85, VZ - 2.85); VX = -9.35     # sottopasso a sinistra
KZ = json.load(open(TEX + '/kit.json')); FAC = json.load(open(TEX + '/facciate.json'))
W = {k: r['u'][1] - r['u'][0] for k, r in R.items()}; HH = {k: r['h'] for k, r in R.items()}; TIPI = [k for k in R if k != 'volta']
rnd = random.Random(11)

# ---- disposizione: nessuna facciata vicina a una copia di sé stessa ------------------------------------------------
def disponi():
    tratti = [(ZA, INCROCI[0][0], -1), (ZA, INCROCI[0][0], 1), (INCROCI[0][1], INCROCI[1][0], -1), (INCROCI[0][1], INCROCI[1][0], 1), (INCROCI[1][1], ZB, 1), (INCROCI[1][1], VOLTA[0], -1), (VOLTA[1], ZB, -1)]; best = None
    for prova in range(400):
        r = random.Random(prova); usi = [('22', VZ, -1)]; pen = 0
        for za, zb, lato in tratti:
            if True:
                L = za - zb; z = za; el = []; tot = 0
                while True:
                    def costo(k):
                        c = za - tot - W[k] / 2; m = 0
                        for (kk, zz, ll) in usi + [(e[0], e[1], lato) for e in el]:
                            if kk == k: d = abs(zz - c) + (12 if ll != lato else 0); m += max(0, 75 - d) ** 2
                        return m + (HH[k] - 14.3) * (120 if lato < 0 else -60) * (1 if c > -270 else 0) + r.uniform(0, 700)
                    k = min(TIPI, key=costo); el.append((k, za - tot - W[k] / 2)); pen += max(0, costo(k)); tot += W[k]
                    if tot > L - 3.2: break
                if abs(tot / L - 1) > .045: pen += 1e6
                usi += [(k, c, lato) for k, c in el]
        if best is None or pen < best[0]: best = (pen, usi)
    P = [dict(k='volta', lato=-1, za=VOLTA[0], zb=VOLTA[1], sx=1.)]
    for za, zb, lato in tratti:
        if True:
            el = sorted([(c, k) for k, c, l in best[1][1:] if l == lato and zb - 4 < c < za + 4], reverse=True); s = (za - zb) / sum(W[k] for _, k in el); z = za
            for c, k in el: w = W[k] * s; P.append(dict(k=k, lato=lato, za=z, zb=z - w, sx=s)); z -= w
    return P, best[0]
P, pen = disponi(); print('facciate', len(P), 'costo', round(pen))
TINTE = [(1, 1, 1), (1, 1, 1), (1.04, .93, .80), (1.0, .90, .86), (.93, .95, .92), (1.02, .98, .86), (.95, .86, .72)]
for i, p in enumerate(P):
    p['flip'] = rnd.random() < .5; p['sy'] = round(rnd.uniform(.97, 1.04), 3); p['tinta'] = rnd.choice(TINTE)
    k = p['k']; w = p['za'] - p['zb']; r = p['lato'] > 0
    if k == 'volta': p['flip'], p['sy'], p['tinta'] = False, 1., (1, 1, 1)
    p['N'] = (-1 if r else 1, 0, 0); U = np.array([0, 0, 1 if r else -1.]); O = np.array([MURO * p['lato'], 0, p['zb'] if r else p['za']])
    if p['flip']: O = O + U * w; U = -U
    p['O'], p['U'], p['w'], p['h'] = O, U, w, HH[k] * p['sy']
# angoli degli incroci: facciate che guardano verso chi arriva; fondale alle spalle della partenza
def angolo(k, x0, z, dirx, nz, flip=False):
    O = np.array([x0, 0, z], float); U = np.array([dirx, 0, 0.]); g = (U[0] * 1 > 0) == (nz > 0)     # u verso destra per chi guarda la facciata
    if not g: O = O + U * W[k]; U = -U
    P.append(dict(k=k, lato=0, za=z, zb=z, sx=1., sy=1., flip=not g if False else flip, tinta=(1, 1, 1), N=(0, 0, nz), O=O, U=U, w=W[k], h=HH[k]))
for (a, b), q in zip(INCROCI, (('22', '42', '34', '47'), ('37', '47', '26', '42'))):
    angolo(q[0], -MURO, b, -1, 1); angolo(q[1], -MURO - W[q[0]], b, -1, 1); angolo(q[2], MURO, b, 1, 1); angolo(q[3], MURO + W[q[2]], b, 1, 1)
angolo('42', -13, ZA, 1, -1); angolo('47', .13, ZA, 1, -1); angolo('26', 9.3, ZA, 1, -1)

# ---- geometrie dei tipi e carte della luce -------------------------------------------------------------------------
G = {k: rilievo(R[k]['forme'], *R[k]['u'], R[k]['h']) for k in R}
def buca(g, fondo=-.5):      # toglie il fondo del vano: resta l'apertura
    a, b, n, t, fr, l = g; via = (np.abs(a[t][:, :, 2] - fondo) < 1e-3).all(1) & (n[t][:, :, 2] > .5).all(1); return a, b, n, t[~via], fr, l
G['volta'] = buca(G['volta'])
LM = 2048; x = y = riga = 0; ordine = []
for i, p in enumerate(P):
    c = (p['za'] + p['zb']) / 2; p['ppm'] = 19.0 if -272 < c < 14 and p['lato'] else 9.5; ordine.append((-(p['h'] * p['ppm']), i))
for _, i in sorted(ordine):
    p = P[i]; w, h = int(math.ceil(p['w'] * p['ppm'])), int(math.ceil(p['h'] * p['ppm']))
    if x + w + 4 > LM: x = 0; y += riga; riga = 0
    p['lm'] = (x + 2, y + 2, w, h); x += w + 4; riga = max(riga, h + 4)
print('carta della luce facciate: usata fino a', y + riga, 'di', LM); assert y + riga <= LM

# ---- kit ------------------------------------------------------------------------------------------------------------
K = Kit(KZ); Y = np.array([0, 1., 0])
def lanterna(kit, O, N, Z):
    """lanterna fiorentina: braccio in ferro battuto, corpo esagonale, cappello e pomo. O = attacco al muro, N = fuori dal muro"""
    N, Z = np.asarray(N, float), np.asarray(Z, float); p = lambda n, y, z=0: O + N * n + Y * y + Z * z
    kit.tubo([p(0, 0), p(.3, .05), p(.62, .02), p(.85, .12), p(.92, .28)], .018, 'ferro', 5); kit.tubo([p(0, -.5), p(.12, -.28), p(.36, -.2), p(.55, -.02), p(.42, .08), p(.3, -.02)], .012, 'ferro', 4)
    kit.scatola(p(-.01, -.62, -.04), N * .03, Y * .74, Z * .08, 'ferro', 'frlud'); c = p(.92, .3)
    def anello(y, r, n=6): return [c + Y * y + r * (math.cos(q) * N + math.sin(q) * Z) for q in np.linspace(0, 2 * math.pi, n, endpoint=False)]
    giri = [(0, .09, 'ferro'), (.05, .12, 'ferro'), (.42, .2, 'vetro'), (.46, .25, 'ferro'), (.62, .1, 'ferro'), (.66, .11, 'ferro'), (.76, .015, 'ferro')]
    for (y0, r0, _), (y1, r1, m) in zip(giri, giri[1:]):
        a, b = anello(y0, r0), anello(y1, r1)
        for i in range(6): kit.quad(a[(i + 1) % 6], a[i], b[i], b[(i + 1) % 6], m)
    a, b = anello(.05, .125), anello(.42, .207)
    for i in range(6): kit.tubo([a[i], b[i]], .009, 'ferro', 3)
ins_usate = []
def scegli_insegna():
    d = [i for i in range(24) if i not in ins_usate[-14:]]; i = rnd.choice(d); ins_usate.append(i); return f'ins{i}'
for i, p in enumerate(P):
    O, U, N, w, h = p['O'], p['U'], np.array(p['N'], float), p['w'], p['h']; sx, sy = p['sx'], p['sy']; u0 = R[p['k']]['u'][0]
    s0 = O if not p['flip'] else O; q = lambda u, v, d: O + U * u + Y * v + N * d; est = np.cross(Y, N)      # est = destra per chi guarda la facciata
    dx = U @ est > 0; A = O if dx else O + U * w; E = est                                              # A = spigolo sinistro visto da fuori
    g = lambda u, v, d: A + E * u + Y * v + N * d
    sp = rnd.uniform(.95, 1.1) if p['lato'] < 0 else rnd.uniform(1.05, 1.3); pend = .3
    # cornice sotto gronda, sottogronda con travetti (foto), costola e canale
    K.scatola(g(0, h - .16, 0), E * w, Y * .16, N * .13, 'pietra', 'fd'); n = max(1, round(w / 5.0)); tw = w / n; t0 = rnd.random() * .2
    for j in range(n): K.quad(g(j * tw, h - .02, .1), g((j + 1) * tw, h - .02, .1), g((j + 1) * tw, h - .02 - pend * sp, sp), g(j * tw, h - .02 - pend * sp, sp), 'gronda', ((0 + t0, 1), (.8 + t0, 1), (.8 + t0, 0), (0 + t0, 0)))
    yb = h - .02 - pend * sp; K.scatola(g(0, yb, sp - .02), E * w, Y * .07, N * .05, 'trave', 'fdlr'); K.tubo([g(0, yb + .06, sp + .09), g(w, yb + .06, sp + .09)], .075, 'grondaia', 6)
    K.quad(g(0, h + 1.6, -5), g(0, yb + .1, sp + .06), g(w, yb + .1, sp + .06), g(w, h + 1.6, -5), 'coppo', ((0, 0), (0, 1), (3, 1), (3, 0)) if False else ((0, 0), (0, 1), (1, 1), (1, 0)))
    for uu, s in ((0, -1), (w, 1)): K.quad(g(uu, h, 0), g(uu, h - .02, .1), g(uu, yb, sp), g(uu, h + .3, 0), 'trave')
    # fianchi ciechi (si vedono dove il vicino è più basso) e pluviale
    for uu, s in ((0, -1), (w, 1)): K.quad(g(uu, 0 if p['lato'] == 0 else 8, 0), g(uu, 0 if p['lato'] == 0 else 8, -9), g(uu, h + 1.4, -9), g(uu, h + .3, 0), 'fianco')
    if p['lato'] and p['k'] != 'volta' and rnd.random() < .8: uu = .13; K.tubo([g(uu, yb + .05, sp + .05), g(uu, yb - .12, sp * .7), g(uu, h - .75, .12), g(uu, h - 1.2, .11), g(uu, .1, .11)], .05, 'rame', 6)
    # insegne e tende: scavalcano quelle vere della foto
    for a, b, c, d in R[p['k']]['insegne']:
        a, c = (a - u0) * sx, (c - u0) * sx
        if not dx: pass
        l = a if (U @ E > 0) else w - c; ww, hh = c - a, (d - b) * sy; o = g(l - .03, b * sy - .02, .07); K.quad(o + N * .06, o + N * .06 + E * (ww + .06), o + N * .06 + E * (ww + .06) + Y * (hh + .04), o + N * .06 + Y * (hh + .04), scegli_insegna())
        K.scatola(o, E * (ww + .06), Y * (hh + .04), N * .06, 'ferro', 'rlud')
    for a, c, v in R[p['k']].get('tende', []):
        a, c = (a - u0) * sx, (c - u0) * sx; l = a if (U @ E > 0) else w - c; ww = c - a; t = f'tenda{rnd.randrange(3)}'; v *= sy; pr = rnd.uniform(.75, 1.05)
        K.quad(g(l, v - .42, pr), g(l + ww, v - .42, pr), g(l + ww, v + .06, .06), g(l, v + .06, .06), t); K.quad(g(l, v - .42, pr), g(l + ww, v - .42, pr), g(l + ww, v - .6, pr), g(l, v - .6, pr), t, ((0, .12), (1, .12), (1, 0), (0, 0)))
        for uu in (l + .03, l + ww - .03): K.tubo([g(uu, v - .43, pr), g(uu, v - .75 + .3, .05)], .012, 'ferro', 4)
for z in range(6, -330, -27):
    for lato in (-1, 1):
        zz = z - (13 if lato > 0 else 0)
        if any(b - 1 < zz < a + 1 for a, b in INCROCI): zz -= 9
        if lato < 0 and VZ - 3.6 < zz < VZ + 3.6: zz = VZ + 4.2
        lanterna(K, np.array([MURO * lato, 4.35, zz]), (-lato, 0, 0), (0, 0, 1))
for (a, b) in INCROCI + [(ZA, 14)]:
    for x in (-MURO - 1.1, MURO + .35): K.scatola((x, 3.25, b), (.75, 0, 0), (0, .36, 0), (0, 0, .03), 'pietra', 'rlud'); K.quad((x, 3.25, b + .031), (x + .75, 3.25, b + .031), (x + .75, 3.61, b + .031), (x, 3.61, b + .031), 'targa')

def bandiera(kit, z, lato, y, t):
    N, Z = np.array([-lato, 0, 0.]), np.array([0, 0, 1.]); o = np.array([MURO * lato, y, z]); p = lambda n, h, d=0: o + N * n + Y * h + Z * d
    kit.tubo([p(0, 0), p(1.25, 1.0)], .02, 'ferro', 5); n = 6; w, h = 1.05, 1.5
    for i in range(n):        # il drappo pende dall'asta con tre pieghe
        f = lambda j: (.12 + 1.1 * j / n, .10 + .88 * j / n, .10 * math.sin(j * 2.1)); (a0, b0, c0), (a1, b1, c1) = f(i), f(i + 1); q = (p(a0, b0 - h, c0 * 1.8), p(a1, b1 - h, c1 * 1.8), p(a1, b1, c1), p(a0, b0, c0)); g = ((i / n, 0), ((i + 1) / n, 0), ((i + 1) / n, 1), (i / n, 1))
        kit.quad(*q, t, g)
for z, lato, y, t in ((-34, 1, 6.6, 'band0'), (-36.4, 1, 6.6, 'band1'), (-118, -1, 6.4, 'band0'), (-120.6, -1, 6.4, 'band2'), (-203, 1, 6.8, 'band1'), (-205.4, 1, 6.8, 'band0')): bandiera(K, z, lato, y, t)
for z, y, f in ((-22, 9.6, .5), (-61, 10.2, .7), (-104, 9.4, .4), (-146, 10.4, .6), (-198, 9.8, .5), (-236, 10.0, .6)):
    q = [np.array([-MURO + 2 * MURO * i / 8, y - f * (1 - (i / 4 - 1) ** 2), z + 1.2 * i / 8]) for i in range(9)]; K.tubo(q, .012, 'ferro', 3)

# ---- sottopasso: pareti e volta a botte, a pannelli piccoli perché la luce sfumi
def botte(kit, x0, x1, zc, r, y0, passo=.62):
    n = max(1, round(abs(x1 - x0) / passo)); xs = np.linspace(x0, x1, n + 1); prof = [(zc + r, y) for y in np.linspace(0, y0, 5)] + [(zc + r * math.cos(q), y0 + r * math.sin(q)) for q in np.linspace(0, math.pi, 15)[1:-1]] + [(zc - r, y) for y in np.linspace(y0, 0, 5)]
    lun = [0]
    for a, b in zip(prof, prof[1:]): lun.append(lun[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    for i in range(n):
        for j in range(len(prof) - 1):
            (za, ya), (zb, yb) = prof[j], prof[j + 1]; q = [(xs[i], ya, za), (xs[i + 1], ya, za), (xs[i + 1], yb, zb), (xs[i], yb, zb)]; basso = max(ya, yb) < .7; f = lambda t: abs((t / 2.4) % 2 - 1); u0, u1, v0, v1 = f(xs[i] + 7), f(xs[i + 1] + 7), f(lun[j]), f(lun[j + 1])
            c = np.cross(np.subtract(q[1], q[0]), np.subtract(q[3], q[0])); m = np.mean(q, 0); d = np.array([m[0], min(m[1], y0), zc]) - m; g = ((u0, v0), (u1, v0), (u1, v1), (u0, v1))
            if c @ d < 0: q = q[::-1]; g = g[::-1]
            kit.quad(*q, 'pietra' if basso else 'muro', g)
botte(K, -MURO - .5, VX, VZ, 2.72, 2.6)

# testate dei marciapiedi dove la strada si apre
for za, zb, lati in [(a, b, (-1, 1)) for a, b in INCROCI] + [(*PASSO, (-1,))]:
    for lato in lati:
        x0, x1 = sorted((STR * lato, (MURO + .3) * lato)); K.quad((x1, 0, za), (x0, 0, za), (x0, ALT, za), (x1, ALT, za), 'pietra'); K.quad((x0, 0, zb), (x1, 0, zb), (x1, ALT, zb), (x0, ALT, zb), 'pietra')

# ---- strada: carreggiata, cordoli, marciapiedi, bracci degli incroci --------------------------------------------------
UC, UM = 767 / 1030, 796 / 1030; g_p, g_u, g_l, g_t = [], [], [], []; RIGA = 128.0; PG = 16.0; GW, GH = 2048, 1024
def pezzo(q, uv, lm):
    k = len(g_p); g_p.extend(q); g_u.extend(uv); g_l.extend(lm); g_t.extend([(k, k + 1, k + 2), (k, k + 2, k + 3)])
def striscia(xa, xb, ya, yb, za, zb, ua, ub, riga, vo=0):
    """xa..xb nel verso crescente; divisa in passi per seguire le righe della carta della luce"""
    x0 = 2 + (za_ - za) * PG; q = [(xa, ya, za), (xb, yb, za), (xb, yb, zb), (xa, ya, zb)]
    def L(x, y, z): return ((2 + (za_ - z) * PG) / GW, (riga * 176 + 4 + (x + 5.0 + (y if x > 0 else -y) * 1.0) * PG) / GH)
    pezzo(q, [(ua, -za / PER + vo), (ub, -za / PER + vo), (ub, -zb / PER + vo), (ua, -zb / PER + vo)], [L(*c) for c in q])
tag = sorted({ZA, ZB, *[ZA - i * 127 for i in range(1, 4)], *sum(INCROCI, ()), *PASSO}, reverse=True)
for za, zb in zip(tag, tag[1:]):
    if zb < ZB: break
    r = int((ZA - za + .01) // 127); za_ = ZA - r * 127; inc = (za, zb) in INCROCI; passo = (za, zb) == PASSO
    striscia(-STR, STR, 0, 0, za, zb, 0, UC, r)
    if inc:      # la carreggiata continua nei due bracci
        for lato in (-1, 1):
            a, b = (STR, MURO + .3) if lato > 0 else (-MURO - .3, -STR); striscia(a, b, 0, 0, za, zb, .1, .4, r, .3)
    else:
        for lato in (-1, 1):
            c0, c1, m1 = STR, STR + COR, MURO + .3
            if passo and lato < 0: striscia(-m1, -c0, 0, 0, za, zb, .1, .4, r, .3); continue
            if lato > 0: striscia(c0, c0 + .015, 0, ALT, za, zb, UC, UC + .012, r); striscia(c0 + .015, c1, ALT, ALT, za, zb, UC + .004, UM, r); striscia(c1, m1, ALT, ALT, za, zb, UM, 1, r)
            else: striscia(-c0 - .015, -c0, ALT, 0, za, zb, UC + .012, UC, r, .37); striscia(-c1, -c0 - .015, ALT, ALT, za, zb, UM, UC + .004, r, .37); striscia(-m1, -c1, ALT, ALT, za, zb, 1, UM, r, .37)
nb = 0
for za, zb in INCROCI:
    for lato in (-1, 1):
        x0, x1 = (MURO + .3, 30) if lato > 0 else (-30, -MURO - .3); q = [(x0, 0, za), (x1, 0, za), (x1, 0, zb), (x0, 0, zb)]; oy = 4 * 176 + nb * 62; nb += 1
        pezzo(q, [((c[2] - zb) / 5.9 * UC, c[0] / PER) for c in q], [((2 + (c[0] - x0) * 8) / GW, (oy + (za - c[2]) * 8) / GH) for c in q])
q = [(VX, 0, PASSO[0]), (-MURO - .3, 0, PASSO[0]), (-MURO - .3, 0, PASSO[1]), (VX, 0, PASSO[1])]
pezzo(q, [((c[2] - PASSO[1]) / 5.9 * UC, c[0] / PER) for c in q], [((1000 + (c[0] - VX) * 8) / GW, (4 * 176 + 4 * 62 + 4 + (PASSO[0] - c[2]) * 8) / GH) for c in q])
print('strada', len(g_t), 'tri; kit', len(K.f), 'tri', round(time.time() - T0, 1), 's')

# ---- scena Blender -----------------------------------------------------------------------------------------------------
sc = pulisci(); sole_cielo(S, 17.0, k=1.0)
mats = {k: materiale('f_' + k, f'{TEX}/f_{k}.png') for k in R}; ks = list(R); pos, tri, uv, uv2, idx = [], [], [], [], []; n = 0
for p in P:
    a, b, nn, t, fr, _ = G[p['k']]; u0 = R[p['k']]['u'][0]; hh = HH[p['k']]; lx, ly, lw, lh = p['lm']
    pos.append(p['O'] + np.outer((a[:, 0] - u0) * p['sx'], p['U']) + np.outer(a[:, 1] * p['sy'], Y) + np.outer(a[:, 2], p['N'])); uv.append(np.stack([(b[:, 0] - u0) / W[p['k']], b[:, 1] / hh], 1))
    l = np.stack([(lx + (b[:, 0] - u0) / W[p['k']] * lw) / LM, (ly + b[:, 1] / hh * lh) / LM], 1); l[~fr] = -.5; uv2.append(l)
    t = t if (np.cross(p['U'], Y) @ np.array(p['N'], float) > 0) else t[:, ::-1]; tri.append(t + n); idx += [ks.index(p['k'])] * len(t); n += len(a)
F = oggetto('facciate', np.concatenate(pos), np.concatenate(tri), np.concatenate(uv), np.concatenate(uv2), mats=[mats[k] for k in ks], idx=idx)
# dietro ogni facciata un muro cieco: senza, il sole filtra da sotto e fa una riga chiara a terra
dp, dt = [], []
for p in P:
    O, U, N, w, h = p['O'], p['U'], np.array(p['N'], float), p['w'], p['h']; y0 = 5.6 if p['k'] == 'volta' else -.3
    for q in ((O - N * .36 + Y * y0, O - N * .36 + U * w + Y * y0, O - N * .36 + U * w + Y * (h + .1), O - N * .36 + Y * (h + .1)), (O - N * .36 + Y * (h + .1), O - N * .36 + U * w + Y * (h + .1), O + U * w + Y * h, O + Y * h)): k = len(dp); dp += q; dt += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    if p['k'] == 'volta':
        for a, b in ((0, 2.0), (w - 2.0, w)): k = len(dp); dp += [O - N * .36 + U * a - Y * .3, O - N * .36 + U * b - Y * .3, O - N * .36 + U * b + Y * 5.7, O - N * .36 + U * a + Y * 5.7]; dt += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
oggetto('dietro', np.array(dp), np.array(dt), mats=[materiale('dietro', colore=(.3, .28, .25))])
ST = oggetto('strada', np.array(g_p, float), np.array(g_t), np.array(g_u), np.array(g_l), mats=[materiale('strada', TEX + '/strada_servi.png')])
KO = oggetto('kit', np.array(K.p), np.array(K.f), np.array(K.t), mats=[materiale('kit', TEX + '/kit.png')])
print('tri facciate', len(F.data.polygons), round(time.time() - T0, 1), 's')

dati = dict(S=S.tolist(), facciate=[dict(k=p['k'], O=np.round(p['O'], 4).tolist(), U=p['U'].tolist(), N=list(p['N']), sx=p['sx'], sy=p['sy'], lm=[p['lm'][0] / LM, p['lm'][1] / LM, p['lm'][2] / LM, p['lm'][3] / LM], tinta=p['tinta'], lato=p['lato'], h=round(p['h'], 3)) for p in P])
json.dump(dati, open(COTTO + '/servi.json', 'w'))
np.savez(COTTO + '/servi_tipi.npz', nomi=np.array(list(G)), **{f'{k}_{c}': np.asarray(v, np.int32 if c == 't' else np.float32) for k, g in G.items() for c, v in zip('abntfl', g) if c != 'f'})
np.savez(COTTO + '/servi_mesh.npz', strada_p=np.array(g_p, np.float32), strada_u=np.array(g_u, np.float32), strada_l=np.array(g_l, np.float32), strada_t=np.array(g_t), kit_p=np.array(K.p, np.float32), kit_n=np.array(K.n, np.float32), kit_u=np.array(K.t, np.float32), kit_t=np.array(K.f))
if MODO == 'kit': np.save(COTTO + '/servi_kit.npy', cuoci(KO, None, 256))      # solo gli oggetti, quando facciate e strada non cambiano
elif MODO == 'bozza':
    render('servi_a.jpg', (0, 3.75, 7), (0, 3.2, -20), 56, 1280, 720, 48); render('servi_b.jpg', (.3, 4.3, -52), (0, 4.6, -80), 70, 540, 1000, 48); render('servi_c.jpg', (1.6, 3.75, -258), (-5.6, 2.4, -270), 56, 1100, 720, 48)
else:
    t = time.time(); L = bpy.data.images.new('lm_f', LM, LM, float_buffer=True, is_data=True); cuoci(F, L, 768, 3); np.save(COTTO + '/servi_f.npy', pixel(L)[..., :3].astype(np.float16)); print('luce facciate', round(time.time() - t), 's')
    t = time.time(); L = bpy.data.images.new('lm_s', GW, GH, float_buffer=True, is_data=True); cuoci(ST, L, 1024, 3); np.save(COTTO + '/servi_s.npy', pixel(L)[..., :3].astype(np.float16)); print('luce strada', round(time.time() - t), 's')
    L = bpy.data.images.new('lm_d', GW, GH, float_buffer=True, is_data=True); cuoci(ST, L, 64, 3, filtro={'DIRECT'}); np.save(COTTO + '/servi_sole.npy', pixel(L)[..., :3].astype(np.float16))
    t = time.time(); np.save(COTTO + '/servi_kit.npy', cuoci(KO, None, 256)); print('luce kit', round(time.time() - t), 's')
print('fatto', round(time.time() - T0, 1), 's')
