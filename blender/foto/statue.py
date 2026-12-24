"""Ritaglia le statue dalle foto (GrabCut dentro un riquadro) e ne ricava sagome a poligoni: nel gioco non servono trasparenze.
Uso: ritaglia(foto, riquadro, alt, ...) -> (immagine con i bordi allargati, contorni in metri con y = 0 ai piedi)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from raddrizza import *

def maschera(im, riq, dentro=(), fuori=(), giri=6, sfondo=None, lato=700):
    """riq = (x0, y0, x1, y1) in frazioni dell'immagine; dentro/fuori = rettangoli certi, stesse unità; sfondo = funzione(bgr) -> bool dei pixel certamente di sfondo"""
    h, w = im.shape[:2]; k = lato / max(h, w); s = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); H, W = s.shape[:2]
    m = np.full((H, W), cv2.GC_BGD, np.uint8); R = lambda q: (slice(int(q[1] * H), max(int(q[1] * H) + 1, int(q[3] * H))), slice(int(q[0] * W), max(int(q[0] * W) + 1, int(q[2] * W))))
    m[R(riq)] = cv2.GC_PR_FGD
    for q in dentro: m[R(q)] = cv2.GC_FGD
    for q in fuori: m[R(q)] = cv2.GC_BGD
    if sfondo is not None: m[sfondo(s) & (m != cv2.GC_FGD)] = cv2.GC_BGD
    a, b = np.zeros((1, 65)), np.zeros((1, 65)); cv2.grabCut(s, m, None, a, b, giri, cv2.GC_INIT_WITH_MASK); f = ((m == 1) | (m == 3)).astype(np.uint8)
    f = cv2.morphologyEx(f, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); f = cv2.morphologyEx(f, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)); n, l, st, _ = cv2.connectedComponentsWithStats(f)
    if n > 1: g = 1 + int(np.argmax(st[1:, 4])); f = np.isin(l, [i for i in range(1, n) if st[i, 4] > st[g, 4] * .03]).astype(np.uint8)
    f = (cv2.GaussianBlur(cv2.resize(f.astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC), (0, 0), 1.2 / k) > .5).astype(np.uint8); return f

def allarga(im, f, r=14):
    """i colori della statua escono dai bordi: niente aloni scuri nelle mipmap"""
    f = cv2.erode(f, np.ones((3, 3), np.uint8), iterations=2); a = im.astype(np.float32) * f[..., None]; w = f.astype(np.float32); o = a.copy(); p = w.copy()
    for _ in range(r):
        a = cv2.blur(o, (5, 5)); q = cv2.blur(p, (5, 5)); n = (p == 0) & (q > 1e-4); o[n] = a[n] / q[n][:, None]; p[n] = 1
    med = (im[f > 0]).mean(0); o[p == 0] = med; return np.clip(o, 0, 255).astype(np.uint8)

def contorni(f, eps):
    """contorno esterno e buchi, semplificati: lista di (N, 2) in pixel; il primo è l'esterno"""
    c, g = cv2.findContours(f, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); out = []
    for q, h in zip(c, g[0]):
        if cv2.contourArea(q) < f.size * (.0008 if h[3] < 0 else .0012): continue
        out.append((h[3] < 0, cv2.approxPolyDP(q, eps, True)[:, 0].astype(float)))
    return out
