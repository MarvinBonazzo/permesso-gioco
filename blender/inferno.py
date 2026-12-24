"""Il percorso segreto: la Porta e la gola di lava, la Città di Dite (Firenze che brucia, con le facciate vere di via dei Servi), il ghiaccio di Cocito.
blender --background --factory-startup --python blender/inferno.py -- [bozza abc|prova|cuoci]
Si corre verso -z: z = 100 - metri fatti. Le rocce sono scansioni vere (Poly Haven), la luce viene tutta da lava, fuochi e volta della caverna."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from citta import *
from rilievi import R
import random, time
T0 = time.time(); ARG = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['bozza']; MODO = ARG[0]
vec = lambda *a: np.array(a, float); Y = vec(0, 1, 0); rnd = random.Random(13)
ZI, ZP, ZD, ZU, ZF, ZL = 117., 86., -100., -300., -500., -556.      # fondo, Porta, entrata e uscita di Dite, traguardo, Lucifero
XA, XB, XC = 4.35, 5.3, 6.4                                          # mezza larghezza: strada nella gola, via di Dite, pista di ghiaccio
YV = -.85                                                             # livello della lava
IT = json.load(open(TEX + '/inferno.json')); FAC = json.load(open(TEX + '/facciate.json'))

# ---- rocce scansionate, sfoltite una volta sola -------------------------------------------------------------------------------------------
SF = RAD + '/.cache/inferno/scan3.npz'
LOD = dict(mountainside=(2300, 800), namaqualand_cliff_02=(1500, 800), rock_07=(120, 54))
if not os.path.exists(SF):
    out = {}
    for k, ll in LOD.items():
        for j, n in enumerate(ll):
            pulisci(); bpy.ops.import_scene.gltf(filepath=f'{RAD}/.cache/inferno/modelli/{k}/{k}.gltf'); o = next(q for q in bpy.context.scene.objects if q.type == 'MESH'); bpy.context.view_layer.objects.active = o; o.select_set(True)
            m = o.modifiers.new('d', 'DECIMATE'); m.ratio = n / sum(len(p.vertices) - 2 for p in o.data.polygons); t = o.modifiers.new('t', 'TRIANGULATE'); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
            nv, nl = len(e.vertices), len(e.loops); co = np.empty(nv * 3); e.vertices.foreach_get('co', co); li = np.empty(nl, int); e.loops.foreach_get('vertex_index', li); uv = np.empty(nl * 2); e.uv_layers[0].data.foreach_get('uv', uv)
            W = np.array(o.matrix_world); co = co.reshape(-1, 3) @ W[:3, :3].T + W[:3, 3]; q = np.c_[li, np.round(uv.reshape(-1, 2) * 8192)].astype(np.int64); u, i, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
            p = co[u[:, 0]]; p = np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1); c = (p.min(0) + p.max(0)) / 2; c[1] = p[:, 1].min(); out |= {f'{k}{j}_p': p - c, f'{k}{j}_u': uv.reshape(-1, 2)[i], f'{k}{j}_t': inv.reshape(-1, 3), f'{k}{j}_v': u[:, 0]}; print('scan', k, j, len(inv) // 3, (p.max(0) - p.min(0)).round(2))
    np.savez(SF, **out)
SC = dict(np.load(SF)); RP, RU, RT, RC = [], [], [], []          # posizioni, uv, triangoli, tratto (0 gola, 1 gola lontana, 2 ghiaccio)
def roccia(k, lod, T, scala, yaw=0., su=False, specchio=False, roll=0., tratto=0, piega=0.):
    """su = capovolta; roll attorno alla faccia; piega = inclinata all'indietro"""
    p = SC[f'{k}{lod}_p'].copy(); t = SC[f'{k}{lod}_t']; h = p[:, 1].max()
    if su: p[:, 1] = h - p[:, 1]; p[:, 0] *= -1
    if specchio: p[:, 0] *= -1; t = t[:, ::-1]
    c, s = math.cos(roll), math.sin(roll); p = p @ np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]]); c, s = math.cos(piega), math.sin(piega); p = p @ np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
    c, s = math.cos(yaw), math.sin(yaw); p = np.stack([p[:, 0] * c + p[:, 2] * s, p[:, 1], -p[:, 0] * s + p[:, 2] * c], 1) * np.asarray(scala) + np.asarray(T); b = sum(len(q) for q in RP)
    x, y, w, hh = IT['rocce'][k]; u = SC[f'{k}{lod}_u'] % 1.00001; RP.append(p); RU.append(np.stack([x + u[:, 0] * w, 1 - (y + (1 - u[:, 1]) * hh)], 1)); RT.append(t + b); RC.append(np.full(len(t), tratto))
PIG = math.pi / 2
# la gola: due piani di pareti, in basso i massi al bordo della lava
for lato in (-1, 1):
    z = ZI + 4; i = 0
    while z > ZD - 4:
        s = rnd.uniform(1.25, 1.5); L = 7.7 * s; x = lato * (10.6 + rnd.uniform(-.5, .9)); tr = 0 if z > 5 else 1
        roccia('mountainside', 0, (x + lato * 1.6 * s, YV - 2.2, z - L / 2), (s, s * rnd.uniform(1., 1.2), s), -lato * (PIG + rnd.uniform(-.16, .16)), i % 3 == 1, i % 2 == 1, rnd.uniform(-.1, .1), tr)
        z -= L; i += 1
    z = ZI; i = 0
    while z > ZD - 10:
        s = rnd.uniform(1.9, 2.4); L = 6.6 * s; roccia('mountainside', 1, (lato * (17.5 + rnd.uniform(-1, 1)), 9.5 + rnd.uniform(-1, 1.5), z - L / 2), (s, s, s), -lato * (PIG + rnd.uniform(-.15, .15)), i % 2 == 0, i % 3 == 0, rnd.uniform(-.15, .15), 0 if z > 5 else 1); z -= L; i += 1
    z = ZP - 6; i = 0
    while z > ZD + 8:
        s = rnd.uniform(.62, .95); L = 17 * s; roccia('namaqualand_cliff_02', 0 if i % 2 else 1, (lato * (9.9 + rnd.uniform(0, .5)), YV - 1.6 - rnd.random(), z - L / 2), (s, s * rnd.uniform(.7, 1.), s), -lato * (PIG + rnd.uniform(-.12, .12)), False, i % 2 == 0, 0, 0 if z > 5 else 1); z -= L + rnd.uniform(2, 9); i += 1
    # sassi lungo l'orlo della strada e isole nella lava
    z = ZP - 3.5
    while z > ZD + 3:
        s = rnd.uniform(3.4, 6.4); roccia('rock_07', 0, (lato * (XA + rnd.uniform(.0, .28)), YV - .35 + rnd.uniform(-.1, .1), z), (s, s * rnd.uniform(.75, 1.05), s), rnd.uniform(0, 6.28), rnd.random() < .5, rnd.random() < .5, 0, 0 if z > 5 else 1); z -= rnd.uniform(1.0, 2.5)
    for _ in range(26): s = rnd.uniform(3, 9); z = rnd.uniform(ZD + 5, ZP - 5); roccia('rock_07', 1, (lato * rnd.uniform(5.6, 9.2), YV - .5, z), (s, s * .8, s), rnd.uniform(0, 6.28), tratto=0 if z > 5 else 1)
