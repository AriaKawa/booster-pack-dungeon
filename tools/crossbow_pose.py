"""Pixel cels for the two held crossbows in the arena."""
from math import hypot

from PIL import Image, ImageChops, ImageDraw

INK = "#181720"
# Native atlas views: east, southeast, south, north, northeast.
PROJECTION = ((1, 0, 0, .65), (.80, .48, -.69, .39), (0, .67, -1, 0),
              (0, -.65, 1, 0), (.80, -.47, .69, .39))
# The first three anchors are the trigger, near shoulder and far shoulder.
# The last polygon follows only the old forearms and gear. The belt, boots
# and outer shoulder plates remain from the original pose.
PIKE = (
    ((35,34),(26,27),(34,28),((28,29),(35,28),(43,25),(51,26),(55,39),(50,44),(32,43),(26,38))),
    ((35,34),(25,28),(35,27),((28,30),(39,30),(43,26),(51,28),(55,44),(49,47),(31,43),(26,38))),
    ((34,33),(25,28),(40,27),((24,31),(39,30),(46,24),(49,29),(54,40),(53,45),(35,44),(23,39))),
    ((23,32),(24,29),(31,27),((14,22),(22,23),(25,31),(30,34),(29,40),(18,43),(12,42),(12,36))),
    ((39,30),(35,29),(39,25),((41,20),(50,18),(57,17),(54,29),(49,38),(39,43),(34,40),(34,32))),
)
SHELL = (
    ((36,34),(27,28),(35,28),((27,29),(35,29),(43,25),(50,28),(53,37),(48,44),(33,43),(24,38))),
    ((35,34),(25,28),(35,26),((28,29),(38,29),(43,26),(50,29),(56,44),(50,47),(30,42),(24,38))),
    ((34,33),(23,28),(41,27),((22,31),(33,31),(43,29),(47,32),(52,42),(48,47),(32,44),(21,40))),
    ((45,29),(42,31),(39,24),()),
    ((43,30),(38,30),(39,24),((46,17),(53,18),(53,26),(50,36),(47,43),(40,44),(38,38),(41,30))),
)
# Small chest patches fill the area previously covered by the held crossbow.
CHEST = (
    ((25,29),(35,27),(41,31),(39,38),(37,42),(29,43),(25,38)),
    ((25,28),(36,28),(40,31),(39,38),(36,42),(29,42),(25,38)),
    ((24,28),(39,27),(43,33),(41,40),(35,43),(27,42),(23,38)),
    ((22,27),(29,27),(32,31),(30,39),(27,40),(23,38),(21,34)),
    ((35,26),(42,24),(46,29),(43,38),(41,41),(35,38),(34,31)),
)
SHELL_OCCLUSION = {
    3: ((17,21),(24,20),(29,20),(38,21),(43,23),(47,30),(47,39),
        (43,46),(37,50),(27,50),(20,46),(17,40),(15,33)),
    4: ((19,21),(26,19),(34,21),(39,25),(42,31),(41,39),(36,45),
        (31,49),(24,51),(17,49),(14,44),(13,37),(14,30)),
}

# Fabric, cuff, skin, torso, seam, stock shadow, stock, band, limbs, cord.
BRASS = ("#8e6438","#684630","#edc087","#80583c","#ad784d",
         "#855135","#bb8150","#efc380","#ae9374","#c8b894")
SALT = ("#70804b","#454d35","#d7c08d","#595b3c","#928559",
        "#76563d","#a18353","#a0ae82","#839a94","#bbc2aa")
# Lowered, raised, firing, reset, walking carry. Recoil shifts toward the
# shoulder and tilts the nose up by a pixel at the side views.
KEYS = ((-1,-1,.14), (1,3,0), (0,3,-.07), (-1,0,.17), (-2,-2,.20))


