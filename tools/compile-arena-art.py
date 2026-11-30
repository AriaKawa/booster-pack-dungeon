"""Prepare generated sprite sheets for the game. Input is a JSON object of source PNG paths."""
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageEnhance, ImageOps

ROOT = Path(__file__).resolve().parent.parent / "assets" / "arena"
GRID = {
    "tank": (5, 2, 56, 58),
    "fighter": (5, 2, 56, 58),
    "ranger": (5, 2, 56, 58),
    "mage": (5, 2, 56, 58),
    "support": (5, 2, 56, 58),
    "enemies": (3, 3, 58, 58),
    "equipment": (4, 3, 36, 36),
    "affix": (5, 2, 14, 14),
    "packs": (2, 2, 48, 72),
    "tiles": (4, 2, 30, 30),
    "ui": (4, 4, 26, 26),
    "hud": (4, 4, 26, 26),
    "effects": (4, 3, 48, 48),
}
TINTS = (
    "#acb1bc", "#c98d65", "#a6b789", "#8fc6d0", "#90bd8c",
    "#c998ad", "#b0a1dc", "#a0c8e1", "#dfbd79", "#c6a3da",
)


def seams(length, count, ink):
    cuts = [0]
    for i in range(1, count):
        ideal = round(i * length / count)
        slack = round(length / count * .13)
        cuts.append(min(range(ideal - slack, ideal + slack + 1),
                        key=lambda x: (int(ink[max(0, x-2):x+3].sum()), abs(x - ideal))))
    return cuts + [length]


def read_cells(path, cols, rows, name):
    with Image.open(path) as source:
        image = source.convert("RGBA")
    alpha = np.asarray(image.getchannel("A"))
    ink = alpha > 110
    if not ink.any():
        raise ValueError(f"{name} is empty")
    if (alpha[:3] > 200).mean() > .65 and name != "tiles":
        raise ValueError(f"{name} did not return transparent gutters")
    xs = seams(image.width, cols, ink.sum(axis=0))
    ys = seams(image.height, rows, ink.sum(axis=1))
    result = []
    for y in range(rows):
        for x in range(cols):
            chunk = image.crop((xs[x], ys[y], xs[x+1], ys[y+1]))
            opacity = chunk.getchannel("A")
            edge = opacity.point(lambda value: 255 if value >= (42 if name == "effects" else 118) else 0)
            box = edge.getbbox()
            if not box or min(box[2]-box[0], box[3]-box[1]) < 12:
                raise ValueError(f"{name} row {y+1}, column {x+1} is empty")
            chunk.putalpha(opacity.point(lambda value: 0 if value < (42 if name == "effects" else 96) else value))
            result.append(chunk.crop(box))
    return result


def resized(cell, w, h, name, index):
    paint = Image.new("RGBA", (w, h))
    if name == "tiles" and index in (0, 1, 2, 3, 5, 7):
        surface = cell.resize((w, h), Image.Resampling.BOX)
        paint.paste("#293d4a", (0, 0, w, h))
        paint.alpha_composite(surface)
        return paint
    margin = 1 if name in ("effects", "tiles") else 2
    sprite = ImageOps.contain(cell, (w-2*margin, h-2*margin), Image.Resampling.BOX)
    y = (h-sprite.height)//2
    if name in ("tank", "fighter", "ranger", "mage", "support", "enemies"):
        y = h-2-sprite.height
    if name != "effects":
        sprite.putalpha(sprite.getchannel("A").point(lambda alpha: 0 if alpha < 102 else 255))
    paint.alpha_composite(sprite, ((w-sprite.width)//2, y))
    return paint


def write_grid(name, cells, columns, width, height):
    if not cells or len(cells) % columns:
        raise ValueError(name)
    atlas = Image.new("RGBA", (columns*width, len(cells)//columns*height))
    for i, cell in enumerate(cells):
        atlas.alpha_composite(cell, (i%columns*width, i//columns*height))
    atlas.save(ROOT/(name+".png"), optimize=True)


def gear_families(bases, marks):
    for base in bases:
        opacity = base.getchannel("A")
        material = base.convert("RGB")
        light = ImageOps.grayscale(material)
        for color, mark in zip(TINTS, marks, strict=True):
            tint = ImageOps.colorize(light, "#14212e", color, "#f4e6c7")
            tint = Image.blend(material, tint, .36).convert("RGBA")
            tint.putalpha(opacity)
            tile = Image.new("RGBA", (36,36))
            tile.alpha_composite(tint, (0,0))
            tile.alpha_composite(mark, (22,22))
            yield tile


def main(sources):
    ROOT.mkdir(parents=True, exist_ok=True)
    staged = {}
    for name, (cols, rows, width, height) in GRID.items():
        cells = read_cells(sources[name], cols, rows, name)
        packed = [resized(cell, width, height, name, i) for i, cell in enumerate(cells)]
        staged[name] = packed
        if name not in ("equipment", "affix"):
            write_grid(name, packed, cols, width, height)
    staged["hud"][4].save(ROOT/"favicon.png", optimize=True)
    write_grid("gear", list(gear_families(staged["equipment"], staged["affix"])), 10, 36, 36)
    with Image.open(sources["frame"]) as texture:
        cloth = ImageOps.fit(texture.convert("RGB"), (192,192), Image.Resampling.BOX)
    cloth = ImageEnhance.Color(cloth).enhance(.64)
    cloth.save(ROOT/"slate.webp", lossless=True, method=6)
    with Image.open(sources["vault"]) as texture:
        vault = ImageOps.fit(texture.convert("RGB"), (640,360), Image.Resampling.BOX)
    vault.save(ROOT/"vault.webp", lossless=True, method=6)
    for image in sorted(ROOT.iterdir()):
        print(f"{image.name}: {image.stat().st_size:,} bytes")


if __name__ == "__main__":
    main(json.loads(Path(sys.argv[1]).read_text(encoding="utf-8-sig")))