roccia('mountainside', 0, (-6, -2.5, ZI + 3), (1.7, 1.6, 1.7), math.pi, False, False, .1); roccia('mountainside', 0, (6.5, -2.5, ZI + 3.4), (1.7, 1.7, 1.7), math.pi, True, True, -.05); roccia('mountainside', 1, (0, 11, ZI + 7), (2.8, 2.2, 2.6), math.pi, True)
# il fondo di Cocito: pareti enormi, lontane
for lato in (-1, 1):
    z = ZU + 14; i = 0
    while z > -640: s = rnd.uniform(4.6, 5.4); L = 6.3 * s; roccia('mountainside', 1, (lato * (52 + rnd.uniform(-3, 5)), -6, z - L / 2), (s, s * 1.15, s), -lato * (PIG + rnd.uniform(-.2, .2)), i % 2 == 0, i % 3 == 0, rnd.uniform(-.1, .1), 2); z -= L; i += 1
for x, su, y in ((-44, 1, -7), (-20, 0, -6), (8, 1, -4), (32, 0, -7), (52, 1, -6)): roccia('mountainside', 1, (x, y, -640), (5.4, 6.2, 5.4), 0, bool(su), x > 0, 0, 2)
for lato in (-1, 1): roccia('mountainside', 1, (lato * 36, -5, ZU + 6), (4.4, 4.6, 4.4), math.pi, lato > 0, False, 0, 2)
RP, RU, RT, RC = np.concatenate(RP), np.concatenate(RU), np.concatenate(RT), np.concatenate(RC); print('rocce', len(RT), [int((RC == i).sum()) for i in range(3)])

# ---- pezzi con l'atlante delle pietre -----------------------------------------------------------------------------------------------------
LA = 2048.; m_ = 2.; ZK = {n: ((x + m_) / LA, 1 - (y + h - m_) / LA, (x + w - m_) / LA, 1 - (y + m_) / LA) for n, (x, y, w, h) in IT['mura'].items()}; K = Kit(ZK); FI, ACC = [], []          # FI = fiamme [x, y, z, larga, alta]; ACC = rettangoli che fanno luce
def ritaglio(zona, w, h, scala):
    """un pezzo a caso della zona, largo w x h metri a `scala` metri per tutta la zona"""
    a, b = min(1, w / scala), min(1, h / scala); u, v = rnd.uniform(0, 1 - a), rnd.uniform(0, 1 - b); return ((u, v), (u + a, v), (u + a, v + b), (u, v + b))
def concio(o, U, V, N, w, h, zona='conci', sp=.09, sm=.055, scala=3.4):
    """bozza smussata: o = angolo in basso a sinistra visto da davanti"""
    g = ritaglio(zona, w, h, scala); a = [o + U * x + V * y for x, y in ((.012, .012), (w - .012, .012), (w - .012, h - .012), (.012, h - .012))]; b = [o + U * x + V * y + N * sp for x, y in ((sm, sm), (w - sm, sm), (w - sm, h - sm), (sm, h - sm))]
    K.quad(*b, zona, g, n=N)
    for i, d in enumerate((-V, U, V, -U)): j = (i + 1) % 4; K.quad(a[i], a[j], b[j], b[i], zona, (g[i], g[j], g[j], g[i]), n=(d + N) / math.sqrt(2))
def merlo(o, U, N, w=1.15, h=1.5, sp=.55, zona='conci'):
    """a coda di rondine, come sul Palazzo Vecchio"""
    for s, n in ((0, N), (-sp, -N)):
        q = o + N * s
        for a, b, ya, yb in ((0, .5, h, h * .62), (.5, 1, h * .62, h)): g = ritaglio(zona, w / 2, h, 3.4); K.quad(q + U * a * w, q + U * b * w, q + U * b * w + Y * yb, q + U * a * w + Y * ya, zona, g, n=n)
    for a, n in ((0, -U), (1, U)): q = o + U * a * w; K.quad(q, q - N * sp, q - N * sp + Y * h, q + Y * h, zona, ritaglio(zona, sp, h, 3.4), n=n)
    for a, b, ya, yb in ((0, .5, h, h * .62), (.5, 1, h * .62, h)): p0, p1 = o + U * a * w + Y * ya, o + U * b * w + Y * yb; K.quad(p0, p1, p1 - N * sp, p0 - N * sp, zona, ritaglio(zona, w / 2, sp, 3.4), n=Y)
def fascia(x0, x1, y0, y1, z, N, sp, zona='conci'):
    """cornice che sporge"""
    n = max(1, round((x1 - x0) / 2.4)); xs = np.linspace(x0, x1, n + 1)
    for a, b in zip(xs, xs[1:]): K.scatola(vec(a, y0, z if N[2] > 0 else z - sp), vec(b - a, 0, 0), vec(0, y1 - y0, 0), vec(0, 0, sp), zona, 'fbud', ritaglio(zona, b - a, y1 - y0, 3.4))
