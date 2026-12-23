"""La cattedrale in fondo a via dei Servi, montata da foto libere scattate dalla strada stessa:
cupola e lanterna (Firenze_Cattedrale...), tamburo (Cúpula_Duomo_03 e Dome_..._06), tribuna (Cúpula_Duomo_02).
-> .cache/tex/duomo.png + duomo.json (contorni in metri e coordinate della texture)"""
import sys, glob, json; sys.path.insert(0, 'blender/foto')
from raddrizza import *
A, B, C, D = (leggi(glob.glob(f'.cache/foto/{n}.jpg')[0]) for n in ('Firenze_Cattedrale*', 'Dome_of_Santa_Maria_del_Fiore_Florence_06', 'C*pula_Duomo_02', 'C*pula_Duomo_03'))
X0, X1, Y0, Y1 = -110, 1600, 110, 2720; W, H = X1 - X0, Y1 - Y0; CX = 745
base = lambda x: 1772 + 78 * ((np.asarray(x, float) - CX) / 810) ** 2
lab = lambda im: cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32)
def tono(im, rif, m=None, f=(.9, .8, .8), k=(1, 1, 1)):
    """porta colori e contrasto di im verso quelli di rif"""
    a, r = lab(im), lab(rif).reshape(-1, 3); z = a[m] if m is not None else a.reshape(-1, 3)
    for c in range(3): s = 1 + (r[:, c].std() / (z[:, c].std() + 1e-3) * k[c] - 1) * f[c]; a[..., c] = (a[..., c] - z[:, c].mean()) * s + z[:, c].mean() + (r[:, c].mean() - z[:, c].mean()) * f[c]
    return cv2.cvtColor(np.clip(a, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR)
# --- cupola: la parte sinistra, fuori foto o coperta dai tetti, viene dalla destra specchiata
a = np.zeros((1900, W, 3), np.uint8); a[:, 110:110 + 1490] = A[110:2010, 0:1490]; a[:, 110:110 + 1600 - 0] = A[110:2010, 0:1600]
spec = cv2.resize(A[110:2010, 985:1590][:, ::-1], (448, 1900), interpolation=cv2.INTER_AREA); m = np.zeros((1900, W), np.float32)
y = np.arange(1900) + 110; bordo = np.interp(y, [0, 1330, 1420, 1690, 2100], [-400, -400, 60, 352, 352]); m[:] = np.arange(W)[None] - 110 < bordo[:, None]; m = cv2.GaussianBlur(m, (0, 0), 2)[..., None]
sin = a.copy(); vis = a[1290:1400, 110 + 130:110 + 330].reshape(-1, 3).astype(np.float32); pp = spec[1180:1290, 210:410].reshape(-1, 3).astype(np.float32)
spec = np.clip(spec.astype(np.float32) * np.median(vis, 0) / np.median(pp, 0), 0, 255); sin[:, 355 + 110 - 448:355 + 110] = spec; a = (a * (1 - m) + sin * m).astype(np.uint8)
dx = [(748, 133), (775, 215), (786, 250), (765, 285), (813, 455), (862, 450), (872, 549), (886, 566), (868, 598), (872, 693), (908, 746), (942, 788), (962, 838), (972, 879), (1056, 946), (1141, 1041), (1225, 1147), (1310, 1274), (1384, 1400), (1458, 1548), (1511, 1675), (1556, 1800)]
sx = [(-88, 1800), (-48, 1675), (18, 1548), (95, 1400), (169, 1263), (254, 1147), (338, 1041), (423, 957), (507, 893), (530, 838), (556, 788), (590, 746), (618, 693), (622, 598), (606, 566), (620, 549), (634, 450), (690, 455), (735, 285), (714, 250), (725, 215)]
P = np.array(dx + sx) - (X0, 110); s = .5; pic = cv2.resize(a, None, fx=s, fy=s, interpolation=cv2.INTER_AREA); f = np.zeros(pic.shape[:2], np.uint8); cv2.fillPoly(f, [np.round(P * s).astype(int)], 1)
k = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n)); g = np.where(cv2.erode(f, k(17)) > 0, 1, np.where(cv2.dilate(f, k(19)) > 0, 3, 0)).astype(np.uint8); g[(g == 3) & (f > 0)] = 3; g[int(1640 * s):][f[int(1640 * s):] > 0] = 1
sc = cv2.erode(f, k(3)) > 0; g[(g == 3) & sc] = 3
cv2.grabCut(pic, g, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK); al = np.isin(g, (1, 3)).astype(np.uint8); n, lb, st, _ = cv2.connectedComponentsWithStats(al); al = (lb == 1 + st[1:, 4].argmax()).astype(np.uint8); al = cv2.morphologyEx(al, cv2.MORPH_CLOSE, k(5))
ys = np.where(al.any(1))[0]; al = cv2.resize(al * 255, (W, 1900), interpolation=cv2.INTER_LINEAR)
fm = al > 128; rosso = lab(a)[..., 1] > 140
tc = tono(a, B[700:1140, 1010:1290], fm & rosso, (.55, .55, .5)); mr = cv2.GaussianBlur((lab(a)[..., 1] > 135).astype(np.float32), (0, 0), 1.6)[..., None]
bi = np.clip(255 * (a / 255.) ** .86 * np.array([.93, 1.0, 1.05]), 0, 255); a = np.clip(tc * mr + bi * (1 - mr), 0, 255).astype(np.uint8)
# si allunga verso il basso ai lati: da sotto, la base della cupola appare curva
xx, yy = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(1900, dtype=np.float32)); t = np.clip((yy + 110 - 880) / (1772 - 880), 0, 1.3); g = 78 * ((xx + X0 - CX) / 810) ** 2 * t; q = dict(borderMode=cv2.BORDER_REPLICATE)
a = cv2.remap(a, xx, yy - g, cv2.INTER_CUBIC, **q); al = cv2.remap(al, xx, yy - g, cv2.INTER_LINEAR)
T = np.zeros((H, W, 3), np.float32); M = np.zeros((H, W), np.float32); T[:1900] = a; M[:1900] = al / 255.
u = np.arange(W) + X0; sotto = (np.arange(H)[:, None] + Y0) > base(u)[None]; M[sotto] = 0
# --- tamburo: faccia frontale e facce laterali
Bw = B; fr = D[1085:1500, 505:1045].copy(); fr[:, :270] = fr[:, 270:540][:, ::-1]; fr = tono(fr, B[1160:1500, 1050:1330], None, (.95, .7, .95))
def faccia(im, src, dst):
    h = cv2.getPerspectiveTransform(np.float32(src), np.float32([(x - X0, y - Y0) for x, y in dst])); w = cv2.warpPerspective(im, h, (W, H), flags=cv2.INTER_AREA if False else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); z = np.zeros((H, W), np.float32); cv2.fillConvexPoly(z, np.round([(x - X0, y - Y0) for x, y in dst]).astype(int), 1, cv2.LINE_AA)
    zz = z[..., None]; T[:] = T * (1 - zz) + w * zz; M[:] = np.maximum(M, z)
