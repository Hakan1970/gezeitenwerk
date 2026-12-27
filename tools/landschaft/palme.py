"""Zeichnet einen Palmwedel, ganz ohne Vorlage. Aufruf: palme.py <Ziel>"""
import math, random, sys
from PIL import Image, ImageDraw
Z = sys.argv[1]; R = random.Random(7); B, H = 1024, 1024
im = Image.new('RGBA', (B, H)); d = ImageDraw.Draw(im)
mitte = lambda t: (B / 2 + 26 * math.sin(t * 2.2), H - 8 - t * (H - 190))
def blatt(x, y, a, l, b, f):
    """schmales, leicht hängendes Fiederblatt mit heller Mittelrippe"""
    li, re, mi = [], [], []
    for i in range(9):
        t = i / 8; w = b * math.sin(math.pi * min(t * .92 + .1, 1)) ** .7; k = a + .35 * t * t * (1 if math.cos(a) > 0 else -1)
        px, py = x + math.cos(k) * l * t, y + math.sin(k) * l * t; li.append((px - math.sin(k) * w, py + math.cos(k) * w)); re.append((px + math.sin(k) * w, py - math.cos(k) * w)); mi.append((px, py))
    d.polygon(li + re[::-1], fill=tuple(int(c) for c in f) + (255,)); d.line(mi, fill=tuple(min(int(c * 1.25), 255) for c in f) + (255,), width=2)
n = 62
for i in range(n):
    t = .1 + .9 * i / (n - 1); x, y = mitte(t); lang = 430 * math.sin(math.pi * min(.16 + t * .8, 1)) ** .75 + 40
    for s in (-1, 1):
        g = R.uniform(.72, 1.12); alt = R.random() < .07; f = [c * g for c in ((150, 128, 74) if alt else (96, 122, 58))]
        a = -math.pi / 2 + s * (1.12 - .72 * t + R.uniform(-.09, .09)); blatt(x, y + R.uniform(-5, 5), a, lang * R.uniform(.86, 1.06), 8.5, f)
for i in range(60): d.line([mitte(i / 60), mitte((i + 1) / 60)], fill=(150, 138, 84, 255), width=int(15 - 11 * i / 60))
im.save(f'{Z}/palmwedel.png')