def porta(z, r, ys, H, xm, sp, scritta=False, riga=.72, retro=True):
    """muro bugnato con l'arco in mezzo; davanti guarda +z. r = mezza luce, ys = imposta, H = altezza, xm = mezza larghezza"""
    facce = ((z, vec(0, 0, 1), vec(1, 0, 0)),) + (((z - sp, vec(0, 0, -1), vec(-1, 0, 0)),) if retro else ())
    for zz, N, U in facce:
        y = 0.; i = 0; tetto = H if not scritta else H - 3.4
        while y < tetto - .05:
            h = min(riga, tetto - y); ym = y + h / 2; xi = r + .45 if ym < ys else math.sqrt(max(0, (r + .45) ** 2 - (ym - ys) ** 2)); x = xi if ym < ys + r + .45 else 0
            for l in (-1, 1):
                a = x - (0 if x else (.6 if i % 2 else 0)); primo = True
                while a < xm:
                    w = rnd.uniform(.95, 1.65) if not (primo and i % 2) else rnd.uniform(.6, .9); w = min(w, xm - a + .01); primo = False
                    if xm - a - w < .35: w = xm - a
                    if a >= 0 and w > .1: p0 = l * a if l > 0 else -(a + w); q = vec(p0 if U[0] > 0 else p0 + w, y, zz); concio(q, U, Y, N, w, h)
                    a += w
            if not x and i % 2: concio(vec(-.6 if U[0] > 0 else .6, y, zz), U, Y, N, 1.2, h)
            y += h; i += 1
        # l'anello dell'arco e i piedritti, più sporgenti
        n = 15; an = np.linspace(0, math.pi, n + 1); s0, s1 = N * .02, N * .2
        for a, b in zip(an, an[1:]):
            pt = lambda t, rr: vec(math.cos(t) * rr, ys + math.sin(t) * rr, zz); g = ritaglio('conci', .95, .9, 3.4); q = [pt(a, r), pt(a, r + .98), pt(b, r + .98), pt(b, r)]; c = sum(q) / 4; i_ = [c + (v - c) * .93 + s1 for v in q]; o_ = [c + (v - c) * .985 + s0 for v in q]; K.quad(*i_, 'conci', g, n=N)
            for j in range(4): k = (j + 1) % 4; K.quad(o_[j], o_[k], i_[k], i_[j], 'conci', (g[j], g[k], g[k], g[j]), n=((i_[j] + i_[k]) / 2 - c - s1 * .8) / np.linalg.norm((i_[j] + i_[k]) / 2 - c - s1 * .8))
        y = 0.
        while y < ys - .05:
            h = min(.78, ys - y)
            for l in (-1, 1): p0 = l * r if l > 0 else -r - .98; concio(vec(p0 if U[0] > 0 else p0 + .98, y, zz) + N * .1, U, Y, N, .98, h, sp=.1)
            y += h
        fascia(-xm, xm, tetto, tetto + .34, zz, N, .42)
        if scritta:
            L = 8.; h = L * 330 / 1040; y0 = tetto + .42; q = vec(-L / 2 if U[0] > 0 else L / 2, y0, zz) + N * .3; K.quad(q, q + U * L, q + U * L + Y * h, q + Y * h, 'scritta' if N[2] > 0 else 'conci', n=N); ACC.append((q + N * .1 + U * 1 + Y * .3, U * (L - 2), Y * (h - .6), 1.1))
            nc = 7; wc = (xm - L / 2) / nc
            for l in (-1, 1):
                for r_ in range(3):
                    for c_ in range(nc): a = L / 2 + c_ * wc; p0 = l * a if l > 0 else -(a + wc); concio(vec(p0 if U[0] > 0 else p0 + wc, y0 + r_ * h / 3, zz) + N * .1, U, Y, N, wc, h / 3, sp=.16)
            for l in (-1, 1): x0 = l * L / 2; q = [vec(x0, y0, zz + N[2] * .0), vec(x0, y0, zz + N[2] * .3), vec(x0, y0 + h, zz + N[2] * .3), vec(x0, y0 + h, zz)]; K.quad(*q, 'conci', ritaglio('conci', .3, h, 3.4), n=(l, 0, 0))
            fascia(-xm, xm, y0 + h, y0 + h + .4, zz, N, .55)
        nm = int(xm * 2 // 2.05); yt = H if not scritta else H + .02
        for i in range(nm): x = -xm + (i + .25) * 2 * xm / nm; merlo(vec(x if U[0] > 0 else x + 1.15, yt + (.36 if not scritta else 0), zz) , U, N) if N[2] > 0 else None
    # sotto all'arco, e il cammino in cima
    an = np.linspace(0, math.pi, 13)
    for a, b in zip(an, an[1:]):
        for z0, z1 in ((z, z - sp / 2), (z - sp / 2, z - sp)): c, d = vec(math.cos(a) * r, ys + math.sin(a) * r, 0), vec(math.cos(b) * r, ys + math.sin(b) * r, 0); mm = -(c + d) / 2 + vec(0, ys, 0); K.quad(c + vec(0, 0, z0), d + vec(0, 0, z0), d + vec(0, 0, z1), c + vec(0, 0, z1), 'conci', ritaglio('conci', 1.1, sp / 2, 3.4), n=vec(mm[0], mm[1], 0) / np.linalg.norm(mm[:2]))
    y = 0.
    while y < ys - .05:
        h = min(.78, ys - y)
        for l in (-1, 1):
            for z0, z1 in ((z, z - sp / 2), (z - sp / 2, z - sp)): K.quad(vec(l * r, y, z0), vec(l * r, y, z1), vec(l * r, y + h, z1), vec(l * r, y + h, z0), 'conci', ritaglio('conci', sp / 2, h, 3.4), n=(-l, 0, 0))
        y += h
    n = 8; xs = np.linspace(-xm, xm, n + 1)
    for a, b in zip(xs, xs[1:]): K.quad(vec(a, H, z), vec(b, H, z), vec(b, H, z - sp), vec(a, H, z - sp), 'conci', ritaglio('conci', b - a, sp, 3.4), n=Y)
def torre(x, z, r, H, n=14, su=True):
    an = np.linspace(0, 2 * math.pi, n + 1); P = lambda t, y, rr=r: vec(x + math.sin(t) * rr, y, z + math.cos(t) * rr)
    for i, (a, b) in enumerate(zip(an, an[1:])):
        nn = vec(math.sin((a + b) / 2), 0, math.cos((a + b) / 2)); y = 0.
        while y < H - .05: h = min(3.4, H - y); K.quad(P(a, y), P(b, y), P(b, y + h), P(a, y + h), 'muro', ritaglio('muro', 2 * math.pi * r / n, h, 4.2), n=nn); y += h
        K.quad(P(a, H), P(b, H), P(b, H + .5, r + .5), P(a, H + .5, r + .5), 'conci', ritaglio('conci', 1.4, .7, 3.4), n=(nn - Y) / 1.41); K.quad(P(a, H + .5, r + .5), P(b, H + .5, r + .5), P(b, H + 1.1, r + .5), P(a, H + 1.1, r + .5), 'conci', ritaglio('conci', 1.5, .6, 3.4), n=nn); K.quad(P(a, H + 1.1, r + .5), P(b, H + 1.1, r + .5), P(b, H + 1.1, 0), P(a, H + 1.1, 0), 'conci', ritaglio('conci', 1.4, 1.4, 3.4), n=Y)
        if i % 2 == 0: p, q = P(a, H + 1.1, r + .5), P(b, H + 1.1, r + .5); U = (q - p) / np.linalg.norm(q - p); w = np.linalg.norm(q - p); merlo(p + U * .1, U, nn, w - .2, 1.6, .5)
def braciere(x, z, y=0., s=1.):
    c = vec(x, y, z)
    for i in range(3): t = i * 2.094 + .4; K.tubo([c + vec(math.cos(t) * .42, 0, math.sin(t) * .42) * s, c + vec(math.cos(t) * .16, .62, math.sin(t) * .16) * s, c + vec(math.cos(t) * .34, 1.12, math.sin(t) * .34) * s], .032 * s, 'ferro', 4)
    pr = [(.12, .86), (.34, 1.0), (.44, 1.2), (.40, 1.2), (.0, 1.1)]; an = np.linspace(0, 2 * math.pi, 11)
    for (r0, y0), (r1, y1) in zip(pr, pr[1:]):
        for a, b in zip(an, an[1:]): f = lambda t, r_, y_: c + vec(math.cos(t) * r_, y_, math.sin(t) * r_) * s; dentro = r1 < r0; nn = vec(math.cos((a + b) / 2), -.4, math.sin((a + b) / 2)) if not dentro else Y; K.quad(f(a, r0, y0), f(b, r0, y0), f(b, r1, y1), f(a, r1, y1), 'ferro' if not dentro else 'brace', n=nn / np.linalg.norm(nn))
    FI.append([x, y + 1.08 * s, z, .95 * s, 1.75 * s]); ACC.append((c + vec(-.3, 1.3, 0) * s, vec(.6, 0, 0) * s, vec(0, .9, 0) * s, 26.)); ACC.append((c + vec(0, 1.3, -.3) * s, vec(0, 0, .6) * s, vec(0, .9, 0) * s, 26.))
# la statua incappucciata, ai lati delle porte
if 'gs_p' not in SC:
    pulisci(); bpy.ops.import_scene.gltf(filepath=RAD + '/.cache/inferno/modelli/gothic_statue/gothic_statue.gltf'); ob = [q for q in bpy.context.scene.objects if q.type == 'MESH']
    for q in bpy.context.scene.objects: q.select_set(q.type == 'MESH')
    bpy.context.view_layer.objects.active = ob[0]
    if len(ob) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = 3000 / sum(len(p.vertices) - 2 for p in o.data.polygons); o.modifiers.new('t', 'TRIANGULATE'); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    nl = len(e.loops); co = np.empty(len(e.vertices) * 3); e.vertices.foreach_get('co', co); li = np.empty(nl, int); e.loops.foreach_get('vertex_index', li); uv = np.empty(nl * 2); e.uv_layers[0].data.foreach_get('uv', uv); W = np.array(o.matrix_world); co = co.reshape(-1, 3) @ W[:3, :3].T + W[:3, 3]
    q = np.c_[li, np.round(uv.reshape(-1, 2) * 8192)].astype(np.int64); u, i, inv = np.unique(q, axis=0, return_index=True, return_inverse=True); p = co[u[:, 0]]; p = np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1); c = (p.min(0) + p.max(0)) / 2; c[1] = p[:, 1].min(); p = (p - c) / np.ptp(p[:, 1]); print('statua', len(inv) // 3, np.ptp(p, axis=0).round(2)); SC |= dict(gs_p=p, gs_u=uv.reshape(-1, 2)[i], gs_t=inv.reshape(-1, 3)); np.savez(SF, **SC)
SP, SU, ST = [], [], []
def statua(x, y, z, h, yaw=0., specchio=False):
    p = SC['gs_p'].copy(); t = SC['gs_t']
    if specchio: p[:, 0] *= -1; t = t[:, ::-1]
    c, s = math.cos(yaw), math.sin(yaw); p = np.stack([p[:, 0] * c + p[:, 2] * s, p[:, 1], -p[:, 0] * s + p[:, 2] * c], 1) * h + vec(x, y, z); zx, zy, zw, zh = IT['mura']['statua']; u = np.clip(SC['gs_u'], .002, .998); b = sum(len(q) for q in SP); SP.append(p); SU.append(np.stack([(zx + u[:, 0] * zw) / LA, 1 - (zy + (1 - u[:, 1]) * zh) / LA], 1)); ST.append(t + b)

porta(ZP, 4.3, 3.5, 12.25, 15., 2.6, scritta=True)
for l in (-1, 1):
    K.scatola(vec(l * 7.6 - 1.25, 0, ZP + .5), vec(2.5, 0, 0), vec(0, 1.1, 0), vec(0, 0, 2.5), 'conci', 'frlu', ritaglio('conci', 2.5, 1.1, 3.4)); statua(l * 7.6, 1.1, ZP + 1.75, 5.6, l * -.25, l > 0); braciere(l * 5.0, ZP + 4.2, 0, 1.25)
porta(ZD, 4.5, 3.6, 12.4, 14., 3.0); [torre(l * 9.3, ZD + .4, 3.1, 17.5) for l in (-1, 1)]; [braciere(l * 4.0, ZD + 6.5, 0, 1.) for l in (-1, 1)]
porta(ZU, 4.5, 3.6, 12.4, 16., 3.0); [torre(l * 9.6, ZU - 2.6, 3.1, 16.5) for l in (-1, 1)]
for z in (ZD, ZU):          # saracinesca alzata: restano fuori le punte
    for x in np.arange(-3.9, 3.95, .65): yt = 3.6 + math.sqrt(max(.05, 4.5 ** 2 - x * x)); K.tubo([vec(x, yt + .3, z - 1.4), vec(x, max(6.35, yt - 1.6), z - 1.4), vec(x, max(6.35, yt - 1.6) - .34, z - 1.4)], [.07, .07, .005], 'ferro', 4)
    K.scatola(vec(-2.6, 6.95, z - 1.45), vec(5.2, 0, 0), vec(0, .1, 0), vec(0, 0, .1), 'ferro', 'fbud')
for i, z in enumerate(np.arange(ZP - 17, ZD + 14, -19)): braciere((XA - .55) * (1 if i % 2 else -1), z, 0, .95)
# le arche infuocate di Dite, coi coperchi levati
TOMBE = []
for l in (-1, 1):
    z = ZD - 8.5 - (4.6 if l > 0 else 0)
    while z > ZU + 7:
        x = l * 4.42; w, L, h = .9, 2.1, .74; o = vec(x - w / 2, 0, z - L / 2); TOMBE.append([round(x, 2), round(z, 2)])
        for a, ez, n in ((o + vec(0, 0, L), vec(w, 0, 0), 'f'), (o, vec(w, 0, 0), 'b')): K.scatola(a - (vec(0, 0, .13) if n == 'f' else 0), ez, vec(0, h, 0), vec(0, 0, .13), 'tomba', 'fbu', ritaglio('tomba', w, h, 2.2))
        for a in (o, o + vec(w - .13, 0, 0)): K.scatola(a, vec(.13, 0, 0), vec(0, h, 0), vec(0, 0, L), 'tomba', 'rlu', ritaglio('tomba', L, h, 2.2))
        K.quad(o + vec(.1, .5, .1), o + vec(w - .1, .5, .1), o + vec(w - .1, .5, L - .1), o + vec(.1, .5, L - .1), 'brace', n=Y); a = rnd.uniform(.9, 1.15); q = vec(l * (4.42 + .5), 0, z - L / 2 + rnd.uniform(-.2, .3)); K.scatola(q, vec(l * .13, .0, 0), vec(l * .26, 1.0, 0), vec(0, 0, L), 'tomba', 'frblu', ritaglio('tomba', L, 1.0, 2.2))
        for dz in (-.5, .5): FI.append([x, .45, z + dz, .85, 1.5 + rnd.random() * .5])
        ACC.append((vec(x - .3, .8, z), vec(.6, 0, 0), vec(0, .8, 0), 14.)); ACC.append((vec(x, .8, z - .8), vec(0, 0, 1.6), vec(0, .8, 0), 14.)); z -= rnd.uniform(8.4, 10.6)
# cristalli di ghiaccio attorno alla pista, più grandi più in là
def cristallo(c, d, r, h):
    d = d / np.linalg.norm(d); a = np.cross(d, vec(1, 0, .3)); a /= np.linalg.norm(a); b = np.cross(d, a); t0 = rnd.uniform(0, 1); ang = [t0 + i * math.pi / 3 for i in range(6)]; P = lambda t, k, y: c + (a * math.cos(t) + b * math.sin(t)) * r * k + d * y; punta = c + d * h + a * r * rnd.uniform(-.4, .4)
    for i in range(6):
        t, u = ang[i], ang[(i + 1) % 6]; g = ritaglio('cristallo', r * 1.1, h, max(2.4, h * 1.1)); k = rnd.uniform(.66, .8); n = a * math.cos(t + .52) + b * math.sin(t + .52); K.quad(P(t, 1, -.3), P(u, 1, -.3), P(u, .9, h * k), P(t, .9, h * k), 'cristallo', g, n=n); K.quad(P(t, .9, h * k), P(u, .9, h * k), punta, punta, 'cristallo', g, n=(n + d) / 1.41)
def gruppo(x, z, s, n=5):
    for i in range(n): t = rnd.uniform(0, 6.28); e = rnd.uniform(.1, .5) * (i > 0); cristallo(vec(x + math.cos(t) * e * s, -.1, z + math.sin(t) * e * s), vec(math.cos(t) * e * 1.2, 1, math.sin(t) * e * 1.2), s * rnd.uniform(.1, .2), s * rnd.uniform(.55, 1.25) * (1.3 if i == 0 else .8))
for l in (-1, 1):
    z = ZU - 8 - 3 * l
    while z > ZF + 3: gruppo(l * rnd.uniform(4.7, 6.6), z, rnd.uniform(1.1, 2.0)); z -= rnd.uniform(6.5, 11)
    for _ in range(15): gruppo(l * rnd.uniform(11, 34), rnd.uniform(-560, ZU - 14), rnd.uniform(3, 7.5), 5)
# attorno a Lucifero il ghiaccio è scoppiato: lastroni alzati e, sotto, il fuoco
for i in range(26):
    t = i / 26 * 6.283 + rnd.uniform(-.08, .08); r = rnd.uniform(8.6, 11.5); d = vec(math.cos(t), 0, math.sin(t)); w = rnd.uniform(1.4, 2.6); h = rnd.uniform(1.6, 3.6) * (1 if math.sin(t) < .5 else .62); u = vec(-d[2], 0, d[0]); o = vec(0, -.3, ZL) + d * r - u * w / 2; K.scatola(o, u * w, (Y * .82 + d * .57) * h, (d * .82 - Y * .57) * .5, 'cristallo', 'frblu', ritaglio('cristallo', w, h, 4.))
for i in range(12): t = i / 12 * 6.283; d = vec(math.cos(t), 0, math.sin(t)); u = vec(-d[2], 0, d[0]); ACC.append((vec(0, .4, ZL) + d * 8.2 - u * 1.6, u * 3.2, Y * 1.6, 9.))
# banchino del lampredotto: a sinistra, con Lucifero alle spalle
ZBA = json.load(open(TEX + '/banchino.json')); BN = np.load(TEX + '/banchino.npz'); KB = Kit(ZBA); TAV = vec(-2.3, 0, ZF - 1.2); RB = np.array([[0, 0, -1], [0, 1, 0], [1, 0, 0]], float)
for i in range(0, len(BN['p']), 4): k = len(KB.p); KB.p += list(BN['p'][i:i + 4] @ RB.T + TAV); KB.n += list(BN['n'][i:i + 4] @ RB.T); KB.t += [tuple(x) for x in BN['t'][i:i + 4]]; KB.f += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
b = np.array(KB.p); print('banchino', b.min(0).round(2), b.max(0).round(2))

# ---- le facciate di Dite: quelle vere di via dei Servi, bruciate ----------------------------------------------------------------------------
TI = ['14', '22', '26', '28', '34', '37', '42', '47']; wS = {k: R[k]['u'][1] - R[k]['u'][0] for k in TI}; hS = {k: R[k]['h'] for k in TI}; G = {k: rilievo(R[k]['forme'], *R[k]['u'], R[k]['h']) for k in TI}; P = []
def disponi(seme):
    r = random.Random(seme); usi, pen = [], 0
    for lato in (-1, 1):
        tot = 0; L = ZD - 3.4 - ZU; el = []
        while tot < L - 4.5:
            def costo(k):
                c = ZD - tot - wS[k] / 2; m = r.uniform(0, 300)
                for kk, zz, ll in usi + [(e[0], e[1], lato) for e in el]:
                    if kk == k: m += max(0, 46 - abs(zz - c) - (8 if ll != lato else 0)) ** 2
                return m
            k = min(TI, key=costo); pen += costo(k); el.append((k, ZD - tot - wS[k] / 2)); tot += wS[k]
        if abs(tot / L - 1) > .03: pen += 1e6
        usi += [(k, c, lato) for k, c in el]
    return pen, usi
pen, usi = min((disponi(i) for i in range(60)), key=lambda q: q[0]); print('costo', round(pen)); CENERE = [(.50, .44, .40), (.42, .37, .35), (.56, .46, .38), (.38, .35, .35), (.48, .40, .34)]
for lato in (-1, 1):
    el = [k for k, c, l in usi if l == lato]; s = (ZD - 3.4 - ZU) / sum(wS[k] for k in el); z = ZD - 3.2
    for i, k in enumerate(el):
        w = wS[k] * s; U = vec(0, 0, 1 if lato > 0 else -1); O = vec(XB * lato, 0, z - w if lato > 0 else z); sy = rnd.uniform(.86, 1.12)
        if i % 2: O = O + U * w; U = -U
        P.append(dict(k=k, O=O, U=U, N=vec(-lato, 0, 0), sx=s, sy=sy, w=w, h=hS[k] * sy, tinta=CENERE[rnd.randrange(5)], ppm=7.)); z -= w
        buchi = [f for f in R[k]['forme'] if f[0] in 'ra' and f[5] < -.02 and .6 < f[3] - f[1] < 2. and 1. < f[4] - f[2] < 3.6 and f[2] > 3 and f[4] < hS[k] - .4]; rnd.shuffle(buchi)
        for f in buchi[:rnd.choice((1, 1, 2, 2, 3))]: a = O + U * ((f[1] - R[k]['u'][0]) * s) + Y * f[2] * sy - vec(lato, 0, 0) * .06; e = U * (f[3] - f[1]) * s; v = Y * (f[4] - f[2]) * sy; c = a + e / 2; FI.append([round(float(c[0]) - lato * .12, 2), round(float(a[1]) + .05, 2), round(float(c[2]), 2), round(float(np.linalg.norm(e)) * 1.15, 2), round(float(v[1]) * 1.35, 2)]); ACC.append((a, e, v, 15.))
        if rnd.random() < .45:
            for _ in range(rnd.choice((2, 3))): c = O + U * rnd.uniform(.8, w - .8); FI.append([round(float(c[0]) + lato * .4, 2), round(hS[k] * sy - .35, 2), round(float(c[2]), 2), round(rnd.uniform(1.8, 2.8), 2), round(rnd.uniform(2.2, 4.), 2)])
print('facciate', len(P), 'fiamme', len(FI), 'pezzi', len(K.f))

# ---- terreno: tre righe di luce per la strada, una per la pista di ghiaccio, il resto per il lago ---------------------------------------------
GW, GH = 1024, 1024; PG = 9.4; TR = 107.; g_p, g_u, g_l, g_t, g_m = [], [], [], [], []; PASSO = 3.6
def pezzo(q, uv, lm, m): k = len(g_p); g_p.extend(q); g_u.extend(uv); g_l.extend(lm); g_t.extend([(k, k + 1, k + 2), (k, k + 2, k + 3)]); g_m.extend([m] * 2)
RIGHE = 5; tag = sorted({ZI, ZU - 1.5, ZD - 1.5, *[ZI - i * TR for i in range(1, RIGHE)]}, reverse=True); tag = [t for t in tag if t >= ZU - 1.5]
for za, zb in zip(tag, tag[1:]):
    r = int((ZI - za + .01) // TR); z0 = ZI - r * TR; X = XA if za > ZD - 1.4 else XB + .15
    for x0, x1 in ((-X, 0), (0, X)): q = [(x0, 0, za), (x1, 0, za), (x1, 0, zb), (x0, 0, zb)]; pezzo(q, [(c[0] / PASSO + (.37 if za <= ZD - 1.4 else 0), -c[2] / PASSO) for c in q], [((4 + (z0 - c[2]) * PG) / GW, (r * 106 + 4 + (c[0] + 5.46) * PG * .96) / GH) for c in q], 0)
YR = RIGHE * 106; PH = 8.2; TH = 122.; z0 = ZU - 1.5; i = 0; PASSOG = 7.5
while z0 - i * TH > -640:
    za, zb = z0 - i * TH, max(-640, z0 - (i + 1) * TH); q = [(-XC, 0, za), (XC, 0, za), (XC, 0, zb), (-XC, 0, zb)]; pezzo(q, [(c[0] / PASSOG, -c[2] / PASSOG) for c in q], [((4 + (za - c[2]) * PH) / GW, (YR + i * 112 + 4 + (c[0] + XC) * PH) / GH) for c in q], 1); i += 1
YR += i * 112; PL = 2.6
for l, x0, x1 in ((-1, -62, -XC), (1, XC, 62)): q = [(x0, 0, z0), (x1, 0, z0), (x1, 0, -640), (x0, 0, -640)]; pezzo(q, [(c[0] / PASSOG, -c[2] / PASSOG) for c in q], [((4 + (z0 - c[2]) * PL + (0 if l < 0 else 0)) / GW, (YR + (0 if l < 0 else 78) + 4 + (abs(c[0]) - XC) * 1.3) / GH) for c in q], 1)
print('terreno: luce fino a', YR + 78 + 76, 'di', GH); assert YR + 154 <= GH
g_p, g_u, g_l, g_t, g_m = (np.array(v) for v in (g_p, g_u, g_l, g_t, g_m)); p = g_p[g_t].astype(float); giu = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])[:, 1] < 0; g_t[giu] = g_t[giu][:, ::-1]
# il fianco della strada, a picco sulla lava
for l in (-1, 1):
    z = ZI
    while z > ZD: zb = max(ZD, z - 2.6); K.quad(vec(l * XA, YV - .4, z), vec(l * XA, YV - .4, zb), vec(l * XA, 0, zb), vec(l * XA, 0, z), 'conci', ritaglio('conci', 2.6, 1.2, 3.4), n=(l, 0, 0)); z = zb

