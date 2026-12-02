
"""Pack a refreshed roster into the arena's portrait and five-view motion atlases.

Run with a JSON manifest of generated side, cardinal and diagonal sheets.
Optional weapon landmarks are expressed in the packed 64×64 idle frame.
"""
import argparse
import json
from pathlib import Path
import runpy

import numpy as np
from PIL import Image, ImageDraw, ImageOps

HERE = Path(__file__).resolve().parent
ART = runpy.run_path(str(HERE / "compile-arena-art.py"))
MOTION = runpy.run_path(str(HERE / "compile-arena-motion.py"))
LEGENDS = runpy.run_path(str(HERE / "compile-legends.py"))
SIZE = MOTION["SIZE"]
GROUND = MOTION["GROUND"]
IDLE_COLUMNS = 2
FRAME_COUNT = 17 + IDLE_COLUMNS
ROLES = ("tank", "fighter", "ranger", "mage", "support", "legends", "enemies")


def role_grid(role):
    return (3, 3) if role in {"legends", "enemies"} else (5, 2)


def pixel_sprite(image, height):
    """Fit visible pixels to a common ground line and use opaque palette entries."""
    image = image.crop(image.getchannel("A").getbbox())
    limited = ImageOps.contain(image, (52, height), Image.Resampling.BOX)
    pixels = np.asarray(limited).copy()
    visible = pixels[:, :, 3] >= 110
    # Quantize just the opaque art, so transparent colors cannot use the palette.
    strip = Image.fromarray(pixels[visible, :3][None])
    reduced = strip.quantize(colors=24, dither=Image.Dither.NONE).convert("RGB")
    pixels[visible, :3] = np.asarray(reduced)[0]
    pixels[:, :, 3] = np.where(visible, 255, 0)
    pixels[~visible] = 0
    fitted = Image.new("RGBA", (SIZE, SIZE))
    fitted.paste(Image.fromarray(pixels), ((SIZE - limited.width) // 2, GROUND + 1 - limited.height))
    return fitted


def directions(role, spec):
    cols, rows = role_grid(role)
    count = cols * rows
    side = ART["read_cells"](spec["side"], cols, rows, f"{role} side")
    card = ART["read_cells"](spec["cardinal"], cols, rows * 2, f"{role} cardinal")
    diag = ART["read_cells"](spec["diagonal"], cols, rows * 2, f"{role} diagonal")
    for index, path in spec.get("side_overrides", {}).items():
        with Image.open(path) as image:
            sprite = image.convert("RGBA")
            box = sprite.getchannel("A").point(lambda opacity: 255 if opacity >= 118 else 0).getbbox()
            if box is None:
                raise ValueError(f"{path} has no visible sprite")
            side[int(index)] = sprite.crop(box)
    east = [ImageOps.mirror(cell) if role == "enemies" else cell for cell in side]
    views = list(zip(east, diag[:count], card[:count], card[count:], diag[count:], strict=True))
    for index, path in spec.get("turnaround_overrides", {}).items():
        n = int(index)
        turns = ART["read_cells"](path, 2, 2, f"{role} turnaround {index}")
        views[n] = (east[n], *turns)
    return views


def add_bowstring(frame, tips):
    """A thin, opaque string with both ends anchored to the weapon."""
    ink = Image.new("1", frame.size)
    ImageDraw.Draw(ink).line(tuple(map(tuple, tips)), fill=1, width=1)
    result = np.asarray(frame).copy()
    mark = np.asarray(ink)
    # Keep the hands solid where the string passes behind them.
    skin = ((result[:, :, 0].astype(int) - result[:, :, 2]) > 54) & (result[:, :, 0] > 155)
    result[mark & ~skin] = [214, 196, 152, 255]
    return Image.fromarray(result)


def idle_pose(pixels, strength):
    """Move shoulders a pixel while leaving the hips and feet planted."""
    y = np.flatnonzero(pixels[:, :, 3].any(axis=1))
    top, bottom = int(y[0]), int(y[-1])
    hip = top + round((bottom - top) * .7)
    out = pixels.copy()
    for row in range(max(0, top - 2), hip):
        rise = (hip - row) / max(1, hip - top)
        source = max(0, row + round(rise * strength))
        out[row] = pixels[source]
    return out


def pack_role(role, spec, output):
    cols, rows = role_grid(role)
    portrait_width = 58 if role == "enemies" else 56
    views = directions(role, spec)
    portraits = Image.new("RGBA", (cols * portrait_width, rows * 58))
    atlas = Image.new("RGBA", (FRAME_COUNT * SIZE, rows * cols * 5 * SIZE))
    corrections = spec.get("strings", {})
    for index, poses in enumerate(views):
        for view, source in enumerate(poses):
            base_frame = pixel_sprite(source, 46)
            tip_key = f"{index}:{view}"
            if tip_key in corrections:
                base_frame = add_bowstring(base_frame, corrections[tip_key])
            if view == 0:
                # The roster uses the same pose and bow details as the arena.
                static = ImageOps.mirror(base_frame) if role == "enemies" else base_frame
                left = (SIZE - portrait_width) // 2
                static = static.crop((left, 0, left + portrait_width, GROUND + 1))
                portraits.paste(static, (index % cols * portrait_width, index // cols * 58 + 3))
            y = (index * 5 + view) * SIZE
            atlas.paste(base_frame, (0, y))
            original = np.asarray(base_frame)
            pose_role, pose_index = LEGENDS["POSE_AS"][index] if role == "legends" else (role, index)
            parts = MOTION["parts"](original, pose_role, pose_index)
            for running in (False, True):
                for phase in range(8):
                    frame = MOTION["pose"](original, parts, view, phase, running)
                    column = 1 + phase + 8 * running
                    atlas.paste(Image.fromarray(frame), (column * SIZE, y))
            for idle in range(IDLE_COLUMNS):
                atlas.paste(Image.fromarray(idle_pose(original, idle + 1)), ((17 + idle) * SIZE, y))
    portraits.save(output / f"{role}.png", optimize=True)
    atlas.save(output / f"{role}-motion.webp", lossless=True, method=5)
    print(f"{role}: {len(views)} portraits, {len(views) * 5 * FRAME_COUNT} motion cells", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("--output", type=Path, default=ART["ROOT"])
    parser.add_argument("--roles", nargs="+", choices=ROLES, default=ROLES)
    args = parser.parse_args()
    specs = json.loads(args.manifest.read_text(encoding="utf-8-sig"))
    args.output.mkdir(parents=True, exist_ok=True)
    for role in args.roles:
        pack_role(role, specs[role], args.output)


if __name__ == "__main__":
    main()
