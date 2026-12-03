"""Rasterize the six dungeon rooms and their depth-sorted props at game resolution."""

import json
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "arena" / "rooms"
SIZE = (442, 286)
CELL = 26

# Mortar, two faces, lit face, chipped edge, metal/stone trim, wall face, deep shadow.
PALETTES = {
    "lantern-gate": "322a2c 413634 493c36 504239 665346 887057 55443c 251f24",
    "cistern-walk": "203236 2c4044 30464a 354d4e 4b6764 638477 344f52 172a32",
    "ossuary-vault": "2d2935 3b3540 433a47 48414d 605461 867579 493f4d 221e2b",
    "ember-foundry": "302529 3d3031 433335 4a3838 644a43 8b5e4a 523b3b 271d24",
    "rootbound-crypt": "2a302b 373c33 3d4238 42483b 565e49 748061 40483a 222926",
    "moon-reliquary": "27273b 333449 3a3b50 414258 545770 777c99 424661 1d2032",
}

def colors(spec):
    return ["#" + color for color in spec.split()]

def point(x, y):
    return ((2 * x + 1) * CELL // 2, (2 * y + 1) * CELL // 2)

def polygon(draw, coordinates, color):
    draw.polygon(coordinates, fill=color)

def line(draw, coordinates, color, width=1):
    draw.line(coordinates, fill=color, width=width)

def ashlar(draw, palette, widths, heights):
    mortar, dark, middle, light, edge, *_ = palette
    y = 12
    for row, h in enumerate(heights):
        x = 8 - (row * 17 % 47)
        i = 0
        while x < SIZE[0]:
            w = widths[(i + row * 3) % len(widths)]
            face = (middle, dark, middle, light, middle)[(i * 3 + row * 7) % 5]
            bevel = 2 + (row + i) % 3
            polygon(draw, [(x,y+bevel),(x+bevel,y),(x+w-4,y),(x+w-1,y+3),
                           (x+w-1,y+h-4),(x+w-4,y+h-1),(x+3,y+h-1),(x,y+h-4)], face)
            line(draw, [(x+1,y+bevel),(x+bevel,y+1),(x+w-5,y+1)], edge if (i+row)%3 == 0 else light)
            line(draw, [(x+4,y+h-2),(x+w-5,y+h-2),(x+w-2,y+h-5)], dark)
            # Chipping follows slab edges so the empty ground stays quiet.
            if (i * 5 + row) % 7 == 1:
                u = x + w - 10
                line(draw, [(u+4,y+1),(u,y+5),(u-5,y+5),(u-9,y+10),(u-8,y+13)], mortar)
                line(draw, [(u-6,y+8),(u-9,y+11)], light)
            if (i + row * 4) % 11 == 3:
                line(draw, [(x+7,y+h-4),(x+17,y+h-4),(x+21,y+h-6)], edge)
            x += w + 1
            i += 1
        y += h + 1

def broken_paving(draw, origin, stones, colors):
    ox,oy = origin
    for x,y,w,h,tone in stones:
        l,t = ox+x,oy+y
        r,b = l+w,t+h
        polygon(draw,[(l,t+2),(l+3,t),(r-4,t),(r,t+3),(r-2,b-1),
                      (r-8,b),(l+3,b),(l,b-3)],colors[tone])
        line(draw,[(l+3,t),(r-4,t),(r-1,t+2)],colors[3])

def frame(draw, p):
    base, _, light, _, edge, trim, wall, shade = p
    draw.rectangle((0,0,441,16), fill=shade)
    draw.rectangle((0,6,441,17), fill=wall)
    line(draw, [(0,6),(441,6)], edge, 2)
    line(draw, [(0,18),(441,18)], shade, 2)
    draw.rectangle((0,20,441,24), fill=base)
    line(draw, [(0,20),(441,20)], trim)
    for x in range(12,442,43):
        line(draw, [(x,7),(x,16)], shade)
        line(draw, [(x+1,9),(x+1,15)], edge)
    for x in (3,438):
        line(draw, [(x,20),(x,287)], shade, 6)
    draw.rectangle((0,277,441,285), fill=shade)
    line(draw, [(0,277),(441,277)], base, 3)
    for x in range(3,442,37):
        draw.rectangle((x,277,x+31,280), fill=light)
        line(draw, [(x+3,277),(x+29,277)], edge)

def step_frame(draw, x, y, w, h, corner, color, width=1):
    c = corner
    points = [(x+c,y),(x+w-c,y),(x+w,y+c),(x+w,y+h-c),(x+w-c,y+h),
              (x+c,y+h),(x,y+h-c),(x,y+c),(x+c,y)]
    line(draw, points, color, width)

def doorway(draw, p, x, w, kind):
    _, _, _, _, edge, trim, wall, shade = p
    l, r = x-w//2, x+w//2
    shape = [(l,25),(l,6),(l+8,0),(r-8,0),(r,6),(r,25)]
    polygon(draw, shape, shade)
    line(draw, shape, edge, 3)
    line(draw, [(l-3,23),(l-3,7),(l+5,0)], wall, 4)
    line(draw, [(r+3,23),(r+3,7),(r-5,0)], wall, 4)
    for u in range(l+5,r-3,7):
        line(draw, [(u,3),(u,22)], trim if kind=="gate" else wall, 2)
        line(draw, [(u+2,3),(u+2,22)], shade)
    if kind == "gate":
        for y in (9,18):
            line(draw, [(l+2,y),(r-2,y)], wall, 3)
            line(draw, [(l+2,y),(r-2,y)], edge)
        draw.rectangle((x-3,13,x+3,19), fill=trim)
        draw.rectangle((x,15,x+1,17), fill=shade)

def lights(image, positions, tint):
    overlay = Image.new("RGBA", SIZE)
    draw = ImageDraw.Draw(overlay)
    for x, y in positions:
        for rx, ry, alpha in ((38,34,8),(31,27,14),(24,21,21),(16,14,34),(10,9,49)):
            polygon(draw, [(x-rx,y+2),(x-rx+5,y-ry//2),(x-rx//2,y-ry),
                           (x+rx//2,y-ry),(x+rx-5,y-ry//2),(x+rx,y+2),
                           (x+rx//2,y+ry),(x-rx//2,y+ry)], (*tint,alpha))
    image.alpha_composite(overlay)

def lamp(draw, x, y, warm=True):
    rim, base, outer, amber, tip = colors(
        "62433b 302732 9d5747 d9905d f4d7a0" if warm else
        "46495e 232638 626080 99a3bc d3d9e0")
    polygon(draw, [(x-6,y+1),(x+6,y+1),(x+4,y+5),(x+1,y+6),
                   (x+1,y+10),(x-1,y+10),(x-1,y+6),(x-5,y+5)], base)
    line(draw, [(x-6,y+1),(x+6,y+1)], rim, 2)
    polygon(draw, [(x-4,y),(x-4,y-4),(x-2,y-2),(x-1,y-7),(x+2,y-10),
                   (x+2,y-6),(x+5,y-3),(x+4,y)], outer)
    polygon(draw, [(x-2,y),(x-2,y-3),(x+1,y-7),(x+1,y-4),(x+3,y-2),(x+3,y)], amber)
    line(draw, [(x,y-1),(x+1,y-4),(x+1,y-1)], tip)

def lantern_gate(image, p):
    dr = ImageDraw.Draw(image)
    _, low, _, face, edge, _, _, _ = p
    step_frame(dr, 11,27,420,244,10,edge)
    step_frame(dr, 16,32,410,234,9,low)
    for x in (61,381):
        dr.rectangle((x-12,7,x+12,29),fill=p[7])
        dr.rectangle((x-10,4,x+10,24),fill=p[6])
        line(dr,[(x-10,22),(x-10,5),(x+10,5)],edge,2)
        line(dr,[(x-12,25),(x+12,25)],p[5],2)
    for x,y in ((28,59),(351,67),(22,209),(346,218)):
        broken_paving(dr,(x,y),[(0,0,29,3,1),(20,7,31,3,0),(9,14,13,2,2)],
                      colors("433733 4a3c34 483933 554538"))
    polygon(dr,[(178,118),(198,101),(244,101),(264,118),(264,163),
                (246,181),(195,181),(178,164)],"#453932")
    step_frame(dr, 178,101,86,80,18,low,2)
    step_frame(dr, 181,104,80,74,17,edge)
    for x in (190,252):
        for y in (120,162):
            polygon(dr,[(x-3,y),(x,y-3),(x+3,y),(x,y+3)],edge)
    step_frame(dr, 192,111,58,58,14,low,3)
    step_frame(dr, 193,111,56,56,14,edge)
    step_frame(dr, 198,116,46,46,11,face)
    line(dr, [(221,122),(221,148),(215,148),(215,153),(221,153),(221,158)],edge,2)
    line(dr, [(216,123),(226,123),(229,127),(229,132),(225,135),(217,135),(213,132),
              (213,127),(216,123)],edge,2)
    for x in (42,399):
        for y in (56,235):
            line(dr, [(x-12,y),(x-5,y),(x,y-5),(x+5,y),(x+12,y)], edge)
    doorway(dr,p,221,72,"gate")
    lamps = [(61,22),(381,22),(12,219),(429,219)]
    lights(image, lamps, (225,151,76))
    for x,y in lamps: lamp(dr,x,y)

def cistern_walk(image,p):
    dr = ImageDraw.Draw(image)
    _, low, _, _, edge, trim, _, shade = p
    water, deeper, ripple, reflection = colors("274348 22373d 436561 57786e")
    for x0,x1 in ((6,39),(402,435)):
        dr.rectangle((x0,24,x1,276),fill=deeper)
        dr.rectangle((x0+2,29,x1-2,273),fill=water)
        dr.rectangle((x0+4,34,x1-4,267),fill="#2d4c50")
        for y,offset in ((36,0),(62,6),(89,3),(114,7),(149,1),(181,4),(208,2),(249,6),(268,0)):
            u = x0 + 4 + offset * 2
            line(dr, [(u,y),(u+7,y),(u+9,y-1)],ripple)
            if offset%3 == 0:
                line(dr,[(u+2,y+3),(u+7,y+3)],reflection)
            line(dr,[(x1-10,y+8),(x1-6,y+8)],ripple)
        for u in (x0,x1):
            line(dr,[(u,28),(u,274)],shade,2)
            for y in range(29,276,21):
                line(dr,[(u,y),(u,y+16)],edge)
        for y in (74,201):
            start,end = x0-2,x1+2
            dr.rectangle((start,y,end,y+16),fill=shade)
            for u in range(start,end,7):
                dr.rectangle((u,y+2,min(end,u+5),y+13),fill=low)
                line(dr,[(u,y+2),(u,y+12)],edge)
            line(dr,[(start,y+1),(end,y+1)],edge)
            line(dr,[(start,y+14),(end,y+14)],edge)
    for x in (73,221,369):
        doorway(dr,p,x,42,"drain")
        line(dr,[(x-15,24),(x+15,24)],trim)
    for x in (57,385):
        line(dr,[(x-19,271),(x-13,266),(x+14,266),(x+20,271)],edge)
        line(dr,[(x-13,269),(x+13,269)],low,2)
    pos = [(98,22),(344,22)]
    lights(image,pos,(113,174,167))
    for x,y in pos: lamp(dr,x,y,False)

def ossuary_vault(image,p):
    dr = ImageDraw.Draw(image)
    _, low, _, face, edge, trim, wall, shade = p
    dr.rectangle((166,29,276,273),fill="#38333d")
    for y in range(32,268,21):
        for x in (171,205,239):
            l=x+(3 if (y+1)//21%2==0 else 0)
            polygon(dr,[(l,y+3),(l+17,y),(l+30,y+3),(l+30,y+16),(l+15,y+20),
                        (l,y+16)],"#4b424b" if x!=205 else "#51464c")
            line(dr,[(l+3,y+4),(l+17,y+2),(l+26,y+4)],"#60545b")
            line(dr,[(l+5,y+14),(l+15,y+17),(l+25,y+15)],"#3e363f")
    for x in (163,278):
        line(dr,[(x,28),(x,271)],edge,2)
        for y in range(34,270,16):
            line(dr,[(x-3,y),(x+3,y+2)],trim)
    for x in (106,336):
        for y in (51,97,143,189,235):
            step_frame(dr,x-13,y-8,26,16,3,low,2)
            line(dr,[(x-10,y-5),(x+10,y-5),(x+10,y+2)],edge)
            line(dr,[(x-5,y+1),(x+4,y+1)],low)
            line(dr,[(x-3,y+3),(x+5,y+3)],face)
    for x in (44,87,151,291,355,398):
        polygon(dr,[(x-11,22),(x-11,7),(x-6,2),(x+6,2),(x+11,7),(x+11,22)],shade)
        line(dr,[(x-11,21),(x-11,7),(x-6,2),(x+6,2),(x+11,7),(x+11,21)],wall,2)
        polygon(dr,[(x-4,16),(x-5,13),(x-5,10),(x-3,8),(x+3,8),(x+5,10),
                    (x+5,14),(x+3,16),(x+3,18),(x-2,18),(x-2,16)],trim)
        draw_eyes = [(x-2,13),(x+2,13),(x,16)]
        dr.point(draw_eyes,fill=shade)
        line(dr,[(x-8,21),(x+8,21)],edge)
    for x in (182,221,260):
        step_frame(dr,x-16,251,32,15,5,edge)
        line(dr,[(x-9,257),(x+9,257)],low)
    doorway(dr,p,221,48,"crypt")
    pos = [(23,25),(419,25)]
    lights(image,pos,(222,159,109))
    for x,y in pos: lamp(dr,x,y)

def ember_foundry(image,p):
    dr = ImageDraw.Draw(image)
    _, low, mid, face, edge, trim, wall, shade = p
    polygon(dr,[(106,70),(131,56),(311,56),(336,70),(336,220),
                (311,233),(131,233),(106,220)],"#392e32")
    step_frame(dr,106,56,230,177,15,"#59443f",2)
    for x in (115,177,239,301):
        for y in (74,112,150,188):
            w=55 if x!=301 else 27
            polygon(dr,[(x,y+3),(x+3,y),(x+w,y),(x+w+3,y+4),(x+w+3,y+31),
                        (x+w-1,y+34),(x,y+34)],"#484044" if (x+y)%3 else "#4e4446")
            line(dr,[(x+3,y+1),(x+w,y+1)],"#5e4e49")
            line(dr,[(x+2,y+32),(x+w,y+32)],shade)
            for u,v in ((x+4,y+5),(x+w-2,y+5),(x+4,y+29),(x+w-2,y+29)):
                dr.point((u,v),fill="#846553")
            if (x+y)%4==1: line(dr,[(x+10,y+10),(x+17,y+14),(x+27,y+14)],"#62524c")
    for y in (46,240):
        dr.rectangle((7,y,435,y+8),fill=shade)
        line(dr,[(7,y+1),(435,y+1)],edge)
        line(dr,[(7,y+7),(435,y+7)],wall)
        for x in range(18,436,21):
            line(dr,[(x,y+3),(x+3,y+3),(x+3,y+5)],trim)
            line(dr,[(x+1,y+5),(x+2,y+5)],mid)
    for x in (38,93,349,404):
        dr.rectangle((x-12,3,x+12,22),fill=shade)
        line(dr,[(x-12,22),(x-12,3),(x+12,3),(x+12,22)],edge,2)
        for u in range(x-7,x+8,5): line(dr,[(u,5),(u,20)],wall,2)
    hot, glow, soot = colors("b06a4f df9a66 302127")
    pos = [(221,20),(167,21),(275,21)]
    lights(image,pos,(226,124,69))
    polygon(dr,[(190,25),(190,8),(198,1),(244,1),(252,8),(252,25)],soot)
    line(dr,[(190,24),(190,8),(198,1),(244,1),(252,8),(252,24)],trim,3)
    polygon(dr,[(196,23),(200,18),(204,19),(210,13),(214,16),(219,11),
                (223,16),(227,13),(230,18),(236,17),(244,22),(244,24),(196,24)],hot)
    line(dr,[(202,22),(209,22),(211,19),(215,22),(226,22),(235,20),(241,23)],glow,2)
    for x in (198,209,221,233,244):
        line(dr,[(x,7),(x,23)],shade,2)
    line(dr,[(191,24),(251,24)],edge,3)
    for x,y in pos[1:]: lamp(dr,x,y)
    for x,y in ((42,67),(400,67),(42,220),(400,220)):
        step_frame(dr,x-9,y-4,18,8,2,low)
        line(dr,[(x-6,y-1),(x+6,y-1)],face)

def rootbound_crypt(image,p):
    dr = ImageDraw.Draw(image)
    _, low, _, _, edge, trim, _, shade = p
    rot, bark, bark_light, leaf, moss = colors("292d27 403b32 625649 657753 485e47")
    earth = "#343a31"
    polygon(dr,[(20,51),(63,55),(76,65),(69,85),(100,104),(116,129),
                (149,150),(146,167),(126,173),(115,187),(78,193),(49,209),
                (23,199),(8,190),(8,74)],earth)
    polygon(dr,[(432,105),(406,109),(389,125),(357,128),(325,158),(295,179),
                (299,204),(325,212),(343,235),(372,235),(397,254),(435,257)],earth)
    stone = colors("3d4237 464a3c 41473c 555a49")
    broken_paving(dr,(22,68),[
        (0,0, 30,14,1),(18,16,32,11,0),(3,32,36,16,2),(39,34,29,15,1),
        (22,56,36,8,1),(58,65,21,9,2),(40,76,38,15,0),(64,92,33,12,1),
        (27,97,23,11,2),(6,111,30,11,0),(33,108,22,7,1),(99,83,16,7,2)],stone)
    broken_paving(dr,(307,141),[
        (81,-13,39,12,1),(60,2,28,13,0),(83,10,32,16,2),(39,11,25,9,2),
        (25,25,35,11,1),(64,30,43,14,1),(0,41,29,12,0),(31,49,40,10,2),
        (72,50,23,9,1),(92,61,24,17,2),(38,69,20,10,0),(65,76,39,14,1),
        (74,92,20,9,2),(99,97,21,10,0)],stone)
    doorway(dr,p,221,46,"crypt")
    roots = [
        [(0,0),(42,0),(40,8),(27,15),(33,23),(25,25),(18,20),(13,25),(7,42),(0,49)],
        [(0,97),(5,104),(8,125),(17,137),(16,149),(8,142),(5,149),(0,149)],
        [(0,243),(9,251),(18,247),(22,249),(17,255),(21,261),(54,276),(59,285),(0,285)],
        [(93,2),(101,9),(123,8),(137,15),(148,14),(153,16),(146,20),(132,21),(117,14),
         (107,15),(95,12),(87,3)],
    ]
    for mirrored in (False, True):
        flip = lambda x: 441-x if mirrored else x
        for shape in roots:
            shape = [(flip(x),y+(5 if mirrored and 50<y<170 else 0)) for x,y in shape]
            polygon(dr,shape,bark)
            line(dr,[*shape,shape[0]],rot,2)
            line(dr,[(shape[0]),(shape[1]),(shape[2])],bark_light)
        for x,y in ((14,30),(35,7),(7,78),(14,128),(9,187),(18,254),(41,271),
                    (81,24),(150,31),(176,24),(79,273),(118,270)):
            u = flip(x)
            polygon(dr,[(u-7,y+2),(u-4,y-2),(u,y-2),(u+3,y-4),(u+7,y-3),
                        (u+7,y),(u+3,y+2),(u-1,y+3)],moss)
            line(dr,[(u-2,y),(u+1,y),(u+4,y-2)],leaf)
    for x,y in ((37,254),(42,257),(395,31),(403,30),(18,55),(427,225)):
        line(dr,[(x,y+3),(x,y+6)],trim)
        polygon(dr,[(x-3,y+3),(x-2,y+1),(x,y),(x+2,y+1),(x+3,y+3)],"#a06d59")
    for x,y in ((81,84),(343,185),(79,214),(367,72),(172,244)):
        line(dr,[(x-14,y-9),(x-10,y-4),(x-2,y-4),(x+3,y+3),(x+12,y+5)],shade)
        line(dr,[(x-4,y-3),(x+2,y+4),(x+9,y+5)],low)
    pos = [(180,21),(262,21)]
    lights(image,pos,(183,158,98))
    for x,y in pos: lamp(dr,x,y)

def moon_reliquary(image,p):
    dr = ImageDraw.Draw(image)
    _, low, _, face, edge, trim, _, shade = p
    step_frame(dr,18,30,405,238,15,edge)
    step_frame(dr,22,34,397,230,12,low)
    for x in (46,396):
        for y in (79,135,191,240):
            polygon(dr,[(x,y-8),(x+8,y),(x,y+8),(x-8,y)],low)
            line(dr,[(x-8,y),(x,y-8),(x+8,y),(x,y+8),(x-8,y)],edge)
            dr.point([(x,y),(x,y+1)],fill=trim)
    mosaic = [(154,118),(170,90),(193,78),(249,78),(272,90),(288,118),
              (288,160),(270,189),(248,201),(194,201),(171,189),(154,160)]
    polygon(dr,mosaic,"#38394e")
    line(dr,[*mosaic,mosaic[0]],shade,4)
    line(dr,[*mosaic,mosaic[0]],edge,2)
    for x,y,dx,dy in ((162,139,1,0),(280,139,-1,0),(221,83,0,1),(221,195,0,-1)):
        line(dr,[(x,y),(x+dx*14,y+dy*14)],edge,2)
        dr.point((x+dx*6,y+dy*6),fill=trim)
    step_frame(dr,174,93,94,94,26,low,3)
    step_frame(dr,177,96,88,88,24,edge)
    for x,y in ((221,97),(221,183),(178,140),(264,140)):
        polygon(dr,[(x,y-5),(x+5,y),(x,y+5),(x-5,y)],face)
        dr.point((x,y),fill=trim)
    crescent = [(224,114),(213,117),(204,128),(201,139),(204,150),(212,158),
                (223,162),(235,159),(240,153),(231,153),(222,149),(216,141),
                (215,132),(218,123)]
    polygon(dr,crescent,edge)
    line(dr,crescent[:6],trim)
    for x,y in ((232,127),(239,136),(227,140)):
        dr.point([(x,y-1),(x-1,y),(x,y),(x+1,y),(x,y+1)],fill=trim)
    for x in (98,344):
        doorway(dr,p,x,37,"crypt")
    polygon(dr,[(202,24),(202,10),(211,1),(231,1),(240,10),(240,24)],shade)
    line(dr,[(202,23),(202,10),(211,1),(231,1),(240,10),(240,23)],edge,2)
    polygon(dr,[(221,5),(229,12),(226,18),(221,22),(216,18),(213,12)],edge)
    line(dr,[(217,12),(221,7),(225,12),(221,19)],trim)
    pos = [(49,26),(149,24),(293,24),(393,26)]
    lights(image,pos,(163,167,232))
    for x,y in pos: lamp(dr,x,y,False)

def floor_hazard(draw, x, y, kind):
    def poly(coords,col):
        polygon(draw,[(x+i,y+j) for i,j in coords],col)
    def mark(coords,col,width=1):
        line(draw,[(x+i,y+j) for i,j in coords],col,width)
    if kind == "vent":
        poly([(-12,-8),(-9,-11),(9,-11),(12,-8),(12,8),(9,11),(-9,11),(-12,8)],"#281e26")
        mark([(-11,7),(-11,-7),(-8,-10),(8,-10),(11,-7),(11,7),(8,10),(-8,10),(-11,7)],"#8f5b46")
        for i in (-6,-2,2,6):
            mark([(i,-7),(i,7)],"#ba604b",2)
            mark([(i,-3),(i,3)],"#dc8a57")
        mark([(-9,0),(9,0)],"#3b3031",2)
        return
    dark, pool, rim, bright = colors("264448 396761 61a697 8ecbbb" if kind=="spill" else
                                    "383b2d 566146 8e9c63 bac477")
    poly([(-13,2),(-10,-4),(-6,-5),(-3,-10),(3,-9),(7,-6),(11,-6),(12,-1),(14,3),
          (10,8),(3,9),(-1,11),(-6,8),(-10,8)],dark)
    poly([(-11,2),(-8,-3),(-4,-4),(-2,-8),(3,-7),(6,-4),(9,-4),(10,0),(12,3),
          (9,6),(3,7),(-1,9),(-6,6),(-9,6)],pool)
    mark([(-9,1),(-7,-2),(-4,-2),(-1,-5),(3,-5)],rim)
    mark([(-3,6),(0,6),(2,4),(5,4),(7,2),(10,2)],rim)
    mark([(1,0),(4,0),(6,-1)],bright)
    mark([(-5,3),(-3,3)],bright)

def cover(kind):
    image = Image.new("RGBA", (38,34))
    d = ImageDraw.Draw(image)
    d.ellipse((3,22,35,30), fill=(14,12,20,86))
    if kind=="sluice":
        a,b,c,e,f = colors("25383c 384f52 496463 6b8275 92a197")
        polygon(d,[(6,11),(11,5),(26,5),(32,11),(32,23),(26,28),(12,28),(6,23)],a)
        polygon(d,[(8,12),(13,15),(26,15),(30,12),(30,22),(25,26),(13,26),(8,22)],b)
        polygon(d,[(9,11),(13,7),(25,7),(29,11),(25,15),(13,15)],e)
        polygon(d,[(13,10),(16,9),(22,9),(25,11),(22,13),(16,13)],a)
        line(d,[(10,10),(14,7),(25,7)],f)
        line(d,[(14,15),(14,24),(24,24),(24,15)],c,2)
        line(d,[(9,22),(12,24),(26,24),(29,22)],e)
    elif kind=="coffin":
        a,b,c,e,f = colors("302a39 4e4352 635460 87757b a79998")
        polygon(d,[(3,12),(8,6),(22,6),(34,14),(35,20),(31,25),(27,28),
                   (21,28),(7,21),(3,17)],a)
        polygon(d,[(5,13),(10,8),(21,8),(32,15),(31,19),(25,23),(20,22),(7,16)],e)
        polygon(d,[(8,13),(11,10),(21,10),(29,15),(28,18),(24,20),(20,20),(9,15)],c)
        line(d,[(6,12),(10,8),(21,8),(28,12)],f)
        polygon(d,[(6,17),(20,24),(25,25),(32,21),(31,24),(26,26),(21,26),(6,19)],b)
        line(d,[(14,12),(23,17),(25,17)],f)
        line(d,[(16,15),(19,12)],f)
        line(d,[(8,20),(21,27),(26,27)],e)
    elif kind=="anvil":
        a,b,c,e,f,g = colors("2b252e 54403a 765642 37404b 677786 9aa3a8")
        polygon(d,[(10,16),(27,16),(31,21),(31,26),(26,28),(13,28),(8,25),(8,21)],a)
        polygon(d,[(10,22),(15,24),(25,24),(29,22),(29,25),(26,26),(14,26),(10,25)],b)
        line(d,[(10,21),(14,23),(26,23),(29,21)],c)
        polygon(d,[(3,8),(24,8),(33,12),(35,14),(31,16),(25,16),
                   (22,18),(24,21),(14,21),(16,16),(12,14),(7,14),(3,11)],a)
        polygon(d,[(5,9),(22,9),(31,12),(29,14),(23,14),(19,16),(16,15),(12,12),(6,12)],f)
        line(d,[(5,9),(22,9),(28,11),(30,11)],g)
        line(d,[(15,19),(22,19),(21,17),(22,15),(26,14)],e,2)
    elif kind=="stump":
        a,b,c,e,f,g = colors("282b2a 3c392f 574b3c 76654d 54684b 77835b")
        polygon(d,[(3,25),(9,20),(9,13),(12,9),(11,6),(15,3),(22,3),(25,5),(27,10),
                   (26,15),(30,20),(34,25),(31,28),(25,27),(21,26),(17,29),(11,27),(5,28)],a)
        polygon(d,[(7,25),(12,20),(12,13),(15,9),(13,7),(16,5),(22,5),(25,8),(24,14),
                   (26,19),(29,23),(31,25),(26,25),(22,22),(18,26),(14,25),(11,24)],b)
        polygon(d,[(13,19),(15,11),(15,7),(17,5),(21,5),(24,8),(21,12),(21,18),(18,22),
                   (15,22),(12,24),(9,25)],c)
        line(d,[(15,7),(17,5),(21,5),(23,7),(21,9),(17,9)],e)
        line(d,[(18,11),(16,15),(16,19),(13,22)],e)
        polygon(d,[(12,8),(15,7),(19,8),(21,7),(25,8),(24,11),(21,12),
                   (18,10),(17,13),(14,13),(13,12)],f)
        line(d,[(13,8),(16,8),(18,10),(21,8),(24,9)],g)
    elif kind=="plinth":
        a,b,c,e,f,g = colors("282937 45465a 66677d 85879b aeb0be cfccc8")
        polygon(d,[(7,23),(11,19),(11,12),(8,9),(10,6),(16,4),(20,6),(24,4),(29,7),
                   (28,12),(26,15),(26,20),(31,23),(30,26),(25,29),(12,29),(7,26)],a)
        polygon(d,[(9,23),(13,20),(13,12),(17,10),(24,11),(24,20),(29,23),
                   (28,25),(24,27),(13,27),(9,25)],c)
        polygon(d,[(13,13),(17,12),(19,14),(19,22),(15,24),(13,23)],e)
        line(d,[(21,14),(22,16),(22,22),(25,24)],b,2)
        polygon(d,[(10,8),(15,6),(19,8),(24,6),(27,8),(26,11),(21,13),(17,11),(13,12)],f)
        line(d,[(11,8),(15,6),(19,8),(24,6),(26,8)],g)
        line(d,[(10,23),(14,25),(23,25),(28,23)],f)
    else:
        raise ValueError(f"Unknown cover {kind}")
    return image

ROOMS = {
    "lantern-gate": (lantern_gate, (48,63,43,59,35,51,66), (26,26,25,29,24,25,30,27,25,31)),
    "cistern-walk": (cistern_walk, (39,70,52,43,58,28,67), (25,22,30,24,28,27,24,30,26,32)),
    "ossuary-vault": (ossuary_vault, (64,46,57,35,67,50,41), (32,29,32,22,31,26,30,31,30)),
    "ember-foundry": (ember_foundry, (64,72,57,38,49,67,42), (25,37,25,31,34,25,26,33,28)),
    "rootbound-crypt": (rootbound_crypt, (64,43,77,39,58,33,49), (33,42,28,33,24,36,27,40)),
    "moon-reliquary": (moon_reliquary, (56,43,51,73,34,60,41), (35,28,35,22,33,27,35,31,29)),
}

def main():
    rooms = json.loads((ROOT/"js"/"party-arenas.js").read_text(encoding="utf-8")
                       .split(" = ",1)[1].strip().removesuffix(";"))
    OUT.mkdir(parents=True, exist_ok=True)
    for room in rooms:
        room_id = room["id"]
        p = colors(PALETTES[room_id])
        decorate,widths,heights = ROOMS[room_id]
        image = Image.new("RGBA", SIZE, p[0])
        draw = ImageDraw.Draw(image)
        ashlar(draw,p,widths,heights)
        frame(draw,p)
        decorate(image,p)
        for x,y,kind in room["hazards"]:
            floor_hazard(draw,*point(x,y),kind)
        image.convert("RGB").save(OUT/f"{room_id}.webp",lossless=True)
    kinds = list(dict.fromkeys(kind for room in rooms for _,_,kind in room["cover"]))
    atlas = Image.new("RGBA", (38*len(kinds),34))
    for index,kind in enumerate(kinds):
        atlas.paste(cover(kind), (index*38,0))
    atlas.save(OUT/"cover.webp",lossless=True)

if __name__ == "__main__":
    main()
