"""Piazzale degli Uffizi e piazza della Signoria: dai dati di uffizi.py ai file per il gioco (.cache/uscita/uffizi/*). Si lancia con il Python del progetto."""
import sys, json, os, base64; sys.path[:0] = ['blender', 'blender/foto']
import numpy as np, cv2
from esporta import *
OUT = '.cache/uscita/uffizi'; os.makedirs(OUT, exist_ok=True); COT = '.cache/cotto'; TEX = '.cache/tex'
D = json.load(open(COT + '/uffizi.json')); M = np.load(COT + '/uffizi_mesh.npz'); FAC = json.load(open(TEX + '/facciate.json')); GEO = np.load(COT + '/uffizi_tipi.npz'); LV = dict(np.load(COT + '/uffizi_luce.npz'))
def nicchia(p): z = (p[:, 2] - D['Z0'] + D['PASSO'] / 2) % D['PASSO'] - D['PASSO'] / 2; x = np.abs(p[:, 0]); return (x > 6.89) & (x < 7.62) & (p[:, 1] > 2.12) & (p[:, 1] < 5.2) & (np.abs(z) < .75) & (p[:, 2] > D['ZF'])
for k in LV: LV[k] = scopri(M[k + '_p'], M[k + '_n'], M[k + '_t'], LV[k], salta=nicchia(M[k + '_p']))      # le nicchie restano buie: le statue staccano
SC = 4.6
f = np.load(COT + '/uffizi_f.npy').astype(np.float32); f = riempi(f, f.sum(-1) < .012, 40); g = schiarisci(cv2.bilateralFilter(f, 5, .25, 1.6)); cv2.imwrite(OUT + '/luce_f.png', codifica(g, SC)[..., ::-1])
s = np.load(COT + '/uffizi_s.npy').astype(np.float32); s = riempi(s, s.sum(-1) < .012, 8); s, TERRA = terra(schiarisci(cv2.bilateralFilter(s, 5, .3, 1.6)), SC); cv2.imwrite(OUT + '/luce_s.png', s)
# sole a terra per i personaggi: piazzale (0,25 m) e piazza (0,5 m)
sole = cv2.GaussianBlur(np.load(COT + '/uffizi_sole.npy').astype(np.float32).mean(-1), (0, 0), 1.2); Z0, ZF, PG, PQ, XP, ZP2 = (D[k] for k in ('Z0', 'ZF', 'PG', 'PQ', 'XP', 'ZP2'))
def mappa(x0, z0, passo, w, h, dove):
    xs, zs = x0 + np.arange(w) * passo, z0 - np.arange(h) * passo; X, Z = np.meshgrid(xs, zs); u, v = dove(X, Z); q = np.clip(cv2.remap(sole, u.astype(np.float32), v.astype(np.float32), cv2.INTER_LINEAR) / 3.9 * 255, 0, 255).astype(np.uint8)
    return dict(x0=x0, z0=z0, passo=passo, w=w, h=h, d=base64.b64encode(q.tobytes()).decode()), q