# ---- lava: il fiume ai due lati e le cascate sulle pareti; col = (quanto è trasparente il bordo) -------------------------------------------------
LP, LU, LC, LT = [], [], [], []
def lava(q, uv, c): k = len(LP); LP.extend(q); LU.extend(uv); LC.extend(c); LT.extend([(k, k + 1, k + 2), (k, k + 2, k + 3)])
for l in (-1, 1): q = [(l * (XA - .1), YV, ZI), (l * 13.5, YV, ZI), (l * 13.5, YV, ZD - 1), (l * (XA - .1), YV, ZD - 1)]; lava(q, [(c[0] / 5.2, -c[2] / 5.2) for c in q], [1.] * 4)
CAS = [(-1, 62, 2.6, 14), (1, 41, 2.2, 13), (-1, 14, 3.0, 15), (1, -14, 2.8, 14), (-1, -47, 2.4, 14), (1, -72, 3.0, 15)]
for l, z, w, h in CAS:
    ys = np.linspace(YV - .1, h, 9); xx = lambda y: l * (9.3 + .16 * y + .25 * math.sin(y * 1.3 + z))
    for a, b in zip(ys, ys[1:]):
        for (s0, c0), (s1, c1) in zip(((-1, 0), (-.5, 1), (.5, 1)), ((-.5, 1), (.5, 1), (1, 0))): g = lambda s, y: (xx(y), y, z + s * w * (.5 + .12 * math.sin(y * .9 + z))); q = [g(s0, a), g(s1, a), g(s1, b), g(s0, b)]; lava(q, [(c[2] / 5.2 + z * .1, c[1] / 9) for c in q], [c0, c1, c1, c0])
    ACC.append((vec(l * 8.9, 0, z - w * .4), vec(0, 0, w * .8), vec(l * 2, h, 0), 5.))

