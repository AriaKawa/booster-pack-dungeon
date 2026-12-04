"""Pose generated enemy sprites into the existing battle atlas format."""
from pathlib import Path

from PIL import Image

CELL = 64


def tile(sheet, column, row):
    return sheet.crop((column*CELL, row*CELL, (column+1)*CELL, (row+1)*CELL))


def shift(sprite, x=0, y=0):
    l,t,r,b=sprite.getbbox()
    x=max(1-l,min(CELL-1-r,x))
    y=max(1-t,min(CELL-1-b,y))
    out = Image.new("RGBA", (CELL, CELL))
    out.paste(sprite, (x, y))
    return out


def offset_torso(sprite, x, bow, y=0):
    """Move the top of the silhouette in pixel steps, keeping its hips planted."""
    out = Image.new("RGBA", (CELL, CELL))
    y=max(1-sprite.getbbox()[1],y)
    for line in range(CELL):
        weight = min(1, max(0, (39-line)/20))
        dx = round(x*weight)
        dy = round(y*weight)
        source = line-dy
        if not 0 <= source < CELL:
            continue
        # A held bow is already posed by the generated frames. Shifts here are for foot placement.
        if bow and line >= 22:
            dx = 0
        stripe=sprite.crop((0,source,CELL,source+1))
        bounds=stripe.getbbox()
        if bounds and 0<line<CELL-1:
            dx=max(1-bounds[0],min(CELL-1-bounds[2],dx))
            out.paste(stripe, (dx,line))
    return out


