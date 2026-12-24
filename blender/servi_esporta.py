"""Via dei Servi: dai dati di servi.py ai file per il gioco (.cache/uscita/servi/*). Si lancia con il Python del progetto."""
import sys, json, os; sys.path[:0] = ['blender', 'blender/foto']
import numpy as np, cv2
from esporta import *
OUT = '.cache/uscita/servi'; os.makedirs(OUT, exist_ok=True); COT = '.cache/cotto'; TEX = '.cache/tex'
D = json.load(open(COT + '/servi.json')); M = np.load(COT + '/servi_mesh.npz'); FAC = json.load(open(TEX + '/facciate.json')); GEO = np.load(COT + '/servi_tipi.npz')
SC = 4.6
f = np.load(COT + '/servi_f.npy').astype(np.float32); f = riempi(f, f.sum(-1) < .012, 40)
# un velo di sfocatura toglie la grana di Cycles senza toccare i bordi delle ombre
g = cv2.bilateralFilter(f, 5, .25, 1.6); cv2.imwrite(OUT + '/luce_f.png', codifica(g, SC)[..., ::-1])
s = np.load(COT + '/servi_s.npy').astype(np.float32); s = riempi(s, s.sum(-1) < .012, 8); s = cv2.bilateralFilter(s, 5, .3, 1.6); s, TERRA = terra(s, SC); cv2.imwrite(OUT + '/luce_s.png', s)
# mappa sole/ombra della sola carreggiata, per illuminare i personaggi: 4 px/m
sole = np.load(COT + '/servi_sole.npy').astype(np.float32).mean(-1); PG, GW, GH = 16., 2048, 1024; xs = np.arange(-4.5, 4.51, .25); zs = np.arange(14, -300, -.25); q = np.zeros((len(zs), len(xs)), np.uint8)
for i, z in enumerate(zs):
    r = int((62 - z + .01) // 127); za = 62 - r * 127; u = 2 + (za - z) * PG; v = r * 176 + 4 + (xs + 5.0) * PG
    q[i] = np.clip(cv2.remap(cv2.GaussianBlur(sole, (0, 0), 1.2) if i == 0 else SB, np.full((1, len(xs)), u, np.float32), v[None].astype(np.float32), cv2.INTER_LINEAR)[0] / 3.9 * 255, 0, 255) if i else 0
    if i == 0: SB = cv2.GaussianBlur(sole, (0, 0), 1.2)
q[0] = q[1]
mm = {}
for k in GEO['nomi']:
    a, b, n, t, l = (GEO[f'{k}_{c}'] for c in 'abntl'); u0, u1 = FAC[k]['u']; h = FAC[k]['h']; pos = a.copy(); pos[:, 0] -= u0
    mm['f_' + k] = dict(pos=pos, nor=n, uv=np.clip(np.stack([(b[:, 0] - u0) / (u1 - u0), 1 - b[:, 1] / h], 1), 0, 1), uv1=np.clip(np.stack([(l[:, 0] - u0) / (u1 - u0), l[:, 1] / h], 1), .002, .998), tri=t)
mm['strada'] = dict(pos=M['strada_p'], uv=M['strada_u'] * [1, -1], uv1=M['strada_l'], tri=M['strada_t'])
kp, kn, ku, kt = (M['kit_' + c] for c in 'pnut'); kc = scopri(kp, kn, kt, np.load(COT + '/servi_kit.npy'))
# alle due traverse il fianco dei palazzi arriva fino a terra: si vede quando la camera si gira indietro (sconfitta). Sta sempre in ombra
# dove due case si toccano ad angolo, il fianco dell'una sta sullo stesso piano della facciata dell'altra: disegnati insieme sfarfallano. Resta la facciata
q = kp[kt]; grandi = np.ptp(q, axis=1).max(1) > 5; via = (np.abs(q[:, :, 2] - 62) < .02).all(1) & (q[:, :, 1] > 7.9).all(1) & grandi
for b in (-91., -183.):
    via |= (np.abs(q[:, :, 2] - b) < .02).all(1) & (q[:, :, 1] > 7.9).all(1) & (np.abs(q[:, :, 0]) > 4.7).all(1) & grandi
    via |= (np.abs(np.abs(q[:, :, 0]) - 4.75) < .02).all(1) & (q[:, :, 2] < b + .02).all(1) & (q[:, :, 2] > b - 9.02).all(1) & grandi
    for z, v in ((b, .012), (b + 7, -.012)):      # le testate dei marciapiedi non entrano nelle case, e stanno un dito davanti ai loro zoccoli
        m = (np.abs(np.abs(kp[:, 0]) - 5.05) < .01) & (kp[:, 1] < .13) & (np.abs(kp[:, 2] - z) < .01); kp = kp.copy(); kp[m, 0] = np.sign(kp[m, 0]) * 4.75
        m = (np.abs(kp[:, 0]) < 4.76) & (np.abs(kp[:, 0]) > 2.6) & (kp[:, 1] < .13) & (np.abs(kp[:, 2] - z) < .01); kp[m, 2] += v; print('testate', z, int(m.sum()))
print('muri doppi tolti', int(via.sum())); kt = kt[~via]
x0, y0, x1, y1 = json.load(open(TEX + '/kit.json'))['fianco']; kc = kc.copy(); ap, au, ac, at = [], [], [], []
for z in (-84., -176.):
    for i in np.where((np.abs(kp[:, 2] - z) < .02) & (np.abs(kp[:, 0]) > 4.7) & (np.abs(kp[:, 0]) < 13.8) & (kp[:, 1] > 7.9) & (ku[:, 0] < .5) & (ku[:, 0] > .25))[0]: kc[i] = np.array([.52, .6, .74]) * (.8 if abs(kp[i, 0]) < 5 else 1.05)
    for s in (-1, 1):
        for a, b, la, lb in ((4.75, 13.75, .8, 1.05), (13.75, 24., 1.05, 1.1)):
            for ya, yb, va, vb, k in ((0, 4, 1, .5, .62), (4, 8, .5, 0, .85)) if a < 5 else ((0, 8, 1, 0, .7), (8, 14.5, 0, 1, 1)):
                n = len(kp) + len(ap); ap += [(s * a, ya, z), (s * b, ya, z), (s * b, yb, z), (s * a, yb, z)]; au += [(x0 + (x1 - x0) * u, y0 + (y1 - y0) * v) for u, v in ((0, va), (1, va), (1, vb), (0, vb))]
                ac += [np.array([.52, .6, .74]) * l * (k if y == ya else min(1, k + .2)) for l, y in ((la, ya), (lb, ya), (lb, yb), (la, yb))]; at += [(n, n + 2, n + 1), (n, n + 3, n + 2)] if s > 0 else [(n, n + 1, n + 2), (n, n + 2, n + 3)]
kp, ku, kc, kt = (np.concatenate([a, np.array(b, a.dtype)]) for a, b in ((kp, ap), (ku, au), (kc, ac), (kt, at))); kn = np.concatenate([kn, np.tile(np.array([[0, 0, -1]], kn.dtype), (len(ap), 1))])
# i cavi tesi da una casa all'altra sono più sottili di un pixel: con le tre facce di luce diversa lampeggiano, così hanno tutti lo stesso scuro
for z, y, f in ((-22, 9.6, .5), (-61, 10.2, .7), (-104, 9.4, .4), (-146, 10.4, .6), (-198, 9.8, .5), (-236, 10.0, .6)):
    i = (kp[:, 0] + 4.75) / 9.5 * 8; m = np.hypot(kp[:, 1] - (y - f * (1 - (i / 4 - 1) ** 2)), kp[:, 2] - (z + 1.2 * i / 8)) < .02; assert m.sum() == 96, m.sum(); kc[m] = np.array([.62, .64, .70])
mm['kit'] = dict(pos=kp, nor=kn, uv=ku * [1, -1] + [0, 1], col=np.sqrt(np.clip(kc / SC, 0, 1)), tri=kt)
du = json.load(open(TEX + '/duomo.json'))
from triangola import ritaglio
for k, r in du.items(): p, uv, t = ritaglio(np.array(r['p']), np.array(r['uv'])); mm['d_' + k] = dict(pos=np.concatenate([p, np.zeros((len(p), 1))], 1), uv=uv * [1, -1] + [0, 1], tri=t)
# ali della tribuna: i marmi delle cappelle continuano ai due lati, dietro i tetti; cominciano un metro sotto al suo bordo, che è ritagliato
# da una foto e non è dritto: se no in mezzo resta una riga di cielo alta quanto la chiesa
r = du['tribuna']; P, V = np.array(r['p']), np.array(r['uv']); kx = (V[:, 0].max() - V[:, 0].min()) / (P[:, 0].max() - P[:, 0].min()); ky = (V[:, 1].max() - V[:, 1].min()) / (P[:, 1].max() - P[:, 1].min()); um, y0 = V[:, 0].min() + kx * .9, V[:, 1].min()
qa, w, t = [], [], []
for s in (-1, 1):
    for i in range(4):
        x0, x1 = 6.9 + i * 6.2, 6.9 + (i + 1) * 6.2; a, b = (um, um + kx * 6.2) if i % 2 else (um + kx * 6.2, um)
        for v0, v1, z0, z1 in ((0, 24.5, 0, 24.5), (24.5, 38.5, 24.5, 34.0)):
            k = len(qa); qa += [(s * x0, v0, 0), (s * x1, v0, 0), (s * x1, v1, 0), (s * x0, v1, 0)]; w += [(a, y0 + ky * z0), (b, y0 + ky * z0), (b, y0 + ky * z1), (a, y0 + ky * z1)]; t += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
mm['d_ala'] = dict(pos=np.array(qa, float), uv=np.array(w) * [1, -1] + [0, 1], tri=np.array(t))
scrivi_glb(OUT + '/modelli.glb', mm)
json.dump(dict(scala=SC, terra=TERRA, S=D['S'], facciate=[dict(k=p['k'], O=p['O'], U=p['U'], N=p['N'], s=[p['sx'], p['sy']], lm=[round(x, 6) for x in p['lm']], t=p['tinta'], h=p.get('h', 0)) for p in D['facciate']], muri={k: FAC[k]['muro'] for k in GEO['nomi']}, dim={k: [FAC[k]['u'][1] - FAC[k]['u'][0], FAC[k]['h']] for k in GEO['nomi']},
     sole=dict(x0=-4.5, z0=14, passo=.25, w=len(xs), h=len(zs), d=__import__('base64').b64encode(q.tobytes()).decode())), open(OUT + '/dati.json', 'w'), separators=(',', ':'))
print({k: len(v['tri']) for k, v in mm.items()}, os.path.getsize(OUT + '/modelli.glb') // 1024, 'KB'); cv2.imwrite('shots/sole.png', cv2.rotate(q, cv2.ROTATE_90_CLOCKWISE))
