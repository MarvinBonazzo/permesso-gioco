"""L'altra riva dell'Arno, vista dal Lungarno degli Uffizi: palazzi, argine, Ponte alle Grazie e colline, tutto da foto libere.
Uso: python blender/foto/riva.py -> .cache/tex/riva.png (atlante) + riva.json (zone, profili, disposizione)
Ogni palazzo è un rettangolo di foto raddrizzato (4 angoli); il cielo si toglie seguendo il profilo dei tetti, colonna per colonna."""
import sys, glob, json; sys.path.insert(0, 'blender/foto')
from raddrizza import *
D = '.cache/foto/'; PM = 15.0; W = H = 2048
F = {k: leggi(glob.glob(D + n + '.jpg')[0]) for k, n in dict(b='Florence_Italy_panoramio_166', t='Florence_Italy_panoramio_106', z='Firenze_Arno_15', v='Firenze_Ponte_Vecchio_Vista_sul_Arno_7', g='Ponte_alle_grazie_visto_dal_fiume_02').items()}
lab = lambda im: cv2.cvtColor(np.clip(im, 0, 255).astype(np.uint8), cv2.COLOR_BGR2LAB).astype(np.float32)
rgb = lambda a: cv2.cvtColor(np.clip(a, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR)
def quadro(im, c, w, h, ppm=PM, ss=2):
    """c = angoli nella foto (alto sx, alto dx, basso dx, basso sx) -> immagine w x h metri"""
    X, Y = int(round(w * ppm)), int(round(h * ppm)); M = cv2.getPerspectiveTransform(np.float32([(0, 0), (X * ss, 0), (X * ss, Y * ss), (0, Y * ss)]), np.float32(c))
    k = max(1, (abs(c[1][0] - c[0][0]) / X / ss)); q = cv2.GaussianBlur(im, (0, 0), .45 * k) if k > 1.3 else im
    return cv2.resize(cv2.warpPerspective(q, M, (X * ss, Y * ss), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE), (X, Y), interpolation=cv2.INTER_AREA)
def tinta(im, luce=1., sat=1., gamma=1., bil=(1, 1, 1)):
    a = (np.clip(im, 0, 255) / 255.) ** gamma * luce * np.array(bil[::-1]); g = a @ np.array([.11, .59, .30]); a = g[..., None] + (a - g[..., None]) * sat; return np.clip(a * 255, 0, 255).astype(np.uint8)
def verso(im, src, rif, f=(.9, .9, .9)):
    a, s, r = lab(im), lab(src).reshape(-1, 3), lab(rif).reshape(-1, 3)
    for c in range(3): k = 1 + (r[:, c].std() / (s[:, c].std() + 1e-3) - 1) * f[c]; a[..., c] = (a[..., c] - s[:, c].mean()) * k + s[:, c].mean() + (r[:, c].mean() - s[:, c].mean()) * f[c]
    return rgb(a)
def profilo(sky, passo):
    """dalla maschera del cielo alla quota (in righe) dove comincia la roba solida, colonna per colonna"""
    h, w = sky.shape; pieno = cv2.morphologyEx((~sky).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); n, lb, st, _ = cv2.connectedComponentsWithStats(pieno); ok = np.zeros(n, bool); ok[1:] = (st[1:, 4] > 60) & (st[1:, 1] + st[1:, 3] > h * .6); pieno = ok[lb]
    top = np.where(pieno.any(0), pieno.argmax(0), h - 1); xs = np.arange(0, w + passo, passo); return [int(top[min(w - 1, max(0, x - 0))]) for x in xs], top
P = {}                    # nome -> (immagine, w m, h m, extra)
# --- da quota alta, verso sud: ocra, crema con archi, bianco d'angolo, bianco a sei piani -------------------------------
b = tinta(F['b'], 1.0, 1.06, 1.0)
P['ocra'] = (quadro(b, [(1640, 640), (2748, 640), (2722, 1265), (1652, 1215)], 45, 23), 45, 23); P['archi'] = (quadro(b, [(1255, 790), (1640, 782), (1642, 1214), (1262, 1214)], 16, 17), 16, 17)
P['angolo'] = (quadro(b, [(765, 780), (1250, 772), (1252, 1222), (790, 1218)], 20, 19), 20, 19); P['bianco'] = (quadro(b, [(232, 605), (757, 602), (785, 1212), (282, 1210)], 21.5, 24), 21.5, 24)
P['vicolo'] = (quadro(b, [(2790, 650), (3180, 690), (3180, 1240), (2790, 1230)], 14, 19), 14, 19)
P['tetto'] = (quadro(b, [(1770, 598), (2170, 592), (2170, 622), (1770, 630)], 20, 4), 20, 4); P['muro'] = (quadro(b, [(770, 628), (806, 628), (806, 690), (770, 690)], 4, 6), 4, 6)
# --- timpani: la foto è più fredda, si porta ai colori dell'altra usando il palazzo bianco che c'è in tutte e due
t = verso(F['t'], F['t'][1240:1780, 1880:2360], F['b'][615:1190, 290:750], (.95, 1, 1)); P['timpani'] = (quadro(t, [(1350, 1408), (1857, 1410), (1860, 1800), (1352, 1768)], 20.5, 15.4), 20.5, 15.4)
# --- dal lungarno: rosso, gialli, villa e giardino
z = tinta(F['z'], 1.02, .80, .90, (1.0, .985, 1.0))
P['basso'] = (quadro(z, [(3396, 1258), (3661, 1266), (3661, 1371), (3396, 1371)], 13, 6.6), 13, 6.6); P['rosso'] = (quadro(z, [(2997, 1090), (3398, 1094), (3398, 1373), (2997, 1373)], 17.5, 14), 17.5, 14)
P['rosa'] = (quadro(z, [(2773, 1102), (2997, 1062), (2997, 1373), (2773, 1373)], 9.5, 13), 9.5, 13); P['torre'] = (quadro(z, [(2698, 1026), (2776, 1026), (2776, 1340), (2698, 1340)], 4.2, 16), 4.2, 16)
P['loggia'] = (quadro(z, [(2300, 1106), (2705, 1106), (2705, 1366), (2300, 1366)], 17, 12), 17, 12); P['giallo'] = (quadro(z, [(2026, 1122), (2300, 1118), (2300, 1368), (2026, 1368)], 12, 11.4), 12, 11.4); P['villa'] = (quadro(z, [(1840, 1036), (2025, 1036), (2025, 1368), (1840, 1368)], 8.6, 15), 8.6, 15)
P['spigolo'] = (quadro(z, [(0, 885), (198, 862), (200, 1370), (0, 1372)], 9, 19), 9, 19); P['fianco'] = (quadro(z, [(203, 868), (340, 962), (340, 1352), (203, 1370)], 11, 18), 11, 18)
g = quadro(z, [(360, 990), (1812, 990), (1812, 1382), (360, 1382)], 47, 15); P['giardino'] = (g, 47, 15)
P['argine'] = (quadro(z, [(903, 1383), (3614, 1379), (3614, 1522), (903, 1612)], 80, 9), 80, 9)
q = tinta(F['g'], 1.0, 1.0, .95); P['grazie'] = (quadro(q, [(336, 1392), (3062, 1392), (3062, 1588), (336, 1588)], 100, 8.6, 13), 100, 8.6)
# --- case alte sull'acqua: fuga dei piani a sinistra; le verticali sono già dritte
v = tinta(F['v'], 1.12, .82, .80); xv, yh = 2000 - 1445 / .8, 150 + 1126 / .8; c0 = .01663; f = 2560.; cx = 1920.
def lungo(x): s = c0 * (x - xv); return np.array([(x - cx) / s, f / s])
x0, x1 = 2125., 3839.; A0, A1 = lungo(x0), lungo(x1); L = np.hypot(*(A1 - A0)); n = int(L * PM); hh = int(31 * PM)
xs = np.linspace(x0, x1, 4000); us = np.array([np.hypot(*(lungo(x) - A0)) for x in xs]); X = np.interp((np.arange(n) + .5) / PM, us, xs); V = 23.5 - (np.arange(hh) + .5) / PM; mx = np.repeat(X[None], hh, 0); my = yh - V[:, None] * (c0 * (X - xv))[None]
case = cv2.remap(cv2.GaussianBlur(v, (0, 0), 1.0), mx.astype(np.float32), my.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); P['case'] = (case, L, 31.); print('case alte', round(L, 1), 'm')

# scritte del ristorante: si coprono con la tenda pulita
def pulisci(im, x0, y0, x1, y1, dx0, dy0): im[y0:y1, x0:x1] = im[dy0:dy0 + y1 - y0, dx0:dx0 + x1 - x0].copy()
c = P['case'][0]; yb = lambda q: int(round((23.5 - q) * PM))
def riga(im, x0, x1, v0, v1, col): im[yb(v1):yb(v0), int(x0 * PM):int(x1 * PM)] = np.clip(np.array(col, np.float32) * (1 + .05 * np.random.default_rng(3).normal(size=(yb(v0) - yb(v1), int(x1 * PM) - int(x0 * PM), 1))), 0, 255)

# --- colline: arco visto dal lungarno, da est (a3) a sud-ovest (166). az = gradi da est verso sud, q = gradi sopra l'orizzonte ---
GX, GQ, AZ0, AZ1, Q0, Q1 = 25., 25., -8.4, 150., -1.0, 14.0
def striscia(im, f, cx, y0, x0, x1, az0, kq=1., dir=1):
    """campiona la foto in gradi: colonne da x0 a x1 a partire da az0"""
    a0, a1 = (np.degrees(np.arctan((x - cx) / f)) for x in (x0, x1)); n = int(round(abs(a1 - a0) * GX)); a = np.linspace(a0, a1, n); X = cx + f * np.tan(np.radians(a)); q = Q1 - (np.arange(int((Q1 - Q0) * GQ)) + .5) / GQ; Y = y0 - q / kq * f / 57.3
    sf = f / 57.3 / GX; return cv2.remap(cv2.GaussianBlur(im, (0, 0), .4 * sf), np.repeat(X[None], len(q), 0).astype(np.float32), np.repeat(Y[:, None], n, 1).astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE), az0 + abs(a1 - a0)
hs = lambda im: cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(int)
def cielo_b(i): B, G, R = (i[..., k].astype(int) for k in range(3)); return ~((R - B > 4) | (np.maximum(R, B) < 118))
def cielo_z(i): B, G, R = (i[..., k].astype(int) for k in range(3)); return (B - R > 42) & (B > 140)
def cielo_g(i): B, G, R = (i[..., k].astype(int) for k in range(3)); return ((B > 158) & (B - R > 14)) | ((np.minimum(R, B) > 150) & (np.abs(R - B) < 60))
def specchia(im, y, top):
    """sotto la riga y rimette, a specchio, quello che sta fra il profilo e y (mai il cielo)"""
    h, w = im.shape[:2]; y = np.broadcast_to(np.asarray(y, float), (w,)); a = np.minimum(top + 9, y - 6); L = (y - a)[None]; yy = np.arange(h)[:, None].astype(float); q = np.mod(yy - y[None], 2 * L); q = np.where(q > L, 2 * L - q, q); s = np.where(yy > y[None], y[None] - q, yy); return np.take_along_axis(im, np.clip(s, 0, h - 1).astype(int)[..., None].repeat(3, 2), 0)
def orlo(im, top, alto=14):
    """sopra il profilo la foto continua per un po' con quello che c'è sotto, poi tinta unita: niente orlo di cielo sui bordi"""
    h = im.shape[0]; yy = np.arange(h)[:, None]; y = np.maximum(yy, np.minimum(top[None] + 3, h - 1)).astype(int); o = np.take_along_axis(im, y[..., None].repeat(3, 2), 0).astype(np.float32); l = cv2.GaussianBlur(o, (0, 0), 24); return np.clip(np.where((yy < top[None] - alto)[..., None], l[-1:].mean(1, keepdims=True), o), 0, 255).astype(np.uint8)
rq = lambda q: int(round((Q1 - q) * GQ))
g3, a = striscia(tinta(F['g'], 1.0, 1.0, 1.0), 2836., 1824., 1385., 1200, 3560, AZ0); gz, a = striscia(tinta(F['z'], 1.0, .78, .84), 2560., 1920., 1385., 380, 2338, a, .85); gb, a = striscia(F['b'], 3250., 1632., 839., 195, 3262, a)
m3, mz, mb = cielo_g(g3), cielo_z(gz), cielo_b(gb); print('panorama', g3.shape, gz.shape, gb.shape, 'fino a', round(a, 1))

def tetto_di(m, taglia=()):
    _, t = profilo(m, 4); t = t.astype(np.float32)
    for x0, x1 in taglia: t[x0:x1] = np.interp(np.arange(x0, x1), [x0 - 3, x1 + 3], [t[x0 - 3], t[x1 + 3]])
    return t
def panorama():
    t3, tz, tb = tetto_di(m3, [(500, 520)]), tetto_di(mz, [(300, 352)]), tetto_di(mb)
    def col(n, tratti): y = np.full(n, 300); [y.__setitem__(slice(a, b), v) for a, b, v in tratti]; return cv2.GaussianBlur(y[None].astype(np.float32), (0, 0), 3)[0]
    # la collina di sinistra sale piano: la seconda foto si abbassa dove incontra la prima
    n = gz.shape[1]; giu = 92 * np.clip(1 - np.arange(n) / 330., 0, 1) ** 1.6; Y = np.arange(gz.shape[0])[:, None] - giu[None]; B0 = cv2.remap(gz, np.repeat(np.arange(n)[None], gz.shape[0], 0).astype(np.float32), Y.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); tz = tz + giu
    A = specchia(g3, 345, t3); B = specchia(B0, 205 + giu * .8, tz); C = specchia(gb, col(gb.shape[1], [(0, 288, 221), (288, 595, 284), (595, 1102, 224), (1102, 1300, 246)]), tb)
    r = verso(B, B[60:200], C[110:220], (.35, .5, .4)); B = r; r = verso(A, A[230:340, 200:], C[110:220], (.3, .5, .4)); A = r
    C = np.concatenate([C, C[:, ::-1][:, :592]], 1); tb = np.concatenate([tb, tb[::-1][:592]]); out, t = A.astype(np.float32), t3
    for I, ti, k in ((B, tz, 46), (C, tb, 40)):         # giunte sfumate: gli alberi si passano il testimone, il profilo sale o scende piano
        w = np.linspace(0, 1, k); w = w * w * (3 - 2 * w); yy = np.arange(out.shape[0])[:, None]; a, b = out[:, -k:], I[:, :k].astype(np.float32); ca, cb = yy < t[None, -k:] + 2, yy < ti[None, :k] + 2
        m = np.where(ca & ~cb, 1., np.where(cb & ~ca, 0., w[None])); m = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.5)[..., None]; g = a * (1 - m) + b * m; tt = t[-k:] * (1 - w) + ti[:k] * w
        out = np.concatenate([out[:, :-k], g, I[:, k:].astype(np.float32)], 1); t = np.concatenate([t[:-k], tt, ti[k:]])
    return orlo(np.clip(out, 0, 255).astype(np.uint8), t), t + 1.5

