"""Le facciate del Lungarno: da quale foto libera vengono, come si raddrizzano, che scala hanno.
f = focale in pixel; vh/vv = punti di fuga; base = pixel che diventa (0, 0); mis = (x0, y0, x1, y1, metri): una lunghezza nota che fissa la scala."""
import sys, glob, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from raddrizza import *
D = '.cache/foto/'
V = {   # chiave: foto, focale (px), fuga orizzontale, fuga verticale, base, misura nota
    'uff65': ('Lungarno_anna_maria*__pieno', 14878, (30234, 2169), None, (990, 2832), (990, 1700, 4032, 1700, 32.5)),
    'uff50': ('Firenze_Galleria_degli_Uffizi_Esterno_3__pieno', 6000, (-102656, 1355), None, (1226, 2750), (1226, 1900, 3788, 1900, 32.5)),
    'uff50o': ('Firenze_Galleria_degli_Uffizi_Esterno_3__pieno', 6000, (-25851, 2384), (1710, -39472), (1226, 2750), (30, 1900, 1180, 1900, 14.6)),
    'cas_s': ('Mus*Galil*__pieno', 5600, (-28520, 2341), None, (812, 2330), (812, 1800, 2930, 1800, 26.0)),
    'cas_e': ('Piazza_dei_giudici*__pieno', 4800, (104835, 1765), None, (655, 3060), (655, 2300, 3800, 2300, 28.0)),
    's35a': ('Lungarno_Serristori_35_Florenz', 3300, (-7147, 2519), None, (215, 2800), (215, 2400, 2380, 2400, 19.0)),
    's35b': ('Lungarno_Serristori_35_Florenz', 3300, (5817, 2510), None, (2560, 2850), (2560, 2400, 3590, 2400, 15.0)),
    's25a': ('Lungarno_Serristori_25_Florenz', 3300, (6213, 3430), None, (1570, 3750), (1570, 3300, 3560, 3300, 15.0)),
    's25b': ('Lungarno_Serristori_25_Florenz', 3300, (-3407, 3446), None, (1470, 3750), (170, 3300, 1470, 3300, 9.5)),
    'cor': ('Lungarno_Corsini_32r*', 11600, (-90756, 893), None, (570, 2170), (570, 1500, 2380, 1500, 16.5)),
    'nob': ('Via_de_Tornabuoni*', 11600, (157707, 1850), None, (1240, 2420), (1240, 1500, 2500, 1500, 15.5)),
}
_img = {}
def orto(k):
    p, f, vh, vv, b, m = V[k]; q = glob.glob(D + p + '.jpg')[0]
    if q not in _img: _img[q] = leggi(q)
    o = Orto(_img[q], f, np.array(vh, float), None if vv is None else np.array(vv, float)).origine(*b); o.scala = 1.0
    a, c = o.uv(m[0], m[1]), o.uv(m[2], m[3]); o.scala = m[4] / np.hypot(a[0] - c[0], a[1] - c[1]); return o
if __name__ == '__main__':      # controllo: python lung_orto.py chiave u0 u1 v0 v1 ppm uscita [passo]
    k = sys.argv[1]; u0, u1, v0, v1, pp = map(float, sys.argv[2:7]); o = orto(k); im = o.taglia(u0, u1, v0, v1, pp)
    scrivi(sys.argv[7], griglia(im, u0, v1, pp, float(sys.argv[8]) if len(sys.argv) > 8 else 1)); print(k, im.shape, 'px/m foto', round(1 / o.scala * 0 + np.hypot(*(np.array(o.xy(1., 5.)) - np.array(o.xy(0., 5.)))), 1))
