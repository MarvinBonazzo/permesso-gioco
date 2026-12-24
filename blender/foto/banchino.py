"""Il banchino del lampredotto staccato dal Lungarno, per metterlo all'arrivo degli altri percorsi, con un atlante suo (anche per i quadri
dei ritrattisti). Origine = dove si mangia (view.ts, TAVOLA del primo percorso). Scrive .cache/tex/banchino.{png,json,npz}."""
import json, numpy as np, cv2
TEX = '.cache/tex'; TAV = np.array([30.6, 0, 9.25])
bz, pz = (json.load(open(f'{TEX}/{n}.json')) for n in ('banco', 'pietre')); A, P = (cv2.imread(f'{TEX}/{n}.png')[..., :3] for n in ('banco', 'pietre')); H, W = A.shape[:2]
M = np.load('.cache/cotto/lungarno_mesh.npz')
def zona_di(z, uv):
    lo, hi = uv.min(0), uv.max(0)
    return next(k for k, (x0, y0, x1, y1) in z.items() if x0 - 2e-3 <= lo[0] and hi[0] <= x1 + 2e-3 and y0 - 2e-3 <= lo[1] and hi[1] <= y1 + 2e-3)
def ritaglia(im, r): h, w = im.shape[:2]; x0, y0, x1, y1 = r; return im[round((1 - y1) * h):round((1 - y0) * h), round(x0 * w):round(x1 * w)]
# al posto delle borse e delle cartoline della bancarella, che qui non servono, le tinte prese dall'altro atlante
zone = {k: v for k, v in bz.items() if k not in ('borse', 'pelle', 'cartelle', 'magliette', 'cartoline')}
def posa(nome, x0, y0, w, h, m=4):          # in pixel dall'alto
    A[y0:y0 + h, x0:x0 + w] = cv2.resize(ritaglia(P, pz[nome]), (w, h), interpolation=cv2.INTER_AREA); zone[nome] = [(x0 + m) / W, 1 - (y0 + h - m) / H, (x0 + w - m) / W, 1 - (y0 + m) / H]
px = lambda r: (round(r[0] * W), round((1 - r[3]) * H), round((r[2] - r[0]) * W), round((r[3] - r[1]) * H))
x, y, w, h = px(bz['pelle']); posa('legno', x, y, w, h); x, y, w, h = px(bz['borse']); c, r = w // 3, h // 3
usate = set(); pezzi = []
for n, z in (('pietre', pz), ('banco', bz)):
    p, t, u = M[n + '_p'], M[n + '_t'], M[n + '_u']; assert len(p) % 4 == 0
    for i in range(0, len(p), 4):
        q = p[i:i + 4]; m = q.mean(0)
        if 24.9 < m[0] < 31.3 and 8.6 < m[2] < 12.32: k = zona_di(z, u[i:i + 4]); usate.add((n, k)); pezzi.append((q, M[n + '_n'][i:i + 4], u[i:i + 4], z[k], k))
tinte = sorted({k for n, k in usate if n == 'pietre' and k != 'legno'} | {'telo', 'nero', 'crema'}); print('zone', sorted(usate), 'pezzi', len(pezzi)); assert len(tinte) <= 9, tinte
for j, k in enumerate(tinte): posa(k, x + (j % 3) * c, y + (j // 3) * r, c, r)
# ritratti dei personaggi del gioco, fatti a pastello su carta (foto: scripts/sfilata.mjs .cache/ritratti.mjs shots/ritratti)
def pastello(f, w, h):
    a = cv2.imread(f)[..., :3]; fondi = [a[8, 8].astype(int), a[-8, 8].astype(int)]; m = np.min([np.abs(a.astype(int) - b).sum(-1) for b in fondi], 0) < 26; m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3))).astype(np.float32)
    if 'mutande' in f: a, m = a[40:430, 60:400], m[40:430, 60:400]
    st = cv2.stylization(a, sigma_s=30, sigma_r=.35).astype(np.float32); g = cv2.GaussianBlur(cv2.cvtColor(a, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1.2); tr = np.clip((np.hypot(cv2.Sobel(g, 5, 1, 0), cv2.Sobel(g, 5, 0, 1)) - 26) / 60, 0, 1)
    k = 1.35; r = np.random.default_rng(7); carta = np.ones_like(st) * (206, 226, 238) + r.normal(0, 5, a.shape[:2])[..., None]; m3 = cv2.GaussianBlur(m, (0, 0), 1.5)[..., None]; st = np.clip((st - 128) * 1.08 + 142, 0, 255); o = st * (1 - m3) + carta * m3; o *= (1 - .72 * cv2.GaussianBlur(tr, (0, 0), .8))[..., None]
    o = cv2.resize(np.clip(o, 0, 255).astype(np.uint8), (w, h), interpolation=cv2.INTER_AREA); cv2.rectangle(o, (0, 0), (w - 1, h - 1), (228, 238, 244), 5); return o
for j, k in enumerate(('eroe', 'cappellone', 'gelato', 'innamorata', 'mutande')): x0, y0, w, h = 2 + j * 158, 880, 152, 142; A[y0:y0 + h, x0:x0 + w] = pastello(f'shots/ritratti/{k}.png', w, h); zone[f'r{j}'] = [(x0 + 1.5) / W, 1 - (y0 + h - 1.5) / H, (x0 + w - 1.5) / W, 1 - (y0 + 1.5) / H]
p, n, t = [], [], []
for q, nn, u, r, k in pezzi: a = zone[k]; p.append(q - TAV); n.append(nn); t.append([(a[0] + (b[0] - r[0]) / (r[2] - r[0]) * (a[2] - a[0]), a[1] + (b[1] - r[1]) / (r[3] - r[1]) * (a[3] - a[1])) for b in u])
cv2.imwrite(TEX + '/banchino.png', A); json.dump(zone, open(TEX + '/banchino.json', 'w')); np.savez(TEX + '/banchino.npz', p=np.concatenate(p), n=np.concatenate(n), t=np.array(t).reshape(-1, 2))
v = np.concatenate(p); print('misure', v.min(0).round(2), v.max(0).round(2)); cv2.imwrite('shots/atlante_banchino.jpg', A)
