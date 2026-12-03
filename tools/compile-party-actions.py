"""Build weapon poses on the native arena pixels, retaining the walk and run footfalls."""
import json
from math import hypot
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from party_action_profiles import EXTRA

CELL = 64
PHASES = 4
GAITS = (0, 1, 3, 5, 7, 9, 11, 13, 15)
DARK = "#181722"
EFFECTS = {
    'sword':'slash', 'shield':'guard', 'dagger':'slash', 'remedy':'heal',
    'fire':'fire', 'crossbow':'arrow', 'bow':'arrow', 'thorn':'poison',
    'flail':'impact', 'stone':'impact', 'hook':'slash', 'wrap':'impact',
    'twin':'slash', 'ice':'frost', 'mirror':'rune', 'lightning':'lightning',
    'ladle':'fire', 'lantern':'guard', 'lute':'rune',
}
# Forward and archer's right for the five raster views. The arena mirrors diagonal/profile cels.
VIEWS = ((1,0,0,1),(.78,.49,-.64,.65),(0,.72,1,0),(0,-.66,1,0),(.78,-.49,.64,.65))

# Shoulder (x,y), resting hold (x,y), and the old weapon's inner edge, by facing.
# A positive mask edge erases outward to the right. A negative edge erases outward to the left.
WREN = ((36,30,41,37,((42,32),(42,39),(40,45))),
        (36,31,41,38,((42,33),(41,39),(43,46))),
        (39,31,43,38,((43,33),(42,39),(43,49))),
        (24,31,21,38,((-21,32),(-23,39),(-22,47))),
        (38,28,43,31,((44,23),(43,31),(44,38))))
FLINT = ((38,30,41,37,((43,33),(41,39),(41,49))),
         (38,31,42,37,((44,35),(43,40),(43,48))),
         (41,30,45,37,((43,32),(44,41),(44,51))),
         (23,31,21,38,((-22,32),(-21,39),(-21,48))),
         (23,32,20,40,((-22,34),(-20,40),(-21,48))))
FLINT_SHIELD = ((24,29,19,34,((-22,24),(-23,31),(-20,42),(-16,48))),
                (24,30,20,35,((-22,24),(-23,33),(-20,42),(-17,47))),
                (22,29,18,35,((-20,23),(-22,33),(-21,42),(-17,48))),
                (40,29,45,35,((45,24),(43,32),(43,43),(47,48))),
                (40,29,46,35,((46,24),(44,32),(43,43),(47,50))))
MOSS = ((37,30,44,37,((46,32),(43,38),(45,47))),
        (37,30,44,36,((47,31),(44,39),(45,46))),
        (39,30,44,37,((44,32),(43,39),(44,47))),
        (25,30,19,37,((-19,31),(-21,38),(-21,47))),
        (40,30,44,37,((46,30),(44,36),(44,46))))
CINDER = ((37,30,43,31,((42,5),(42,25),(42,40),(41,53))),
          (37,32,45,32,((45,5),(43,25),(43,41),(42,53))),
          (40,31,45,32,((44,4),(44,23),(43,39),(43,54))),
          (24,30,18,31,((-18,9),(-22,22),(-20,38),(-21,52))),
          (37,28,44,29,((44,4),(43,22),(44,39),(43,51))))
PIKE = ((35,30,40,37,((46,30),(39,35),(33,39),(41,46))),
        (35,31,40,37,((44,30),(39,35),(32,40),(42,47))),
        (35,30,40,37,((44,30),(33,35),(29,41),(41,46))),
        (26,30,21,36,((-21,29),(-24,34),(-22,41),(-19,45))),
        (38,29,43,34,((46,25),(43,30),(40,37),(42,43))))

# The grip is keyed in depth, side and lift relative to the resting grip. Tool angles are separate.
# All lengths are in the original sprite's pixels. Frames mark preparation, aim, contact and recovery.
DAGGER = (((-5,0,-2),(-8,0,4),(10,0,-4),(2,0,-1)),
          ((-8,-7),(4,-11),(12,0),(5,6)))
