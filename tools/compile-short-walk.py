"""Retouch arena footfalls without resampling boots or carried equipment."""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

CELL = 64
VIEWS = ((2, 0), (1, 1), (0, 1), (0, -1), (1, -1))
# Entries use the exact order of the runtime atlases. A stance describes visible gear and body type.
CARRIES = {
    "tank": ("shield", "shield", "wings", "heavy", "shield", "stone", "shield", "stone", "heavy", "heavy"),
    "fighter": ("dagger", "hook", "fists", "paired", "blade", "bell", "paired", "two-hand", "dagger", "paired"),
    "ranger": ("bow", "bow", "crossbow", "bow", "bow", "bow", "crossbow", "bow", "bow", "bow"),
    "mage": ("staff", "staff", "staff", "focus", "staff", "wand", "book", "staff", "lantern", "staff"),
    "support": ("lantern", "ladle", "lantern", "ribbons", "flask", "bell", "instrument", "staff", "staff", "staff"),
    "legends": ("hover", "needle", "scepter", "staff", "roots", "scepter", "four-paws", "club", "roots"),
    "enemies": ("four-paws", "shield", "bow", "claws", "lantern", "four-paws", "heavy", "hover", "heavy"),
}
# Heavy or braced props ride together with the shoulders. Long gear can extend past the knees.
BRACED = {"shield", "heavy", "two-hand", "crossbow", "instrument", "book", "stone"}
# The opposite arm gets a small swing only for silhouettes without a second braced hand.
FREE_ARM = {"dagger", "hook", "fists", "blade", "wand", "lantern", "ladle", "flask",
            "bell", "needle", "scepter", "club", "claws"}
LONG_GEAR = {"staff", "bow", "crossbow", "hook", "lantern", "two-hand", "needle", "heavy",
             "bell", "scepter"}
ROBES = {"staff", "book", "focus", "wand", "ribbons", "flask", "roots"}


def shift(frame, position=(0, 0)):
    image = Image.new("RGBA", (CELL, CELL))
    image.alpha_composite(Image.fromarray(frame), position)
    return image


def figure_geometry(frame):
    alpha = frame[:, :, 3] > 0
    ys, xs = np.where(alpha)
    base = int(ys.max())
    top = int(ys.min())
    middle = alpha[top+int((base-top)*.46):top+int((base-top)*.72)]
    center = float(np.median(np.where(middle)[1]))
    return alpha, top, base, center


def limb_regions(frame, alpha, top, base, center, carry):
    yy, xx = np.indices(alpha.shape)
    depth = max(5, min(11, round((base-top)*.24)))
    if carry in ROBES:
        depth = min(depth, 6)
    if carry == "stone":
        depth = min(depth, 7)
    cutoff = base-depth
    radius = 12 if carry in BRACED else 10
    foot_ink = alpha & (yy>=base-6) & (abs(xx-center)<=radius)
    if foot_ink.sum()<6:
        foot_ink = alpha & (yy>=base-7)
    ones = np.where(foot_ink)[1]
    low, mid, high = np.quantile(ones, (.14, .5, .86))
    # Split between actual feet; the tight lower windows leave out shields, cape ends and weapon tips.
    width = 4.5 if carry in BRACED else 4
    limits = ((low-width,mid+.4),(mid+.4,high+width))
    center_x = (low+high)/2
    masks = []
    for i,(left,right) in enumerate(limits):
        region = alpha & (yy>=cutoff) & (xx>=left) & (xx<right)
        if carry in LONG_GEAR:
            allowed = 9 if carry not in BRACED else 11
            region &= abs(xx-center_x)<=allowed
        if region.sum()<5:
            return None
        lower = region & (yy>=base-5)
        foot_y, foot_x = np.where(lower if lower.any() else region)
        anchor = (int(round(np.median(foot_x))), int(foot_y.max()))
        layer = np.where(region[:, :, None], frame, 0).astype(np.uint8)
        masks.append((layer, region, anchor))
    return cutoff,masks


def swing_free_hand(body, alpha, view, phase, top, base, center, carry):
    # In profile the free wrist can be seen behind the chest. North/south keep fixed weapon-side
    # silhouettes to avoid popping the wrong arm on a turn or a mirrored retreat.
    if carry not in FREE_ARM or view not in (0, 1, 4) or phase not in (0, 2):
        return body
    yy, xx = np.indices(alpha.shape)
    relative = yy-top
    reach = base-top
    region = alpha & (relative>=reach*.55) & (relative<reach*.76) & (xx<center-5)
    # Move only the protruding hand, leave all of its shoulder-side pixels connected.
    if not region.any():
        return body
    edge = int(np.where(region)[1].max())
    region &= xx<edge-1
    if not 6<=region.sum()<=46:
        return body
    rear = np.where(region[:,:,None], body, 0).astype(np.uint8)
    fixed = body.copy()
    fixed[region] = 0
    image = shift(fixed)
    image.alpha_composite(Image.fromarray(rear),(-1 if phase==0 else 1,0))
    return np.array(image)


