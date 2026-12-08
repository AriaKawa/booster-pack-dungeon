"""Build hand-drawn bow cels over the roster's existing pixel walk and run frames."""
import argparse
from pathlib import Path
import runpy

import numpy as np
from PIL import Image, ImageDraw

from reed_rear_pose import pose as reed_rear_pose

CELL = 64
COLUMNS = 17
PHASES = 4
REED_PHASES = 5
INK = "#17151e"
STRING = "#e1dcc3"

# Each view locates the old bow's inner edge (upper, grip, lower) and the raised grip.
# Place left-hand compositions on a right-facing working cel before painting them.
REED = ((36, 35, 35, 30), (36, 35, 35, 32), (37, 38, 36, 35))
STANDARD = ((42, 37, 36, 32), (43, 38, 36, 34), (43, 42, 41, 35))
BONE = ((44, 43, 36, 29), (45, 46, 38, 29), (43, 45, 38, 33))
# Rows match party-vfx.js. Costume colors are rear sleeve, lit sleeve, glove, knuckles, wood, bright limb.
ARCHERS = (
    (0, REED, ("#544b31", "#847846", "#a66d49", "#e4b384", "#925e36", "#db9e55")),
    (1, STANDARD, ("#574b33", "#88784a", "#a9845c", "#d4b387", "#805438", "#c8a16a")),
    (3, STANDARD, ("#564366", "#8c729e", "#86677f", "#cfafd2", "#775671", "#c5a1c1")),
    (4, STANDARD, ("#623e31", "#a55d34", "#aa6941", "#ecd091", "#935336", "#e9ae66")),
    (5, STANDARD, ("#3b4059", "#656181", "#8c735b", "#d5b391", "#826549", "#ceae77")),
    (7, STANDARD, ("#30505c", "#4b8595", "#7ea5a7", "#c2e0ce", "#54767a", "#b3d5bf")),
    (8, STANDARD, ("#725651", "#a98a82", "#ab8278", "#e9c5b4", "#976e5c", "#e2bca1")),
    (9, STANDARD, ("#634231", "#9b6b36", "#b48758", "#edd082", "#9c6637", "#f1bc60")),
    (2, BONE, ("#633d44", "#93545a", "#ab9685", "#e3d5bf", "#92735f", "#debf97")),
)


# Back views have different cape and quiver silhouettes. Each entry is a pair of
# (inner edge of the resting bow, raised grip) for north and north-east.
BACK_BOWS = (
    ((((43, 21), (40, 29), (38, 39), (40, 46)), (44, 28)),
     (((43, 18), (40, 27), (38, 38), (41, 46)), (44, 27))),
    ((((46, 23), (44, 29), (44, 37), (47, 45)), (47, 30)),
     (((45, 22), (43, 28), (41, 37), (44, 44)), (47, 28))),
    ((((47, 22), (45, 29), (44, 40), (46, 47)), (48, 29)),
     (((46, 20), (44, 28), (43, 40), (46, 47)), (48, 27))),
    ((((47, 22), (45, 30), (44, 40), (47, 46)), (48, 29)),
     (((46, 19), (43, 27), (42, 40), (45, 46)), (48, 27))),
    ((((47, 22), (45, 30), (43, 40), (46, 46)), (48, 29)),
     (((45, 16), (43, 25), (43, 38), (46, 46)), (48, 26))),
    ((((46, 22), (44, 28), (43, 41), (45, 47)), (47, 29)),
     (((45, 14), (43, 24), (42, 39), (46, 47)), (48, 25))),
    ((((48, 23), (45, 30), (44, 41), (46, 47)), (48, 30)),
     (((47, 20), (44, 27), (43, 40), (46, 47)), (48, 27))),
    ((((46, 23), (43, 29), (43, 40), (45, 47)), (47, 30)),
     (((45, 18), (43, 25), (42, 38), (45, 45)), (48, 26))),
    ((((43, 8), (41, 18), (41, 25), (43, 36), (46, 43)), (47, 25)),
     (((43, 7), (41, 18), (41, 25), (44, 35), (47, 43)), (48, 24))),
)


def register(base, current):
    """Find the coat/skull translation from the untouched upper sprite."""
    y, x = np.where(base[6:24, 16:46, 3] == 255)
    x, y = x + 16, y + 6
    offsets = ((dx, dy) for dy in range(-4, 3) for dx in range(-3, 4))
    return max(offsets, key=lambda p: (np.count_nonzero(
        np.all(base[y, x] == current[y+p[1], x+p[0]], axis=1)), -abs(p[0])-abs(p[1])))


def draw_arm(brush, shoulder, elbow, hand, dark, light, glove, knuckle):
    points = (shoulder, elbow, hand)
    brush.line(points, fill=INK, width=6)
    brush.line(points, fill=dark, width=4)
    brush.line((shoulder, (elbow[0], elbow[1]-1)), fill=light, width=2)
    x, y = hand
    brush.rectangle((x-2, y-2, x+2, y+2), fill=INK)
    brush.rectangle((x-1, y-1, x+1, y+1), fill=glove)
    brush.line((x-1, y-1, x, y-1), fill=knuckle)


