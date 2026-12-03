"""Native-pixel projectiles for the arena. Each transparent cell is 16 × 12."""
from pathlib import Path
from PIL import Image, ImageDraw

CELL = (16, 12)
INK = "#241e28"


def make(name):
    image = Image.new("RGBA", CELL)
    d = ImageDraw.Draw(image)
    if name == 'bolt':
        # A short, square-fletched shaft and distinctly broad steel point.
        d.polygon(((1,4),(4,4),(5,5),(10,5),(10,3),(15,6),(10,9),
                   (10,7),(5,7),(4,8),(1,8),(2,6)),fill=INK)
        d.line(((3,6),(10,6)),fill="#a46e45")
        d.line(((2,5),(4,5)),fill="#dca86a")
        d.line(((2,7),(4,7)),fill="#ba774e")
        d.polygon(((10,4),(14,6),(10,8),(11,6)),fill="#a5c1c4")
        d.line(((11,5),(14,6)),fill="#e6f7ed")
        d.point((8,6),fill="#f3bc74")
    elif name == 'ember':
        d.polygon(((2,7),(5,4),(7,4),(9,1),(11,3),(10,4),(14,5),
                   (15,7),(13,9),(7,10),(5,8)),fill="#713744")
        d.polygon(((5,7),(8,5),(10,4),(13,6),(13,8),(9,9)),fill="#e98652")
        d.polygon(((8,7),(11,5),(13,7),(11,8)),fill="#ffe0a0")
    elif name == 'ice':
        d.polygon(((2,7),(5,3),(8,4),(14,5),(15,6),(11,8),(6,9)),fill="#3c506c")
        d.polygon(((4,6),(6,4),(14,6),(8,8),(6,7)),fill="#80bbc8")
        d.polygon(((7,5),(14,6),(10,7),(8,7)),fill="#e5f8eb")
    elif name == 'lightning':
        outline=((3,5),(7,3),(9,3),(8,5),(13,5),(15,6),(10,9),
                 (8,9),(9,7),(5,8))
        d.polygon(outline,fill="#735794")
        d.line(((5,6),(8,4),(7,6),(13,6),(9,8)),fill="#d3b4ed",width=2)
        d.line(((7,6),(12,6)),fill="#fdf2cc")
    elif name == 'arcane':
        d.polygon(((2,6),(6,3),(10,2),(15,6),(10,10),(6,9)),fill="#493459")
        d.polygon(((5,6),(10,3),(13,6),(10,9)),fill="#aa83cd")
        d.polygon(((8,6),(10,4),(12,6),(10,8)),fill="#ead2f1")
    elif name == 'mend':
        d.polygon(((3,7),(6,4),(8,4),(10,2),(12,4),(12,5),(14,7),
                   (11,9),(8,9),(6,10)),fill="#365b57")
        d.polygon(((5,7),(8,6),(10,3),(11,6),(13,7),(10,8),(8,8)),fill="#88c79c")
        d.line(((10,5),(10,8)),fill="#e3f5be")
        d.point((9,7),fill="#e3f5be")
    elif name == 'ward':
        d.polygon(((6,3),(9,2),(14,4),(14,7),(10,10),(7,9),(5,6)),fill="#385769")
        d.polygon(((7,4),(9,3),(13,5),(13,7),(10,9),(7,7)),fill="#83b9c2")
        d.line(((9,4),(12,5),(12,7),(10,8)),fill="#e2f0c9")
    elif name == 'venom':
        d.polygon(((3,7),(6,4),(9,4),(11,3),(14,5),(15,7),(11,9),
                   (6,9)),fill="#404e45")
        d.polygon(((5,7),(8,5),(12,5),(13,7),(11,8),(8,8)),fill="#80ae68")
        d.line(((10,6),(12,6)),fill="#c4de9c")
    return image


def main():
    atlas = Image.new('RGBA',(8*CELL[0],CELL[1]))
    names=('bolt','ember','ice','lightning','arcane','mend','ward','venom')
    for index,name in enumerate(names):
        atlas.paste(make(name),(index*CELL[0],0))
    path=Path(__file__).resolve().parents[1]/'assets'/'arena'/'combat-effects.png'
    atlas.save(path,optimize=True)


if __name__=='__main__':
    main()
