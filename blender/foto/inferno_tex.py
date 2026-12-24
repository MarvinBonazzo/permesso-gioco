"""Texture del percorso segreto -> .cache/tex/inf_*.png: rocce scansionate (Poly Haven), pietre, lava e ghiaccio (Poly Haven e ambientCG, CC0).
inf_rocce 4096x2048: mountainside, cliff_02, cliff_01, rock_07, rock_face_01 come da modello; inf_mura 2048: conci, iscrizione, muro, ferro, statua; inf_lastre, inf_lava e inf_ghiaccio si ripetono."""
import json, os, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
B, T = '.cache/inferno', '.cache/tex'
def leggi(p, w=None, h=None):
    im = cv2.imread(p).astype(np.float32)[..., ::-1] / 255
    return im if w is None else cv2.resize(im, (w, h or w), interpolation=cv2.INTER_AREA)
lin = lambda s: np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4)
srgb = lambda a: np.where((a := np.clip(a, 0, 1)) <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)
luma = lambda a: a @ np.array([.2126, .7152, .0722], np.float32)
def grada(im, media, colore, sat=.35, contrasto=1.):
    """porta una foto alla luminosità media voluta, un po' desaturata e tinta"""
    a = lin(im); l = luma(a)[..., None]; a = l + (a - l) * sat; m = l.mean(); a = m * np.maximum(a / m, 1e-3) ** contrasto; a = a / luma(a).mean() * media; return a * np.array(colore, np.float32)
def salva(n, a): Image.fromarray((np.clip(srgb(a), 0, 1) * 255 + .5).astype(np.uint8)).save(f'{T}/{n}.png'); print(n, a.shape)
def nitida(a, k=.6, r=1.6): return np.maximum(a + (a - cv2.GaussianBlur(a, (0, 0), r)) * k, 0)

# ---- rocce: le coordinate dei modelli restano quelle, ogni modello ha il suo quadrato
R = np.zeros((2048, 4096, 3), np.float32); Z = {}
for k, x, y, s, m in (('mountainside', 0, 0, 2048, .16), ('namaqualand_cliff_02', 2048, 0, 1024, .17), ('namaqualand_cliff_01', 3072, 0, 1024, .17), ('rock_07', 2048, 1024, 1024, .15), ('rock_face_01', 3072, 1024, 1024, .16)):
    p = f'{B}/modelli/{k}/textures/'; f = [q for q in os.listdir(p) if 'diff' in q][0]; R[y:y + s, x:x + s] = nitida(grada(leggi(p + f, s), m, (1.04, .98, .94), .4, 1.15)); Z[k] = [x / 4096, y / 2048, s / 4096, s / 2048]
salva('inf_rocce', R)

# ---- mura: conci scuri (ogni concio pesca un pezzo a caso), iscrizione, muro di pietre, ferro, statua, pelle
M = np.zeros((2048, 2048, 3), np.float32); ZM = {}
def zona(n, x, y, w, h, a): M[y:y + h, x:x + w] = a; ZM[n] = [x, y, w, h]
sasso = nitida(grada(leggi(f'{B}/tex/Rock035_2K-JPG_Color.jpg', 1024), .19, (1.05, .99, .93), .45, .85)); zona('conci', 0, 0, 1024, 1024, sasso)
muro = nitida(grada(leggi(f'{B}/tex/medieval_wall_02_diff.jpg', 1024), .17, (1.08, .97, .88), .5)); zona('muro', 1024, 0, 1024, 1024, muro)
def iscrizione(w, h, righe):
    """lettere scavate nella pietra e accese da dentro"""
    base = grada(leggi(f'{B}/tex/dark_rock_diff.jpg'), .13, (1.05, .98, .92), .3, .7); base = cv2.resize(base[:int(2048 * h / w) + 1], (w, h), interpolation=cv2.INTER_AREA)
    m = Image.new('L', (w, h), 0); d = ImageDraw.Draw(m)
    for t, y, alto, largo in righe:
        c = 200
        while True:
            f = ImageFont.truetype(f'{B}/Cinzel.ttf', c); f.set_variation_by_axes([800]); b = d.textbbox((0, 0), t, font=f)
            if b[2] - b[0] <= largo and b[3] - b[1] <= alto: break
            c -= 1
        d.text(((w - (b[2] - b[0])) / 2 - b[0], y - (b[3] - b[1]) / 2 - b[1]), t, font=f, fill=255)
    a = np.asarray(m, np.float32) / 255; s = lambda r: cv2.GaussianBlur(a, (0, 0), r); sh = np.roll(s(1.6), (2, 1), (0, 1)) - np.roll(s(1.6), (-2, -1), (0, 1))
    base = base * (1 + .8 * sh[..., None]) * (1 - .55 * s(5)[..., None] * (1 - a[..., None])); fuoco = np.array([1., .40, .07]) * (.55 + .45 * s(3)[..., None]) ; b0, b1 = .5, 3
    base = base * (1 - a[..., None]) + a[..., None] * fuoco * .98 + s(9)[..., None] * (1 - a[..., None]) * np.array([.20, .05, .006])
    k = 14; base[:k] *= .5; base[-k:] *= .5; base[:, :k] *= .5; base[:, -k:] *= .5; return base
