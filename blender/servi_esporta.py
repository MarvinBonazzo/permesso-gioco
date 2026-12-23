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
s = np.load(COT + '/servi_s.npy').astype(np.float32); s = riempi(s, s.sum(-1) < .012, 8); s = cv2.bilateralFilter(s, 5, .3, 1.6); cv2.imwrite(OUT + '/luce_s.png', codifica(s, SC)[..., ::-1])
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
kc = np.load(COT + '/servi_kit.npy'); mm['kit'] = dict(pos=M['kit_p'], nor=M['kit_n'], uv=M['kit_u'] * [1, -1] + [0, 1], col=np.sqrt(np.clip(kc / SC, 0, 1)), tri=M['kit_t'])
du = json.load(open(TEX + '/duomo.json'))
from triangola import ritaglio
for k, r in du.items(): p, uv, t = ritaglio(np.array(r['p']), np.array(r['uv'])); mm['d_' + k] = dict(pos=np.concatenate([p, np.zeros((len(p), 1))], 1), uv=uv * [1, -1] + [0, 1], tri=t)
# ali della tribuna: i marmi delle cappelle continuano ai due lati, dietro i tetti
r = du['tribuna']; P, V = np.array(r['p']), np.array(r['uv']); kx = (V[:, 0].max() - V[:, 0].min()) / (P[:, 0].max() - P[:, 0].min()); ky = (V[:, 1].max() - V[:, 1].min()) / (P[:, 1].max() - P[:, 1].min()); um, y0 = V[:, 0].min() + kx * .9, V[:, 1].min()
qa, w, t = [], [], []
for s in (-1, 1):
    for i in range(4):
        x0, x1 = 7.9 + i * 6.2, 7.9 + (i + 1) * 6.2; a, b = (um, um + kx * 6.2) if i % 2 else (um + kx * 6.2, um)
        for v0, v1, z0, z1 in ((0, 24.5, 0, 24.5), (24.5, 38.5, 24.5, 34.0)):
            k = len(qa); qa += [(s * x0, v0, 0), (s * x1, v0, 0), (s * x1, v1, 0), (s * x0, v1, 0)]; w += [(a, y0 + ky * z0), (b, y0 + ky * z0), (b, y0 + ky * z1), (a, y0 + ky * z1)]; t += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
mm['d_ala'] = dict(pos=np.array(qa, float), uv=np.array(w) * [1, -1] + [0, 1], tri=np.array(t))
scrivi_glb(OUT + '/modelli.glb', mm)
json.dump(dict(scala=SC, S=D['S'], facciate=[dict(k=p['k'], O=p['O'], U=p['U'], N=p['N'], s=[p['sx'], p['sy']], lm=[round(x, 6) for x in p['lm']], t=p['tinta'], h=p.get('h', 0)) for p in D['facciate']], muri={k: FAC[k]['muro'] for k in GEO['nomi']}, dim={k: [FAC[k]['u'][1] - FAC[k]['u'][0], FAC[k]['h']] for k in GEO['nomi']},
     sole=dict(x0=-4.5, z0=14, passo=.25, w=len(xs), h=len(zs), d=__import__('base64').b64encode(q.tobytes()).decode())), open(OUT + '/dati.json', 'w'), separators=(',', ':'))
print({k: len(v['tri']) for k, v in mm.items()}, os.path.getsize(OUT + '/modelli.glb') // 1024, 'KB'); cv2.imwrite('shots/sole.png', cv2.rotate(q, cv2.ROTATE_90_CLOCKWISE))
