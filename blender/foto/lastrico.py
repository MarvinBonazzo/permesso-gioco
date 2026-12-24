"""Lastricato fiorentino: lastre di macigno in filari, senza ripetizioni evidenti. Il disegno è periodico lungo la strada.
Uso: python lastrico.py -> .cache/tex/strada_servi.png (carreggiata + cordolo + marciapiede), .cache/tex/lungarno.png"""
import cv2, numpy as np, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from raddrizza import leggi, scrivi
PH = '.cache/ph/'

def rumore(h, w, cella, rng, per=(True, True)):
    """rumore morbido periodico"""
    a, b = max(1, round(h / cella)), max(1, round(w / cella)); g = rng.normal(size=(a, b)).astype(np.float32); g = np.pad(g, 2, mode='wrap')
    k = cv2.resize(g, (int(round((b + 4) * w / b)), int(round((a + 4) * h / a))), interpolation=cv2.INTER_CUBIC); y, x = int(round(2 * h / a)), int(round(2 * w / b)); return k[y:y + h, x:x + w]

def grana(nome, h, w, scala, rng, ppm=130):
    """solo il dettaglio fine di una foto di pietra (senza le macchie grandi), ripetuto a specchio; `scala` vale a 130 punti per metro"""
    k = ppm / 130; scala = scala * k
    t = cv2.cvtColor(leggi(PH + nome), cv2.COLOR_BGR2GRAY).astype(np.float32) / 255; t = cv2.resize(t, None, fx=scala, fy=scala, interpolation=cv2.INTER_AREA if scala < 1 else cv2.INTER_CUBIC)
    t = t - cv2.GaussianBlur(t, (0, 0), 14 * k); t /= t.std(); t = np.concatenate([t, t[:, ::-1]], 1); t = np.concatenate([t, t[::-1]], 0)
    return np.tile(t, (h // t.shape[0] + 1, w // t.shape[1] + 1))[:h, :w]

def lastre(W, H, ppm, larg, lung, ang, seme, n, giunto=.011, tono=(.33, .315, .285), chiaro=.1, righe=.5, ciclo=False):
    """W, H in metri; filari larghi `larg` inclinati di `ang` gradi; periodo H = n filari. -> albedo lineare, altezza"""
    rng = np.random.default_rng(seme); w, h = int(round(W * ppm)), int(round(H * ppm)); X, Z = np.meshgrid((np.arange(w) + .5) / ppm, (np.arange(h) + .5) / ppm)
    # giunti leggermente storti
    X = X + .012 * rumore(h, w, .5 * ppm, rng); Z2 = Z + .012 * rumore(h, w, .5 * ppm, rng)
    q = np.radians(ang); c, s = np.cos(q), np.sin(q); A = X * c + Z2 * s; B = -X * s + Z2 * c; da, db = H * s, H * c        # spostarsi di un periodo = (da, db)
    L = db / n; r = np.floor(B / L).astype(int); fb = B - r * L; per = r // n; rr = r - per * n; A0 = A - per * da
    amin, amax = A0.min() - 3, A0.max() + 3; idx = np.zeros((h, w), int); d0 = np.zeros((h, w), np.float32); d1 = d0.copy(); base = 0; tinte = []
    for i in range(n):
        m = rr == i; j = [amin - rng.uniform(0, lung[1])]
        while j[-1] < amax: j.append(j[-1] + rng.uniform(*lung) * (1 if rng.random() > .15 else .6))
        if ciclo:           # il filare si richiude su se stesso: la texture si affianca senza giunta
            q = [rng.uniform(*lung) * (1 if rng.random() > .15 else .6)]
            while sum(q) < W - .3: q.append(rng.uniform(*lung) * (1 if rng.random() > .15 else .6))
            q = np.array(q) * W / sum(q); s0 = -rng.uniform(.2, .8) * q[0]; j = np.concatenate([[s0 - q[-1]], s0 + np.concatenate([[0], np.cumsum(q)]), [s0 + W + q[0]]]); k = np.clip(np.searchsorted(j, A0[m]) - 1, 0, len(j) - 2); idx[m] = base + (k - 1) % len(q); d0[m] = A0[m] - j[k]; d1[m] = j[k + 1] - A0[m]; base += len(q); continue
        j = np.array(j); k = np.searchsorted(j, A0[m]) - 1; idx[m] = base + k; d0[m] = A0[m] - j[k]; d1[m] = j[k + 1] - A0[m]; base += len(j)
    bordo = np.minimum(np.minimum(fb, L - fb), np.minimum(d0, d1)); bordo = bordo + .003 * rumore(h, w, .05 * ppm, rng)
    N = base; T = rng.normal(0, 1, N); cal = rng.normal(0, 1, N); nuova = rng.random(N) < .05; incl = rng.normal(0, 1, (N, 2)); liscia = rng.random(N); dirz = rng.random(N) < .5; fase = rng.uniform(0, 9, N)
    lum = 1 + .10 * T[idx] + nuova[idx] * .16; col = np.array(tono)[None, None] * lum[..., None]; cc = cal[idx][..., None]
    col = col * (1 + cc * np.array([.018, .003, -.024]))
    g1 = grana('concrete_wall_006_d.jpg', h, w, .55, rng, ppm); g2 = grana('rock_tile_floor_d.jpg', h, w, .7, rng, ppm)
    mac = rumore(h, w, .22 * ppm, rng) * .5 + rumore(h, w, .9 * ppm, rng) * .5
    alt = .0016 * g1 + .0012 * g2 + (incl[idx, 0] * (fb - L / 2) + incl[idx, 1] * (np.minimum(d0, d1) - .2)) * .008
    # scalpellatura: righe parallele, consumate al centro della lastra
    v = np.where(dirz[idx], fb + A0, A0 - fb) * .7071 + .004 * rumore(h, w, .2 * ppm, rng); rig = np.sin(2 * np.pi * v / .034 + fase[idx]); us = np.clip(1.25 - liscia[idx] * 1.3 - .25 * mac, 0, 1) * righe
    alt = alt + rig * us * .0011; smusso = np.clip(bordo / .022, 0, 1); alt = alt - .008 * (1 - smusso) ** 2
    gi = np.clip((bordo - giunto * .45) / .006, 0, 1)                                                                    # 0 nel giunto
    col = col * (1 + .055 * g1 + .045 * g2 + .05 * mac - .05 * rig * us * (.5))[..., None]
    sporco = np.exp(-np.clip(bordo, 0, None) / .03) * .22 + np.clip(rumore(h, w, .35 * ppm, rng) - 1.1, 0, 1) * .16; col = col * (1 - sporco)[..., None]
    terra = np.array([.075, .067, .055])[None, None] * (1 + .3 * g2[..., None]); col = col * gi[..., None] + terra * (1 - gi[..., None]); alt = alt - .010 * (1 - gi)
    col = np.ascontiguousarray(col.astype(np.float32))
    # gomme e macchiette
    for _ in range(int(W * H * .5)):
        y, x = rng.integers(h), rng.integers(w); cv2.circle(col, (int(x), int(y)), int(rng.uniform(1.2, 2.6) * ppm / 130), tuple(float(q) for q in np.array(tono) * rng.uniform(.35, .55)), -1, cv2.LINE_AA)
    return np.clip(col, .01, .9), alt, gi

def ombra(alt, ppm, S, forza=1.0):
    """rilievo minuto illuminato dal sole del luogo: S = (x, y, z) del gioco; l'immagine ha z crescente verso il basso"""
    a = np.pad(alt.astype(np.float32), 4, mode='wrap'); gx = cv2.Sobel(a, cv2.CV_32F, 1, 0, ksize=3)[4:-4, 4:-4] / 8 * ppm; gz = cv2.Sobel(a, cv2.CV_32F, 0, 1, ksize=3)[4:-4, 4:-4] / 8 * ppm
    n = 1 / np.sqrt(1 + gx * gx + gz * gz); l = (-gx * S[0] + S[1] - gz * S[2]) * n / S[1]; return 1 + (np.clip(l, .25, 1.9) - 1) * forza

def srgb(x): x = np.clip(x, 0, 1); return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055) * 255

if __name__ == '__main__':
    os.makedirs('.cache/tex', exist_ok=True); P = 262; S = (-.27, .82, .50)   # sul telefono le lastre sotto ai piedi si vedono a 300 punti per metro
    H = 26 * .42 * np.sqrt(2)                                      # periodo della carreggiata
    a, z, _ = lastre(5.9, H, P, .42, (.55, 1.1), 45, 3, 26); a = a * ombra(z, P, S, .75)[..., None]
    # carreggiata consumata e un po' più scura ai lati, dove corre l'acqua
    x = np.linspace(-1, 1, a.shape[1])[None, :, None]; a = a * (1 - .16 * np.clip((np.abs(x) - .86) / .14, 0, 1))
    m, zm, _ = lastre(1.8, H, P, .6, (.8, 1.5), 0, 8, 25, tono=(.36, .345, .31), righe=.7); m = m * ombra(zm, P, S, .7)[..., None]
    c, zc, _ = lastre(.22, H, P, .22, (.9, 1.6), 90 - 1e-6, 5, 1, tono=(.40, .385, .35), righe=.3) if False else lastre(.22, H, P, 1.2, (3, 4), 0, 5, 13, tono=(.41, .395, .355), righe=.3); c = c * ombra(zc, P, S, .6)[..., None]
    t = np.concatenate([a, c[:a.shape[0]], m[:a.shape[0]]], 1); print('strada', t.shape, 'periodo', H, 'larghezze', a.shape[1], c.shape[1], m.shape[1])
    t = cv2.resize(t.astype(np.float32), (2048, 4096), interpolation=cv2.INTER_AREA); scrivi('.cache/tex/strada_servi.png', srgb(t)[..., ::-1].astype(np.uint8)); scrivi('shots/strada.jpg', srgb(t)[:2200:2, ::2, ::-1].astype(np.uint8))