CROSSCUT = (((-6,0,2),(-8,1,6),(11,-3,0),(3,-4,-2)),
            ((-8,-7),(0,-12),(13,-2),(4,7)))
SWORD = (((-3,1,0),(-4,0,6),(10,-1,1),(5,0,-2)),
         ((5,-8),(1,-14),(14,-1),(9,5)))
BULWARK = (((-1,-1,0),(1,-1,4),(7,0,5),(3,0,3)), ((0,0),)*4)
REMEDY = (((-3,0,3),(-3,0,9),(6,0,9),(3,0,5)),
          ((0,-1),(1,-2),(4,-2),(2,0)))
EMBER_STAFF = (((-3,1,0),(-4,1,3),(8,-1,5),(3,0,1)),
               ((-3,-17),(1,-19),(13,-10),(5,-15)))
CROSSBOW = (((-2,1,0),(-1,0,4),(-2,0,3),(0,0,1)),
            ((13,0),(17,0),(16,0),(13,0)))

# id, action, sheet, actor, fit, motion, prop, (release, arrival), effect voice, clothing and grip.
POSES = (
    ('flint','attack','tank',0,FLINT,SWORD,'sword',(2.55,2.65),'strike',('#596281','#a2acd1','#7b6752')),
    ('flint','skill','tank',0,FLINT_SHIELD,BULWARK,'shield',(3.05,3.2),'block',('#6574a2','#a9b5d2','#8c7456')),
    ('wren','attack','fighter',0,WREN,DAGGER,'dagger',(2.1,2.25),'strike',('#343e65','#666d95','#ad7552')),
    ('wren','skill','fighter',0,WREN,CROSSCUT,'dagger',(2.7,2.8),'strike',('#343e65','#666d95','#ad7552')),
    ('moss','attack','support',0,MOSS,REMEDY,'remedy',(2.85,5.5),'power',('#6d6943','#a09a68','#bc8e63')),
    ('moss','skill','support',0,MOSS,REMEDY,'remedy',(3.4,4.4),'heal',('#6d6943','#a09a68','#bc8e63')),
    ('cinder','attack','mage',0,CINDER,EMBER_STAFF,'fire',(3.0,5.45),'fireCast',('#854627','#c67843','#dbac74')),
    ('cinder','skill','mage',0,CINDER,EMBER_STAFF,'fire',(3.6,6.3),'fireCast',('#854627','#c67843','#dbac74')),
    ('pike','attack','ranger',2,PIKE,CROSSBOW,'crossbow',(2.8,5.2),'crossbow',('#87602f','#d19846','#e4b480')),
    ('pike','skill','ranger',2,PIKE,CROSSBOW,'crossbow',(3.45,5.95),'crossbow',('#87602f','#d19846','#e4b480')),
)


def translate(point, vector, view):
    depth, side, lift = vector
    ax, ay, sx, sy = VIEWS[view]
    x, y = point
    return (round(x+ax*depth+sx*side), round(y+ay*depth+sy*side-lift))


def line_shape(a, b, width_a, width_b):
    x, y = b[0]-a[0], b[1]-a[1]
    span = max(1, hypot(x,y))
    nx, ny = -y/span, x/span
    return tuple((round(q[0]+nx*w),round(q[1]+ny*w)) for q,w in
                 ((a,-width_a),(a,width_a),(b,width_b),(b,-width_b)))


def arm(d, shoulder, elbow, wrist, colors):
    fabric, shine, leather = colors
    d.polygon(line_shape(shoulder,elbow,3,2.5),fill=DARK)
    d.polygon(line_shape(shoulder,elbow,2,1.5),fill=fabric)
    d.polygon(line_shape(elbow,wrist,2.5,1.5),fill=DARK)
    d.polygon(line_shape(elbow,wrist,1.55,.65),fill=fabric)
    d.point(elbow,fill=shine)
    wx, wy = wrist
    d.polygon(((wx-2,wy),(wx-1,wy-2),(wx+1,wy-2),(wx+2,wy),(wx,wy+2),(wx-1,wy+1)),fill=DARK)
    d.line(((wx-1,wy),(wx+1,wy-1)),fill=leather)


