"""Scrive GLB da matrici numpy (con luce cotta come seconda UV o come colore di vertice). Funziona dentro e fuori Blender."""
import json, struct, os
import numpy as np

def scrivi_glb(percorso, maglie):
    """maglie = {nome: dict(pos, nor?, uv?, uv1?, col?, tri, extras?)}; col in 0..1 (rgb lineare gia' diviso per la scala)"""
    bufs, views, accs, meshes, nodes = [], [], [], [], []; off = 0
    def vista(a, target):
        nonlocal off
        b = a.tobytes(); b += b'\0' * (-len(b) % 4); bufs.append(b); views.append(dict(buffer=0, byteOffset=off, byteLength=len(b), target=target)); off += len(b); return len(views) - 1
    def acc(a, tipo, comp, target, mm=False, norm=False):
        d = dict(bufferView=vista(a, target), componentType=comp, count=len(a), type=tipo)
        if norm: d['normalized'] = True
        if mm: d['min'] = [float(x) for x in a.min(0)]; d['max'] = [float(x) for x in a.max(0)]
        accs.append(d); return len(accs) - 1
    for nome, m in maglie.items():
        p = np.asarray(m['pos'], np.float32); at = dict(POSITION=acc(p, 'VEC3', 5126, 34962, True))
        if m.get('nor') is not None: at['NORMAL'] = acc(np.asarray(m['nor'], np.float32), 'VEC3', 5126, 34962)
        if m.get('uv') is not None: at['TEXCOORD_0'] = acc(np.asarray(m['uv'], np.float32), 'VEC2', 5126, 34962)
        if m.get('uv1') is not None: at['TEXCOORD_1'] = acc(np.asarray(m['uv1'], np.float32), 'VEC2', 5126, 34962)
        if m.get('col') is not None:
            c = np.clip(np.asarray(m['col'], np.float32), 0, 1); c = np.concatenate([c, np.ones((len(c), 1), np.float32)], 1) if c.shape[1] == 3 else c
            at['COLOR_0'] = acc(np.round(c * 65535).astype(np.uint16), 'VEC4', 5123, 34962, norm=True)
        t = np.asarray(m['tri']).ravel(); t = t.astype(np.uint16 if len(p) < 65536 else np.uint32); i = acc(t, 'SCALAR', 5123 if t.dtype == np.uint16 else 5125, 34963)
        meshes.append(dict(name=nome, primitives=[dict(attributes=at, indices=i)])); nodes.append(dict(name=nome, mesh=len(meshes) - 1, **({'extras': m['extras']} if m.get('extras') else {})))
    blob = b''.join(bufs); j = dict(asset=dict(version='2.0', generator='Permesso!'), scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=meshes, accessors=accs, bufferViews=views, buffers=[dict(byteLength=len(blob))])
    s = json.dumps(j, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4)
    os.makedirs(os.path.dirname(percorso), exist_ok=True)
    with open(percorso, 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(s) + len(blob)) + struct.pack('<II', len(s), 0x4E4F534A) + s + struct.pack('<II', len(blob), 0x004E4942) + blob)

def riempi(a, vuoto, passi=24):
    """allarga i pixel buoni dentro quelli vuoti (zone coperte durante la cottura)"""
    import cv2
    a = a.astype(np.float32).copy(); w = (~vuoto).astype(np.float32); k = np.ones((3, 3), np.float32)
    for _ in range(passi):
        if w.min() > 0: break
        s = cv2.filter2D(a * w[..., None], -1, k, borderType=cv2.BORDER_REPLICATE); n = cv2.filter2D(w, -1, k, borderType=cv2.BORDER_REPLICATE); q = (w == 0) & (n > 0); a[q] = s[q] / n[q][:, None]; w[q] = 1
    return a

LUMA = np.array([.2126, .7152, .0722], np.float32)
def scopri(p, n, t, L, soglia=.02, raggio=2.5, salta=None):
    """Gli angoli infilati dentro ad altri pezzi escono neri dalla cottura e fanno righe scure lungo le giunture: prendono la luce
    del resto della loro faccia, o delle facce vicine girate allo stesso modo se è coperta tutta. 'salta' = vertici da lasciare come sono."""
    L = np.array(L, np.float32); t = np.asarray(t).astype(int); usati = np.zeros(len(p), bool); usati[t.ravel()] = True; l = L.mean(1); veri = usati & (l >= soglia)
    m = np.zeros(len(p), bool); q = t[(~veri[t]).any(1)]; m[q.ravel()] = True; veri &= ~(m & (l < soglia * 4))          # quasi nero accanto al nero: è coperto anche lui
    buoni = veri.copy(); neri = usati & ~veri
    if salta is not None: neri &= ~np.asarray(salta)
    tutti = int(neri.sum())
    for _ in range(2):          # due giri lungo i triangoli: bastano per una faccia di quattro lati
        s, w = np.zeros_like(L), np.zeros(len(p), np.float32)
        for a in range(3):
            for b in ((a + 1) % 3, (a + 2) % 3): v = buoni[t[:, b]]; np.add.at(s, t[v, a], L[t[v, b]]); np.add.at(w, t[v, a], 1)
        q = neri & ~buoni & (w > 0); L[q] = s[q] / w[q][:, None]; buoni |= q
    nn = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6); B = np.where(veri)[0]; o = B[np.argsort(p[B, 2])]; zo = p[o, 2]; resto = np.where(neri & ~buoni)[0]; fatti = 0
    for k in resto:
        v = o[np.searchsorted(zo, p[k, 2] - raggio):np.searchsorted(zo, p[k, 2] + raggio)]; v = v[nn[v] @ nn[k] > .7]; d = ((p[v] - p[k]) ** 2).sum(1); j = np.argsort(d)[:6]
        if len(j) and d[j[0]] < raggio ** 2: w = 1 / (d[j] + .02); L[k] = (L[v[j]] * w[:, None]).sum(0) / w.sum(); fatti += 1
    print('angoli neri', tutti, 'dalla loro faccia', tutti - len(resto), 'da vicino', fatti); return L
def terra(s, scala):
    """Luce del terreno: nella texture va solo quanta ce n'è, in grigio (compressa a colori farebbe macchie verdi e viola); la tinta, che dipende solo
    da ombra o sole, si rimette nel gioco. Restituisce immagine e tinte."""
    l = np.maximum((s @ LUMA), 1e-4); c = s / l[..., None]; m = lambda q: [round(float(v), 3) for v in c[q].mean(0)]
    return codifica(np.repeat(l[..., None], 3, -1), scala), dict(ombra=m((l > .1) & (l < .6)), sole=m(l > 2.5))
def schiarisci(L, forza=.5, neutro=.35):
    """l'ombra di una strada stretta vista dall'occhio, non dalla macchina fotografica: un po' più chiara e meno blu"""
    L = np.asarray(L, np.float32); l = np.maximum(L @ LUMA, 1e-5)[..., None]; w = np.exp(-l / .6); return (L * (1 - neutro * w) + l * neutro * w) * (1 + forza * w)
def codifica(a, scala):
    """luce lineare -> sRGB 8 bit con rumore sotto il mezzo livello, per non fare gradini"""
    a = np.clip(a / scala, 0, 1); s = np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055) * 255; r = np.random.default_rng(1).random(s.shape[:2]) - .5
    return np.clip(np.round(s + r[..., None] * .8), 0, 255).astype(np.uint8)
