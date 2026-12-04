"""Compile five-view enemy locomotion, action, recoil, defeat, and phase cels. Requires Pillow."""
import json
from pathlib import Path
from PIL import Image, ImageDraw
from generated_enemy_motion import GeneratedEnemies

ROOT = Path(__file__).resolve().parents[1]
ARENA = ROOT / "assets" / "arena"
OUT = ARENA / "enemy-motion"
CELL = 64
MARGIN = 16
METAL = "#ada6a1"
GOLD = "#e4b677"
BONE = "#decbab"
INK = "#29252d"

# Each line follows the art order in party-monsters.js: body, highlight, accent.
COLORS = {
    "oozes": """
      628748 a2be6a e6e093 41414c 686477 b48971 514666 8d77a7 bfa9d6
      a5753a dab063 ffdb92 65818a 9fb9bb e1ded0 985e43 cd8658 f2ba79
      53848d 91c4c7 cceddf 744848 bc7556 f7b27e 748741 a4b955 e0d36f
      674f77 ab7eab e8c677""",
    "goblins": """
      738448 acb267 ae7653 838b52 b2bd73 8b674e 737b55 aab27c 88999b
      85814c b9a45f d38b58 937e4e b6a271 c28754 708759 9eb577 879065
      89875e b3a978 a47174 736951 a8976a 7e8795 8d7952 bba46c c58963
      7b7750 b1af6a a7805e""",
    "bones": """
      b9aa98 dfcdb2 9e6d61 b9b8a6 e3d9ba 6d7888 b49f83 d7b893 a86d4c
      bdb49d e4cfac 818889 b8a9a0 e5d2b8 9b75a2 c2b49d ebd7bd 938b76
      b6aeb0 e1d1c7 6a6889 b8a380 e2c9a5 c39a5e c0b7a2 e8d9b7 8a879a
      b7a49b e2c9aa c39362""",
    "haunts": """
      a58669 e2ac71 f5deaa 647b8c 9fb8c0 e7dac7 596180 8795b1 c0a6b8
      9d856d c8b79a d9b57b 6a6879 998a93 e2af6c 777954 a1a077 c88a72
      537979 83a39c b6beb2 4b4e68 777398 d09aa0 77617b aa93ad d4ab81
      546985 90b2c6 d8c4ba""",
    "beasts": """
      80645d a1857c c38b85 62536f 8f7695 c9959b 62595c 8d7880 cf9166
      79736c a59b83 d1bd94 786457 a58e76 c4a782 a06549 cb9865 edc389
      615963 8c8790 cb7963 70687d 9b8ca0 e8cc8f 706158 a48b70 c6ab97
      765f77 a7899f e19a7e""",
    "elementals": """
      727b9f acbce2 f4db91 714d49 aa7259 f5ba77 648897 a8c6cb d7ebdf
      6b716b 9a9e8b ceaa83 537d84 8db9b3 cbe4cb 814d43 a96948 f59c61
      93806b b8a187 deebbc 696d94 9badd0 bfb9e3 637c9a 95b4c7 e3dfd2
      7c4f48 b07b64 f7ae59""",
    "fiends": """
      705966 967181 dc9676 8e554c b57a63 f5c489 6e5563 9b7480 b8a798
      775d53 a47963 d6ac78 805975 b68199 dbad93 7f574d b68163 e6aa70
      536981 819eae c1acd1 79566f a680a0 e8b587 87654f b9916a dfc491
      785261 ac718c e2b385""",
    "fungi": """
      8c6b60 b49178 d8bc92 786b84 a595ad dcc1b0 76685f a18b73 e2bb83
      947552 bfa16d e2ca97 a96558 cd9378 e8b791 746b54 98926c d2a277
      6c7655 97a071 cc9a66 806c70 a8949a e6b77b 6c6475 9f8e98 d4b8a9
      836b83 b493ad edc6a6""",
    "constructs": """
      8d6657 b6896d dac196 8e704d bf9c63 e7c885 8c6a50 c29661 dcc497
      63848b 91b6b6 d9cba0 716559 a19176 d5ab7a 645d7a 8a80a3 cfaee1
      616b73 929ea4 d1a97c 596d8a 8ea3bc e5bf91 8a7259 bda073 dfbd80
      756967 a49785 e2b67a""",
    "wyrms": """
      6d805d 9baf76 e7cb84 936049 c27d55 f7ba7f 75795e a1a57c d3bb8c
      626f73 919f9e c4c0ae 4f7f6c 85b190 cebf66 647851 8fa167 d1ba77
      63879c 99b9c7 d4dcdf 746884 a18eaa d4acb4 626a8f 8f9dc3 f0bf81
      854f4b b6715e ecc17d""",
}


def rgb(s):
    return tuple(bytes.fromhex(s.lstrip("#")))


def blend(a, b, weight):
    return tuple(round(x+(y-x)*weight) for x,y in zip(rgb(a) if isinstance(a,str) else a,
                                                    rgb(b) if isinstance(b,str) else b))


class Overscan:
    """Draw beyond cell edges, then fit each creature's entire pose set together."""
    def __init__(self, image):
        self.draw = ImageDraw.Draw(image)

    @staticmethod
    def points(points):
        return [(x+MARGIN,y+MARGIN) for x,y in points]

    @staticmethod
    def box(box):
        return tuple(value+MARGIN for value in box)

    def polygon(self,points,**kwargs):
        self.draw.polygon(self.points(points),**kwargs)

    def line(self,points,**kwargs):
        self.draw.line(self.points(points),**kwargs)

    def rectangle(self,box,**kwargs):
        self.draw.rectangle(self.box(box),**kwargs)

    def ellipse(self,box,**kwargs):
        self.draw.ellipse(self.box(box),**kwargs)

    def arc(self,box,start,end,**kwargs):
        self.draw.arc(self.box(box),start,end,**kwargs)


# Opposite contact cycles with separate lift and body rise. All distances are native art pixels.
WALK = ((-3,0,0,0),(-2,0,1,0),(0,0,2,-1),(2,0,1,0),
        (3,0,0,0),(2,1,0,0),(0,2,0,-1),(-2,1,0,0))
RUN = ((-5,0,0,-1),(-3,0,2,0),(0,0,4,-2),(3,0,3,-1),
       (5,0,0,-1),(3,2,0,0),(0,4,0,-2),(-3,3,0,-1))
# Each action has anticipation, windup, release/contact, and follow-through.
ATTACK = ((-1,1,1),(-3,-1,0),(4,-1,-2),(2,2,0))
SKILL = ((-1,-2,1),(-2,-5,-1),(5,-4,-2),(2,1,0))
HURT = ((-2,0,1),(-4,3,3),(-1,1,1))
PHASE = ((-1,-2,2),(2,-5,-3),(0,-3,0))


class Cel:
    def __init__(self, palette, view, pose, family, style):
        size = CELL+2*MARGIN
        self.image = Image.new("RGBA",(size,size))
        self.d = Overscan(self.image)
        self.base,self.light,self.hot = map(rgb,palette)
        self.dark = blend(self.base,INK,.44)
        self.edge = blend(self.base,INK,.78)
        self.deep = blend(self.base,INK,.91)
        self.shine = blend(self.light,self.hot,.35)
        self.view = view
        self.side = view == 0
        self.front = view in (0,1,2)
        self.x = 4 if view in (0,1,4) else 0
        self.walk=self.near_lift=self.far_lift=self.bob=0
        self.action_x=self.action_y=self.flap=0
        self.attack=self.windup=self.skill=False
        self.tip=(39 if self.x else 32,29)
        if 1<=pose<=16:
            gait=(WALK if pose<9 else RUN)
            step=(pose-1)%8
            self.walk,self.near_lift,self.far_lift,self.bob=gait[step]
            self.flap=(1,-2,-5,-3,1,4,6,3)[step]
            if pose>=9:
                self.flap=round(self.flap*1.35)
        elif pose in (17,18):
            self.bob=-1 if pose==18 else 1
            self.flap=2 if pose==17 else -2
            if family in ("haunts","elementals") or style in ("bat","owl","wyvern"):
                self.walk=1 if pose==17 else -1
        elif 19<=pose<=26:
            stage=(pose-19)%4
            self.skill=pose>=23
            self.action_x,self.action_y,self.bob=(SKILL if self.skill else ATTACK)[stage]
            self.attack=stage==2
            self.windup=stage==1
            self.flap=(2,-5,7,3)[stage]
        elif 27<=pose<=29:
            self.action_x,self.action_y,self.bob=HURT[pose-27]
            self.flap=(2,6,-2)[pose-27]
        elif 33<=pose<=35:
            self.action_x,self.action_y,self.bob=PHASE[pose-33]
            self.flap=(-4,9,3)[pose-33]

    def poly(self, points, fill, outline=True):
        self.d.polygon(points,fill=fill,outline=self.edge if outline else None)

    def rect(self, box, fill):
        self.d.rectangle(box,fill=fill)

    def line(self, points, fill, width=1):
        self.d.line(points,fill=fill,width=width)

    def limb(self, line, fill, width=4):
        self.line(line,self.edge,width+2)
        self.line(line,fill,width)

    def eyes(self,x,y, fill=None):
        if not self.front:
            return
        color = fill or self.hot
        self.rect((x+(2 if self.side else 0),y,x+(3 if self.side else 1),y+1),color)
        if not self.side:
            self.rect((x+5,y,x+6,y+1),color)

    def gem(self,x,y,big=False):
        r=4 if big else 3
        self.poly([(x,y-r),(x+r,y),(x,y+r+1),(x-r,y)],self.dark)
        self.line([(x-r+1,y),(x,y-r+1),(x+r-1,y)],self.light)
        self.rect((x,y-1,x+1,y+1),self.hot)


