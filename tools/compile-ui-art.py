"""Pack the generated UI art: menu backdrop, route parchment and the 4x2 route icon sheet.
Usage: python -I tools/compile-ui-art.py backdrop.png parchment.png icons.png"""
from pathlib import Path
import runpy, sys
from PIL import Image, ImageOps

HERE = Path(__file__).resolve().parent
ART = runpy.run_path(str(HERE / "compile-arena-art.py"))
OUT = HERE.parent / "assets" / "ui"
OUT.mkdir(exist_ok=True)
backdrop, parchment, icons = sys.argv[1:4]

with Image.open(backdrop) as image:
    ImageOps.fit(image.convert("RGB"), (1280, 720), Image.Resampling.LANCZOS).save(OUT / "hall.webp", quality=86, method=6)
with Image.open(parchment) as image:
    sheet = image.convert("RGBA")
    sheet = sheet.crop(sheet.getbbox()).resize((640, 960), Image.Resampling.LANCZOS)
    sheet.save(OUT / "map-parchment.webp", quality=90, method=6)
# Each icon is centred in a 96px cell so CSS can address cells by percentage.
cells = ART["read_cells"](icons, 4, 2, "map icons")
atlas = Image.new("RGBA", (4 * 96, 2 * 96))
for i, cell in enumerate(cells):
    icon = ImageOps.contain(cell, (86, 86), Image.Resampling.LANCZOS)
    atlas.alpha_composite(icon, (i % 4 * 96 + (96 - icon.width) // 2, i // 4 * 96 + (96 - icon.height) // 2))
atlas.save(OUT / "map-icons.png", optimize=True)
for f in sorted(OUT.iterdir()):
    print(f.name, f.stat().st_size)
