"""Atlante dei muri di Ponte Vecchio (Corridoio, archi, casa d'angolo, torre dei Mannelli, busto del Cellini, pezzi del kit).
python blender/foto/muri.py -> .cache/tex/muri.png + muri.json (zone in pixel, misure in metri)"""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from muri_orto import *
from botteghe import lin, srgb
from statue import maschera, allarga, contorni
from kit import ph
LATO = 2048; P = 84
A = np.zeros((LATO, LATO, 3), np.uint8); pieno = np.zeros((LATO, LATO), bool); Z, MIS = {}, {}
def zona(n, im, x, y, w=None, h=None, mis=None):
    if w: im = cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA if im.shape[1] > w else cv2.INTER_CUBIC)
    h, w = im.shape[:2]; assert x + w <= LATO and y + h <= LATO, (n, x, y, w, h); assert not pieno[y:y + h, x:x + w].any(), n; A[y:y + h, x:x + w] = np.clip(im, 0, 255); pieno[y:y + h, x:x + w] = True; Z[n] = [x, y, w, h]
    if mis: MIS[n] = mis
INT = lin(np.array([112., 178., 222.]))          # intonaco giallo del Corridoio (bgr): colore comune a tutti i pezzi
def tinta(im, rif, verso=INT, forza=1.):
    """porta il colore di un ritaglio di riferimento a quello voluto"""
    a = lin(im.astype(np.float32)); g = verso / np.median(lin(rif.astype(np.float32)).reshape(-1, 3), 0); return srgb(a * (1 + (g - 1) * forza))
def misto(a, b, m): m = m[..., None]; return a * (1 - m) + b * m
def cuci(pezzi, sfuma=16):
    """affianca strisce alte uguali con una sfumatura sul giunto"""
    out = pezzi[0].astype(np.float32)
    for p in pezzi[1:]: p = p.astype(np.float32); t = np.linspace(0, 1, sfuma)[None, :, None]; m = out[:, -sfuma:] * (1 - t) + p[:, :sfuma] * t; out = np.concatenate([out[:, :-sfuma], m, p[:, sfuma:]], 1)
    return out

# ---- striscia del Corridoio: 24,2 m, dalla tettoia (5,3) alla cornice (11,2) ---------------------------------------------------------------
KU = .813; g = giallo()                                             # la foto è in metri "larghi": KU li rimette giusti
BASSO, GIU = 5.72, .42                               # le tegole vere stanno a 5,72: nel gioco la tettoia attacca a 5,30
def striscia(u0, u1, v0, v1): return cv2.resize(g.taglia(u0 / KU, u1 / KU, v0, v1, 110), (int(round((u1 - u0) * P)), int(round((v1 - v0) * P))), interpolation=cv2.INTER_AREA).astype(np.float32)
U0, L1 = -.82, 12.1; a = striscia(U0, U0 + L1, BASSO, 11.2); h, w = a.shape[:2]; y = lambda v: int(round((11.2 - v) * P)); x = lambda u: int(round((u - U0) * P))
cima = x(8.5); rif = a[y(10.9):y(7.6), x(3.2):x(6.8)]                # intonaco pulito fra i due occhi
q = np.concatenate([rif, rif[:, ::-1], rif], 1); q = np.concatenate([q, q[::-1]], 0)[:h, :w - cima + 60]; m = np.zeros((h, w), np.float32); m[:y(7.42), cima:] = 1; m = cv2.GaussianBlur(m, (0, 0), 7); fondo = a.copy(); fondo[:, cima - 60:] = q[:, -(w - cima + 60):]; a = misto(a, fondo, m)
a[:y(10.88)] = a[y(10.88):y(10.88) + y(10.88)][::-1]                # la cornice la fa la geometria
occhio = a[y(9.75):y(8.2), x(6.95):x(9.05)].copy()
B1 = tinta(a, rif)
# secondo tratto: stesso muro allo specchio, ma con la pietra vera presa sopra altre botteghe
def fascia(k, v1, dv=0): W, _ = misure(k); return cv2.resize(orto(k, .05, W - .05, 5.72 + dv, v1, 110), (int((W - .1) * P), int(1.9 * P)), interpolation=cv2.INTER_AREA)
f = [tinta(fascia(*q), fascia(*q), lin(np.array([138., 164., 182.])), .8) for q in (('b75', 7.22), ('b42', 7.14), ('b44', 7.22), ('b48', 7.24))]; f = cuci(f)[:, :w]; f = np.concatenate([f, f[:, ::-1][:, :max(0, w - f.shape[1])]], 1)
B2 = B1[:, ::-1].copy(); m = np.zeros((h, w), np.float32); m[y(7.16):] = 1; z = np.zeros_like(B2); z[y(7.16):] = f[:h - y(7.16)]; pietra1 = B1[y(6.9):y(6.0)].mean((0, 1)); z[y(7.16):] *= pietra1 / z[y(6.9):y(6.0)].mean((0, 1)); B2 = misto(B2, z, cv2.GaussianBlur(m, (0, 0), 1.5))
corr = cuci([B1, B2], 24); zona('corr', corr, 0, 0, mis=(corr.shape[1] / P, 5.3, 11.2 - GIU))