def stride(sprite, view, phase, running):
    """Separate the gait at the pelvis and lift only the swinging foot."""
    spread = (-3,-2,0,2,3,2,0,-2) if not running else (-5,-3,0,3,5,3,0,-3)
    lifts = (0,1,2,1,0,1,2,1) if not running else (0,2,3,2,0,2,3,2)
    fore = spread[phase]
    bob = (0,0,-1,0,0,0,-1,0)[phase] - int(running)
    body = offset_torso(sprite, (fore//2 if view in (0,1,4) else 0), False, bob)
    out = Image.new("RGBA", (CELL, CELL))
    out.paste(body.crop((0,0,CELL,33)), (0,0))
    parts=((0,32,-1),(32,CELL,1))
    for left,right,side in parts:
        lift = lifts[phase] if ((phase<4)==(side==1)) else 0
        for y in range(33,CELL):
            leg = min(1, (y-33)/17)
            row = min(CELL-1,y+round(lift*leg))
            if view in (2,3):
                move = round(abs(fore)*side*leg*.33)
            else:
                move = round(fore*side*leg)
            segment=sprite.crop((left,row,right,row+1))
            bounds=segment.getbbox()
            if bounds:
                x=max(1-bounds[0],min(CELL-1-bounds[2],left+move))
                out.paste(segment,(x,y),segment.getchannel("A"))
    return out


def collapse(sprite, stage, bat, view):
    box=sprite.getbbox()
    down=sprite.crop(box)
    if bat:
        angles=(16,39,63)
        ratio=(.86,.70,.52)
    else:
        angles=(21,43,68)
        ratio=(.92,.78,.64)
    turn=-1 if view in (0,1,4) else 1
    down=down.rotate(turn*angles[stage], expand=True, resample=Image.Resampling.NEAREST)
    down=down.crop(down.getbbox())
    width=min(59,down.width)
    down=down.resize((width,max(1,round(down.height*ratio[stage]))),Image.Resampling.NEAREST)
    out=Image.new("RGBA",(CELL,CELL))
    out.paste(down,(32-width//2,53-down.height))
    return out


def ranged_tip(sprite, view, style):
    if style not in ('crossbow','archer','priest','hexer','regent','flinger'):
        return 39 if view in (0,1,4) else 32, 28
    if style=='archer':
        y=23 if view in (0,1,2) else 20
    else:
        y={'crossbow':24,'priest':14,'hexer':24,'regent':24,'flinger':24}[style]
    # Trace the opaque contact edge near the hand, never a transparent artifact outside the sprite.
    mask=sprite.getchannel('A')
    points=[(x,yy) for yy in range(y-3,y+4) for x in range(3,61) if mask.getpixel((x,yy))]
    if not points:
        return 32,y
    if view==3:
        x,yy=min(points,key=lambda p:(abs(p[0]-31)+abs(p[1]-y),p[1]))
    elif view==2:
        x,yy=min(points,key=lambda p:(abs(p[0]-36)+abs(p[1]-y),p[1]))
    else:
        x,yy=max(points,key=lambda p:(p[0]-abs(p[1]-y),-p[1]))
    return x,yy


def grounded(stand, view, strike=None, draw=None):
    bow=draw is not None
    yield stand
    for running in (False,True):
        for p in range(8):
            yield stride(stand,view,p,running)
    yield offset_torso(stand,0,bow,1)
    yield offset_torso(stand,0,bow,-1)
    turn=1 if view in (0,1,4) else 0
    for skill in (False,True):
        if bow:
            _,nocked,drawn,released=draw
            # Pose 2 is the first relaxed-string image because it is the projectile release frame.
            yield nocked
            yield drawn
            yield released
            yield offset_torso(released,0,True,1 if skill else -1)
        else:
            yield offset_torso(stand,-turn,False,1)
            load=-3*turn or (-1 if view==2 else 1)
            yield offset_torso(stand,load,False,-2 if skill else 2)
            if strike is not None:
                yield offset_torso(strike,1*turn,False,-1 if skill else 0)
                yield offset_torso(strike,-1*turn,False,1 if skill else 2)
            else:
                extend=4*turn or (1 if view==2 else -1)
                yield offset_torso(stand,extend,False,-3 if skill else -1)
                yield offset_torso(stand,2*turn,False,1 if skill else 2)
    for x,y in ((-2,1),(-5,4),(-2,2)):
        yield offset_torso(stand,x*turn,False,y)
    for stage in range(3):
        yield collapse(stand,stage,False,view)
    for x,y in ((-1,3),(2,-3),(1,-1)):
        yield offset_torso(stand,x*turn,False,y)


def flight(frames, view):
    turn=1 if view in (0,1,4) else 0
    yield frames[2]
    for fast in (False,True):
        for phase,wing in enumerate((2,1,0,1,2,3,3,2)):
            wave=(0,-1,-2,-1,0,1,2,1)[phase]
            yield shift(frames[wing],2*turn if fast else 0,wave*(2 if fast else 1))
    yield shift(frames[1],0,1)
    yield shift(frames[3],0,-1)
    for skill in (False,True):
        for wing,x,y in ((1,-1,0),(0,-3,-3),(2,4,2),(3,1,0)):
            yield shift(frames[wing],x*turn,y-2*int(skill))
    for wing,x,y in ((3,-1,0),(1,-3,3),(2,-1,1)):
        yield shift(frames[wing],x*turn,y)
    for stage in range(3):
        yield collapse(frames[3],stage,True,view)
    for wing,y in ((1,1),(0,-2),(2,0)):
        yield shift(frames[wing],0,y)


class GeneratedEnemies:
    def __init__(self, arena):
        root=Path(arena)/'generated-enemy-source'
        self.bones=Image.open(root/'skeleton-turnarounds.webp').convert('RGBA')
        self.bat=Image.open(root/'cave-bat-flight.webp').convert('RGBA')
        self.bonebow=Image.open(root/'bonebow-draw.webp').convert('RGBA')
        self.families={
            path.stem.removesuffix('-turnarounds'):Image.open(path).convert('RGBA')
            for path in root.glob('*-turnarounds.webp') if path.name!='skeleton-turnarounds.webp'
        }

    def skeleton(self, index, view):
        style=('duelist','crossbow','spear','shield','priest','flinger','hexer','glaive','marshal','regent')[index]
        stand=tile(self.bones,view,index)
        strike=tile(self.bones,5,index) if view==1 else None
        for frame in grounded(stand,view,strike=strike):
            yield frame,ranged_tip(frame,view,style)

    def archer(self, view):
        cels=[tile(self.bonebow,i,view) for i in range(4)]
        for frame in grounded(cels[0],view,draw=cels):
            yield frame,ranged_tip(frame,view,'archer')

    def flying_bat(self, view):
        cels=[tile(self.bat,i,view) for i in range(4)]
        for frame in flight(cels,view):
            yield frame,(43 if view in (0,1,4) else 32, 34)

    def creature(self, family, index, view, style):
        source=self.families[family]
        stand=tile(source, int(view in (3,4)), index)
        # Front and rear are separate painted poses. Cardinal angles shorten the silhouette.
        if view in (2,3):
            stand=stretch(stand,.84 if view==2 else .80)
        hovering=(family,index) in {
            ('beasts',7),('fiends',7),('haunts',0),('haunts',1),('haunts',2),('haunts',6),
            ('haunts',7),('haunts',8),('elementals',0),('elementals',2),('elementals',4),
            ('elementals',6),('elementals',7),('constructs',5),
        }
        walkers=family in ('goblins','fiends','fungi','haunts','constructs') or (family,index)==('wyrms',0)
        if walkers and not hovering and (family,index) not in {('constructs',1),('constructs',2),('constructs',7)}:
            cels=grounded(stand,view)
        else:
            cels=creature_cels(stand,view,family,hovering)
        tip_style={'bow':'archer','turret':'crossbow'}.get(style,style)
        for frame in cels:
            frame=shift(frame)
            yield frame,ranged_tip(frame,view,tip_style)


def stretch(sprite,widen=1,height=1,x=0,y=0):
    """Squash or stretch a pixel cel around its existing contact point."""
    l,t,r,b=sprite.getbbox()
    width=max(1,min(CELL-2,round((r-l)*widen)))
    depth=max(1,min(CELL-2,round((b-t)*height)))
    left=max(1,min(CELL-width-1,round((l+r-width)/2)+x))
    top=max(1,min(CELL-depth-1,b-depth+y))
    out=Image.new('RGBA',(CELL,CELL))
    out.paste(sprite.crop((l,t,r,b)).resize((width,depth),Image.Resampling.NEAREST),(left,top))
    return out


def creature_cels(stand,view,family,hovering):
    turn=int(view in (0,1,4))
    ooze=family=='oozes'
    yield stand
    wave=(0,-1,-2,-1,0,1,2,1)
    for fast in (False,True):
        for i,delta in enumerate(wave):
            force=2 if fast else 1
            if hovering:
                yield stretch(stand,1-.025*delta,1+.025*delta,turn*int(fast),delta*force)
            elif ooze:
                yield stretch(stand,1+.043*delta,1-.071*delta,round(delta*turn*.75))
            else:
                c=stretch(stand,1+.018*delta,1,round(delta*turn*.8),-int(i in (2,6))*force)
                yield offset_torso(c,round(delta*.6)*turn,False,0)
    yield stretch(stand,1.035,.95,y=1 if hovering else 0)
    yield stretch(stand,.98,1.03,y=-1 if hovering else 0)
    for skill in (False,True):
        force=2 if skill else 1
        for wide,high,dip,bend in ((1.035,.97,0,-1),(1.10,.90,1,-3),(.94,1.12,-3,4),(1.02,1.00,-1,2)):
            yield stretch(stand,wide,high,bend*turn*force,dip if hovering or not ooze else 0)
    for scale,x,y in ((.97,-2,1),(.84,-4,4),(.94,-2,2)):
        yield stretch(stand,2-scale,scale,x*turn,y if hovering else 0)
    for i in range(3):
        if hovering or ooze:
            yield stretch(stand,1+i*.12,.86-.18*i,y=3*i if hovering else 0)
        else:
            yield collapse(stand,i,False,view)
    for wide,high,y in ((1.09,.88,1),(.95,1.12,-2),(1.02,1.03,-1)):
        yield stretch(stand,wide,high,y*turn,y if hovering else 0)
