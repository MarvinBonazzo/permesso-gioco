"""La campata del piazzale degli Uffizi: da una foto quasi frontale a una tessera che si ripete ogni 11 m.
La foto ha un filo di distorsione a barile: due polinomi raddrizzano le cornici e fanno combaciare i due pilastri.
Quote della foto: v = 0 sotto la trabeazione della loggia. python blender/foto/uffizi_orto.py controllo"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from raddrizza import *
FOTO = '.cache/foto/Façana_de_les_porxades_dels_Uffizi_de_Florència.jpg'
PASSO = 11.0; ASSE = -.08                      # distanza fra gli assi dei pilastri, asse del pilastro di sinistra
K = 3570 / 1500; pt = lambda x, y: (x * K, y * K)

def piano():
    o = Orto(leggi(FOTO), 32 / 36 * 3570, np.array([-50526.555, 1929.7765]), np.array([1758.9656, -4404.984])).origine(*pt(268, 1040))
    a, b = o.uv(*pt(268, 1040)), o.uv(*pt(1222, 1040)); o.scala = PASSO / float(b[0] - a[0]); return o

def _basi(u, v):
    """correzioni ammesse: in u solo una scala che cambia con la quota, in v solo ciò che piega o inclina le cornici (niente schiacciamenti)"""
    a = np.asarray(u, float) - ASSE; w = (np.asarray(v, float) - 7.5) / 8; x = (np.asarray(u, float) - 5.5) / 6
    return np.stack([a, a * w, a * w * w], -1), np.stack([x, x * x, x * w, x * x * w, x * w * w, x * x * w * w], -1)

def _fit(A, B, reg=.02, giri=6):
    A, B = np.array(A), np.array(B); ok = np.ones(len(B), bool)
    for _ in range(giri):
        n = A.shape[1]; c = np.linalg.lstsq(np.vstack([A[ok], np.eye(n) * reg]), np.concatenate([B[ok], np.zeros(n)]), rcond=None)[0]; r = np.abs(A @ c - B); ok = r <= max(np.quantile(r, .75), .015)
    return c, float(np.sqrt((r[ok] ** 2).mean()))

def correzione(o, ppm=60):
    """coefficienti (10, 2) tali che (u, v) vero = (u, v) foto + _mono @ c"""
    u0, v1 = -1.6, 17.0; im = cv2.GaussianBlur(cv2.cvtColor(o.taglia(u0, 13.6, -1.0, v1, ppm), cv2.COLOR_BGR2GRAY), (0, 0), 1.2).astype(np.float32)
    X = lambda u: int(round((u - u0) * ppm)); Y = lambda v: int(round((v1 - v) * ppm))
    A, B = [], []; n = 0; righe = [(1.8, -1), (5.32, 0), (5.02, 0), (11.35, 0), (11.05, 0), (12.9, 0), (13.15, 0)]; R = []
    gy = cv2.Sobel(im, cv2.CV_32F, 0, 1, ksize=3)
    for i, (v, _) in enumerate(righe):
        P = []; prev = None
        for u in np.arange(1.35, 9.6, .22):
            w = np.abs(gy[Y(v) - 14:Y(v) + 15, X(u) - 8:X(u) + 9].mean(1)); P.append((u, v - (float(np.argmax(w)) - 14) / ppm))
        P = np.array(P); q = np.polyfit(P[:, 0], P[:, 1], 2)
        for _ in range(8): r = np.abs(P[:, 1] - np.polyval(q, P[:, 0])); ok = r <= max(np.quantile(r, .7), .012); q = np.polyfit(P[ok, 0], P[ok, 1], 2)
        R.append((v, q, r[ok].max(), np.polyval(q, [1.4, 5.5, 9.5])))
    C = []
    g = cv2.magnitude(cv2.Sobel(im, cv2.CV_32F, 1, 0), gy)
    for v in np.arange(.2, 15.4, .8):
        a = g[Y(v + .75):Y(v - .75), X(ASSE - 1.05):X(ASSE + 1.05)]; m = 26; z = g[Y(v + .75) - m:Y(v - .75) + m, X(ASSE + PASSO - 1.05) - m:X(ASSE + PASSO + 1.05) + m]
        if min(a.shape) < 10 or z.shape[0] < a.shape[0]: continue
        s = cv2.matchTemplate(z, a, cv2.TM_CCOEFF_NORMED); _, q, _, (x, y) = cv2.minMaxLoc(s); C.append((v, (x - m) / ppm, -(y - m) / ppm, q))
    C = np.array(C)
    # sistema: cornici orizzontali (la quota giusta è quella al centro), pilastri a distanza PASSO e alla stessa quota
    Av, Bv, Au, Bu = [], [], [], []
    for v, q, e, _ in R:
        if e > .06: continue
        z = np.polyval(q, 5.5)
        for u in np.arange(1.4, 9.6, .8): vv = np.polyval(q, u); Av.append(_basi(u, vv)[1]); Bv.append(z - vv)
    for v, dx, dy, q in C:
        if q < .4: continue
        (a, b), (a2, b2) = _basi(ASSE + PASSO + dx, v + dy), _basi(ASSE, v); Au.append(a); Bu.append(-dx); Av.append(b - b2); Bv.append(-dy)
    (cu, eu), (cv, ev) = _fit(Au, Bu), _fit(Av, Bv); print('scarti medi u, v (m):', round(eu, 3), round(ev, 3)); return (cu, cv), R, C

_o = _c = None
def taglia(u0, u1, v0, v1, ppm, ss=2):
    global _o, _c
    if _o is None: _o = piano(); _c = correzione(_o)[0]
    W, H = int(round((u1 - u0) * ppm)), int(round((v1 - v0) * ppm)); U, V = np.meshgrid(u0 + (np.arange(W * ss) + .5) / (ppm * ss), v1 - (np.arange(H * ss) + .5) / (ppm * ss))
    u, v = U.copy(), V.copy()
    for _ in range(4): a, b = _basi(u, v); u, v = U - a @ _c[0], V - b @ _c[1]        # inverte la correzione
    X, Y = _o.xy(u, v); return cv2.resize(cv2.remap(_o.img, X.astype(np.float32), Y.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE), (W, H), interpolation=cv2.INTER_AREA)

if __name__ == '__main__':
    o = piano(); c, R, C = correzione(o)
    for v, q, e, z in R: print('riga', v, 'err', round(e, 3), np.round(z, 3))
    print('correzioni ai bordi', [[round(float(b @ k), 2) for b, k in zip(_basi(u, v), c)] for u in (0, 5.5, 11) for v in (0, 8, 15)])
    t = taglia(ASSE, ASSE + PASSO, -1.0, 17.4, 60); d = np.hstack([t, t]); os.makedirs('shots/orto', exist_ok=True)
    scrivi('shots/orto/uffizi2.jpg', griglia(d, ASSE, 17.4, 60))
