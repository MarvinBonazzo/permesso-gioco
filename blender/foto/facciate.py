"""Le facciate di via dei Servi: da quale foto vengono, come si raddrizzano, che scala hanno.
base = punto (pixel del file) dove il muro tocca il marciapiede; k = correzione di scala (porte alte ~2,6-2,9 m).
u0,u1 = estensione della facciata in metri rispetto alla base; alto = altezza del muro fino alla gronda."""
import sys, json, glob, os
sys.path.insert(0, os.path.dirname(__file__))
from raddrizza import *

DIR = '.cache/foto/Via_dei_servi_'
F = {
    '14': dict(f='14_casa_dell_arte_della_lana_01', base=(1543, 4312), mm=18, k=1.28, vh=(3808, 3896)),
    '16': dict(f='16_casa', base=(319, 4704), mm=18, k=1.28, vh=(4099, 4010)),
    '18': dict(f='18_casa', base=(1701, 4537), mm=19, k=1.10, vh=(4317, 4141), vv=(1413, -61747)),
    '22': dict(f='22_casa_pratesi_02', base=(216, 4979), mm=19, k=.85, vh=(4822, 4477), vv=(1015, -41758)),
    '26': dict(f='26_casa_dell_arte_della_lana_01', base=(1939, 4651), mm=18, k=1.05, vh=(-3525, 4065), vv=(1168, -44173)),
    '28': dict(f='28_casa', base=(339, 5097), mm=19, k=.56, vh=(4987, 4816)),
    '32': dict(f='32_casa_poggi_00', base=(588, 4677), mm=24, k=1.02, vh=(3341, 4126), vv=(1026, -17164)),
    '34': dict(f='34_casa', base=(810, 5085), mm=19, k=.93, vh=(4326, 4527), vv=(1496, -36998)),
    '36': dict(f='36_casa_dell_arte_dei_mercatanti_02', base=(1662, 2837), k=.78, vh=(-1756, 2369), vv=(1019, -3911)),
    '37': dict(f='37_casa', base=(1598, 2848), k=1.05, vh=(-1971, 2333), vv=(1049, -4896)),
    '27': dict(f='27_casa', base=(555, 3567), mm=18.5, k=1.05, vh=(4577, 3199), vv=(845, -34003)),
    '33': dict(f='33_casa', base=(1365, 2775), k=1.2, vh=(-3145, 2245), vv=(994, -5227)),
    '45': dict(f='45_casa', base=(1470, 3179), k=1.0, vh=(-803, 2640), vv=(983, -4594)),
    '47': dict(f='47_casa_delle_monache_di_san_niccol*014', base=(1687, 3619), mm=18, k=1.05, vh=(-614, 3119), vv=(919, -19529)),
    '42': dict(f='42_casa_di_bruno_cicognani_01', base=(1737, 3055), mm=18.5, k=.62, vh=(-1387, 2853), vv=(883, -33830)),
}
_fonti = json.load(open('.cache/foto/fonti.json', encoding='utf8'))

def orto(k):
    d = F[k]; p = glob.glob(f"{DIR}{d['f']}*.jpg")[0]; im = leggi(p); h, w = im.shape[:2]
    vh, vv = np.array(d['vh'], float), (np.array(d['vv'], float) if 'vv' in d else None)
    if 'mm' in d: f = d['mm'] * 5184 / 22.3 * w / _fonti[os.path.basename(p)[:-4]]['w']
    else: c = np.array([w / 2, h / 2]); f = float(np.sqrt(-(vh - c) @ (vv - c)))
    o = Orto(im, f, vh, vv).origine(*d['base'])
    # l'orizzonte è all'altezza degli occhi di chi fotografa: 1,6 m
    x = d['base'][0]; y = vh[1]
    o.scala = 1.6 / abs(o._raw(x, y)[1]) * d['k']
    return o
