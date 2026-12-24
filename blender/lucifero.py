"""Lucifero, conficcato nel ghiaccio fino alla cintola: tre facce, sei ali e in ogni bocca un panino al lampredotto. Scolpito sommando forme morbide.
Si lancia col Python del progetto -> .cache/cotto/lucifero.npz (p, t, c = colore, w = (ala, mandibola)). Guarda verso +z, l'origine sta sul ghiaccio."""
import numpy as np, math, os
from skimage.measure import marching_cubes
V = lambda *a: np.array(a, np.float32); rng = np.random.default_rng(4)
F = []          # (distanza, colore, quanto si fonde)
def ell(c, r, col, k=.6, R=None): F.append(('e', V(*c), V(*r), None if R is None else np.asarray(R, np.float32), col, k))
def cap(a, b, ra, rb, col, k=.6): F.append(('c', V(*a), V(*b), (ra, rb), col, k))
def rot(y=0, x=0, z=0):
    cy, sy, cx, sx, cz, sz = math.cos(y), math.sin(y), math.cos(x), math.sin(x), math.cos(z), math.sin(z)
    return np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
CORPO = (.30, .085, .055); SCURO = (.13, .045, .04)
# busto
ell((0, -1, -.6), (5.4, 5, 4.2), CORPO, 1.6); ell((0, 5, -.4), (5.6, 5.4, 4.0), CORPO, 1.8); ell((0, 10.4, -.4), (7.4, 4.8, 4.3), CORPO, 1.6)
for s in (-1, 1):
    ell((s * 2.9, 11.3, 2.7), (3.1, 2.1, 1.7), CORPO, .7); ell((s * 5.6, 8, .3), (2.1, 4.2, 2.6), CORPO, 1.2)
    for i in range(3): ell((s * 1.35, 7.9 - i * 2.1, 3.35 - i * .1), (1.25, .95, .75), CORPO, .45)
    cap((s * 3, 14.2, -1), (s * 7.6, 13.6, -.4), 1.9, 2.5, CORPO, 1.2); ell((s * 8.2, 12.9, -.2), (2.9, 2.9, 2.7), CORPO, 1.)          # spalle
    cap((s * 8.8, 12, .2), (s * 11.4, 6.4, 2.4), 2.1, 1.75, CORPO, .8); ell((s * 9.6, 10, 1.6), (1.9, 2.6, 1.8), CORPO, .8)          # braccio
    cap((s * 11.4, 6.2, 2.6), (s * 8.4, 1.5, 8.4), 1.75, 1.15, CORPO, .7); ell((s * 10.6, 4.9, 4.2), (1.9, 1.7, 2.3), CORPO, .8)
    ell((s * 7.9, .9, 9.4), (1.7, 1.1, 1.7), CORPO, .6)          # la mano puntata sul ghiaccio
    for i in range(4): x = s * (6.7 + i * .85); cap((x, 1.1, 10.4), (x - s * .1, .9, 11.9 - abs(i - 1.2) * .2), .55, .5, CORPO, .28); cap((x - s * .1, .9, 11.9 - abs(i - 1.2) * .2), (x - s * .15, .1, 13.0 - abs(i - 1.2) * .25), .42, .1, SCURO, .12)
    cap((s * 6.4, .9, 9), (s * 5.3, .6, 10.2), .6, .4, CORPO, .3)
