"""Atlante dei pezzi del secondo percorso: statue ritagliate, torre, pietre della loggia. -> .cache/tex/pezzi.png + pezzi.json
Le statue nude portano la stessa censura a mosaico del protagonista: è la battuta del gioco, e vale anche per il David."""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from statue import *
import uff_orto as UQ
F = '.cache/foto/'; LATO = (2048, 1024); A = np.zeros((LATO[1], LATO[0], 3), np.uint8); PIENO = np.zeros(LATO[::-1], bool); Z = {}; SAG = {}
# nome: foto, riquadro, certo dentro, certo fuori, altezza vera (m), pixel in altezza, mosaico (centro e lato, in frazioni della foto)
ST = dict(
    cosimo_p=('Cosimo_Pater_Patriae', (.24, .225, .78, .915), [(.42, .42, .62, .85), (.46, .27, .57, .34)], [], 2.5, 400, None),
    cellini=('Benvenuto_Cellini_Florence_Uffizi', (.2, .10, .78, .90), [(.36, .32, .62, .52), (.42, .13, .55, .24)], [], 2.5, 400, None),
    ferrucci=('Francesco_Ferrucci_Uffizzi_Florence', (.22, .10, .80, .97), [(.40, .34, .58, .6)], [], 2.6, 400, None),
    giovanni=('Jean_des_Bandes_Noires_Offices_Florence', (.17, .225, .93, .935), [(.38, .38, .62, .6)], [(.70, .2, .95, .41)], 2.5, 400, None),
    guido=('Guido_Aretino_Florence', (.18, .215, .84, .92), [(.42, .4, .6, .85)], [], 2.5, 400, None),
    david=('Replica_Michelangelo_s_David_black_background', (.22, .08, .90, 1.0), [(.40, .25, .55, .45)], [], 6.0, 600, (.452, .485, .085)),
    ercole=('Baccio_bandinelli_ercole_e_caco_01', (.04, .0, .97, .975), [(.35, .15, .55, .35), (.2, .62, .8, .9)], [(.0, .0, .24, .5), (.6, .0, 1, .33), (0, .8, .05, 1)], 7.6, 600, None),
    cosimo=('Giambologna_monumento_equestre_a_cosimo_I_1587_1594_01', (.27, .08, .69, .905), [(.42, .32, .6, .42), (.4, .62, .6, .84), (.47, .17, .55, .3)], [(.0, .0, .28, 1), (.66, .45, 1, 1), (.0, .60, .372, 1), (.412, .47, .45, .545), (.487, .50, .52, .55), (.27, .05, .455, .15)], 8.4, 600, None),
    nettuno=('Fontana_del_Nettuno_15610439950', (.43, .115, .585, .72), [(.47, .25, .53, .45), (.505, .15, .535, .24)], [(.40, .1, .455, .30), (.565, .1, .62, .32), (.45, .1, .485, .2), (.55, .1, .59, .2)], 5.6, 590, (.5155, .392, .0165)))
def mosaico(im, f, c, y, lato):
    h, w = im.shape[:2]; r = lato * w; x0, x1, y0, y1 = int(c * w - r), int(c * w + r), int(y * h - r * .85), int(y * h + r * .85); z = im[y0:y1, x0:x1]; n = 5
    p = cv2.resize(z, (n, n), interpolation=cv2.INTER_AREA).astype(np.float32); p += np.random.default_rng(4).normal(0, 14, (n, n, 1)); im[y0:y1, x0:x1] = cv2.resize(np.clip(p, 0, 255).astype(np.uint8), (x1 - x0, y1 - y0), interpolation=cv2.INTER_NEAREST); f[y0:y1, x0:x1] = 1

