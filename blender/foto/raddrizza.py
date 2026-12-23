"""Raddrizza facciate fotografate di sbieco.

Da due punti di fuga (orizzontali e verticali del muro) e dalla focale scritta nella foto si
ricava l'orientamento del muro rispetto alla macchina: la vista frontale esce in proporzioni
giuste; la scala in metri si fissa con una misura nota (di solito l'altezza di una porta).
"""
import cv2, numpy as np
from PIL import Image

def leggi(p):
    return cv2.imdecode(np.fromfile(p, np.uint8), cv2.IMREAD_COLOR)

def scrivi(p, im, q=92):
    cv2.imencode('.' + p.rsplit('.', 1)[1], im, [cv2.IMWRITE_JPEG_QUALITY, q] if p.endswith('jpg') else [])[1].tofile(p)

def focale_px(p, w, h, mm_sensore=22.3, lato=5184):
    """focale in pixel dell'immagine data (che può essere una riduzione): richiede la misura originale"""
    ex = Image.open(p).getexif().get_ifd(0x8769)
    return float(ex.get(0x920A, 0) or 0)

def _segmenti(img, x0, x1, H=1500):
    h, w = img.shape[:2]; k = H / h
    im = cv2.resize(img, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    L = np.asarray(cv2.createLineSegmentDetector(0).detect(g)[0]).reshape(-1, 4)
    d = L[:, 2:] - L[:, :2]; n = np.hypot(d[:, 0], d[:, 1])
    ok = n > 26
    if x0 is not None: ok &= (np.minimum(L[:, 0], L[:, 2]) >= x0 * k - 4) & (np.maximum(L[:, 0], L[:, 2]) <= x1 * k + 4)
    return L[ok], n[ok], k

def _ransac(L, n, valido, giri=5000, seed=0, thr=.006):
    d = L[:, 2:] - L[:, :2]; m = (L[:, :2] + L[:, 2:]) / 2; t = d / n[:, None]
    a = np.stack([t[:, 1], -t[:, 0], -(t[:, 1] * m[:, 0] - t[:, 0] * m[:, 1])], 1)
    rng = np.random.default_rng(seed); p = n / n.sum(); best = (0, None)
    for _ in range(giri):
        i, j = rng.choice(len(L), 2, p=p)
        v = np.cross(a[i], a[j])
        if abs(v[2]) < 1e-12: continue
        v = v[:2] / v[2]
        if not valido(v): continue
        r = v - m; e = np.abs(r[:, 0] * t[:, 1] - r[:, 1] * t[:, 0]) / np.hypot(r[:, 0], r[:, 1])
        s = (n * (e < thr)).sum()
        if s > best[0]: best = (s, v)
    v = best[1]
    if v is None: return None, 0
    for th in (thr, thr * .8, thr * .6):
        r = v - m; e = np.abs(r[:, 0] * t[:, 1] - r[:, 1] * t[:, 0]) / np.hypot(r[:, 0], r[:, 1]); ok = e < th
        sc = n[ok] / np.hypot(r[ok, 0], r[ok, 1])
        v = np.linalg.lstsq(a[ok, :2] * sc[:, None], -a[ok, 2] * sc, rcond=None)[0]
    return v, (n * ok).sum() / n.sum()

def fughe(img, x0=None, x1=None, vert=True):
    """Punti di fuga (orizzontale, verticale) in pixel dell'immagine; il verticale è None se le verticali sono già parallele."""
    L, n, k = _segmenti(img, x0, x1)
    h, w = img.shape[0] * k, img.shape[1] * k
    d = L[:, 2:] - L[:, :2]; ang = np.degrees(np.arctan2(np.abs(d[:, 1]), np.abs(d[:, 0])))
    o = (ang < 72) & (np.abs(d[:, 0]) > 12)
    vh, q = _ransac(L[o], n[o], lambda v: abs(v[0] - w / 2) > w * .35 and -.2 * h < v[1] < 1.4 * h)
    vv = None
    if vert:
        o = ang > 78
        # le verticali convergono verso l'alto (macchina inclinata in su) molto lontano dall'immagine
        vv, qv = _ransac(L[o], n[o], lambda v: v[1] < -.6 * h or v[1] > 1.6 * h, thr=.003)
        if vv is not None and abs(vv[1]) > 14 * h: vv = None
    return vh / k, (None if vv is None else vv / k), q

class Orto:
    """Omografia costruita sui due punti di fuga: orizzontali e verticali escono esatte per costruzione;
    la focale serve solo per il rapporto fra larghezza e altezza."""
    def __init__(self, img, f, vh, vv=None, c=None):
        h, w = img.shape[:2]
        lontano = vv is None or abs(vv[1]) > 6 * h
        self.img = img
        self.vh = np.array([vh[0], vh[1], 1.0])
        self.vv = np.array([0, 1.0, 0]) if vv is None else np.array([vv[0], vv[1], 1.0])
        # verticali già raddrizzate = macchina in piano: il centro ottico sta sull'orizzonte
        self.c = np.array(c if c is not None else (w / 2, vh[1] if lontano else h / 2), float)
        self.f = f; self.scala = 1.0
        self.origine(w / 2, h * .8)
    def origine(self, x, y):
        """il punto (x, y) dell'immagine diventa (0, 0): di solito lo spigolo in basso a sinistra"""
        O = np.array([x, y, 1.0]); K = np.array([[self.f, 0, self.c[0]], [0, self.f, self.c[1]], [0, 0, 1.0]]); Ki = np.linalg.inv(K)
        h1, h2, h3 = np.cross(self.vv, O), np.cross(self.vh, O), np.cross(self.vh, self.vv)
        h3 = h3 / (h3 @ O)
        Dh, Dv, P0 = Ki @ self.vh, Ki @ self.vv, Ki @ O
        Dh /= np.linalg.norm(Dh); Dv /= np.linalg.norm(Dv)
        if (K @ (P0 + .01 * Dh))[0] / (K @ (P0 + .01 * Dh))[2] < x: Dh = -Dh   # u verso destra
        if (K @ (P0 + .01 * Dv))[1] / (K @ (P0 + .01 * Dv))[2] > y: Dv = -Dv   # v verso l'alto
        for r, D in ((h1, Dh), (h2, Dv)):
            q = K @ (P0 + .01 * D); r /= (r @ q) / (h3 @ q) / .01
        self.H = np.stack([h1, h2, h3]); self.Hi = np.linalg.inv(self.H)
        self.K, self.P0, self.Dh, self.Dv = K, P0, Dh, Dv; self.Dn = np.cross(Dh, Dv)
        return self
    def proietta(self, u, v, d):
        """punto (u, v) della facciata portato fuori dal muro di d metri -> pixel della foto"""
        u, v, d = (np.asarray(q, float)[..., None] / self.scala for q in (u, v, d))
        q = (self.P0 + u * self.Dh + v * self.Dv + d * self.Dn) @ self.K.T
        return q[..., 0] / q[..., 2], q[..., 1] / q[..., 2]
    def piano(self, f, W, H):
        """campiona una superficie qualunque: f(s, t) -> (u, v, d) con s, t in 0..1 (t = 0 in alto)"""
        s, t = np.meshgrid((np.arange(W * 2) + .5) / (W * 2), (np.arange(H * 2) + .5) / (H * 2)); X, Y = self.proietta(*f(s, t))
        o = cv2.remap(self.img, X.astype(np.float32), Y.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=(255, 0, 255))
        return cv2.resize(o, (W, H), interpolation=cv2.INTER_AREA)
    def occhio(self, x, y):
        """altezza dell'orizzonte sopra il punto (x, y), in unità non scalate"""
        return self._raw(x, self.vh[1] + (self.vh[1] - y) * 0)[1] - self._raw(x, y)[1]
    def _raw(self, x, y):
        p = np.stack([np.asarray(x, float), np.asarray(y, float), np.ones_like(np.asarray(x, float))], -1) @ self.H.T
        return p[..., 0] / p[..., 2], p[..., 1] / p[..., 2]
    def uv(self, x, y):
        a, b = self._raw(x, y); return a * self.scala, b * self.scala
    def xy(self, u, v):
        u = np.asarray(u, float) / self.scala
        p = np.stack([u, np.broadcast_to(np.asarray(v, float) / self.scala, u.shape), np.ones_like(u)], -1) @ self.Hi.T
        return p[..., 0] / p[..., 2], p[..., 1] / p[..., 2]
    def taglia(self, u0, u1, v0, v1, ppm, ss=2):
        W, H = int(round((u1 - u0) * ppm)), int(round((v1 - v0) * ppm))
        U, V = np.meshgrid(u0 + (np.arange(W * ss) + .5) / (ppm * ss), v1 - (np.arange(H * ss) + .5) / (ppm * ss))
        X, Y = self.xy(U, V)
        out = cv2.remap(self.img, X.astype(np.float32), Y.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=(255, 0, 255))
        return cv2.resize(out, (W, H), interpolation=cv2.INTER_AREA)

def griglia(im, u0, v1, ppm, passo=1):
    im = im.copy(); h, w = im.shape[:2]
    for k in np.arange(np.ceil(u0 / passo) * passo, u0 + w / ppm + 1e-6, passo):
        x = int(round((k - u0) * ppm)); forte = abs(k / 5 - round(k / 5)) < 1e-6
        cv2.line(im, (x, 0), (x, h), (255, 0, 255) if forte else (255, 160, 60), 1)
        cv2.putText(im, f'{k:g}', (x + 2, 12), cv2.FONT_HERSHEY_SIMPLEX, .42, (0, 0, 255), 1)
    for k in np.arange(np.floor(v1 / passo) * passo, v1 - h / ppm - 1e-6, -passo):
        y = int(round((v1 - k) * ppm)); forte = abs(k / 5 - round(k / 5)) < 1e-6
        cv2.line(im, (0, y), (w, y), (255, 0, 255) if forte else (255, 160, 60), 1)
        cv2.putText(im, f'{k:g}', (2, y - 2), cv2.FONT_HERSHEY_SIMPLEX, .42, (0, 0, 255), 1)
    return im
