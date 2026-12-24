"""Materiali da vicino del Lungarno: atlante delle pietre (mattoni, copertine, colonne, trabeazione, stucchi) e lastricato.
Uso: python blender/foto/pietre_lung.py [pietre|strada] -> .cache/tex/pietre.png + pietre.json, .cache/tex/strada_lung.png"""
import sys, json, glob; sys.path.insert(0, 'blender/foto')
from raddrizza import *
from lung_orto import orto
from lastrico import *
W = H = 1024; Z = {}; A = np.full((H, W, 3), 90, np.uint8); rng = np.random.default_rng(8)
def zona(n, x, y, w, h, im):
    A[y:y + h, x:x + w] = cv2.resize(np.clip(im, 0, 255).astype(np.uint8), (w, h), interpolation=cv2.INTER_AREA); m = 1.5; Z[n] = [(x + m) / W, 1 - (y + h - m) / H, (x + w - m) / W, 1 - (y + m) / H]
def ph(n, x, y, w, h, tinta=(1, 1, 1), g=1.0): return leggi(f'.cache/ph/{n}_d.jpg')[y:y + h, x:x + w].astype(np.float32) * np.array(tinta[::-1]) * g
def verso(im, media, forza=1.):      # porta la media al colore voluto (rgb)
    im = im.astype(np.float32); m = im.reshape(-1, 3).mean(0); return im * (1 + (np.array(media[::-1], np.float32) / m - 1) * forza)
def piatto(im, asse, s=.5):          # toglie le ombre larghe lungo un asse
    m = im.mean(axis=(asse, 2), keepdims=True); m = cv2.GaussianBlur(m[..., 0], (0, 0), 5)[..., None]; return im * (m.mean() / m) ** s

def calmo(im, k=.55):                # attenua le macchie grandi, così la ripetizione a specchio non si nota
    b = cv2.GaussianBlur(im, (0, 0), 90, borderType=cv2.BORDER_REFLECT); m = im.reshape(-1, 3).mean(0); im = im * (1 + (m / b - 1) * .9); return m + (im - m) * k

