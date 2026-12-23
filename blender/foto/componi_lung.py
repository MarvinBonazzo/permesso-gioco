"""Facciate del Lungarno: dalle foto raddrizzate alle texture pulite (stessa scuola di componi.py).
python blender/foto/componi_lung.py [chiavi...]  ->  .cache/tex/f_<chiave>.png + facciate.json"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import componi as C
from componi import *
from rilievi_lung import RL
import lung_orto as LO
C.R.update(RL); _servi = C.orto

class Quadro:
    """piano raddrizzato da quattro punti: (0,0) (W,0) (W,H) (0,H) in metri"""
    def __init__(s, img, px, W, H): s.img = img; s.M = cv2.getPerspectiveTransform(np.float32([(0, 0), (W, 0), (W, H), (0, H)]), np.float32(px))
    def xy(s, u, v): q = np.stack([u, v, np.ones_like(u)], -1) @ s.M.T; return q[..., 0] / q[..., 2], q[..., 1] / q[..., 2]
    def taglia(s, u0, u1, v0, v1, ppm, ss=2):
        W, H = int(round((u1 - u0) * ppm)), int(round((v1 - v0) * ppm)); U, V = np.meshgrid(u0 + (np.arange(W * ss) + .5) / (ppm * ss), v1 - (np.arange(H * ss) + .5) / (ppm * ss)); X, Y = s.xy(U, V)
        return cv2.resize(cv2.remap(s.img, X.astype(np.float32), Y.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE), (W, H), interpolation=cv2.INTER_AREA)

def orto(k):
    if k == 'uffe': o = LO.orto('uff50'); p = [tuple(float(z) for z in o.xy(np.float64(u), np.float64(v))) for u, v in ((36.98, .45), (44.86, .45), (43.86, 22.4), (36.62, 22.4))]; return Quadro(o.img, p, 8.2, 22.0)
    if k == 'corr': return Quadro(leggi('.cache/foto/Firenze_Florence_Lungarno_degli_Archibugieri_View_West_on_Ponte_Vecchi.jpg'), [(2126, 1342), (2912, 1349), (2912, 341), (2126, 397)], 9.2, 11.2)
    return LO.orto(k) if k in LO.V else _servi(k)
C.orto = orto

def giu(t, u0, u1, v0, v1, da, h=None):
    """prolunga verso il basso: (u0..u1, v0..v1) riempito con lo specchio di ciò che sta sopra `da`"""
    h = h or v1 - v0; p = t.prendi((u0, da, u1, da + h))[::-1]; t.posa(p, (u0, v0, u1, v1), 0)

def spegni(im, k):
    """i vetri che riflettono un cielo troppo blu tornano grigio-azzurri"""
    h = cv2.cvtColor(np.clip(im, 0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32); m = np.clip(1 - np.abs(h[..., 0] - 110) / 16, 0, 1) * np.clip((h[..., 1] - 70) / 60, 0, 1); m = cv2.GaussianBlur(m, (0, 0), 1.2)[..., None]
    g = im.mean(-1, keepdims=True); return im + (g * np.array([1.10, 1.0, .93]) * .82 - im) * m * k

def ritocca(t):
    k = t.k; c = t.clona; f = t.fuso; P = dict(poisson=False)
    if k == 'uff':
        c((0, -.1, 1.68, 6.15), 30.78, -.1, da='uff65', flip=True, w=1.66, sfuma=3); c((0, 6.1, 2.25, 6.6), 6.0 - .02, 6.1, flip=False, w=2.2, sfuma=6)
        for a, b in ((0, 1.7), (6.55, 8.7)): giu(t, a, b, -.6, .02, .04)
        c((1.68, -.6, 6.55, .3), 8.7, 1.0, w=.4, sfuma=0)
    if k == 'uffe':
        t.intonaco((2.25, .02, 3.9, 2.9), (.45, 7.6, 1.2, 9.2), **P, sfuma=8, rif=(3.7, 1.2, 4.6, 2.6)); t.intonaco((3.5, .0, 4.98, .95), (3.4, 4.2, 4.5, 5.2), **P, sfuma=6, rif=(3.6, 1.2, 4.6, 2.4)); t.intonaco((.05, .0, .98, 1.6), (3.4, 4.2, 4.5, 5.2), **P, sfuma=6, rif=(3.6, 1.2, 4.6, 2.4)); t.intonaco((6.55, 0, 7.6, 1.6), (3.4, 4.2, 4.5, 5.2), **P, sfuma=6, rif=(3.6, 1.2, 4.6, 2.4))
        c((5.2, 0, 6.35, .5), 5.2, .5, sfuma=4); c((7.7, 0, 8.2, 22), 7.2, sfuma=6)
    if k == 'cas_s':
        # l'arco col lampione davanti diventa come quello accanto, ma resta il portone aperto
        port = t.prendi((7.98, .2, 9.36, 1.12)).copy()
        c((9.5, .12, 11.5, 1.4), 5.12, .12, w=1.75, flip=True); c((6.35, .1, 10.0, 5.66), 10.95, .1, w=3.65); c((.0, .2, 2.25, 1.3), 5.12, .2, w=1.75, flip=True)
        c((18.6, .15, 20.66, 1.4), 5.12, .15, w=1.75); c((23.48, .15, 25.75, 1.4), 5.12, .15, w=1.75); c((14.3, .15, 16.15, 1.4), 5.12, .15, w=1.75, flip=True)
        for i, (a, b) in enumerate(((0, 2.32), (5.02, 6.98), (9.6, 11.55), (14.25, 16.2), (18.55, 20.68), (23.42, 25.75))): x = (5.12, 9.75, 14.4)[i % 3]; c((a, -.75, b, .28), x, (.22, .3, .25)[i % 3], h=1.02, w=1.72, flip=i % 2 == 1, sfuma=0)
        for x0, x1 in arc_s: c((x0, -.75, x1, 1.14), 2.55, .36, w=1.95, h=.76, sfuma=0, flip=x0 > 10)
        t.posa(port, (7.95, -.75, 9.38, 1.13), 0); c((18.82, 2.7, 20.95, 5.75), 5.0, 2.7, sfuma=9); c((24.4, 3.3, 25.5, 3.95), 23.55, 4.6, sfuma=6)
    if k == 'cas_e':
        f((4.85, 7.72, 7.0, 14.3), 10.3, 7.72); f((9.5, .55, 11.8, 4.9), 19.82, .55); f((22.3, .5, 25.75, 3.75), 2.15, .72, h=3.0) if False else c((22.35, .7, 25.7, 3.75), 2.2, .7, sfuma=9); f((25.7, .5, 27.9, 3.6), 20.2, .5, w=2.1); f((.1, 4.2, 1.2, 5.45), 1.15, 4.9, w=.85, h=.9)
        f((14.98, -.2, 16.6, 1.3), 20.3, .6, h=1.5); f((.1, .3, 1.9, 1.6), 20.3, .5, w=1.8)
        fonti = [(5.3, 6.85, .62), (20.35, 22.2, .3), (16.1, 17.0, .4), (20.3, 22.2, .75)]; x = 0.; i = 0
        c((0, -1.0, 27.95, .45), 5.3, .62, w=1.5, h=1.4, sfuma=0)
        while 27.95 - x > .15:       # zoccolo di bugne al posto delle auto: una mano piena, poi le pietre vere sfumate fra loro
            a, b, v = fonti[i % 4]; w = min(b - a, 27.95 - x); c((x, -1.0, x + w, .6), a, v, h=1.6, w=w, flip=i % 3 == 1, sfuma=0 if i == 0 else 6); x += w - .12; i += 1
        c((12.0, -1.0, 14.98, .5), 12.0, .62, h=1.45, sfuma=3)
        for a, b in ((2.65, 4.55), (7.4, 9.42), (17.62, 19.72), (22.83, 24.85)): c((a - .5, .45, b + .5, .9), 2.25, .52, w=.75, h=.34, sfuma=3)
    if k == 's35a':
        c((0, .0, 1.5, 1.75), 0, 2.06, h=1.75, sfuma=5); c((1.4, .72, 4.45, 2.05), 15.55, .72, w=3.0); c((5.0, .3, 7.95, 5.5), 15.5, .3, w=2.95, sfuma=6); c((4.3, .7, 5.1, 2.6), 14.85, .7, w=.75); c((7.7, .7, 8.5, 2.7), 14.85, .7, w=.75, flip=True)
        c((12.86, 1.95, 14.3, 2.55), 2.24, 1.95, w=1.44, sfuma=4); c((14.2, 1.7, 15.0, 2.75), 17.7, 1.7, w=.8, sfuma=5); c((11.68, 1.7, 12.9, 2.6), 15.18, 1.7, w=1.22, sfuma=5); c((11.68, .72, 15.0, 2.0), 15.18, .72, w=3.3, sfuma=5)
        for y in (.0, .75, 1.55): c((9.18, y, 11.06, y + .85), 9.18, 2.93, h=.85, sfuma=0)
        c((9.2, 2.4, 9.98, 2.95), 10.12, 2.4, w=.78, flip=True, sfuma=3)
        for y in (.0, 1.0): c((8.42, y, 9.19, y + 1.25), 8.42, 2.5, h=1.1, sfuma=0); c((11.05, y, 11.72, y + 1.35), 11.05, 2.6, h=1.2, sfuma=0)
        for a, b in ((0, 3.9), (3.8, 8.4), (11.7, 15.2)): c((a, .15, b, .78), 15.2, .15, w=min(3.6, b - a), sfuma=6)
        t.intonaco((18.3, .85, 19.02, 5.5), (18.2, 5.5, 18.9, 6.15), **P, sfuma=5, rif=(18.05, 2.6, 18.35, 4.2)); c((19.0, 4.85, 19.4, 5.4), 19.0, 5.6, h=.5, sfuma=4)
    if k == 's25a':
        c((0, 13.75, 5.2, 16.02), 9.85, 13.75, flip=True, sfuma=0); c((1.0, 13.62, 5.2, 16.02), 9.85, 13.62, w=4.2, flip=True, sfuma=10); c((0, 13.3, 1.08, 15.32), 0, 8.4, w=1.08, sfuma=8); c((1.1, 13.4, 1.5, 15.3), 1.1, 12.1, h=1.5, sfuma=4); c((0, 15.28, 1.4, 16.0), 2.2 + 3.4, 15.28, sfuma=6)
        for x in (3.95, 7.5, 11.0): c((x, .28, min(15.05, x + 3.62), 1.93), .62, .33, h=1.6, w=min(3.62, 15.05 - x), sfuma=6)
        for a in np.arange(0, 15.05, 1.3): giu(t, a, min(15.05, a + 1.32), -.5, .42, .4, h=.26)
        c((14.42, -.5, 15.05, 2.6), 0, 7.6, h=2.4, flip=True, sfuma=5)
        t.intonaco((7.72, 1.95, 8.42, 3.45), (7.0, 2.2, 7.7, 3.4), **P, sfuma=4); t.intonaco((7.15, 5.28, 7.98, 5.85), (7.0, 4.6, 7.8, 5.2), **P, sfuma=5); c((3.7, 5.95, 4.95, 8.15), 3.12, 5.95, w=.6, sfuma=5)
    if k == 'cor':
        c((14.95, .3, 16.15, 3.2), .0, 3.6, w=1.2, h=2.9, flip=True, sfuma=5); c((0, .1, 1.4, 2.15), .0, 5.3, w=1.4, h=2.05, sfuma=6)
        t.intonaco((3.45, .3, 4.28, .98), (3.5, 2.5, 4.2, 2.95), **P, sfuma=5, rif=(3.5, 1.0, 4.0, 1.4)); t.intonaco((9.22, .3, 10.12, .98), (9.3, 2.5, 10.1, 2.95), **P, sfuma=5, rif=(9.3, 1.0, 10.1, 1.5))
        c((10.85, .6, 11.6, .86), 10.85, .92, h=.26, sfuma=5); c((13.25, .6, 13.95, .86), 13.25, .92, h=.26, sfuma=5); c((13.72, .25, 14.12, .74), 13.3, .25, w=.36, sfuma=4)
        for a in np.arange(0, 16.15, .8): giu(t, a, min(16.15, a + .82), -.72, .36, .36, h=.5)
        def scuro(x0, y0, x1, y1):
            a, b, q, w = t.px(x0, y0, x1, y1); t.im[b:w, a:q] = np.array([26, 24, 22.]) + np.linspace(14, 0, w - b)[:, None, None]
        for x, y in [(2.25, 3.2), (4.54, 5.48)]: c((x, -.72, y, .42), x, .32, h=.32, sfuma=3)
        for x, y in [(7.36, 8.94), (10.76, 11.64), (13.17, 14.07)]: scuro(x, -.72, y, .58 if x > 8 else 1.42)
        t.sfoca(7.4, 1.35, 8.95, 2.0, r=30)
    if k == 'nob':
        for x0, x1 in ((.98, 3.0), (4.32, 6.25), (7.62, 9.6), (11.05, 13.0)): c((x0 + .06, 2.98, x1 - .06, 3.38), x0 + .06, 3.42, h=.38, sfuma=4)
        c((7.7, .98, 9.55, 1.42), 7.7, 1.45, h=.3, sfuma=5)
        c((3.95, .3, 6.62, 4.32), 7.27, .35, w=2.67, h=3.95, sfuma=6); c((10.72, .3, 13.4, 2.6), 7.3, .35, w=2.68, h=2.25, sfuma=6); c((.62, .3, 3.32, 2.62), 7.27, .35, w=2.7, h=2.25, flip=True, sfuma=6)
        c((13.35, .3, 15.45, 1.9), 13.35, 1.9, h=1.6, sfuma=6); c((3.3, -.3, 4.0, 2.5), 3.3, 2.5, h=1.6, sfuma=6); c((6.6, -.3, 7.35, 2.3), 6.62, 2.35, h=1.8, w=.6, sfuma=6); c((9.95, -.3, 10.8, 2.7), 9.95, 4.3, h=1.2, sfuma=6); c((.05, 19.4, .55, 21.7), 3.2, 19.4, w=.45, sfuma=5); [t.sfoca(x0 + .08, -.2, x1 - .08, .95, r=6) for x0, x1 in ((.98, 3.0), (4.32, 6.25), (7.62, 9.6), (11.05, 13.0))]
        for a, b in ((.05, 3.4), (3.4, 7.3), (7.3, 10.8), (10.8, 13.4), (13.4, 15.45)): giu(t, a, b, -.3, .42, .42, h=.3)
    if k == 'corr':
        t.intonaco((0, 0, .72, 4.9), (3.0, 2.2, 3.5, 4.4), **P, sfuma=4, rif=(.3, 3.4, 2.6, 4.6)); t.intonaco((2.75, 0, 3.75, 2.2), (.6, 3.2, 2.8, 4.5), **P, sfuma=8); t.intonaco((.55, 0, 3.0, .05), (.6, 3.2, 2.8, 4.5), **P, sfuma=3)
        c((6.3, 4.9, 9.2, 7.75), 3.38, 4.9, w=2.9, flip=True, sfuma=5); t.intonaco((8.78, 0, 9.2, 5.3), (3.0, 2.2, 3.5, 4.4), **P, sfuma=3); c((8.9, 7.7, 9.2, 11.2), 8.4, 7.7, sfuma=4)
        g = t.im.mean(-1, keepdims=True); t.im = g + (t.im - g) * .62
    t.im = spegni(t.im, .85)
arc_s = [(2.32, 5.02), (6.98, 9.6), (11.55, 14.25), (16.2, 18.55), (20.68, 23.42)]

def fai(k):
    t = Tela(k); ritocca(t); im, col = pareggia(t); scrivi(f'{OUT}/f_{k}.png', im); return k, dict(u=[t.u0, t.u1], h=t.h, w=t.W, hpx=t.H, muro=col)

if __name__ == '__main__':
    ks = sys.argv[1:] or list(RL); f = f'{OUT}/facciate.json'; d = json.load(open(f))
    with ProcessPoolExecutor(5) as ex:
        for k, v in ex.map(fai, ks): d[k] = v
    json.dump(d, open(f, 'w'), indent=1); print({k: (d[k]['w'], d[k]['hpx'], d[k]['muro']) for k in ks})
