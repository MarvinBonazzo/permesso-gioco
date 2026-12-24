"""Muri sopra e attorno alle botteghe di Ponte Vecchio, raddrizzati dalle foto: archi del Corridoio, muro giallo con gli occhi, casa d'angolo, torre."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from botteghe_orto import *
F = '.cache/foto/'
def leggi_foto(n):
    a = cv2.imdecode(np.fromfile(F + n + '.jpg', np.uint8), 1); assert a is not None, n; return a
def retta(a, b): return np.cross([*a, 1.], [*b, 1.])
def incrocio(r, s): p = np.cross(r, s); return p[:2] / p[2]
class Piano:
    """quattro punti della foto (alto-sinistra, alto-destra, basso-destra, basso-sinistra) e le loro misure in metri"""
    def __init__(s, foto, q, u0, u1, v0, v1): s.im = foto; s.M = cv2.getPerspectiveTransform(np.float32([(u0, v1), (u1, v1), (u1, v0), (u0, v0)]), np.float32(q))
    def taglia(s, u0, u1, v0, v1, ppm):
        w, h = int(round((u1 - u0) * ppm)), int(round((v1 - v0) * ppm)); k = 2; A = np.array([[1 / ppm / k, 0, u0], [0, -1 / ppm / k, v1], [0, 0, 1.]]); a = cv2.warpPerspective(s.im, s.M @ A, (w * k, h * k), flags=cv2.WARP_INVERSE_MAP | cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); return cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA)
    def dove(s, p): p = np.array([[*q] for q in p], np.float32)[None]; return cv2.perspectiveTransform(p, np.linalg.inv(s.M))[0]
def griglia(im, u0, v1, ppm):
    a = im.copy(); h, w = a.shape[:2]
    for i in range(int(np.ceil(u0 * 2)), int((u0 + w / ppm) * 2) + 1): x = int((i / 2 - u0) * ppm); cv2.line(a, (x, 0), (x, h), (0, 0, 255) if i % 2 == 0 else (255, 255, 0), 1); (i % 2 == 0) and cv2.putText(a, str(i // 2), (x + 2, 12), 0, .42, (0, 0, 255), 1)
    for i in range(int(np.ceil((v1 - h / ppm) * 2)), int(v1 * 2) + 1): y = int((v1 - i / 2) * ppm); cv2.line(a, (0, y), (w, y), (0, 0, 255) if i % 2 == 0 else (255, 255, 0), 1); (i % 2 == 0) and cv2.putText(a, str(i // 2), (2, y - 2), 0, .42, (0, 0, 255), 1)
    return a

# archi del Corridoio: davanzali e capitelli danno le orizzontali, i telai delle finestre le verticali
def archi():
    im = leggi_foto('Italie_Florence_Ponte_Vecchio_et_le_couloir_de_Vasari_50130290613'); dav, cap = retta((385, 980), (3755, 775)), retta((240, 1896), (1788, 1860)); vs, vd = retta((492, 444), (384, 979)), retta((3610, 100), (3708, 756))
    q = [incrocio(dav, vs), incrocio(dav, vd), incrocio(cap, vd), incrocio(cap, vs)]; return Piano(im, q, 0, 13.6, 3.35, 6.95)
# muro giallo in luce diffusa: spigolo della pietra e cornice
def giallo():
    im = leggi_foto('Ponte_Vecchio_roadway_day_2013_February'); t, b = (lambda x: 660 - .957 * (x - 1700)), (lambda x: 1040 - .567 * (x - 2000)); x0, x1 = 1560, 2390; return Piano(im, [(x0, t(x0)), (x1, t(x1)), (x1, b(x1)), (x0, b(x0))], 0, 11.0, 7.15, 11.1)
def angolo():
    im = leggi_foto('Sundial_on_the_Ponte_Vecchio'); a, b = retta((165, 1735), (1590, 1370)), retta((820, 3420), (1255, 3465)); s, d = retta((190, 1010), (135, 3400)), retta((1590, 830), (1668, 3530)); return Piano(im, [incrocio(a, s), incrocio(a, d), incrocio(b, d), incrocio(b, s)], 0, 5.8, 0, 5.45)
def torre():
    im = leggi_foto('Ponte_Vecchio_s_roadway'); return Piano(im, [(2235, 560), (2735, 560), (2731, 1000), (2235, 1000)], 0, 7.5, 0, 6.6)
if __name__ == '__main__':
    a = archi(); print('archi: spalla e cervello', a.dove([(2052, 1850), (1788, 1860), (240, 1896), (2950, 1130), (1080, 1225), (1840, 895), (2020, 890)]).round(2).tolist()); scrivi('shots/pv/m1.jpg', griglia(a.taglia(-1.5, 15, 1.0, 10.2, 90), -1.5, 10.2, 90))
    g = giallo(); o = g.dove([(2182, 610), (2328, 470), (2290, 423), (2225, 657)]); print('occhio', o.round(2).tolist()); scrivi('shots/pv/m2.jpg', griglia(g.taglia(-1, 14, 5.2, 12.6, 90), -1, 12.6, 90))
    c = angolo(); scrivi('shots/pv/m3.jpg', griglia(c.taglia(-.8, 6.4, -.3, 9.8, 100), -.8, 9.8, 100)); t = torre(); scrivi('shots/pv/m4.jpg', griglia(t.taglia(-.5, 8.5, -1, 9, 90), -.5, 9, 90))
