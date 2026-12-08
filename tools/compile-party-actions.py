"""Build weapon poses on the native arena pixels, retaining the walk and run footfalls."""
import argparse
import json
from math import hypot
from pathlib import Path
import runpy

import numpy as np
from PIL import Image, ImageChops, ImageDraw

from crossbow_pose import pose as crossbow_pose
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
         (23,31,21,38,((-22,32),(-21,39),(-21,54))),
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
          (37,28,44,29,((42,4),(41,21),(44,39),(43,53))))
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
    ('pike','attack','ranger',2,None,None,'crossbow',(2.8,5.2),'crossbow',('#87602f','#d19846','#e4b480')),
    ('pike','skill','ranger',2,None,None,'crossbow',(3.45,5.95),'crossbow',('#87602f','#d19846','#e4b480')),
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


def blade(d, hand, tip, sword, view):
    dx,dy=tip[0]-hand[0],tip[1]-hand[1]
    span=max(1,hypot(dx,dy))
    cross=(-dy/span,dx/span)
    def edge(t,width):
        return (round(hand[0]+dx*t+cross[0]*width),round(hand[1]+dy*t+cross[1]*width))
    broad=(2.5 if sword else 2.08)*(.83 if view in (2,3) else 1)
    contour=(edge(.03,-broad*.85),edge(.21,-broad),edge(.75,-broad*.64),tip,
             edge(.89,broad*.90),edge(.23,broad),edge(.03,broad*.83))
    d.polygon(contour,fill=DARK)
    d.polygon((edge(.14,-broad*.42),edge(.74,-broad*.34),edge(.95,0),
               edge(.70,broad*.46),edge(.19,broad*.54)),fill="#9aabbe" if sword else "#93a0b4")
    d.line((edge(.16,0),edge(.76,0),edge(.94,0)),fill="#dfe7dc")
    d.line((edge(.12,broad*.77),edge(.63,broad*.56)),fill="#56667d")
    if span>3.5:
        d.line((edge(0,-broad),edge(0,broad)),fill="#bb915a" if sword else "#94714e")


def shield(d, grip, view, thorn=False):
    x,y=grip
    width=(5,6,8,5,5)[view]
    rear=view in (3,4)
    skew=(0,-1,0,0,1)[view]
    def points(coords):
        return [(round(x+u*width),round(y+v+u*skew)) for u,v in coords]
    if thorn:
        box=(x-width,y-8,x+width,y+8)
        d.ellipse(box,fill=DARK)
        d.ellipse((x-width+1,y-7,x+width-1,y+7),fill="#887b4f" if rear else "#ad9360")
        d.ellipse((x-width+2,y-6,x+width-2,y+6),fill="#6c5037" if rear else "#805840")
        d.arc((x-width+2,y-5,x+width-2,y+5),105,300,fill="#aa8756")
        if not rear:
            d.line(((x-1,y-4),(x-1,y+3),(x+2,y+4)),fill="#b4b874")
        return
    d.polygon(points(((-1,-5),(-.35,-8),(.55,-7),(1,-4),(1,3),(0,10),(-1,5))),fill=DARK)
    d.polygon(points(((-.82,-4),(-.34,-7),(.51,-6),(.82,-3),(.82,3),(0,8),(-.82,4))),
              fill="#927552" if rear else "#d0a96e")
    d.polygon(points(((-.64,-3),(-.25,-5),(.47,-5),(.66,-2),(.66,2),(0,6),(-.64,3))),
              fill="#384156" if rear else "#4b628a")
    d.line(points(((-.54,-2),(-.22,-4),(.42,-4))),fill="#67758d")
    if not rear:
        d.line(((x,y-3),(x,y+4)),fill="#dfbd7e")
        d.line(((x-2,y),(x+2,y)),fill="#dfbd7e")