cap((0, 13.5, -.4), (0, 17.5, .4), 2.7, 2.4, CORPO, 1.2)
TESTE = []
def testa(c, y, col, col2, scala=1., baffo=0):
    """una faccia da vecchio brontolone: nasone, sopracciglia, orecchie a punta, bocca piena"""
    Ry = rot(y); P = lambda *a: tuple(V(*c) + Ry @ (V(*a) * scala)); Q = lambda *a: tuple(np.array(a) * scala); TESTE.append((V(*c), Ry, scala))
    ell(P(0, .4, -.6), Q(2.9, 3.4, 2.9), col, .7, Ry); ell(P(0, -1.6, .9), Q(2.25, 1.5, 2.0), col, .6, Ry); ell(P(0, -3.0, 1.7), Q(1.2, .95, 1.1), col, .5, Ry)
    ell(P(0, .1, 3.2), Q(.75, 1.35, 1.0), col, .4, Ry); ell(P(0, -.75, 3.75), Q(.98, .78, .95), col2, .35, Ry)          # naso
    for s in (-1, 1):
        ell(P(s * .75, -.95, 3.25), Q(.5, .45, .5), col2, .25, Ry); ell(P(s * 1.75, -.55, 2.05), Q(1.05, .85, .8), col2, .5, Ry); cap(P(s * .45, 1.55, 2.5), P(s * 2.2, 2.35, 1.5), .5 * scala, .36 * scala, SCURO, .2)
        cap(P(s * 2.7, .3, -.4), P(s * 4.6, 1.9, -1.0), .85 * scala, .1 * scala, col, .4)
        if baffo: cap(P(s * .25, -1.35, 3.25), P(s * 1.8, -1.55, 2.9), .34 * scala, .28 * scala, (.05, .03, .03), .12); cap(P(s * 1.8, -1.55, 2.9), P(s * 2.7, -.75, 2.5), .27 * scala, .06 * scala, (.05, .03, .03), .1)
    cap(P(0, -3.4, 2.1), P(0, -5.0, 2.9), .75 * scala, .08 * scala, SCURO, .2)          # pizzetto
testa((0, 21.2, 1.6), 0, (.42, .07, .04), (.55, .11, .06), 1.12, 1)
testa((-5.1, 19.9, -.9), -.95, (.40, .33, .17), (.50, .40, .2), .92); testa((5.1, 19.9, -.9), .95, (.055, .095, .125), (.09, .14, .17), .92)
for s in (-1, 1):          # corna: due grandi sulla testa di mezzo, una per ciascuna delle altre
    pt = [(s * 1.9, 24.0, .6), (s * 3.4, 26.4, .3), (s * 5.3, 27.7, .8), (s * 6.6, 28.9, 2.4), (s * 6.9, 30.6, 3.6)]; ra = [1.0, .85, .66, .42, .08]
    for i in range(4): cap(pt[i], pt[i + 1], ra[i], ra[i + 1], (.17, .14, .11), .15)
    pt = [(s * 6.4, 22.0, -1.6), (s * 8.0, 23.7, -1.9), (s * 9.4, 24.3, -1.0), (s * 10.2, 25.4, .1)]; ra = [.75, .6, .38, .07]
    for i in range(3): cap(pt[i], pt[i + 1], ra[i], ra[i + 1], (.17, .14, .11), .15)
