"""Facciate del piazzale degli Uffizi e di piazza della Signoria: dalle foto raddrizzate alle texture pulite (stessa scuola di componi.py).
python blender/foto/componi_uff.py [chiavi...]  ->  .cache/tex/f_<chiave>.png + facciate.json"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import componi as C
from componi import *
from componi_lung import spegni
from rilievi_uff import RL
import uff_orto as UQ
C.R.update(RL); C.orto = UQ.orto

def colore(p, da, a):
    """porta i colori del pezzo p dalla statistica `da` a quella `a` (media e contrasto per canale)"""
    d, q = da.reshape(-1, 3).astype(np.float32), a.reshape(-1, 3).astype(np.float32); return np.clip((p - d.mean(0)) * (q.std(0) / (d.std(0) + 1e-3)) + q.mean(0), 0, 255)

def ritocca(t):
    k = t.k; c = t.clona
    if k == 'uffizi':
        # via i fari, i cavi e le macchie di sole di quel giorno
        c((0, 1.87, .55, 2.36), 10.45, 1.87, flip=True, sfuma=4); t.togli(1.16, 1.9, 1.34, 5.3, r=3); t.togli(1.1, .0, 1.32, 1.46, r=3); c((10.1, 5.4, 10.55, 5.95), .45, 5.4, flip=True, sfuma=4)
        for x0, x1, s in ((.84, 1.27, .84), (3.4, 3.62, 3.4), (4.24, 4.52, 4.24), (6.77, 6.94, 6.77), (7.49, 7.78, 7.49), (9.96, 10.18, 9.96)):
            c((x0, 6.2, x1, 7.9), s, 7.75, h=1.45, sfuma=6)
        c((0, 5.9, .26, 8.2), 0, 8.1, h=2.1, sfuma=6); c((10.74, 5.9, 11, 8.2), 10.74, 8.1, h=2.1, sfuma=6)
        t.im = spegni(t.im, .9)
    if k == 'pv':
        P = (21.0, 1.75)                                    # muro pulito: u 21-31.6, v 1.7-6.4
        c((17.0, 11.78, 23.3, 18.25), 27.55, 11.9, w=5.9, flip=True, sfuma=9); c((16.9, 9.6, 23.9, 11.52), 24.6, 9.6, sfuma=7); c((22.2, 11.78, 24.9, 16.5), 28.2, 12.6, sfuma=10)
        for i, (x0, x1) in enumerate(((-.2, 4.6), (5.2, 7.7), (11.7, 13.9), (30.3, 34.6), (37.6, 45.1))): c((x0, 1.4, x1, 4.6 + .5 * (i % 2)), P[0] + (1.1 * i) % 4, 1.75, sfuma=9, flip=i % 2 == 1)
        c((40.9, 4.4, 45.1, 9.7), 28.72, 5.9 - .1, w=2.95, h=3.9, sfuma=10); c((38.0, 3.4, 39.9, 6.8), 29.0, 3.4, sfuma=8); c((41.05, 4.6, 45.1, 7.4), 21.2, 3.2, h=2.8, sfuma=12)
        for i, x in enumerate(np.arange(-1.3, 46, 9.6)): c((x, -.05, min(46.2, x + 9.9), 1.95), 21.3, 1.72, w=min(46.2, x + 9.9) - x, flip=i % 2 == 1, sfuma=0 if i == 0 else 9)
        for i, x in enumerate(np.arange(-1.3, 46, 9.6)): t.sfoca(x, 1.86, min(46.2, x + 9.9), 1.95, r=1.2)
        # il portale viene dall'altra foto, dove non ha statue davanti; il vano resta buio
        o = UQ.orto('pv85'); rif = o.taglia(26, 31, 9.0, 11.2, 43); q = o.taglia(33.2, 38.95, 4.0, 7.0, 43).astype(np.float32); q = colore(q, rif, t.prendi((26, 9.0, 31, 11.2))); t.posa(q, (33.2, 4.0, 38.95, 7.0), 7)
        c((33.0, 3.9, 34.35, 5.75), 29.2, 3.4, sfuma=7); c((37.9, 3.9, 39.0, 5.75), 30.1, 2.6, sfuma=7); c((11.6, 4.5, 13.0, 5.9), 21.6, 4.2, sfuma=8); c((18.6, 1.6, 21.2, 3.6), 24.2, 3.2, sfuma=9)
        x0, y0, x1, y1 = t.px(34.4, 0, 37.75, 5.6); w, h = x1 - x0, y1 - y0; m = np.zeros((h, w), np.float32); cv2.ellipse(m, (w // 2, w // 2), (w // 2, w // 2), 0, 180, 360, 1, -1); m[w // 2:] = 1
        z = t.im[y0:y1, x0:x1]; buio = np.array([16, 20, 27.]) + np.linspace(0, 16, h)[:, None, None]; t.im[y0:y1, x0:x1] = z + (buio - z) * cv2.GaussianBlur(m, (0, 0), 1.0)[..., None]
        t.im = spegni(t.im, .7); g = t.im.mean(-1, keepdims=True); t.im = g + (t.im - g) * .84; x0, y0, x1, y1 = t.px(-1.3, 29.3, 46.2, 44.2); t.im[y0:y1] *= np.linspace(.93, .82, y1 - y0)[:, None, None]      # il ballatoio, in pieno sole nella foto, torna come il muro

def archi_bui(t, centri, r, v0, v1, legno=()):
    """il vano degli archi: vetrina in ombra, più chiara in basso, con un filo di telaio"""
    for c in centri:
        x0, y0, x1, y1 = t.px(c - r, v0, c + r, v1); w, h = x1 - x0, y1 - y0; m = np.zeros((h, w), np.float32); cv2.ellipse(m, (w // 2, w // 2), (w // 2, w // 2), 0, 180, 360, 1, -1); m[w // 2:] = 1
        g = np.array([34, 38, 44.]) + np.linspace(-8, 26, h)[:, None, None] * np.array([.8, .95, 1.1]); g = np.repeat(g, w, 1); g[:, w // 2 - 1:w // 2 + 2] = (26, 30, 36); g[w // 2 - 1:w // 2 + 2] = (26, 30, 36); g[int(h * .8):] = (40, 48, 58)
        z = t.im[y0:y1, x0:x1]; t.im[y0:y1, x0:x1] = z + (g - z) * cv2.GaussianBlur(m, (0, 0), .8)[..., None]

_ritocca = ritocca
def ritocca(t):
    k = t.k; c = t.clona; _ritocca(t)
    if k == 'gen':
        c((16.0, 15.4, 21.9, 17.25), 9.0, 15.4, w=5.9, sfuma=8)                                       # via l'insegna vera
        c((31.9, .3, 33.75, 2.0), 24.5, .3, w=1.35, sfuma=6); c((20.2, 2.0, 21.4, 3.2), 21.3, 3.4, h=1.2, sfuma=5)
        c((0, 0, 17.35, 6.6), 20.45, 0, w=17.35, flip=True, sfuma=7); c((-.0, 5.6, 1.2, 6.9), .1, 7.2, w=1.2, sfuma=6); c((36.3, 5.6, 37.88, 6.9), 36.2, 7.2, sfuma=6)
        archi_bui(t, [q for q in (2.96, 6.83, 10.7, 14.54, 23.3, 27.2, 31.0, 34.8)], 1.08, .1, 5.6); t.im = spegni(t.im, .8)
    if k == 'case':
        # insegne e vetrate dei dehors: restano le tende, spariscono i nomi
        t.sfoca(.7, 2.4, 3.5, 3.65, r=16); t.sfoca(14.6, 2.7, 18.0, 3.9, r=14); t.sfoca(18.2, 2.2, 19.8, 3.0, r=12); t.sfoca(22.3, 2.2, 25.0, 2.9, r=12); t.sfoca(26.3, 2.2, 29.1, 3.5, r=12); t.sfoca(29.6, 2.2, 32.6, 3.5, r=12); t.sfoca(34.8, 2.0, 37.8, 2.9, r=12); t.sfoca(8.6, 2.3, 11.7, 3.0, r=10)
        for x0, x1 in ((-.4, 9.6), (9.5, 19.6), (19.5, 29.6), (29.5, 38.0)):
            z = t.prendi((x0, .62, x1, 1.0)); t.posa(z[::-1], (x0, .3, x1, .66), 4); t.posa(z, (x0, 0, x1, .34), 4)
        t.im = spegni(t.im, .5)
    if k == 'nord':
        # il piano terra vero è tutto coperto dai banchi: archi e bugne sono quelli del palazzo accanto
        g = cv2.imread(f'{OUT}/f_gen.png').astype(np.float32); s = g.shape[1] / 37.88; q = g[int((28.2 - 6.35) * s):int(28.15 * s), int(20.45 * s):int(37.8 * s)]
        rif = t.prendi((-14.2, 4.3, -12.7, 6.4)); q1 = colore(q, q[:int(.8 * s)], rif); t.posa(q1, (-18.35, -.6, .1, 4.35), 5)
        rif = t.prendi((-28.2, 7.2, -26.9, 8.2)) * .72; q2 = colore(q, q[:int(.8 * s)], rif); w = q2.shape[1]; t.posa(q2[:, int(w * .27):int(w * .97)], (-28.75, -.6, -18.3, 4.05), 5)
        rif = t.prendi((-38.6, 10.0, -37.4, 11.4)) * .8; t.posa(colore(q, q[:int(.8 * s)], rif)[:, int(w * .23):], (-42.0, -.6, -28.7, 4.3), 5)
        t.im = spegni(t.im, .6)

def fai(k):
    t = Tela(k); ritocca(t); im, col = pareggia(t); scrivi(f'{OUT}/f_{k}.png', im); return k, dict(u=[t.u0, t.u1], h=t.h, w=t.W, hpx=t.H, muro=col)

if __name__ == '__main__':
    ks = sorted(sys.argv[1:] or list(RL), key=lambda k: k == 'nord'); f = f'{OUT}/facciate.json'; d = json.load(open(f))
    with ProcessPoolExecutor(5) as ex:
        for g in ([k for k in ks if k != 'nord'], [k for k in ks if k == 'nord']):
            for k, v in ex.map(fai, g): d[k] = v
    json.dump(d, open(f, 'w'), indent=1); print({k: (d[k]['w'], d[k]['hpx'], d[k]['muro']) for k in ks})
