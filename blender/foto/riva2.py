"""La riva di Borgo San Jacopo vista dal ponte, nella luce della sera, e Ponte Santa Trinita al tramonto.
python blender/foto/riva2.py -> .cache/tex/riva2.png (2048x800) + riva2.json: strisce con il profilo dei tetti, in metri"""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from muri_orto import *
from botteghe import lin, srgb
LX, LY, P = 2048, 800, 21.5
def rdp(p, e):
    a, b = p[0], p[-1]; d = b - a; l = np.hypot(*d) + 1e-9; q = np.abs(d[0] * (p[:, 1] - a[1]) - d[1] * (p[:, 0] - a[0])) / l; i = int(q.argmax()); return np.array([a, b]) if q[i] < e or len(p) < 3 else np.concatenate([rdp(p[:i + 1], e)[:-1], rdp(p[i:], e)])
def profilo(im, cielo, chiudi=9):
    """per ogni colonna il primo pixel che non è cielo (antenne e fili esclusi)"""
    m = (~cielo(im.astype(np.float32))).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, chiudi), np.uint8)); n, l, st, _ = cv2.connectedComponentsWithStats(m); m = l == 1 + int(np.argmax(st[1:, 4])); return m.argmax(0).astype(float)
A = np.zeros((LY, LX, 3), np.uint8); S = {}
def striscia(nome, im, x, y, ppm, cielo, eps):
    """im già in scala; ppm = pixel per metro; il piede sta in basso"""
    h, w = im.shape[:2]; top = profilo(im, cielo); t = np.arange(h)[:, None]; giu = np.minimum(top + 2, h - 1).astype(int); col = im[giu, np.arange(w)]; a = np.where((t < top[None] + 1.5)[..., None], col[None], im); A[y:y + h, x:x + w] = np.clip(a, 0, 255)
    p = rdp(np.stack([np.arange(w, dtype=float), np.minimum(top + 1.0, h - 2)], 1), eps); S[nome] = dict(zona=[x, y, w, h], largo=w / ppm, alto=h / ppm, profilo=[[round(a / ppm, 3), round((h - b) / ppm, 3), round(a / w, 5), round(b / h, 5)] for a, b in p]); print(nome, w, h, 'punti', len(p), 'alto', round(h / ppm, 1))
azzurro = lambda s: (s[..., 0] > s[..., 2] + 18) & (s[..., 0] > 150) & (s[..., 1] > 118)
im = leggi_foto('Borgo_San_Jacopo_case_e_palazzi_affacciati_sull_arno_00')[210:1938, 960:3640]; k = P / 45.; a = cv2.resize(im, (int(im.shape[1] * k), int(im.shape[0] * k)), interpolation=cv2.INTER_AREA); a = a[-LY:]; striscia('case', a, 0, LY - a.shape[0], P, azzurro, 1.1)
im = leggi_foto('Borgo_San_Jacopo_case_e_palazzi_affacciati_sull_arno_01')[250:1452, 2132:3160]; k = P / 34.; b = cv2.resize(im, (int(im.shape[1] * k), int(im.shape[0] * k)), interpolation=cv2.INTER_AREA); b = b[-LY:]; yb = 622 - (LY - b.shape[0]); b[yb - 8:yb + 7, 222:330] = b[yb - 14:yb - 13, 222:330]          # via l'insegna vera
striscia('chiare', b, a.shape[1] + 4, LY - b.shape[0], P, azzurro, 1.1)
print('largo usato', a.shape[1] + 4 + b.shape[1])
cv2.imwrite('.cache/tex/riva2.png', A); json.dump(dict(lx=LX, ly=LY, strisce=S), open('.cache/tex/riva2.json', 'w')); q = A.copy()
for s in S.values():
    x, y, w, h = s['zona']; p = np.array([[x + u * w, y + v * h] for _, _, u, v in s['profilo']], np.int32); cv2.polylines(q, [p], False, (0, 0, 255), 1)
cv2.imwrite('shots/pv/riva2.jpg', q, [1, 88])