def blade(d, hand, tip, sword):
    dx,dy=tip[0]-hand[0],tip[1]-hand[1]
    span=max(1,hypot(dx,dy))
    cross=(-dy/span,dx/span)
    d.polygon(line_shape(hand,tip,2 if sword else 1.65,.45),fill=DARK)
    d.polygon(line_shape(hand,tip,1.1 if sword else .6,0),fill="#a4b1c2" if sword else "#aebbd2")
    d.line((hand,tip),fill="#edf0e4")
    a=(round(hand[0]+cross[0]*2),round(hand[1]+cross[1]*2))
    b=(round(hand[0]-cross[0]*2),round(hand[1]-cross[1]*2))
    d.line((a,b),fill="#af8151")


def shield(d, grip, view, thorn=False):
    x,y=grip
    if thorn:
        d.ellipse((x-7,y-7,x+7,y+7),fill=DARK)
        d.ellipse((x-6,y-6,x+6,y+6),fill="#94835a")
        d.ellipse((x-4,y-5,x+4,y+5),fill="#724e35")
        d.arc((x-4,y-3,x+4,y+4),40,290,fill="#c4a475")
        d.line(((x-1,y-4),(x-1,y+3),(x+2,y+4)),fill="#9caa5e")
        return
    w=6 if view in (2,3) else 5
    p=((x-w,y-5),(x-2,y-8),(x+3,y-7),(x+w,y-4),(x+w,y+3),(x,y+10),(x-w,y+5))
    d.polygon(p,fill=DARK)
    d.polygon(((x-w+1,y-4),(x-2,y-7),(x+3,y-6),(x+w-1,y-3),
               (x+w-1,y+3),(x,y+8),(x-w+1,y+4)),fill="#b68b53")
    d.polygon(((x-w+2,y-3),(x-1,y-5),(x+2,y-5),(x+w-2,y-2),
               (x+w-2,y+2),(x,y+6),(x-w+2,y+3)),fill="#3d507b")
    d.line(((x,y-3),(x,y+4)),fill="#d4a767")
    d.line(((x-2,y),(x+2,y)),fill="#d4a767")


def staff(d, grip, tip, phase, prop):
    x,y=grip
    dx,dy=tip[0]-x,tip[1]-y
    butt=(round(x-dx*.58),round(y-dy*.58))
    d.line((butt,tip),fill=DARK,width=4)
    d.line((butt,tip),fill="#936443",width=2)
    tx,ty=tip
    if prop=='ice':
        d.polygon(((tx,ty-5),(tx+4,ty-1),(tx+3,ty+4),(tx-2,ty+4),(tx-4,ty)),fill=DARK)
        d.polygon(((tx,ty-4),(tx+3,ty-1),(tx+2,ty+3),(tx-2,ty+3),(tx-3,ty)),fill="#8ba7cd")
        d.line(((tx-1,ty+1),(tx,ty-3),(tx+2,ty-1)),fill="#ecf6f0")
        return
    if prop=='mirror':
        d.ellipse((tx-4,ty-6,tx+4,ty+6),fill=DARK)
        d.ellipse((tx-3,ty-5,tx+3,ty+5),fill="#b29271")
        d.ellipse((tx-2,ty-4,tx+2,ty+4),fill="#e0cdd2")
        d.line(((tx-1,ty+1),(tx+1,ty-2)),fill="#fff3dd")
        return
    if prop=='lightning':
        fork=((tx-2,ty+5),(tx+2,ty),(tx-1,ty),(tx+3,ty-5))
        d.line(fork,fill=DARK,width=5)
        d.line(fork,fill="#e9b34c",width=3)
        d.line(fork,fill="#fff0a3")
        return
    d.polygon(((tx-4,ty+2),(tx-4,ty-1),(tx-1,ty-4),(tx+3,ty-3),(tx+4,ty),(tx+2,ty+3)),fill=DARK)
    d.polygon(((tx-3,ty+1),(tx-2,ty-2),(tx,ty-3),(tx+2,ty-1),(tx+2,ty+1),(tx,ty+2)),fill="#c76936")
    d.line(((tx-1,ty+1),(tx+1,ty-1)),fill="#ffcc78" if phase<2 else "#ffe5a3")
    if phase==1:
        d.point((tx+3,ty-4),fill="#f2a85b")