# ---- campata degli archi: 7,1 m, fino a 11,1; la foto è in scorcio, sopra i capitelli si allunga di 1,192 ------------------------------------
c = archi(); S = 1.192; PA = 82; alto = lambda v: 3.35 + (v - 3.35) * S
su = c.taglia(-.25, 6.85, 3.35, 9.80, 110); su = cv2.resize(su, (int(7.1 * PA), int(round((alto(9.80) - 3.35) * PA))), interpolation=cv2.INTER_AREA).astype(np.float32); su = tinta(su, su[int((alto(9.8) - 7.3) * PA):int((alto(9.8) - 6.6) * PA), 40:-40])
pil = c.taglia(6.36, 7.42, 1.42, 3.35, PA).astype(np.float32); W_, H_ = su.shape[1], int(round(3.35 * PA)); giu = np.zeros((H_, W_, 3), np.float32) + pil[40:].mean((0, 1)); pp = np.concatenate([pil, pil[60:][::-1], pil[60:]], 0)[:H_]; mez = pp.shape[1] // 2; giu[:, :mez] = pp[:, -mez:]; giu[:, -mez:] = pp[:, :mez]
giu = tinta(giu, pil[50:, 14:-22], lin(np.array([112., 136., 156.])), .8); arco = np.concatenate([su, giu], 0); zona('arco', arco, 0, corr.shape[0] + 4, mis=(7.1, 0, arco.shape[0] / PA))

# ---- casa d'angolo -----------------------------------------------------------------------------------------------------------------------------
c = angolo(); a = c.taglia(0, 5.8, 0, 9.35, 90).astype(np.float32); PX = 90; r = lambda u0, v0, u1, v1: (slice(int((9.35 - v1) * PX), int((9.35 - v0) * PX)), slice(int(u0 * PX), int(u1 * PX)))
def sana(da, u, v):      # copia con bordi sfumati
    p = a[r(*da)]; hh, ww = p.shape[:2]; X, Y = int(u * PX), int((9.35 - v) * PX) - hh; gx = np.clip(np.minimum(np.arange(ww) + 1, np.arange(ww)[::-1] + 1) / 7, 0, 1); gy = np.clip(np.minimum(np.arange(hh) + 1, np.arange(hh)[::-1] + 1) / 7, 0, 1); k = np.minimum(gx[None], gy[:, None])[..., None]; k[:, -1:] = k[:, -2:-1]; t = a[Y:Y + hh, X:X + ww]; a[Y:Y + hh, X:X + ww] = t + (p - t) * k[:t.shape[0], :t.shape[1]]
sana((2.0, .02, 2.85, 2.1), 4.93, .02); sana((1.3, .02, 1.95, .9), 0, .02); sana((3.3, 7.6, 4.9, 8.3), 4.86, 7.6) if False else None
a = tinta(a, a[r(.3, 3.0, 2.8, 5.2)], lin(np.array([126., 154., 174.])), .9); x1 = Z['arco'][0] + Z['arco'][2] + 4; y1 = corr.shape[0] + 4; zona('angolo', a, x1, y1, int(5.8 * P), int(9.35 * P), mis=(5.8, 0, 9.35))