def ooze(c, style):
    shapes = {
        "drop":[(-15,0),(-17,-6),(-10,-15),(-7,-23),(-2,-27),(5,-25),(8,-17),(15,-11),(18,-5),(15,0)],
        "puddle":[(-21,0),(-22,-3),(-16,-7),(-11,-8),(-8,-15),(1,-18),(7,-16),(11,-10),(19,-8),(23,-3),(21,0)],
        "hood":[(-14,0),(-16,-10),(-13,-20),(-5,-27),(7,-27),(13,-19),(16,-10),(15,-3),(9,0)],
        "cube":[(-17,0),(-19,-4),(-19,-22),(-12,-29),(13,-29),(20,-22),(20,-4),(16,0)],
        "frill":[(-19,-4),(-20,-11),(-15,-21),(-9,-24),(9,-24),(17,-19),(21,-11),(14,-5),(6,-4),(0,0),(-9,-1)],
        "maw":[(-19,0),(-20,-8),(-13,-16),(-3,-23),(6,-23),(16,-16),(19,-9),(19,-2),(14,0)],
        "shards":[(-16,0),(-18,-7),(-11,-14),(-11,-21),(-5,-26),(1,-31),(9,-15),(14,-17),(17,-11),(18,-4),(14,0)],
        "drip":[(-16,0),(-18,-6),(-15,-20),(-10,-24),(-4,-22),(0,-25),(5,-27),(12,-22),(17,-11),(17,-4),(13,0)],
        "boulder":[(-22,0),(-23,-6),(-17,-13),(-16,-22),(-10,-30),(-3,-34),(8,-31),(12,-24),(19,-22),(23,-12),(24,-5),(21,0)],
        "crown":[(-21,0),(-23,-7),(-16,-14),(-13,-25),(-5,-34),(5,-34),(14,-25),(17,-16),(22,-8),(24,-3),(19,0)]
    }
    cx=32+min(3,c.x)+c.walk//2+(c.action_x if c.x else c.action_x//2)
    y=52-max(0,-c.bob)
    squash=2 if c.windup else -2 if c.attack else c.bob
    c.tip=(cx+10 if c.x else cx,y-13)
    shape=[(cx+x+c.walk*y0//26,y+y0-y0*squash//9) for x,y0 in shapes[style]]
    c.poly(shape,c.base)
    c.poly([shape[0],(cx-10,y-7),(cx+6,y-6),shape[-2],shape[-1]],c.dark,False)
    c.line(shape[1:6],c.light,2)
    c.line([(cx-12,y-4),(cx-8,y-2),(cx+6,y-2),(cx+11,y-4)],c.light)
    c.poly([(cx-8,y-8),(cx-7,y-16),(cx-3,y-19),(cx+1,y-18),(cx+5,y-10),(cx+1,y-7)],c.dark,False)
    c.rect((cx-9,y-15,cx-7,y-11),c.shine)
    if style=="cube":
        c.line([(cx-18,y-22),(cx-13,y-17),(cx+14,y-17),(cx+18,y-22)],c.shine)
        c.line([(cx+14,y-17),(cx+14,y-3)],c.light)
        c.poly([(cx-3,y-8),(cx+3,y-14),(cx+7,y-12),(cx+1,y-7)],c.hot)
    elif style in ("crown","boulder","shards"):
        for x,h in ((cx-9,8),(cx+2,11),(cx+9,6)):
            t=y-(29 if style!="shards" else 17)
            c.poly([(x-3,t),(x-2,t-h+4),(x+1,t-h),(x+5,t-4),(x+4,t+3)],c.light)
            c.line([(x+1,t-h+1),(x-1,t)],c.shine)
        if style=="crown":
            c.line([(cx-12,y-26),(cx+11,y-24)],GOLD,3)
            c.gem(cx,y-27)
    elif style=="frill":
        for off in (-13,-4,7,14):
            c.line([(cx+off,y-13),(cx+off-2,y-6),(cx+off-3,y-3)],c.shine if off%2 else c.light)
    elif style in ("maw","hood") and c.front:
        c.poly([(cx-3,y-13),(cx+11,y-14),(cx+12,y-10),(cx+8,y-7),(cx-1,y-7)],c.deep,False)
        if style=="maw":
            for off in (0,4,8):
                c.line([(cx+off,y-12),(cx+off+1,y-10)],BONE,2)
    else:
        c.gem(cx+7,y-11)
        c.rect((cx-12,y-6,cx-11,y-5),c.hot)
    if c.front and style not in ("cube","puddle"):
        c.eyes(cx+1+(4 if c.side else 0),y-13+(5 if style in ("maw","hood") else 0),c.deep)
    if c.attack:
        for x,h in ((cx+17,10),(cx+20,14),(cx-13,16)):
            c.rect((x,y-h,x+1,y-h+1),c.hot)


def weapon(c, style, x, y, occluded=False):
    toward = 1 if c.x else 0
    point=0 if not c.front else 1
    wood="#886652"
    haft="#ad8565"
    if style in ("bow","crossbow"):
        u=x+5*toward
        if style=="bow":
            reach=-5 if c.windup else 0 if c.attack else 1
            c.tip=(u+7,y)
            if occluded:
                c.limb([(u-1,y-12),(u+4,y-7),(u+4,y-4)],haft,2)
                c.limb([(u+4,y+6),(u-1,y+12)],haft,2)
                return
            c.limb([(u-1,y-12),(u+5,y-7),(u+6,y),(u+4,y+7),(u-1,y+12)],haft,2)
            c.line([(u-1,y-12),(u+reach,y),(u-1,y+12)],BONE)
            if c.windup:
                c.line([(u-7,y),(u+9,y)],METAL)
                c.rect((u-7,y-1,u-6,y+1),c.shine)
        else:
            c.tip=(u+8*toward,y-4)
            c.limb([(u-6,y+4),(u+7*toward,y-3)],wood,4)
            c.line([(u-5,y+2),(u+7*toward,y-4)],haft,2)
            c.limb([(u+1,y-9),(u+4,y-3),(u+4,y+1),(u+1,y+6)],METAL,2)
            c.line([(u+1,y-9),(u-2,y-1),(u+1,y+6)],BONE)
    elif style in ("shield","standard","banner"):
        if style=="shield":
            c.poly([(x-9,y-8),(x+1,y-11),(x+8,y-7),(x+9,y+2),(x+2,y+11),
                    (x-3,y+9),(x-9,y+4)],c.dark)
            c.line([(x-8,y+3),(x-8,y-7),(x+1,y-10),(x+7,y-7)],METAL)
            c.line([(x-5,y-4),(x+4,y+5)],c.light,2)
            c.gem(x,y)
        else:
            c.limb([(x,y+13),(x,y-21)],haft,2)
            c.poly([(x,y-19),(x+13,y-19),(x+11,y-13),(x+14,y-7),(x,y-8)],c.base)
            c.line([(x+4,y-17),(x+8,y-15),(x+4,y-11)],GOLD,2)
            c.rect((x-1,y-23,x+1,y-20),GOLD)
    elif style in ("staff","scepter","lantern","book","bomb","drum","rose","bell"):
        c.tip=(x+1,y-13) if style in ("staff","scepter","lantern","bell") else (x+4,y-4)
        if style in ("staff","scepter","lantern","bell"):
            top=y-13
            c.limb([(x-2,y+11),(x+1,top)],haft,2)
            if style=="bell":
                c.poly([(x-3,top-3),(x+4,top-3),(x+7,top+5),(x-6,top+5)],GOLD)
                c.line([(x-4,top+4),(x+6,top+4)],c.shine)
                c.rect((x,top+6,x+2,top+7),METAL)
            elif style=="lantern":
                c.rect((x-4,top-4,x+6,top+6),c.edge)
                c.rect((x-2,top-2,x+4,top+3),GOLD)
                c.line([(x-3,top+4),(x+5,top+4)],c.light)
            else:
                c.gem(x+1,top,style=="scepter")
        elif style=="book":
            c.poly([(x-5,y-6),(x,y-5),(x+4,y-7),(x+7,y-4),(x+7,y+3),
                    (x+1,y+4),(x-5,y+3)],c.dark)
            c.line([(x-4,y-5),(x-4,y+1),(x+1,y+2),(x+6,y),(x+6,y-5)],BONE)
            c.line([(x+1,y-4),(x+1,y+1)],c.hot)
        elif style=="rose":
            c.line([(x-2,y+6),(x+3,y-5)],"#9caa7b",2)
            c.gem(x+3,y-6)
        else:
            c.d.ellipse((x-5,y-7,x+6,y+5),fill=c.dark,outline=c.edge)
            c.line([(x-4,y-3),(x+4,y-3)],GOLD)
            c.line([(x-2,y-5),(x+2,y-9),(x+4,y-9)],GOLD)
    elif style in ("chain","whip"):
        path=[(x,y),(x+7,y+1),(x+12,y-3),(x+13,y-8)] if c.attack else [
              (x,y),(x+5,y+4),(x+4,y+10),(x+1,y+12)]
        c.limb(path,METAL if style=="chain" else haft,2)
        for u,v in path[1:]:
            c.rect((u,v-1,u+1,v),GOLD)
    elif style=="boomerang":
        c.limb([(x-2,y-8),(x-2,y),(x+6,y+4)],BONE,3)
        c.line([(x-3,y-7),(x-3,y),(x+5,y+3)],GOLD)
    else:
        pole=style in ("spear","glaive","scythe","hook")
        heavy=style in ("axe","maul","cleaver","saw")
        reach=11 if c.attack else 7 if c.x else 3
        tip=(x+reach,y-4 if c.attack else y-14 if pole or heavy else y-10)
        tail=(x-2,y+5 if not pole else y+13)
        c.limb([tail,tip],haft,2 if pole or heavy else 1)
        tx,ty=tip
        if heavy:
            c.poly([(tx-4,ty-5),(tx+3,ty-6),(tx+6,ty-2),(tx+5,ty+3),(tx-2,ty+2)],METAL)
            c.line([(tx+4,ty-4),(tx+5,ty-2),(tx+4,ty+2)],GOLD)
            if style=="saw":
                for u in range(tx-3,tx+6,3):
                    c.rect((u,ty+3,u+1,ty+4),METAL)
        elif pole and style!="spear":
            c.poly([(tx-3,ty+4),(tx-2,ty-4),(tx+5,ty-8),(tx+3,ty-3),(tx+7,ty-1),
                    (tx+2,ty),(tx+1,ty+3)],METAL)
            c.line([(tx-2,ty-4),(tx+4,ty-7),(tx+2,ty-3)],BONE)
        else:
            c.poly([(x-2,y),(tx-2,ty+1),(tx+2,ty-3),(tx+3,ty+1),(x+2,y+3)],METAL)
            c.line([(x+1,y),(tx+2,ty-2)],BONE)
            if point: c.line([(x-2,y-2),(x+3,y+3)],GOLD)


def humanoid(c, tribe, tool, index):
    cx=31+c.x//2
    y=27+c.bob
    elite=index>=8
    tall=elite or (tribe=="goblin" and index>=5) or tribe=="demon"
    if tall: y-=4
    if index==9: y-=2
    skinny=tribe=="bone"
    goblin=tribe=="goblin"
    demon=tribe=="demon"
    bones=c.base if skinny else c.dark
    coat=c.dark if skinny else blend(c.base,c.hot,.32)
    skin=c.base
    w=7+(2 if tall else 0)-(2 if c.side else 0)
    frontmost=(cx+5+c.walk,51-c.near_lift)
    back=(cx-5-c.walk,51-c.far_lift)
    dx = cx+12+(c.action_x if c.x else c.action_x//2)
    dy = y+10+c.action_y
    if demon:
        c.limb([(cx-7,y+12),(cx-12,48),(cx-21,47),(cx-24,41)],c.dark,2)
        c.poly([(cx-27,41),(cx-22,39),(cx-21,45)],c.hot)
    if skinny:
        c.limb([(cx-3,y+12),(cx-6,45),back],bones,3)
        c.limb([(cx+4,y+13),(cx+5+c.walk//2,44),frontmost],c.shine,3)
    else:
        c.limb([(cx-4,y+12),(cx-5,45),back],c.dark,5)
        c.limb([(cx+4,y+12),(cx+5+c.walk//2,44),frontmost],coat,5)
    for x,v in (back,frontmost):
        c.poly([(x-2,v-3),(x+2,v-3),(x+3+(3 if c.side else 0),v),(x+2,v+1),(x-3,v+1)],c.dark)
        c.line([(x-2,v-2),(x+2,v-2)],c.light if skinny else c.base)
    if not c.front and tool not in ("shield","banner","standard"):
        weapon(c,tool,dx-6,dy,occluded=c.view==3)
    c.limb([(cx-w+1,y+4),(cx-w-3,y+9),(cx-w-2+c.walk//2,y+12)],bones,3 if skinny else 5)
    if tool in ("standard","banner","book") or elite:
        c.poly([(cx-w,y+4),(cx-2,y+6),(cx-4,43),(cx-9,48),(cx-14,45),(cx-11,37)],coat)
        c.line([(cx-11,38),(cx-14,44),(cx-9,46)],c.hot)
    if skinny:
        c.limb([(cx,y+1),(cx,y+15)],c.shine,3)
        for off in (5,8,11):
            c.line([(cx-w+1,y+off),(cx-2,y+off+2),(cx+4,y+off+2),(cx+w,y+off)],c.light,2)
        c.poly([(cx-4,y+13),(cx+5,y+13),(cx+3,y+17),(cx-3,y+18)],c.base)
    else:
        c.poly([(cx-w,y+2),(cx-3,y),(cx+6,y),(cx+w+3,y+3),(cx+w,y+13),
                (cx+4,y+17),(cx-6,y+16),(cx-w-1,y+12)],coat)
        c.poly([(cx-w,y+4),(cx-4,y+3),(cx+2,y+7),(cx-1,y+11),(cx-w+1,y+10)],c.dark,False)
        c.line([(cx-w+1,y+5),(cx-4,y+3),(cx+3,y+3)],c.light)
        c.line([(cx-6,y+13),(cx+6,y+12)],c.edge,3)
        if c.front: c.rect((cx+1,y+11,cx+3,y+13),GOLD)
    hx=cx+c.x
    hy=y-4
    if goblin or demon:
        if not c.side:
            c.poly([(hx-7,hy-2),(hx-15,hy-6),(hx-12,hy+1),(hx-6,hy+5)],skin)
        c.poly([(hx+2,hy-3),(hx+13,hy-8),(hx+11,hy-1),(hx+5,hy+3)],skin)
        c.line([(hx+12,hy-7),(hx+6,hy-2)],c.light)
    c.poly([(hx-7,hy-4),(hx-3,hy-9),(hx+5,hy-9),(hx+9,hy-5),(hx+9,hy+3),
            (hx+6,hy+6),(hx-2,hy+7),(hx-7,hy+3)],skin)
    c.line([(hx-6,hy-4),(hx-3,hy-8),(hx+4,hy-8)],c.light,2)
    if c.front:
        if skinny:
            c.rect((hx+2,hy+2,hx+5,hy+3),c.deep)
            c.line([(hx+1,hy+5),(hx+6,hy+5)],BONE)
        else:
            c.poly([(hx+5,hy-1),(hx+10,hy+1),(hx+8,hy+3),(hx+4,hy+2)],c.light,False)
            c.line([(hx+3,hy+4),(hx+7,hy+4)],c.deep)
        c.eyes(hx-2,hy-1,c.deep if not demon else GOLD)
    else:
        c.line([(hx-3,hy-5),(hx-3,hy+3),(hx,hy+5)],c.dark)
    if elite or (goblin and tool in ("shield","crossbow")):
        c.poly([(hx-9,hy-3),(hx-7,hy-10),(hx-1,hy-12),(hx+8,hy-10),
                (hx+11,hy-7),(hx+9,hy-4),(hx+1,hy-5)],c.dark)
        c.line([(hx-8,hy-4),(hx-6,hy-9),(hx,hy-11),(hx+8,hy-9)],GOLD if elite else METAL)
    elif tool in ("staff","book","bow","scythe","rose","lantern"):
        c.poly([(hx-10,hy+3),(hx-9,hy-7),(hx-3,hy-12),(hx+5,hy-11),
                (hx+10,hy-6),(hx+2,hy-7),(hx-4,hy-1),(hx-5,hy+5)],c.dark)
        c.line([(hx-9,hy+1),(hx-8,hy-7),(hx-3,hy-11),(hx+4,hy-10)],c.light)
    if demon:
        for x in (hx-6,hx+6):
            h=9 if tool=="minotaur" else 6
            c.poly([(x-2,hy-7),(x-4,hy-11),(x-3,hy-10-h),(x,hy-13),
                    (x+3,hy-9)],c.light)
    elif index==9:
        c.line([(hx-6,hy-10),(hx-6,hy-15),(hx-2,hy-13),(hx+1,hy-17),
                (hx+4,hy-13),(hx+8,hy-15),(hx+7,hy-10)],GOLD,2)
    elbow=(cx+w+2+c.action_x//2,dy+3 if c.action_y>=-2 else dy+6)
    c.limb([(cx+w-1,y+4),elbow,(dx,dy)],bones,3 if skinny else 4)
    if c.front or tool in ("shield","banner","standard"):
        weapon(c,tool,dx,dy)
        c.rect((dx-2,dy,dx,dy+2),c.shine)


def flier(c, style, x, y, scale=1):
    """Angular wings change their joints and tips with the cycle, rather than tilting the body."""
    up=(2+c.flap)*scale
    spread=(12 if style=="owl" else 17)*scale
    for direction in (-1,1):
        w=direction*spread*(.54 if c.side and direction==1 else 1)
        edge=[(x+direction*3,y+3),(x+w*.53,y-7+up),(x+w,y-4+up),
              (x+w*.91,y+5+up),(x+w*.61,y+3+up*.7),
              (x+w*.51,y+9+up*.5),(x+w*.3,y+5)]
        c.poly(edge,c.dark if direction<0 else c.base)
        c.line(edge[1:3],c.light,2)
        c.line([edge[1],edge[4],edge[0]],c.dark,2)
        if style=="owl":
            for i in (2,3,4):
                u,v=edge[i]
                c.line([(u,v),(u-2*direction,v-3)],c.shine)
    c.poly([(x-6,y-2),(x-2,y-9),(x+5,y-9),(x+8,y-2),
            (x+6,y+7),(x+1,y+11),(x-4,y+7)],c.base)
    if style=="bat":
        c.poly([(x-5,y-5),(x-7,y-15),(x-2,y-10),(x+3,y-10),(x+7,y-15),
                (x+7,y-6),(x+5,y-3),(x-4,y-3)],c.light)
    else:
        c.poly([(x-6,y-6),(x-4,y-11),(x+5,y-11),(x+9,y-7),(x+7,y+1),
                (x+3,y+3),(x-4,y+1)],c.light)
        c.poly([(x+2,y-4),(x+6,y-3),(x+4,y+1)],GOLD)
    c.eyes(x-2,y-6,GOLD)


def arachnid(c, style):
    x=32
    y=39+c.bob
    scorpion=style=="scorpion"
    beetle=style=="scarab"
    for side in (-1,1):
        for i in range(3 if scorpion or beetle else 4):
            xx=x+side*(7+i%2)
            lead=(c.walk if (i+side)%2 else -c.walk)
            lift=c.near_lift if (i+side)%2 else c.far_lift
            limb=[(xx,y+i*2-3),(xx+side*(7+i%2),y-6+i*3-lift//2),
                  (xx+side*(13-i%2)+lead,y+4+i*2-lift)]
            c.limb(limb,c.dark if side==-1 else c.base,2)
            c.line(limb[1:],c.light if side==1 else c.base)
    if scorpion:
        tail=[(x-8,y+1),(x-14,y-6),(x-11,y-14),(x-5,y-18),(x+1,y-15),(x+1,y-10)]
        c.limb(tail,c.base,4)
        c.line(tail[1:-1],c.light,2)
        c.poly([(x-2,y-11),(x+4,y-10),(x+1,y-6)],GOLD)
    c.poly([(x-12,y+1),(x-12,y-6),(x-6,y-12),(x+4,y-13),(x+12,y-8),
            (x+12,y+2),(x+6,y+6),(x-7,y+6)],c.base)
    c.poly([(x-9,y-7),(x-5,y-10),(x+4,y-11),(x+8,y-7),(x+1,y-5)],c.light,False)
    if beetle:
        c.line([(x-5,y-10),(x+6,y+3)],GOLD,2)
        c.line([(x-1,y-11),(x+10,y)],c.dark)
    elif not scorpion:
        c.gem(x-3,y-5)
    f=x+(9+c.action_x if c.x else 1)
    c.tip=(f+6 if c.x else f,y+3)
    c.poly([(f-6,y+2),(f-2,y-3),(f+4,y-2),(f+7,y+3),(f+4,y+7),(f-3,y+7)],c.dark)
    c.eyes(f-1,y+1)
    if scorpion:
        for vx,vy in ((f-7,y+8),(f+7,y+5)):
            c.limb([(f,y+3),(vx,vy)],c.base,3)
            c.poly([(vx-4,vy+4),(vx-3,vy-1),(vx,vy-2),(vx+4,vy),(vx+4,vy+3),
                    (vx+1,vy+1),(vx,vy+5)],c.light)
    elif c.front:
        c.line([(f+2,y+5),(f+3,y+8),(f+5,y+6)],BONE)


def beast(c, style):
    if style in ("spider","scorpion","scarab"):
        arachnid(c,style)
        return
    if style in ("bat","owl"):
        flier(c,style,32+c.x,36+c.bob)
        return
    big=style in ("bear","manticore")
    boar=style=="boar"
    rat=style=="rat"
    wolf=style=="wolf"
    x=30
    y=35+c.bob-(4 if big else 0)+(3 if rat else 0)
    end=51
    stride=c.walk
    if rat or style=="manticore" or wolf:
        tail=[(x-11,y+2),(x-18,y+6),(x-24,y+1),(x-24,y-5 if rat else y-11)]
        c.limb(tail,c.dark,2 if rat else 5)
        c.line(tail[1:],c.light)
        if style=="manticore":
            c.poly([(x-28,y-12),(x-23,y-15),(x-20,y-12),(x-24,y-6)],c.hot)
    if style=="manticore":
        flier(c,"bat",x,y-7,.75)
    for off,step,col,lift in ((-9,-stride,c.dark,c.far_lift),(9,stride,c.dark,c.near_lift),
                             (-6,stride,c.base,c.near_lift),(10,-stride,c.light,c.far_lift)):
        if not c.x: off=round(off*.65)
        xx=x+off
        foot=end-lift
        c.limb([(xx,y+4),(xx+step//2,foot-5),(xx+step,foot-1)],col,5 if big else 3)
        c.line([(xx+step-2,foot),(xx+step+3,foot)],c.edge,2)
    ww=17 if big or boar else 14 if wolf else 11 if rat else 13
    height=16 if boar else 15 if big else 7 if rat else 10
    chest=14 if style=="bear" else 7 if wolf else 9
    c.poly([(x-ww,y),(x-ww+3,y-7),(x-6,y-height),(x+8,y-height+1),(x+ww,y-5),
            (x+ww+1,y+4),(x+7,y+chest),(x-10,y+6)],c.base)
    c.poly([(x-ww+2,y),(x-8,y-height+3),(x+8,y-height+2),(x+11,y-8),
            (x+4,y-5),(x-3,y-5)],c.light,False)
    if style=="quills":
        for i in range(7):
            xx=x-16+i*3
            h=14+(i%3)*3
            c.poly([(xx-2,y-3),(xx-6+i%3,y-h),(xx+4,y-8),(xx+3,y-2)],c.light)
    if big:
        for i in range(4):
            c.line([(x-8+i*4,y-9),(x-9+i*4,y-4),(x-11+i*4,y-3)],c.dark)
    if boar:
        for i in range(5):
            c.line([(x-9+i*4,y-9),(x-11+i*4,y-12),(x-7+i*4,y-10)],c.dark,2)
    hx=x+(14+c.action_x if c.x else 1)
    hy=y-1-(1 if c.windup else 0)
    ew=5 if big else 3
    if not c.side:
        c.d.ellipse((hx-8,hy-11,hx-2,hy-3),fill=c.dark,outline=c.edge)
    c.d.ellipse((hx+1,hy-13-(3 if wolf else 0),hx+1+ew*2,hy-4),fill=c.light,outline=c.edge)
    if wolf:
        c.poly([(hx+1,hy-8),(hx+2,hy-18),(hx+9,hy-9)],c.base)
    muzzle=c.x+(9 if rat else 8 if wolf else 7 if boar else 3)
    c.tip=(hx+muzzle+2,hy+1) if c.x else (hx,hy+3)
    end_y=hy+3 if rat else hy-1 if wolf else hy if boar else hy+1
    c.poly([(hx-7,hy-4),(hx-3,hy-9),(hx+5,hy-9),(hx+9,hy-5),
            (hx+muzzle+4,end_y),(hx+muzzle+1,end_y+3),(hx-2,hy+6),(hx-6,hy+3)],c.light)
    if style=="bear":
        for i in range(3):
            c.line([(hx-7+i*3,hy+2),(hx-7+i*3,hy+7),(hx-5+i*3,hy+9)],c.dark)
    if rat and c.front:
        c.line([(hx+muzzle+1,end_y),(hx+muzzle+7,end_y-1)],c.shine)
        c.line([(hx+muzzle+1,end_y+2),(hx+muzzle+7,end_y+3)],c.base)
    if c.front:
        c.eyes(hx-2,hy-4,GOLD if wolf or big else c.edge)
        c.rect((hx+muzzle,end_y,hx+muzzle+3,end_y+2),c.dark)
        if wolf: c.line([(hx+4,hy+3),(hx+9,hy+2),(hx+muzzle+1,end_y+2)],c.dark)
        if boar: c.line([(hx+3,hy+5),(hx+9,hy+4),(hx+11,hy)],BONE,2)
        if c.attack: c.line([(hx+3,hy+4),(hx+6,hy+7),(hx+10,hy+4)],BONE,2)


def ghost(c, style, index):
    x=32+c.x+c.action_x//2
    y=31+c.bob-abs(c.walk)//2-(3 if index>=8 else 0)
    if style=="wisp":
        y+=round(c.flap*.55)
        c.tip=(x+7 if c.x else x,y-4)
        c.poly([(x-12,y+9),(x-15,y+4),(x-13,y-3),(x-10,y-9),(x-7,y-6),(x-5,y-12),
                (x+2,y-17),(x+2,y-11),(x+8,y-14),(x+6,y-6),(x+13,y-3),
                (x+11,y+6),(x+6,y+12),(x-1,y+14)],c.base)
        c.poly([(x-8,y+4),(x-9,y-3),(x-3,y-9),(x-1,y-4),(x+4,y-9),
                (x+8,y-2),(x+7,y+6),(x,y+10)],c.hot,False)
        c.eyes(x-3,y,c.deep)
        for u,v in ((-15,13),(13,2),(17,8),(-16,-9)):
            c.rect((x+u,y+v,x+u+1,y+v+1),c.light)
        return
    c.tip=(x+7 if c.x else x,y-4)
    if style in ("wrap","claw","lantern"):
        humanoid(c,"ghost",{"wrap":"chain","claw":"knife","lantern":"lantern"}[style],index)
        if style=="wrap":
            for yy,u in ((17,1),(21,-3),(24,0),(28,-5),(33,-4),(36,-3),(42,-6),(47,3)):
                c.line([(x-3+u,yy+c.bob),(x+5+u,yy-2+c.bob)],c.light,2)
        if style=="claw" and c.front:
            for t in range(3):
                c.line([(44+t*2,37+c.bob),(47+t*2,40+c.bob)],BONE)
        return
    w=18 if index>=8 else 14
    sweep=c.walk*2
    c.poly([(x-w,y+15),(x-w+1,y+4),(x-11,y-3),(x-9,y-15),(x-2,y-19),(x+5,y-18),
            (x+11,y-11),(x+11,y-1),(x+w,y+7),(x+w-2,y+12),(x+7,y+17),(x+4,y+20),
            (x+sweep,y+16),(x-7+sweep,y+21),(x-8,y+15)],c.base)
    c.poly([(x-12,y+9),(x-8,y-4),(x-2,y-9),(x+3,y-7),(x+4,y+4),
            (x+1,y+8),(x-3,y+14),(x-7,y+11)],c.dark,False)
    c.line([(x-w+2,y+12),(x-w+2,y+6),(x-10,y-3),(x-8,y-14),(x-2,y-18),(x+4,y-17)],c.light,2)
    c.line([(x+8,y+5),(x+14,y+8),(x+11,y+12)],c.shine)
    if c.front:
        c.poly([(x-5,y-7),(x-1,y-14),(x+5,y-13),(x+10,y-7),(x+8,y-3),(x+1,y-1)],c.dark)
        c.eyes(x,y-8,c.hot)
        if style=="mourner":
            c.line([(x-1,y-5),(x+1,y-2),(x+2,y+2)],c.shine)
    if style in ("scythe","bell","crown"):
        weapon(c,{"scythe":"scythe","bell":"bell","crown":"scepter"}[style],x+8,y+(0 if c.attack else 6))
    if style=="crown":
        c.line([(x-8,y-15),(x-10,y-24),(x-5,y-20),(x-1,y-25),(x+4,y-20),
                (x+9,y-23),(x+7,y-15)],GOLD,2)
    if style=="fish":
        for off in (-11,9):
            c.poly([(x+off-2,y+5),(x+off-9,y+1),(x+off-8,y+9),(x+off+1,y+10)],c.light)
    for xx,yy in ((x-10+sweep,y+21),(x+4+sweep,y+22),(x+11,y+17)):
        c.rect((xx,yy,xx+1,yy+1),c.light)


def elemental(c, style, index):
    x=32+c.x//2+c.action_x//2
    y=32+c.bob-(3 if index>=8 else 0)
    c.tip=(x+8 if c.x else x,y-6+c.action_y)
    if style in ("slab","floes","volcano","magma","coal"):
        w=(17 if index>=8 else 13)
        for side in (-1,1):
            hand=x+side*(w+c.walk//2)
            c.poly([(hand-6,y+4),(hand-4,y-2),(hand+3,y-4),(hand+7,y),
                    (hand+8,y+9),(hand+3,y+14),(hand-4,y+11)],c.dark)
            c.line([(hand-4,y+1),(hand-1,y-2),(hand+3,y-3)],c.light,2)
        for off in (-w//2,w//2):
            xx=x+off+c.walk
            c.poly([(xx-6,46),(xx-2,42),(xx+4,42),(xx+8,47),(xx+6,52),(xx-5,52)],c.dark)
            c.line([(xx-4,46),(xx-1,43),(xx+4,43)],c.light)
        c.poly([(x-w,y+3),(x-w+1,y-7),(x-10,y-15),(x-3,y-17),(x+9,y-15),
                (x+w-1,y-7),(x+w,y+4),(x+8,y+12),(x-9,y+11)],c.base)
        c.poly([(x-w+2,y-6),(x-9,y-14),(x-1,y-15),(x+9,y-12),
                (x+4,y-6),(x-5,y-4)],c.light,False)
        c.line([(x-9,y+5),(x-1,y+3),(x+2,y+7),(x+9,y+7)],c.dark,2)
        if style=="floes":
            for u,h in ((-11,-9),(-3,-20),(6,-17),(13,-9)):
                c.poly([(x+u-3,y-10),(x+u,y+h-5),(x+u+5,y+h+2),(x+u+4,y-4)],c.light)
                c.line([(x+u,y+h-4),(x+u-2,y-8)],c.hot)
        elif style in ("volcano","magma","coal"):
            c.line([(x-12,y-8),(x-4,y-6),(x-3,y-1),(x+3,y+2),(x+2,y+9)],c.hot,2)
            c.line([(x+3,y+2),(x+8,y-2),(x+12,y-1)],c.hot)
            if style=="volcano":
                c.poly([(x-9,y-13),(x-6,y-21),(x-2,y-20),(x+1,y-24),(x+7,y-23),
                        (x+9,y-14),(x+4,y-10),(x-4,y-11)],c.hot)
                c.line([(x-3,y-19),(x+1,y-22),(x+3,y-18)],BONE,2)
        c.eyes(x-1,y-4)
    elif style in ("zigzag","orb","spire"):
        phase=2 if c.attack else 0
        c.d.ellipse((x-9,y-11,x+10,y+8),fill=c.dark,outline=c.edge)
        if style=="orb":
            c.d.ellipse((x-7,y-10,x+7,y+5),fill=c.light)
            c.d.arc((x-17,y-13,x+18,y+10),5+phase*25,320+phase*15,fill=c.hot,width=2)
            c.gem(x,y-3)
        elif style=="spire":
            for u,h,w in ((-10,16,5),(0,24,7),(8,13,5)):
                c.poly([(x+u-w,y+4),(x+u-2,y-h),(x+u+3,y-h+3),
                        (x+u+w,y+1),(x+u+2,y+9)],c.light)
                c.line([(x+u-2,y-h+1),(x+u-4,y+2),(x+u+1,y+6)],c.hot,2)
        else:
            c.poly([(x-7,y-20),(x+9,y-23),(x+1,y-10),(x+12,y-13),(x+5,y+1),
                    (x-2,y+7),(x+1,y-2),(x-12,y+1)],c.light)
            c.line([(x-7,y-18),(x+3,y-20),(x-3,y-10),(x+7,y-11),(x+2,y-3)],c.hot,2)
    else:
        # Two solid bands wrapped around a taper give spring water and dust different motion from a ghost.
        face=-3 if c.windup else 3 if c.attack else c.walk
        c.poly([(x-12,y-8),(x-8,y-15),(x+3,y-18),(x+10,y-15),(x+13,y-8),
                (x+4,y-2),(x+11,y+3),(x+8,y+8),(x+2+face,y+12),(x-7+face,y+16),
                (x-5,y+10),(x-12,y+6),(x-6,y),(x-13,y-3)],c.base)
        c.line([(x-10,y-6),(x-1,y-9),(x+10,y-10),(x+8,y-13),(x+1,y-14)],c.light,2)
        c.line([(x-6,y+5),(x+3,y+4),(x+8,y+2),(x+4,y),(x-1,y+1)],c.shine,2)
        if style=="vortex":
            c.line([(x-14,y),(x-19,y-3),(x-17,y-7),(x-11,y-9)],c.light,2)
            c.line([(x+11,y+8),(x+16,y+7),(x+19,y+3),(x+14,y)],c.light,2)
        c.eyes(x-1,y-5,c.deep)
    for u,v in ((-16,-9),(14,8),(4,16)):
        xx=x+u+c.walk
        c.rect((xx,y+v,xx+1,y+v+1),c.light)


def fungus(c, style, index):
    x=32+c.x
    y=30+c.bob-(2 if index>=8 else 0)
    width=(10,13,17,9,6,11,11,14,19,22)[index]
    ycap=y-(12 if style in ("morel","stinkhorn","bark") else 6)
    stem=blend(c.light,BONE,.35)
    c.tip=(x+width-2 if c.x else x,ycap+2)
    for side in (-1,1):
        off=side*(4+(3 if index>=8 else 0))+side*c.walk
        foot=51-(c.near_lift if side==1 else c.far_lift)
        c.limb([(x+side*3,y+13),(x+off,foot-5),(x+off+side,foot)],c.base,5 if index>=8 else 3)
        c.line([(x+off+side-2,foot),(x+off+side+2,foot)],c.dark,2)
        arm=x+side*(width//2+4)+(c.action_x if side==1 else -c.action_x//2)
        wrist=y+10+c.action_y
        c.limb([(x+side*4,y+6),(arm,wrist-5),(arm+side*3,wrist)],c.dark,4)
        c.line([(arm,wrist-5),(arm+side*2,wrist-1)],c.light,2)
    c.poly([(x-7,y),(x-4,y-6),(x+5,y-5),(x+8,y+1),(x+6,y+15),
            (x+2,y+18),(x-5,y+15),(x-8,y+8)],stem)
    c.line([(x-4,y+5),(x-4,y+13),(x-1,y+15)],c.light,2)
    if style=="bark":
        c.poly([(x-10,y+4),(x-11,y-9),(x-8,y-24),(x-5,y-20),(x-1,y-24),(x+3,y-17),
                (x+8,y-22),(x+10,y-12),(x+8,y+6)],c.base)
        c.line([(x-8,y-20),(x-8,y-4),(x-5,y+5),(x-6,y+12)],c.light,2)
        c.line([(x+5,y-17),(x+3,y-9),(x+4,y-4)],c.light)
    else:
        peak=(-7,-6,-5,-13,-15,-10,0,-9,-12,-13)[index]
        c.poly([(x-width,ycap+4),(x-width+1,ycap-1),(x-width//2,ycap+peak//2),
                (x-4,ycap+peak),(x+4,ycap+peak),(x+width//2+1,ycap+peak//2),
                (x+width-1,ycap-1),(x+width+1,ycap+4),(x+6,ycap+8),
                (x-4,ycap+8),(x-width+2,ycap+6)],c.base)
        c.line([(x-width+2,ycap+2),(x-width+3,ycap-1),(x-width//2,ycap+peak//2),
                (x-4,ycap+peak+1),(x+4,ycap+peak+1),(x+width//2,ycap+peak//2)],c.light,2)
        c.line([(x-width+2,ycap+5),(x-4,ycap+7),(x+6,ycap+7),(x+width-1,ycap+4)],c.dark,2)
        spots=[(-5,-3),(3,-2),(-2,1),(7,2),(-10,2)] if width>=10 else [(-1,-9),(1,-3),(-2,1)]
        for i,(u,v) in enumerate(spots):
            if style in ("morel","stinkhorn","cordyceps"):
                c.line([(x+u,ycap+v-3),(x+u-1,ycap+v),(x+u+2,ycap+v+1)],c.dark,2)
            else: c.rect((x+u,ycap+v,x+u+2+(i%2),ycap+v+1),c.hot)
    if style in ("shelf","giant","monarch","cordyceps","puff"):
        for i in range(3 if index>=8 else 2):
            xx=x-13+i*9+(i%2)*13
            yy=y+5+i*5
            c.poly([(xx-5,yy),(xx-3,yy-4),(xx+2,yy-5),(xx+6,yy-2),(xx+6,yy+1),
                    (xx+2,yy+3),(xx-3,yy+3)],c.dark)
            c.line([(xx-4,yy),(xx-2,yy-3),(xx+2,yy-4),(xx+5,yy-2)],c.light)
    if style=="lantern":
        c.gem(x+9,y+3,True)
        c.gem(x-8,y+7)
    if c.front:
        c.eyes(x-4,y+4,c.dark)
        if style=="bark": c.rect((x-1,y+9,x+3,y+10),c.dark)
    if c.attack and style not in ("bark","shelf"):
        for dx,dy in ((-15,-15),(16,-12),(17,-6),(9,-19),(-11,-19)):
            c.rect((x+dx,y+dy,x+dx+1,y+dy+1),c.hot)


def fiend(c, style, index):
    x=32+c.x
    y=32+c.bob
    if style=="eye":
        flier(c,"bat",x,y,.8)
        c.d.ellipse((x-11,y-11,x+13,y+12),fill=c.base,outline=c.edge,width=2)
        c.d.ellipse((x-7,y-9,x+10,y+7),fill=c.light)
        if c.front:
            c.d.ellipse((x-7,y-5,x+11,y+4),fill=c.hot,outline=c.deep)
            c.rect((x+1,y-4,x+4,y+3),c.deep)
            c.rect((x+2,y-4,x+3,y-3),BONE)
        for dx,dy in ((-13,-4),(-10,7),(7,10),(12,-5)):
            c.line([(x+dx,y+dy),(x+dx*1.4,y+dy*1.5)],c.base,2)
        return
    if style in ("imp","spines","duchess"):
        flier(c,"bat",x-4,y-8,1.15 if style=="duchess" else .79)
    tool={
        "imp":"knife","spines":"spear","flame":"staff","chain":"chain",
        "rose":"rose","minotaur":"maul","whip":"whip","cleaver":"cleaver","duchess":"scepter",
    }[style]
    humanoid(c,"demon",tool,index)
    if style=="flame":
        for xx,yy in ((22,19),(31,14),(39,18)):
            c.poly([(xx-2,yy+2+c.bob),(xx,yy-4+c.bob),(xx+1,yy-2+c.bob),
                    (xx+3,yy+2+c.bob),(xx,yy+4+c.bob)],GOLD)
    if style=="spines":
        for i in range(4):
            c.line([(25-i*2,26+i*4+c.bob),(20-i*2,20+i*4+c.bob)],BONE,2)
    if style=="minotaur":
        c.poly([(36,24+c.bob),(42,22+c.bob),(46,24+c.bob),(46,28+c.bob),
                (40,29+c.bob),(36,27+c.bob)],c.light)
        c.line([(42,26+c.bob),(45,26+c.bob)],c.deep,2)
    if style=="duchess":
        c.poly([(21,35+c.bob),(25,28+c.bob),(32,26+c.bob),(40,29+c.bob),
                (40,41+c.bob),(45,52),(36,54),(28,52),(19,53)],c.dark)
        c.line([(25,33+c.bob),(29,42+c.bob),(23,52),(29,52)],c.light,2)
        c.line([(37,31+c.bob),(35,41+c.bob),(40,51)],GOLD,2)
        c.gem(32,36+c.bob,True)


def construct(c, style, index):
    if style=="scarab":
        arachnid(c,style)
        return
    x=32+c.x//2
    y=30+c.bob-(4 if index>=8 else 0)
    if style in ("turret","monolith","coil"):
        c.poly([(x-13,48),(x-9,44),(x+10,44),(x+15,48),(x+13,52),(x-11,52)],c.dark)
        c.line([(x-11,48),(x-6,45),(x+9,45),(x+13,48)],c.light,2)
        if style=="monolith":
            c.poly([(x-10,y+16),(x-10,y-13),(x-4,y-20),(x+7,y-20),(x+10,y-13),
                    (x+10,y+16),(x+3,y+19),(x-6,y+18)],c.base)
            c.line([(x-9,y+14),(x-9,y-12),(x-3,y-19),(x+6,y-19)],c.shine,2)
            c.line([(x,y-15),(x-4,y-4),(x+5,y-1),(x+1,y+8),(x-4,y+11)],c.hot,2)
        elif style=="coil":
            c.limb([(x,y+14),(x,y-12)],c.light,5)
            for k in range(4):
                yy=y-12+k*5
                c.d.ellipse((x-9,yy-4,x+9,yy+3),fill=c.base,outline=c.edge)
                c.d.arc((x-8,yy-3,x+8,yy+2),5,170,fill=c.shine,width=2)
            c.gem(x,y-17,True)
            if c.attack: c.line([(x,y-18),(x+7,y-22),(x+9,y-17),(x+19,y-16)],c.hot,2)
        else:
            c.poly([(x-11,y+8),(x-9,y-1),(x-3,y-7),(x+8,y-7),(x+11,y-2),
                    (x+10,y+9),(x+3,y+14),(x-6,y+13)],c.base)
            c.d.ellipse((x-6,y-4,x+7,y+10),fill=c.dark,outline=c.light)
            x2=x+(14 if c.x else 4)+c.action_x//2
            c.tip=(x2,y-(5 if c.windup else 3))
            if c.front:
                barrel=[(x+2,y+1),(x2,y-(5 if c.windup else 3))]
                c.limb(barrel,METAL,6)
                c.line([(x+2,y-1),(x2,y-(7 if c.windup else 5))],c.shine,2)
                c.rect((x2-1,y-4,x2+2,y-2),c.hot if c.attack else c.deep)
        for dx in (-1,1):
            u=x+dx*9+c.walk
            c.rect((u-3,49,u+3,52),c.edge)
            c.line([(u-2,50),(u+2,50)],c.light)
        return
    wide=14 if index>=8 else 10 if style in ("clay","saw") else 8
    for off,step,color in ((-wide//2,-c.walk,c.dark),(wide//2,c.walk,c.base)):
        xx=x+off+step
        c.limb([(x+off,y+13),(xx,46),(xx,50)],color,5)
        c.rect((xx-3,49,xx+4,52),c.edge)
        c.line([(xx-2,49),(xx+3,49)],c.light)
    for side in (-1,1):
        u=x+side*(wide+5)+(2 if c.attack and side==1 else 0)
        c.limb([(x+side*wide,y+1),(u,y+6),(u,y+15)],c.dark,6)
        c.poly([(u-5,y+6),(u-3,y+3),(u+5,y+5),(u+6,y+14),(u+3,y+17),
                (u-4,y+15)],c.base)
        c.line([(u-4,y+7),(u-2,y+4),(u+4,y+5)],c.light,2)
    roof=y-8
    if style in ("bell","titan"):
        roof=y-16
    c.poly([(x-wide,y+9),(x-wide,y-1),(x-wide+3,roof+2),(x-4,roof),(x+5,roof),
            (x+wide-2,roof+4),(x+wide,y),(x+wide,y+11),(x+6,y+16),(x-6,y+15)],c.base)
    c.line([(x-wide+1,y+6),(x-wide+1,y),(x-wide+4,roof+3),(x-3,roof+1),
            (x+5,roof+1),(x+wide-3,roof+5)],c.light,2)
    c.line([(x-wide+2,y+9),(x-4,y+13),(x+5,y+13),(x+wide-1,y+10)],c.dark,2)
    if style=="bell":
        c.poly([(x-10,y+5),(x-6,y-8),(x-4,y-12),(x+4,y-12),(x+7,y-6),
                (x+10,y+6),(x+12,y+8),(x+9,y+10),(x-9,y+10),(x-12,y+8)],GOLD)
        c.line([(x-9,y+7),(x+10,y+7)],c.light,2)
        c.rect((x-1,y+10,x+2,y+12),c.light)
    elif style=="titan":
        for off in (-8,7):
            u=x+off
            c.d.ellipse((u-6,y-5,u+6,y+7),fill=c.dark,outline=c.edge)
            c.d.arc((u-5,y-4,u+5,y+6),170+c.walk*12,455+c.walk*12,fill=GOLD,width=2)
            c.gem(u,y+1)
        c.rect((x-4,roof-4,x+5,roof+2),c.dark)
        c.eyes(x-3,roof)
    else:
        c.poly([(x-6,roof+1),(x-5,roof-4),(x+4,roof-4),(x+7,roof),(x+4,roof+5),
                (x-5,roof+4)],c.light)
        c.eyes(x-3,roof,c.deep)
        if style=="lantern":
            c.gem(x,y+6,True)
        elif style=="puppet":
            for yy in range(y+1,y+12,3):
                c.line([(x-4,yy),(x+4,yy)],GOLD,2)
        elif style=="saw":
            weapon(c,"saw",x+13,y+6)
        else:
            c.line([(x-6,y),(x-2,y+4),(x-3,y+8),(x+3,y+12)],c.dark,2)
            c.line([(x-2,y+4),(x+4,y+1),(x+6,y+2)],c.light)


def drake(c, style, index):
    x=30+c.x//2
    y=36+c.bob-(5 if index>=8 else 0)
    wide=15 if index>=8 else 13
    winged=style in ("small","wyvern","thunder","dragon")
    if style=="kobold":
        c.limb([(x-3,y),(x-12,y+9),(x-21,y+7),(x-23,y+3)],c.base,4)
        humanoid(c,"reptile","spear",index)
        if c.front:
            xx=x+c.x+6
            c.poly([(xx-3,y-14),(xx+3,y-14),(xx+8,y-12),(xx+8,y-9),(xx+4,y-7),(xx-3,y-9)],c.light)
            c.rect((xx+5,y-12,xx+6,y-11),c.dark)
        return
    if style=="serpent":
        for off in (-8,3,9):
            xx=x+off+c.walk
            c.d.ellipse((xx-12,y+4,xx+12,y+16),fill=c.dark,outline=c.edge)
            c.d.arc((xx-11,y+5,xx+10,y+14),180,340,fill=c.light,width=2)
        c.limb([(x+9,y+6),(x+9,y-1),(x+3,y-8),(x+7,y-13)],c.base,8)
        c.line([(x+9,y+5),(x+8,y-1),(x+2,y-8),(x+6,y-12)],c.light,2)
        c.poly([(x-1,y-12),(x-1,y-22),(x+5,y-19),(x+12,y-23),(x+14,y-13),
                (x+12,y-10),(x+4,y-9)],c.base)
        c.line([(x,y-20),(x+5,y-17),(x+12,y-21),(x+13,y-14)],c.light)
        c.eyes(x+3,y-14)
        return
    c.limb([(x-9,y+2),(x-16,y+8),(x-23,y+7+c.walk),(x-23,y+4+c.walk)],c.base,4)
    c.line([(x-22,y+6+c.walk),(x-17,y+7),(x-11,y+3)],c.light)
    if winged:
        for sign in (1,-1):
            spread=21 if index>=8 else 15
            u=x-5+sign*3
            wave=c.flap
            v=y-8
            span=spread*(.48 if c.side and sign==1 else 1)
            path=[(u,v+9),(u+sign*7,v-6+wave//2),(u+sign*span,v-13+wave),
                  (u+sign*(span-3),v-3+wave),(u+sign*(span-1),v+7+wave),
                  (u+sign*11,v+2+wave),(u+sign*6,v+11)]
            c.poly(path,c.dark if sign==1 else c.base)
            c.line(path[1:3],c.light,2)
            c.line([path[1],path[5],path[6]],c.light)
    if style!="wyvern":
        for off,step,shade,lift in ((-7,c.walk,c.dark,c.near_lift),(10,-c.walk,c.dark,c.far_lift),
                                   (-9,-c.walk,c.base,c.far_lift),(8,c.walk,c.light,c.near_lift)):
            u=x+off
            c.limb([(u,y+5),(u+step//2,46-lift),(u+step,51-lift)],shade,4)
            c.line([(u+step-2,51-lift),(u+step+2,51-lift)],c.dark,2)
    c.poly([(x-wide,y-1),(x-wide+4,y-7),(x+2,y-10),(x+11,y-8),
            (x+wide,y),(x+wide-1,y+7),(x+5,y+10),(x-8,y+8),(x-wide,y+4)],c.base)
    c.poly([(x-wide+2,y),(x-7,y-7),(x+2,y-9),(x+10,y-7),
            (x+5,y-4),(x-5,y-2)],c.light,False)
    for i in range(4):
        xx=x-9+i*4
        yy=y-8+(i%2)
        c.poly([(xx-2,yy+3),(xx-1,yy-3-(i%2)),(xx+4,yy+1),(xx+3,yy+4)],c.light)
    if style=="armor":
        for i in range(3):
            xx=x-9+i*7
            c.poly([(xx-3,y-4),(xx+2,y-7),(xx+6,y-3),(xx+5,y+3),(xx,y+4),(xx-3,y+1)],METAL)
            c.line([(xx-2,y-4),(xx+2,y-6),(xx+5,y-3)],c.shine)
    neck=x+(10 if c.x else 3)
    if style in ("hydra","dragon","thunder"):
        c.limb([(neck,y),(neck-1,y-10),(neck+3,y-16)],c.dark,5)
        if style=="hydra":
            c.poly([(neck-9,y-10),(neck-7,y-17),(neck-2,y-21),(neck+5,y-19),
                    (neck+6,y-14),(neck+1,y-11)],c.light)
            if c.front: c.rect((neck+1,y-17,neck+2,y-16),c.deep)
        y-=5
    head=neck+(c.action_x if c.x else 0)
    snout=(16 if index>=8 else 13) if c.x else 9
    c.poly([(head-6,y-4),(head-4,y-12),(head+3,y-15),(head+8,y-12),
            (head+9,y-9),(head+snout,y-7),(head+snout,y-4),
            (head+snout-2,y-2),(head+5,y+1),(head-4,y)],c.base)
    c.line([(head-4,y-11),(head+3,y-14),(head+7,y-12)],c.light,2)
    if c.front:
        c.line([(head+7,y-6),(head+snout-1,y-6)],c.light)
        c.rect((head+snout-3,y-6,head+snout-2,y-5),c.dark)
    if index>=8:
        c.poly([(head-1,y-12),(head-4,y-21),(head-3,y-23),(head+2,y-17),
                (head+4,y-13)],c.hot)
    if style not in ("small","lizard"):
        c.poly([(head-5,y-9),(head-8,y-14),(head-6,y-19),(head-3,y-15),(head,y-12)],c.light)
    c.tip=(head+snout,y-5) if c.x else (head+3,y-5)
    if c.front:
        c.eyes(head-2,y-9)
        c.line([(head+6,y-3),(head+snout-1,y-4)],c.dark)
        if c.attack: c.line([(head+5,y-2),(head+snout-4,y+1),(head+snout-2,y-1)],BONE,2)


def paint(family, style, index, palette, view, pose):
    c=Cel(palette,view,pose,family,style)
    if family=="oozes":
        ooze(c,style)
    elif family in ("goblins","bones"):
        humanoid(c,"goblin" if family=="goblins" else "bone",style,index)
    elif family=="haunts":
        ghost(c,style,index)
    elif family=="beasts":
        beast(c,style)
    elif family=="elementals":
        elemental(c,style,index)
    elif family=="fiends":
        fiend(c,style,index)
    elif family=="fungi":
        fungus(c,style,index)
    elif family=="constructs":
        construct(c,style,index)
    elif family=="wyrms":
        drake(c,style,index)
    else:
        raise ValueError(f"Unknown family {family}")
    if 30<=pose<=32:
        c.image=defeat(c.image,pose-30,family,view,MARGIN)
    elif 33<=pose<=35:
        # Read as a roar or a braced power-up from the back as well as the front.
        c.image=pixel_rise(c.image, .055*(pose-32), c.action_x, MARGIN)
    return c.image,c.tip


def pixel_rise(image, compression, bend, margin):
    """Bend or compress in pixel rows while holding the creature's ground point."""
    ground=52+margin
    out=Image.new("RGBA",image.size)
    bounds=image.getbbox()
    for y in range(max(0,bounds[1]-6),min(image.height,bounds[3]+4)):
        rise=max(0,ground-y)
        source=round(ground-rise/(1-compression)) if y<ground else y
        if source<0 or source>=image.height:
            continue
        dx=round(bend*(rise/ground)**1.2)
        out.paste(image.crop((0,source,image.width,source+1)),(dx,y))
    return out


def defeat(image, phase, family, view, margin):
    left,top,right,bottom=image.getbbox()
    fallen=image.crop((left,top,right,bottom))
    if family in ("haunts","elementals"):
        fallen=fallen.resize((fallen.width,max(1,round(fallen.height*(.92-.21*phase)))),
                             Image.Resampling.NEAREST)
        pixels=fallen.load()
        for y in range(fallen.height):
            for x in range(fallen.width):
                if pixels[x,y][3] and ((x*7+y*3)%11)<(phase*2+y%3):
                    pixels[x,y]=(0,0,0,0)
        dx=0
    elif family=="oozes":
        fallen=fallen.resize((fallen.width,max(1,round(fallen.height*(.66-.20*phase)))),
                             Image.Resampling.NEAREST)
        dx=0
    else:
        # Rotate a falling body in two readable steps, then settle the silhouette along the floor.
        fallen=fallen.rotate((18,40,70)[phase]*(1 if view in (0,1,4) else -1),
                              expand=True,resample=Image.Resampling.NEAREST)
        fallen=fallen.crop(fallen.getbbox())
        fallen=fallen.resize((fallen.width,max(1,round(fallen.height*(.86-.15*phase)))),
                             Image.Resampling.NEAREST)
        dx=(0,-2,-4)[phase] if view in (0,1,4) else 0
    out=Image.new("RGBA",image.size)
    out.paste(fallen,(32+margin-fallen.width//2+dx,53+margin-fallen.height))
    return out


def fit_cels(cels):
    bounds=[cel.getbbox() for cel,tip in cels]
    cx,gy=32+MARGIN,52+MARGIN
    reach_x=max(max(cx-l,r-cx) for l,t,r,b in bounds)
    reach_y=max(gy-t for l,t,r,b in bounds)
    scale=min(1,30/reach_x,50/reach_y)
    for (cel,tip),(l,t,r,b) in zip(cels,bounds):
        sprite=cel.crop((l,t,r,b))
        if scale<1:
            sprite=sprite.resize((round(sprite.width*scale),round(sprite.height*scale)),Image.Resampling.NEAREST)
        fitted=Image.new("RGBA",(CELL,CELL))
        fitted.paste(sprite,(32+round((l-cx)*scale),52+round((t-gy)*scale)))
        x,y=tip
        yield fitted,(32+round((x-32)*scale),52+round((y-52)*scale))


def crop(atlas,col,row):
    return atlas.crop((col*CELL,row*CELL,(col+1)*CELL,(row+1)*CELL))


def legacy_cels(motion,bows,index,view):
    row=index*5+view
    idle=crop(motion,0,row)
    # Preserve the existing actor art and its 19 locomotion cells. Groundline stays fixed in the new poses.
    locomotion=[crop(motion,col,row) for col in range(19)]
    # A few legacy front views used the same cycle at both speeds.
    if all(walk.tobytes()==run.tobytes() for walk,run in zip(locomotion[1:9],locomotion[9:17])):
        for i,(dip,bend) in enumerate(((.07,-1),(.01,-2),(-.045,-1),(.01,0),
                                      (.07,1),(.01,2),(-.045,1),(.01,0)),9):
            locomotion[i]=pixel_rise(locomotion[i],dip,bend,0)
    for cel in locomotion:
        yield cel,(40,27)
    for skill in (False,True):
        for stage in range(4):
            if index==2:
                source=crop(bows,stage*17,(8*5)+view)
                raw=bows.getpixel((stage*17,45*CELL+8*5+view))
                tip=raw[:2] if raw[3] else (42,29)
                yield source,tip
            else:
                scale,bend=((.04,-3),(.08,-6),(-.06,5),(.01,3))[stage]
                if skill:
                    scale-=.035
                    bend+=(-2,-2,3,1)[stage]
                dx=bend if view in (0,1,4) else 0
                frame=pixel_rise(idle,scale,dx,0)
                yield frame,(max(5,min(59,40+dx)) if view in (0,1,4) else 32,27)
    for dip,bend in ((.06,-3),(.2,-9),(.11,-5)):
        yield pixel_rise(idle,dip,bend if view in (0,1,4) else 0,0),(40,27)
    for phase in range(3):
        yield defeat(idle,phase,"classic",view,0),(40,27)
    for dip,bend in ((.12,-2),(-.09,3),(.035,0)):
        yield pixel_rise(idle,dip,bend if view in (0,1,4) else 0,0),(40,27)


def write_atlas(family,monsters,columns,portraits,offset,make_cels):
    atlas=Image.new("RGBA",(columns*CELL,len(monsters)*5*CELL+1))
    last=atlas.height-1
    for index,_ in enumerate(monsters):
        for view in range(5):
            row=index*5+view
            for col,(cel,tip) in enumerate(make_cels(index,view)):
                atlas.paste(cel,(col*CELL,row*CELL))
                x,y=(max(1,min(CELL-2,n)) for n in tip)
                atlas.putpixel((row*columns+col,last),(x,y,0,255))
                if view==1 and col==0:
                    pi=offset+index
                    portraits.paste(cel,((pi%11)*CELL,(pi//11)*CELL))
    atlas.save(OUT/f"{family}.webp",lossless=True,method=4)


def main():
    source=(ROOT/"js"/"party-monsters.js").read_text(encoding="utf-8-sig")
    families=json.loads(source.split("const families = ",1)[1].split(";"+chr(10),1)[0])
    motion_source=(ROOT/"js"/"party-enemy-motion.js").read_text(encoding="utf-8-sig")
    columns=json.loads(motion_source.split("const clips = ",1)[1].split(";",1)[0])["columns"]
    classic=json.loads(motion_source.split("const classic=",1)[1].split(";",1)[0])
    OUT.mkdir(parents=True,exist_ok=True)
    portraits=Image.new("RGBA",(11*CELL,10*CELL))
    old_motion=Image.open(ARENA/"enemies-motion.webp").convert("RGBA")
    bows=Image.open(ARENA/"bow-motion.webp").convert("RGBA")
    generated=GeneratedEnemies(ARENA)
    write_atlas("classic",classic,columns,portraits,0,lambda i,v:
                generated.archer(v) if classic[i]=="bonebow" else legacy_cels(old_motion,bows,i,v))
    offset=len(classic)
    for family in families:
        monsters=family["enemies"]
        family=family["id"]
        colors=COLORS[family].split()
        assert len(colors)==3*len(monsters),family
        fitted=[]
        def make_cels(index,view):
            if family=="bones":
                return generated.skeleton(index,view)
            if monsters[index][0]=="cave-bat":
                return generated.flying_bat(view)
            if family in generated.families:
                return generated.creature(family,index,view,monsters[index][8])
            if view==0:
                palette=colors[index*3:index*3+3]
                cels=[paint(family,monsters[index][8],index,palette,direction,pose)
                      for direction in range(5) for pose in range(columns)]
                fitted[:]=fit_cels(cels)
            a=view*columns
            return fitted[a:a+columns]
        write_atlas(family,monsters,columns,portraits,offset,make_cels)
        offset+=len(monsters)
    portraits.save(OUT/"portraits.webp",lossless=True,method=4)


if __name__=="__main__":
    main()
