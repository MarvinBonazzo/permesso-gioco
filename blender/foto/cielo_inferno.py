"""Le due volte della caverna (blender/inferno_cielo.py) con fumo e foschia -> public/citta/cielo_inferno.webp 3072x1140: sopra il fuoco, sotto il ghiaccio; ognuna va da -3.5 a +63 gradi."""
import numpy as np, cv2, os
from PIL import Image
W, H = 3072, 570; rng = np.random.default_rng(2); el = (1 - (np.arange(H) + .5) / H)[:, None] * 66.8 - 3.5
def fumo(sx, sy, seme):
    """disturbo che si richiude attorno all'orizzonte"""
    r = np.random.default_rng(seme); t = np.zeros((H, W), np.float32); p = 1.
    for o in range(6):
        w, h = max(2, int(W / sx * 2 ** o)), max(2, int(H / sy * 2 ** o)); a = r.random((h + 2, w)).astype(np.float32); a = np.concatenate([a, a[:, :3]], 1); a = cv2.resize(a, (int(W * (w + 3) / w), int(H * (h + 2) / h)), interpolation=cv2.INTER_CUBIC)[:H, :W]; t += a * p; p *= .52
    return (t - t.min()) / np.ptp(t)
def volta(q, forza, basso, alto, dens, fumi):
    D = np.load(f'.cache/cotto/volta_{q}.npz'); c = D['c'].astype(np.float32) * forza; z = np.minimum(D['z'], 2000)
    f = 1 - np.exp(-np.maximum(z - 60, 0) / dens); k = np.clip(el / 46, 0, 1) ** .8; neb = np.array(basso, np.float32) * (1 - k[..., None]) + np.array(alto, np.float32) * k[..., None]; n = fumo(900, 210, 3) ** 1.6; m = fumo(420, 120, 9); neb = neb * (.45 + 1.1 * n[..., None]); f = np.clip(f * (.72 + .5 * m), 0, .97)[..., None]; c = c * (1 - f) + neb * f
    s = np.clip((fumo(700, 95, 21) - .46) * 2.4, 0, 1)[..., None] * np.exp(-((el - 17) / 15) ** 2)[..., None]; c = c * (1 - .62 * s) + np.array(fumi, np.float32) * s * .62
    o = np.exp(-np.clip(el + 1, 0, 90) / 4.2)[..., None]; c = c * (1 - o) + np.array(basso, np.float32) * o; b = cv2.GaussianBlur(np.maximum(c - .55, 0), (0, 0), 5) * .5 + cv2.GaussianBlur(np.maximum(c - .55, 0), (0, 0), 22) * .5; c = c + b
    y = c.max(-1, keepdims=True); t = np.where(y > .6, .6 + .4 * (1 - np.exp(-(y - .6) / .4 * .8)), y); return c * t / np.maximum(y, 1e-5)
a = volta('fuoco', 1.15, (.30, .085, .030), (.055, .016, .012), 420., (.10, .032, .020)); b = volta('ghiaccio', 1.35, (.16, .27, .40), (.030, .055, .095), 470., (.12, .20, .30)); a = np.concatenate([a, b]); s = np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 1e-6, 1) ** (1 / 2.4) - .055) * 255; s += (rng.random(s.shape[:2]) - .5)[..., None]
im = Image.fromarray(np.clip(np.round(s), 0, 255).astype(np.uint8)); im.save('public/citta/cielo_inferno.webp', quality=88, method=6); im.resize((1800, 668), Image.LANCZOS).save('shots/inf/cielo.jpg', quality=90); print(os.path.getsize('public/citta/cielo_inferno.webp') // 1024, 'KB')
