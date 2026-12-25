import sys; sys.path.insert(0, __file__.rsplit('/', 2)[0])
from kit import *; from mats import common; from props import *
def build():
    world((.004, .003, .003), 1)
    common('blacksteel', 'steel', 'walnut', 'brass', 'rubber')
    mat('panel', 'rosewood_veneer1', color=(.5, .34, .27), sat=.8, rough=.34, coat=.4); mat('felt', 'velour_velvet', color=(.05, .13, .46), sat=0, rough=.96, nor=.4, scale=.22); mat('railpad', 'brown_leather', color=(.32, .22, .17), rough=.38, scale=.45); mat('leatherc', 'brown_leather', color=(.55, .3, .2), rough=.4, scale=.6)
    mat('linep', color='#c9b98f', rough=.6); mat('rug', 'dirty_carpet', color=(.32, .1, .085), scale=.6); mat('floorw', 'herringbone_parquet', color=(.36, .22, .14), rmul=.7, scale=1.2); mat('ceil', 'painted_plaster_wall', color=(.35, .27, .2))
    mat('cardm', files=dict(diff=card_atlas()), dim=(1, 1), rough=.36, web=2048); mat('chipm', files=dict(diff=chip_atlas()), dim=(1, 1), rough=.46, web=2048); mat('opal', color='#fff', emit='#ffcf94', power=7); mat('plaq', color='#b08a4a', rough=.24, metal=1); mat('glassw', color='#e8e4da', rough=.03, alpha=.22); mat('whisky', color='#a4510f', rough=.05, alpha=.75); mat('book1', color='#3a1512', rough=.7); mat('book2', color='#14231c', rough=.7); mat('book3', color='#1a1f33', rough=.7); mat('gilt', color='#a67c3c', metal=1, rough=.35); mat('paint', 'dark_rock', color=(.2, .17, .13), rough=.5, nor=.2); mat('shade', color='#0d1d18', rough=.25); mat('white', color='#e8e6e1', rough=.55); mat('silk', color='#e9c79a', rough=.8, emit='#ffab5c', power=1.5, two=True)
    W = Group('walls', imp=.75); F = Group('floor', imp=.7); Tb = Group('table', imp=2.2); C = Group('chairs', imp=1.25); P = Group('props', imp=2.0); L_ = Group('play', set='play', imp=1.0)
    X0, X1, Y0, Y1, Z = -3.1, 3.1, -3.0, 2.9, 2.95
    F.box((0, 0, -.03), (7, 7, .06), 'floorw', 0, off=(0, 0)); F.add(lathe([(1.95, 0), (1.95, .008), (1.92, .012), (0, .012)], 96), 'rug', uv='box'); F.add(lathe([(1.77, .0125), (1.77, .014), (1.72, .014), (1.72, .0125)], 96), 'linep', uv='keep')
    # raised-and-fielded panels, floor to cornice, on all four sides
    def panels(p0, p1):
        a, b = V((*p0, 0)), V((*p1, 0)); L = (b - a).length; d = (b - a).normalized(); X = M.Translation(a) @ M.Rotation(math.atan2(d.y, d.x), 4, 'Z'); n = round(L / .78); w = L / n
        W.box((L / 2, .06, Z / 2), (L, .06, Z), 'panel', 0, X=X, grain=2)
        for z, h, t in ((.09, .18, .05), (.92, .07, .035), (2.45, .09, .035)): W.box((L / 2, .0, z), (L, .07 + t, h), 'panel', .008, X=X, grain=0)
        W.add(sweep([(0, 0), (.02, .0), (.03, .05), (.07, .09), (.09, .16), (.14, .2), (.14, .24), (0, .24)], [(0, .02, Z - .24), (L, .02, Z - .24)]), 'panel', X, uv='keep')
        for i in range(n + 1): W.box((i * w, .015, Z / 2), (.11, .05, Z), 'panel', .006, X=X, grain=2)
        for i in range(n):
            for z0, z1 in ((.22, .84), (1.0, 2.36)):
                cx = (i + .5) * w; hw = w / 2 - .11; r = [(cx - hw, .03, z0 + .05), (cx + hw, .03, z0 + .05), (cx + hw, .03, z1 - .05), (cx - hw, .03, z1 - .05)]
                W.add(sweep([(0, 0), (0, .02), (.016, .024), (.024, .008), (.03, .0)], r, True, up=(0, -1, 0)), 'panel', X, uv='keep')
                q = .075; W.add(prism([(cx - hw + q, z0 + .05 + q), (cx + hw - q, z0 + .05 + q), (cx + hw - q, z1 - .05 - q), (cx - hw + q, z1 - .05 - q)], .022, .012), 'panel', X @ T(0, .032, 0) @ UP, grain=2)
    panels((X0, Y1), (X1, Y1)); panels((X1, Y1), (X1, Y0)); panels((X1, Y0), (X0, Y0)); panels((X0, Y0), (X0, Y1))
    W.box((0, 0, Z + .05), (7, 7, .1), 'ceil', 0)
    for i in range(-1, 3): W.box((-3.1 + (i + 1) * 1.55 + .78, 0, Z - .06), (.16, 6, .16), 'panel', .01, grain=1)
    for i in range(3): W.box((0, -1.6 + i * 1.6, Z - .06), (6.2, .14, .13), 'panel', .01, grain=0)
    # the brass plaque on the back wall, as in the photograph, with its own small light
    W.box((-1.16, Y1 - .035, 1.72), (.6, .02, .8), 'plaq', .008)
    for i in range(9): W.box((-1.16, Y1 - .047, 2.0 - i * .062), (.36 - .08 * (i % 3 == 2), .003, .012), 'gilt', 0)
    for s in (-1, 1):
        for z in (1.36, 2.08): W.cyl((-1.16 + s * .27, Y1 - .046, z), .008, .006, 'gilt', axis='y', seg=10)
    P.tube([(-1.16, Y1 - .03, 2.2), (-1.16, Y1 - .14, 2.26), (-1.16, Y1 - .19, 2.24)], .008, 'brass', 8, uv='keep'); P.tube([(-1.42, Y1 - .19, 2.23), (-.9, Y1 - .19, 2.23)], .02, 'brass', 12, uv='keep'); light('AREA', (-1.16, Y1 - .19, 2.2), 1.6, '#ffc07a', .46, .03, look=(-1.16, Y1 - .02, 1.7))
    # a painting, a sideboard with a tray, books
    W.add(sweep([(0, 0), (0, .03), (.03, .045), (.05, .03), (.08, .02), (.08, 0)], [(.75, Y1 - .02, 1.3), (1.95, Y1 - .02, 1.3), (1.95, Y1 - .02, 2.05), (.75, Y1 - .02, 2.05)][::-1], True, up=(0, -1, 0)), 'gilt', uv='keep'); W.box((1.35, Y1 - .03, 1.675), (1.2, .012, .75), 'paint', 0)
    P.box((1.35, Y1 - .3, .42), (1.7, .46, .76), 'walnut', .012, grain=0); P.box((1.35, Y1 - .3, .82), (1.78, .5, .035), 'walnut', .01, grain=0)
    for i in range(3): P.box((.78 + i * .57, Y1 - .535, .44), (.54, .014, .64), 'walnut', .008, grain=2); P.cyl((.98 + i * .57 - .0, Y1 - .55, .5), .011, .016, 'brass', axis='y', seg=12)
    P.add(lathe([(0, .838), (.21, .838), (.225, .852), (.22, .855), (.205, .844), (0, .844)], 40), 'brass', T(.85, Y1 - .3, 0), uv='keep')
    P.add(lathe([(0, 0), (.052, 0), (.055, .01), (.055, .11), (.045, .14), (.018, .165), (.016, .2), (.022, .205), (.022, .21)], 24), 'glassw', T(.8, Y1 - .3, .846), uv='keep'); P.add(lathe([(0, .008), (.048, .008), (.05, .085), (0, .085)], 24), 'whisky', T(.8, Y1 - .3, .846), uv='keep'); P.add(sphere(.022, 14, 10), 'glassw', T(.8, Y1 - .3, 1.075), uv='keep')
    for x, y in ((.94, -.36), (.98, -.25)): P.add(lathe([(0, 0), (.036, 0), (.039, .085), (.036, .085), (.033, .012), (0, .012)], 20), 'glassw', T(x, Y1 + y, .846), uv='keep')
    x = 1.55
    for i in range(9): w = random.uniform(.022, .045); h = random.uniform(.19, .26); P.box((x + w / 2, Y1 - .26, .838 + h / 2), (w, .16, h), ('book1', 'book2', 'book3')[i % 3], .003); [P.box((x + w / 2, Y1 - .342, .838 + h * q), (w * .9, .002, .006), 'gilt', 0) for q in (.18, .8)]; x += w + .001
    put(P, model('sofa_02', 9000), T(-2.5, -.2, 0, rz=math.pi / 2 + 0)) if False else None
    # ── the table ──
    poker_table(Tb, T())
    for i in range(7):
        a = math.radians(-90 + 360 * i / 7); 
        if i == 0: continue
        club_chair(C, T(1.28 * math.cos(a), 1.28 * math.sin(a), 0, rz=a - math.pi / 2 + random.uniform(-.14, .14)))
    # a hand part-played: three on the board, two face down by you, others' cards mucked
    z = .7605
    for i, c in enumerate(('Ah', '10s', '7d')): playing_card(L_, T(-.152 + i * .076 + random.gauss(0, .001), .1, z, rz=random.gauss(0, .018)), c)
    playing_card(L_, T(.2, .1, z, rz=.02), 'back')
    for i in range(14): playing_card(L_, T(.2 + random.gauss(0, .0006), .1, z + .0004 * (i + 1), rz=.02 + random.gauss(0, .006)), 'back')
    for a in range(1, 7):
        t = math.radians(-90 + 360 * a / 7); 
        if a in (2, 5): continue
        r = .47; X = T(r * math.cos(t), r * math.sin(t), z, rz=t - math.pi / 2 + random.uniform(-.2, .2)); playing_card(L_, X @ T(-.02, 0, 0, rz=.1), 'back'); playing_card(L_, X @ T(.024, .004, .0005, rz=-.12), 'back')
    # chips: everyone's, uneven; a pot splashed in the middle
    random.seed(8)
    for a in range(0, 7):
        t = math.radians(-90 + 360 * a / 7); X = T(.665 * math.cos(t), .665 * math.sin(t), z, rz=t + math.pi / 2); n = (3, 4, 2, 3, 2, 4, 3)[a]
        for j in range(n): k = (j + a) % 4; stack(P, (j - (n - 1) / 2) * .0425 + (.12 if a % 2 else -.12), -.01 + random.uniform(-.004, .004), 0, [k] * random.choice((4, 7, 9, 12, 16)), 24, X)
    pile(L_, 0, -.06, z, 34, .05, .028)
    P.add(lathe([(0, 0), (.026, 0), (.027, .002), (.027, .006), (.0255, .008), (0, .008)], 32), 'white', T(-.33, -.3, z), uv='keep')
    for a, r in ((1.35, .7), (3.9, .72)):  # two glasses on coasters
        x, y = r * math.cos(a), r * math.sin(a); P.cyl((x, y, z), .047, .004, 'leatherc', bevel=.001); P.add(lathe([(0, .004), (.036, .004), (.039, .088), (.0365, .088), (.034, .014), (0, .014)], 24), 'glassw', T(x, y, z), uv='keep'); P.add(lathe([(0, .015), (.0338, .015), (.0345, .034), (0, .034)], 24), 'whisky', T(x, y, z), uv='keep')
    # the lamp: one wide enamelled shade, low over the felt
    P.add(lathe([(.38, 1.62), (.385, 1.622), (.36, 1.7), (.27, 1.79), (.12, 1.845), (.05, 1.855)], 64), 'shade', uv='keep'); P.add(lathe([(.05, 1.848), (.119, 1.838), (.267, 1.783), (.356, 1.695), (.378, 1.622)], 64), 'white', uv='keep'); P.add(lathe([(.376, 1.618), (.39, 1.618), (.39, 1.63), (.376, 1.63)], 64), 'brass', uv='keep'); P.add(lathe([(.05, 1.85), (.055, 1.86), (.045, 1.9), (.018, 1.92), (.012, 1.95), (0, 1.95)], 24), 'brass', uv='keep'); P.rod((0, 0, 1.94), (0, 0, Z), .008, 'brass', 10); P.add(sphere(.085, 24, 14), 'opal', T(0, 0, 1.71), uv='keep')
    light('SPOT', (0, 0, 1.66), 74, '#ffc587', .11, look=(0, 0, 0), angle=138, blend=.55); light('POINT', (0, 0, 1.6), 9, '#ffc587', .2)
    # two shaded sconces and the picture light: the room's edges, just readable
    for x in (-2.35, .25, 2.55):
        W.cyl((x, Y1 - .05, 1.78), .035, .02, 'brass', axis='y', seg=20); W.add(tube([(x, Y1 - .05, 1.78), (x, Y1 - .14, 1.76), (x, Y1 - .15, 1.84)], .007, 8), 'brass', uv='keep'); W.add(lathe([(.075, 0), (.05, .13)], 28), 'silk', T(x, Y1 - .15, 1.84), uv='keep'); light('POINT', (x, Y1 - .15, 1.89), 5.5, '#ff9f52', .035)
    for s in (-1, 1):
        for y in (-.9, 1.3): light('POINT', (s * (X1 - .15), y, 1.89), 4.5, '#ff9f52', .035); W.add(lathe([(.075, 0), (.05, .13)], 28), 'silk', T(s * (X1 - .15), y, 1.84), uv='keep'); W.add(tube([(s * (X1 - .02), y, 1.76), (s * (X1 - .15), y, 1.76), (s * (X1 - .15), y, 1.84)], .007, 8), 'brass', uv='keep')
    light('AREA', (1.35, Y1 - .4, 2.3), 5, '#ffb070', .9, .06, look=(1.35, Y1, 1.6))
    for g in (W, F, Tb, C, P, L_): g.finish()
    D = Group('mycards', dyn=True); playing_card(D, T(), 'back'); D.finish()
    Ch = Group('chip', dyn=True); chip(Ch, T(), 1, 40); Ch.finish(); K = Group('face', dyn=True); playing_card(K, T(), 'Kd'); K.finish()
    return dict(cams=[((-.55, -1.9, 1.5), (.12, .35, .93), 26), ((0, -.05, 1.57), (0, 0, .76), 20), ((.35, -.62, .93), (-.03, .08, .77), 40)], probe=(0, -.3, 1.25), lm=dict(main=(4096, 40), play=(1024, 64)), exposure=.9)
if __name__ == '__main__': run('poker', build, ROOT + '/out/web/s')
