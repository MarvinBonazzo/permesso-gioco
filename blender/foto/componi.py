"""Dalle foto raddrizzate alle texture delle facciate: ripulisce i piani terra (ombrelloni, auto, insegne vere),
completa gli angoli fuori foto, toglie le differenze di luce e porta tutte le facciate alla stessa esposizione.
Uso: python componi.py [chiavi...]  ->  .cache/tex/f_<chiave>.png + .cache/tex/facciate.json"""
import sys, json, os
sys.path.insert(0, os.path.dirname(__file__))
from facciate import *
from rilievi import R
from concurrent.futures import ProcessPoolExecutor

PPM = 110
OUT = '.cache/tex'

class Tela:
    def __init__(s, k):
        # g = quota del terreno nella foto (0 per via dei Servi): i ritocchi si scrivono sempre con le quote della foto
        q = R[k]; s.k = k; s.o = orto(q.get('src', k)); s.u0, s.u1 = q['u']; s.h = q['h']; s.g = q.get('g', 0); s.ppm = PPM = q.get('ppm', 110)
        s.W = int(round((s.u1 - s.u0) * PPM / 4)) * 4; s.H = int(round(s.h * PPM / 4)) * 4
        s.im = s.o.taglia(s.u0, s.u1, s.g, s.g + s.h, PPM)
        s.im = cv2.resize(s.im, (s.W, s.H), interpolation=cv2.INTER_AREA).astype(np.float32)
        s.su, s.sv = s.W / (s.u1 - s.u0), s.H / s.h
    def px(s, u0, v0, u1, v1):
        x0, x1 = int(round((u0 - s.u0) * s.su)), int(round((u1 - s.u0) * s.su)); y0, y1 = int(round((s.g + s.h - v1) * s.sv)), int(round((s.g + s.h - v0) * s.sv))
        return max(0, x0), max(0, y0), min(s.W, x1), min(s.H, y1)
    def posa(s, pez, d, sfuma=5, maschera=None):
        x0, y0, x1, y1 = s.px(*d); w, h = x1 - x0, y1 - y0
        pez = cv2.resize(pez, (w, h), interpolation=cv2.INTER_AREA if pez.shape[1] > w else cv2.INTER_CUBIC).astype(np.float32)
        m = np.ones((h, w), np.float32)
        if maschera is not None: m = cv2.resize(maschera, (w, h))
        if sfuma:
            r = np.ones((h, w), np.float32)
            gx = np.minimum(np.arange(w) + 1, np.arange(w)[::-1] + 1) / sfuma; gy = np.minimum(np.arange(h) + 1, np.arange(h)[::-1] + 1) / sfuma
            # ai bordi della facciata non si sfuma
            if x0 == 0: gx[:w // 2] = 1
            if x1 == s.W: gx[w // 2:] = 1
            if y0 == 0: gy[:h // 2] = 1
            if y1 == s.H: gy[h // 2:] = 1
            m = m * np.clip(np.minimum(gx[None], gy[:, None]), 0, 1)
        z = s.im[y0:y1, x0:x1]; s.im[y0:y1, x0:x1] = z + (pez - z) * m[..., None]
    def prendi(s, r, flip=False, da=None):
        if da:
            o = orto(da); p = o.taglia(r[0], r[2], r[1], r[3], s.ppm)
        else:
            x0, y0, x1, y1 = s.px(*r); p = s.im[y0:y1, x0:x1].copy()
        return p[:, ::-1] if flip else p
    # operazioni -------------------------------------------------------------------------------------------
    def fuso(s, d, su, sv=None, flip=False, da=None, w=None, h=None):
        """come clona, ma il pezzo prende la luce di ciò che gli sta intorno (raccordo di Poisson)"""
        sv = d[1] if sv is None else sv; w = w or d[2] - d[0]; h = h or d[3] - d[1]; p = np.clip(s.prendi((su, sv, su + w, sv + h), flip, da), 0, 255).astype(np.uint8); x0, y0, x1, y1 = s.px(*d); q = 6
        p = cv2.resize(p, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA); b = cv2.copyMakeBorder(np.clip(s.im, 0, 255).astype(np.uint8), q, q, q, q, cv2.BORDER_REFLECT_101)
        m = np.full(p.shape[:2], 255, np.uint8); m[:2] = m[-2:] = 0; m[:, :2] = m[:, -2:] = 0
        b = cv2.seamlessClone(p, b, m, (x0 + q + (x1 - x0) // 2, y0 + q + (y1 - y0) // 2), cv2.NORMAL_CLONE); s.im = b[q:-q, q:-q].astype(np.float32)
    def clona(s, d, su, sv=None, flip=False, da=None, sfuma=5, w=None, h=None, tinta=None):
        """riempie d = (u0, v0, u1, v1) con il pezzo che comincia in (su, sv)"""
        sv = d[1] if sv is None else sv; w = w or d[2] - d[0]; h = h or d[3] - d[1]
        p = s.prendi((su, sv, su + w, sv + h), flip, da).astype(np.float32)
        if tinta is not None: p = np.clip(p * np.array(tinta[::-1], np.float32), 0, 255)
        s.posa(p, d, sfuma)
    def intonaco(s, d, r, sfuma=9, poisson=True, rif=None):
        """riempie d con l'intonaco del rettangolo r ripetuto a specchio, raccordato ai bordi"""
        p = s.prendi(r); x0, y0, x1, y1 = s.px(*d); w, h = x1 - x0, y1 - y0
        if rif: p = np.clip(p * (np.median(s.prendi(rif).reshape(-1, 3), 0) / np.median(p.reshape(-1, 3), 0)), 0, 255)
        riga = np.concatenate([p, p[:, ::-1]] * (w // (2 * p.shape[1]) + 1), 1)[:, :w]; q = np.concatenate([riga, riga[::-1]] * (h // (2 * p.shape[0]) + 1), 0)[:h]
        if poisson and x0 > 2 and y0 > 2 and x1 < s.W - 3 and y1 < s.H - 3:
            m = np.full((h, w), 255, np.uint8); m[:1] = m[-1:] = 0; m[:, :1] = m[:, -1:] = 0
            base = np.clip(s.im, 0, 255).astype(np.uint8)
            s.im = cv2.seamlessClone(np.clip(q, 0, 255).astype(np.uint8), base, m, (x0 + w // 2, y0 + h // 2), cv2.NORMAL_CLONE).astype(np.float32)
        else: s.posa(q, d, sfuma)
    def togli(s, *d, r=5):
        x0, y0, x1, y1 = s.px(*d); m = np.zeros((s.H, s.W), np.uint8); m[y0:y1, x0:x1] = 255
        s.im = cv2.inpaint(np.clip(s.im, 0, 255).astype(np.uint8), m, r, cv2.INPAINT_TELEA).astype(np.float32)
    def sfoca(s, *d, r=9):
        x0, y0, x1, y1 = s.px(*d); z = s.im[y0:y1, x0:x1]; s.posa(cv2.GaussianBlur(z, (0, 0), r), d, 8)

def ritocca(t):
    k = t.k
    if k == '34':
        t.clona((-.29, 3.1, .42, 4.55), 2.45, 3.1); t.clona((-.29, 15.2, .62, 15.7), 2.2, 15.2); t.clona((5.55, 4.45, 6.75, 4.95), 3.75)
        t.sfoca(.28, 1.9, 1.9, 2.35, r=14); t.clona((.28, 2.2, 1.91, 2.6), 3.46, 2.2, w=1.57); t.sfoca(.6, .75, 1.25, 1.45, r=4)
    if k == '32':
        t.clona((5.42, .95, 6.05, 1.45), 2.4, sfuma=8); t.clona((9.02, 0, 9.12, 14), 8.86, flip=True)
    if k == '36':
        t.clona((-2.35, 11.7, .07, 13.8), -7.42, 11.7); t.clona((-1.0, 2.92, .02, 4.3), -2.95, 2.92); t.sfoca(-3.7, .98, -2.9, 1.28, r=16); t.sfoca(-6.5, .98, -5.85, 1.26, r=12)
        t.clona((-.12, 3.0, .07, 13.8), -.3, flip=True, sfuma=3); t.clona((-.06, 0, .07, 3.02), -2.36, sfuma=2)
    if k == '47':
        t.togli(-.1, 13.3, .15, 13.95); t.clona((-9.0, 2.95, -8.7, 3.5), -8.4 + .1, 2.95)
        t.clona((.0, 3.3, .15, 14), -.2 - .1, flip=True, sfuma=2) if False else None
    if k == '26':
        t.clona((-1.5, 14.78, .18, 15.0), -3.5, 14.78, sfuma=3); t.clona((-.72, 14.1, .18, 15.0), -3.55, 14.1); t.clona((-6.68, 0, -5.88, 1.15), -2.82, .02, h=1.1)
    if k == '22':
        t.togli(-.2, 14.75, .15, 15.0); t.clona((3.42, 2.4, 5.02, 3.2), 3.42, 2.4); t.sfoca(3.75, 2.42, 4.75, 3.1, r=12); t.sfoca(6.7, 2.42, 8.1, 3.15, r=12); t.clona((9.35, 0, 9.53, 15), 9.1, sfuma=3)
    if k == '37':
        t.clona((-2.7, 14.6, -2.3, 15.55), -4.57, 14.6, sfuma=3); t.clona((-2.33, 12.42, -.36, 15.55), -6.66, 12.42); t.clona((-.4, 11.6, .2, 15.55), -7.29, 11.6, flip=True)
        t.sfoca(-6.4, .3, -5.1, 1.6, r=5); t.sfoca(-2.1, 1.95, -.3, 2.3, r=6); t.togli(-1.45, 1.5, -.75, 1.95)
    if k == '18':
        t.clona((-8.55, 13.7, -6.55, 15.6), -5.75, 13.7)
        t.intonaco((-8.5, .08, -5.66, 2.76), (-3.38, .3, -2.42, 2.6)); t.clona((-8.35, .1, -6.45, 2.5), 3.1, 0, da='32', w=2.26, h=2.82, sfuma=0)
        t.sfoca(-5.35, 1.6, -3.62, 2.5, r=10); t.clona((-1.9, .24, -.46, 2.2), -1.5 - .02, -.18, da='26', w=1.5, h=2.2, sfuma=2); t.togli(-.62, .2, -.42, 2.25, r=4)
        x0, y0, x1, y1 = t.px(-.56, .2, -.3, 2.28); c = cv2.GaussianBlur(t.im[y0:y1, x1 + 2:x1 + 6].mean(1, keepdims=True), (1, 9), 0).reshape(y1 - y0, 1, 3); t.im[y0:y1, x0:x1] = c * np.linspace(.28, .85, x1 - x0)[None, :, None]     # era una barriera arancione
    if k == '14':
        t.togli(-8.26, 14.6, -7.8, 14.9); t.intonaco((-8.24, .03, -5.95, 4.85), (-3.4, .3, -2.3, 3.1)); t.clona((-5.97, .02, -5.66, 3.3), -3.72, .02, flip=True)
        t.clona((-5.66, .1, -4.75, 2.05), -4.72, .1, flip=True, w=.95); t.clona((-8.2, 0, -6.3, 2.84), .02, 0, da='34', w=2.34, h=2.84, sfuma=0); t.sfoca(-8.0, 1.85, -6.66, 2.6, r=14)
        t.clona((-5.7, 2.85, -3.7, 3.1), -5.7, 2.6, sfuma=2) if False else None
    if k == '16':
        t.clona((-.02, 13.95, .95, 14.55), 5.72, 13.95); t.clona((5.62, .03, 6.98, 1.98), 4.36, .03, flip=True, w=1.36); t.clona((6.95, .03, 7.96, 1.98), 4.4, .03, w=1.01); t.clona((7.95, 0, 8.29, 2.7), 3.83, 0, flip=True, w=.34)
        t.clona((5.5, 4.32, 6.3, 4.86), 6.9, 4.32)
    if k == '28':
        for a, b in ((-.15, 9.12),): pass
        t.intonaco((1.2, 4.3, 9.0, 6.49), (.35, 10.4, 2.9, 11.6), poisson=False, sfuma=22, rif=(.6, 4.5, 1.15, 6.3)); t.clona((1.2, 6.46, 4.7, 6.74), -.15, 6.46, w=1.35, sfuma=3); t.clona((4.6, 6.46, 8.2, 6.74), -.15, 6.46, w=1.35, flip=True, sfuma=3)
        for u in (1.55, 5.25): t.intonaco((u, 6.72, u + (2.0 if u < 3 else 1.6), 7.06), (5.5, 10.45, 6.9, 10.8), poisson=False, sfuma=4, rif=(5.5, 7.2, 6.6, 8.2))
        for u0, u1 in ((3.48, 5.22), (6.8, 8.45)): t.clona((u0, 6.7, u1, 7.12), u0, 7.1, sfuma=4)
        t.clona((-.15, 4.0, .35, 6.1), .55, 4.0); t.intonaco((5.28, 3.55, 6.22, 4.66), (2.62, 3.4, 2.95, 4.3), poisson=False, rif=(.6, 3.7, 2.4, 4.3)); t.clona((5.68, .02, 6.35, 1.2), 2.6, 1.3, w=.36, h=1.2, sfuma=6)
        t.clona((.17, .08, 2.26, 2.42), 3.46, .1, da='34', w=1.58, h=2.45, sfuma=0); t.togli(-.15, 15.6, .2, 15.9)
    if k == '33':
        t.clona((-4.47, 0, .25, 3.96), -4.5, 0, flip=True, da='45', sfuma=5); t.clona((-4.47, 0, -4.17, .18), -4.47, .43, sfuma=2); t.intonaco((-4.47, 3.8, .25, 4.5), (-2.05, 3.05, -1.15, 3.75), poisson=False, sfuma=7); t.intonaco((-4.4, 7.7, -3.7, 8.6), (-2.3, 7.0, -1.6, 7.6)) if False else None
    if k == '27':
        t.clona((-.02, 12.8, .98, 15.03), 1.6, 12.8, sfuma=14); t.intonaco((.05, .1, 5.0, 4.08), (.3, 9.75, 4.7, 10.8), poisson=False, sfuma=0); t.clona((-.02, 0, 5.06, 2.95), -5.1, 0, da='36', tinta=(1.03, .93, .62), sfuma=26)
        t.clona((.58, 0, 2.3, 2.7), -4.5, 0, da='36', sfuma=2); x = t.px(2.93, 0, 5.01, 2.86); w, h = x[2] - x[0], x[3] - x[1]
        m = np.zeros((h, w), np.float32); cv2.ellipse(m, (w // 2, w // 2), (w // 2 - 2, w // 2 - 2), 0, 180, 360, 1, -1); m[w // 2:, 2:-2] = 1
        t.posa(t.prendi((-2.15, 0, -.07, 2.86), da='36'), (2.93, 0, 5.01, 2.86), 0, cv2.GaussianBlur(m, (0, 0), 1.2)); t.sfoca(1.38, .98, 2.18, 1.28, r=16)
    if k == '45':
        t.clona((-.14, 13.2, .67, 14.02), -2.42, 13.2); t.clona((-.6, 13.98, .67, 14.25), -2.4, 13.98); t.clona((.5, 0, .67, 14.25), .2, sfuma=3); t.clona((-.08, 0, .67, .18), -.08, .43, sfuma=2)      # via i sacchetti
    if k == '42':
        t.clona((-12.94, 0, .19, 3.86), -13.0, 0, flip=True, da='47', sfuma=2, tinta=(.93, .92, .93)); t.intonaco((-12.94, 3.72, .19, 4.24), (-3.0, 7.75, -1.2, 8.4), poisson=False, sfuma=5, rif=(-10.5, 2.95, -9.6, 3.35)); t.clona((-.78, 4.2, .19, 4.66), -4.3, 4.2)

def lin(x): x = x / 255.; return np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)
def srgb(x): x = np.clip(x, 0, 1); return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055) * 255

def muro(t):
    """maschera dell'intonaco nudo: fuori da tutte le forme"""
    m = np.ones((t.H, t.W), np.uint8)
    for f in R[t.k]['forme']:
        x0, y0, x1, y1 = t.px(f[1], f[2] + t.g, f[3], f[4] + t.g); m[max(0, y0 - 6):y1 + 6, max(0, x0 - 6):x1 + 6] = 0
    for q in R[t.k]['insegne']: x0, y0, x1, y1 = t.px(q[0], q[1] + t.g, q[2], q[3] + t.g); m[y0:y1, x0:x1] = 0
    return m > 0

def pareggia(t):
    a = lin(np.clip(t.im, 0, 255)[..., ::-1]); m = muro(t); Y = a @ np.array([.2126, .7152, .0722])
    # luce che cala sotto la gronda e verso terra: si misura sull'intonaco, fascia per fascia
    n = 28; q = np.linspace(0, t.H, n + 1).astype(int); c, l = [], []
    for i in range(n):
        z = Y[q[i]:q[i + 1]][m[q[i]:q[i + 1]]]
        if z.size > 500: c.append((q[i] + q[i + 1]) / 2); l.append(np.median(z))
    prof = np.interp(np.arange(t.H), c, l); prof = cv2.GaussianBlur(prof.astype(np.float32)[:, None], (1, 0) if False else (1, 401), 90)[:, 0]
    ref = np.median(prof[t.H // 6: t.H * 2 // 3]); yy = np.arange(t.H) / t.H; forza = .85 - .3 / (1 + np.exp(-(yy - .74) * 26))
    a = a * ((ref / prof) ** forza)[:, None, None]
    zona = a[t.H // 8: t.H * 2 // 3][m[t.H // 8: t.H * 2 // 3]]; col = np.median(zona, 0); y = col @ np.array([.2126, .7152, .0722])
    # dominante fredda delle foto nuvolose: l'intonaco chiaro torna leggermente caldo
    if col[2] / col[0] > .74:
        wb = (np.array([1.0, .965, .85]) / (col / col[0])) ** .8; a = a * wb; col = col * wb
    # intonaco chiaro verso .56; la pietra forte (alb) resta scura com'è davvero
    alb = R[t.k].get('alb', .56); g = alb * (y / alb) ** .45 / y; a = a * g; col = col * g
    # ombre appena più profonde: i neri delle foto sono velati
    a = np.clip(a - .006, 0, None) / .994
    s = srgb(a); s = s + .45 * (s - cv2.GaussianBlur(s, (0, 0), 1.1))
    return np.clip(s, 0, 255)[..., ::-1].astype(np.uint8), [round(float(x), 4) for x in col]

def soglie(im, n=24):
    """le ultime righe finiscono spalmate sui gradini: via le frange colorate dell'obiettivo e i bianchi bruciati del marciapiede"""
    z = im[-n:].astype(np.float32); g = z.mean(-1, keepdims=True); rif = cv2.GaussianBlur(im[-4 * n:-n].astype(np.float32).mean(0, keepdims=True), (0, 0), 9); rg = np.maximum(rif.mean(-1, keepdims=True), 1)
    # si toccano solo i pixel sbagliati: molto più chiari di ciò che sta sopra, oppure colorati dove sopra non c'è colore
    cz = np.abs(z - g).max(-1, keepdims=True); cr = np.abs(rif - rg).max(-1, keepdims=True); verde = z[..., 1:2] - np.maximum(z[..., :1], z[..., 2:])
    m = np.clip(np.maximum(np.maximum((g - rg - 20) / 16, (cz - cr - 14) / 10), np.where(rif[..., 1:2] > rif.max(-1, keepdims=True) - 1, 0, (verde - 3) / 5)), 0, 1)
    m = cv2.GaussianBlur(cv2.dilate(m[..., 0], np.ones((3, 7), np.uint8)), (0, 0), 1.6)[..., None] * np.clip((np.arange(n) + 1) / (n * .4), 0, 1)[:, None, None]
    # il pixel corretto tiene il disegno della foto, spento, con metà del colore di sopra
    giusto = np.minimum(g * .8, rg + 6) * (1 + .5 * (rif / rg - 1)); im = im.copy(); im[-n:] = np.clip(z + (giusto - z) * m, 0, 255).astype(np.uint8); return im

def fai(k):
    t = Tela(k); ritocca(t); im, col = pareggia(t); im = im if k in ('33', '45') else soglie(im); scrivi(f'{OUT}/f_{k}.png', im)
    return k, dict(u=[t.u0, t.u1], h=t.h, w=t.W, hpx=t.H, muro=col)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); ks = sys.argv[1:] or [k for k in R if k != 'volta']; f = f'{OUT}/facciate.json'
    d = json.load(open(f)) if os.path.exists(f) else {}
    with ProcessPoolExecutor(6) as ex:
        for k, v in ex.map(fai, ks): d[k] = v
    json.dump(d, open(f, 'w'), indent=1); print({k: v['muro'] for k, v in d.items()})