def foot_motion(view, phase, support, carry):
    along_x, along_y = VIEWS[view]
    step = phase if support else (phase+2)%4
    # Two contacts share a sole height. Lifted boots are translated as intact pieces.
    distance = (1, -1, -1, 0)[step]
    lift = (0, 0, -1, -2)[step]
    if carry in BRACED or carry in ROBES:
        along_x = max(-1,min(1,along_x))
        lift = max(-1,lift)
    return along_x*distance, along_y*distance+lift


def connect_ankle(canvas, limb, cutoff, offset, torso_offset):
    """Paint a compact joint above the moved pixels without scaling the shoe."""
    pix = limb[cutoff:cutoff+4]
    points = np.argwhere(pix[:,:,3]>0)
    if not len(points):
        return
    x = int(round(np.median(points[:,1])))
    y = cutoff+int(np.median(points[:,0]))
    colors = pix[pix[:,:,3]>0]
    # Use a shade from this character's actual leg, avoiding the nearly-black outline.
    shade = colors[np.argsort(colors[:,:3].astype(int).sum(axis=1))[len(colors)//2]]
    x0,y0=x+torso_offset[0],y+torso_offset[1]-2
    x1,y1=x+offset[0],y+offset[1]+1
    d=ImageDraw.Draw(canvas)
    d.line(((x0,y0),(x1,y1)),fill=(18,17,25,255),width=4)
    d.line(((x0,y0),(x1,y1)),fill=tuple(shade),width=2)


def small_step(frame, view, phase, carry, running=False):
    alpha,top,base,center = figure_geometry(frame)
    # Bow and crossbow poses counter the stepping motion; heavy gear settles vertically.
    beat=phase//2 if running else phase
    x_bob = (0,0,1,0)[beat] if carry not in BRACED and view in (0,1,4) else 0
    bob = (0,-1,-2,-1,0,-1,-2,-1)[phase] if running else (0,-1,0,-1)[beat]
    if carry in {"stone", "heavy", "shield"} and not running:
        bob = (0,0,-1,0)[beat]
    if carry == "hover":
        # The living sword and floating queen never acquire false feet.
        return shift(frame, ((0,1,0,-1)[beat],(0,-1,-2,-1)[beat]))
    if carry == "four-paws":
        return paw_step(frame, view, beat, alpha, base)
    cut = limb_regions(frame, alpha, top, base, center, carry)
    if cut is None:
        # Narrow robes and roots rock over their feet rather than sprouting limbs.
        return shift(frame, (x_bob,bob))
    cutoff,limbs = cut
    top_half = frame.copy()
    for _, mask, _ in limbs:
        top_half[mask] = 0
    result=Image.new("RGBA",(CELL,CELL))
    rear_first = sorted(enumerate(limbs),key=lambda item:item[1][2][1])
    for i,(leg,_,anchor) in rear_first:
        if running:
            step=(phase+4*i)%8
            # The contact foot projects a little toward the camera. The
            # opposite boot lifts as one piece, keeping its native length.
            along_x,along_y=VIEWS[view]
            if view == 2:
                advance=(2,1,-1,-3,-2,-1,0,1)[step]
                if carry in ROBES or carry in BRACED:
                    advance=max(-2,min(2,advance))
                motion=(0,advance)
            else:
                planted=(3,2,0,-2,-3,-2,0,2)[step]
                lift=(0,0,0,0,-1,-2,-3,-2)[step]
                if carry in ROBES or carry in BRACED:
                    planted=max(-2,min(2,planted))
                    lift=max(-2,lift)
                motion=(round(along_x*planted/2),round(along_y*planted/2)+lift)
        else:
            motion = foot_motion(view,phase,i==0,carry)
        if carry not in ROBES:
            connect_ankle(result,leg,cutoff,motion,(x_bob,bob))
        result.alpha_composite(Image.fromarray(leg), motion)
    top_half = swing_free_hand(top_half, alpha, view, beat,top,base,center,carry)
    result.alpha_composite(Image.fromarray(top_half),(x_bob,bob))
    return clean_foot_pixels(result)


def paw_step(frame, view, phase, alpha, base):
    # The fore/hind pairs travel on opposed beats. Tails and torsos keep their source outline.
    yy,xx = np.indices(alpha.shape)
    paws = alpha & (yy>=base-6)
    x = np.where(paws)[1]
    edges = np.linspace(int(x.min()),int(x.max())+1,5)
    upper = frame.copy()
    result=Image.new("RGBA",(CELL,CELL))
    for i,(left,right) in enumerate(zip(edges[:-1],edges[1:],strict=True)):
        region = paws & (xx>=left)&(xx<right)
        paw = np.where(region[:,:,None],frame,0).astype(np.uint8)
        upper[region] = 0
        stage = (phase+(0,2,2,0)[i])%4
        tx,ty = VIEWS[view]
        move = (max(-1,min(1,tx))*(1,-1,0,0)[stage],(0,0,-1,-1)[stage]+ty*(1,-1,0,0)[stage])
        result.alpha_composite(Image.fromarray(paw),move)
    result.alpha_composite(Image.fromarray(upper),(0,(0,-1,0,-1)[phase]))
    return clean_foot_pixels(result)



def clean_foot_pixels(image):
    pixels=np.array(image)
    # Discard specks that are cut loose by a heel shift. Original raised capes, jewelry and props
    # are outside this band. Every component touching the band above can be a whole limb.
    start=43
    remaining=set(zip(*np.where(pixels[start:,:,3]>0)))
    while remaining:
        component=[remaining.pop()]
        for y,x in component:
            for oy in (-1,0,1):
                for ox in (-1,0,1):
                    point=(y+oy,x+ox)
                    if point in remaining:
                        remaining.remove(point)
                        component.append(point)
        if len(component)<=5 and all(y>0 for y,_ in component):
            for y,x in component:
                pixels[start+y,x]=0
    return Image.fromarray(pixels)


def corrected_reed_east(frame,offset=(0,0)):
    """The visible fingers wrap the screen-left face of the handle."""
    corrected=Image.fromarray(frame)
    tones={"X":"#11111a","L":"#9a6747","H":"#e1b782","K":"#6f503a","P":"#a37650"}
    brush=ImageDraw.Draw(corrected)
    for y,row in enumerate(("....XKPX.",".XLHXKPX.","XLHHXKPX.",".XLHXKX..","..XXXKX.."),35):
        for x,key in enumerate(row,34):
            position=(x+offset[0],y+offset[1])
            corrected.putpixel(position,(0,0,0,0))
            if key in tones:
                brush.point(position,fill=tones[key])
    return np.array(corrected)



def reed_bow_offset(frame,base):
    # Find the unchanged middle of the stave, above the hand, in a run or idle cel.
    sample=base[28:35,40:44]
    mark=sample[:,:,3]>0
    offsets=[(x,y) for y in range(-4,3) for x in range(-4,5)]
    def score(offset):
        x,y=offset
        region=frame[28+y:35+y,40+x:44+x]
        count=np.array_equal(region[mark],sample[mark])
        same=np.all(region[mark]==sample[mark],axis=1).sum()
        return (bool(count),same,-abs(x)-abs(y))
    return max(offsets,key=score)


def update_atlas(role, source, output, reed, front_run_only=False, run_only=False):
    atlas=Image.open(source/f"{role}-motion.webp").convert("RGBA")
    assert atlas.size==(19*CELL,len(CARRIES[role])*5*CELL), (role,atlas.size)
    for index,carry in enumerate(CARRIES[role]):
        for view in range(5):
            y=(index*5+view)*CELL
            base=np.array(atlas.crop((0,y,CELL,y+CELL)))
            if (run_only and view!=2) or (view==2 and not run_only):
                for phase in range(8):
                    atlas.paste(small_step(base,view,phase,carry,running=True),((9+phase)*CELL,y))
            if front_run_only or run_only:
                continue
            if role=="ranger" and index==0 and view==0:
                atlas.paste(Image.fromarray(corrected_reed_east(base)),(0,y))
                for col in (*range(9,17),17,18):
                    other=np.array(atlas.crop((col*CELL,y,(col+1)*CELL,y+CELL)))
                    corrected=corrected_reed_east(other,reed_bow_offset(other,base))
                    atlas.paste(Image.fromarray(corrected),(col*CELL,y))
                with Image.open(source/"ranger.png") as existing:
                    portrait=existing.convert("RGBA")
                static=Image.fromarray(corrected_reed_east(base)).crop((4,0,60,53))
                portrait.paste((0,0,0,0),(0,0,56,58))
                portrait.paste(static,(0,3))
                portrait.save(output/"ranger.png",optimize=True)
                poses=[reed.crop((i*CELL,0,(i+1)*CELL,CELL)) for i in range(4)]
            else:
                poses=[small_step(base,view,phase,carry) for phase in range(4)]
            for i,pose in enumerate(poses):
                for hold in range(2):
                    atlas.paste(pose,((i*2+hold+1)*CELL,y))
    atlas.save(output/f"{role}-motion.webp",lossless=True,method=5)
    detail="compact run cels" if run_only else "eight south-facing run cels" if front_run_only else "five walk angles and south-facing run cels"
    print(f"{role}: {len(CARRIES[role])} characters, {detail}",flush=True)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source",type=Path)
    parser.add_argument("output",type=Path)
    parser.add_argument("reed",type=Path)
    modes=parser.add_mutually_exclusive_group()
    modes.add_argument("--front-run-only",action="store_true")
    modes.add_argument("--run-only",action="store_true",help="Refresh the four longer run angles in the shipped hero sheets.")
    args=parser.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    with Image.open(args.reed) as source:
        reed=source.convert("RGBA")
    assert reed.size==(4*CELL,CELL)
    for role in CARRIES:
        if not args.run_only or role!="enemies":
            update_atlas(role,args.source,args.output,reed,args.front_run_only,args.run_only)

if __name__=="__main__":
    main()
