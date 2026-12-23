"""Facciata con il sottopasso che porta all'Arno: i piani alti sono quelli veri della facciata 22, il piano terra
diventa intonaco con un grande arco di bugne in pietra. -> .cache/tex/f_volta.png e voce 'volta' in facciate.json"""
import sys, json; sys.path.insert(0, 'blender/foto')
from raddrizza import *
F = json.load(open('.cache/tex/facciate.json')); r = F['22']; im = leggi('.cache/tex/f_22.png').astype(np.float32); H, W = im.shape[:2]; q = H / r['h']; rng = np.random.default_rng(5)
lin = lambda a: (np.clip(a, 0, 255) / 255.) ** 2.2
U, V = np.meshgrid((np.arange(W) + .5) / q, (H - np.arange(H) - .5) / q); uc = W / q / 2
# intonaco del piano terra
p = cv2.resize(leggi('.cache/ph/plastered_wall_03_d.jpg'), None, fx=.42, fy=.42, interpolation=cv2.INTER_AREA).astype(np.float32); p = np.tile(p, (3, 3, 1))[:H, :W]
z = im[int(H - 10.6 * q):int(H - 8.9 * q), 60:W - 60]; m = z.reshape(-1, 3).mean(0) * .97; l = cv2.GaussianBlur(p, (0, 0), 60); p = ((p / l).mean(-1, keepdims=True) - 1) * .55 + 1
g = cv2.resize(rng.random((9, 14)).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC) - .5; base = m * p * (1 + .10 * g[..., None])
sporco = np.exp(-V / .55) * .34 + np.exp(-np.abs(V - 6) / .4) * .10; base = base * (1 - sporco[..., None] * np.array([1.12, 1.0, .92]))
k = 1 / (1 + np.exp(-(V - 5.98) * 40)); im = im * k[..., None] + base * (1 - k[..., None])
# arco: conci alternati, con giunti in ombra
s = cv2.resize(leggi('.cache/ph/old_sandstone_02_d.jpg'), (900, 900), interpolation=cv2.INTER_AREA).astype(np.float32); s = np.tile(s, (3, 3, 1)); s = s / cv2.GaussianBlur(s, (0, 0), 70) ; pietra = np.array([112, 143, 158.])
Y0, R0, R1 = 2.6, 2.72, 3.25; dx, dy = U - uc, V - Y0; rad = np.where(dy > 0, np.hypot(dx, dy), np.abs(dx)); ang = np.arctan2(np.maximum(dy, 0), dx)
nc = 17; ic = np.floor(ang / np.pi * nc).astype(int); ih = np.floor(V / .52).astype(int); lungo = np.where(dy > 0, ic % 2, ih % 2); est = R1 + lungo * .0; anello = (rad > R0 - .25) & (rad < est); giro = np.where(dy > 0, ic + 40, ih + 100 * (dx > 0))
tono = np.array([rng.uniform(.86, 1.12) for _ in range(300)])[giro % 300]; off = (giro * 137) % 700
yy, xx = np.mgrid[0:H, 0:W]; tex = s[(yy + off) % s.shape[0], (xx + off * 3) % s.shape[1]]
d = np.where(dy > 0, np.abs((ang / np.pi * nc) % 1 - .5) * 2, np.abs((V / .52) % 1 - .5) * 2); passo = np.where(dy > 0, np.pi * rad / nc, .52); gi = np.clip((1 - d) * passo / 2 / .012, 0, 1); bordo = np.clip(np.minimum(est - rad, .5) / .014, 0, 1)
col = pietra * tex * tono[..., None] * (.35 + .65 * np.minimum(gi, bordo))[..., None] * (1 - .25 * np.exp(-V / .4))[..., None]
a = anello[..., None]; im = np.where(a, col, im); om = (rad >= est) & (rad < est + .05) & (V < 5.9); im[om] *= .72
scrivi('.cache/tex/f_volta.png', np.clip(im, 0, 255).astype(np.uint8)); v = dict(r); F['volta'] = v; json.dump(F, open('.cache/tex/facciate.json', 'w'), indent=1); scrivi('shots/volta.jpg', cv2.resize(np.clip(im, 0, 255).astype(np.uint8), None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)); print(im.shape)
