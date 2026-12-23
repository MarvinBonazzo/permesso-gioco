"""Unisce più immagini in un provino: python provino.py uscita.jpg altezza img1 img2 ..."""
import sys
from PIL import Image
out, h = sys.argv[1], int(sys.argv[2])
ims = []
for p in sys.argv[3:]:
    im = Image.open(p).convert('RGB')
    ims.append(im.resize((max(1, round(im.width * h / im.height)), h), Image.LANCZOS))
W = sum(i.width for i in ims) + 6 * (len(ims) - 1)
rows, cur, w = [], [], 0
LIM = 2000
for i in ims:
    if w + i.width > LIM and cur:
        rows.append(cur); cur, w = [], 0
    cur.append(i); w += i.width + 6
rows.append(cur)
sheet = Image.new('RGB', (max(sum(i.width + 6 for i in r) - 6 for r in rows), (h + 6) * len(rows) - 6), (255, 0, 255))
y = 0
for r in rows:
    x = 0
    for i in r:
        sheet.paste(i, (x, y)); x += i.width + 6
    y += h + 6
sheet.save(out, quality=88)
print(sheet.size)
