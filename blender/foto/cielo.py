"""Cielo: kloofendal_48d_partly_cloudy_puresky (Poly Haven, CC0) -> striscia LDR 4096x760, da -3.5 a +63 gradi."""
import cv2, numpy as np
a = cv2.imread('.cache/hdri/kloofendal_48d_partly_cloudy_puresky_4k.hdr', cv2.IMREAD_UNCHANGED).astype(np.float32); H, W = a.shape[:2]
r0, r1 = int((90 - 63.3) / 180 * H), int((90 + 3.5) / 180 * H); a = a[r0:r1, :, ::-1]
b = np.clip((a[..., 2] - a[..., 0]) / (a[..., 2] + 1e-4), 0, 1)[..., None] / .47; b = np.clip(b, 0, 1)
a = a * (1 + b * (np.array([.70, 1.02, 1.13], np.float32) - 1)) * 1.72          # l'azzurro perde il viola
# foschia calda all'orizzonte
e = (np.arange(a.shape[0]) / a.shape[0])[::-1][:, None, None] * 66.8 - 3.5; k = np.exp(-np.clip(e, 0, 90) / 5.0) * .5; a = a * (1 - k) + np.array([.80, .86, .94], np.float32) * k
y = a.max(-1, keepdims=True); t = np.where(y > .72, .72 + .28 * (1 - np.exp(-(y - .72) / .28 * .75)), y); a = a * t / np.maximum(y, 1e-5)
# bagliore attorno al sole
xs = np.arange(a.shape[1])[None] - (W - 1 - 2437); ys = np.arange(a.shape[0])[:, None] - (H / 2 - 47.9 / 180 * H - r0); d = np.sqrt((xs * .67) ** 2 + ys ** 2) / H * 180; g = np.clip(np.exp(-(d / 5.5) ** 1.3) * 1.5 + np.exp(-d / 16) * .22, 0, 1)[..., None]; a = a * (1 - g) + np.array([1.0, .985, .94], np.float32) * g
s = np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 1e-6, 1) ** (1 / 2.4) - .055) * 255; s = s + (np.random.default_rng(0).random(s.shape[:2]) - .5)[..., None] * .9
s = np.clip(np.round(s), 0, 255).astype(np.uint8); s = cv2.resize(s, (4096, 760), interpolation=cv2.INTER_AREA); import os; os.makedirs('public/citta', exist_ok=True)
from PIL import Image
im = Image.fromarray(s); im.save('public/citta/cielo.webp', quality=95, method=6); im.resize((2048, 380), Image.LANCZOS).save('shots/cielo2.jpg', quality=90); print(os.path.getsize('public/citta/cielo.webp') // 1024, 'KB')