# ---- carta della luce delle facciate ------------------------------------------------------------------------------------------------------------------
LW, LH = 1024, 512; x = y = riga = 0
for p in sorted(P, key=lambda p: -p['h']):
    w, h = math.ceil(p['w'] * p['ppm']), math.ceil(p['h'] * p['ppm'])
    if x + w + 4 > LW: x = 0; y += riga; riga = 0
    p['lm'] = (x + 2, y + 2, w, h); x += w + 4; riga = max(riga, h + 4)
print('luce delle facciate fino a', y + riga, 'di', LH); LH = 512 if y + riga <= 512 else 1024; assert y + riga <= LH

# ---- scena --------------------------------------------------------------------------------------------------------------------------------------------------
sc = pulisci(); w = bpy.data.worlds.new('buio'); sc.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.5, .16, .07, 1); bg.inputs[1].default_value = .06
def luce(nome, forza, c=(1., .40, .10)): m = materiale(nome, colore=c, emetti=True); next(n for n in m.node_tree.nodes if n.type == 'EMISSION').inputs[1].default_value = forza; return m
mr, mm, ml, mg = materiale('rocce', TEX + '/inf_rocce.png'), materiale('mura', TEX + '/inf_mura.png'), materiale('lastre', TEX + '/inf_lastre.png'), materiale('ghiaccio', TEX + '/inf_ghiaccio.png')
RO = oggetto('rocce', RP, RT, RU, mats=[mr]); KO = oggetto('kit', np.array(K.p), np.array(K.f), np.array(K.t), mats=[mm]); SO = oggetto('statue', np.concatenate(SP), np.concatenate(ST), np.concatenate(SU), mats=[mm]); BO = oggetto('banco', np.array(KB.p), np.array(KB.f), np.array(KB.t), mats=[materiale('banchino', TEX + '/banchino.png')])
TO = oggetto('terra', g_p.astype(float), g_t, g_u, g_l, mats=[ml, mg], idx=g_m); LO = oggetto('lava', np.array(LP, float), np.array(LT), mats=[luce('lava', 5.2, (1., .30, .05))])
pos, tri, uv, uv2, idx = [], [], [], [], []; n = 0
for p in P:
    k = p['k']; a, b, nn, t, fr, l0 = G[k]; ua = R[k]['u'][0]; pos.append(p['O'] + np.outer((a[:, 0] - ua) * p['sx'], p['U']) + np.outer(a[:, 1] * p['sy'], Y) + np.outer(a[:, 2], p['N'])); uv.append(np.stack([(b[:, 0] - ua) / wS[k], b[:, 1] / hS[k]], 1)); lx, ly, lw, lh = p['lm']; l = np.stack([(lx + (b[:, 0] - ua) / wS[k] * lw) / LW, (ly + b[:, 1] / hS[k] * lh) / LH], 1); l[~fr] = -.5; uv2.append(l); t = t if (np.cross(p['U'], Y) @ p['N'] > 0) else t[:, ::-1]; tri.append(t + n); idx += [TI.index(k)] * len(t); n += len(a)