def back_bow(frame, view, actor, palette, offset, phase):
    """Draw the shot in depth with the bow held beside and ahead of the shoulder."""
    bone = actor == len(ARCHERS)-1
    reflected = view == 3 and not bone
    if reflected:
        frame = frame.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    dx, dy = offset
    if reflected:
        dx = -dx
    sleeve, lit, leather, hand, wood, highlight = palette
    edge, (grip_x, grip_y) = BACK_BOWS[actor][view-3]
    brush = ImageDraw.Draw(frame)
    mask = [(x+dx, y+dy) for x, y in edge]
    mask.extend(((63, mask[-1][1]), (63, mask[0][1])))
    brush.polygon(mask, fill=(0, 0, 0, 0))

    diagonal = view == 4
    x = grip_x+dx+(0, 1, 1, 0)[phase]
    y = grip_y+dy+(2, 0, 0, 1)[phase]
    tension = (0, 1, 2, 0)[phase]
    # Keep the longbow nearly upright from behind. The limbs flex toward the nock.
    flex = tension if diagonal else tension//2
    cant = 2 if diagonal else 0
    top = (x-4+cant-flex, y-13+(tension//2))
    bottom = (x-3-cant-flex, y+12-(tension//2))
    curve = (top, (top[0]+2, top[1]+3), (x, y-5), (x+1, y),
             (x, y+5), (bottom[0]+2, bottom[1]-3), bottom)
    pull = (2, 5, 8, 2)[phase]
    pass_x = x-2
    nock = (pass_x-(pull if diagonal else 0), y+pull)
    nose = (min(61, nock[0]+12) if diagonal else nock[0], nock[1]-13)
    string = (top, bottom) if phase == 3 else (top, nock, bottom)

    # The archer's bow arm stays attached while the other hand draws back toward the body.
    shoulder = (grip_x-10+dx, grip_y+4+dy)
    elbow = (x-5, y+5)
    grip = (x-1, y)
    brush.line((shoulder, elbow, grip), fill=INK, width=5)
    brush.line((shoulder, elbow, grip), fill=sleeve, width=3)
    brush.line((elbow, grip), fill=lit, width=2)
    if phase != 3:
        wrist = (nock[0]-3, nock[1]+2)
        brush.line((shoulder, wrist, nock), fill=INK, width=4)
        brush.line((wrist, nock), fill=sleeve, width=3)
        brush.rectangle((nock[0]-1, nock[1]-1, nock[0]+1, nock[1]+1), fill=leather)

    brush.line(string, fill="#b9ae98")
    brush.line(curve, fill=INK, width=3)
    brush.line(curve, fill=wood, width=2)
    brush.line(curve[1:3], fill=highlight)
    brush.line(curve[4:6], fill=highlight)
    brush.line(((x-2, y-1), (x-2, y+1)), fill=leather, width=2)
    brush.point((x-2, y-1), fill=hand)

    if phase != 3:
        ax, ay = nose
        brush.line((nock, nose), fill=INK, width=2)
        brush.line((nock, nose), fill="#d5b584")
        if diagonal:
            brush.polygon(((ax, ay), (ax-1, ay+3), (ax-3, ay+1)), fill="#fff0cc")
        else:
            brush.polygon(((ax, ay), (ax-1, ay+2), (ax+1, ay+2)), fill="#fff0cc")
        brush.point(nock, fill=hand)

    if reflected:
        return frame.transpose(Image.Transpose.FLIP_LEFT_RIGHT), (CELL-1-nose[0], nose[1])
    return frame, nose


def pose(frame, view, shape, palette, offset, phase, bone):
    # Coordinates below are reflected for weapons carried on the other side of the figure.
    reed = shape in REED
    settling = phase == 4
    phase = min(phase, 3)
    reflected = bone and view in (1, 2)
    if reflected:
        frame = frame.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    dx, dy = offset
    if reflected:
        dx = -dx
    sleeve, lit, leather, hand, wood, tip = palette
    upper, middle, lower, grip_y = shape
    cut_top = (7 if bone else 21 if shape in REED else 15)+dy
    top_edge = upper-7 if bone and view == 0 else upper
    cut_end = min(48, grip_y+16+dy)
    brush = ImageDraw.Draw(frame)
    # Erase just the old stave and string, tapering the mask toward the lower limb.
    brush.polygon([(top_edge+dx, cut_top), (63, cut_top), (63, cut_end),
                   (lower+dx+2, cut_end), (lower+dx, grip_y+9+dy),
                   (middle+dx, grip_y+1+dy)], fill=(0, 0, 0, 0))

    x = max(43, middle+6)+dx+(0, 2, 3, 3)[phase]
    y = grip_y+dy
    if reed:
        x += -4 if settling else -2 if phase == 0 else 0
        y += 6 if settling else 3 if phase == 0 else 0
    foreshortened = view == 2
    brace = (5, 7, 9, 5)[phase] if not foreshortened else (4, 6, 7, 4)[phase]
    height = 15 if bone else 11 if reed else 13
    top = (x-brace+1, y-height)
    bottom = (x-brace-2, y+height+1)
    # The low side of the grip is on the same side of the stave as the body.
    rear = (x-(7, 13, 17, 15)[phase], y+(2, 0, 0, 1)[phase])
    if foreshortened:
        rear = (rear[0]+(5 if reed else 2), rear[1]-3)
    grip = (x-2, y)
    # Two independently posed arms. The string hand stays attached to the nock while pulling.
    draw_arm(brush, (31+dx, y+5), (rear[0]-5, y+4), rear, sleeve, lit, leather, hand)
    draw_arm(brush, (36+dx, y+6), (x-7, y+3), grip, sleeve, lit, leather, hand)

    anchor = (x-brace-1, y) if phase == 3 else rear
    brush.line((top, anchor, bottom), fill=INK, width=2)
    brush.line((top, anchor, bottom), fill=STRING)
    curve = (top, (x-brace+2, y-height+3), (x-1, y-5), (x, y),
             (x-1, y+5), (x-brace, y+height-2), bottom)
    brush.line(curve, fill=INK, width=4)
    brush.line(curve, fill=wood, width=2)
    brush.line(curve[1:4], fill=tip)
    brush.line(curve[4:6], fill=tip)
    brush.point(top, fill=tip)
    brush.point(bottom, fill=tip)

    tip_dx, tip_dy = ((5, 0), (5, 3), (1, 6))[view]
    arrow_tip = (min(60, x+tip_dx), y+tip_dy)
    if phase != 3:
        # A small fletching cluster and steel head make the nocked shaft read at arena scale.
        brush.line((rear, arrow_tip), fill=INK, width=3)
        brush.line((rear, arrow_tip), fill="#d5b584")
        ax, ay = arrow_tip
        brush.polygon(((ax, ay), (ax-2, ay-1), (ax-3, ay), (ax-2, ay+1)), fill="#fff0cc")
        rx, ry = rear
        brush.line(((rx, ry-1), (rx+2, ry-1)), fill="#efe0b9")
        brush.point((rx, ry+1), fill=hand)
    if reflected:
        return frame.transpose(Image.Transpose.FLIP_LEFT_RIGHT), (CELL-1-arrow_tip[0], arrow_tip[1])
    return frame, arrow_tip


def build(assets, reed_only=False, run_only=False):
    rangers = Image.open(assets/"ranger-motion.webp").convert("RGBA")
    bonebow = Image.open(assets/"enemies-motion.webp").convert("RGBA")
    rows = len(ARCHERS)*5
    anchors = rows*CELL
    output = Image.new("RGBA", (REED_PHASES*COLUMNS*CELL, anchors+rows))
    atlas_path = assets/"bow-motion.webp"
    if reed_only or run_only:
        output.paste(Image.open(atlas_path).convert('RGBA'), (0, 0))
        soften = runpy.run_path(str(Path(__file__).with_name('apply-arena-outlines.py')))['soften']
        if reed_only:
            output.paste((0, 0, 0, 0), (0, 0, output.width, 5*CELL))
    for actor, (index, shapes, palette) in enumerate(ARCHERS):
        if reed_only and actor != 0:
            break
        bone = actor == len(ARCHERS)-1
        if run_only and bone:
            break
        sheet = bonebow if bone else rangers
        for view in range(5):
            if run_only and view==2:
                continue
            y = (index*5+view)*CELL
            row = (actor*5+view)*CELL
            base = np.array(sheet.crop((0, y, CELL, y+CELL)))
            for column in range(9 if run_only else 0,COLUMNS):
                x = column*CELL
                current = sheet.crop((x, y, x+CELL, y+CELL))
                offset = register(base, np.array(current))
                for phase in range(REED_PHASES if actor == 0 else PHASES):
                    if actor == 0 and view >= 3:
                        cel, tip = reed_rear_pose(current, view, offset, phase)
                    elif view >= 3:
                        cel, tip = back_bow(current.copy(), view, actor, palette, offset, phase)
                    else:
                        cel, tip = pose(current.copy(), view, shapes[view], palette, offset, phase, bone)
                    if reed_only or run_only:
                        pixels = np.array(cel)
                        painted = np.any(pixels != np.array(current), axis=2)
                        pixels[painted] = soften(pixels)[painted]
                        cel = Image.fromarray(pixels)
                    output.paste(cel, ((phase*COLUMNS+column)*CELL, row))
                    if phase == 2:
                        # A compact table below the atlas records the drawn arrowhead for each gait.
                        output.putpixel((column, anchors+row//CELL), (*tip, 0, 255))
    output.save(atlas_path, lossless=True, method=5)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument('--reed-only', action='store_true', help="Update Reed while preserving the other shipped cels.")
    modes.add_argument('--run-only', action='store_true', help="Update the compact running angles for player bows.")
    args = parser.parse_args()
    build(Path(__file__).resolve().parents[1]/"assets"/"arena", args.reed_only, args.run_only)
