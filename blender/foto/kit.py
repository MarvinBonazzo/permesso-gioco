"""Atlante del kit di via dei Servi: gronda vera (dalla foto), targa della via, insegne inventate, materiali di servizio.
Uso: python kit.py -> .cache/tex/kit.png + kit.json (zone in 0..1, y verso l'alto)"""
import sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from facciate import *
from PIL import Image, ImageDraw, ImageFont, ImageFilter
W = H = 1024; F = 'tools/fonts/ofl_'; A = Image.new('RGB', (W, H), (90, 80, 70)); Z = {}
def zona(n, x, y, w, h, im=None):
    if im is not None:
        im = im if isinstance(im, Image.Image) else Image.fromarray(im[..., ::-1]); A.paste(im.convert('RGB').resize((w, h), Image.LANCZOS), (x, y))
    m = 1.5; Z[n] = [(x + m) / W, 1 - (y + h - m) / H, (x + w - m) / W, 1 - (y + m) / H]
def ph(n, x, y, w, h, tinta=(1, 1, 1), g=1.0):
    t = leggi(f'.cache/ph/{n}_d.jpg')[y:y + h, x:x + w].astype(np.float32) * np.array(tinta[::-1]) * g; return np.clip(t, 0, 255).astype(np.uint8)
rng = np.random.default_rng(4)
def logora(im, f=.10):
    a = np.asarray(im.convert('RGB')).astype(np.float32); h, w = a.shape[:2]; n = cv2.resize(rng.normal(size=(h // 6 + 2, w // 6 + 2)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC) + .5 * rng.normal(size=(h, w)); a *= (1 + f * n)[..., None]; v = np.linspace(1.04, .9, h)[:, None, None]; return Image.fromarray(np.clip(a * v, 0, 255).astype(np.uint8))
def insegna(t, fondo, inch, font, sotto=None, filo=None, corsivo=0):
    S = 3; w, h = 340 * S, 74 * S; im = Image.new('RGB', (w, h), fondo); d = ImageDraw.Draw(im)
    if filo: d.rectangle((5 * S, 5 * S, w - 5 * S, h - 5 * S), outline=filo, width=S + 1)
    lim = w - 34 * S; q = (44 if not sotto else 36) * S
    while True:
        f = ImageFont.truetype(F + font, q); b = d.textbbox((0, 0), t, font=f)
        if b[2] - b[0] <= lim and b[3] - b[1] < (h - 20 * S if not sotto else h * .52): break
        q -= 2
    y = h / 2 if not sotto else h * .40; d.text((w / 2, y - (b[1] + b[3]) / 2), t, font=f, fill=inch, anchor=None if False else 'lt') if False else d.text((w / 2 - (b[0] + b[2]) / 2, y - (b[1] + b[3]) / 2), t, font=f, fill=inch)
    if sotto:
        g = ImageFont.truetype(F + 'barlowcondensed_BarlowCondensed-SemiBold.ttf', 15 * S); c = d.textbbox((0, 0), sotto, font=g); d.text((w / 2 - (c[0] + c[2]) / 2, h * .78 - (c[1] + c[3]) / 2), sotto, font=g, fill=inch)
    return logora(im.resize((w // S, h // S), Image.LANCZOS), .05)
OS, LO, PF, LI, GV, FE, BA = 'oldstandardtt_OldStandard-Bold.ttf', 'lobster_Lobster-Regular.ttf', 'playfairdisplaysc_PlayfairDisplaySC-Bold.ttf', 'limelight_Limelight-Regular.ttf', 'greatvibes_GreatVibes-Regular.ttf', 'federo_Federo-Regular.ttf', 'barlowcondensed_BarlowCondensed-Bold.ttf'
ORO, PAN, NER, VER, BOR, AVO, BLU = (214, 178, 96), (238, 228, 200), (26, 24, 22), (24, 58, 42), (104, 24, 28), (232, 222, 196), (30, 48, 84)
INS = [('TRATTORIA DA GOSTO', VER, PAN, PF, 'cucina di casa', ORO), ("Caffè i' Grullo", NER, ORO, LO, None, ORO), ('FOGLI VOLANTI', AVO, (70, 40, 26), OS, 'libreria', (120, 80, 50)), ('SCARPE GROSSE', (120, 74, 40), PAN, FE, 'calzoleria', None),
       ('Squagliami', (244, 236, 222), (196, 60, 70), LO, 'gelateria artigianale', None), ('CICCIA & PANE', BOR, PAN, LI, None, PAN), ('OTTICA MIOPI', (236, 236, 230), BLU, BA, None, BLU), ('CUOIO MIO', (58, 34, 22), ORO, OS, 'pelletteria', ORO),
       ('VINAINO', (74, 16, 34), PAN, PF, "mescita dal '900", ORO), ('Pennellucci', AVO, (180, 40, 34), LO, 'mesticheria', None), ('OMBRELLI & BASTONI', VER, ORO, OS, None, ORO), ("BAFFI D'ORO", NER, PAN, LI, 'barbiere', None),
       ('I\' TRIPPAIO', (150, 30, 28), PAN, PF, 'lampredotto · trippa', PAN), ("L'ULTIMO BOTTONE", (226, 214, 190), (40, 34, 30), OS, 'sartoria', (40, 34, 30)), ('VECCHIUMI', (44, 40, 36), (206, 190, 150), FE, 'antichità', None), ('CHIODI STORTI', (208, 196, 60), NER, BA, 'ferramenta', None),
       ('Ricordini Carissimi', (240, 238, 232), (150, 30, 90), LO, 'souvenir', None), ('CARTA CANTA', BLU, PAN, OS, 'cartoleria', None), ('Filo & Ago', (236, 220, 214), (120, 40, 60), GV, None, (120, 40, 60)), ('FIASCHI', (46, 60, 30), PAN, LI, 'enoteca', ORO),
       ('FARMACIA', (238, 240, 236), (20, 110, 60), OS, None, (20, 110, 60)), ('TABACCHI', (24, 40, 74), (240, 240, 236), BA, None, None), ('LA SCHIACCIATA', (212, 160, 90), (70, 30, 16), LI, 'forno', None), ('TARDI', (30, 30, 34), ORO, OS, 'riparazione orologi', ORO)]
if __name__ == '__main__':
    for i, q in enumerate(INS): zona(f'ins{i}', (i % 3) * 341, (i // 3) * 74, 340, 74, insegna(*q))
    y = 8 * 74
    o = orto('47'); g = o.piano(lambda s, t: (-11 + 10 * s, 13.97 - .35 * (.06 + t * 1.36), .06 + t * 1.36), 1024, 140); g = np.clip(255 * (g / 255.) ** .62 * np.array([.86, .98, 1.08]), 0, 255).astype(np.uint8); zona('gronda', 0, y, 1024, 140, g); Z['gronda'][0] = 112 / W; Z['gronda'][2] = 1005 / W; y += 140
    t = leggi(glob.glob('.cache/foto/Via_dei_servi_gi*lapide*.jpg')[0]); zona('targa', 0, y, 256, 124, t[112:900, 108:1790])
    zona('fianco', 260, y, 252, 288 - 4, ph('damaged_plaster', 300, 300, 1100, 1240, (1.05, .98, .82), 1.05)); zona('pietra', 516, y, 124, 124, ph('concrete_wall_006', 200, 200, 700, 700, (1.0, .96, .86), .86)); zona('trave', 644, y, 124, 124, ph('rough_pine_door', 120, 200, 420, 420, (.62, .46, .34), .72))
    zona('coppo', 772, y, 124, 124, ph('clay_roof_tiles_02', 200, 200, 700, 700, (1, .96, .9), 1.0)); zona('rame', 900, y, 60, 124, np.full((8, 8, 3), (58, 74, 96), np.uint8)); zona('grondaia', 964, y, 60, 124, np.full((8, 8, 3), (70, 80, 86), np.uint8))
    y2 = y + 128; zona('ferro', 516, y2, 60, 60, np.full((8, 8, 3), (30, 30, 32), np.uint8)); zona('vetro', 580, y2, 60, 60, np.full((8, 8, 3), (190, 222, 236), np.uint8)); zona('muro', 516, y2 + 64, 124, 92, ph('yellow_plaster', 300, 300, 800, 600, (1, 1, 1), 1.0))
    def tenda(c1, c2, n=9):
        a = np.zeros((160, 126, 3), np.uint8); b = (np.arange(126) * n // 126) % 2 == 0; a[:, b] = c1[::-1]; a[:, ~b] = c2[::-1]; return logora(Image.fromarray(a[..., ::-1]), .03)
    for i, (c1, c2) in enumerate((((226, 214, 188), (226, 214, 188)), ((150, 38, 34), (232, 222, 200)), ((38, 82, 58), (232, 224, 204)))): zona(f'tenda{i}', 644 + i * 128, y2, 124, 156, tenda(c1, c2))
    def giglio(w, h):
        S = 4; im = Image.new('RGB', (w * S, h * S), (240, 238, 232)); d = ImageDraw.Draw(im); q = lambda *p: [(w * S * (.5 + x * .36), h * S * (.5 - y * .30)) for x, y in p]; r = (188, 26, 34)
        d.polygon(q((0, 1.25), (.17, .8), (.24, .35), (.12, -.25), (-.12, -.25), (-.24, .35), (-.17, .8)), fill=r)
        for s in (-1, 1): d.polygon(q(*[(s * x, yy) for x, yy in ((.10, -.25), (.22, .1), (.36, .55), (.62, .85), (.95, .72), (1.08, .38), (.92, .05), (.66, .08), (.74, .32), (.62, .42), (.48, .18), (.36, -.25))]), fill=r); d.polygon(q(*[(s * x, yy) for x, yy in ((.08, -.42), (.3, -.6), (.42, -.95), (.2, -.85), (.05, -.75))]), fill=r); d.line(q((s * .2, .3), (s * .42, 1.0)), fill=r, width=3 * S); d.ellipse([*q((s * .42 - .07, 1.12))[0], *q((s * .42 + .07, .94))[0]], fill=r)
        d.polygon(q((-.5, -.27), (.5, -.27), (.5, -.42), (-.5, -.42)), fill=r); d.polygon(q((-.09, -.42), (.09, -.42), (.12, -.9), (0, -1.2), (-.12, -.9)), fill=r)
        return im.resize((w, h), Image.LANCZOS)
    def bande(cc): a = np.zeros((90, 60, 3), np.uint8); [a.__setitem__((slice(None), slice(i * 60 // len(cc), (i + 1) * 60 // len(cc))), c) for i, c in enumerate(cc)]; return Image.fromarray(a)
    zona('band0', 0, y + 128, 84, 156, giglio(84, 156)); zona('band1', 86, y + 128, 84, 156, logora(bande([(20, 120, 70), (238, 236, 228), (190, 34, 40)]), .03)); zona('band2', 172, y + 128, 84, 156, logora(bande([(92, 44, 140)]), .04))
    if False: zona('legno', 0, y + 128, 256, 156, ph('oak_wood_planks', 200, 200, 900, 550, (.9, .8, .7), .8))
    A.save('.cache/tex/kit.png'); json.dump(Z, open('.cache/tex/kit.json', 'w')); A.save('shots/kit.jpg', quality=90)