FO = oggetto('facciate', np.concatenate(pos), np.concatenate(tri), np.concatenate(uv), np.concatenate(uv2), mats=[materiale('f_' + k, f'{TEX}/f_{k}.png') for k in TI], idx=idx)
gr = {}
for o, ex, ey, f in ACC: gr.setdefault(f, []).append((o, ex, ey))
for f, el in gr.items():
    q, t = [], []
    for o, ex, ey in el: k = len(q); q += [o, o + ex, o + ex + ey, o + ey]; t += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    ol = oggetto(f'luci{f}', np.array(q), np.array(t), mats=[luce(f'luce{f}', f)]); ol.visible_camera = False
def volta(z0, z1, y, x, c, f, nome): ol = oggetto(nome, np.array([(-x, y, z0), (x, y, z0), (x, y, z1), (-x, y, z1)], float), np.array([(0, 1, 2), (0, 2, 3)]), mats=[luce(nome, f, c)]); ol.visible_camera = False
volta(ZI, ZD, 34, 16, (1., .42, .22), .55, 'volta gola'); volta(ZD - 4, ZU, 30, 12, (1., .40, .20), .75, 'volta dite'); volta(ZU - 6, -650, 62, 60, (.38, .66, 1.), 1.15, 'volta ghiaccio'); ol = oggetto('ribalta', np.array([(-14, 1, ZL + 30), (14, 1, ZL + 30), (14, 5, ZL + 36), (-14, 5, ZL + 36)], float), np.array([(0, 2, 1), (0, 3, 2)]), mats=[luce('ribalta', 11., (1., .55, .28))]); ol.visible_camera = False
# Lucifero: il corpo si sfoltisce, il resto è già leggero
LX = np.load(COTTO + '/lucifero.npz'); SL = 1.22; lp, lt, lc, lw = [], [], [], []
for i in range(int(LX['n'])):
    p, t, c, w_ = (LX[f'{k}{i}'] for k in 'ptcw')
    if LX['sfoltisci'][i]:
        o = oggetto('scolpito', p.astype(float), t); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = 11000 / len(t); o.modifiers.new('t', 'TRIANGULATE'); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); v = np.empty(len(e.vertices) * 3); e.vertices.foreach_get('co', v); v = v.reshape(-1, 3); v = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1); f = np.empty(len(e.loops), int); e.loops.foreach_get('vertex_index', f); f = f.reshape(-1, 3)
        import mathutils; kd = mathutils.kdtree.KDTree(len(p)); [kd.insert(q, j) for j, q in enumerate(p)]; kd.balance(); j = np.array([kd.find(q)[1] for q in v]); p, t, c, w_ = v, f, c[j], w_[j]; bpy.data.objects.remove(o)
    b = sum(len(q) for q in lp); lp.append(p * SL + vec(0, 0, ZL)); lt.append(t + b); lc.append(c); lw.append(w_)
