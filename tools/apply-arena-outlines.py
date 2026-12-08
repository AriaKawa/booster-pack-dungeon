"""Apply the approved palette-tinted rim to native arena character and equipment cells.

Run once on newly compiled, untreated art. Existing silhouettes, interior
linework away from the rim, and metadata rows stay in place.
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROLES = ('tank', 'fighter', 'ranger', 'mage', 'support', 'legends', 'enemies')
ACTION_ROLES = ROLES[:5]
NEIGHBORS = ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1))
NEARBY_COLOR = [
    (dx, dy, (dx*dx+dy*dy)**-1.05)
    for dx in range(-4, 5) for dy in range(-4, 5)
    if 0 < dx*dx+dy*dy <= 17
]


def move(pixels, dx, dy):
    height, width = pixels.shape[:2]
    value = np.zeros_like(pixels)
    xa, xb = max(0, dx), width+min(0, dx)
    ya, yb = max(0, dy), height+min(0, dy)
    value[ya:yb, xa:xb] = pixels[ya-dy:yb-dy, xa-dx:xb-dx]
    return value


def soften(cell):
    occupied = cell[:, :, 3] > 0
    color = cell[:, :, :3].astype(np.float32)
    luminance = color @ [.2126, .7152, .0722]
    rim = occupied & ~np.logical_and.reduce([move(occupied, x, y) for x, y in NEIGHBORS])
    inner_rim = occupied & ~rim & np.logical_or.reduce([move(rim, x, y) for x, y in NEIGHBORS])
    ink = (rim | inner_rim) & (luminance < 60)
    if not ink.any():
        return cell

    visible_material = occupied & (luminance > 69)
    references = color * visible_material[:, :, None]
    weights = visible_material.astype(np.float32)
    total = np.zeros_like(color)
    weight_sum = np.zeros_like(luminance, dtype=np.float32)
    for dx, dy, weight in NEARBY_COLOR:
        total += move(references, dx, dy)*weight
        weight_sum += move(weights, dx, dy)*weight

    ink &= weight_sum > .20
    if not ink.any():
        return cell
    nearby = total[ink]/weight_sum[ink, None]
    # Keep a darker outer pixel, while thick sections taper into the material on the inside.
    amount = np.where(rim[ink], .40, .59)[:, None]
    mixed = color[ink]+(nearby-color[ink])*amount
    result = cell.copy()
    result[ink, :3] = np.clip(np.round(mixed/3)*3, 0, 255).astype('uint8')
    return result


def write_atlas(source, target, cell_size, first_only=False):
    data = np.array(Image.open(source).convert('RGBA'))
    result = data.copy()
    width, height = cell_size
    for y in range(data.shape[0]//height):
        for x in range(data.shape[1]//width):
            if first_only and (x or y):
                continue
            area = (slice(y*height, (y+1)*height), slice(x*width, (x+1)*width))
            result[area] = soften(data[area])
    assert np.array_equal(data[:, :, 3], result[:, :, 3]), source.name
    arguments = {'lossless': True, 'method': 4} if target.suffix == '.webp' else {'optimize': True}
    Image.fromarray(result).save(target, **arguments)
    print(f'{source.name}: {np.count_nonzero(np.any(result!=data, axis=2)):,} outline pixels', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)

    animation_sheets = (
        *(f'{role}-motion.webp' for role in ROLES),
        *(f'{role}-action.webp' for role in ACTION_ROLES),
        'bow-motion.webp', 'crossbow-carry.webp',
    )
    for name in animation_sheets:
        write_atlas(args.source/name, args.output/name, (64, 64))
    for role in ROLES:
        name = f'{role}.png'
        write_atlas(args.source/name, args.output/name, (58 if role=='enemies' else 56, 58))
    write_atlas(args.source/'gear.png', args.output/'gear.png', (36, 36))
    with Image.open(args.output/'gear.png') as gear:
        alpha = gear.getchannel('A')
    offset = Image.new('L', alpha.size)
    offset.paste(alpha, (0, 1))
    silhouette = Image.new('RGBA', alpha.size, '#d2d0b6')
    silhouette.putalpha(offset.filter(ImageFilter.GaussianBlur(.7)).point(lambda a: round(a*.36)))
    ink = Image.new('RGBA', alpha.size, '#000000')
    ink.putalpha(alpha)
    silhouette.alpha_composite(ink)
    silhouette.save(args.output/'gear-silhouettes.webp', lossless=True, method=5)
    write_atlas(args.source/'combat-effects.png', args.output/'combat-effects.png', (16, 12), first_only=True)


if __name__ == '__main__':
    main()
