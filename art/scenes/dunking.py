import sys; sys.path.insert(0, __file__.rsplit('/', 2)[0])
from kit import *; from mats import common; from props import *
def line(g, pts, w, m, z=.0015, closed=False):
    g.add(sweep([(-w / 2, 0), (w / 2, 0)][::-1], [(x, y, z) for x, y in pts], closed) if False else strip(pts, w, z, closed), m, off=(0, 0))
def strip(pts, w, z, closed=False):
    bm = bmesh.new(); P = [V((*p, z)) for p in pts]; n = len(P); L = []
    for i, p in enumerate(P):
        a = P[i - 1] if (i or closed) else p; b = P[(i + 1) % n] if (i < n - 1 or closed) else p; t = (b - a).normalized(); s = V((-t.y, t.x, 0)) * w / 2; L.append((bm.verts.new(p + s), bm.verts.new(p - s)))
    for i in range(n if closed else n - 1): A, B = L[i], L[(i + 1) % n]; bm.faces.new([A[1], B[1], B[0], A[0]])
    return bm
def build():
    world(hdri='kloofendal_48d_partly_cloudy_puresky', strength=.5, rot=1.0)
    common('blacksteel', 'steel', 'rubber', 'white')
    mat('maple', 'laminate_floor_02', color=(1.12, .92, .7), rmul=.42, nor=.35, scale=1.0, res='2k', web=1536); mat('block', files=cmu(), dim=(1.6, 1.6), color=(.9, .9, .88)); mat('blockn', files=cmu(), dim=(1.6, 1.6), color=(.06, .11, .32), rmul=.8)
    mat('navyp', 'laminate_floor_02', color=(.09, .17, .5), rmul=.36, nor=.3); mat('linew', color='#e9e6dd', rough=.22); mat('lineg', color='#b08a3c', rough=.24)
    mat('vinyl', 'brown_leather', color=(.22, .42, 1.25), sat=.0, rough=.42, nor=.35, scale=.5); mat('reddoor', color='#7c1410', rough=.4); mat('truss', color='#c9cac8', rough=.5); mat('deck', 'box_profile_metal_sheet', color=(1.5, 1.5, 1.5), sat=0, rough=.6); mat('glassb', color='#b9ccd0', rough=.18, emit='#a8c4d8', power=.55); mat('hibay', color='#fff', emit='#fff1dc', power=6)
    mat('gridw', color='#4a4d50', rough=.5, metal=.4); mat('ballm', files=basketball(), dim=(1, 1), web=1536); mat('towel', 'terry_cloth', color=(.9, .9, .88)); mat('tape', color='#e2dfd4', rough=.7); mat('oakb', 'oak_wood_planks', color=(1, .8, .55), rough=.4)
    F = Group('floor', imp=1.1); W = Group('walls', imp=.62); R = Group('roof', imp=.4); P = Group('props', imp=1.5); Hp = Group('hoop', imp=2.0)
    X0, X1, Y0, Y1, Z = -11, 10, -19, 3.4, 9.2
    F.add(plane(X1 - X0, Y1 - Y0, 24, 26), 'maple', T((X0 + X1) / 2, (Y0 + Y1) / 2, 0), off=(0, 0), grain=1)
    # the court: a painted key, lines
    by = 1.6
    F.add(plane(4.88, 5.8, 6, 6), 'navyp', T(0, by - 2.9, .0008), off=(0, 0), grain=1)
    F.add(prism(arc_pts(0, by - 5.8, 1.83, math.pi, 2 * math.pi, 40), .0004), 'navyp', T(0, 0, .0004), off=(0, 0))
    bd = [(-9.4, by), (9.4, by)]; line(F, bd, .05, 'linew', .0016); line(F, [(-7.6, by), (-7.6, Y0)], .05, 'linew'); line(F, [(7.6, by), (7.6, Y0)], .05, 'linew')
    line(F, [(-2.44, by), (-2.44, by - 5.8), (2.44, by - 5.8), (2.44, by)], .05, 'linew', .0018)
    line(F, arc_pts(0, by - 5.8, 1.83, math.pi, 2 * math.pi, 48), .05, 'linew', .0019); line(F, arc_pts(0, 0, 1.22, math.pi, 2 * math.pi, 36), .05, 'lineg', .002)
    line(F, [(6.6, by)] + [(6.6, .3)] + arc_pts(0, 0, 6.75, .0, -math.pi, 80)[2:-2] + [(-6.6, .3), (-6.6, by)], .05, 'linew', .0017)
    for s in (-1, 1):
        for k in (1.75, 2.6, 3.45, 4.3): F.box((s * 2.52, by - k, .0012), (.12, .05, .0012), 'linew', 0)
    # end wall: navy block to a rail, white above, a band of high windows; slits of glass block low down
    slits = [(x - .1, x + .1, .35, 1.75) for x in (-9.6, -8.9, -7.4, -6.7, -5.2, -4.5, 4.3, 5.0, 6.5)]
    W.wall(X0, X1, 0, 2.9, Y1, .3, slits, 'blockn'); W.wall(X0, X1, 2.9, Z, Y1 + .0, .3, [(X0 + .4, X1 - .4, 6.5, 8.6)], 'block')
    for a, b, c, d in slits:
        for i in range(7): W.box(((a + b) / 2, Y1 + .12, c + .1 + i * .2), (.19, .1, .19), 'glassb', .012)
    W.tube([(X0, Y1 - .07, 2.95), (X1, Y1 - .07, 2.95)], .03, 'white', 10, uv='keep')
    for i in range(11): W.box((X0 + 1 + i * 2, Y1 - .04, 2.95), (.05, .08, .08), 'white', .006)
    def mullions(ax, a, b, z0, z1, fix):
        n = round((b - a) / .62)
        for i in range(n + 1):
            p = a + (b - a) * i / n; W.box((p, fix, (z0 + z1) / 2) if ax == 'x' else (fix, p, (z0 + z1) / 2), (.05, .1, z1 - z0) if ax == 'x' else (.1, .05, z1 - z0), 'truss', .005)
        for z in (z0, (z0 + z1) / 2 + .2, z1): W.box(((a + b) / 2, fix, z) if ax == 'x' else (fix, (a + b) / 2, z), (b - a, .1, .06) if ax == 'x' else (.1, b - a, .06), 'truss', .005)
    mullions('x', X0 + .4, X1 - .4, 6.5, 8.6, Y1 + .15)
    # sides
    W.wall(Y0, Y1, 0, 2.9, X0, -.3, [], 'blockn', axis='y'); W.wall(Y0, Y1, 2.9, Z, X0, -.3, [(Y0 + .6, Y1 - .8, 6.3, 8.6)], 'block', axis='y'); mullions('y', Y0 + .6, Y1 - .8, 6.3, 8.6, X0 - .15)
    W.wall(Y0, Y1, 0, 2.9, X1, .3, [(-1.6, .5, 0, 2.3)], 'blockn', axis='y'); W.wall(Y0, Y1, 2.9, Z, X1, .3, [], 'block', axis='y'); W.wall(X0, X1, 0, Z, Y0 - .3, .3, [], 'block')
    for y in (-1.07, -.02): W.box((X1 + .1, y, 1.14), (.05, 1.02, 2.26), 'reddoor', .01); W.box((X1 + .06, y + .05, 1.02), (.05, .8, .06), 'steel', .01)
    for y in (-1.65, .55): W.box((X1 + .02, y, 1.16), (.16, .08, 2.34), 'blacksteel', .008)
    W.box((X1 + .02, -.55, 2.34), (.16, 2.28, .08), 'blacksteel', .008)
    # wall pads behind the basket
    for i in range(10): P.box((-2.75 + i * .612, Y1 - .04, 1.05), (.602, .07, 1.85), 'vinyl', .03, uv='box')
    # folded bleachers down the left side
    for k in range(6): W.box((X0 + .55, -9, .2 + k * .36), (.9 - .02 * k, 12.6, .30), 'oakb', .02, grain=1); W.box((X0 + 1.0 - .01 * k, -9, .02 + k * .36), (.03, 12.6, .05), 'gridw', 0)
    # roof: deck, trusses, a duct, high bays
    R.box(((X0 + X1) / 2, (Y0 + Y1) / 2, Z + .1), (X1 - X0 + .6, Y1 - Y0 + .6, .12), 'deck', 0, off=(0, 0))
    for y in (1.0, -3.4, -7.8, -12.2, -16.6):
        for z in (8.95, 7.85): R.box(((X0 + X1) / 2, y, z), (X1 - X0, .12, .1), 'truss', .008)
        n = 14
        for i in range(n):
            a = X0 + (X1 - X0) * i / n; b = X0 + (X1 - X0) * (i + 1) / n; R.rod((a, y, 7.9 if i % 2 else 8.9), (b, y, 8.9 if i % 2 else 7.9), .032, 'truss', 8)
        for x in (-6, -.5, 5): R.rod((x, y, 7.85), (x, y, 7.2), .008, 'blacksteel', 6); R.add(lathe([(.21, 0), (.2, .02), (.11, .2), (.07, .3), (0, .31)], 24), 'truss', T(x, y, 6.92), uv='keep'); R.add(cyl(.19, .012), 'hibay', T(x, y, 6.925)); light('SPOT', (x, y, 6.88), 620, '#ffe9cf', .16, look=(x, y, 0), angle=125, blend=.8)
    R.tube([(7.6, Y0, 7.3), (7.6, Y1, 7.3)], .34, 'truss', 20, uv='keep')
    for i in range(20): R.add(tube([(7.6 + .35 * math.cos(a), Y0 + 1 + i * 1.1, 7.3 + .35 * math.sin(a)) for a in [j * 2 * math.pi / 20 for j in range(20)]], .012, 6, True), 'truss', uv='keep')
    hoop(Hp, T(0, 0, 0), wall=Y1 - .43)
    # what's left out: a rack of balls, a bench with a towel, tape marks climbing the wall
    Xr = T(5.6, 2.35, 0, rz=.08)
    for z in (.32, .78, 1.24):
        for d in (-.1, .1): P.add(tube([(-.8, d, z), (.8, d, z)], .012, 8), 'blacksteel', Xr, uv='keep')
        for i in range(6):
            if (z, i) in ((1.24, 3), (1.24, 4), (.78, 1)): continue
            P.add(unit(sphere(.1195, 36, 20)), 'ballm', Xr @ T(-.64 + i * .255, 0, z + .085, rz=i * 1.3, rx=i * 2.1 + z), uv='keep')
    for x in (-.82, .82):
        for d in (-.14, .14): P.add(tube([(x, d, .1), (x, d, 1.42)], .016, 8), 'blacksteel', Xr, uv='keep')
        P.add(tube([(x, -.14, 1.42), (x, .14, 1.42)], .016, 8), 'blacksteel', Xr, uv='keep')
        for d in (-.14, .14): P.add(cyl(.05, .03, seg=16), 'rubber', Xr @ T(x - .015, d, .05, ry=math.pi / 2), uv='keep')
    Xb = T(-6.2, 2.75, 0); P.box((0, 0, .44), (2.4, .32, .045), 'oakb', .008, X=Xb, grain=0)
    for x in (-.95, .95): P.add(tube([(x, -.14, 0), (x, -.12, .42), (x, .12, .42), (x, .14, 0)], .018, 8), 'blacksteel', Xb, uv='keep')
    bm = bmesh.new(); C = [[bm.verts.new((.35 + i * .055, y, z)) for i in range(8)] for y, z in ((-.2, .2), (-.185, .3), (-.175, .43), (-.16, .474), (-.05, .47), (.06, .473))]
    for A, B in zip(C, C[1:]):
        for i in range(7): bm.faces.new([A[i], A[i + 1], B[i + 1], B[i]])
    for v in bm.verts: v.co.z += random.uniform(-.006, .008); v.co.x += random.uniform(-.006, .006)
    P.add(bm, 'towel', Xb)
    for i, z in enumerate((2.62, 2.7, 2.755, 2.83, 2.88)): P.box((3.62 + .05 * i + random.uniform(-.02, .02), Y1 - .006, z), (.12, .003, .025), 'tape', 0, rot=(0, random.uniform(-.12, .12), 0))
    # late sun through the high windows
    light('SUN', (0, 0, 20), 9.5, '#ffc287', .012, look=(6.5, -3.0, 20 - 5.2))
    for a, s in (((-.5, Y1 + .4, 7.55), (19, 2.0)),): light('AREA', a, 240, '#cfe0ff', s[0], s[1], look=(a[0], a[1] - 4, a[2] - 1.5))
    light('AREA', (X0 - .4, -8, 7.45), 230, '#ffdcb8', 2.1, 19, look=(X0 + 4, -8, 6.2))
    for g in (F, W, R, P, Hp): g.finish()
    B = Group('ball', dyn=True); B.add(unit(sphere(.1195, 64, 36)), 'ballm', uv='keep'); B.finish()
    return dict(cams=[((-2.5, -5.2, .55), (.5, .9, 3.3), 24), ((3.4, -9.5, 1.6), (-1, 2, 2.6), 26), ((0, -.02, 5.6), (0, 0, 0), 35)], probe=(0, -3.5, 2.6), lm=dict(main=(4096, 40)), exposure=.3)
def unit(bm):
    """uvsphere's own 0..1 map"""
    return bm
if __name__ == '__main__': run('dunking', build, ROOT + '/out/web/s')