lp, lt, lc, lw = (np.concatenate(q) for q in (lp, lt, lc, lw)); XO = oggetto('lucifero', lp.astype(float), lt); a = XO.data.color_attributes.new('tinta', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[np.minimum(lc, 1), np.ones(len(lc))].astype(np.float32).ravel()); m = bpy.data.materials.new('lucifero'); m.use_nodes = True; nt = m.node_tree; bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); q = nt.nodes.new('ShaderNodeVertexColor'); q.layer_name = 'tinta'; nt.links.new(q.outputs[0], bs.inputs[0]); bs.inputs['Roughness'].default_value = .8; XO.data.materials.append(m)
for f in XO.data.polygons: f.use_smooth = True
print('scena pronta', round(time.time() - T0, 1), 's; triangoli', dict(rocce=len(RT), kit=len(K.f), statue=sum(len(q) for q in ST), lucifero=len(lt), facciate=len(FO.data.polygons), lava=len(LT)))
if MODO == 'bozza':
    V = dict(a=((0, 4.6, 108.6), (0, 4.2, 80), 66, 720, 1280), b=((0, 4.6, 70), (0, 3.6, 40), 62, 1280, 720), c=((0, 4.6, 70), (0, 3.6, 40), 68, 720, 1280), d=((0, 4.4, -80), (0, 5.4, -110), 66, 720, 1280), e=((0, 4.4, -150), (0, 3.8, -180), 62, 1280, 720), f=((0, 4.4, -150), (0, 4.6, -180), 68, 720, 1280), g=((0, 4.4, -330), (0, 4., -360), 62, 1280, 720), h=((0, 2.6, -480), (0, 6, -510), 60, 1280, 720), m=((0, 4.4, -400), (0, 6, -440), 62, 720, 1280), i=((0, 2, 60), (0, 3, 90), 62, 1280, 720), l=((0, 2, -330), (0, 5, -300), 66, 1280, 720))
    for k in (ARG[1] if len(ARG) > 1 else 'abcdefgh'): render(f'inf/r_{k}.jpg', *V[k], 40)