# ---- arco su mensole (vicino alla torre dei Mannelli): 3,6 m, da 5,3 a 11,2 ----------------------------------------------------------------------
im = cv2.imread('.cache/commons/m/Ponte_Vecchio_shops_87.jpg').astype(np.float32); PM = 955 / 3.6; x0 = 205 + 0; ym = lambda v: 950 - (v - 5.25) * PM
a = im[0:int(ym(5.3)) + 1, 205:1160]; vt = 5.25 + 950 / PM; cor = lin(a); a = cv2.resize(srgb(cor * .80), (int(3.6 * P), int(round((vt - 5.3) * P))), interpolation=cv2.INTER_AREA).astype(np.float32); a = tinta(a, a[4:14, 20:60], INT, .9)
H_ = int(round(5.9 * P)); f = cv2.resize(rif, (a.shape[1], H_)).astype(np.float32); f = tinta(f, f); m = np.zeros((H_, a.shape[1]), np.float32); m[H_ - a.shape[0] + 10:] = 1; z = f.copy(); z[H_ - a.shape[0]:] = a; a = misto(f, z, cv2.GaussianBlur(m, (0, 0), 4))
oc = tinta(occhio, occhio[:12]); ho, wo = oc.shape[:2]; X, Y = (a.shape[1] - wo) // 2, int((11.2 - 10.0) * P) - ho // 2; yy, xx = np.mgrid[0:ho, 0:wo]; k = np.clip((1 - np.hypot((xx - wo / 2) / (wo / 2), (yy - ho / 2) / (ho / 2))) * 6, 0, 1); a[Y:Y + ho, X:X + wo] = misto(a[Y:Y + ho, X:X + wo], oc, k)
x2 = x1 + Z['angolo'][2] + 4; zona('mens', a, x2, y1, mis=(3.6, 5.3, 11.2))
# ---- torre dei Mannelli (faccia nord): pietra rifatta dove la copre il tetto ---------------------------------------------------------------------
c = torre(); a = c.taglia(0, 7.4, -.9, 8.3, 72).astype(np.float32); hh, ww = a.shape[:2]; PT = 72; R = lambda u0, v0, u1, v1: (slice(int((8.3 - v1) * PT), int((8.3 - v0) * PT)), slice(int(u0 * PT), int(u1 * PT)))
buono = a[R(5.55, 2.5, 7.1, 4.4)]; q = cv2.resize(ph('rustic_stone_wall', 0, 0, 1000, 1000), (ww, ww), interpolation=cv2.INTER_AREA).astype(np.float32); q = np.concatenate([q[::-1], q], 0)[:hh]; q = tinta(q, q, np.median(lin(buono).reshape(-1, 3), 0)); q = buono.mean() + (q - buono.mean()) * .9; m = np.zeros((hh, ww), np.float32); m[R(0, -.9, 7.4, 2.4)] = 1; m[R(0, -.9, 5.4, 4.3)] = 1; m[R(0, -.9, 1.45, 5.7)] = 1; m[R(1.4, 4.2, 1.9, 4.7)] = 1; a = misto(a, q[:hh, :ww], cv2.GaussianBlur(m, (0, 0), 5))
fin = a[R(3.85, 4.6, 5.45, 6.6)]; hf, wf = fin.shape[:2]; X, Y = int(1.35 * PT), int((8.3 - 6.1) * PT); gx = np.clip(np.minimum(np.arange(wf) + 1, np.arange(wf)[::-1] + 1) / 8, 0, 1); gy = np.clip(np.minimum(np.arange(hf) + 1, np.arange(hf)[::-1] + 1) / 8, 0, 1); a[Y:Y + hf, X:X + wf] = misto(a[Y:Y + hf, X:X + wf], fin, np.minimum(gx[None], gy[:, None]))
a = tinta(a, buono, lin(np.array([112., 132., 148.])), .85); x3 = x2 + Z['mens'][2] + 4; zona('torre', a, x3, y1, int(7.4 * 74), int(9.2 * 60), mis=(7.4, 0, 9.2))

