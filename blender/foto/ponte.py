"""Ponte Vecchio visto dal Lungarno degli Uffizi: dall'ortofoto (30 px per unità, 1 unità = .87 m) alla texture del gioco e al profilo dei tetti.
Uso: python blender/foto/ponte.py -> .cache/tex/pv.png (2048x512) + pv.json"""
import sys, json; sys.path.insert(0, 'blender/foto')
from raddrizza import *
im = leggi('.cache/tex/_pv_raw.png')[0:882, 0:3528].copy(); H, W = im.shape[:2]; PX = 30.
B, G, R = (im[..., k].astype(int) for k in range(3)); cielo = (B - R > 14) & (B > 135); cielo[150:] = False
pieno = cv2.morphologyEx((~cielo).astype(np.uint8), cv2.MORPH_OPEN, np.ones((7, 7), np.uint8)); n, lb, st, _ = cv2.connectedComponentsWithStats(pieno); ok = np.zeros(n, bool); ok[1:] = st[1:, 4] > 5000; pieno = ok[lb]
top = np.where(pieno.any(0), pieno.argmax(0), 95).astype(np.float32); top[800:1250] = np.minimum(np.maximum(top[800:1250], 92), 96)          # la gru si toglie
top = cv2.erode(cv2.dilate(top[None], np.ones((1, 5))), np.ones((1, 5)))[0]
md = cv2.medianBlur(np.clip(top, 0, 255).astype(np.uint8)[None].repeat(3, 0), 201)[1].astype(np.float32); top[1240:3270] = md[1240:3270]
# sopra il profilo si stira la tegola: nessun orlo azzurro
yy = np.arange(H)[:, None]; src = np.maximum(yy, np.minimum(top[None] + 3, H - 1)).astype(int); im = np.take_along_axis(im, src[..., None].repeat(3, 2), 0)
# profilo semplificato (u, v)
def rdp(p, e):
    a, b = p[0], p[-1]; d = b - a; L = np.hypot(*d) + 1e-9; q = np.abs(d[0] * (p[:, 1] - a[1]) - d[1] * (p[:, 0] - a[0])) / L; i = int(q.argmax()); return np.array([a, b]) if q[i] < e else np.concatenate([rdp(p[:i + 1], e)[:-1], rdp(p[i:], e)])
p = np.stack([np.arange(W), top + .5], 1); P = rdp(p, 1.6); u = -6 + P[:, 0] / PX; v = 29 - P[:, 1] / PX
im = cv2.resize(im, (2048, 512), interpolation=cv2.INTER_AREA); scrivi('.cache/tex/pv.png', im); json.dump(dict(u=[-6, -6 + W / PX], v=[29 - H / PX, 29], profilo=np.round(np.stack([u, v], 1), 3).tolist()), open('.cache/tex/pv.json', 'w')); print('profilo', len(P), 'punti'); 
q = im.copy(); cv2.polylines(q, [np.int32(np.stack([P[:, 0] * 2048 / W, P[:, 1] * 512 / H], 1))], False, (0, 0, 255), 1); scrivi('shots/pv.jpg', q[:200])
