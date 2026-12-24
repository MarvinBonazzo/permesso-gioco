"""Cerca nei modelli della città le superfici disegnate due volte sullo stesso piano: sono quelle che sfarfallano.
    <python del progetto> scripts/doppioni.py [servi lungarno uffizi ponte]"""
import json, struct, sys
import numpy as np

def glb(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); dati = b[28 + n:]; T = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8, 5120: np.int8, 5122: np.int16}; C = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = np.dtype(T[a['componentType']]); c = C[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride') or t.itemsize * c
        q = np.frombuffer(dati, np.uint8, count=s * (a['count'] - 1) + t.itemsize * c, offset=o); q = np.lib.stride_tricks.as_strided(q, (a['count'], t.itemsize * c), (s, 1)).copy().view(t).reshape(a['count'], c); return q
    for nodo in j['nodes']:
        if 'mesh' not in nodo: continue
        for p in j['meshes'][nodo['mesh']]['primitives']: yield nodo.get('name', '?'), acc(p['attributes']['POSITION']).astype(np.float64), acc(p['indices']).reshape(-1, 3).astype(int)

for luogo in sys.argv[1:] or ('servi', 'lungarno', 'uffizi', 'ponte'):
    q, nome = [], []; tipi = {}
    for n, p, t in glb(f'.cache/uscita/{luogo}/modelli.glb'):
        if n[:2] == 'f_': tipi[n[2:]] = p[t]
        else: q.append(p[t]); nome += [n] * len(t)
    for i, f in enumerate(json.load(open(f'.cache/uscita/{luogo}/dati.json')).get('facciate', [])):
        g = tipi.get(f['k'])
        if g is None: continue
        O, U, N = (np.array(f[k], float) for k in 'OUN'); sx, sy = f['s']; q.append(O + g[..., :1] * sx * U + g[..., 1:2] * sy * np.array([0, 1., 0]) + g[..., 2:] * N); nome += [f"facciata {i} {f['k']}"] * len(g)
    q = np.concatenate(q); nome = np.array(nome); c = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); a = np.linalg.norm(c, axis=1) / 2; ok = a > .004; q, nome, a, n = q[ok], nome[ok], a[ok], c[ok] / a[ok, None] / 2
    verso = np.sign(n[np.arange(len(n)), np.abs(n).argmax(1)]); m = n * verso[:, None]; d = (q[:, 0] * m).sum(1)
    trovati = {}
    for scarto in (0, .5):          # due griglie sfalsate: niente si perde sul bordo di una casella
        k = np.concatenate([np.round(m * 40), np.floor(d[:, None] / .004 + scarto)], 1).astype(int); _, inv, tot = np.unique(k, axis=0, return_inverse=True, return_counts=True); inv = inv.ravel(); o = np.argsort(inv, kind='stable'); fine = np.cumsum(tot)
        for e, z in zip(fine, tot):
            if z < 2: continue
            g = o[e - z:e]; ax = np.abs(m[g[0]]).argmax(); uv = [i for i in range(3) if i != ax]; P = q[g][:, :, uv]
            for w in ((1 / 3, 1 / 3, 1 / 3), (.8, .1, .1), (.1, .8, .1), (.1, .1, .8)):
                s = np.einsum('i,kij->kj', w, P)
                for b0 in range(0, len(g), 400):
                    S = s[b0:b0 + 400][:, None]; A, B, C = P[None, :, 0], P[None, :, 1], P[None, :, 2]; cr = lambda x, y, p: (y[..., 0] - x[..., 0]) * (p[..., 1] - x[..., 1]) - (y[..., 1] - x[..., 1]) * (p[..., 0] - x[..., 0])
                    c1, c2, c3 = cr(A, B, S), cr(B, C, S), cr(C, A, S); h = 2e-3; dentro = ((c1 > h) & (c2 > h) & (c3 > h)) | ((c1 < -h) & (c2 < -h) & (c3 < -h)); I, J = np.nonzero(dentro)
                    for i, j_ in zip(I + b0, J):
                        i, j_ = g[i], g[j_]
                        if i != j_: trovati[(min(i, j_), max(i, j_))] = min(a[i], a[j_])
    # un riassunto per coppia di oggetti e piano
    r = {}
    for (i, j_), ar in trovati.items():
        ch = (*sorted((nome[i], nome[j_])), *np.round(m[i], 1), round(d[i], 1), 'opposte' if verso[i] != verso[j_] else 'uguali'); e = r.setdefault(ch, [0, 0, np.full(3, 1e9), np.full(3, -1e9)]); e[0] += 1; e[1] += ar; e[2] = np.minimum(e[2], np.minimum(q[i].min(0), q[j_].min(0))); e[3] = np.maximum(e[3], np.maximum(q[i].max(0), q[j_].max(0)))
    print(f'== {luogo}: {len(q)} triangoli, {len(trovati)} coppie sullo stesso piano')
    for ch, e in sorted(r.items(), key=lambda x: -x[1][1])[:40]: print(f"  {e[1]:8.2f} m2  {e[0]:4d} coppie  {ch[0]} + {ch[1]}  n({ch[2]:g},{ch[3]:g},{ch[4]:g}) {ch[6]}  x {e[2][0]:.2f}..{e[3][0]:.2f} y {e[2][1]:.2f}..{e[3][1]:.2f} z {e[2][2]:.2f}..{e[3][2]:.2f}")