# ---- piani bassi del lato ovest: 5,3 -> 7,5 ---------------------------------------------------------------------------------------------------------
def ovest(k, v0, v1): W, _ = misure(k); p = orto(k, .04, W - .04, v0, v1, 110); return cv2.resize(tinta(p, p, lin(np.array([112., 140., 160.])), .95), (int((W - .08) * P), int(2.2 * P)), interpolation=cv2.INTER_AREA)
y2 = y1 + max(Z['mens'][3], Z['torre'][3]) + 4; o1 = cuci([ovest('b43', 5.84, 7.34), ovest('b49', 6.16, 7.58), ovest('b88', 6.02, 7.24)], 10); o2 = cuci([ovest('b51', 6.2, 7.62), ovest('b47', 6.0, 7.40), ovest('b43', 5.84, 7.34)[:, ::-1]], 10)
zona('ov0', o1[:, :900], x2, y2, mis=(min(900, o1.shape[1]) / P, 5.3, 7.5)); zona('ov1', o2[:, :900], x2, y2 + 190, mis=(min(900, o2.shape[1]) / P, 5.3, 7.5))
# ---- casa piu' alta: 5,3 -> 10,9 ---------------------------------------------------------------------------------------------------------------------
a = orto('b71', 0, 3.7, 5.9, 8.62, 110).astype(np.float32); a = tinta(a, a[60:120], INT, .5); y3 = max(Z['arco'][1] + Z['arco'][3], Z['ov1'][1] + Z['ov1'][3]) + 4; zona('alta', a, 0, y3, int(3.7 * P), int(2.72 * P), mis=(3.7, 5.3, 8.02))