def pietre():
    b = leggi('.cache/ph/medieval_red_brick_d.jpg'); print('mattoni', b.shape)
    # mattoni del parapetto: rosso bruno, macchie d'umido in basso, malta chiara
    q = verso(b[100:100 + 700, 60:60 + 1760], (140, 88, 68)); q = cv2.resize(q, (512, 204), interpolation=cv2.INTER_AREA); yy = np.linspace(0, 1, 204)[:, None, None]; n = cv2.resize(rng.normal(size=(5, 12)).astype(np.float32), (512, 204), interpolation=cv2.INTER_CUBIC)[..., None]
    q = q * (1.06 - .30 * np.clip((yy - .55 + .12 * n) / .45, 0, 1) ** 1.3) * (1 + .06 * n); zona('mattoni', 0, 0, 512, 204, q)
    c = ph('old_sandstone_02', 100, 100, 1700, 300); c = verso(c, (172, 160, 138)); g = np.ones((300, 1700, 1), np.float32); [g.__setitem__((slice(None), slice(x - 4, x + 4)), .62) for x in (2, 566, 1132, 1697)]; zona('cimasa', 0, 206, 512, 84, c * g); zona('cimasa_f', 0, 292, 512, 32, c[:110] * g[:110] * .96)
    o = orto('uff65'); P = 94
    co = o.taglia(11.93, 12.47, .15, 4.05, 2 * P).astype(np.float32); co = piatto(co, 0, .85); co = np.concatenate([co, co[:, ::-1]], 1); zona('colonna', 516, 0, 160, 512, co)
    zona('base', 516, 516, 160, 84, piatto(o.taglia(11.80, 12.6, -.42, .15, 2 * P).astype(np.float32), 0, .6)); zona('capit', 516, 604, 160, 60, piatto(o.taglia(11.82, 12.58, 4.12, 4.46, 2 * P).astype(np.float32), 0, .6))
    tr = o.taglia(8.75, 13.3, 4.83, 6.56, P); zona('trave_p', 0, 326, 512, 232, tr)
    pl = o.taglia(7.25, 8.4, 3.98, 4.40, 2 * P); pl = np.concatenate([pl, pl[::-1], pl[:, ::-1], pl[::-1, ::-1]], 0); zona('conci', 680, 0, 256, 300, piatto(pl.astype(np.float32), 1, .5))
    ce = o.taglia(6.42, 8.62, 5.3, 6.56, P); zona('corn', 680, 302, 256, 146, ce)
    zona('intonaco', 680, 450, 200, 200, calmo(verso(ph('plastered_wall_03', 200, 200, 1200, 1200), (206, 194, 168))))
    # stucchi della volta (da una foto sotto il Verone): anelli concentrici con riquadri rilevati
    N = 640; yy, xx = np.mgrid[0:N, 0:N].astype(np.float32); u, v = (xx - N / 2) / (N / 2), (yy - N / 2) / (N / 2); r = np.hypot(u, v); th = np.arctan2(v, u); alt = np.zeros((N, N), np.float32)
    def anello(r0, r1, n, fase, pieno, h=1.):
        t = np.mod(th / (2 * np.pi) * n + fase, 1); m = (r > r0) & (r < r1) & (np.abs(t - .5) < pieno / 2); alt[m] = h
    alt[r < .20] = .6; alt[r < .13] = 1; anello(.24, .27, 1, 0, 1.); anello(.33, .52, 8, 0, .62); anello(.41, .60, 8, .5, .34); anello(.33, .38, 8, .5, .9, .7); anello(.66, .70, 1, 0, 1., .8); anello(.75, .92, 16, 0, .66); anello(.80, .86, 16, .5, .5, .7)
    ang = (np.abs(u) + np.abs(v) > 1.42) & (np.maximum(np.abs(u), np.abs(v)) < .95); alt[ang] = 1; alt[(np.maximum(np.abs(u), np.abs(v)) > .965)] = 1
    al = cv2.GaussianBlur(alt, (0, 0), 1.6); gx, gy = cv2.Sobel(al, cv2.CV_32F, 1, 0) / 4, cv2.Sobel(al, cv2.CV_32F, 0, 1) / 4; oc = cv2.GaussianBlur(alt, (0, 0), 7); st = np.clip(1 - 2.0 * gx - 2.6 * gy, .55, 1.4) * (1 - .22 * np.clip(oc - al, 0, 1)) * (.93 + .10 * al)
    pi = cv2.resize(verso(ph('plastered_wall_03', 100, 100, 1400, 1400), (196, 176, 146)), (N, N), interpolation=cv2.INTER_AREA); zona('volta', 0, 560, 440, 440, pi * st[..., None])
    zona('legno', 444, 668, 236, 160, verso(ph('oak_wood_planks', 200, 200, 1200, 800), (128, 84, 52))); zona('acciaio', 684, 654, 60, 60, np.full((8, 8, 3), 188)); zona('rosso', 748, 654, 60, 60, np.full((8, 8, 3), (38, 34, 152))); zona('crema', 812, 654, 60, 60, np.full((8, 8, 3), (196, 222, 234))); zona('nero', 876, 654, 60, 60, np.full((8, 8, 3), (34, 32, 32)))
    zona('asfalto', 444, 832, 236, 168, verso(ph('concrete_wall_006', 200, 200, 1200, 850), (118, 114, 106))); zona('telo', 684, 718, 124, 124, verso(ph('white_plaster_02', 200, 200, 600, 600), (232, 226, 212), 1)); zona('verde', 812, 718, 60, 60, np.full((8, 8, 3), (58, 84, 44))); zona('giallo', 876, 718, 60, 60, np.full((8, 8, 3), (58, 176, 226)))
    zona('ghisa', 684, 846, 124, 124, verso(ph('concrete_wall_006', 300, 300, 400, 400), (52, 56, 54))); zona('muro', 812, 782, 190, 190, calmo(verso(ph('plastered_wall_03', 700, 500, 1200, 1200), (214, 186, 132))))
    # merce della bancarella, dalla foto sotto il Verone, schiarita
    q = leggi(glob.glob('.cache/foto/Firenze_Florence_Piazzale_degli_Uffizi_View_West*.jpg')[0])[1925:2190, 1330:1590].astype(np.float32); q = 255 * (q / 255) ** .62; zona('merce', 444, 560, 72, 104, q[:, :200]); zona('merce2', 940, 0, 80, 200, np.concatenate([q[:, 60:], q[::-1, 60:]], 0))
    scrivi('.cache/tex/pietre.png', A); json.dump(Z, open('.cache/tex/pietre.json', 'w')); scrivi('shots/pietre.jpg', A)

def strada():
    P = 264; S = (-.54, .71, .45); H0 = 15.5                      # texture: x = verso le case, y in giù = verso est
    a, z, _ = lastre(4.38, H0, P, .5, (.75, 1.35), 0, 21, 31, giunto=.014, tono=(.235, .220, .192), righe=.35, ciclo=True); a = a * ombra(z, P, S, .85)[..., None]
    g, zg, _ = lastre(.22, H0, P, 1.24, (3, 4), 0, 5, 13, tono=(.34, .325, .29), righe=.3); g = g * ombra(zg, P, S, .6)[..., None]
    m, zm, _ = lastre(3.2, H0, P, 1.19, (.62, 1.05), 0, 9, 13, tono=(.36, .345, .31), righe=.3); m = m * ombra(zm, P, S, .7)[..., None]
    t = np.concatenate([a, g, m], 1); print('strada', t.shape, 'larghezze', a.shape[1], g.shape[1], m.shape[1]); t = cv2.resize(t.astype(np.float32), (2048, 4096), interpolation=cv2.INTER_AREA)
    scrivi('.cache/tex/strada_lung.png', srgb(t)[..., ::-1].astype(np.uint8)); q = srgb(t)[:1800:2, :1148:2, ::-1].astype(np.uint8); scrivi('shots/strada_l.jpg', np.concatenate([q, q[:, :340]], 1))

if __name__ == '__main__':
    k = sys.argv[1] if len(sys.argv) > 1 else ''
    if k != 'strada': pietre()
    if k != 'pietre': strada()