def pose(source, view, offset, phase, shell):
    ox,oy=offset
    layout=SHELL if shell else PIKE
    palette=SALT if shell else BRASS
    fabric,cuff,skin,vest,seam,shade,wood,band,limbs,cord=palette
    origin,near,far,cut=layout[view]
    f_x,f_y,r_x,r_y=PROJECTION[view]
    push,lift,pitch=KEYS[phase]
    if shell and phase==2:
        push-=1
    x=origin[0]+ox+push*f_x
    y=origin[1]+oy+push*f_y-lift

    def points(vertices):
        return [(round(x),round(y)) for x,y in vertices]

    def place(vertices):
        return [(x+ox,y+oy) for x,y in vertices]

    def project(vertex):
        depth,side,up=vertex
        if depth>0:
            depth*=1.15
        return (x+depth*f_x+side*r_x,y+depth*(f_y+pitch)+side*r_y-up)

    def point(vertex):
        return tuple(round(t) for t in project(vertex))

    frame=source.copy()
    if cut:
        removed=Image.new("L",source.size)
        ImageDraw.Draw(removed).polygon(place(cut),fill=255)
        frame.paste((0,0,0,0),(0,0,*source.size),removed)
        patch=Image.new("RGBA",source.size)
        paint=ImageDraw.Draw(patch)
        chest=place(CHEST[view])
        paint.polygon(chest,fill=INK)
        center=(sum(q[0] for q in chest)/len(chest),sum(q[1] for q in chest)/len(chest))
        paint.polygon(points(((center[0]+(a-center[0])*.84,center[1]+(b-center[1])*.80)
                              for a,b in chest)),fill=vest)
        vx,vy=map(round,center)
        paint.polygon(((vx-5,vy-3),(vx+3,vy-5),(vx+5,vy-2),(vx+4,vy+2),
                       (vx,vy+3),(vx-5,vy+2)),fill=fabric)
        if shell:
            paint.line(((vx-3,vy-3),(vx-2,vy),(vx+1,vy+3)),fill="#a49867",width=2)
            paint.line(((vx-4,vy+3),(vx,vy+5),(vx+4,vy+3)),fill=cuff)
            paint.point((vx+2,vy+3),fill=seam)
        else:
            paint.polygon(((vx-5,vy-2),(vx+1,vy-3),(vx+4,vy-1),
                           (vx+4,vy+1),(vx,vy+3),(vx-4,vy+2)),fill="#956843")
            paint.line(((vx-4,vy),(vx,vy+1),(vx+3,vy-1)),fill="#c1915c")
            paint.line(((vx-4,vy+3),(vx,vy+5),(vx+4,vy+3)),fill=cuff)
            paint.point((vx+1,vy+4),fill=seam)
        patch.putalpha(ImageChops.multiply(patch.getchannel('A'),removed))
        frame.alpha_composite(patch)
    kit=Image.new("RGBA",source.size)
    d=ImageDraw.Draw(kit)

    def polygon(vertices, color):
        d.polygon(points(map(project,vertices)),fill=color)

    def line(vertices,color,width=1):
        d.line(points(map(project,vertices)),fill=color,width=width,joint="curve")

    def arm(shoulder, hand, outer):
        a=place((shoulder,))[0]
        b=(round(a[0]+(hand[0]-a[0])*.39-outer),round(a[1]+(hand[1]-a[1])*.46+2))
        def taper(root,end,wide,narrow):
            vx,vy=end[0]-root[0],end[1]-root[1]
            length=max(1,hypot(vx,vy))
            nx,ny=-vy/length,vx/length
            return points(((root[0]+nx*wide,root[1]+ny*wide),(root[0]-nx*wide,root[1]-ny*wide),
                           (end[0]-nx*narrow,end[1]-ny*narrow),(end[0]+nx*narrow,end[1]+ny*narrow)))
        d.polygon(taper(a,b,2.8,2.3),fill=INK)
        d.polygon(taper(b,hand,2.35,1.25),fill=INK)
        d.polygon(taper(a,b,1.7,1.45),fill=fabric)
        d.polygon(taper(b,hand,1.42,.63),fill=fabric)
        cuff_start=(round(b[0]+(hand[0]-b[0])*.69),round(b[1]+(hand[1]-b[1])*.69))
        d.polygon(taper(cuff_start,hand,1.32,1.04),fill=cuff)

    def fingers(hand):
        hx,hy=hand
        d.polygon(((hx-2,hy),(hx-1,hy-2),(hx+1,hy-2),(hx+2,hy),(hx+1,hy+1),
                   (hx-1,hy+2)),fill=INK)
        d.line(((hx-1,hy),(hx,hy+1)),fill=cuff)
        d.line(((hx-1,hy),(hx,hy-1),(hx+1,hy-1)),fill=skin)

    grip=point((-.5,1.55,-.8))
    support=point((5,-1.5,-1))
    reload=point((2,1,3)) if phase==3 else grip
    arm(far,support,-1)
    arm(near,reload,1)

    # Carved cheeked stock, a square fore-end and a metal rail. The long
    # stock also reads when the transverse limbs are foreshortened.
    side=1.35 if view!=2 else -1.35
    polygon(((-6,side,-1),(-5,side,2),(1,side,3),(10,side,2),
             (12,side,1),(11,side,-1),(2,side,-1),(-1,side,-4),
             (-3,side,-3),(-3,side,-1)),INK)
    polygon(((-5,side,0),(-4,side,1),(0,side,2),(10,side,1),(10,side,0),
             (1,side,0),(-1,side,-2),(-3,side,-2),(-3,side,0)),shade)
    polygon(((-5,-1.4,2),(-2,-1.7,2.7),(10,-1.25,2.6),(12,0,2.5),
             (10,1.25,2.6),(-2,1.7,2.7),(-5,1.4,2)),INK)
    polygon(((-4,-.7,2.3),(-2,-.85,2.8),(10,-.7,2.65),(11,0,2.5),
             (10,.7,2.65),(-2,.85,2.8),(-4,.55,2.3)),wood)
    line(((1,side,1.3),(4,side,1.5),(9,side,1.4)),wood)
    line(((7,-.65,2.9),(10,-.65,2.8),(11,-.3,2.7)),band)
    line(((0,side,.1),(2,side,.2),(4,side,.2)),cuff)
    line(((5,-.9,2.6),(5,1.2,2.6),(5,1.2,.4)),band)
    line(((8,-.8,2.8),(8,1.3,2.6),(8,1.3,.5)),band)

    # The solid arms share a single center. The cord is pulled toward the
    # lock while armed and springs forward along the rail upon firing.
    width=7.5 if shell else 7.1
    bent=1.0 if phase in (0,1,4) else 0
    left=(7-bent,-width,1.2)
    right=(7-bent,width,1.2)
    prod=(left,(8.0,-width*.72,2),(9,-width*.43,2.3),(9.35,0,2),
          (9,width*.43,2.3),(8,width*.72,2),right)
    string=(left,(1,0,3.0),right) if phase in (0,1,4) else (left,right)
    line(string,cord)
    line(prod,INK,3)
    line(prod,limbs)
    line((prod[1],prod[2],prod[3]),band)
    d.point(point(prod[-1]),fill=band)
    d.point(point((9.35,0,2.1)),fill=band)
    d.point(point((9.5,0,2.85)),fill=band)

    nose=point((12,0,3.4))
    if phase in (0,1,4):
        line(((1,0,3.3),(12,0,3.4)),"#decb9a")
        d.point(nose,fill="#fbefc8")
        line(((1,0,3.3),(2.5,0,4)),cord)
    elif phase==2:
        d.point(point((11,0,2.75)),fill=band)

    fingers(support)
    fingers(reload)
    frame.alpha_composite(kit)

    # The helmet and shell occlude whatever is held behind them. Crop with
    # the character silhouettes, never a straight screen-space cut.
    if view in (3,4):
        mask=Image.new("1",source.size)
        stencil=ImageDraw.Draw(mask)
        if shell:
            stencil.polygon(place(SHELL_OCCLUSION[view]),fill=1)
        if view==3:
            stencil.polygon(place(((24,10),(38,9),(43,14),(43,24),
                                   (39,28),(28,27),(24,23))),fill=1)
        cover=Image.new("RGBA",source.size)
        cover.paste(source,(0,0),mask)
        frame.alpha_composite(cover)
    return frame,nose