# ---- busto del Cellini ----------------------------------------------------------------------------------------------------------------------------------
im = leggi_foto('Raffaello_Romanelli_monumento_a_Benvenuto_Cellini_1901_01_con_base_di')[215:1025, 780:1140]; h, w = im.shape[:2]; F = lambda x0, y0, x1, y1: ((x0 - 780) / 360, (y0 - 215) / 810, (x1 - 780) / 360, (y1 - 215) / 810)
f = maschera(im, F(790, 225, 1110, 1018), dentro=[F(935, 260, 990, 340), F(880, 370, 1040, 430), F(925, 520, 1000, 1000), F(900, 760, 1030, 1010)], fuori=[F(780, 215, 850, 700), F(1070, 215, 1140, 700), F(780, 215, 920, 330), F(1010, 215, 1140, 330), F(780, 470, 878, 500), F(1036, 470, 1140, 500)])
PC = 176.; b = allarga(im, f, 18); ys, xs = np.where(f); print('Cellini', xs.min(), xs.max(), ys.min(), ys.max(), 'alto', (ys.max() - ys.min()) / PC)
b = srgb(lin(b.astype(np.float32)) * 1.1) * .76 + 34; wc = int(360 * .78); hc = int(810 * .78); xc = Z['alta'][2] + 4; zona('cellini', b, xc, y3, 264, 594)          # foto a mezzogiorno: ombre meno nere e marmo meno bianco, o alla sera stona
sag = [(bool(e), [[round((x - 180) / PC, 3), round((ys.max() - y) / PC, 3), round(x / w, 4), round(y / h, 4)] for x, y in c]) for e, c in contorni(f, 2.2)]
# ---- pezzi del kit -----------------------------------------------------------------------------------------------------------------------------------------
im = leggi_foto('Raffaello_Romanelli_monumento_a_Benvenuto_Cellini_1901_01_con_base_di'); pq = cv2.warpPerspective(im, cv2.getPerspectiveTransform(np.float32([(0, 0), (520, 0), (520, 144), (0, 144)]), np.float32([(1420, 826), (1910, 832), (1910, 984), (1420, 972)])), (520, 144), flags=cv2.WARP_INVERSE_MAP | cv2.INTER_CUBIC); xk = xc + 268
zona('parapetto', tinta(pq, pq[40:], lin(np.array([108., 132., 150.])), .7), xk, y3); k = cv2.imread('.cache/tex/kit.png'); kz = json.load(open('.cache/tex/kit.json')); K = k.shape[0]
def dal_kit(n): a_, b_, c_, d_ = kz[n]; return k[int(round((1 - d_) * K)):int(round((1 - b_) * K)), int(round(a_ * K)):int(round(c_ * K))]
zona('gronda', dal_kit('gronda'), xk, y3 + 148, 520, 72); cor = tinta(striscia(-.8, 6.2, 11.12, 11.62), rif, forza=.6); zona('cornice', cor, xk, y3 + 224, 520, 44)
pl = tinta(cv2.resize(rif, (260, 236)), rif); zona('muro', pl, xk, y3 + 272)
zona('coppo', dal_kit('coppo'), xk + 264, y3 + 272, 124, 124); zona('pietra', tinta(ph('large_sandstone_blocks_01', 100, 100, 700, 700), ph('large_sandstone_blocks_01', 100, 100, 700, 700), lin(np.array([120., 146., 164.]))), xk + 392, y3 + 272, 128, 124)
for i, (n, c_) in enumerate((('trave', None), ('grondaia', None), ('rame', None), ('ferro', None))): zona(n, dal_kit(n), xk + 264 + i * 66, y3 + 400, 62, 108)
zona('finestra', np.zeros((8, 8, 3), np.uint8) + np.array([120, 200, 255], np.uint8), xk + 392 + 136, y3 + 400, 40, 108) if False else None
def persiana(w, h):
    a = np.zeros((h, w, 3), np.float32) + np.array([48., 78, 58]); st = np.arange(h) % 9; a *= (.62 + .5 * (st / 9))[:, None, None]; a[:, :5] = a[:, -5:] = a[:6] = a[-6:] = (44, 74, 54); a[:, w // 2 - 3:w // 2 + 3] = (36, 60, 44); return a
zona('persiana', persiana(96, 144), xk + 524, y3); zona('legno', tinta(ph('oak_wood_planks', 200, 200, 600, 600), ph('oak_wood_planks', 200, 200, 600, 600), lin(np.array([40., 62., 92.]))), xk + 524, y3 + 148, 128, 120)
# ---- Ponte Santa Trinita al tramonto: si vede solo quando la camera gira; ritagliato sul profilo dei tetti
im = leggi_foto('Arno_River_Sunet_Florence_Italy_167858785')[250:850, 350:1920]; kt = 800 / im.shape[1]; tr = cv2.resize(im, (800, int(im.shape[0] * kt)), interpolation=cv2.INTER_AREA).astype(np.float32); hh, ww = tr.shape[:2]
prf = [(0, 130), (14, 133), (17, 152), (34, 148), (42, 160), (51, 179), (111, 182), (116, 193), (119, 201), (131, 199), (144, 208), (167, 203), (186, 213), (192, 204), (222, 202), (239, 207), (242, 222), (261, 221), (267, 215), (353, 213), (358, 207), (383, 200), (419, 206), (444, 199), (472, 180), (489, 173), (547, 172), (559, 176), (560, 148), (599, 138), (603, 107), (622, 102), (623, 85), (667, 82), (692, 88), (697, 77), (717, 71), (747, 72), (750, 82), (769, 82), (775, 78), (799, 82)]
prf = [(x * 1.0, y * 1.0) for x, y in prf]; X, Y = 1240, 1434; tr[182:196, 742:792] = cv2.GaussianBlur(tr, (0, 0), 6)[182:196, 742:792]; zona('trinita', srgb(lin(tr) * 1.5), X, Y); TRI = [[round(x / 799, 4), round(1 - y / hh, 4)] for x, y in prf]; print('trinita', ww, hh)
_, lab = cv2.distanceTransformWithLabels((~pieno).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); T = np.zeros((lab.max() + 1, 3), np.uint8); T[lab[pieno]] = A[pieno]; A[~pieno] = T[lab[~pieno]]
cv2.imwrite('.cache/tex/muri.png', A); json.dump(dict(lato=LATO, zone=Z, mis=MIS, cellini=sag, trinita=TRI), open('.cache/tex/muri.json', 'w')); cv2.imwrite('shots/pv/atlante_b.jpg', A, [1, 88]); print({k: v for k, v in Z.items()}, 'fine a', max(v[1] + v[3] for v in Z.values()))
