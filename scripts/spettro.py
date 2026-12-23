"""Misura i suoni scritti da ascolta.ts e ne disegna onda e spettro: python scripts/spettro.py uscita.jpg nome nome ..."""
import sys, numpy as np
from PIL import Image, ImageDraw
R = 32000; nomi = sys.argv[2:]; W, H = 300, 200; C = 6; sh = Image.new('RGB', (C * W, ((len(nomi) + C - 1) // C) * (H + 40)), (12, 12, 16)); d = ImageDraw.Draw(sh)
for k, n in enumerate(nomi):
    x = np.fromfile(f'.cache/suoni/{n}.f32', np.float32); bad = int((~np.isfinite(x)).sum()); x = np.nan_to_num(x); N = 1024; hop = max(1, (len(x) - N) // (W - 8) if len(x) > N * 2 else 32)
    y = np.pad(x, (0, N)); fr = np.array([y[i:i + N] * np.hanning(N) for i in range(0, len(x), hop)][:W - 8]); sp = 20 * np.log10(np.abs(np.fft.rfft(fr, axis=1)) + 1e-4)
    fmax = R / 2; ys = np.geomspace(60, fmax * .99, H); idx = (ys / fmax * (sp.shape[1] - 1)).astype(int); im = np.clip((sp[:, idx].T[::-1] + 40) / 80, 0, 1); im = np.stack([im * 255, im ** 2 * 220, (1 - im) * im * 400], -1).clip(0, 255).astype(np.uint8)
    ox, oy = k % C * W, k // C * (H + 40); sh.paste(Image.fromarray(im), (ox, oy)); en = np.abs(y[:len(x)]); w = np.array([en[i:i + hop].max() for i in range(0, len(x), hop)][:W - 8])
    for i, v in enumerate(w): d.line([(ox + i, oy + H + 26), (ox + i, oy + H + 26 - v * 24)], fill=(120, 220, 160))
    rms = float(np.sqrt((x ** 2).mean())); d.text((ox + 3, oy + 2), f'{n} {len(x) / R:.2f}s picco {np.abs(x).max():.2f} rms {rms:.2f}' + (f' NAN {bad}' if bad else ''), fill=(255, 255, 255)); print(f'{n:9s} {len(x) / R:5.2f}s picco {np.abs(x).max():.2f} rms {rms:.3f} media {x.mean():+.3f} nan {bad}')
sh.save(sys.argv[1], quality=88)
