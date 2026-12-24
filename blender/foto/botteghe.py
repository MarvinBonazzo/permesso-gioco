"""Atlante delle botteghe di Ponte Vecchio: vetrine ripulite dai nomi veri, tende con nomi inventati.
python blender/foto/botteghe.py  ->  .cache/tex/botteghe.png + botteghe.json (rettangoli e misure)"""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from botteghe_orto import *
from PIL import Image, ImageDraw, ImageFont, ImageFilter
PPM, H, LATO = 106, 5.3, 2048
FONT = 'tools/fonts/ofl_'
class Bottega:
    def __init__(s, k): s.k = k; s.W, _ = misure(k); s.w, s.h = int(round(s.W * PPM)), int(round(H * PPM)); s.im = orto(k, 0, s.W, 0, H, PPM).astype(np.float32)
    def px(s, u0, v0, u1, v1): return max(0, round(u0 * PPM)), max(0, round((H - v1) * PPM)), min(s.w, round(u1 * PPM)), min(s.h, round((H - v0) * PPM))
    def prendi(s, u0, v0, u1, v1): x0, y0, x1, y1 = s.px(u0, v0, u1, v1); return s.im[y0:y1, x0:x1].copy()
    def posa(s, p, u0, v0, u1, v1, sfuma=5, m=None):
        x0, y0, x1, y1 = s.px(u0, v0, u1, v1); w, h = x1 - x0, y1 - y0; p = cv2.resize(p.astype(np.float32), (w, h), interpolation=cv2.INTER_AREA if p.shape[1] > w else cv2.INTER_CUBIC); g = np.ones((h, w), np.float32)
        if sfuma:
            gx, gy = np.minimum(np.arange(w) + 1, np.arange(w)[::-1] + 1) / sfuma, np.minimum(np.arange(h) + 1, np.arange(h)[::-1] + 1) / sfuma
            if x0 == 0: gx[:w // 2] = 1
            if x1 == s.w: gx[w // 2:] = 1
            if y0 == 0: gy[:h // 2] = 1
            g = np.clip(np.minimum(gx[None], gy[:, None]), 0, 1)
        if m is not None: g = g * m
        z = s.im[y0:y1, x0:x1]; s.im[y0:y1, x0:x1] = z + (p - z) * g[..., None]
    def specchia(s, r, d, sfuma=8, da=None, forza=1.):
        """riempie d col pezzo pulito r ripetuto a specchio"""
        p = (da or s).prendi(*r); x0, y0, x1, y1 = s.px(*d); w, h = x1 - x0, y1 - y0
        q = np.concatenate([p, p[:, ::-1]] * (w // (2 * p.shape[1]) + 1), 1)[:, :w]; q = np.concatenate([q[::-1], q] * (h // (2 * p.shape[0]) + 1), 0)[-h:]; s.posa(q * forza, *d, sfuma)
    def copia(s, r, d, gira=False): p = s.prendi(*r); s.posa(p[:, ::-1] if gira else p, *d, 5)
    def togli(s, u0, v0, u1, v1, r=4):
        x0, y0, x1, y1 = s.px(u0, v0, u1, v1); m = np.zeros((s.h, s.w), np.uint8); m[y0:y1, x0:x1] = 255; s.im = cv2.inpaint(np.clip(s.im, 0, 255).astype(np.uint8), m, r, cv2.INPAINT_TELEA).astype(np.float32)
    def sfoca(s, u0, v0, u1, v1, r=5): x0, y0, x1, y1 = s.px(u0, v0, u1, v1); s.posa(cv2.GaussianBlur(s.im[y0:y1, x0:x1], (0, 0), r), u0, v0, u1, v1, 4)
    def buio(s, v0, v1, k):
        """ombra della tettoia: scende verso l'alto"""
        v = H - (np.arange(s.h) + .5) / PPM; s.im *= (1 - (1 - k) * np.clip((v - v0) / (v1 - v0), 0, 1) ** .8)[:, None, None]
    def scritta(s, testo, font, alto, cu, cv, col, largo=None):
        f = ImageFont.truetype(FONT + font, int(alto * PPM * 4)); b = f.getbbox(testo); m = Image.new('L', (b[2] - b[0] + 40, b[3] - b[1] + 40)); ImageDraw.Draw(m).text((20 - b[0], 20 - b[1]), testo, font=f, fill=255)
        k = .25 if largo is None else min(.25, largo * PPM / m.width); m = np.asarray(m.resize((max(1, int(m.width * k)), max(1, int(m.height * k))), Image.LANCZOS), np.float32) / 255; h, w = m.shape; x, y = int(cu * PPM - w / 2), int((H - cv) * PPM - h / 2); z = s.im[y:y + h, x:x + w]; s.im[y:y + h, x:x + w] = z + (np.array(col[::-1], np.float32) - z) * m[..., None]

ORO = (214, 178, 96)
def pulisci():
    b = {k: Bottega(k) for k in [*B, *SBIECO]}; pietra = b['b27']; P = (2.5, 3.6, 3.32, 4.2)          # pietra nuda in ombra
    q = pietra; q.specchia(P, (0, 4.34, q.W, H)); q.togli(3.45, 3.2, 3.61, 3.42)
    q = b['b28']; q.specchia(P, (0, 4.5, q.W, H), da=pietra); q.togli(.62, 2.95, .84, 4.55, 3); q.togli(2.42, 3.0, 2.58, 4.55, 3)
    q = b['b75']; q.specchia(P, (0, 3.62, q.W, H), da=pietra, forza=.8)
    q = b['b43']; q.specchia((.2, 3.45, .7, 4.1), (0, 4.12, q.W, H)); q.specchia((.2, 3.45, .7, 4.1), (1.8, 3.88, 2.5, 4.3), forza=.95)
    q = b['b49']; q.specchia(P, (0, 4.42, q.W, H), da=pietra, forza=.9)
    q = b['b51']; q.specchia((2.45, 3.62, 3.0, 4.35), (.55, 3.16, 2.95, 3.56), 6); q.specchia(P, (0, 4.62, q.W, H), da=pietra)
    q = b['b88']; q.specchia((.7, 4.2, 2.3, 4.8), (0, 4.85, q.W, H))
    q = b['b42']; q.specchia((.45, 3.62, .85, 4.4), (0, 4.42, q.W, H)); q.specchia((.9, 3.62, 1.4, 4.1), (0, 3.06, q.W, 3.56), 5, forza=.7); q.sfoca(1.55, 1.1, 2.0, 1.78, 1.6)
    q = b['b44']; q.specchia((.25, 3.5, 1.05, 4.2), (0, 4.24, q.W, H)); q.specchia((.25, 3.5, 1.05, 4.0), (0, 2.96, q.W, 3.42), 5, forza=.8)
    q = b['b48']; q.specchia((.25, 3.5, 1.05, 4.2), (0, 3.32, q.W, H), da=b['b44']); p = q.prendi(1.98, 1.13, 2.24, 2.02); q.posa(np.hstack([p, p[:, ::-1]]), 1.44, 1.13, 1.97, 2.02, 4); q.sfoca(.36, 1.7, .62, 1.95, 2)
    q = b['b83']; q.specchia((.7, 3.1, 1.4, 3.5), (0, 4.0, q.W, H)); q.togli(1.33, 2.68, 2.32, 2.86, 5)
    q = b['b47']; q.specchia((3.35, 3.7, 3.7, 4.35), (0, 4.4, q.W, H)); q.posa(np.repeat(np.repeat(q.prendi(.6, 2.6, .7, 3.4).mean((0, 1), keepdims=True), 8, 0), 8, 1), .62, 2.6, 3.18, 3.42, 3); q.scritta('Oro Colato', GV, .36, 1.9, 3.02, ORO, 1.9)
    q = b['b86']; q.specchia((.9, 4.05, 2.3, 4.35), (0, 4.3, q.W, H)); q.posa(np.full((8, 8, 3), 14.), .78, 3.6, 2.4, 3.92, 2); q.scritta('Argenti Vivi', GV, .24, 1.6, 3.765, ORO, 1.4)
    q.copia((.36, 1.0, 1.03, 1.46), (.36, .32, 1.03, .78)); q.copia((2.22, 1.0, 2.86, 1.46), (2.22, .32, 2.86, .78), True); q.copia((.42, 1.46, .98, 1.86), (.42, 1.88, .98, 2.34), True); q.copia((2.24, 1.0, 2.86, 1.46), (2.24, 1.86, 2.86, 2.34))
    q.copia((2.24, 1.08, 2.86, 1.4), (2.24, 1.48, 2.86, 1.8), True)
    q = b['b71']; q.specchia((.5, 3.45, 2.0, 3.95), (0, 3.9, q.W, H)); q.specchia((.5, 3.05, 1.9, 3.4), (1.95, 3.0, 3.6, 3.42), 6); q.togli(1.05, 2.18, 1.5, 2.28, 3); q.sfoca(2.6, 2.02, 3.1, 2.3, 2.5)
    q = b['b60']; q.specchia((4.1, 4.3, 5.3, 4.72), (0, 4.62, q.W, H), forza=1.)
    q.copia((.72, 1.44, 1.32, 1.98), (3.24, 1.46, 3.84, 2.04)); q.copia((.4, 1.44, 1.6, 2.0), (5.55, 1.46, 6.8, 2.04), True)
    for r in ((2.1, 1.2, 2.66, 2.05), (5.02, 1.15, 5.42, 2.12)): q.sfoca(*r, 1.7)
    return b

GV = 'greatvibes_GreatVibes-Regular.ttf'
# vetrine accese: rettangoli (u0, v0, u1, v1, quanta luce)
LUCI = dict(b42=[(.1, 1.05, 1.42, 2.3, 1), (2.1, 1.05, 3.42, 2.3, 1), (.2, 2.35, 1.4, 2.85, .45), (2.1, 2.35, 3.4, 2.85, .45), (1.55, 1.1, 2.0, 2.3, .25)],
    b44=[(.05, 1.02, 1.4, 2.12, 1), (2.13, 1.02, 3.5, 2.12, 1), (.1, 2.2, 1.4, 2.8, .45), (2.1, 2.2, 3.5, 2.8, .45), (1.5, 1.05, 2.05, 2.1, .25)], b48=[(.3, 1.17, 3.03, 2.05, 1), (.3, 2.12, 3.1, 2.6, .4)],
    b83=[(.17, .6, 2.17, 2.5, 1), (2.95, .75, 3.5, 2.5, 1), (2.3, .75, 2.8, 2.35, .4)], b47=[(.55, .4, 2.1, 2.47, 1), (2.1, .13, 3.25, 2.47, .85), (.6, 3.72, 3.2, 4.3, .7)],
    b86=[(.32, .97, 1.05, 2.52, 1), (2.15, .97, 2.9, 2.52, 1), (.32, .3, 1.05, .8, 1), (2.2, .3, 2.9, .8, 1), (1.35, 1.15, 1.95, 2.4, .55)], b71=[(.05, .8, 2.38, 2.78, 1), (2.6, .7, 3.2, 2.7, .5)],
    b60=[(.15, 1.05, 1.85, 2.25, 1), (2.7, 1.02, 4.95, 2.25, 1), (5.55, 1.05, 6.85, 2.25, 1), (.5, 2.32, 6.8, 2.8, .7), (2.15, 1.0, 2.6, 2.2, .3), (5.05, 1.0, 5.4, 2.2, .3)])

def lin(x): x = np.clip(x, 0, 255) / 255.; return np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)
def srgb(x): x = np.clip(x, 0, 1); return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055) * 255
def esponi(q, k):
    """la parte in ombra della foto torna al chiaro vero di legno e pietra; le vetrine restano come sono"""
    m = np.zeros((q.h, q.w), np.float32)
    for *r, _ in LUCI.get(k, []): x0, y0, x1, y1 = q.px(*r); m[y0:y1, x0:x1] = 1
    a = lin(q.im); y = a.mean(-1); basso = np.zeros_like(m); basso[int((H - 4.2) * PPM):] = 1; med = np.median(y[(m < .5) & (basso > 0)]); g = np.clip((.10 / med) ** .85, .8, 4.2)
    s = 1 + (g - 1) * np.exp(-y / .35)[..., None]; c = a * s; l = c.mean(-1, keepdims=True); c = l + (c - l) * (.86 if g > 2 else .94); m = cv2.GaussianBlur(m, (0, 0), 1.2)[..., None]
    q.im = srgb(c * (1 - m) + a * m); print(k, 'chiaro', round(float(med), 3), 'x', round(float(g), 2))

# --- tende: la tela viene da quella vera senza scritte, i nomi sono inventati ---------------------------------------------------------
OS, LO, PF, LI, FE, BA = 'oldstandardtt_OldStandard-Bold.ttf', 'lobster_Lobster-Regular.ttf', 'playfairdisplaysc_PlayfairDisplaySC-Bold.ttf', 'limelight_Limelight-Regular.ttf', 'federo_Federo-Regular.ttf', 'barlowcondensed_BarlowCondensed-Bold.ttf'
BLU, VER, BOR, NER, MAR = (30, 48, 96), (22, 84, 56), (112, 24, 34), (34, 32, 34), (92, 62, 36)
TENDE = [("Oreficeria i' Grullo", GV, NER), ('ORI & DOLORI', OS, BLU), ('Gioie e Bischerate', LO, BOR), ('PERLE AI PORCI', PF, NER), ('CARATI CARI', FE, VER), ("Nozze d'Oro", GV, MAR), ('ANELLI & FRATELLI', OS, MAR), ("i' Brillocco", LO, BLU),
         ('OROLOGI FERMI', LI, NER), ('TICCHE TACCHE', BA, BOR), ('LUSTRINI', PF, BLU), ('VEZZI & VIZI', FE, NER), ('PATACCHE & FIGLI', OS, VER), ('', OS, NER), ('Oro & Basta', GV, NER), ("CIONDOLI A CIONDOLONI", BA, MAR)]
BANDIERE = [('Oro Colato', 'OREFICERIA', (22, 20, 20), (222, 186, 104), GV), ('CARATI CARI', 'GIOIE', (24, 62, 46), (236, 222, 180), FE), ("i' Brillocco", 'ARGENTI', (240, 234, 216), (30, 48, 96), LO), ('PATACCHE', 'E FIGLI', (110, 24, 34), (240, 222, 180), OS), ('FERMI', 'OROLOGI', (236, 228, 204), (34, 32, 34), LI), ('Nozze d’Oro', 'FEDI', (250, 246, 236), (150, 104, 40), GV)]
def tende(w, h):
    tela = orto('b75', .05, 3.85, 4.12, 4.95, PPM).astype(np.float32); tela = lin(tela); tela = tela / tela.mean((0, 1)); out = []; r = np.random.default_rng(3); S = 3
    for i, (t, fo, col) in enumerate(TENDE):
        im = Image.new('RGB', (w * S, h * S), [(236, 226, 200), (240, 236, 224), (228, 214, 182)][i % 3]); d = ImageDraw.Draw(im)
        if i % 4 == 1:
            for x in (0, 1): d.rectangle([(w - 26) * S * x, 0, ((w - 26) * x + 26) * S, h * S], fill=col)
        if t:
            f = 46
            while True:
                g = ImageFont.truetype(FONT + fo, f * S); b = d.textbbox((0, 0), t, font=g)
                if b[2] - b[0] < w * S * .8 and b[3] - b[1] < h * S * .5: break
                f -= 1
            d.text((w * S / 2 - (b[0] + b[2]) / 2, h * S * .53 - (b[1] + b[3]) / 2), t, font=g, fill=col)
        a = lin(np.asarray(im.resize((w, h), Image.LANCZOS), np.float32)[..., ::-1]); x = int(r.integers(0, 40)); c = cv2.resize(tela[:, x:x + tela.shape[1] - 40], (w, h)); c = c[:, ::-1] if i % 2 else c; a = a * (1 + (c - 1) * .8)
        a *= np.linspace(.97, .84, h)[:, None, None]; q = srgb(a); y = np.arange(h)[:, None]; xx = np.arange(w)[None]; n = 11; onda = h - 9 + 8 * np.sqrt(np.clip(1 - ((xx / w * n) % 1 * 2 - 1) ** 2, 0, 1)); out.append(np.where((y > onda)[..., None], np.array([20., 26, 32]), q))
    return out

if __name__ == '__main__':
    b = pulisci(); del b["b51"]          # quattordici botteghe riempiono giusto tre file
    [esponi(q, k) for k, q in b.items()]
    A = np.zeros((LATO, LATO, 3), np.uint8); pieno = np.zeros((LATO, LATO), bool); Z = {}; G = 4
    # tre file di botteghe: si cerca la disposizione che ci sta
    import random; best = None; ks = list(b)
    for seme in range(20000):
        r = random.Random(seme); o = ks[:]; r.shuffle(o); file = [[], [], []]; x = [0, 0, 0]
        for k in sorted(o, key=lambda k: -b[k].w + r.uniform(0, 90)):
            j = max((j for j in range(3) if x[j] + b[k].w + G <= LATO), key=lambda j: x[j], default=None)
            if j is None: break
            file[j].append(k); x[j] += b[k].w + G
        else: best = file; break
    print('file', best); assert best, sum(q.w + G for q in b.values()) / LATO
    def metti(n, im, x, y): h, w = im.shape[:2]; A[y:y + h, x:x + w] = np.clip(im, 0, 255); pieno[y:y + h, x:x + w] = True; return [x, y, w, h]
    for j, f in enumerate(best):
        x = 0
        for k in f: Z[k] = metti(k, b[k].im, x, j * (b[k].h + G)); x += b[k].w + G
    y0 = 3 * (b['b27'].h + G); w = LATO // 4 - G; h = min(86, (LATO - y0) // 4 - G)
    for i, t in enumerate(tende(w, h)): Z[f'tenda{i}'] = metti(f'tenda{i}', t, (i % 4) * (w + G), y0 + (i // 4) * (h + G))
    # pezzi per il kit: insegne a bandiera, lanterna accesa, pietra dei pilastri, ferro
    x = max(v[0] + v[2] for k, v in Z.items() if k in best[1]) + G; y = b['b27'].h + G; wi = LATO - x; r = np.random.default_rng(8); S = 4
    for i, (t, st, fondo, col, fo) in enumerate(BANDIERE):
        hi = 90; im = Image.new('RGB', (wi * S, hi * S), fondo); d = ImageDraw.Draw(im); d.rounded_rectangle([4 * S, 4 * S, (wi - 4) * S, (hi - 4) * S], 6 * S, outline=col, width=int(1.6 * S)); f = 30
        while True:
            g = ImageFont.truetype(FONT + fo, f * S); bb = d.textbbox((0, 0), t, font=g)
            if bb[2] - bb[0] < (wi - 20) * S: break
            f -= 1
        d.text((wi * S / 2 - (bb[0] + bb[2]) / 2, hi * S * .4 - (bb[1] + bb[3]) / 2), t, font=g, fill=col); g = ImageFont.truetype(FONT + BA, 15 * S); bb = d.textbbox((0, 0), st, font=g); d.text((wi * S / 2 - (bb[0] + bb[2]) / 2, hi * S * .74 - (bb[1] + bb[3]) / 2), st, font=g, fill=col)
        a = np.asarray(im.resize((wi, hi), Image.LANCZOS), np.float32)[..., ::-1]; a = a * (1 + r.normal(0, .025, a.shape[:2]))[..., None]; Z[f'band{i}'] = metti('', a, x, y + i * (hi + G))
    x = max(v[0] + v[2] for k, v in Z.items() if k in best[2]) + G; y = 2 * (b['b27'].h + G); t = cv2.imread('.cache/commons/m/Ponte_Vecchio_s_roadway_143.jpg')
    p = cv2.warpPerspective(t, cv2.getPerspectiveTransform(np.float32([(0, 0), (150, 0), (150, 556), (0, 556)]), np.float32([(110, 1000), (400, 930), (400, 1880), (110, 1880)])), (150, 556), flags=cv2.WARP_INVERSE_MAP | cv2.INTER_AREA).astype(np.float32)
    p = p / cv2.GaussianBlur(p, (0, 0), 60) * np.array([88., 116, 138]); Z['pilastro'] = metti('', p, x, y); x += 154
    a = np.zeros((130, 90, 3), np.float32) + np.array([26., 28, 30]); a[8:-8, 7:-7] = np.array([150., 214, 255]); yy, xx = np.mgrid[0:130, 0:90]; a[8:-8, 7:-7] += (np.exp(-((xx - 45) ** 2 / 300 + (yy - 72) ** 2 / 700))[..., None] * np.array([110., 60, 0]))[8:-8, 7:-7]; a[:, 43:47] = 26; a[34:38] = 26; Z['lume'] = metti('', a, x, y)
    Z['ferro'] = metti('', np.zeros((60, 90, 3)) + np.array([36., 36, 38]), x, y + 134); Z['latta'] = metti('', np.zeros((60, 90, 3)) + np.array([62., 72, 78]) + r.normal(0, 5, (60, 90, 1)), x, y + 198)
    # travi e assi della tettoia, viste da sotto: dalla foto della bottega piu' alta
    q = b['b28']; Z['asse'] = metti('', cv2.resize(q.prendi(.15, 2.25, 1.6, 2.75), (90, 60)) * .55, x, y + 262)
    _, lab = cv2.distanceTransformWithLabels((~pieno).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); T = np.zeros((lab.max() + 1, 3), np.uint8); T[lab[pieno]] = A[pieno]; A[~pieno] = T[lab[~pieno]]
    cv2.imwrite('.cache/tex/botteghe.png', A); json.dump(dict(lato=LATO, h=H, zone=Z, W={k: q.W for k, q in b.items()}, luci=LUCI), open('.cache/tex/botteghe.json', 'w')); cv2.imwrite('shots/pv/atlante_a.jpg', A, [1, 88])