if __name__ == '__main__':
    k = sys.argv[1] if len(sys.argv) > 1 else ''
    # scritte: tenda del ristorante e architrave diventano a tinta unita
    riga(c, 41.9, 45.2, -.62, .02, (178, 186, 188)); riga(c, 9.3, 10.9, -.1, .55, (38, 44, 52)); riga(c, 12.2, 13.9, -.1, .55, (38, 44, 52))
    pan, t = panorama(); n = pan.shape[1]; taglio = 2036; righe = [(pan[:, :taglio], 0), (pan[:, taglio - 8:], taglio - 8)]
    sc, tc = profilo(cielo_b(P['case'][0]), 3); P['case'] = (orlo(P['case'][0], tc.astype(np.float32), 8), *P['case'][1:])
    for nome, cc in dict(scuro=(52, 44, 38), asfalto=(126, 122, 114), chiaro=(206, 202, 188), crema=(222, 204, 158), ocrap=(214, 158, 78), rossop=(186, 104, 82)).items(): P['t_' + nome] = (np.clip(np.array(cc[::-1], np.float32) * (1 + .03 * np.random.default_rng(5).normal(size=(24, 24, 1))), 0, 255).astype(np.uint8), 1.6, 1.6)
    AT = np.zeros((H, W, 3), np.uint8); Z = {}; occ = []
    def posa(nome, im):
        h, w = im.shape[:2]; best = None
        for y in sorted({0, *[b for _, _, _, b in occ]}):
            for x in sorted({0, *[c0 for _, _, c0, _ in occ]}):
                if x + w + 4 <= W and y + h + 4 <= H and all(x + w + 4 <= a or x >= c0 or y + h + 4 <= b or y >= d for a, b, c0, d in occ) and (best is None or (y, x) < best): best = (y, x)
        y, x = best; occ.append((x, y, x + w + 4, y + h + 4)); q = cv2.copyMakeBorder(im, 2, 2, 2, 2, cv2.BORDER_REPLICATE); AT[y:y + h + 4, x:x + w + 4] = q; Z[nome] = [x + 2, y + 2, w, h]
    for i, (im, _) in enumerate(righe): posa(f'pan{i}', im)
    for nome, im in sorted(((k, v[0]) for k, v in P.items()), key=lambda q: -q[1].shape[0]): posa(nome, im)
    print('atlante usato fino a', max(o[3] for o in occ), {k: v for k, v in Z.items() if k[:3] == 'pan'})
    gi = [(360, 1130), (385, 1075), (440, 1036), (520, 1052), (530, 1018), (782, 1018), (786, 1048), (935, 1052), (940, 1010), (1052, 1012), (1058, 1056), (1150, 1060), (1165, 1032), (1328, 1038), (1345, 1072), (1430, 1062), (1600, 1068), (1650, 1042), (1720, 1036), (1790, 1058), (1812, 1075)]
    J = dict(zone={k: v for k, v in Z.items()}, dim={k: [v[1], v[2]] for k, v in P.items()}, lato=W, pm=PM, pan=dict(az0=AZ0, gx=GX, gq=GQ, q1=Q1, q0=Q0, tagli=[r[1] for r in righe], n=n, top=[round(float(t[min(n - 1, x)]), 1) for x in range(0, n + 3, 4)], passo=4),
             case=dict(passo=3, top=sc, v1=23.5), giardino=[[round((x - 360) / 1452 * 47, 2), round((1382 - y) / 392 * 15, 2)] for x, y in gi])
    # via le gru dei cantieri: si copia la vegetazione accanto, con i bordi sfumati
    def via(x0, x1, y0, y1, dx):
        pad = 3; a, b = x0 - pad, x1 + pad; m = np.clip(np.minimum(np.arange(a, b) - a + 1, b - np.arange(a, b)) / pad, 0, 1)[None, :, None]; AT[y0:y1, a:b] = (AT[y0:y1, a:b] * (1 - m) + AT[y0:y1, a + dx:b + dx].astype(np.float32) * m).astype(np.uint8)
    via(1366, 1379, 62, 92, 42); via(1377, 1389, 60, 201, 17); via(1377, 1389, 214, 377, 17); via(509, 519, 208, 264, 15); via(353, 363, 1358, 1401, 15)
    scrivi('.cache/tex/riva.png', AT); json.dump(J, open('.cache/tex/riva.json', 'w')); scrivi('shots/riva.jpg', AT)
    v = pan.copy(); yy = np.arange(v.shape[0])[:, None]; v[yy < t[None]] = (240, 200, 160); scrivi('shots/pan.jpg', np.concatenate([v[:, :1980], v[:, 1980:3960] if n >= 3960 else np.pad(v[:, 1980:], ((0, 0), (0, 3960 - n), (0, 0)))], 0))
