"""Pack the generated UI art into assets/ui.

Usage:
  python -I tools/compile-ui-art.py route backdrop.png parchment.png icons.png
      hall.webp (menu backdrop), map-parchment.webp and map-icons.png (4 x 2 route icons)
  python -I tools/compile-ui-art.py scenes scenes.png frame.png
      scenes.webp (3 x 2 room and result vignettes) and frame.png (9-slice panel frame)
"""
from pathlib import Path
import runpy, sys
from PIL import Image, ImageOps

HERE = Path(__file__).resolve().parent
ART = runpy.run_path(str(HERE / "compile-arena-art.py"))
OUT = HERE.parent / "assets" / "ui"
OUT.mkdir(exist_ok=True)


def route(backdrop, parchment, icons):
    with Image.open(backdrop) as image:
        ImageOps.fit(image.convert("RGB"), (1280, 720), Image.Resampling.LANCZOS).save(OUT / "hall.webp", quality=86, method=6)
    with Image.open(parchment) as image:
        sheet = image.convert("RGBA")
        sheet.crop(sheet.getbbox()).resize((640, 960), Image.Resampling.LANCZOS).save(OUT / "map-parchment.webp", quality=90, method=6)
    # Each icon is centred in a 96px cell so CSS can address cells by percentage.
    cells = ART["read_cells"](icons, 4, 2, "map icons")
    atlas = Image.new("RGBA", (4 * 96, 2 * 96))
    for i, cell in enumerate(cells):
        icon = ImageOps.contain(cell, (86, 86), Image.Resampling.LANCZOS)
        atlas.alpha_composite(icon, (i % 4 * 96 + (96 - icon.width) // 2, i // 4 * 96 + (96 - icon.height) // 2))
    atlas.save(OUT / "map-icons.png", optimize=True)


def scenes(sheet, frame):
    cells = ART["read_cells"](sheet, 3, 2, "scenes")
    atlas = Image.new("RGBA", (3 * 480, 2 * 270))
    for i, cell in enumerate(cells):
        art = ImageOps.contain(cell, (470, 262), Image.Resampling.LANCZOS)
        atlas.alpha_composite(art, (i % 3 * 480 + (480 - art.width) // 2, i // 3 * 270 + (270 - art.height) // 2))
    atlas.save(OUT / "scenes.webp", quality=90, method=6)
    with Image.open(frame) as image:
        border = image.convert("RGBA")
        border.crop(border.getbbox()).resize((240, 240), Image.Resampling.LANCZOS).save(OUT / "frame.png", optimize=True)


if __name__ == "__main__":
    {"route": route, "scenes": scenes}[sys.argv[1]](*sys.argv[2:])
    for f in sorted(OUT.iterdir()):
        print(f.name, f.stat().st_size)