else:
    json.dump(dict(LW=LW, LH=LH, GW=GW, GH=GH, fiamme=[[round(float(v), 2) for v in f] for f in FI], tombe=TOMBE, facciate=[dict(k=p['k'], O=np.round(p['O'], 4).tolist(), U=p['U'].tolist(), N=p['N'].tolist(), sx=p['sx'], sy=p['sy'], lm=list(p['lm']), tinta=p['tinta']) for p in P]), open(COTTO + '/inferno.json', 'w'))
    q = lambda o, mesh=None: None
    np.savez(COTTO + '/inferno_mesh.npz', rocce_p=RP.astype(np.float32), rocce_u=RU.astype(np.float32), rocce_t=RT, rocce_c=RC, statue_p=np.concatenate(SP).astype(np.float32), statue_u=np.concatenate(SU).astype(np.float32), statue_t=np.concatenate(ST), luc_p=lp.astype(np.float32), luc_t=lt, luc_c=lc, luc_w=lw, terra_p=g_p.astype(np.float32), terra_u=g_u.astype(np.float32), terra_l=g_l.astype(np.float32), terra_t=g_t, terra_m=g_m, lava_p=np.array(LP, np.float32), lava_u=np.array(LU, np.float32), lava_c=np.array(LC, np.float32), lava_t=np.array(LT), **{f'{n}_{c}': np.asarray(v, np.int32 if c == 't' else np.float32) for n, k in dict(kit=K, banco=KB).items() for c, v in zip('pnut', (k.p, k.n, k.t, k.f))})
    q = 1 if MODO == 'cuoci' else 8
    def mappa(nome, o, w, h, passate): t = time.time(); L = bpy.data.images.new('lm_' + nome, w, h, float_buffer=True, is_data=True); cuoci(o, L, passate, 3); np.save(f'{COTTO}/inferno_{nome}.npy', pixel(L)[..., :3].astype(np.float16)); print('luce', nome, round(time.time() - t), 's', flush=True)
    mappa('f', FO, LW, LH, 768 // q); mappa('s', TO, GW, GH, 1024 // q); t = time.time()
    np.savez(COTTO + '/inferno_luce.npz', rocce=cuoci(RO, None, 384 // q), statue=cuoci(SO, None, 384 // q), luc=cuoci(XO, None, 512 // q), kit=cuoci_quadri(KO, K, 256 // q), banco=cuoci_quadri(BO, KB, 256 // q)); print('luce pezzi', round(time.time() - t), 's')
print('fatto', round(time.time() - T0, 1), 's')