def remedy(d, grip, phase):
    x,y=grip
    tip=(x+1+(phase==2)*3,y-7+(phase==2)*2)
    tx,ty=tip
    d.line(((x,y),(tx,ty)),fill="#6b4a38",width=3)
    d.polygon(((tx-2,ty),(tx-2,ty+2),(tx-4,ty+4),(tx-4,ty+7),
               (tx,ty+10),(tx+4,ty+7),(tx+4,ty+4),(tx+2,ty+2),(tx+2,ty)),fill=DARK)
    d.polygon(((tx-1,ty+1),(tx-1,ty+3),(tx-3,ty+4),(tx-3,ty+7),
               (tx,ty+8),(tx+3,ty+6),(tx+2,ty+4),(tx+1,ty+3),(tx+1,ty+1)),fill="#b18d56")
    d.line(((tx-2,ty+6),(tx-2,ty+5),(tx,ty+4)),fill="#ede1a2")
    return tip


def crossbow(d, grip, direction, view, phase):
    tx,ty=translate(grip,(direction,0,0),view)
    tx,ty=max(4,min(59,tx)),max(5,min(55,ty))
    ax,ay=VIEWS[view][:2]
    skew=(-ay,ax)
    mid=(round(grip[0]+(tx-grip[0])*.7),round(grip[1]+(ty-grip[1])*.7))
    left=tuple(round(q+s*5) for q,s in zip(mid,skew))
    right=tuple(round(q-s*5) for q,s in zip(mid,skew))
    stock=(round(grip[0]-ax*4),round(grip[1]-ay*4+1))
    muzzle=(tx,ty)
    d.polygon(line_shape(stock,muzzle,2,1),fill=DARK)
    d.polygon(line_shape(stock,muzzle,1,0),fill="#ad7949")
    d.line((left,muzzle,right),fill=DARK,width=3)
    d.line((left,muzzle,right),fill="#c69a60")
    if phase<2:
        d.line((left,grip,right),fill="#bfac88")
        d.line((grip,muzzle),fill="#f1dca9")
    else:
        d.line((left,mid,right),fill="#bfac88")
    return muzzle


def hooked_iron(d, hand, tip, view, flail=False):
    ax,ay=VIEWS[view][:2]
    nx,ny=-ay,ax
    hx,hy=hand
    x,y=tip
    if flail:
        elbow=(round((x+hx)*.5+nx*2),round((y+hy)*.5+ny*2))
        d.line((hand,elbow,tip),fill=DARK,width=3)
        d.line((hand,elbow,tip),fill="#a39685")
        d.polygon(((x-4,y),(x-2,y-2),(x-2,y-4),(x+1,y-2),(x+4,y-2),
                   (x+3,y+1),(x+4,y+3),(x+1,y+3),(x-2,y+4)),fill=DARK)
        d.ellipse((x-2,y-2,x+2,y+2),fill="#887a79")
        d.line(((x-1,y-1),(x+1,y-2)),fill="#c0aaa3")
        return
    hook=((x-4,y+3),(x-2,y+4),(x+1,y+3),(x+2,y),(x+1,y-3),(x-2,y-3),(x-3,y-1))
    d.line((hand,hook[0]),fill=DARK,width=5)
    d.line((hand,hook[0]),fill="#8d6644",width=2)
    d.line(hook,fill=DARK,width=4,joint="curve")
    d.line(hook,fill="#b3a99a",width=2,joint="curve")
    d.line(hook[2:5],fill="#e4d3b1")