LO, HI, H = V(-13.4, -3.2, -6.2), V(13.4, 31.2, 14), .19; ax = [np.arange(a, b, H, dtype=np.float32) for a, b in zip(LO, HI)]; X, Yy, Z = np.meshgrid(*ax, indexing='ij'); G = np.stack([X, Yy, Z], -1)
def dist(f, p):
    t, a, b, r, col, k = f
    if t == 'e':
        q = p - a
        if r is not None: q = q @ r
        n = np.linalg.norm(q / b, axis=-1); m = np.linalg.norm(q / (b * b), axis=-1); return n * (n - 1) / np.maximum(m, 1e-4)
    d = b - a; h = np.clip(((p - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(p - a - h[..., None] * d, axis=-1) - (r[0] + (r[1] - r[0]) * h)
D = np.full(X.shape, 50, np.float32)
for f in F:
    if f[0] == 'e': m = f[2].max() + 2.6; lo, hi = f[1] - m, f[1] + m
    else: m = max(f[3]) + 2.6; lo, hi = np.minimum(f[1], f[2]) - m, np.maximum(f[1], f[2]) + m
    s = tuple(slice(max(0, int((lo[i] - LO[i]) / H)), max(0, int((hi[i] - LO[i]) / H) + 1)) for i in range(3)); d = dist(f, G[s]); q = D[s]; k = f[5]; h = np.clip(.5 + .5 * (q - d) / k, 0, 1); D[s] = q * (1 - h) + d * h - k * h * (1 - h)
def scava(P, r, R=None, k=.25):
    q = G - V(*P); q = q if R is None else q @ np.asarray(R, np.float32); n = np.linalg.norm(q / V(*r), axis=-1); d = (n - 1) * min(r); h = np.clip(.5 - .5 * (D + d) / k, 0, 1); D[...] = D * (1 - h) - d * h + k * h * (1 - h)
OCC, PAN = [], []
for c, Ry, s in TESTE:
    P = lambda *a: c + Ry @ (V(*a) * s); scava(P(0, -2.15, 2.9), V(1.35, .62, 1.5) * s, Ry)          # bocca spalancata
    for l in (-1, 1): scava(P(l * 1.15, .75, 2.55), V(.72, .55, .75) * s, Ry, .2); OCC.append((P(l * 1.12, .72, 2.2), .46 * s))
    PAN.append((P(0, -2.1, 3.7), Ry, s))
v, t, _, _ = marching_cubes(D, 0, spacing=(H,) * 3); v = v + LO; t = t[:, ::-1]
W = np.zeros((len(v), 3), np.float32); S = np.zeros(len(v), np.float32)
for f in F: d = dist(f, v); w = np.exp(-np.maximum(d, 0) / (.10 + .12 * f[5])); W += w[:, None] * V(*f[4]); S += w
col = W / np.maximum(S, 1e-6)[:, None]; man = np.zeros(len(v), np.float32)
for c, Ry, s in TESTE:
    q = (v - c) @ Ry / s; man = np.maximum(man, np.clip((-1.9 - q[:, 1]) / 1.1, 0, 1) * np.clip((q[:, 2] + .4) / 1.6, 0, 1) * (np.abs(q[:, 0]) < 3) * (q[:, 1] > -5.6)); b = (np.abs(q[:, 0]) < 1.5) & (q[:, 1] < -1.5) & (q[:, 1] > -2.8) & (q[:, 2] > 1.2) & (q[:, 2] < 2.75); col[b] = (.05, .012, .01)
print('corpo', len(v), len(t))
parti = [dict(p=v, t=t, c=col, w=np.stack([np.zeros(len(v)), man], 1), sfoltisci=True)]
def sfera(c, r, col, n=10, R=None, w=(0, 0)):
    a, b = np.meshgrid(np.linspace(0, math.pi, n), np.linspace(0, 2 * math.pi, 2 * n), indexing='ij'); u = np.stack([np.sin(a) * np.cos(b), np.cos(a), np.sin(a) * np.sin(b)], -1).reshape(-1, 3); p = u * r; p = p if R is None else p @ np.asarray(R).T; i = np.arange((n - 1) * 2 * n).reshape(n - 1, 2 * n)[:, :-1].ravel(); m = 2 * n; parti.append(dict(p=(p + c).astype(np.float32), t=np.concatenate([np.stack([i, i + 1, i + m], 1), np.stack([i + 1, i + m + 1, i + m], 1)]), c=np.tile(col, (len(p), 1)), w=np.tile(w, (len(p), 1)), sfoltisci=False))
for c, r in OCC: sfera(c, V(r, r, r), (9., 5.2, .9), 8)
for c, Ry, s in PAN:          # il panino: due mezzi pani, la trippa e la salsa verde
    for y, r, k in ((.42, (1.5, .48, 1.05), (.62, .34, .12)), (-.42, (1.45, .4, 1.0), (.58, .31, .11)), (.06, (1.52, .24, 1.08), (.30, .17, .10)), (.2, (1.35, .16, 1.12), (.16, .30, .05))): sfera(c + Ry @ V(0, y * s, 0), V(*r) * s, k, 9, Ry, (0, .45 if y < 0 else 0))
# il tovagliolo a quadri, annodato al collo
n = 13; gx, gy = np.linspace(-3.5, 3.5, n), np.linspace(0, 1, n); D2 = D
def davanti(x, y):
    i, j = int((x - LO[0]) / H), int((y - LO[1]) / H); c = np.where(D[i, j] < 0)[0]; return LO[2] + (c.max() if len(c) else 0) * H
p, tt, cc = [], [], []
for i in range(n - 1):
    for j in range(n - 1):
        q = []
        for a, b in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)): y = 15.4 - gy[b] * 6.6; x = gx[a] * (.55 + .5 * gy[b]); q.append((x, y, max(davanti(x, y), 3.1) + .28 + .12 * math.sin(x * 2.2) * gy[b]))
        k = len(p); p += q; tt += [(k, k + 2, k + 1), (k, k + 3, k + 2)]; cc += [(.78, .74, .68) if (i + j) % 2 else (.55, .04, .03)] * 4
parti.append(dict(p=np.array(p, np.float32), t=np.array(tt), c=np.array(cc), w=np.zeros((len(p), 2)), sfoltisci=False, doppia=True))
# sei ali di pipistrello: un paio in alto, uno in mezzo, uno in basso
def ala(s, radice, polso, punte, col):
    radice, polso = V(*radice), V(*polso); punte = [V(*q) for q in punte]; S_ = V(s, 1, 1); p, tt, cc, ww = [], [], [], []
    peso = lambda q: float(np.clip(np.linalg.norm(q - radice) / 22, 0, 1.4)) * s
    def tubo(a, b, r0, r1, k=6):
        d = b - a; d = d / np.linalg.norm(d); u = np.cross(d, V(0, 0, 1)); u /= np.linalg.norm(u); w = np.cross(d, u); m = len(p); NN = 5
        for i in range(NN + 1):
            f = i / NN; c = a + (b - a) * f; r = r0 + (r1 - r0) * f
            for j in range(k): t = j / k * 2 * math.pi; q = c + (u * math.cos(t) + w * math.sin(t)) * r; p.append(q * S_); cc.append(SCURO); ww.append((peso(q), 0))
        for i in range(NN):
            for j in range(k): a_, b_ = m + i * k + j, m + i * k + (j + 1) % k; f = [(a_, b_, a_ + k), (b_, b_ + k, a_ + k)]; tt.extend(f if s < 0 else [q[::-1] for q in f])
    tubo(radice, polso, .75, .5); [tubo(polso, q, .4, .1, 5) for q in punte]
    dita = [polso * 0 + radice] + punte[::-1]; N1, N2 = 7, 6; giro = punte + [radice + V(0, -5.5, 0)]
    for a, b in zip(giro, giro[1:]):          # la pelle fra un dito e l'altro, col bordo smerlato
        m = len(p); ult = b is giro[-1]
        for i in range(N1 + 1):
            f = i / N1
            for j in range(N2 + 1):
                g = j / N2; o1, o2 = polso, (radice if ult else polso); e = (o1 + (a - o1) * f) * (1 - g) + (o2 + (b - o2) * f) * g; c = (o1 + o2) / 2; e = e + (c - e) * (.30 * math.sin(math.pi * g) * f) + V(0, 0, -.9 * math.sin(math.pi * g) * f); p.append(e * S_); q = .7 + .5 * f; cc.append((col[0] * q, col[1] * q, col[2] * q)); ww.append((peso(e), 0))
        for i in range(N1):
            for j in range(N2): a_, b_ = m + i * (N2 + 1) + j, m + (i + 1) * (N2 + 1) + j; tt.extend([(a_, b_, a_ + 1), (a_ + 1, b_, b_ + 1)])
    parti.append(dict(p=np.array(p, np.float32), t=np.array(tt), c=np.array(cc), w=np.array(ww), sfoltisci=False, doppia=True))
MEMB = (.24, .055, .035)
for s in (-1, 1):
    ala(s, (3.4, 13.8, -3.4), (13.5, 24, -7), ((23, 33.5, -9), (29, 25.5, -9), (27.5, 16, -8), (19, 9.5, -7)), MEMB)
    ala(s, (3.8, 11.5, -3.8), (15, 15.5, -8.5), ((29, 17.8, -11), (28.5, 9.5, -10.5), (21.5, 3.8, -9.5)), tuple(c * .8 for c in MEMB))
    ala(s, (3.4, 8, -3.6), (12, 8.6, -8.5), ((22.5, 7.0, -10), (19.5, 1.2, -9.5)), tuple(c * .65 for c in MEMB))
os.makedirs('.cache/cotto', exist_ok=True); np.savez('.cache/cotto/lucifero.npz', n=len(parti), sfoltisci=np.array([q['sfoltisci'] for q in parti]), doppia=np.array([bool(q.get('doppia')) for q in parti]), **{f'{k}{i}': np.asarray(q[k], np.int32 if k == 't' else np.float32) for i, q in enumerate(parti) for k in 'ptcw'}); print('parti', len(parti), sum(len(q['t']) for q in parti[1:]))
