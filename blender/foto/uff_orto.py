"""Piazzale degli Uffizi e piazza della Signoria: da quale foto libera viene ogni facciata, come si raddrizza, che scala ha.
Le quote sono in metri con il terreno a 0 (vedi RL in rilievi_uff.py)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from raddrizza import *
import uffizi_orto as UO
D = '.cache/foto/'

class Quadro:
    """piano raddrizzato da quattro punti: (0,0) (W,0) (W,H) (0,H) in metri"""
    def __init__(s, img, px, W, H): s.img = img; s.M = cv2.getPerspectiveTransform(np.float32([(0, 0), (W, 0), (W, H), (0, H)]), np.float32(px))
    def xy(s, u, v): q = np.stack([u, v, np.ones_like(u)], -1) @ s.M.T; return q[..., 0] / q[..., 2], q[..., 1] / q[..., 2]
    def taglia(s, u0, u1, v0, v1, ppm, ss=2):
        W, H = int(round((u1 - u0) * ppm)), int(round((v1 - v0) * ppm)); U, V = np.meshgrid(u0 + (np.arange(W * ss) + .5) / (ppm * ss), v1 - (np.arange(H * ss) + .5) / (ppm * ss)); X, Y = s.xy(U, V)
        return cv2.resize(cv2.remap(s.img, X.astype(np.float32), Y.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE), (W, H), interpolation=cv2.INTER_AREA)

class Campata:
    """la campata degli Uffizi, u = 0 sull'asse del pilastro, quote della foto (0 = sotto la trabeazione della loggia)"""
    def taglia(s, u0, u1, v0, v1, ppm): return UO.taglia(u0 + UO.ASSE, u1 + UO.ASSE, v0, v1, ppm)

class Spostato:
    """stesso piano con un'altra origine e un'altra scala: u' = a + b u, v' = c + d v"""
    def __init__(s, o, a, b, c, d): s.o, s.q = o, (a, b, c, d); s.img = o.img if hasattr(o, 'img') else o.im
    def xy(s, u, v): a, b, c, d = s.q; return s.o.xy(a + b * u, c + d * v)
    taglia = Quadro.taglia

NORD, CASE = 63., 31.
_m = {}
def orto(k):
    if k in _m: return _m[k]
    if k == 'uffizi': o = Campata()
    if k in ('pv', 'pvt'):        # panorama verticale: le verticali sono già parallele, la scala no (11,04 e 13,36 px/m nel provino largo 602)
        q = 3840 / 602; y = lambda v: 1113 - (v - 11.8) * 13.364; o = Quadro(leggi(D + 'Palazzo_Vecchio_panorama_verticale.jpg'), [(38.3 * q, y(0) * q), (534.5 * q, y(0) * q), (533.5 * q, y(44.2) * q), (38.3 * q, y(44.2) * q)], 44.9, 44.2)
    if k == 'pv85':
        q = 3840 / 1210; P = lambda x, y: ((x - 1293) * q, y * q); b = Orto(leggi(D + 'Firenze_Palazzo_Vecchio_Esterno_Lato_Ovest_7.jpg'), 14 / 17.3 * 5184 * 3840 / 5172, np.array([-71396., 1734.]), np.array([1903., -9662.])).origine(*P(1578, 745))
        c, e = b.uv(*P(1578, 745)), b.uv(*P(2292, 745)); b.scala = 44.9 / float(e[0] - c[0]); o = Spostato(b, -.78, 46.73 / 44.9, -1.0, 46.09 / 44.2)
    if k == 'gen': o = Quadro(leggi(D + 'Piazza_della_signoria_4_palazzo_delle_assicurazioni_generali_02.jpg'), [(473, 2590), (3372, 2590), (3372, 432), (459, 432)], 38.0, 28.2)
    if k == 'lan': o = Quadro(leggi(D + 'Firenze_loggia_dei_lanzi_2020_03.jpg'), [(242, 2411), (3610, 2411), (3613, 192), (246, 192)], 37.0, 24.4)
    if k == 'nord': o = Orto(leggi(D + 'Firenze_1006_01.jpg'), 3072, np.array([6272., 2371.]), np.array([2561., -12862.])).origine(2600, 2120); o.scala = NORD
    if k == 'case': o = Orto(leggi(D + 'Piazza_della_signoria_case_sull_imbocco_di_via_vacchereccia_02.jpg'), 3322, np.array([6279., 2045.]), None).origine(900, 2380); o.scala = CASE
    _m[k] = o; return o

if __name__ == '__main__':      # controllo: python uff_orto.py chiave u0 u1 v0 v1 ppm uscita [passo]
    k = sys.argv[1]; u0, u1, v0, v1, pp = map(float, sys.argv[2:7]); im = orto(k).taglia(u0, u1, v0, v1, pp); scrivi(sys.argv[7], griglia(im, u0, v1, pp, float(sys.argv[8]) if len(sys.argv) > 8 else 1)); print(k, im.shape)