def fist(d, grip, stone):
    x,y=grip
    w=5 if stone else 4
    d.polygon(((x-w,y-1),(x-w+1,y-4),(x+1,y-4),(x+w,y-2),
               (x+w,y+1),(x+2,y+4),(x-w+1,y+3)),fill=DARK)
    d.polygon(((x-w+1,y),(x-w+2,y-3),(x+1,y-3),(x+w-1,y-1),
               (x+w-1,y+1),(x+1,y+3),(x-w+1,y+2)),fill="#9d8ead" if stone else "#c39265")
    d.line(((x-2,y-2),(x+1,y-2),(x+2,y-1)),fill="#d1bbcd" if stone else "#ead2a3")
    if stone:
        d.point((x-2,y+2),fill="#766581")
    else:
        d.line(((x-2,y),(x+2,y+1)),fill="#946045")


def shoot_bow(d, grip, elbow, shoulder, view, phase, outfit):
    x,y=grip
    ax,ay=VIEWS[view][:2]
    draw=(4,11,12,2)[phase]
    hand=(round(x-ax*draw),round(y-ay*draw+(0 if view==4 else 2)))
    if view==4:
        hand=(max(hand[0],x-7),hand[1]-2)
    top=(x-4+(view==3)*4,y-12)
    foot=(x-5+(view==4)*3,y+11)
    curve=(top,(x-1,y-8),(x+2,y-2),grip,(x+1,y+4),foot)
    string=(top,hand,foot) if phase<2 else (top,foot)
    d.line(string,fill="#c1b392")
    d.line(curve,fill=DARK,width=4)
    d.line(curve,fill="#9d7749",width=2)
    d.line(curve[1:3],fill="#d1af70")
    arm(d,shoulder,elbow,grip,outfit)
    point=translate(grip,(7,0,2),view)
    if phase<2:
        if phase==1:
            rear=(shoulder[0]-4,shoulder[1]+3)
            back=(rear[0]-2,rear[1]+3)
            arm(d,rear,back,hand,outfit)
        d.line((hand,point),fill="#d7c19a")
        d.point(hand,fill=outfit[2])
    return point


def small_prop(d, grip, tip, prop, phase):
    x,y=grip
    tx,ty=tip
    if prop=='ladle':
        d.line((grip,tip),fill=DARK,width=4)
        d.line((grip,tip),fill="#a77748",width=2)
        d.ellipse((tx-4,ty-3,tx+4,ty+3),fill=DARK)
        d.ellipse((tx-3,ty-2,tx+3,ty+2),fill="#cb8f52")
        d.line(((tx-2,ty),(tx+2,ty+1)),fill="#f3ce93")
        return tip
    if prop=='lantern':
        tx,ty=x+(2 if phase==2 else 0),y+6
        d.arc((x-3,y-2,tx+3,ty+2),180,360,fill="#8c6538",width=2)
        d.polygon(((tx-4,ty-3),(tx+3,ty-3),(tx+4,ty),(tx+3,ty+4),
                   (tx-3,ty+4),(tx-4,ty)),fill=DARK)
        d.rectangle((tx-2,ty-1,tx+2,ty+2),fill="#cb963d")
        d.line(((tx,ty-1),(tx,ty+2)),fill="#fff0a1")
        return (tx,ty)
    # Plucked lute, held against Penny's chest while the near hand strums.
    d.line(((x-3,y+7),(tx,ty)),fill=DARK,width=5)
    d.line(((x-3,y+7),(tx,ty)),fill="#96623e",width=3)
    d.ellipse((x-9,y+1,x+1,y+11),fill=DARK)
    d.ellipse((x-8,y+2,x,y+10),fill="#c18756")
    d.ellipse((x-6,y+4,x-3,y+7),fill="#584034")
    d.line(((x-4,y+7),(tx,ty)),fill="#efd1a3")
    return (x-4,y+5)


