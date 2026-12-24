"""Cielo del tramonto: kloppenheim_06_puresky (Poly Haven, CC0) -> striscia LDR 4096x760, da -3.5 a +63 gradi."""
import cv2, numpy as np, os
from PIL import Image
a = cv2.imread('.cache/hdri/kloppenheim_06_puresky_4k.hdr', cv2.IMREAD_UNCHANGED).astype(np.float32); H, W = a.shape[:2]; l = a.mean(-1); y, x = np.unravel_index(int(cv2.GaussianBlur(l, (0, 0), 3).argmax()), l.shape); SX, SE = x, 90 - (y + .5) / H * 180; print('sole a colonna', SX, 'elevazione', round(SE, 1))
r0, r1 = int((90 - 63.3) / 180 * H), int((90 + 3.5) / 180 * H); a = a[r0:r1, :, ::-1]; med = np.median(a.max(-1)); print('mediana', med, a.shape)
a = a / med * .42; h = a.shape[0]; e = (np.arange(h) / h)[::-1][:, None, None] * 66.8 - 3.5
# più saturo e più caldo verso l'orizzonte, azzurro pulito in alto
g = a.mean(-1, keepdims=True); a = g + (a - g) * 1.35; a = np.maximum(a, 1e-4); k = np.exp(-np.clip(e, 0, 90) / 14.); a = a * (1 + k * (np.array([1.22, .98, .74], np.float32) - 1)); d = np.abs(((np.arange(W)[None, :, None] - SX) / W * 360 + 180) % 360 - 180); s = np.exp(-(d / 75.) ** 2)
f = np.exp(-np.clip(e, 0, 90) / 5.5) * .62; a = a * (1 - f) + (np.array([1.0, .66, .36], np.float32) * s + np.array([.80, .62, .60], np.float32) * (1 - s)) * f          # foschia d'oro dalla parte del sole, rosa dall'altra
y = a.max(-1, keepdims=True); t = np.where(y > .72, .72 + .28 * (1 - np.exp(-(y - .72) / .28 * .75)), y); a = a * t / np.maximum(y, 1e-5)
dx = d * np.cos(np.radians(e)); q = np.sqrt(dx ** 2 + (e - SE) ** 2); b = np.clip(np.exp(-(q / 3.2) ** 1.3) * 1.4 + np.exp(-q / 14) * .30, 0, 1); a = a * (1 - b) + np.array([1.0, .90, .66], np.float32) * b
s = np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 1e-6, 1) ** (1 / 2.4) - .055) * 255; s = s + (np.random.default_rng(0).random(s.shape[:2]) - .5)[..., None] * .9; s = cv2.resize(np.clip(np.round(s), 0, 255).astype(np.uint8), (4096, 760), interpolation=cv2.INTER_AREA)
im = Image.fromarray(s); im.save('public/citta/cielo_sera.webp', quality=93, method=6); im.resize((2048, 380), Image.LANCZOS).save('shots/pv/cielo_sera.jpg', quality=90); print(os.path.getsize('public/citta/cielo_sera.webp') // 1024, 'KB; sole a', round(SX / W, 4))
