"""Lungarno degli Uffizi: dai dati di lungarno.py ai file per il gioco (.cache/uscita/lungarno/*). Si lancia con il Python del progetto."""
import sys, json, os, base64; sys.path[:0] = ['blender', 'blender/foto']
import numpy as np, cv2
from esporta import *
import riva_geo
OUT = '.cache/uscita/lungarno'; os.makedirs(OUT, exist_ok=True); COT = '.cache/cotto'; TEX = '.cache/tex'; SC = 4.6; LM, HL = 2048, 1056
D = json.load(open(COT + '/lungarno.json')); M = np.load(COT + '/lungarno_mesh.npz'); FAC = json.load(open(TEX + '/facciate.json')); GEO = np.load(COT + '/lungarno_tipi.npz')
f = np.load(COT + '/lungarno_f.npy').astype(np.float32)[:HL]; f = riempi(f, f.sum(-1) < .012, 40); f = cv2.bilateralFilter(f, 5, .25, 1.6); cv2.imwrite(OUT + '/luce_f.png', codifica(f, SC)[..., ::-1])
s = np.load(COT + '/lungarno_s.npy').astype(np.float32); s = riempi(s, s.sum(-1) < .012, 8); s = cv2.bilateralFilter(s, 5, .3, 1.6); s, TERRA = terra(s, SC); cv2.imwrite(OUT + '/luce_s.png', s)
# ---- sole a terra per i personaggi: si legge la luce diretta seguendo le lastre della strada
d = np.load(COT + '/lungarno_sole.npy').astype(np.float32).mean(-1); d = cv2.GaussianBlur(d, (0, 0), 1.1); GH, GW = d.shape; passo = .5; x0, z0 = -20., 12.5; xs = np.arange(x0, 175.1, passo); zs = np.arange(z0, -14.1, -passo); q = np.zeros((len(zs), len(xs)), np.float32); P, U = M['strada_p'], M['strada_l']
X, Z = np.meshgrid(xs, zs)
for k in range(0, len(P), 4):
    p, u = P[k:k + 4], U[k:k + 4]; a, b, c, e = p[:, 0].min(), p[:, 0].max(), p[:, 2].min(), p[:, 2].max()
    if b - a < .05 or e - c < .3: continue
    m = (X >= a) & (X <= b) & (Z >= c) & (Z <= e)
    if not m.any(): continue
    A = np.linalg.lstsq(np.stack([p[:, 0], p[:, 2], np.ones(4)], 1).astype(np.float64), u.astype(np.float64), rcond=None)[0]; uv = np.stack([X[m], Z[m], np.ones(m.sum())], 1) @ A; q[m] = cv2.remap(d, (uv[:, 0] * GW - .5).astype(np.float32)[None], (uv[:, 1] * GH - .5).astype(np.float32)[None], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)[0]
q = np.clip(q / 3.3 * 255, 0, 255).astype(np.uint8); cv2.imwrite('shots/sole_l.png', cv2.resize(q, None, fx=3, fy=6, interpolation=cv2.INTER_NEAREST))
# ---- modelli
mm = {}; tipi = {}; servi = {p.name[2:-5] for p in __import__('pathlib').Path('public/citta/servi').glob('f_*.ktx2')}
for k in GEO['nomi']:
    k = str(k); img = D['img'][k]; w0, w1 = FAC[img]['u']; hh = FAC[img]['h']
    if k in servi: tipi[k] = dict(img='servi/f_' + img, muro=FAC[img]['muro'], da='servi'); continue
    a, b, n, t, l = (GEO[f'{k}_{c}'] for c in 'abntl'); u0, u1 = (0, 8.5) if k == 'uffs' else (w0, w1); pos = a.copy(); pos[:, 0] -= u0
    mm['f_' + k] = dict(pos=pos, nor=n, uv=np.clip(np.stack([(b[:, 0] - w0) / (w1 - w0), 1 - b[:, 1] / hh], 1), 0, 1), uv1=np.clip(np.stack([(l[:, 0] - u0) / (u1 - u0), l[:, 1] / hh], 1), .002, .998), tri=t); tipi[k] = dict(img='lungarno/f_' + img, muro=FAC[img]['muro'], da='lungarno')
mm['strada'] = dict(pos=M['strada_p'], uv=M['strada_u'] * [1, -1], uv1=M['strada_l'], tri=M['strada_t'])
def pezzi(nome, tagli):          # a tratti lungo la strada: quello che resta alle spalle non si disegna
    p, u, t = M[nome + '_p'], M[nome + '_u'], M[nome + '_t']; c = np.sqrt(np.clip(scopri(p, M[nome + '_n'], t, np.load(f'{COT}/lungarno_{nome}.npy')) / SC, 0, 1)); cx = p[t][:, :, 0].mean(1)
    for i, (a, b) in enumerate(zip([-1e9, *tagli], [*tagli, 1e9])):
        q = t[(cx >= a) & (cx < b)]; i_, r = np.unique(q, return_inverse=True); mm[f'{nome}{i}'] = dict(pos=p[i_], uv=u[i_] * [1, -1] + [0, 1], col=c[i_], tri=r.reshape(-1, 3))
pezzi('kit', [62]); pezzi('pietre', [32, 110]); pezzi('banco', [])
mm['riva'] = riva_geo.riva(); mm['pv'] = riva_geo.ponte(); scrivi_glb(OUT + '/modelli.glb', mm)
json.dump(dict(scala=SC, terra=TERRA, S=D['S'], tipi=tipi, facciate=[dict(k=p['k'], O=[round(c, 3) for c in p['O']], U=[round(c, 5) for c in p['U']], N=p['N'], s=[round(p['sx'], 5), round(p['sy'], 5)], lm=[round(p['lm'][0], 6), round(p['lm'][1] * LM / HL, 6), round(p['lm'][2], 6), round(p['lm'][3] * LM / HL, 6)], t=p['tinta']) for p in D['facciate']], lampioni=D['lampioni'],
     sole=dict(x0=x0, z0=z0, passo=passo, w=len(xs), h=len(zs), d=base64.b64encode(q.tobytes()).decode())), open(OUT + '/dati.json', 'w'), separators=(',', ':'))
print({k: len(v['tri']) for k, v in mm.items()}, os.path.getsize(OUT + '/modelli.glb') // 1024, 'KB', 'dati', os.path.getsize(OUT + '/dati.json') // 1024, 'KB')