HT = 520; b = lambda x, d=0: float(base(x)) + d
def giu(x): return b(x) + HT - 26 * ((x - CX) / 810) ** 2
bb = B.copy(); bb[1290:1600, 1212:1400] = np.where(np.arange(1212, 1400)[None, :, None] > 1290, cv2.warpPerspective(B, np.float32([[-1, 0, 2 * 1212], [.29, 1, -.29 * 1212], [0, 0, 1]]), (1920, 2880), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)[1290:1600, 1212:1400], B[1290:1600, 1212:1400])
Q = [(1046, 1150), (1395, 1238), (1395, 1572), (1046, 1528)]
faccia(bb, Q, [(988, b(988) - 6), (1556, b(1556) - 4), (1556, giu(1556)), (988, giu(988))]); faccia(bb, Q, [(350, b(350) - 6), (-86, b(-86) - 4), (-86, giu(-86)), (350, giu(350))])
faccia(fr, [(8, 6), (532, 24), (532, 392), (8, 372)], [(346, b(346) - 6), (992, b(992) - 6), (992, giu(992)), (346, giu(346))])
# piano sotto il tamburo: marmi in fascia, più scuri
z = T[int(giu(700)) - Y0 - 300:int(giu(700)) - Y0 - 14, 860 - X0 - 0:985 - X0].copy(); fas = np.concatenate([z, z[:, ::-1]] * 8, 1)[:, :W]
for i, y0 in enumerate((2300, 2570)):
    y0 -= Y0; h = min(270, H - y0); mm = (M[y0:y0 + h] < .5); mm[:, :40] = False; mm[:, W - 60:] = False; r = T[y0:y0 + h]; r[mm] = (cv2.resize(fas, (W, 270))[:h] * (.86, .84)[i])[mm]; M[y0:y0 + h][mm] = 1