def register(base, frame):
    """Apply the existing gait's shoulder bob to the held item and joint masks."""
    current=np.asarray(frame)
    y,x=np.where(base[9:24,17:43,3]==255)
    y+=9
    x+=17
    if not len(x):
        return 0,0
    offsets=((dx,dy) for dx in range(-3,4) for dy in range(-4,3))
    return max(offsets,key=lambda p:(np.count_nonzero(np.all(
        base[y,x]==current[y+p[1],x+p[0]],axis=1)),-abs(p[0])-abs(p[1])))


def lean(image, view, phase, prop):
    """Shift the upper silhouette about the belt. Feet are inherited from the gait."""
    weight=(1,1,3,1) if prop in ('sword','dagger','shield','thorn','flail','stone','hook','wrap','twin') else (0,1,2,1)
    advance=(-weight[0],-weight[1],weight[2],weight[3])[phase]
    ax,ay=VIEWS[view][:2]
    output=Image.new('RGBA',image.size)
    for y in range(CELL):
        scale=min(1,max(0,(43-y)/11))
        dx,dy=round(ax*advance*scale),round(ay*advance*scale*.48)
        output.paste(image.crop((0,y,CELL,y+1)),(dx,y+dy))
    return output,(round(ax*advance),round(ay*advance*.48))


def clean_specks(image):
    alpha=np.asarray(image)[:,:,3]
    active=set(zip(*np.where(alpha>0)))
    brush=ImageDraw.Draw(image)
    while active:
        cluster=[active.pop()]
        for y,x in cluster:
            for dy in (-1,0,1):
                for dx in (-1,0,1):
                    point=y+dy,x+dx
                    if point in active:
                        active.remove(point)
                        cluster.append(point)
        if len(cluster)<=9:
            for y,x in cluster:
                brush.point((x,y),fill=(0,0,0,0))
    return image


def remove_briar_shield(brush, grip, view):
    # The round bramble shield covers Briar's chest in profile. Restore the
    # cloak in that area before moving the shield away from the old position.
    x,y=grip
    w=(9,9,9,5,6)[view]
    brush.ellipse((x-w,y-10,x+w,y+10), fill=(0,0,0,0))
    l,r=max(20,x-w+1),min(42,x+w-1)
    m=(l+r)//2
    brush.polygon(((l,y-4),(m-3,y-8),(r,y-7),(r,y+4),(m+4,y+8),
                   (m,y+5),(m-4,y+7),(l,y+3)),fill=DARK)
    brush.polygon(((l+1,y-3),(m-2,y-7),(r-1,y-6),(r-1,y+3),
                   (m+3,y+6),(m,y+3),(m-3,y+5),(l+1,y+2)),fill="#6d6a40")
    brush.line(((l+2,y),(m-2,y-4),(m+1,y-3)),fill="#969251")


