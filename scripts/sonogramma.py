"""Disegna volume e sonogramma delle registrazioni di scripts/orecchio.mjs.  python scripts/sonogramma.py out.png a.wav b.wav ..."""
import sys, wave, numpy as np
from PIL import Image, ImageDraw
out, files = sys.argv[1], sys.argv[2:]; W, H = 1500, 330; im = Image.new('RGB', (W, H * len(files)), 'white'); d = ImageDraw.Draw(im)
for k, f in enumerate(files):
    w = wave.open(f); sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), '<i2') / 32768; N = 2048; hop = max(1, len(x) // W); T = len(x) / sr
    S = np.stack([np.abs(np.fft.rfft(x[i:i + N] * np.hanning(N))) if i + N <= len(x) else np.zeros(N // 2 + 1) for i in range(0, hop * W, hop)], 1)
    fr = np.geomspace(60, 12000, 200); idx = np.clip((fr * N / sr).astype(int), 0, N // 2); G = 20 * np.log10(S[idx] + 1e-3); G = np.clip((G + 22) / 62, 0, 1)[::-1]
    im.paste(Image.fromarray((np.stack([G ** .7, G ** 1.6, .25 + .5 * G * (1 - G)], -1) * 255).astype('uint8')), (0, k * H + 20))
    r = np.array([np.sqrt(np.mean(x[i:i + hop * 4] ** 2) + 1e-12) for i in range(0, hop * W, hop)]); db = 20 * np.log10(r); y = np.clip((db + 60) / 60, 0, 1) * 100
    d.line([(i, k * H + 325 - v) for i, v in enumerate(y)], fill=(180, 30, 30)); d.text((6, k * H + 4), f'{f}  {T:.1f}s  rms medio {20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9):.1f} dB  picco {np.abs(x).max():.2f}  campioni a fondo scala {(np.abs(x) > .995).sum()}', fill='black')
    for s in range(0, int(T) + 1, 2): px = int(s / T * W); d.line([(px, k * H + 220), (px, k * H + 226)], fill='black'); d.text((px + 2, k * H + 216), str(s), fill='black')
im.save(out)
