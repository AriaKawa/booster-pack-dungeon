"""Hand-posed Reed cels for north and north-east, projected into the arena camera."""
from math import hypot

from PIL import Image, ImageDraw

CELL = 64
INK = "#181722"
HOOD_MAIN = "#777747"
HOOD_LIT = "#a9a364"
CLOTH = "#575438"
CLOTH_DARK = "#35362c"
CUFF = "#795134"
GLOVE = "#b17a51"
HAND_LIT = "#deb38a"
BOW_DARK = "#844f31"
BOW_LIT = "#c4884b"

# Native hood pixels from Reed's run sheet. The polygon leaves out the
# original quiver and shoulder strap so they can follow the new pose.
HOOD_MASKS = (
    ((24,21),(24,17),(28,13),(30,12),(34,12),(37,14),(39,19),
     (38,23),(36,27),(32,29),(27,27),(24,24)),
    ((24,19),(26,14),(29,11),(34,11),(38,12),(41,15),(40,19),
     (38,22),(36,25),(32,29),(27,27),(25,24)),
)

# Points are depth toward the target, lateral distance, height above the belt.
# Draw the two arms separately. When seen directly from behind, the bow arm
# disappears under the hood and the draw elbow is closer to the camera.
KEYFRAMES = (
    ((4, -3, 12), (8, -6, 11), (12, -3, 12), (6, -4, 14), (-3, 5, 11)),
    ((5, -3, 13), (10, -3, 13), (16, -3, 14), (3, -4, 16), (-8, 5, 14)),
    ((6, -3, 14), (12, -3, 14), (19, -3, 15), (0, -4, 17), (-12, 3, 16)),
    ((6, -3, 14), (12, -3, 14), (19, -3, 15), (-6, -4, 18), (-13, 4, 16)),
)


# Up-right uses a left bow arm and a right draw arm. Positive lateral values
# lie on Reed's anatomical right. Once she raises the bow, the string plane
# is toward that side of both the riser and the right edge of her hood.
# Left shoulder, elbow and grip; right shoulder, elbow and string hand.
UP_RIGHT = (
    ((5, -1, 12), (10, 3, 10), (14, 7, 13), (-2, 4, 12), (-4, 10, 12), (10, 9, 15)),
    ((6, -1, 14), (12, 3, 14), (19, 7, 16), (-3, 5, 14), (-8, 11, 14), (7, 9, 18)),
    ((7, -1, 15), (14, 3, 16), (22, 7, 17), (-3, 5, 15), (-12, 13, 17), (4, 9, 19)),
    ((7, -1, 15), (14, 3, 16), (22, 7, 17), (-3, 5, 15), (-14, 14, 17), (-1, 11, 19)),
)


def stitched_arm(brush, points, near=False):
    """Frame the arm as a sleeve at the shoulder, elbow, forearm and wrist."""
    shoulder, elbow, wrist = points
    ax, ay = elbow
    ux, uy = wrist[0]-ax, wrist[1]-ay
    span = max(1, hypot(ux, uy))
    across = (-uy/span, ux/span)

    def along(t, width):
        return (round(ax+ux*t+across[0]*width), round(ay+uy*t+across[1]*width))

    def cluster(coordinates, color):
        brush.polygon([along(t, w) for t, w in coordinates], fill=color)

    dark = "#48472e" if near else "#34382b"
    cloth = "#767348" if near else "#585b3b"
    fold = "#a19a61" if near else "#76774b"

    # A broad shoulder disappears into the cape. The elbow caps the corner
    # where the upper arm and the wristward part of the sleeve meet.
    brush.line((shoulder, elbow), fill=INK, width=7)
    brush.line((shoulder, elbow), fill=dark, width=5)
    brush.line((shoulder, elbow), fill=cloth, width=3)
    cluster(((-.18,-.8),(-.12,-2.2),(.05,-2.7),(.30,-2.5),(.67,-1.65),
             (.91,-1.25),(1.02,-.8),(1.02,.85),(.87,1.2),(.65,1.85),
             (.32,2.35),(.06,2.4),(-.15,1.55),(-.21,.45)), INK)
    cluster(((-.11,-.7),(-.03,-1.65),(.17,-1.6),(.44,-1.3),(.72,-.9),
             (.89,-.55),(.89,.65),(.61,1.05),(.31,1.35),(.06,1.5),
             (-.10,.9)), dark)
    cluster(((-.10,-.65),(-.02,-1.5),(.23,-1.55),(.48,-1.15),(.71,-.72),
             (.63,.10),(.37,.53),(.18,.40),(.09,.95),(-.08,.63)), cloth)
    brush.line((along(.11,-1.02),along(.29,-1.15),along(.47,-.76)), fill=fold)
    brush.point(along(.05,.69), fill=fold)

    # Two rows of leather and a seam delineate the cuff from the fabric.
    cluster(((.73,-1.0),(.87,-.82),(.95,-.72),(.93,.76),(.81,1.05),
             (.73,.89)), "#674734" if near else "#583e32")
    brush.line((along(.78,-.87),along(.78,.66)), fill="#ac8251" if near else "#94704a")


