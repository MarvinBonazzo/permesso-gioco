"""Lungarno degli Uffizi: Verone, Palazzo Castellani, palazzi verso est, arco del Corridoio, parapetto sull'Arno. Cuoce il sole del mattino.
blender --background --factory-startup --python blender/lungarno.py -- [bozza|cuoci|kit]
x = est, y = alto, z = sud (verso il fiume). Facciata del Verone a z = 0, parapetto a z = 12.4, acqua a y = -7.5"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from citta import *
from rilievi import R
from rilievi_lung import RL, BUCO
import random, time
T0 = time.time(); MODO = sys.argv[-1] if '--' in sys.argv else 'bozza'
S = np.array([.45, .71, .54]); S = S / np.linalg.norm(S); Y = np.array([0, 1., 0]); rnd = random.Random(7)
KZ = json.load(open(TEX + '/kit.json')); QZ = json.load(open(TEX + '/pietre.json')); BZ = json.load(open(TEX + '/banco.json'))
ALT, PER, ZP, WXA, WXB = .12, 15.5, 12.4, -75., 330.
PASSO_Z = -12.25; HV = RL['uff']['h']                  # qui il sottopasso si attacca a quello di via dei Servi
# ---- tipi di facciata: quelle nuove e alcune di via dei Servi (stesse texture, già scaricate) ----------------------------
T = {k: dict(forme=q['forme'], u=q['u'], h=q['h'], img=k, ins=q['insegne'], tende=q['tende']) for k, q in RL.items()}
T['uffs'] = dict(T['uff'], u=(0, 8.5))
for k in ('42', '28', '22', '47', '26', '34'): T[k] = dict(forme=R[k]['forme'], u=R[k]['u'], h=R[k]['h'], img=k, ins=R[k]['insegne'], tende=R[k].get('tende', []))
P = []
def fac(k, A, N, w=None, sx=1., sy=1., flip=False, tinta=(1, 1, 1), ppm=16., sp=1.15, fianchi=(1, 1), tetto=True):
    """A = spigolo a terra a sinistra per chi guarda; E = verso destra"""
    A, N = np.array(A, float), np.array(N, float); E = np.cross(Y, N); L = T[k]['u'][1] - T[k]['u'][0]
    if w: sx = w / L
    w = L * sx; O, U = (A + E * w, -E) if flip else (A, E); P.append(dict(k=k, A=A, E=E, N=tuple(N), O=O, U=U, w=w, h=T[k]['h'] * sy, sx=sx, sy=sy, flip=flip, tinta=tinta, ppm=ppm, sp=sp, fi=fianchi, tetto=tetto)); return P[-1]
def fila(x0, x1, ks, z=0., ang=(1, 1), **o):
    s = (x1 - x0) / sum(T[k.rstrip('*')]['u'][1] - T[k.rstrip('*')]['u'][0] for k in ks); x = x0
    for i, k in enumerate(ks): f = k.endswith('*'); k = k.rstrip('*'); q = fac(k, (x, 0, z), (0, 0, 1), sx=s, flip=f, fianchi=(ang[0] if i == 0 else 1, ang[1] if i == len(ks) - 1 else 1), **o); x += q['w']
SUD, EST, OVEST = (0, 0, 1), (1, 0, 0), (-1, 0, 0)
fac('uff', (-16.15, 0, 0), SUD, sp=2.2); fac('uff', (0, 0, 0), SUD, flip=True, sp=2.2); fac('uffs', (16.15, 0, 0), EST, sp=2.2)
fac('uffe', (20.6, 0, 0), SUD, sp=1.5); fac('uffe', (15.4, 0, -6.5), SUD, flip=True, sp=1.2, ppm=10); fac('26', (26.6, 0, -9.3), SUD, w=8.4, ppm=8); fac('uffe', (-28.8, 0, 0), SUD, flip=True, sp=1.5); fac('uffe', (-24., 0, -6.5), SUD, sp=1.2, ppm=10)
fac('cas_s', (33, 0, 0), SUD, sx=1.08, sp=1.9, fianchi=(1, 0)); fac('cas_e', (60.81, 0, 0), EST, sx=.95, sp=1.9, ppm=13, fianchi=(0, 1))
fila(60.8, 78.5, ('28', '26'), z=-27, ang=(0, 0), ppm=9); fac('s25a', (76, 0, -15.05), OVEST, ppm=11, fianchi=(1, 0)); fac('42', (76, 0, -27), OVEST, w=11.95, ppm=9)
fila(76, 130, ('s35a', 'nob', 'cor'), ang=(0, 0)); fila(136, 190, ('47', 's25a', '28', 's35a*'), ang=(0, 0)); fila(196, 250, ('cor*', '42', 'nob*', '26'), ang=(0, 1)); fila(280, 327, ('22', 's25a*', '47', '42'), ppm=7)
fac('42', (136, 0, -13.13), OVEST, ppm=9, fianchi=(1, 0)); fac('22', (136, 0, -22.9), OVEST, ppm=7); fac('47', (130, 0, 0), EST, ppm=9, fianchi=(0, 1)); fac('28', (130, 0, -9.15), EST, ppm=7); fac('26', (129, 0, -24), SUD, ppm=7)
fac('28', (196, 0, -9.27), OVEST, ppm=9, fianchi=(1, 0)); fac('26', (196, 0, -17.8), OVEST, ppm=7); fac('22', (190, 0, 0), EST, ppm=9, fianchi=(0, 1)); fac('42', (190, 0, -9.7), EST, ppm=7); fac('47', (189, 0, -24), SUD, ppm=7)
fac('42', (-40, 0, 0), SUD, w=11.2, ppm=11, tinta=(1.02, .95, .84)); fila(-75, -46.4, ('34', '22', '28'), ppm=8); fac('corr', (-40, 0, 12.9), EST, sx=1.35, sy=1.35, sp=.9)
for p in P:
    if p['k'] in R: p['sy'] = rnd.uniform(1.0, 1.1); p['h'] = T[p['k']]['h'] * p['sy']; p['tinta'] = rnd.choice([(1, 1, 1), (1.03, .94, .82), (1.0, .92, .86), (.95, .96, .93)]) if p['tinta'] == (1, 1, 1) else p['tinta']

G = {k: rilievo(q['forme'], *q['u'], q['h']) for k, q in T.items()}
def buca(g, fondo=BUCO, alto=9.9):
    a, b, n, t, fr, l = g; via = (np.abs(a[t][:, :, 2] - fondo) < 1e-3).all(1) & (n[t][:, :, 2] > .5).all(1) & (a[t][:, :, 1] < alto).all(1); return a, b, n, t[~via], fr, l
for k in ('uff', 'uffs', 'corr'): G[k] = buca(G[k])
LM = 2048; x = y = riga = 0
for i in sorted(range(len(P)), key=lambda i: -P[i]['h'] * P[i]['ppm']):
    p = P[i]; w, h = int(math.ceil(p['w'] * p['ppm'])), int(math.ceil(p['h'] * p['ppm']))
    if x + w + 4 > LM: x = 0; y += riga; riga = 0
    p['lm'] = (x + 2, y + 2, w, h); x += w + 4; riga = max(riga, h + 4)
print('facciate', len(P), 'carta della luce fino a', y + riga, 'di', LM); assert y + riga <= LM

# ---- kit comune (atlante di via dei Servi): gronde, tetti, insegne, tende, lanterne -------------------------------------
K = Kit(KZ); Q = Kit(QZ); B = Kit(BZ); usate = []
def insegna():
    d = [i for i in range(24) if i not in usate[-16:] and i != 12]; i = rnd.choice(d); usate.append(i); return f'ins{i}'
def lanterna(kit, O, N, Z):
    N, Z = np.asarray(N, float), np.asarray(Z, float); p = lambda n, y, z=0: O + N * n + Y * y + Z * z
    kit.tubo([p(0, 0), p(.3, .05), p(.62, .02), p(.85, .12), p(.92, .28)], .018, 'ferro', 5); kit.tubo([p(0, -.5), p(.12, -.28), p(.36, -.2), p(.55, -.02), p(.42, .08), p(.3, -.02)], .012, 'ferro', 4)
    kit.scatola(p(-.01, -.62, -.04), N * .03, Y * .74, Z * .08, 'ferro', 'frlud'); corpo(kit, p(.92, .3), N, Z)
def corpo(kit, c, N, Z, e=1.):
    def anello(y, r, n=6): return [c + Y * y * e + r * e * (math.cos(q) * N + math.sin(q) * Z) for q in np.linspace(0, 2 * math.pi, n, endpoint=False)]
    giri = [(0, .09, 'ferro'), (.05, .12, 'ferro'), (.42, .2, 'vetro'), (.46, .25, 'ferro'), (.62, .1, 'ferro'), (.66, .11, 'ferro'), (.76, .015, 'ferro')]
    for (y0, r0, _), (y1, r1, m) in zip(giri, giri[1:]):
        a, b = anello(y0, r0), anello(y1, r1)
        for i in range(6): kit.quad(a[(i + 1) % 6], a[i], b[i], b[(i + 1) % 6], m)
    a, b = anello(.05, .125), anello(.42, .207)
    for i in range(6): kit.tubo([a[i], b[i]], .009 * e, 'ferro', 3)
for p in P:
    A, E, N, w, h, sx, sy, sp, k = p['A'], p['E'], np.array(p['N'], float), p['w'], p['h'], p['sx'], p['sy'], p['sp'], p['k']; u0 = T[k]['u'][0]; dx = not p['flip']; pend = .3; g = lambda u, v, d: A + E * u + Y * v + N * d
    lontano = p['ppm'] < 8
    if p['tetto']:
        vero = k in ('uff', 'uffs'); ov = sp if (k == 'uff' and not p['flip']) or k == 'uffs' else 0; est = sp if (k == 'uff' and p['flip']) else 0      # il tetto del Verone gira l'angolo
        K.scatola(g(0, h - .16, 0), E * w, Y * .16, N * .13, 'pietra', 'fd'); n = max(1, round(w / 5.0)); tw = w / n; t0 = rnd.random() * .2; yb = h - .02 - pend * sp; x0, x1 = -ov, w + est; dent = 7.2; W0 = (x1 - x0) / n
        for j in range(n):
            a, b = x0 + W0 * j, x0 + W0 * (j + 1); K.quad(g(max(0, a), h - .02, .1), g(min(w, b), h - .02, .1), g(b, yb, sp), g(a, yb, sp), 'gronda', ((t0, 1), (.8 + t0, 1), (.8 + t0, 0), (t0, 0)))
            c, d = (max(a, x0 + (dent if ov else 0)), min(b, x1 - (dent if est else 0))) if vero else (a, b)
            K.quad(g(min(c, d), h + 1.6, -5), g(a, yb + .1, sp + .06), g(b, yb + .1, sp + .06), g(max(c, d), h + 1.6, -5), 'coppo', ((0, 0), (0, 1), (1, 1), (1, 0)))
        K.scatola(g(x0, yb, sp - .02), E * (x1 - x0), Y * .07, N * .05, 'trave', 'fdlr'); K.tubo([g(x0, yb + .06, sp + .09), g(x1, yb + .06, sp + .09)], .075, 'grondaia', 6)
        if not vero:
            for uu, si in ((0, p['fi'][0]), (w, p['fi'][1])):
                K.quad(g(uu, h, 0), g(uu, h - .02, .1), g(uu, yb, sp), g(uu, h + .3, 0), 'trave')
                if si:      # fianco intonacato, a riquadri di 3 metri
                    pr = 9. if h > 12 else 6.; zona = 'intonaco' if k in ('uffe', 'cas_s', 'cas_e', 's35a', '47', '22') else 'muro'; ni, nj = round(pr / 3), max(1, round(h / 3)); d0, d1 = (-pr, 0) if uu == 0 else (0, -pr)
                    for ii in range(ni):
                        for jj in range(nj):
                            A_, B_ = d0 + (d1 - d0) * ii / ni, d0 + (d1 - d0) * (ii + 1) / ni; f_, e_ = (ii + jj) % 2, jj % 2; Q.quad(g(uu, h * jj / nj, A_), g(uu, h * jj / nj, B_), g(uu, h * (jj + 1) / nj, B_), g(uu, h * (jj + 1) / nj, A_), zona, ((f_, e_), (1 - f_, e_), (1 - f_, 1 - e_), (f_, 1 - e_)))
                    q_ = [g(uu, h, d0), g(uu, h, d1), g(uu, h + (.3 if d1 == 0 else 1.4), d1), g(uu, h + (1.4 if d1 == 0 else .3), d0)]; Q.quad(*q_, zona, ((0, 0), (1, 0), (1, .12), (0, .12)))
            if k not in ('corr', 'cas_e', 'cas_s', 'uffe', 's25a', 's35a') and not lontano: uu = .13; K.tubo([g(uu, yb + .05, sp + .05), g(uu, yb - .12, sp * .7), g(uu, h - .75, .12), g(uu, h - 1.2, .11), g(uu, .1, .11)], .05, 'rame', 6)
    if lontano: continue
    for a, b, c, d in T[k]['ins']:
        a, c = (a - u0) * sx, (c - u0) * sx; l = a if dx else w - c; ww, hh = c - a, (d - b) * sy; o = g(l - .03, b * sy - .02, .07); K.quad(o + N * .06, o + N * .06 + E * (ww + .06), o + N * .06 + E * (ww + .06) + Y * (hh + .04), o + N * .06 + Y * (hh + .04), insegna()); K.scatola(o, E * (ww + .06), Y * (hh + .04), N * .06, 'ferro', 'rlud')
    for a, c, v in T[k]['tende']:
        a, c = (a - u0) * sx, (c - u0) * sx; l = a if dx else w - c; ww = c - a; t = f'tenda{rnd.randrange(3)}'; v *= sy; pr = rnd.uniform(.75, 1.05)
        K.quad(g(l, v - .42, pr), g(l + ww, v - .42, pr), g(l + ww, v + .06, .06), g(l, v + .06, .06), t); K.quad(g(l, v - .42, pr), g(l + ww, v - .42, pr), g(l + ww, v - .6, pr), g(l, v - .6, pr), t, ((0, .12), (1, .12), (1, 0), (0, 0)))
for x in (39.2, 91, 128.6, 146, 176, 205, 237): lanterna(K, np.array([x, 4.7, .06]), (0, 0, 1), (1, 0, 0))
# cavi tesi e targa della piazza
K.scatola((57.6, 3.3, .06), (.9, 0, 0), (0, .42, 0), (0, 0, .03), 'pietra', 'rlud'); K.quad((57.6, 3.3, .092), (58.5, 3.3, .092), (58.5, 3.72, .092), (57.6, 3.72, .092), 'targa')

# ---- pietre vere (atlante del Lungarno) ----------------------------------------------------------------------------------
def muretto(x0, x1):
    n = max(1, round((x1 - x0) / 2.4)); xs = np.linspace(x0, x1, n + 1); a0, b0 = ZP - .07, ZP + .5
    for i, (a, b) in enumerate(zip(xs, xs[1:])):
        f = i % 2; t = ((f, 0), (1 - f, 0), (1 - f, 1), (f, 1)); q = lambda *v: v
        tm = lambda v0, v1: tuple((x, v0 if y == 0 else v1) for x, y in t); Q.quad((b, .155, ZP), (a, .155, ZP), (a, .5, ZP), (b, .5, ZP), 'mattoni', tm(0, .47)); Q.quad((b, .5, ZP), (a, .5, ZP), (a, .875, ZP), (b, .875, ZP), 'mattoni', tm(.47, 1)); Q.quad((b, .875, ZP), (a, .875, ZP), (a, .89, ZP - .012), (b, .89, ZP - .012), 'mattoni', tm(.98, 1)); Q.quad((b, 0, ZP - .05), (a, 0, ZP - .05), (a, .13, ZP - .05), (b, .13, ZP - .05), 'cimasa_f', t); Q.quad((b, .13, ZP - .05), (a, .13, ZP - .05), (a, .15, ZP), (b, .15, ZP), 'cimasa_f', t)
        Q.quad((b, .89, a0), (a, .89, a0), (a, 1.07, a0), (b, 1.07, a0), 'cimasa_f', t); Q.quad((b, 1.07, a0), (a, 1.07, a0), (a, 1.09, a0 + .05), (b, 1.09, a0 + .05), 'cimasa_f', t); Q.quad((b, 1.09, a0 + .05), (a, 1.09, a0 + .05), (a, 1.09, b0), (b, 1.09, b0), 'cimasa', t); Q.quad((a, .89, b0), (b, .89, b0), (b, 1.09, b0), (a, 1.09, b0), 'cimasa_f', t); Q.quad((b, .89, ZP), (a, .89, ZP), (a, .89, a0), (b, .89, a0), 'cimasa_f', t)
        Q.quad((a, -1.2, ZP + .43), (b, -1.2, ZP + .43), (b, .94, ZP + .43), (a, .94, ZP + .43), 'mattoni', t)
def balaustra(x0, x1):
    n = max(1, round((x1 - x0) / 4.6)); xs = np.linspace(x0, x1, n + 1); z0, z1 = ZP - .02, ZP + .36; zc = (z0 + z1) / 2
    for x in xs: Q.scatola((x - .23, 0, z0 - .05), (.46, 0, 0), (0, 1.0, 0), (0, 0, z1 - z0 + .1), 'conci', 'frbl'); Q.scatola((x - .28, 1.0, z0 - .1), (.56, 0, 0), (0, .1, 0), (0, 0, z1 - z0 + .2), 'cimasa_f', 'frblud')
    for a, b in zip(xs, xs[1:]):
        a, b = a + .23, b - .23; Q.scatola((a, 0, z0), (b - a, 0, 0), (0, .17, 0), (0, 0, z1 - z0), 'cimasa', 'fbu'); Q.scatola((a, .86, z0 - .03), (b - a, 0, 0), (0, .15, 0), (0, 0, z1 - z0 + .06), 'cimasa', 'fbud'); m = round((b - a) / .285)
        for j in range(m): x = a + (j + .5) * (b - a) / m; Q.tubo([(x, y, zc) for y in (.17, .23, .27, .40, .52, .66, .74, .80, .86)], [.085, .085, .05, .098, .083, .045, .05, .075, .08], 'colonna', 6)
def lampione(x, z=ZP + .21, y0=1.09):
    c = np.array([x, y0, z]); prof = [(0, .2), (.1, .2), (.14, .15), (.3, .12), (.42, .17), (.5, .1), (.72, .075), (.78, .1), (.84, .06), (1.5, .05), (2.5, .038), (2.56, .07), (2.62, .04), (2.8, .035), (2.9, .06)]
    Q.scatola(c + (-.24, 0, -.24), (.48, 0, 0), (0, .09, 0), (0, 0, .48), 'ghisa', 'frblu'); Q.tubo([c + Y * y for y, _ in prof], [r for _, r in prof], 'ghisa', 8); corpo(K, c + Y * 2.9, np.array([1., 0, 0]), np.array([0, 0, 1.]), 1.25)
    for s in (-1, 1): Q.tubo([c + Y * 2.62, c + np.array([s * .2, 2.7, 0]), c + np.array([s * .26, 2.62, 0])], .012, 'ghisa', 4)
muretto(-39.6, -16.6); balaustra(-16.4, 20.4); muretto(20.6, 262); muretto(278, 330)
LAMP = [-32, 24.5, 50, 75.5, 101, 126.5, 152, 177.5, 203, 228.5, 254]
for x in LAMP: lampione(x)

def griglia_q(kit, o, ex, ey, zona, nx, ny, specchio=True, n=None):
    """rettangolo diviso in quadretti (la luce sta nei vertici); la texture si ripete a specchio"""
    o, ex, ey = (np.asarray(v, float) for v in (o, ex, ey))
    for i in range(nx):
        for j in range(ny):
            a, b = i / nx, j / ny; c, d = (i + 1) / nx, (j + 1) / ny; t = [(0, 0), (1, 0), (1, 1), (0, 1)] if not specchio else [((i + u) % 2 if False else (u if i % 2 == 0 else 1 - u), v if j % 2 == 0 else 1 - v) for u, v in ((0, 0), (1, 0), (1, 1), (0, 1))]
            kit.quad(o + ex * a + ey * b, o + ex * c + ey * b, o + ex * c + ey * d, o + ex * a + ey * d, zona, t, n)
def muro(kit, a, b, y0, y1, zona, passo=(1.7, .95), n=None):      # muro verticale da a a b (x, z), visto col primo punto a sinistra
    a, b = np.array(a, float), np.array(b, float); L = np.hypot(*(b - a)); griglia_q(kit, (a[0], y0, a[1]), (b[0] - a[0], 0, b[1] - a[1]), (0, y1 - y0, 0), zona, max(1, round(L / passo[0])), max(1, round((y1 - y0) / passo[1])), True, n)
def botte(kit, asse, a0, a1, c, r, y0, basso, sopra, passo=.62, pannelli=0, piedi=0., zoccolo=None):
    """volta a botte lungo x o z; con `pannelli` la curva porta gli stucchi"""
    n = max(1, round(abs(a1 - a0) / passo)) if not pannelli else max(1, round(abs(a1 - a0) / (math.pi * r / pannelli))) * 4; ss = np.linspace(a0, a1, n + 1); na = 14 if not pannelli else pannelli * 4
    lati = [(c + r, y) for y in np.linspace(piedi, y0, 5 if zoccolo else max(2, round((y0 - piedi) / .8) + 1))][:-1] if y0 > piedi + .05 else []; arco = [(c + r * math.cos(q), y0 + r * math.sin(q)) for q in np.linspace(0, math.pi, na + 1)]; prof = lati + arco + [(2 * c - u, y) for u, y in lati[::-1]]; m0 = len(lati)
    lun = np.concatenate([[0], np.cumsum([math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(prof, prof[1:])])]); onda = lambda t: abs((t / 2.4) % 2 - 1)
    for i in range(n):
        for j in range(len(prof) - 1):
            (ua, ya), (ub, yb) = prof[j], prof[j + 1]; f = (lambda s, u, y: (s, y, u)) if asse == 'x' else (lambda s, u, y: (u, y, s)); q = [f(ss[i], ua, ya), f(ss[i + 1], ua, ya), f(ss[i + 1], ub, yb), f(ss[i], ub, yb)]; curva = m0 <= j < m0 + na
            if pannelli and curva: jj = j - m0; g = [((i % 4 + p) / 4, (jj % 4 + s) / 4) for p, s in ((0, 0), (1, 0), (1, 1), (0, 1))]
            elif zoccolo: g = [(onda(ss[i + p]), onda(lun[j + s])) for p, s in ((0, 0), (1, 0), (1, 1), (0, 1))]
            else: g = [(p if i % 2 else 1 - p, s if j % 2 else 1 - s) for p, s in ((0, 0), (1, 0), (1, 1), (0, 1))]
            nn = np.cross(np.subtract(q[1], q[0]), np.subtract(q[3], q[0])); m = np.mean(q, 0); d = np.array(f((ss[i] + ss[i + 1]) / 2, c, min(m[1], y0))) - m
            if nn @ d < 0: q = q[::-1]; g = g[::-1]
            kit.quad(*q, zoccolo if zoccolo and max(ya, yb) < .7 else sopra if curva else basso, g)
def ghiera(kit, c, r, y0, z, zona, sp=1.3, n=16):
    """corona attorno all'imbocco di una volta: chiude la fessura fra l'arco di facciata e la volta"""
    p = lambda r, q: (c + r * math.cos(q), y0 + r * math.sin(q), z); gg = np.linspace(0, math.pi, n + 1)
    for i, (a, b) in enumerate(zip(gg, gg[1:])): kit.quad(p(r, a), p(r + sp, a), p(r + sp, b), p(r, b), zona, [(0, i / n), (1, i / n), (1, (i + 1) / n), (0, (i + 1) / n)])
def parete_arco(kit, A, E, w, h, a, b, r_y, zona, nseg=12, y0=0.):
    """parete con un vano ad arco fra a e b (imposta r_y); il resto è pieno"""
    A, E = np.array(A, float), np.array(E, float); r = (b - a) / 2; c = (a + b) / 2; p = lambda u, v: A + E * u + Y * v; t = lambda u, v: (min(1, u / w), min(1, v / h))
    def q4(*uv): kit.quad(*[p(*x) for x in uv], zona, [t(*x) for x in uv])
    for u0, u1 in ((0, a), (b, w)):
        if u1 - u0 > .02:
            nv = max(1, round(h / 1.2))
            for i in range(nv): q4((u0, y0 + (h - y0) * i / nv), (u1, y0 + (h - y0) * i / nv), (u1, y0 + (h - y0) * (i + 1) / nv), (u0, y0 + (h - y0) * (i + 1) / nv))
    gg = np.linspace(math.pi, 0, nseg + 1)
    for q0, q1 in zip(gg, gg[1:]): x0, y0_, x1, y1_ = c + r * math.cos(q0), r_y + r * math.sin(q0), c + r * math.cos(q1), r_y + r * math.sin(q1); q4((x0, y0_), (x1, y1_), (x1, h), (x0, h))

# ---- dentro il Verone: pilastri, colonne binate, volta con gli stucchi, sbocco del sottopasso --------------------------------
ZF, YV, YB = -8.0, 6.97, 5.1        # fondo, imposta della volta, sotto le trabeazioni
def colonna(x, z, r=.3):
    Q.scatola((x - .41, 0, z - .41), (.82, 0, 0), (0, .16, 0), (0, 0, .82), 'cimasa_f', 'frblu'); Q.tubo([(x, y, z) for y in (.16, .22, .3, .36, .42)], [.40, .41, .35, .37, .315], 'base', 12)
    Q.tubo([(x, y, z) for y in (.42, 1.6, 2.8, 4.0, 4.66)], [r, r, r * .97, r * .91, r * .87], 'colonna', 12); Q.tubo([(x, y, z) for y in (4.66, 4.72, 4.76, 4.84, 4.94)], [.29, .30, .27, .30, .38], 'capit', 12); Q.scatola((x - .4, 4.94, z - .4), (.8, 0, 0), (0, .17, 0), (0, 0, .8), 'cimasa_f', 'frbld')
def pilastro(x0, x1, z0, z1, h, lati='frbl'):       # f = sud, b = nord, r = est, l = ovest
    d = dict(f=((x0, z1), (x1, z1)), b=((x1, z0), (x0, z0)), r=((x1, z1), (x1, z0)), l=((x0, z0), (x0, z1)))
    for c in lati: muro(Q, *d[c], 0, h, 'conci')
def lato_x(x, verso, z0, z1, y0, h, zona, n, m):     # parete a x costante che guarda verso +x o -x
    a, b = (z1, z0) if verso > 0 else (z0, z1); griglia_q(Q, (x, y0, a), (0, 0, b - a), (0, h, 0), zona, n, m)
for s in (-1, 1):
    mx = lambda a, b: (min(s * a, s * b), max(s * a, s * b)); den, fuo = ('l', 'r') if s > 0 else ('r', 'l')
    pilastro(*mx(7.55, 9.55), -2.0, BUCO, 7.2, 'b' + den + fuo); pilastro(*mx(7.55, 9.55), ZF, -6.2, 7.2, 'f' + den + fuo); pilastro(*mx(14.49, 16.15), -1.9, BUCO, 7.2, 'b'); pilastro(*mx(14.49, 16.15), ZF, -6.3, 7.2, 'f')
    if s < 0: muro(Q, (-16.15, ZF), (-16.15, 0), 0, 10.2, 'conci')
    for z in (-.44, -7.45):
        for x in (3.13, 3.95, 7.2): colonna(s * x, z)
        a, b = mx(2.75, 7.55); za, zb = (BUCO, -.95) if z > -4 else (-6.95, ZF); griglia_q(Q, (a, YB, zb), (b - a, 0, 0), (0, 0, za - zb), 'intonaco', 4, 1)
        zz = zb if z > -4 else za
        for i in range(3): e = (b - a) / 3; q = [(a + e * (i + 1), YB, zz), (a + e * i, YB, zz), (a + e * i, YV, zz), (a + e * (i + 1), YV, zz)]; Q.quad(*(q if z > -4 else [q[1], q[0], q[3], q[2]]), 'trave_p')
    # trabeazione che regge la volta, soffitto delle campate laterali, architrave fra i pilastri
    x = s * 2.75; zz = np.linspace(BUCO, ZF, 6)
    for z0, z1 in zip(zz, zz[1:]): q = [(x, YB, z0), (x, YB, z1), (x, YV, z1), (x, YV, z0)]; Q.quad(*(q if s < 0 else [q[1], q[0], q[3], q[2]]), 'trave_p')
    a, b = mx(2.75, 3.55); griglia_q(Q, (a, YB, -6.95), (b - a, 0, 0), (0, 0, 6.0), 'intonaco', 1, 6); lato_x(s * 3.55, s, -6.95, -.95, YB, 1.2, 'intonaco', 6, 1)
    a, b = mx(3.55, 7.55); griglia_q(Q, (a, 6.25, -6.95), (b - a, 0, 0), (0, 0, 6.0), 'volta', 2, 3); a, b = mx(7.55, 9.55); griglia_q(Q, (a, YB, -6.2), (b - a, 0, 0), (0, 0, 4.2), 'intonaco', 2, 4)
    lato_x(s * 7.55, -s, -6.2, -2., YB, 2.1, 'intonaco', 4, 2); lato_x(s * 9.55, s, -6.2, -2., YB, 2.1, 'intonaco', 4, 2)
    a, b = mx(9.55, 14.49); botte(Q, 'z', BUCO, ZF, (a + b) / 2, 2.47, 7.2, 'conci', 'volta', pannelli=2, piedi=7.19); ghiera(Q, (a + b) / 2, 2.47, 7.2, BUCO + .004, 'intonaco'); muro(Q, (a, ZF), (b, ZF), 0, 9.7, 'intonaco', (1.7, 1.6)); a, b = mx(2.75, 7.55); muro(Q, (a, ZF), (b, ZF), 0, 6.3, 'intonaco', (1.6, 1.6))
    x = s * 14.49; A = (x, 0, ZF) if s > 0 else (x, 0, BUCO); parete_arco(Q, A, (0, 0, 1 if s > 0 else -1), BUCO - ZF, 9.8, 1.7 if s > 0 else 1.6, 6.1 if s > 0 else 6.0, 7.2, 'conci')
    Q.tubo([(s * 9.5, 7.3, -.6), (s * 14.5, 7.3, -.6)], .03, 'ghisa', 4)
botte(Q, 'z', BUCO, ZF, 0, 2.75, YV, 'conci', 'volta', pannelli=3, piedi=YV - .01); ghiera(Q, 0, 2.75, YV, BUCO + .004, 'intonaco'); Q.tubo([(-2.75, 7.1, -.6), (2.75, 7.1, -.6)], .03, 'ghisa', 4); Q.tubo([(-2.75, 7.1, -7.2), (2.75, 7.1, -7.2)], .03, 'ghisa', 4)
parete_arco(Q, (-2.75, 0, ZF), (1, 0, 0), 5.5, 9.72, .03, 5.47, 2.6, 'intonaco', 16); botte(K, 'z', ZF, PASSO_Z, 0, 2.72, 2.6, 'muro', 'muro', zoccolo='pietra')
# cornice in pietra attorno allo sbocco del sottopasso
gg = np.linspace(0, math.pi, 17); arc = [(2.72, 0)] + [(2.72 * math.cos(q), 2.6 + 2.72 * math.sin(q)) for q in gg] + [(-2.72, 0)]
# lunetta con orologio di ferro battuto: niente, resta il muro
for (x0, y0), (x1, y1) in zip(arc, arc[1:]): e = 1.09; Q.quad((x0, y0, ZF + .07), (x0 * 1.0 + (0 if y0 > 2.6 else 0), y0, ZF + .001), (x1, y1, ZF + .001), (x1, y1, ZF + .07), 'cimasa_f')

# ---- arco del Corridoio Vasariano: passaggio voltato ---------------------------------------------------------------------------
E0 = 1.35; zc = 12.9 - (3.77 + 2.545) * E0; botte(Q, 'x', -40.3, -46, zc, 2.545 * E0, (7.4 - 2.545) * E0, 'muro', 'muro', 1.2); botte(Q, 'x', -40.3, -46, 12.9 - 1.96 * E0, .82 * E0, (2.86 - .82) * E0, 'muro', 'muro', 1.2)
muro(Q, (-46, 12.9), (-40, 12.9), 0, 15.1, 'muro', (2, 2)); muro(Q, (-40, .48), (-46, .48), 0, 15.1, 'muro', (2, 2)); muro(Q, (-75, 8.7), (-46, 8.7), 0, 7.5, 'muro', (2.4, 2.5), (0, 0, -1))

# ---- arredo: dissuasori, cestini, archetti, biciclette, bancarella ---------------------------------------------------------------
def paletto(x, z): Q.tubo([(x, y, z) for y in (ALT, .82, .9, .96, 1.0)], [.062, .058, .07, .06, .01], 'acciaio', 8); Q.tubo([(x, .7, z), (x, .78, z)], .064, 'giallo', 8)
def cestino(x, z): Q.tubo([(x, y, z) for y in (ALT, .18, 1.0, 1.02)], [.26, .3, .3, .26], 'ghisa', 6); Q.tubo([(x, y, z) for y in (1.14, 1.2, 1.3, 1.32)], [.32, .34, .1, .01], 'ghisa', 6); [Q.tubo([(x + .24 * c, 1.0, z + .24 * s), (x + .24 * c, 1.16, z + .24 * s)], .015, 'ghisa', 3) for c, s in ((1, 0), (-.5, .87), (-.5, -.87))]
def archetto(x, z, y=0): Q.tubo([(x, y, z - .38), (x, y + .72, z - .38), (x, y + .84, z - .3), (x, y + .84, z + .3), (x, y + .72, z + .38), (x, y, z + .38)], .026, 'ghisa', 6)
def bici(x, z, ang, col, y=0., piega=.12):
    M = np.array([[math.cos(ang), 0, math.sin(ang)], [0, 1, 0], [-math.sin(ang), 0, math.cos(ang)]]); L = np.array([[1, 0, 0], [0, math.cos(piega), 0], [0, math.sin(piega), 1]]); p = lambda u, v, w=0.: M @ (L @ np.array([u, v, w])) + (x, y, z)
    for c in (-.52, .52):
        ra = [p(c + .33 * math.cos(q), .345 + .33 * math.sin(q)) for q in np.linspace(0, 2 * math.pi, 15)]; Q.tubo(ra, .017, 'nero', 4)
        for q in np.linspace(0, math.pi, 5, endpoint=False): Q.tubo([p(c + .31 * math.cos(q), .345 + .31 * math.sin(q)), p(c - .31 * math.cos(q), .345 - .31 * math.sin(q))], .003, 'acciaio', 3)
        Q.tubo([p(c + .36 * math.cos(q), .345 + .36 * math.sin(q)) for q in np.linspace(.2, 2.9, 7)], .012, col, 3)
    for a, b in (((-.52, .345), (-.08, .3)), ((-.08, .3), (.36, .72)), ((-.17, .72), (.36, .78)), ((-.08, .3), (-.2, .86)), ((-.52, .345), (-.17, .72)), ((.52, .345), (.33, .95))): Q.tubo([p(*a), p(*b)], .015, col, 5)
    Q.tubo([p(.3, .98, -.27), p(.36, 1.02, -.1), p(.34, 1.0, 0), p(.36, 1.02, .1), p(.3, .98, .27)], .012, 'acciaio', 4); Q.scatola(p(-.32, .86, -.07), p(-.32, .86, .07) - p(-.32, .86, -.07) + 0., p(-.32, .92, -.07) - p(-.32, .86, -.07), p(-.06, .88, -.07) - p(-.32, .86, -.07), 'nero')
for x in np.arange(34.4, 60.3, 2.35): paletto(x, 3.0)
for x, z in ((46.2, 2.45), (112, 2.5), (171, 2.5), (-12.4, 1.6)): cestino(x, z)
for i in range(6): archetto(62.8 + i * 1.7, 2.4)
for x, z, a, c in ((63.4, 2.3, 1.45, 'rosso'), (65.0, 2.45, 1.7, 'verde'), (68.3, 2.35, 1.5, 'nero'), (70.1, 2.45, 1.62, 'crema'), (71.6, 2.3, 1.4, 'acciaio')): bici(x, z, a, c)
for x, a, c in ((84.5, .05, 'nero'), (103.2, 3.1, 'rosso'), (140.7, .08, 'verde'), (163.5, 3.2, 'nero'), (165.2, 3.0, 'giallo'), (212, .04, 'rosso'), (13.3, .02, 'nero')): bici(x, .42 if x > 20 else -.9, a, c, ALT if x > 20 else 0, .16)
def orienta(kit, q, zona, d, uv=((0, 0), (1, 0), (1, 1), (0, 1))):
    """quadro con la faccia rivolta verso d (la luce si cuoce da quel lato)"""
    q = [np.asarray(c, float) for c in q]; n = np.cross(q[1] - q[0], q[2] - q[0]); n = n if n @ n > 1e-9 else np.cross(q[2] - q[0], q[3] - q[0])
    if n @ np.asarray(d, float) < 0: q = q[::-1]; uv = tuple(uv)[::-1]
    kit.quad(*q, zona, uv)
MIR = ((1, 0), (0, 0), (0, 1), (1, 1))
def parete(kit, a, b, y0, y1, zona, specchio=False):      # pannello dritto da a a b (x, z): a = sinistra per chi guarda
    kit.quad((a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1]), zona, MIR if specchio else ((0, 0), (1, 0), (1, 1), (0, 1)))
def bancarella(x0, x1, z0, z1):      # tendone bianco e pelletteria, come davvero accanto al Verone
    h0, h1 = 2.35, 2.95; n = 4; zm = (z0 + z1) / 2; cal = lambda x: -.05 * math.sin(math.pi * ((x - x0) / (x1 - x0) * 2 % 1))
    for x in (x0, x1):
        for z in (z0, z1): Q.tubo([(x, ALT, z), (x, h0, z)], .025, 'acciaio', 5)
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
        for za, zb, ya, yb in ((z0 - .15, zm, h0, h1), (zm, z1 + .25, h1, h0)): orienta(Q, [(a, ya + cal(a), za), (b, ya + cal(b), za), (b, yb + cal(b), zb), (a, yb + cal(a), zb)], 'telo', (0, 1, 0))
        orienta(Q, [(a, h0 - .22, z1 + .25), (b, h0 - .22, z1 + .25), (b, h0 + cal(b), z1 + .25), (a, h0 + cal(a), z1 + .25)], 'telo', (0, 0, 1)); orienta(Q, [(a, h0 - .22, z0 - .15), (b, h0 - .22, z0 - .15), (b, h0 + cal(b), z0 - .15), (a, h0 + cal(a), z0 - .15)], 'telo', (0, 0, -1))
    for x, d in ((x0, -1), (x1, 1)): orienta(Q, [(x, h0, z0 - .15), (x, h0, z1 + .25), (x, h1, zm), (x, h1, zm)], 'telo', (d, 0, 0))
    Q.scatola((x0 + .1, ALT, z0 + .45), (x1 - x0 - .2, 0, 0), (0, .8, 0), (0, 0, z1 - z0 - .6), 'legno', 'frbl'); Q.scatola((x0 + .05, ALT + .8, z0 + .4), (x1 - x0 - .1, 0, 0), (0, .05, 0), (0, 0, z1 - z0 - .5), 'crema', 'frblu')
    w = (x1 - x0 - .24) / 3
    for i, (su, giu) in enumerate((('magliette', 'pelle'), ('borse', 'pelle'), ('cartelle', 'pelle'))): a = x0 + .12 + w * i; parete(B, (a, z0 + .5), (a + w, z0 + .5), 1.0, 2.3, su); parete(B, (a, z1 - .13), (a + w, z1 - .13), ALT + .03, ALT + .78, giu, i % 2 == 1)
    parete(B, (x0 + .05, z1 + .06), (x0 + 1.05, z1 + .06), 1.18, 2.22, 'borse'); parete(B, (x1 - 1.0, z1 + .06), (x1 - .05, z1 + .06), 1.1, 2.24, 'magliette')
    for x, d in ((x0 - .01, -1), (x1 + .01, 1)):
        za, zb = (z0 + .1, z1 - .02) if d < 0 else (z1 - .02, z0 + .1); zc = (za + zb) / 2; parete(B, (x, za), (x, zc), 1.0, 2.28, 'cartelle' if d < 0 else 'borse'); parete(B, (x, zc), (x, zb), 1.0, 2.28, 'magliette' if d < 0 else 'cartelle', True); parete(B, (x, za), (x, zc), ALT + .02, 1.0, 'pelle'); parete(B, (x, zc), (x, zb), ALT + .02, 1.0, 'pelle', True)
    for i in range(7): x = x0 + .5 + i * .48; l = rnd.uniform(.26, .36); Q.scatola((x, ALT + .85, z1 - .62 + rnd.uniform(-.05, .05)), (l, 0, 0), (0, rnd.uniform(.16, .24), 0), (0, 0, .13), 'legno', 'frblu')
def cartoline(x, z):
    Q.tubo([(x, ALT, z), (x, 1.95, z)], .02, 'acciaio', 5); r = .2
    for a in range(4): c, s_ = math.cos(a * math.pi / 2 + .5), math.sin(a * math.pi / 2 + .5); p = lambda u: (x + r * c - u * s_, z + r * s_ + u * c); parete(B, p(-r) if False else p(r), p(-r), .72, 1.85, 'cartoline')
bancarella(21.4, 25.2, .35, 2.75); cartoline(26.1, 2.35); cartoline(20.7, 2.5)
def cavalletto(x, z, giro, zona, w, h, y0=.62, y=0.):
    c, s_ = math.cos(giro), math.sin(giro); ex, nz = np.array([c, 0, -s_]), np.array([s_, 0, c]); O = np.array([x, y, z], float); su = Y * math.cos(.2) - nz * math.sin(.2); b = O + Y * y0 + nz * .215
    Q.scatola(b - ex * w / 2 - nz * .035, ex * w, su * h, nz * .03, 'legno', 'rlbud'); a = b - ex * w / 2 + nz * .001; B.quad(a, a + ex * w, a + ex * w + su * h, a + su * h, zona)
    for u in (-.27, .27): Q.tubo([O + ex * u + nz * .3, O + ex * u * .25 + Y * 1.62 - nz * .12], .016, 'legno', 4)
    Q.tubo([O - nz * .5, O + Y * 1.55 - nz * .1], .016, 'legno', 4); Q.scatola(b - ex * (w / 2 + .03) - Y * .03 - nz * .03, ex * (w + .06), Y * .03, nz * .1, 'legno', 'frlud')
for x, z, g, q, w, h in ((7.0, 1.55, -.35, 'q3', .86, .6), (8.35, 1.15, -.2, 'q2', .58, .77), (10.0, 1.6, -.3, 'q0', .8, .6), (11.5, 1.2, .1, 'q4', .82, .69), (12.9, 1.65, -.25, 'q1', .84, .64)): cavalletto(x, z, g, q, w, h)
for x, z, r, h in ((9.2, .75, 1.25, 2.55), (12.2, .8, 1.2, 2.45)):      # ombrelloni dei pittori, sgabelli
    Q.tubo([(x, 0, z), (x, h, z)], .022, 'legno', 5); Q.tubo([(x, 0, z), (x, .1, z)], .2, 'ghisa', 8); m = 8
    for i in range(m):
        a, b = 2 * math.pi * i / m, 2 * math.pi * (i + 1) / m; p = lambda q, k, y: (x + r * k * math.cos(q), y, z + r * k * math.sin(q)); orienta(Q, [p(a, 1, h - .42), p(b, 1, h - .42), p(b, .02, h), p(a, .02, h)], 'telo', (0, 1, 0)); orienta(Q, [p(a, 1, h - .55), p(b, 1, h - .55), p(b, 1, h - .42), p(a, 1, h - .42)], 'telo', (math.cos((a + b) / 2), 0, math.sin((a + b) / 2)))
    Q.scatola((x + .3, .4, z + .5), (.34, 0, 0), (0, .04, 0), (0, 0, .3), 'legno', 'frblu'); [Q.tubo([(x + .3 + u, 0, z + .5 + v), (x + .32 + u * .9, .4, z + .5 + v)], .014, 'legno', 4) for u in (.02, .32) for v in (.02, .28)]

# ---- il banchino del lampredotto: è il traguardo ---------------------------------------------------------------------------------
def banchino(X0=26.2, X1=29.4, Z0=10.1, Z1=12.22):
    # cassa di legno su ruote, banco d'acciaio a elle verso la strada e verso chi arriva
    Q.scatola((X0, .3, Z0), (X1 - X0, 0, 0), (0, .7, 0), (0, 0, Z1 - Z0), 'legno', 'frbld')
    for x in (X0 + .7, X1 - .7): Q.tubo([(x, .29, Z0 - .05), (x, .29, Z0 + .12)], .29, 'nero', 14); orienta(Q, [(x - .16, .13, Z0 - .055), (x + .16, .13, Z0 - .055), (x + .16, .45, Z0 - .055), (x - .16, .45, Z0 - .055)], 'acciaio', (0, 0, -1))
    Q.scatola((X0 - .05, 1.0, Z0 - .24), (X1 - X0 + .29, 0, 0), (0, .05, 0), (0, 0, .7), 'acciaio', 'frblud'); Q.scatola((X1 - .46, 1.0, Z0 + .46), (.70, 0, 0), (0, .05, 0), (0, 0, Z1 - Z0 - .46), 'acciaio', 'frblud'); Q.scatola((X0, .92, Z0 - .02), (X1 - X0 + .02, 0, 0), (0, .08, 0), (0, 0, .04), 'rosso', 'b'); Q.scatola((X1 - .02, .92, Z0), (.04, 0, 0), (0, .08, 0), (0, 0, Z1 - Z0), 'rosso', 'r')
    for x, z in ((X0 + .04, Z0 + .04), (X1 - .04, Z0 + .04), (X1 - .04, Z1 - .04), (X0 + .04, Z1 - .04)): Q.tubo([(x, 1.05, z), (x, 2.42, z)], .028, 'acciaio', 6)
    # dentro: parete di fondo con barattoli e pane, lato chiuso a ovest
    xm = (X0 + X1) / 2; parete(Q, (X1, Z1 - .05), (X0, Z1 - .05), 1.05, 2.42, 'crema'); parete(B, (X1 - .1, Z1 - .08), (xm, Z1 - .08), 1.32, 1.88, 'barattoli'); parete(B, (xm, Z1 - .08), (X0 + .1, Z1 - .08), 1.32, 1.88, 'barattoli', True); Q.scatola((X0 + .1, 1.28, Z1 - .3), (X1 - X0 - .2, 0, 0), (0, .03, 0), (0, 0, .25), 'legno', 'fbu'); parete(B, (xm + .75, Z1 - .09), (xm - .75, Z1 - .09), 1.95, 2.36, 'pane')
    parete(Q, (X0 + .02, Z0), (X0 + .02, Z1), 1.0, 2.42, 'rosso'); parete(Q, (X0 + .05, Z1), (X0 + .05, Z0), 1.0, 2.42, 'crema')
    # vetrina con porchetta e panini
    a, b, za, zb = X1 - .36, X1 + .2, Z0 - .2, Z0 + 1.12; parete(B, (b, zb), (b, za), 1.05, 1.92, 'vetrina'); parete(B, (b, za), (a, za), 1.05, 1.92, 'vetrina2'); parete(B, (a, za), (a, zb), 1.05, 1.92, 'vetrina', True); parete(B, (a, zb), (b, zb), 1.05, 1.92, 'vetrina2', True); Q.scatola((a - .02, 1.92, za - .02), (b - a + .04, 0, 0), (0, .03, 0), (0, 0, zb - za + .04), 'acciaio', 'frblu')
    # pentole del brodo, boccette, tovaglioli
    for x, z, r in ((X1 - .12, Z1 - .42, .25), (X0 + .75, Z0 + .1, .24), (X0 + 1.35, Z0 + .12, .19)):
        B.tubo([(x, 1.05, z), (x, 1.05 + r * 1.55, z)], r, 'pentola', 16); m = 10
        for i in range(m): q0, q1 = 2 * math.pi * i / m, 2 * math.pi * (i + 1) / m; p = lambda q, k: (x + r * k * math.cos(q), 1.05 + r * 1.42, z + r * k * math.sin(q)); orienta(B, [p(q0, .97), p(q1, .97), p(q1, .01), p(q0, .01)], 'brodo', (0, 1, 0))
        for s_ in (-1, 1): Q.tubo([(x + s_ * r, 1.05 + r * 1.1, z - .06), (x + s_ * (r + .06), 1.05 + r * 1.15, z), (x + s_ * r, 1.05 + r * 1.1, z + .06)], .012, 'nero', 4)
    for i, c in enumerate(('verde', 'rosso', 'giallo')): Q.tubo([(X1 - .62 - i * .11, y, Z0 - .08) for y in (1.05, 1.2, 1.23, 1.29)], [.034, .034, .014, .006], c, 7)
    Q.scatola((X0 + 1.75, 1.05, Z0 - .14), (.18, 0, 0), (0, .12, 0), (0, 0, .14), 'crema', 'frblu')
    # tetto, insegne, tenda a righe che gira l'angolo
    Q.scatola((X0 - .1, 2.42, Z0 - .1), (X1 - X0 + .4, 0, 0), (0, .06, 0), (0, 0, Z1 - Z0 + .15), 'acciaio', 'frblud'); xa, xb = X0 - .1, X1 + .3; za = Z0 - .1; zb = Z1 + .05
    Q.scatola((xa, 2.48, za + .02), (xb - xa, 0, 0), (0, .58, 0), (0, 0, .05), 'nero', 'frblu'); parete(B, (xb, za + .012), (xa, za + .012), 2.49, 3.05, 'insegna'); Q.scatola((xb - .07, 2.48, za + .07), (.05, 0, 0), (0, .58, 0), (0, 0, zb - za - .07), 'nero', 'frblu'); parete(B, (xb - .012, zb), (xb - .012, za + .02), 2.49, 3.05, 'insegna2')
    # chi corre verso est gli passa accanto da dietro: insegna anche lì, e un manifesto
    Q.scatola((xa + .02, 2.48, za + .07), (.05, 0, 0), (0, .58, 0), (0, 0, zb - za - .07), 'nero', 'frblu'); parete(B, (xa + .012, za + .02), (xa + .012, zb), 2.49, 3.05, 'insegna2'); parete(B, (X0 + .012, Z0 + .55), (X0 + .012, Z0 + 1.55), 1.2, 2.08, 'foto_panino')
    yo, yi, sp = 2.15, 2.43, .74; n = 2
    for i in range(n): a, b = xb + (xa - xb) * i / n, xb + (xa - xb) * (i + 1) / n; f = i % 2; t = ((f, 0), (1 - f, 0), (1 - f, 1), (f, 1)); orienta(B, [(a, yo, za - sp), (b, yo, za - sp), (b, yi, za), (a, yi, za)], 'righe', (0, 1, 0), t); orienta(B, [(a, yo - .2, za - sp), (b, yo - .2, za - sp), (b, yo, za - sp), (a, yo, za - sp)], 'righe', (0, 0, -1), t)
    orienta(B, [(xb + sp, yo, zb), (xb + sp, yo, za), (xb, yi, za), (xb, yi, zb)], 'righe', (0, 1, 0)); orienta(B, [(xb + sp, yo - .2, zb), (xb + sp, yo - .2, za - sp), (xb + sp, yo, za - sp), (xb + sp, yo, zb)], 'righe', (1, 0, 0)); orienta(B, [(xb, yo, za - sp), (xb + sp, yo, za - sp), (xb, yi, za), (xb, yi, za)], 'righe', (0, 1, 0), ((0, 0), (.4, 0), (0, 1), (0, 1))); orienta(B, [(xb + sp, yo, za - sp), (xb + sp, yo, za), (xb, yi, za), (xb, yi, za)], 'righe', (0, 1, 0), ((0, 0), (.4, 0), (0, 1), (0, 1))); orienta(B, [(xb, yo - .2, za - sp), (xb + sp, yo - .2, za - sp), (xb + sp, yo, za - sp), (xb, yo, za - sp)], 'righe', (0, 0, -1), ((0, 0), (.4, 0), (.4, 1), (0, 1)))
    # cartelli, lavagna sul marciapiede, botte
    parete(B, (X1 - .5, Z0 - .012), (X1 - 1.35, Z0 - .012), .32, .9, 'foto_panino'); parete(B, (X1 + .012, Z1 - .35), (X1 + .012, Z1 - 1.25), .32, .9, 'foto_panino')
    for s_ in (1, -1): x = 30.85; q = [(x + s_ * .24, .02, 11.95), (x + s_ * .24, .02, 11.25), (x + s_ * .02, 1.12, 11.25), (x + s_ * .02, 1.12, 11.95)]; orienta(B, q if s_ > 0 else [q[1], q[0], q[3], q[2]], 'lavagna', (s_, .2, 0))
    Q.tubo([(25.35, y, 11.2) for y in (0, .12, .45, .78, .9)], [.29, .33, .36, .33, .29], 'legno', 14); Q.tubo([(25.35, .2, 11.2), (25.35, .24, 11.2)], .352, 'ghisa', 14); Q.tubo([(25.35, .66, 11.2), (25.35, .7, 11.2)], .352, 'ghisa', 14)
    for i in range(10): q0, q1 = 2 * math.pi * i / 10, 2 * math.pi * (i + 1) / 10; p = lambda q, k: (25.35 + .29 * k * math.cos(q), .9, 11.2 + .29 * k * math.sin(q)); orienta(Q, [p(q0, 1), p(q1, 1), p(q1, .01), p(q0, .01)], 'legno', (0, 1, 0))
banchino()

# ---- terra ------------------------------------------------------------------------------------------------------------------------
UC, UM = 574 / 1022, 603 / 1022; g_p, g_u, g_l, g_t = [], [], [], []; PG = 16.; GW, GH, ROW = 2048, 1024, 224; RX = 127.
def pezzo(q, uv, lm): k = len(g_p); g_p.extend(q); g_u.extend(uv); g_l.extend(lm); g_t.extend([(k, k + 1, k + 2), (k, k + 2, k + 3)])
def luce_riga(x, y, z, r): return ((2 + (x - (WXA - 1) - r * RX) * PG) / GW, (r * ROW + 3 + (z + .6 - y) * PG) / GH)
def striscia(xa, xb, z0, z1, y0, y1, ua, ub, r, vo=0.):      # z0 < z1; ua = u a z0
    pezzo([(xa, y0, z0), (xa, y1, z1), (xb, y1, z1), (xb, y0, z0)], [(ua, -xa / PER - vo), (ub, -xa / PER - vo), (ub, -xb / PER - vo), (ua, -xb / PER - vo)], [luce_riga(*c, r) for c in ((xa, y0, z0), (xa, y1, z1), (xb, y1, z1), (xb, y0, z0))])
MARC = [(-40, -16.4), (16.4, 60.8), (76, 130), (136, 190), (196, 250), (280, 330)]       # tratti col marciapiede rialzato
tag = sorted({WXA, WXB, *[WXA - 1 + i * RX for i in range(1, 4)], *sum(MARC, ()), 262, 278})
for xa, xb in zip(tag, tag[1:]):
    r = int((xa - (WXA - 1) + .01) // RX); su = any(a - .01 < xa and xb < b + .01 for a, b in MARC)
    striscia(xa, xb, 3.42, 7.8, 0, 0, UC, 0, r); striscia(xa, xb, 7.8, 10.4, 0, 0, UC, UC * (1 - 2.6 / 4.38), r); striscia(xa, xb, 10.4, 10.62, 0, 0, UM, UC, r); striscia(xa, xb, 10.62, 12.9, 0, 0, UM, UM + (.999 - UM) * 2.28 / 3.2, r, .35)
    if su: striscia(xa, xb, -.3, 3.2, ALT, ALT, .999, UM, r); striscia(xa, xb, 3.2, 3.405, ALT, ALT, UM, UC + .004, r); striscia(xa, xb, 3.405, 3.42, ALT, 0, UC + .004, UC, r)
    else: striscia(xa, xb, .22, 3.42, 0, 0, .999, UM, r, .2); striscia(xa, xb, -.3, .22, 0, 0, UM + (.999 - UM) * .16, UM, r, .7)
for a, b in MARC:
    for x, s in ((a, -1), (b, 1)): q = [(x, 0, -.3), (x, 0, 3.42), (x, ALT, 3.42), (x, ALT, -.3)]; Q.quad(*(q if s > 0 else q[::-1]), 'cimasa_f')
BX = [2]; BY = 4 * ROW + 2
def lastra(x0, x1, z0, z1, pg, vo=0.):       # piazze, vicoli, pavimento del Verone: strisce di lastre grandi
    w, h = (x1 - x0) * pg, (z1 - z0) * pg; gira = h > 122; lw = h if gira else w; ox = BX[0]; BX[0] += int(lw) + 6; assert BX[0] < GW and min(w, h) <= 124, (x0, z0, w, h); z = z1; i = 0
    L = lambda x, z: ((ox + (z - z0) * pg) / GW, (BY + (x - x0) * pg) / GH) if gira else ((ox + (x - x0) * pg) / GW, (BY + (z - z0) * pg) / GH)
    while z > z0 + .01:
        a = max(z0, z - 3.2); ub = UM + (.999 - UM) * (z - a) / 3.2; o = vo + i * .37; pezzo([(x0, 0, a), (x0, 0, z), (x1, 0, z), (x1, 0, a)], [(ub, -x0 / PER - o), (UM, -x0 / PER - o), (UM, -x1 / PER - o), (ub, -x1 / PER - o)], [L(x0, a), L(x0, z), L(x1, z), L(x1, a)]); z = a; i += 1
lastra(60.8, 76, -27, -.3, 8, .1); lastra(130, 136, -24, -.3, 8, .4); lastra(190, 196, -24, -.3, 8, .8); lastra(-16.2, 16.2, ZF, -.3, 15, .3); lastra(-2.72, 2.72, PASSO_Z, ZF, 15, .55); lastra(28.8, 33, -9.5, -.3, 8, .6); lastra(16.15, 20.6, -6.5, -.3, 15, .2); lastra(-20.6, -16.15, -6.5, -.3, 8, .2)
q = [(262, 0, 12.9), (262, 0, 113), (278, 0, 113), (278, 0, 12.9)]; pezzo(q, [((c[0] - 262) / 16 * UC, -c[2] / PER) for c in q], [((BX[0] + (c[0] - 262) * 1.2) / GW, (BY + (c[2] - 12.9) * 1.2) / GH) for c in q])
print('terra', len(g_t), 'kit', len(K.f), 'pietre', len(Q.f), 'tri', round(time.time() - T0, 1), 's')

# ---- scena Blender ------------------------------------------------------------------------------------------------------------------
sc = pulisci(); sole_cielo(S, 17.0, k=1.0)
imgs = sorted({q['img'] for q in T.values()}); mats = {k: materiale('f_' + k, f'{TEX}/f_{k}.png') for k in imgs}; pos, tri, uv, uv2, idx = [], [], [], [], []; n = 0
WT = {k: ((R[k]['u'][0], R[k]['u'][1], R[k]['h']) if k in R else (RL[k]['u'][0], RL[k]['u'][1], RL[k]['h'])) for k in imgs}      # quanto è larga e alta la foto
for p in P:
    a, b, nn, t, fr, _ = G[p['k']]; q = T[p['k']]; u0, u1 = q['u']; hh = q['h']; lx, ly, lw, lh = p['lm']; w0, w1, wh = WT[q['img']]
    pos.append(p['O'] + np.outer((a[:, 0] - u0) * p['sx'], p['U']) + np.outer(a[:, 1] * p['sy'], Y) + np.outer(a[:, 2], p['N'])); uv.append(np.stack([(b[:, 0] - w0) / (w1 - w0), b[:, 1] / wh], 1))
    l = np.stack([(lx + (b[:, 0] - u0) / (u1 - u0) * lw) / LM, (ly + b[:, 1] / hh * lh) / LM], 1); l[~fr] = -.5; uv2.append(l)
    t = t if (np.cross(p['U'], Y) @ np.array(p['N'], float) > 0) else t[:, ::-1]; tri.append(t + n); idx += [imgs.index(q['img'])] * len(t); n += len(a)
F = oggetto('facciate', np.concatenate(pos), np.concatenate(tri), np.concatenate(uv), np.concatenate(uv2), mats=[mats[k] for k in imgs], idx=idx)
dp, dt = [], []
def cieco(*q): k = len(dp); dp.extend(q); dt.extend([(k, k + 1, k + 2), (k, k + 2, k + 3)])
for p in P:
    O, U, N, w, h, k = p['O'], p['U'], np.array(p['N'], float), p['w'], p['h'], p['k']; y0 = 9.95 if k in ('uff', 'uffs') else 10.1 if k == 'corr' else -.3
    di = .56 if k in ('cas_s', 'cas_e') else .36; cieco(O - N * di + Y * y0, O - N * di + U * w + Y * y0, O - N * di + U * w + Y * (h + .1), O - N * di + Y * (h + .1)); cieco(O - N * di + Y * (h + .1), O - N * di + U * w + Y * (h + .1), O + U * w + Y * h, O + Y * h)
cieco((-16.1, 10.0, -8.3), (16.1, 10.0, -8.3), (16.1, 10.0, -.31), (-16.1, 10.0, -.31)); cieco((-16.1, -.2, -8.35), (-2.9, -.2, -8.35), (-2.9, 10, -8.35), (-16.1, 10, -8.35)); cieco((2.9, -.2, -8.35), (16.1, -.2, -8.35), (16.1, 10, -8.35), (2.9, 10, -8.35)); cieco((-2.9, 5.5, -8.35), (2.9, 5.5, -8.35), (2.9, 10, -8.35), (-2.9, 10, -8.35))
cieco((-3, 5.6, -30), (3, 5.6, -30), (3, 5.6, -8.3), (-3, 5.6, -8.3)); cieco((-2.95, -.2, -30), (-2.95, -.2, -8.3), (-2.95, 5.6, -8.3), (-2.95, 5.6, -30)); cieco((2.95, -.2, -30), (2.95, -.2, -8.3), (2.95, 5.6, -8.3), (2.95, 5.6, -30))       # il sottopasso continua al buio
cieco((-46, 10.2, .4), (-40.4, 10.2, .4), (-40.4, 10.2, 12.9), (-46, 10.2, 12.9))
for (a, b), (c, d) in (((-7.55, -9.55), (-2.0, BUCO)), ((7.55, 9.55), (-2.0, BUCO))): pass
oggetto('dietro', np.array(dp, float), np.array(dt), mats=[materiale('dietro', colore=(.3, .28, .25))])
acqua = oggetto('acqua', np.array([(-400, -7.5, 12.9), (600, -7.5, 12.9), (600, -7.5, 113), (-400, -7.5, 113)], float), np.array([(0, 2, 1), (0, 3, 2)]), mats=[materiale('acqua', colore=(.10, .14, .10))]); riva = oggetto('riva', np.array([(-400, -7.5, 125), (600, -7.5, 125), (600, 18, 125), (-400, 18, 125)], float), np.array([(0, 1, 2), (0, 2, 3)]), mats=[materiale('riva', colore=(.42, .36, .26))])
ST = oggetto('strada', np.array(g_p, float), np.array(g_t), np.array(g_u), np.array(g_l), mats=[materiale('strada', TEX + '/strada_lung.png')])
KO = oggetto('kit', np.array(K.p), np.array(K.f), np.array(K.t), mats=[materiale('kit', TEX + '/kit.png')]); QO = oggetto('pietre', np.array(Q.p), np.array(Q.f), np.array(Q.t), mats=[materiale('pietre', TEX + '/pietre.png')]); BO = oggetto('banco', np.array(B.p), np.array(B.f), np.array(B.t), mats=[materiale('banco', TEX + '/banco.png')])
print('tri facciate', len(F.data.polygons), round(time.time() - T0, 1), 's')

dati = dict(S=S.tolist(), facciate=[dict(k=p['k'], O=np.round(p['O'], 4).tolist(), U=p['U'].tolist(), N=list(p['N']), sx=p['sx'], sy=p['sy'], lm=[c / LM for c in p['lm']], tinta=p['tinta'], h=round(p['h'], 3)) for p in P], img={k: q['img'] for k, q in T.items()}, lampioni=LAMP)
json.dump(dati, open(COTTO + '/lungarno.json', 'w'))
np.savez(COTTO + '/lungarno_tipi.npz', nomi=np.array(list(G)), **{f'{k}_{c}': np.asarray(v, np.int32 if c == 't' else np.float32) for k, g in G.items() for c, v in zip('abntfl', g) if c != 'f'})
np.savez(COTTO + '/lungarno_mesh.npz', strada_p=np.array(g_p, np.float32), strada_u=np.array(g_u, np.float32), strada_l=np.array(g_l, np.float32), strada_t=np.array(g_t), **{f'{n}_{c}': np.array(v, np.int32 if c == 't' else np.float32) for n, o in (('kit', K), ('pietre', Q), ('banco', B)) for c, v in (('p', o.p), ('n', o.n), ('u', o.t), ('t', o.f))})
def vedi(quali='abcd'):
    V = dict(a=((0, 7, 48), (0, 9, 0), 40, 1200, 760), b=((78, 4, 9.6), (0, 4.2, 6.0), 56, 1200, 700), c=((8, 4.1, 7.2), (60, 3.0, 8.2), 58, 1200, 700), d=((0, 2.9, -13.5), (0, 3.4, 6), 62, 760, 900), e=((25, 3.8, 9), (-60, 5, 5), 50, 1000, 700), f=((2, 2.2, -2), (-9, 5.6, -5), 80, 900, 700), g=((55, 4, 11), (80, 6, -10), 70, 1100, 700), h=((112, 4, 7), (150, 5, 2), 60, 1100, 700), k=((33.5, 2.1, 8.6), (28, 1.5, 11), 60, 1100, 700), m=((19, 2.6, 6.4), (24, 1.2, 1.2), 55, 1000, 700), n=((4, 2.4, 5.6), (10.5, 1.2, 1), 60, 1100, 700))
    for c in quali: o, m, fv, w, h = V[c]; render(f'lung_{c}.jpg', o, m, fv, w, h, 40)
if MODO.startswith('bozza'): vedi(MODO[5:] or 'abcd')
def cuoci_kit():
    for n, o, k in (('kit', KO, K), ('pietre', QO, Q), ('banco', BO, B)): np.save(f'{COTTO}/lungarno_{n}.npy', cuoci_quadri(o, k))
if MODO.startswith('bozza'): pass
elif MODO == 'kit': cuoci_kit()
else:
    t = time.time(); L = bpy.data.images.new('lm_f', LM, LM, float_buffer=True, is_data=True); cuoci(F, L, 640, 3); np.save(COTTO + '/lungarno_f.npy', pixel(L)[..., :3].astype(np.float16)); print('luce facciate', round(time.time() - t), 's')
    t = time.time(); L = bpy.data.images.new('lm_s', GW, GH, float_buffer=True, is_data=True); cuoci(ST, L, 1024, 3); np.save(COTTO + '/lungarno_s.npy', pixel(L)[..., :3].astype(np.float16)); print('luce strada', round(time.time() - t), 's')
    L = bpy.data.images.new('lm_d', GW, GH, float_buffer=True, is_data=True); cuoci(ST, L, 64, 3, filtro={'DIRECT'}); np.save(COTTO + '/lungarno_sole.npy', pixel(L)[..., :3].astype(np.float16))
    t = time.time(); cuoci_kit(); print('luce kit', round(time.time() - t), 's')
print('fatto', round(time.time() - T0, 1), 's')