# --- tribuna: metà sinistra visibile, specchiata sull'asse
CT = 1311; C = C.astype(np.uint8); C1 = C.copy()
for y in range(1855, 2150):          # qui la gronda di destra copre l'asse: si restringe verso il centro
    c = 26 * min(1, (y - 1855) / 25, (2150 - y) / 25); xs = np.linspace(CT - 170, CT - c, 170).astype(np.float32); C1[y, CT - 170:CT] = cv2.remap(C[y:y + 1], xs[None], np.zeros((1, 170), np.float32), cv2.INTER_LINEAR)[0]
for y in range(1850, 2860): C1[y, CT - 230:CT - 172] = C1[y, CT - 172:CT - 114][::-1]
tr = C1[1530:2850, CT - 230:CT].copy(); tr[:250] = tono(tr[:250], B[1580:1720, 1090:1215], None, (.9, .7, .9)); tr[250:] = tono(tr[250:], B[2030:2440, 1122:1290], None, (.95, .7, .9)); tr = np.clip(255 * (tr / 255.) ** .85, 0, 255).astype(np.uint8); mt = np.zeros(tr.shape[:2], np.uint8)
cont = [(230, 12), (205, 18), (165, 34), (120, 66), (80, 108), (50, 156), (32, 205), (22, 262), (14, 268), (14, 325), (30, 340), (30, 420), (30, 640), (30, 1320), (230, 1320)]; cv2.fillPoly(mt, [np.array(cont)], 255)
# a sinistra, dove la copre la casa gialla, il muro si ripete

tr = np.concatenate([tr, tr[:, ::-1]], 1); mt = np.concatenate([mt, mt[:, ::-1]], 1)
ala = np.concatenate([tr[640:, 60:230], tr[640:, 60:230][:, ::-1]], 1)                       # corpo delle cappelle ai due lati
# --- atlante 1024 x 1024
AT = np.zeros((1024, 1024, 3), np.uint8); out = {}
def posa(nome, im, ma, x, y, w, ppm, cx, y_terra):
    e = w / im.shape[1]; h = int(round(im.shape[0] * e)); im = np.clip(im, 0, 255).astype(np.uint8); ma = (ma > (.5 if ma.dtype == np.float32 else 127)).astype(np.uint8)
    cs, _ = cv2.findContours(ma, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); c = max(cs, key=cv2.contourArea); c = cv2.approxPolyDP(c, 1.6, True)[:, 0].astype(float)
    im = cv2.inpaint(cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA), 1 - cv2.erode(cv2.resize(ma, (w, h), interpolation=cv2.INTER_AREA), k(3)) if min(w, h) > 0 else None, 3, cv2.INPAINT_TELEA) if nome != 'ala' else cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA)
    AT[y:y + h, x:x + w] = im; out[nome] = dict(p=[[round((q[0] - cx) / ppm, 3), round((y_terra - q[1]) / ppm, 3)] for q in c], uv=[[round((x + q[0] * e) / 1024, 5), round(1 - (y + q[1] * e) / 1024, 5)] for q in c]); print(nome, len(c), 'punti', (w, h))
PM = 30.0; posa('cupola', T, M, 2, 2, 660, PM, CX - X0, H + 1130); r = 252 / 230; posa('tribuna', tr, mt, 668, 2, 350, PM / r, 230, 1320); posa('ala', ala, np.full(ala.shape[:2], 255, np.uint8), 668, 1010 - int(680 * 230 / 340) + 0, 230 if False else 340, PM / r, 170, 680) if False else None
scrivi('.cache/tex/duomo.png', AT); json.dump(out, open('.cache/tex/duomo.json', 'w')); scrivi('shots/duomo.jpg', AT)
v = T.copy(); v[M < .5] = (235, 190, 150); scrivi('shots/duomo_v.jpg', cv2.resize(v, None, fx=.42, fy=.42, interpolation=cv2.INTER_AREA))
