"""Pack ImageGen arena backgrounds and transparent terrain props for the game."""

import argparse
import json
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "arena" / "rooms"
SIZE = (442, 286)
CELL = 26
COVER_SIZE = (38, 34)
# Keep the walls above the deepest legal foot placement, and preserve the upper architecture.
# Each source split is calibrated against the base of the visible north wall.
NORTH_WALL = {
    "lantern-gate": (185, 35),
    "cistern-walk": (122, 31),
    "ossuary-vault": (147, 33),
    "ember-foundry": (157, 35),
    "rootbound-crypt": (151, 33),
    "moon-reliquary": (161, 34),
}
# Source art sheet order. The sizes are maximum native-pixel bounds.
PROPS = {
    "sluice": (25, 26),
    "coffin": (29, 26),
    "anvil": (27, 25),
    "stump": (31, 23),
    "plinth": (22, 27),
    "spill": (25, 21),
    "vent": (22, 22),
    "seep": (25, 21),
}


def backdrop(source, room_id):
    image = Image.open(source / f"{room_id}.png").convert("RGB")
    split, wall_height = NORTH_WALL[room_id]
    wall = image.crop((0, 0, image.width, split))
    floor = image.crop((0, split, image.width, image.height))
    width, height = SIZE
    result = Image.new("RGBA", SIZE)
    result.paste(wall.resize((width, wall_height), Image.Resampling.BOX), (0, 0))
    result.paste(floor.resize((width, height - wall_height), Image.Resampling.BOX), (0, wall_height))
    return result


def prop_sprites(source):
    atlas = Image.open(source / "props.png").convert("RGBA")
    sprites = {}
    for index, (name, size) in enumerate(PROPS.items()):
        row, column = divmod(index, 4)
        part = atlas.crop((
            column * atlas.width // 4, row * atlas.height // 2,
            (column + 1) * atlas.width // 4, (row + 1) * atlas.height // 2,
        ))
        edges = part.getchannel("A").point(lambda value: 255 if value >= 135 else 0)
        bounds = edges.getbbox()
        if not bounds:
            raise ValueError(f"The generated sheet has no sprite for {name}")
        part = part.crop(bounds)
        part.thumbnail(size, Image.Resampling.BOX)
        part.putalpha(part.getchannel("A").point(lambda value: 255 if value >= 128 else 0))
        sprites[name] = part
    return sprites


def cover_sprite(prop):
    width, height = COVER_SIZE
    canvas = Image.new("RGBA", COVER_SIZE)
    brush = ImageDraw.Draw(canvas)
    x_center = width // 2
    shadow = min(17, prop.width // 2 + 2)
    brush.ellipse((x_center-shadow, 24, x_center+shadow, 30), fill=(20, 16, 19, 52))
    brush.ellipse((x_center-shadow+2, 25, x_center+shadow-2, 28), fill=(20, 16, 19, 95))
    # The game draws the cover cel 20 px above its cell center. Foot contact is 8 px below the center.
    canvas.alpha_composite(prop, (x_center - prop.width // 2, 28 - prop.height))
    return canvas


def compile_art(source, output):
    declaration = (ROOT / "js" / "party-arenas.js").read_text(encoding="utf-8")
    rooms = json.loads(declaration.split(" = ", 1)[1].strip().removesuffix(";"))
    sprites = prop_sprites(source)
    output.mkdir(parents=True, exist_ok=True)
    for room in rooms:
        image = backdrop(source, room["id"])
        for x, y, kind in room["hazards"]:
            hazard = sprites[kind]
            cx, cy = (2*x+1)*CELL//2, (2*y+1)*CELL//2
            image.alpha_composite(hazard, (cx - hazard.width // 2, cy - hazard.height // 2))
        colors = image.convert("RGB").quantize(colors=112, dither=Image.Dither.NONE)
        colors.convert("RGB").save(output / f"{room['id']}.webp", lossless=True)

    # The atlas order follows the first appearance of each cover type in the room manifest.
    kinds = list(dict.fromkeys(kind for room in rooms for _, _, kind in room["cover"]))
    width, height = COVER_SIZE
    atlas = Image.new("RGBA", (width * len(kinds), height))
    for index, kind in enumerate(kinds):
        atlas.paste(cover_sprite(sprites[kind]), (width * index, 0))
    atlas.save(output / "cover.webp", lossless=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Directory with the six ImageGen room PNGs and props.png")
    parser.add_argument("--output", type=Path, default=OUT, help="Destination for runtime WebP assets")
    args = parser.parse_args()
    compile_art(args.source, args.output)


if __name__ == "__main__":
    main()