def striscia(X, Z): r = np.clip((Z0 + 2 - Z + .01) // 127, 0, 3); za = Z0 + 2 - r * 127; return 2 + (za - Z) * PG, 4 + r * 196 + (X + 5.85) * PG
def piazza(X, Z): return 4 + (X - XP[0]) * PQ, 792 + (ZP2[0] - Z) * PQ
s1, q1 = mappa(-5.5, 142., .25, 45, int((142 + 297) / .25), striscia); s2, q2 = mappa(-80., -297.5, .5, 180, 180, piazza)
mm = {}; usati = [str(k) for k in GEO['nomi']] + ['uffizi_s']; usati = sorted(set(usati))
for k in usati:
    a, b, n, t, l = (GEO[f'{k}_{c}'] for c in 'abntl'); u0, u1, h = D['u'][k] if k in D['u'] else (0, 16.15, 22.6); ut = FAC[D['tex'].get(k, k)]['u']; pos = a.copy(); pos[:, 0] -= u0
    mm['f_' + k] = dict(pos=pos, nor=n, uv=np.clip(np.stack([(b[:, 0] - ut[0]) / (ut[1] - ut[0]), 1 - b[:, 1] / h], 1), 0, 1), uv1=np.clip(np.stack([(l[:, 0] - u0) / (u1 - u0), l[:, 1] / h], 1), .002, .998), tri=t)
mm['strada'] = dict(pos=M['strada_p'], uv=M['strada_u'] * [1, -1], uv1=M['strada_l'], tri=M['strada_t'])
def pezzo(n, luce, sposta=(0, 0, 0)): return dict(pos=M[n + '_p'] - np.array(sposta, np.float32), nor=M[n + '_n'], uv=M[n + '_u'] * [1, -1] + [0, 1], col=np.sqrt(np.clip(schiarisci(luce) / SC, 0, 1)), tri=M[n + '_t'].astype(int))
mm['kit'] = pezzo('kit', LV['kit']); mm['torre'] = pezzo('torre', LV['torre']); mm['banco'] = pezzo('banco', LV['banco']); mm['quadri'] = pezzo('quadri', LV['quadri']); ZR = (0, 0, Z0 - D['PASSO'] * D['IR'])
def da_vicino(lontano, vicino):          # la campata semplice prende la luce da quella vera, faccia per faccia
    p, n, P, N, L = M[lontano + '_p'], M[lontano + '_n'], M[vicino + '_p'], M[vicino + '_n'], LV[vicino]; out = np.zeros((len(p), 3), np.float32)
    for i in range(len(p)):
        ok = np.where(N @ n[i] > .6)[0]; ok = ok if len(ok) > 6 else np.arange(len(P)); d = ((P[ok] - p[i]) ** 2).sum(1); j = np.argsort(d)[:6]; w = 1 / (d[j] + .05); out[i] = (L[ok[j]] * w[:, None]).sum(0) / w.sum()
    return out
for lato in 'ds': mm['log' + lato] = pezzo('log' + lato, LV['log' + lato], ZR); mm['lon' + lato] = pezzo('lon' + lato, da_vicino('lon' + lato, 'log' + lato), ZR)
# il soffitto del portico finisce dove comincia la facciata: sovrapposti sfarfallano
for k in ('logd', 'logs', 'lond', 'lons'): p = mm[k]['pos'] = mm[k]['pos'].copy(); m = (np.abs(np.abs(p[:, 0]) - 6.95) < .012) & (np.abs(p[:, 1] - 6.4) < .012); p[m, 0] = np.sign(p[m, 0]) * 7.0; print(k, 'soffitto', int(m.sum()))
# gli spigoli di Palazzo Vecchio: ogni facciata ha lo spessore, che cadrebbe sullo stesso piano della facciata accanto
pv = [p for p in D['facciate'] if p['k'] == 'pv']; assert len(pv) == 3
for p, verso in ((pv[1], 1), (pv[2], -1)): p['O'] = (np.array(p['O']) + .03 * np.array(p['N']) + .03 * verso * np.array(p['U'])).tolist()
scrivi_glb(OUT + '/modelli.glb', mm)
json.dump(dict(scala=SC, terra=TERRA, S=D['S'], ingombri=D['ingombri'], campate=dict(n=D['NC'], z0=Z0, passo=D['PASSO']), tipi={k: dict(img=('lungarno' if k == 'uff' else 'uffizi') + '/f_' + D['tex'].get(k, k), muro=FAC[D['tex'].get(k, k)]['muro']) for k in usati},
     facciate=[dict(k=p['k'], O=[round(x, 3) for x in p['O']], U=p['U'], N=p['N'], s=[p['sx'], p['sy']], lm=[round(x, 6) for x in p['lm']], t=p['tinta']) for p in D['facciate']], sole=s1, sole2=s2), open(OUT + '/dati.json', 'w'), separators=(',', ':'))
print({k: len(v['tri']) for k, v in mm.items()}, os.path.getsize(OUT + '/modelli.glb') // 1024, 'KB', os.path.getsize(OUT + '/dati.json') // 1024, 'KB')
cv2.imwrite('shots/sole_uff.png', cv2.rotate(q1, cv2.ROTATE_90_CLOCKWISE)); cv2.imwrite('shots/sole_uff2.png', cv2.resize(q2, None, fx=2, fy=2))
