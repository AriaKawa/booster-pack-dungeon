"""Pack generated turnarounds and pose their original pixels for arena locomotion."""
import json
import math
from pathlib import Path
import runpy
import sys

import numpy as np
from PIL import Image, ImageOps

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent / "assets" / "arena"
ART = runpy.run_path(str(HERE / "compile-arena-art.py"))
SIZE, GROUND = 64, 52
ROLES = ("tank", "fighter", "ranger", "mage", "support", "enemies")
VIEWS = ("east", "southeast", "south", "north", "northeast")
VECTOR = ((1, 0), (.707, .707), (0, 1), (0, -1), (.707, -.707))
# Each pose is reach and lift relative to the hip. The long ground-contact
# phase of the walk and airborne recovery of the run use different spacing.
WALK = ((8, 0), (4, 0), (0, 0), (-4, 0), (-8, 0), (-5, -3), (0, -5), (5, -3))
RUN = ((11, 0), (6, 0), (1, 0), (-5, -1), (-11, -5), (-6, -8), (3, -8), (10, -4))
WALK_BODY = (0, 0, -1, 0, 0, 0, -1, 0)
RUN_BODY = (0, -1, -2, -2, 0, -1, -2, -2)


def base_frame(image, height):
    image = ImageOps.contain(image, (50, height), Image.Resampling.BOX)
    image.putalpha(image.getchannel("A").point(lambda a: 255 if a >= 104 else 0))
    result = Image.new("RGBA", (SIZE, SIZE))
    result.alpha_composite(image, ((SIZE-image.width)//2, GROUND-image.height+1))
    pixels = np.array(result)
    remaining = set(zip(*np.where(pixels[:, :, 3] > 0)))
    while remaining:
        part = [remaining.pop()]
        for y, x in part:
            for j in (-1, 0, 1):
                for i in (-1, 0, 1):
                    neighbor = (y+j, x+i)
                    if neighbor in remaining:
                        remaining.remove(neighbor)
                        part.append(neighbor)
        if len(part) <= 3:
            for y, x in part:
                pixels[y, x] = 0
    return pixels


def parts(pixels, role, index):
    """Split the leg pixels at the hips, leaving capes and weapon tips attached."""
    alpha = pixels[:, :, 3] > 0
    ys, xs = np.where(alpha)
    top, base = int(ys.min()), int(ys.max())
    height = base-top
    four_legs = role == "enemies" and index in (0, 5)
    floats = role == "enemies" and index == 7
    robes = role in ("mage", "support") or role == "enemies" and index in (4, 8)
    proportion = .67 if four_legs else .75 if robes or role == "tank" else .70
    hip = max(top + 5, round(top + height * proportion))

    lower = alpha[hip:base+1]
    _, feet = np.where(lower)
    left, right = np.quantile(feet, (.07, .93))
    mid = float(np.median(feet))
    if four_legs:
        edges = np.linspace(left-3, right+4, 5)
    else:
        hip_pixels = np.where(alpha[hip-4:hip+1])[1]
        torso = (mid + float(np.median(hip_pixels))) / 2 if len(hip_pixels) else mid
        half = height*(.34 if role == "tank" and index in (5, 7) else .28)
        edges = (max(left-3,torso-half), mid+.45, min(right+4,torso+half))
    # Keep the original shadows and metal or cloth colors on articulated pieces.
    body = pixels.copy()
    legs = []
    for low, high in zip(edges[:-1], edges[1:]):
        take = (np.arange(SIZE) >= low) & (np.arange(SIZE) < high)
        limb = np.zeros_like(pixels)
        limb[hip:, take] = pixels[hip:, take]
        body[hip:, take] = 0
        legs.append(limb)
    return body, legs, hip, base, top, four_legs, floats


def shifted_row(canvas, layer, source, target, shift):
    if not 0 <= target < SIZE:
        return
    line = layer[source]
    src = np.flatnonzero(line[:, 3])
    dest = src + shift
    use = (dest >= 0) & (dest < SIZE)
    canvas[target, dest[use]] = line[src[use]]


def float_pose(pixels, top, base, facing, i, running):
    """Flame enemies propel themselves by curling their fire instead of stomping."""
    dx, dy = VECTOR[facing]
    out = np.zeros_like(pixels)
    phase = i * math.tau / 8
    pulse = math.sin(phase)
    for y in range(top, base+1):
        tail = (y-top)/max(1,base-top)
        sway = math.sin(phase+tail*2.3)*(6 if running else 4.5)
        curl = round((sway - (3.5 if running else 1.7)*dx) * tail**1.65)
        shifted_row(out, pixels, y, y-round(2.2+pulse*1.8+dy*tail), curl)
    return out


def pose(pixels, data, facing, i, running):
    body, legs, hip, base, top, four_legs, floats = data
    if floats:
        return float_pose(pixels, top, base, facing, i, running)

    dx, dy = VECTOR[facing]
    gait = RUN if running else WALK
    rises = RUN_BODY if running else WALK_BODY
    bob = rises[i]
    turn = -1 if i < 4 else 1
    out = np.zeros_like(pixels)
    for limb_no, limb in enumerate(legs):
        if four_legs:
            phase = (i+(0,4,3,7)[limb_no])%8
        else:
            phase = (i+4*limb_no)%8
        reach, lift = gait[phase]
        distance = reach*(.76 if four_legs else 1)
        move_x = dx*distance
        if not dx:
            move_x = (1 if limb_no % 2 else -1)*(1 if lift else .2)
        move_y = dy*distance+lift*.76
        source_len = max(1,base-hip)
        length = max(4,round(source_len+move_y-bob))
        for row in range(length+1):
            v = row/length
            y = hip+min(source_len,math.floor(v*source_len+.4))
            shifted_row(out,limb,y,hip+bob+row,round(move_x*v))
    for y in range(top, base+1):
        # Counter-swing the shoulders and keep the hips attached to the legs.
        anchor = max(0, (hip-y)/max(1,hip-top))
        sway = turn*(1.06 if running else .75)*(1-anchor)*math.sin((i%4+.5)*math.pi/4)
        lean = dx*anchor*(1.8 if running else .78)
        shifted_row(out,body,y,y+bob,round(lean+sway))
    return out


def sources_for(role, source_paths):
    columns, rows, cell_w = (3,3,58) if role == "enemies" else (5,2,56)
    count = columns*rows
    with Image.open(ROOT/(role+".png")) as image:
        original = [image.crop((i%columns*cell_w,i//columns*58,(i%columns+1)*cell_w,(i//columns+1)*58)).convert("RGBA")
                    for i in range(count)]
    if role == "enemies":
        original = [ImageOps.mirror(cell) for cell in original]
    side = [cell.crop(cell.getbbox()) for cell in original]
    cardinals = ART["read_cells"](source_paths["reference"][role],columns,rows*2,role+" cardinal")
    diagonals = ART["read_cells"](source_paths["diagonal"][role],columns,rows*2,role+" diagonal")
    return zip(side,diagonals[:count],cardinals[:count],cardinals[count:],diagonals[count:],strict=True)


def write_role(role, source_paths):
    first = list(sources_for(role,source_paths))
    atlas = Image.new("RGBA", (SIZE*17,SIZE*len(VIEWS)*len(first)))
    for index, views in enumerate(first):
        height = min(49,views[0].height)
        for facing, source in enumerate(views):
            original = base_frame(source,height)
            row = (index*len(VIEWS)+facing)*SIZE
            atlas.paste(Image.fromarray(original),(0,row))
            data = parts(original,role,index)
            for running in (False,True):
                for i in range(8):
                    frame = pose(original,data,facing,i,running)
                    column = 1+i+8*running
                    atlas.paste(Image.fromarray(frame),(column*SIZE,row))
    target = ROOT/(role+"-motion.webp")
    atlas.save(target,lossless=True,method=6)
    print(f"{role}: {atlas.width} x {atlas.height}, {target.stat().st_size:,} bytes",flush=True)


if __name__ == "__main__":
    references=json.loads(Path(sys.argv[1]).read_text(encoding="utf-8-sig"))
    for key in sys.argv[2:] or ROLES:
        write_role(key,references)
