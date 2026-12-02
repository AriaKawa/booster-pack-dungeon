"""Prepare generated arena art.

  python -I tools/compile-arena-floor.py floor <floor.png>
      -> assets/arena/floor.webp     (cropped to the arena's 17:11 shape)
  python -I tools/compile-arena-floor.py props <sheet-on-magenta.png> <name> <name> ...
      -> assets/arena/<name>.png    (one per object, left to right, magenta keyed out, trimmed)
"""
import sys, os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'assets', 'arena')


def floor(path):
    img = Image.open(path).convert('RGB')
    w, h = img.size
    if w / h > 17 / 11:
        nw = round(h * 17 / 11)
        img = img.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else:
        nh = round(w * 11 / 17)
        img = img.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    target = os.path.join(OUT, 'floor.webp')
    img.save(target, quality=90, method=6)
    print(target, img.size, os.path.getsize(target))


def key_amount(c):
    """0 for solid art, 1 for pure magenta background, in between for soft edges."""
    r, g, b = c[:3]
    magenta = min(r, b) - g
    return max(0.0, min(1.0, (magenta - 60) / 120))


def props(path, names):
    img = Image.open(path).convert('RGBA')
    px = img.load()
    w, h = img.size
    for y in range(h):
        for x in range(w):
            k = key_amount(px[x, y])
            if k >= 1:
                px[x, y] = (0, 0, 0, 0)
            elif k > 0:
                r, g, b, _ = px[x, y]
                # Pull the magenta fringe back towards the art's own brown.
                px[x, y] = (int(r * (1 - k * .5)), g, int(b * (1 - k * .7)), int(255 * (1 - k)))
    used = [any(px[x, y][3] > 40 for y in range(0, h, 2)) for x in range(w)]
    spans, start = [], None
    for x, u in enumerate(used + [False]):
        if u and start is None:
            start = x
        elif not u and start is not None:
            if x - start > 24:
                spans.append((start, x))
            start = None
    print('objects', spans)
    if len(spans) != len(names):
        sys.exit('found %d objects, expected %d' % (len(spans), len(names)))
    for (a, b), name in zip(spans, names):
        part = img.crop((a, 0, b, h))
        part = part.crop(part.getbbox())
        target = os.path.join(OUT, name + '.png')
        part.save(target, optimize=True)
        print(target, part.size, os.path.getsize(target))


if __name__ == '__main__':
    if sys.argv[1] == 'floor':
        floor(sys.argv[2])
    else:
        props(sys.argv[2], sys.argv[3:])