def staff(d, grip, tip, phase, prop, view):
    x,y=grip
    dx,dy=tip[0]-x,tip[1]-y
    butt=(round(x-dx*.58),round(y-dy*.58))
    d.line((butt,tip),fill=DARK,width=4)
    d.line((butt,tip),fill="#936443",width=2)
    d.line((butt,grip),fill="#bc9165")
    band=(round(x+dx*.69),round(y+dy*.69))
    d.point(band,fill="#d4b390")
    tx,ty=tip
    if prop=='ice':
        d.polygon(((tx,ty-5),(tx+4,ty-1),(tx+3,ty+4),(tx-2,ty+4),(tx-4,ty)),fill=DARK)
        d.polygon(((tx,ty-4),(tx+3,ty-1),(tx+2,ty+3),(tx-2,ty+3),(tx-3,ty)),fill="#8ba7cd")
        d.line(((tx-1,ty+1),(tx,ty-3),(tx+2,ty-1)),fill="#ecf6f0")
        return
    if prop=='mirror' and view in (3,4):
        width=2 if view==3 else 3
        d.ellipse((tx-width,ty-6,tx+width,ty+6),fill=DARK)
        d.ellipse((tx-width+1,ty-5,tx+width-1,ty+5),fill="#9c805f")
        d.line(((tx-width+1,ty-2),(tx-width+1,ty+2)),fill="#d1b28a")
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
    # A visible shoulder turn still reads when the striking hand is hidden.
    turn=(0,-1,1,0)[phase] if view==3 else 0
    xlean=ax*advance+turn
    ylean=ay*advance*.48+((0,0,-.35,1.14)[phase] if view==3 else 0)
    output=Image.new('RGBA',image.size)
    for y in range(CELL):
        scale=min(1,max(0,(43-y)/11))
        dx,dy=round(xlean*scale),round(ylean*scale)
        output.paste(image.crop((0,y,CELL,y+1)),(dx,y+dy))
    return output,(round(xlean),round(ylean))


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
    # Paint the gear on its own layer. Rear armor, hoods and cloaks can
    # then cover the hand or the inner length of a weapon in that angle.
    gear=Image.new('RGBA',frame.size)
    d=ImageDraw.Draw(gear)
    sx,sy=sx+ox+dx,sy+oy+dy
    shoulder=(sx,sy)
    wx,wy=translate((gx+ox+dx,gy+oy+dy),motion[0][phase],view)
    wrist=(max(6,min(57,wx)),max(7,min(56,wy)))
    elbow=(round(sx+(wrist[0]-sx)*.43), round(sy+(wrist[1]-sy)*.45+(0,1,0,2)[phase]))
    orientation,lift=motion[1][phase]
    if view in (2,3):
        orientation*=.80
    tx,ty=translate(wrist,(orientation,0,-lift),view)
    tip=(max(8,min(56,tx)),max(9,min(54,ty))) if prop=='lightning' else (
        max(5,min(58,tx)),max(6,min(56,ty)))
    if prop=='bow':
        tip=shoot_bow(d,wrist,elbow,shoulder,view,phase,colors)
    else:
        arm(d,shoulder,elbow,wrist,colors)
        if prop in ('dagger','sword','twin'):
            blade(d,wrist,tip,prop=='sword',view)
        elif prop in ('shield','thorn'):
            shield(d,wrist,view,prop=='thorn')
            tip=wrist
        elif prop in ('fire','ice','mirror','lightning'):
            staff(d,wrist,tip,phase,prop,view)
        elif prop in ('flail','hook'):
            hooked_iron(d,wrist,tip,view,prop=='flail')
        elif prop in ('stone','wrap'):
            fist(d,wrist,prop=='stone')
            tip=wrist
        elif prop in ('ladle','lantern','lute'):
            tip=small_prop(d,wrist,tip,prop,phase)
        elif prop=='remedy':
            tip=remedy(d,wrist,phase)
    if view==3:
        gear.alpha_composite(frame)
        frame=gear
    elif view==4:
        # The far hand can show up beside the hood, but it cannot paint
        # over the portion of the shoulder and back facing the camera.
        mask=Image.new('L',frame.size)
        ImageDraw.Draw(mask).polygon([(x+ox+dx,y+oy+dy) for x,y in
            ((18,12),(34,12),(37,25),(35,33),(35,44),(21,46),(14,38))],fill=255)
        body=frame.copy()
        body.putalpha(ImageChops.multiply(body.getchannel('A'),mask))
        frame.alpha_composite(gear)
        frame.alpha_composite(body)
    else:
        frame.alpha_composite(gear)
    return clean_specks(frame),tuple(max(0,min(63,v)) for v in tip)


