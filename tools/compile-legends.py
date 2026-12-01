"""Build the Legends sheet (assets/arena/legends.png) and its locomotion atlas (legends-motion.webp).

Usage: python -I tools/compile-legends.py sources.json
sources.json: {"side": side-view 3x3 sheet facing east, "cardinal": 3x6 sheet (south rows, then north rows),
               "diagonal": 3x6 sheet (southeast rows, then northeast rows)}. All on transparent backgrounds.
Cell order: gravesteel, dolly, ratking, necro, druid, goblinking, rat, goblin, sapling.
"""
import json
from pathlib import Path
import runpy
import sys

from PIL import Image

HERE = Path(__file__).resolve().parent
ART = runpy.run_path(str(HERE / "compile-arena-art.py"))
MOTION = runpy.run_path(str(HERE / "compile-arena-motion.py"))
ROOT = ART["ROOT"]
COLS, ROWS, W, H = 3, 3, 56, 58
# How each cell's legs are posed, borrowing the rules the original sheets use:
# the sword floats like the flame enemy, the rat walks on four legs, robes and roots move as one skirt.
POSE_AS = {0: ("enemies", 7), 1: ("fighter", 0), 2: ("fighter", 0), 3: ("mage", 0), 4: ("mage", 0),
           5: ("fighter", 0), 6: ("enemies", 0), 7: ("fighter", 0), 8: ("mage", 0)}


def main(sources):
    side = ART["read_cells"](sources["side"], COLS, ROWS, "legends")
    packed = [ART["resized"](cell, W, H, "tank", i) for i, cell in enumerate(side)]
    ART["write_grid"]("legends", packed, COLS, W, H)

    original_parts = MOTION["parts"]

    def parts(pixels, role, index):
        return original_parts(pixels, *POSE_AS[index]) if role == "legends" else original_parts(pixels, role, index)

    def sources_for(role, paths):
        count = COLS * ROWS
        with Image.open(ROOT / "legends.png") as image:
            cells = [image.crop((i % COLS * W, i // COLS * H, (i % COLS + 1) * W, (i // COLS + 1) * H)).convert("RGBA")
                     for i in range(count)]
        east = [cell.crop(cell.getbbox()) for cell in cells]
        cardinals = ART["read_cells"](paths["cardinal"], COLS, ROWS * 2, "legends cardinal")
        diagonals = ART["read_cells"](paths["diagonal"], COLS, ROWS * 2, "legends diagonal")
        return zip(east, diagonals[:count], cardinals[:count], cardinals[count:], diagonals[count:], strict=True)

    # write_role looks these up in its own module globals.
    MOTION["write_role"].__globals__["parts"] = parts
    MOTION["write_role"].__globals__["sources_for"] = sources_for
    MOTION["write_role"]("legends", sources)


if __name__ == "__main__":
    main(json.loads(Path(sys.argv[1]).read_text(encoding="utf-8-sig")))
