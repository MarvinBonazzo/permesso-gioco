"""Atlante di banchino del lampredotto, bancarella dei souvenir e pittori di strada -> .cache/tex/banco.png + banco.json"""
import sys, glob, json; sys.path.insert(0, 'blender/foto')
from raddrizza import *
from PIL import Image, ImageDraw, ImageFont, ImageFilter
W = H = 1024; A = np.full((H, W, 3), 70, np.uint8); Z = {}; D = '.cache/foto/'; F = lambda n: leggi(glob.glob(D + n + '*.jpg')[0]); rng = np.random.default_rng(5)
def zona(n, x, y, w, h, im): A[y:y + h, x:x + w] = cv2.resize(np.clip(im, 0, 255).astype(np.uint8), (w, h), interpolation=cv2.INTER_AREA); m = 1.5; Z[n] = [(x + m) / W, 1 - (y + h - m) / H, (x + w - m) / W, 1 - (y + m) / H]
def q4(im, c, w, h): M = cv2.getPerspectiveTransform(np.float32(c), np.float32([(0, 0), (w, 0), (w, h), (0, h)])); return cv2.warpPerspective(im, M, (w, h), flags=cv2.INTER_AREA)
def luce(im, g=1., sat=1.): a = (np.clip(im, 0, 255) / 255.) ** g; l = a.mean(-1, keepdims=True); return np.clip(l + (a - l) * sat, 0, 1) * 255
font = lambda n, s: ImageFont.truetype(glob.glob(f'tools/fonts/**/*{n}*.ttf', recursive=True)[0], s)
bgr = lambda im: np.array(im.convert('RGB'))[..., ::-1]
def testo(d, xy, t, f, col, anc='mm', bordo=0, cb=None): d.text(xy, t, font=f, fill=col, anchor=anc, stroke_width=bordo, stroke_fill=cb)
def consumata(im, k=.10):                 # vernice un po' vissuta
    h, w = im.shape[:2]; n = cv2.resize(rng.normal(size=(h // 6 + 1, w // 6 + 1)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)[..., None]; return im * (1 + k * n * .5)

# ---- merce vera (Loggia del Porcellino) ----
a, b = F('Florence_Italy_panoramio_97'), F('Mercato_Nuovo_13357080015')
zona('borse', 0, 0, 220, 264, luce(a[2215:2875, 180:715], .72, 1.08)); zona('pelle', 224, 0, 270, 264, luce(a[2290:2850, 3410:3930], .66, 1.0)); zona('cartelle', 498, 0, 170, 264, luce(a[2376:2915, 2070:2490], .68, 1.0)); zona('magliette', 672, 0, 180, 264, luce(b[1535:2010, 1944:2300], .86, 1.05))
# ---- vetrina del lampredottaio ----
p = F('Porchettaro'); v = q4(p, [(326 * 1.8, 212 * 1.8), (590 * 1.8, 142 * 1.8), (590 * 1.8, 688 * 1.8), (312 * 1.8, 640 * 1.8)], 400, 420); zona('vetrina', 0, 268, 250, 262, luce(v, .74, 1.06)); v2 = q4(p, [(594 * 1.8, 142 * 1.8), (713 * 1.8, 188 * 1.8), (713 * 1.8, 655 * 1.8), (594 * 1.8, 688 * 1.8)], 260, 420); zona('vetrina2', 254, 268, 160, 262, luce(v2, .74, 1.06))
zona('barattoli', 418, 268, 250, 100, luce(p[int(500 * 1.8):int(600 * 1.8), int(55 * 1.8):int(315 * 1.8)], .8, 1.05))
s = F('Lampredotto_Sandwich'); pan = s[60:1480, 180:1800]
# ---- insegne dipinte ----
def insegna(w, h, t, sotto):
    im = Image.new('RGB', (w * 2, h * 2), (142, 26, 24)); d = ImageDraw.Draw(im); d.rectangle([10, 10, w * 2 - 11, h * 2 - 11], outline=(240, 214, 150), width=5); f = font('Bowlby', int(h * (1.02 if sotto else 1.2)))
    while d.textlength(t, font=f) > w * 2 - 70: f = font('Bowlby', f.size - 2)
    testo(d, (w, h * (.80 if sotto else 1.)), t, f, (255, 244, 214), bordo=5, cb=(70, 10, 10))
    if sotto: testo(d, (w, h * 1.62), sotto, font('BarlowCondensed', int(h * .40)), (250, 220, 150))
    return consumata(bgr(im), .06)
zona('insegna', 0, 534, 668, 104, insegna(668, 104, 'LAMPREDOTTO', 'DAL NELLO  •  TRIPPA  •  BOLLITO  •  VINO BONO')); zona('insegna2', 672, 268, 352, 90, insegna(352, 90, 'LAMPREDOTTO', ''))
im = Image.new('RGB', (440, 640), (34, 40, 38)); d = ImageDraw.Draw(im); d.rectangle([0, 0, 439, 639], outline=(120, 80, 46), width=16); ge = lambda s: font('Lobster', s)
testo(d, (220, 62), 'Oggi si mangia', ge(48), (250, 240, 210)); righe = [('Lampredotto', '5 €'), ('Trippa', '6 €'), ('Poppa', '5 €'), ('Bollito', '5 €'), ('Salsa verde', 'gratis'), ('Gottino', '2 €')]
for i, (l, r) in enumerate(righe): testo(d, (40, 138 + i * 62), l, ge(38), (246, 246, 236), 'lm'); testo(d, (402, 138 + i * 62), r, ge(36), (255, 206, 90), 'rm')
testo(d, (220, 545), 'Con la giacca', ge(36), (255, 170, 150)); testo(d, (220, 590), 'si paga uguale', ge(36), (255, 170, 150)); lav = bgr(im).astype(np.float32); n = cv2.GaussianBlur(rng.normal(size=lav.shape[:2]).astype(np.float32), (0, 0), 14); zona('lavagna', 856, 0, 168, 264, lav + n[..., None] * 60)
zona('foto_panino', 672, 362, 170, 150, luce(pan, .9, 1.1))
# ---- tela a righe ----
x = np.arange(320); col = np.where((x // 20 % 2 == 0)[None, :, None], np.array([[[34, 32, 158]]]), np.array([[[206, 228, 238]]])).astype(np.float32); t = np.repeat(col, 128, 0) * (.90 + .10 * np.linspace(0, 1, 128)[:, None, None]); zona('righe', 0, 642, 320, 128, consumata(t, .05))
# ---- quadri dei pittori: scorci dipinti dalle nostre foto ----
def dipinto(im, w, h, seme):
    r = np.random.default_rng(seme); q = cv2.resize(np.clip(im, 0, 255).astype(np.uint8), (w * 2, h * 2), interpolation=cv2.INTER_AREA); q = cv2.pyrMeanShiftFiltering(q, 9, 26); hsv = cv2.cvtColor(q, cv2.COLOR_BGR2HSV).astype(np.float32); hsv[..., 1] *= 1.35; q = cv2.cvtColor(np.clip(hsv, 0, [179, 255, 255]).astype(np.uint8), cv2.COLOR_HSV2BGR).astype(np.float32)
    g = cv2.GaussianBlur(r.normal(size=q.shape[:2]).astype(np.float32), (0, 0), sigmaX=4, sigmaY=1.1); q = q * (1 + g[..., None] * .35); q[:6] = q[-6:] = (228, 240, 246); q[:, :6] = q[:, -6:] = (228, 240, 246); return q
rv, pv = leggi('.cache/tex/riva.png'), leggi('.cache/tex/pv.png'); du = F('Firenze_Cattedrale_di_Santa_Maria_del_Fiore'); pr = leggi('.cache/tex/_pv_raw.png'); gz = F('Firenze_Arno_15')
zona('q0', 324, 642, 172, 128, dipinto(pr[60:860, 900:2020], 172, 128, 1)); zona('q1', 500, 642, 168, 128, dipinto(gz[620:1500, 900:2060], 168, 128, 2)); h_, w_ = du.shape[:2]; zona('q2', 672, 516, 128, 170, dipinto(du[int(h_ * .02):int(h_ * .72), int(w_ * .25):int(w_ * .78)], 128, 170, 3)); zona('q3', 804, 516, 200, 140, dipinto(pr[60:800, 2000:3060], 200, 140, 4)); zona('q4', 846, 362, 178, 150, dipinto(F('Firenze_Ponte_Vecchio_Vista_sul_Arno_7')[200:1750, 1500:3340], 178, 150, 5))
# ---- espositore di cartoline ----
c = np.full((256, 176, 3), 40, np.uint8); fonti = [pr[60:860, 900:2020], gz[620:1500, 900:2060], du[int(h_ * .02):int(h_ * .5), int(w_ * .1):int(w_ * .95)], pr[60:700, 200:1100], F('Firenze_Ponte_Vecchio_Vista_sul_Arno_7')[200:1750, 300:2140], pr[60:800, 2000:3060]]
for i in range(6):
    for j in range(4): q = cv2.resize(fonti[(i * 5 + j * 2 + i // 2) % 6], (40, 37), interpolation=cv2.INTER_AREA).astype(np.float32); q[:2] = q[-2:] = 245; q[:, :2] = q[:, -2:] = 245; c[3 + i * 42:3 + i * 42 + 37, 3 + j * 43:3 + j * 43 + 40] = np.clip(q * 1.1, 0, 255)
zona('cartoline', 804, 660, 176, 256, c)
zona('pane', 0, 774, 200, 100, luce(q4(p, [(452 * 1.8, 190 * 1.8), (700 * 1.8, 190 * 1.8), (700 * 1.8, 290 * 1.8), (452 * 1.8, 290 * 1.8)], 400, 200), .8)); # pentola: acciaio vero, il giro si chiude specchiando la foto
pe = q4(p, [(80 * 1.8, 672 * 1.8), (178 * 1.8, 672 * 1.8), (178 * 1.8, 752 * 1.8), (80 * 1.8, 752 * 1.8)], 160, 130); zona('pentola', 304, 774, 256, 100, luce(np.concatenate([pe, pe[:, ::-1]], 1), .62, .8))
b_ = np.full((96, 96, 3), (40, 84, 138), np.float32); g_ = cv2.GaussianBlur(rng.normal(size=(96, 96)).astype(np.float32), (0, 0), 5); zona('brodo', 204, 774, 96, 96, b_ * (1 + g_[..., None] * 2.2))
scrivi('.cache/tex/banco.png', A); json.dump(Z, open('.cache/tex/banco.json', 'w')); scrivi('shots/banco.jpg', A); print(len(Z), 'zone')