def apply_outline(frame, source, soften):
    if soften is None:
        return frame
    pixels=np.array(frame)
    painted=np.any(pixels!=np.asarray(source),axis=2)
    pixels[painted]=soften(pixels)[painted]
    return Image.fromarray(pixels)


def crossbow_carry(assets, run_only=False, soften=None):
    source=Image.open(assets/'ranger-motion.webp').convert('RGBA')
    target=assets/'crossbow-carry.webp'
    out=Image.open(target).convert('RGBA') if run_only else Image.new('RGBA',(19*CELL,10*CELL))
    for row,index in enumerate((2,6)):
        for view in range(5):
            if run_only and view==2:
                continue
            y=(index*5+view)*CELL
            cy=(row*5+view)*CELL
            idle=np.asarray(source.crop((0,y,CELL,y+CELL)))
            for column in (range(9,17) if run_only else range(19)):
                x=column*CELL
                step=source.crop((x,y,x+CELL,y+CELL))
                frame,_=crossbow_pose(step,view,register(idle,step),4,row==1)
                out.paste(apply_outline(clean_specks(frame),step,soften),(x,cy))
    out.save(target,lossless=True,method=5)


def build(root, run_only=False):
    assets=root/'assets'/'arena'
    soften=runpy.run_path(str(Path(__file__).with_name('apply-arena-outlines.py')))['soften'] if run_only else None
    sheets={}
    catalog={}
    poses=POSES+EXTRA
    for side in dict.fromkeys(row[2] for row in poses):
        roster=[row for row in poses if row[2]==side]
        base=Image.open(assets/f'{side}-motion.webp').convert('RGBA')
        gait_count=len(GAITS)
        rows=len(roster)*5
        h=rows*CELL
        name=f'{side}-action.webp'
        out=Image.open(assets/name).convert('RGBA') if run_only else Image.new('RGBA',(PHASES*gait_count*CELL,h+rows))
        for i,(id,action,_,index,fit,motion,prop,timing,sfx,colors) in enumerate(roster):
            release,arrival=timing
            style='bolt' if prop in ('bow','crossbow') else 'arc' if prop in ('remedy','fire','ice','mirror','lightning','ladle','lantern','lute') else 'contact'
            catalog.setdefault(id,{})[action]={'sheet':side,'row':i,'release':release,'arrival':arrival,'style':style,'voice':sfx,'effect':EFFECTS[prop]}
            if prop=='crossbow':
                catalog[id][action]['shortBolt']=True
            for v in range(5):
                if run_only and v==2:
                    continue
                y=(index*5+v)*CELL
                ry=(i*5+v)*CELL
                idle=np.asarray(base.crop((0,y,CELL,y+CELL)))
                for col,original in enumerate(GAITS):
                    if run_only and original<9:
                        continue
                    x=original*CELL
                    source=base.crop((x,y,x+CELL,y+CELL))
                    offset=register(idle,source)
                    for phase in range(PHASES):
                        if prop=='crossbow':
                            image,tip=crossbow_pose(source,v,offset,phase,id=='shell')
                            image=clean_specks(image)
                        else:
                            image,tip=cel(source,fit[v],motion,prop,phase,v,colors,offset)
                        out.paste(apply_outline(image,source,soften),((phase*gait_count+col)*CELL,ry))
                        if phase==2:
                            out.putpixel((col,h+i*5+v),(*tip,0,255))
        out.save(assets/name,lossless=True,method=5)
        sheets[side]={'file':name,'rows':rows}
    crossbow_carry(assets,run_only,soften)
    if run_only:
        return
    out={'gaits':len(GAITS),'sheets':sheets,'clips':catalog}
    (root/'js'/'party-choreo.js').write_text('// Generated by tools/compile-party-actions.py.\n'
        +'(globalThis.ArenaParty ||= {}).choreo = '+json.dumps(out,indent=2)+';\n',encoding='utf-8')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--run-only',action='store_true',help="Update weapon cels over the compact running angles.")
    build(Path(__file__).resolve().parents[1],parser.parse_args().run_only)