def fai_statue():
    ax, ay, riga = 4, 4, 0
    for k, (foto, riq, den, fuo, alt, ah, mos) in ST.items():
        im = leggi(F + foto + '.jpg'); nero = (lambda s: s.max(-1) < 26) if k == 'david' else None; f = maschera(im, riq, den, fuo, sfondo=nero)
        if mos: mosaico(im, f, *mos)
        ys, xs = np.where(f); x0, x1, y0, y1 = xs.min() - 6, xs.max() + 7, ys.min() - 6, ys.max() + 1; x0, y0 = max(0, x0), max(0, y0); s = ah / (y1 - y0); b = allarga(im, f)[y0:y1, x0:x1]; w = int(round((x1 - x0) * s))
        g = cv2.resize(b, (w, ah), interpolation=cv2.INTER_AREA).astype(np.float32)
        if k in ('cosimo_p', 'cellini', 'ferrucci', 'giovanni', 'guido'): m = g.mean(-1, keepdims=True); g = m + (g - m) * .7; g = np.clip(g * (150 / max(1, np.median(g[g.shape[0] // 4:g.shape[0] // 2, w // 3:w * 2 // 3]))), 0, 245)
        if ax + w > 1022: ax, ay, riga = 4, ay + riga + 6, 0
        assert ay + ah <= 1024, (k, w); A[ay:ay + ah, ax:ax + w] = np.clip(g, 0, 255); PIENO[ay:ay + ah, ax:ax + w] = True
        mpp = alt / (y1 - y0); cx = (xs.min() + xs.max()) / 2; out = []
        for est, c in contorni(f, 1.5 / s * (1.0 if k in ('cosimo', 'nettuno') else 1.25)):
            out.append(dict(est=bool(est), p=[[round((x - cx) * mpp, 4), round((y1 - y) * mpp, 4)] for x, y in c], uv=[[(ax + (x - x0) * s) / LATO[0], 1 - (ay + (y - y0) * s) / LATO[1]] for x, y in c]))
        SAG[k] = out; print(k, (ax, ay, w, ah), [len(o['p']) for o in out]); ax += w + 6; riga = max(riga, ah)

def chiaro(im, meta=.25, k=.45):
    """pezzi fotografati nell'ombra della loggia: stesso disegno, ma col chiaro vero della pietra serena"""
    a = (im.astype(np.float32) / 255) ** 2.2; l = a.mean(-1, keepdims=True) + 2e-3; t = a / l; t = 1 + (t - t.mean((0, 1))) * .4
    return (np.clip(meta * (l / l.mean()) ** k * t * np.array([1.01, 1., .97]), 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)
def zona(nome, im, x, y, w, h):
    A[y:y + h, x:x + w] = cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA); PIENO[y:y + h, x:x + w] = True; m = 1.5; Z[nome] = [(x + m) / LATO[0], 1 - (y + h - m) / LATO[1], (x + w - m) / LATO[0], 1 - (y + m) / LATO[1]]

if __name__ == '__main__':
    fai_statue()
    # torre di Arnolfo: tutta la fronte in una striscia (1,65 px per pixel del provino largo 602)
    q = 3840 / 602; pv = UQ.orto('pv').img; t = pv[int(85 * q):int(700 * q), int(290 * q):int(420 * q)]; t = cv2.resize(t, (216, 1016), interpolation=cv2.INTER_AREA).astype(np.float32); m = t.mean(-1, keepdims=True); t = np.clip((m + (t - m) * .84) * .93, 0, 255).astype(np.uint8); zona('torre', t, 1828, 4, 216, 1016)
    u = cv2.imread('.cache/tex/f_uffizi.png'); s = 93; T = lambda u0, v0, u1, v1: u[int((16.3 - v1) * s):int((16.3 - v0) * s), int(u0 * s):int(u1 * s)]
    c = T(.34, 6.0, .66, 10.3); c = np.hstack([c, c[:, ::-1]]); zona('colonna', c, 1032, 4, 128, 512)                     # pietra serena della lesena
    p = leggi(F + 'Francesco_Ferrucci_Uffizzi_Florence.jpg'); h, w = p.shape[:2]; b = np.hstack([p[int(.22 * h):int(.98 * h), int(.01 * w):int(.125 * w)], p[int(.22 * h):int(.98 * h), int(.885 * w):int(.995 * w)]]); zona('bugna', b, 1168, 4, 230, 512)      # conci del pilastro
    zona('porta', np.tile(np.array([[[26, 38, 52]]], np.uint8), (64, 32, 1)), 1672, 4, 64, 128); zona('intonaco', T(4.75, 12.2, 6.6, 12.72), 1406, 4, 256, 128); zona('cornice', chiaro(T(1.6, 1.5, 9.4, 1.85)), 1406, 140, 416, 32); zona('fascia', chiaro(T(1.6, .06, 9.4, 1.46), .2), 1406, 180, 416, 80)
    # gronde, coppi e metalli vengono dall'atlante comune: così il piazzale usa un'immagine sola
    kit = cv2.imread('.cache/tex/kit.png'); kz = json.load(open('.cache/tex/kit.json')); KW = kit.shape[1]
    for n, *q in (('gronda', 1032, 524, 780, 120), ('coppo', 1032, 652, 128, 128), ('trave', 1168, 652, 64, 128), ('grondaia', 1240, 652, 56, 128), ('rame', 1304, 652, 56, 128), ('muro', 1368, 652, 128, 128), ('ferro', 1504, 652, 64, 64)):
        a, b, c, d = kz[n]; zona(n, kit[int((1 - d) * KW):int((1 - b) * KW), int(a * KW):int(c * KW)], *q)
    # il vuoto prende il colore del pezzo più vicino: da lontano non compaiono righe nere
    _, lab = cv2.distanceTransformWithLabels((~PIENO).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); T = np.zeros((lab.max() + 1, 3), np.uint8); T[lab[PIENO]] = A[PIENO]; A[~PIENO] = T[lab[~PIENO]]
    cv2.imwrite('.cache/tex/pezzi.png', A); json.dump(dict(zone=Z, sagome=SAG), open('.cache/tex/pezzi.json', 'w')); cv2.imwrite('shots/orto/pezzi.jpg', A, [cv2.IMWRITE_JPEG_QUALITY, 85])
