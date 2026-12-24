"""Le botteghe di Ponte Vecchio: da quale foto libera viene ognuna e come si raddrizza.
Per ogni foto: x dei due bordi della bottega, linea del marciapiede e filo basso della gronda ai due bordi (pixel della foto larga 1280).
Il marciapiede è la quota 0, il filo della gronda (che sta più avanti del muro) cade a 5,25 m sul piano delle vetrine."""
import sys, os, json, re; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from raddrizza import *
GRO = 5.25
B = {  # indice nella categoria, x0, x1, marciapiede (sx, dx), gronda (sx, dx)
 'b27': (27, 222, 1075, 1656, 1642, 412, 403), 'b28': (28, 214, 1093, 1846, 1836, 516, 507), 'b75': (75, 240, 1078, 1525, 1530, 441, 435),
 'b43': (43, 217, 1059, 2033, 2026, 699, 696), 'b49': (49, 192, 1078, 1820, 1830, 662, 648), 'b51': (51, 300, 1050, 1798, 1834, 767, 735), 'b88': (88, 233, 1090, 1978, 1949, 647, 616),
 'b42': (42, 148, 1146, 2142, 2114, 653, 639), 'b44': (44, 200, 1118, 1904, 1883, 565, 561), 'b48': (48, 205, 945, 1707, 1692, 499, 495), 'b83': (83, 222, 1132, 1948, 2003, 661, 656),
 'b47': (47, 245, 1037, 1705, 1703, 609, 601), 'b86': (86, 200, 953, 1594, 1606, 350, 312), 'b71': (71, 218, 967, 2237, 2260, 1183, 1199),
}
NOMI = {int(k): v for k, v in json.load(open('.cache/foto/botteghe.json')).items()} if os.path.exists('.cache/foto/botteghe.json') else {}
def foto(i): return leggi(f'.cache/commons/m/Ponte_Vecchio_shops_{i}.jpg')
# la bottega doppia dalle vetrate colorate: fotografata un po' di sbieco (quattro punti a parte, alti 4,3 m)
SBIECO = {'b60': (60, 6.94, 4.3, [(155.6, 871), (1084, 932), (1084, 296), (155.6, 350.6)])}
def misure(k):
    if k in SBIECO: return SBIECO[k][1], 134.
    i, x0, x1, pa, pb, ga, gb = B[k]; s = ((pa - ga) + (pb - gb)) / 2 / GRO; return (x1 - x0) / s, s
def orto(k, u0, u1, v0, v1, ppm, ss=2):
    """ritaglio raddrizzato: u da 0 a W(k), v dal marciapiede in su"""
    if k in SBIECO: i, W, hh, q = SBIECO[k]; M = cv2.getPerspectiveTransform(np.float32([(0, 0), (W, 0), (W, hh), (0, hh)]), np.float32(q))
    else: i, x0, x1, pa, pb, ga, gb = B[k]; W, _ = misure(k); M = cv2.getPerspectiveTransform(np.float32([(0, 0), (W, 0), (W, GRO), (0, GRO)]), np.float32([(x0, pa), (x1, pb), (x1, gb), (x0, ga)]))
    w, h = int(round((u1 - u0) * ppm)), int(round((v1 - v0) * ppm)); U, V = np.meshgrid(u0 + (np.arange(w * ss) + .5) / (ppm * ss), v1 - (np.arange(h * ss) + .5) / (ppm * ss)); q = np.stack([U, V, np.ones_like(U)], -1) @ M.T
    return cv2.resize(cv2.remap(foto(i), (q[..., 0] / q[..., 2]).astype(np.float32), (q[..., 1] / q[..., 2]).astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE), (w, h), interpolation=cv2.INTER_AREA)
if __name__ == '__main__':      # controllo: python botteghe_orto.py uscita.jpg chiavi...
    ims = []
    for k in sys.argv[2:] or B:
        W, s = misure(k); P = 110; im = orto(k, -.35, W + .35, -.3, 8, P); h, w = im.shape[:2]
        for i in range(-1, int(W * 2) + 2):
            x = int((i * .5 + .35) * P); cv2.line(im, (x, 0), (x, h), (0, 0, 255) if i % 2 == 0 else (255, 255, 0), 1)
            if i % 2 == 0: cv2.putText(im, str(i // 2), (x + 2, h - 4), 0, .5, (0, 255, 255), 1)
        for j in range(0, 17):
            y = int((8 - j * .5) * P); cv2.line(im, (0, y), (w, y), (0, 0, 255) if j % 2 == 0 else (255, 255, 0), 1)
            if j % 2 == 0: cv2.putText(im, str(j // 2), (2, y - 3), 0, .5, (0, 255, 255), 1)
        cv2.putText(im, f'{k} W={W:.2f}', (30, 24), 0, .8, (0, 0, 255), 2); ims.append(im); print(k, round(W, 2), 'm', round(s), 'px/m')
    H = max(i.shape[0] for i in ims); scrivi(sys.argv[1], np.hstack([np.pad(i, ((0, H - i.shape[0]), (0, 8), (0, 0))) for i in ims]), 84)
