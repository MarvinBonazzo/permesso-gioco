"""Triangola un contorno chiuso (orecchie), senza dipendenze da Blender."""
import numpy as np
def ritaglio(p, uv):
    p = np.asarray(p, float); n = len(p); a = np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])
    ix = list(range(n)) if a > 0 else list(range(n))[::-1]; T = []; cr = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    g = 0
    while len(ix) > 3 and g < 4 * n * n:
        m = len(ix); best = None
        for i in range(m):
            a, b, c = ix[i - 1], ix[i], ix[(i + 1) % m]; k = cr(p[a], p[b], p[c]); g += 1
            if k <= 1e-9: continue
            q = p[[j for j in ix if j not in (a, b, c)]]; d1, d2, d3 = [(v[0] - u[0]) * (q[:, 1] - u[1]) - (v[1] - u[1]) * (q[:, 0] - u[0]) for u, v in ((p[a], p[b]), (p[b], p[c]), (p[c], p[a]))]
            if ((d1 >= 0) & (d2 >= 0) & (d3 >= 0)).any(): continue
            r = k / (np.sum((p[a] - p[b]) ** 2) + np.sum((p[b] - p[c]) ** 2) + np.sum((p[c] - p[a]) ** 2))
            if best is None or r > best[0]: best = (r, i, (a, b, c))
        if best is None: ix.pop(int(np.argmin([abs(cr(p[ix[i - 1]], p[ix[i]], p[ix[(i + 1) % m]])) for i in range(m)]))); continue
        T.append(best[2]); ix.pop(best[1])
    T.append(tuple(ix)); return p, np.asarray(uv, float), np.array(T)