def cel(source, fit, motion, prop, phase, view, colors, offset):
    frame=source.copy()
    brush=ImageDraw.Draw(frame)
    sx,sy,gx,gy,edge=fit
    ox,oy=offset
    outward=63 if edge[0][0]>0 else 0
    section=[(abs(x)+ox,y+oy) for x,y in edge]
    if prop=='thorn':
        remove_briar_shield(brush,(gx+ox,gy+oy),view)
    else:
        brush.polygon([*section,(outward,section[-1][1]),(outward,section[0][1])],fill=(0,0,0,0))
    frame,(dx,dy)=lean(frame,view,phase,prop)
    d=ImageDraw.Draw(frame)
    sx,sy=sx+ox+dx,sy+oy+dy
    shoulder=(sx,sy)
    wrist=translate((gx+ox+dx,gy+oy+dy),motion[0][phase],view)
    elbow=(round(sx+(wrist[0]-sx)*.43), round(sy+(wrist[1]-sy)*.45+(0,1,0,2)[phase]))
    orientation,lift=motion[1][phase]
    tx,ty=translate(wrist,(orientation,0,-lift),view)
    tip=(max(5,min(58,tx)),max(6,min(56,ty)))
    if prop=='bow':
        tip=shoot_bow(d,wrist,elbow,shoulder,view,phase,colors)
    elif prop=='crossbow':
        tip=crossbow(d,wrist,orientation,view,phase)
        arm(d,shoulder,elbow,wrist,colors)
        if phase==3:
            # The other hand comes off the stock to reset the string.
            reset=translate(wrist,(-4,-2,1),view)
            d.line((wrist,reset),fill=DARK,width=3)
            d.point(reset,fill=colors[2])
    else:
        arm(d,shoulder,elbow,wrist,colors)
        if prop in ('dagger','sword','twin'):
            blade(d,wrist,tip,prop=='sword')
        elif prop in ('shield','thorn'):
            shield(d,wrist,view,prop=='thorn')
            tip=wrist
        elif prop in ('fire','ice','mirror','lightning'):
            staff(d,wrist,tip,phase,prop)
        elif prop in ('flail','hook'):
            hooked_iron(d,wrist,tip,view,prop=='flail')
        elif prop in ('stone','wrap'):
            fist(d,wrist,prop=='stone')
            tip=wrist
        elif prop in ('ladle','lantern','lute'):
            tip=small_prop(d,wrist,tip,prop,phase)
        elif prop=='remedy':
            tip=remedy(d,wrist,phase)
    return clean_specks(frame),tuple(max(0,min(63,v)) for v in tip)


def build(root):
    assets=root/'assets'/'arena'
    sheets={}
    catalog={}
    poses=POSES+EXTRA
    for side in dict.fromkeys(row[2] for row in poses):
        roster=[row for row in poses if row[2]==side]
        base=Image.open(assets/f'{side}-motion.webp').convert('RGBA')
        gait_count=len(GAITS)
        rows=len(roster)*5
        h=rows*CELL
        out=Image.new('RGBA',(PHASES*gait_count*CELL,h+rows))
        for i,(id,action,_,index,fit,motion,prop,timing,sfx,colors) in enumerate(roster):
            release,arrival=timing
            style='bolt' if prop in ('bow','crossbow') else 'arc' if prop in ('remedy','fire','ice','mirror','lightning','ladle','lantern','lute') else 'contact'
            catalog.setdefault(id,{})[action]={'sheet':side,'row':i,'release':release,'arrival':arrival,'style':style,'voice':sfx,'effect':EFFECTS[prop]}
            for v in range(5):
                y=(index*5+v)*CELL
                ry=(i*5+v)*CELL
                idle=np.asarray(base.crop((0,y,CELL,y+CELL)))
                for col,original in enumerate(GAITS):
                    x=original*CELL
                    source=base.crop((x,y,x+CELL,y+CELL))
                    offset=register(idle,source)
                    for phase in range(PHASES):
                        image,tip=cel(source,fit[v],motion,prop,phase,v,colors,offset)
                        out.paste(image,((phase*gait_count+col)*CELL,ry))
                        if phase==2:
                            out.putpixel((col,h+i*5+v),(*tip,0,255))
        name=f'{side}-action.webp'
        out.save(assets/name,lossless=True,method=5)
        sheets[side]={'file':name,'rows':rows}
    out={'gaits':len(GAITS),'sheets':sheets,'clips':catalog}
    (root/'js'/'party-choreo.js').write_text('// Generated by tools/compile-party-actions.py.\n'
        +'(globalThis.ArenaParty ||= {}).choreo = '+json.dumps(out,indent=2)+';\n',encoding='utf-8')


if __name__=='__main__':
    build(Path(__file__).resolve().parents[1])