def string_fingers(brush, anchor, released):
    x, y = anchor
    if released:
        brush.polygon(((x-2,y-1),(x-1,y-2),(x+1,y-2),(x+2,y-1),
                       (x+1,y+1),(x-1,y+2),(x-2,y+1)), fill=INK)
        brush.line(((x-1,y),(x+1,y-1)), fill=GLOVE)
        brush.point((x,y-1), fill=HAND_LIT)
        return
    brush.polygon(((x-2,y),(x-1,y-2),(x+1,y-2),(x+2,y-1),(x+1,y),
                   (x+1,y+1),(x-1,y+2),(x-2,y+1)), fill=INK)
    brush.line(((x-1,y+1),(x,y)), fill=GLOVE)
    brush.line(((x,y),(x+1,y-1)), fill=HAND_LIT)


def pose(source, view, offset, phase):
    settling = phase == 4
    phase = min(phase, 3)
    dx, dy = offset
    u, v = ((0, -.55), (.94, 0)) if view == 3 else ((.76, -.40), (.62, .34))

    def project(point):
        depth, side, height = point
        return (round(31+dx+depth*u[0]+side*v[0]),
                round(43+dy+depth*u[1]+side*v[1]-height))

    def outline(poly):
        d.polygon(poly, fill=INK)

    def sleeve(points):
        a, b, c = points
        d.line((a, b, c), fill=INK, width=6, joint="curve")
        d.line((a, b, c), fill=CLOTH, width=4, joint="curve")
        d.line((a, b), fill=HOOD_MAIN, width=2)
        d.line((b, c), fill=CUFF, width=3)
        d.point(b, fill=HOOD_LIT)

    def fingers(pt, index=False):
        x, y = pt
        d.polygon(((x-2,y), (x-1,y-2), (x+1,y-2), (x+2,y), (x+1,y+2), (x-1,y+2)), fill=INK)
        d.line(((x-1,y+1), (x+1,y)), fill=GLOVE, width=2)
        d.point((x,y-1), fill=HAND_LIT)
        if index:
            d.point(pt, fill=HAND_LIT)

    frame = Image.new("RGBA", source.size)
    # Only retain the walk cycle below the hip. The hood, torso, cape and
    # quiver below are drawn in the archer's stance rather than copied from idle.
    frame.paste(source.crop((18, 42, 44, 46)), (18, 42))
    frame.paste(source.crop((13, 46, 52, CELL)), (13, 46))
    d = ImageDraw.Draw(frame)
    shoulder, elbow, grip, nock, draw_elbow = KEYFRAMES[phase]
    if view == 3:
        # The arrow passes over the outboard side of the bow arm in this view.
        sd, ss, sz = shoulder
        ed, es, ez = elbow
        gd, gs, gz = grip
        nd, ns, nz = nock
        rd, rs, rz = draw_elbow
        shoulder = (sd, ss-2, sz-1)
        elbow = (ed, es-4, ez-1)
        grip = (gd, gs-5, gz-1)
        nock = (nd, ns-5, nz-1)
        draw_elbow = (rd, rs+3, rz)
        draw_shoulder = (-5, 4, 13) if phase>=2 else (-3, 3, 12)
    else:
        shoulder, elbow, grip, draw_shoulder, draw_elbow, nock = UP_RIGHT[phase]
    if settling:
        elbow = (elbow[0]-3, elbow[1], elbow[2]-3)
        grip = (grip[0]-6, grip[1], grip[2]-5)
        draw_elbow = (draw_elbow[0]+3, draw_elbow[1], draw_elbow[2]-4)
        nock = (nock[0]+3, nock[1], nock[2]-6)
    gx, gs, gz = grip
    nx, ns, nz = nock

    # Cant the stave to give its edge a small silhouette when the shot points
    # away from camera. Under tension its limbs flex toward the draw hand.
    bend = (0, 1, 3, 0)[phase]
    limb_points = ((gx-5-bend, gs-2, gz+14-bend//2),
                   (gx-3-bend, gs-3, gz+11),
                   (gx+1, gs-2, gz+6),
                   grip,
                   (gx+1, gs+2, gz-6),
                   (gx-2-bend, gs+3, gz-11),
                   (gx-5-bend, gs+4, gz-14+bend//2))
    if view == 4:
        # Both tips sit on the draw-hand side in the rear three-quarter view.
        # Flex moves the limb tips back without letting the string cross the hood.
        limb_points = ((gx-4-bend, gs+1, gz+13-bend//2),
                       (gx-2-bend, gs, gz+10), (gx+1, gs, gz+5), grip,
                       (gx+1, gs, gz-5), (gx-2-bend, gs+1, gz-10),
                       (gx-4-bend, gs+3, gz-13+bend//2))
    stave = tuple(map(project, limb_points))
    grip_px = project(grip)
    nock_px = project(nock)
    # The nock, rest and arrowhead share the same ray. The arrowhead doubles
    # as the arena projectile's launch anchor.
    tip = project((nx+23, ns, nz))
    string = (stave[0], stave[-1]) if phase == 3 else (stave[0], nock_px, stave[-1])
    d.line(string, fill="#b9ad8e")
    d.line(stave, fill=INK, width=3)
    d.line(stave, fill=BOW_DARK, width=2)
    d.line(stave[1:4], fill=BOW_LIT)
    d.line(stave[4:6], fill=BOW_LIT)
    bow_arm = tuple(map(project, (shoulder, elbow, grip)))
    if view == 4:
        stitched_arm(d, bow_arm)
    else:
        sleeve(bow_arm)
    fingers(grip_px)
    if phase != 3:
        d.line((nock_px, tip), fill="#2f241e", width=2)
        d.line((nock_px, tip), fill="#d1b084")
        ax, ay = tip
        d.point((ax,ay), fill="#f1d9a6")
        d.point((ax-(view==4),ay+1), fill="#d5bc92")
        d.point((nock_px[0]+(view==3),nock_px[1]-1), fill="#c7b698")

    # Cloak turns around the spine. Keep the shadow side on the draw shoulder
    # and leave a narrow opening for the bow arm in the direct rear view.
    hw = (7, 7, 6, 6)[phase]
    sx = (0, 0, 1, 1)[phase] if view == 4 else 0
    def body(points):
        return [(x+sx+dx,y+dy) for x,y in points]

    outline(body(((31-hw,29),(31+hw-1,27),(39,33),(37,37),(40,42),
                  (37,46),(33,44),(30,46),(27,43),(22,44),(23,40),(23,33))))
    d.polygon(body(((25,31),(32,29),(36,30),(37,34),(35,38),(38,42),
                    (36,44),(32,42),(29,44),(27,41),(23,42),(25,37))), fill=CLOTH)
    d.polygon(body(((30,30),(35,30),(37,34),(34,36),(34,40),(31,42),
                    (30,39),(27,41),(28,36),(26,34))), fill=HOOD_MAIN)
    d.line(body(((26,31),(28,33),(32,34),(35,32))), fill=HOOD_LIT)
    d.line(body(((26,36),(24,40),(23,41))), fill=CLOTH_DARK)
    d.line(body(((32,39),(35,42),(36,43))), fill=CLOTH_DARK, width=2)
    d.line(body(((29,36),(28,40),(28,41))), fill=HOOD_LIT)

    # Quiver stays with Reed's back. It angles into the turn instead of
    # occupying the space where the string hand passes.
    q = -1 if view == 4 else 1
    qx = (23 if q<0 else 39)+dx
    qy = 18+dy
    shaft = ((qx+q*2,qy-8),(qx-q*1,qy+4))
    d.line(shaft, fill=INK, width=3)
    d.line(shaft, fill="#997348")
    d.line(((qx-q*2,qy-5),(qx-q*3,qy+3)), fill="#b38551", width=2)
    for ex, ey in ((qx+q*2,qy-8),(qx-q*2,qy-5)):
        d.polygon(((ex,ey-1),(ex+q*2,ey+1),(ex+q,ey+4),(ex-q,ey+4)), fill=INK)
        d.line(((ex,ey),(ex,ey+2)), fill="#c28d53")
    d.polygon(((qx-q*3,qy+2),(qx+q*2,qy+4),(qx-q*1,qy+16),(qx-q*5,qy+18)),
              fill=INK)
    d.line(((qx-q*1,qy+4),(qx-q*4,qy+15)), fill="#795238", width=3)
    d.line(((qx-q*1,qy+4),(qx+q,qy+5)), fill="#b38955", width=2)

    draw_arm = tuple(map(project, (draw_shoulder, draw_elbow, nock)))
    if view == 4:
        stitched_arm(d, draw_arm, near=True)
    else:
        sleeve(draw_arm)
        fingers(nock_px, phase!=3)

    # The hood occludes the wrist and part of the shaft in these angles.
    # Reuse Reed's original hood pixels so the draw keeps the same silhouette.
    mask = Image.new("1", source.size)
    ImageDraw.Draw(mask).polygon([(x+dx,y+dy) for x,y in HOOD_MASKS[view-3]], fill=1)
    hood = Image.new("RGBA", source.size)
    hood.paste(source, (0, 0), mask)
    head_turn = (1, -1) if view==4 and phase>=2 else (0, 0)
    frame.alpha_composite(hood, head_turn)
    if view == 4:
        string_fingers(ImageDraw.Draw(frame), nock_px, phase==3)
    elif phase in (2, 3):
        d = ImageDraw.Draw(frame)
        x, y = nock_px
        d.line(((x-1,y+1),(x+1,y+1)), fill=GLOVE)
        d.point((x,y), fill=HAND_LIT)
    return frame, tip