zona('scritta', 0, 1024, 1040, 330, iscrizione(1040, 330, (('PER ME SI VA NE LA CITTÀ DOLENTE', 52, 40, 900), ('LASCIATE OGNE SPERANZA', 148, 80, 990), ('VOI CH’INTRATE', 254, 80, 700))))
g = leggi(f'{B}/modelli/gothic_statue/textures/' + [q for q in os.listdir(f'{B}/modelli/gothic_statue/textures') if 'diff' in q][0], 690); zona('statua', 0, 1358, 690, 690, nitida(grada(g, .2, (1.05, .98, .9), .2, .9)))
rng = np.random.default_rng(3); ru = cv2.GaussianBlur(rng.random((340, 340)).astype(np.float32), (0, 0), 7); ru = (ru - ru.min()) / np.ptp(ru); gr = rng.random((340, 340)).astype(np.float32); fe = (.035 + .05 * ru + .02 * gr)[..., None] * np.array([1.25, .92, .75]); zona('ferro', 694, 1358, 340, 340, fe)
zona('tomba', 694, 1702, 340, 340, nitida(grada(leggi(f'{B}/tex/rock_wall_10_diff.jpg')[200:1400, 200:1400], .24, (1.06, .98, .9), .3, .6)[::3, ::3][:340, :340]))
gh = nitida(grada(leggi(f'{B}/tex/Ice004_2K-JPG_Color.jpg', 500), .42, (.80, .97, 1.12), .6, 1.05)); zona('cristallo', 1040, 1358, 500, 500, gh)
pe = grada(leggi(f'{B}/tex/dark_rock_diff.jpg', 500), .20, (1.25, .86, .78), .3, .8); zona('pelle', 1544, 1358, 500, 500, nitida(pe))
zona('buio', 1040, 1862, 100, 100, np.full((100, 100, 3), .004)); zona('brace', 1144, 1862, 100, 100, np.ones((100, 100, 3)) * [1., .42, .09])
# ---- insegne di Dite, inventate e bruciacchiate: coprono quelle vere delle foto
import sys; sys.path[:0] = ['blender/foto', 'blender']
from kit import insegna, PF, LO, LI, OS, FE, BA
CAR, BRA, OSS, SAN, OTT = (30, 15, 11), (255, 150, 44), (240, 218, 180), (110, 16, 12), (206, 150, 62)
INS = [('DA CARONTE', CAR, BRA, PF, 'gite in barca · sola andata', BRA), ('La Farinata', (222, 172, 96), (84, 22, 10), LO, 'cotta nella tomba', None), ('BAR LO STIGE', (26, 44, 40), OSS, LI, 'aperitivi in palude', OTT), ('MINOSSE', SAN, OSS, OS, 'giudizi su misura', OSS),
       ('CERBERO', CAR, OSS, LI, 'toelettatura · tre teste al prezzo di una', None), ('PECE & FIGLI', (52, 46, 42), BRA, FE, 'ferramenta', None), ('MALEBOLGE', (214, 196, 160), SAN, OS, 'immobiliare', SAN), ('MALACODA', SAN, BRA, PF, 'trombette', BRA),
       ('Tutto Arrosto', CAR, (255, 96, 30), LO, 'rosticceria', None), ('Ricordini Eterni', (226, 206, 172), (120, 20, 14), LO, 'souvenir a fuoco lento', None), ('CAPPE DI PIOMBO', (70, 72, 76), OSS, FE, 'moda per ipocriti', OSS), ('FUMO ETERNO', CAR, OTT, OS, 'tabacchi', OTT)]
bru = cv2.GaussianBlur(rng.random((76, 330)).astype(np.float32), (0, 0), 9); bru = (bru - bru.min()) / np.ptp(bru)
for i, q in enumerate(INS):
    a = lin(cv2.resize(np.asarray(insegna(*q)), (330, 76), interpolation=cv2.INTER_AREA).astype(np.float32) / 255); yy, xx = np.mgrid[:76, :330]; bo = np.minimum(np.minimum(yy, 75 - yy), np.minimum(xx, 329 - xx) * .8) / 16 + np.roll(bru, i * 41, 1) * 1.1 - .35
    zona(f'ins{i}', 1044 + i % 3 * 334, 1030 + i // 3 * 80, 330, 76, a * (.12 + .88 * np.clip(bo, 0, 1))[..., None])
salva('inf_mura', M); json.dump(dict(rocce=Z, mura=ZM), open(f'{T}/inferno.json', 'w'))

# ---- quello che si ripete: lastre di basalto, lava, ghiaccio
l = leggi(f'{B}/tex/volcanic_rock_tiles_diff.jpg'); ao = leggi(f'{B}/tex/volcanic_rock_tiles_ao.jpg').mean(-1, keepdims=True) if os.path.exists(f'{B}/tex/volcanic_rock_tiles_ao.jpg') else 1; salva('inf_lastre', nitida(grada(l * ao, .15, (1.06, .98, .92), .4, 1.05)))
def giunta(a, m=160):
    """pareggia i bordi, se la foto non si ripete già"""
    return a
la, le = leggi(f'{B}/tex/Lava001_2K-JPG_Color.jpg', 1024), leggi(f'{B}/tex/Lava001_2K-JPG_Emission.jpg', 1024); print('lava', la.mean((0, 1)), le.mean((0, 1)), le.max())
h = leggi(f'{B}/tex/Lava001_2K-JPG_Displacement.jpg', 1024).mean(-1)
# rosso = quanto è calda (dalla foto), verde = altezza della crosta, blu = grana fine
cal = lin(le).max(-1); cal = np.clip(cal / np.percentile(cal, 99.5), 0, 1) ** .5; gra = luma(lin(la)); gra = np.clip(gra / np.percentile(gra, 99), 0, 1) ** .5
Image.fromarray((np.stack([cal, h, gra], -1) * 255 + .5).astype(np.uint8)).save(f'{T}/inf_lava.png')
gi = leggi(f'{B}/tex/Ice003_2K-JPG_Color.jpg'); salva('inf_ghiaccio', nitida(grada(gi, .33, (.78, .98, 1.15), .7, 1.1)))
