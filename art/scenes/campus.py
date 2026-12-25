"""Penn: College Hall in green serpentine, the walk in front of it, and the way down."""
from stock import *
def pointed(g, X, w, h, on=None, trim='buff', th=.0):
    """A pointed two-light window: paper behind, stone in front."""
    r = w * .62; P = [(x, z) for x, z in gothic(w, h - r, r, 6)]; pane_ = prism(P, .02); g.add(pane_, 'lit' if (R.random() < .45 if on is None else on) else 'pane', X @ T(0, .2, 0) @ UP)
    O = [(x, z) for x, z in gothic(w + .5, h - r, r + .28, 6)]; O[0] = (O[0][0], -.22); O[-1] = (O[-1][0], -.22)
    g.add(prism(O, .3, .015, [P]), trim, X @ T(0, .2, 0) @ UP)
    g.box((0, .1, (h - r) / 2), (.08, .1, h - r), trim, .01, X=X); g.box((0, .1, h - r), (w, .1, .09), trim, .01, X=X); g.box((0, -.08, -.08), (w + .6, .4, .16), trim, .02, X=X)
def mansard(g, x0, x1, y0, y1, z, h, inset, m='slate', crest=True):
    P = [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]; q = inset; Q = [(x0 + q, y0 + q, z + h), (x1 - q, y0 + q, z + h), (x1 - q, y1 - q, z + h), (x0 + q, y1 - q, z + h)]
    bm = bmesh.new(); a = [bm.verts.new(p) for p in P]; b = [bm.verts.new(p) for p in Q]
    for i in range(4): bm.faces.new([a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]])
    bm.faces.new(b); bm.faces.new(a[::-1]); g.add(bm, m)
    g.add(sweep([(-.14, -.1), (.2, -.1), (.2, .16), (-.14, .16)], Q, True), 'buff'); g.add(sweep([(-.1, -.3), (.42, -.12), (.42, .14), (-.1, .14)], P, True), 'buff')
    if crest:
        n = lambda a, b: max(2, int(math.dist(a, b) / .7))
        for i in range(4):
            a_, b_ = Q[i], Q[(i + 1) % 4]; k = n(a_, b_)
            for j in range(k): t = (j + .5) / k; g.add(cyl(.035, .5, .008, 5), 'black', T(a_[0] + (b_[0] - a_[0]) * t, a_[1] + (b_[1] - a_[1]) * t, z + h + .1))
def block(g, x0, x1, y0, y1, h, cols, zs, ww=1.15, wh=2.4, base=1.3, back=True):
    """A serpentine block with pointed windows to the south, banded in buff stone."""
    w, d = x1 - x0, y1 - y0; g.box(((x0 + x1) / 2, (y0 + y1) / 2, h / 2), (w, d, h), 'serp', .03); g.box(((x0 + x1) / 2, (y0 + y1) / 2, base / 2), (w + .3, d + .3, base), 'buff', .05)
    for z in [base + .1] + [zz - .5 for zz in zs[1:]] + [h - .25]: g.box(((x0 + x1) / 2, (y0 + y1) / 2, z), (w + .16, d + .16, .24), 'buff', .03)
    for z in zs:
        for i in range(cols): pointed(g, T(x0 + (i + .5) * w / cols, y0 - .2, z), ww, wh)
        for i in range(max(1, int(d / 3.4))):
            n = max(1, int(d / 3.4))
            for s in (-1, 1): pointed(g, T(x0 - .2 if s < 0 else x1 + .2, y0 + (i + .5) * d / n, z, rz=-s * math.pi / 2 if s < 0 else math.pi / 2), ww, wh)
def dormer(g, x, y, z, w=1.7, h=2.3):
    X = T(x, y, z); g.add(prism([(-w / 2, 0), (w / 2, 0), (w / 2, h * .6), (0, h * 1.05), (-w / 2, h * .6)], 2.0, .02), 'buff', X @ T(0, 2.0, 0) @ UP); pointed(g, X @ T(0, -.2, .25), .7, 1.35)
    for s in (-1, 1): g.box((s * .5, .9, h * .84), (1.18, 2.3, .09), 'slate', .01, rot=(0, s * .78, 0), X=X)
def chimney(g, x, y, z, h=3.4):
    g.box((x, y, z + h / 2), (1.1, .9, h), 'serp', .03); g.box((x, y, z + h), (1.35, 1.15, .3), 'buff', .04)
    for s in (-.28, .28): g.cyl((x + s, y, z + h + .1), .15, .55, 'brickd', seg=10)
def college():
    g = Group('college', set='campus', imp=1.0); y0 = -13.5
    block(g, -52, -45, y0 - 1.6, y0 + 10.6, 12.6, 3, [2.0, 7.0]); block(g, -29, -22, y0 - 1.6, y0 + 10.6, 12.6, 3, [2.0, 7.0])
    block(g, -45, -41.5, y0, y0 + 9, 11.6, 1, [2.0, 7.0]); block(g, -32.5, -29, y0, y0 + 9, 11.6, 1, [2.0, 7.0])
    block(g, -41.5, -32.5, y0 - 2.8, y0 + 11, 16.2, 3, [6.6, 11.4], wh=2.9)
    mansard(g, -52, -45, y0 - 1.6, y0 + 10.6, 12.6, 4.4, 1.5); mansard(g, -29, -22, y0 - 1.6, y0 + 10.6, 12.6, 4.4, 1.5)
    mansard(g, -45.4, -41, y0, y0 + 9, 11.6, 3.4, 1.4, crest=False); mansard(g, -33, -28.6, y0, y0 + 9, 11.6, 3.4, 1.4, crest=False); mansard(g, -41.5, -32.5, y0 - 2.8, y0 + 11, 16.2, 5.2, 2.1)
    for x in (-48.5, -25.5): dormer(g, x, y0 - 1.9, 12.8)
    for x in (-39.2, -34.8): dormer(g, x, y0 - 3.1, 16.4)
    # the gable over the door, with its rose
    g.add(prism([(-2.1, 0), (2.1, 0), (2.1, 3.6), (0, 6.4), (-2.1, 3.6)], .9, .04), 'serp', T(-37, y0 - 2.5, 14.2) @ UP); g.add(sweep([(-.2, -.12), (.2, -.12), (.2, .18), (-.2, .18)], [(-39.4, y0 - 3.0, 17.5), (-37, y0 - 3.0, 20.7), (-34.6, y0 - 3.0, 17.5)], up=(0, -1, 0)), 'buff')
    g.add(cyl(.95, .06, seg=24), 'lit', T(-37, y0 - 3.42, 17.3) @ M.Rotation(math.pi / 2, 4, 'X'))
    for i in range(6): a = i * math.pi / 3; g.rod((-37, y0 - 3.5, 17.3), (-37 + .95 * math.cos(a), y0 - 3.5, 17.3 + .95 * math.sin(a)), .05, 'buff', 6)
    g.add(tube([(-37 + math.cos(a / 24 * 6.283) * 1.02, y0 - 3.5, 17.3 + 1.02 * math.sin(a / 24 * 6.283)) for a in range(24)], .13, 8, closed=True), 'buff')
    # the porch: three pointed arches on short columns, and the steps
    A = [[(x + dx, z) for x, z in gothic(2.0, 2.6, 1.5, 7)] for dx in (-2.7, 0, 2.7)]
    g.add(prism([(-4.3, -.4), (4.3, -.4), (4.3, 5.3), (-4.3, 5.3)], .7, .03, A), 'serp', T(-37, y0 - 5.4, .9) @ UP); g.box((-37, y0 - 4.6, 6.3), (9.2, 3.8, .34), 'buff', .05)
    for x, z in ((-1.35, 2.6), (1.35, 2.6), (-4.0, 2.6), (4.0, 2.6)): g.add(lathe([(.26, 0), (.26, .2), (.16, .3), (.15, z - .4), (.3, z - .1), (.3, z)], 12), 'buff', T(-37 + x, y0 - 6.25, .9))
    for i in range(3):
        O = [(x + (-2.7, 0, 2.7)[i], z) for x, z in gothic(2.3, 2.6, 1.68, 7)][1:-1]; g.add(sweep([(-.09, -.1), (.09, -.1), (.09, .08), (-.09, .08)], [(-37 + x, y0 - 6.14, .9 + z) for x, z in O], up=(0, -1, 0)), 'buff')
    for i in range(12): g.box((-37 - 4.4 + .8 * i, y0 - 6.35, 6.85), (.12, .12, .75), 'buff', .01)
    g.box((-37, y0 - 6.35, 7.25), (9.2, .22, .14), 'buff', .02)
    for i in range(6): g.box((-37, y0 - 6.5 - .42 * (5 - i) - .1, .075 + .15 * i), (9.6 + (5 - i) * .5, .84 + .0, .15), 'buff', .02)
    g.box((-37, y0 - 3.05, 2.4), (2.1, .3, 3.0), 'bassd', .03); g.box((-37, y0 - 4.4, .8), (8.6, 3.0, .2), 'pave', .01)
    light('POINT', (-37, y0 - 4.6, 4.6), 160, '#ffb768', .2); g.add(sphere(.24, 12, 8), 'bulb', T(-37, y0 - 4.6, 4.6)); g.rod((-37, y0 - 4.6, 4.8), (-37, y0 - 4.6, 6.1), .025, 'black', 6)
    for x, y in ((-47, y0 + 6), (-41.6, y0 + 9), (-32.4, y0 + 9), (-27, y0 + 6)): chimney(g, x, y, 14.6)
    # a lantern on the ridge
    g.box((-37, y0 + 4, 21.9), (2.2, 2.2, 1.6), 'buff', .04); g.add(lathe([(1.3, 0), (1.3, .2), (.9, .5), (.55, 2.2), (.12, 3.8), (0, 5.4)], 8), 'slate', T(-37, y0 + 4, 22.7)); g.add(sphere(.14, 10, 6), 'brass', T(-37, y0 + 4, 28.1))
    for a in range(4): pointed(g, T(-37, y0 + 4, 21.3) @ M.Rotation(a * math.pi / 2, 4, 'Z') @ T(0, -1.32, 0), .9, 1.3, True)
    g.finish()
def gatehouse():
    """Brick piers and an iron overthrow at the head of the walk."""
    g = Group('piers', set='campus'); x = -52
    for s in (-1, 1):
        y = -25 + s * 3.4; g.box((x, y, 1.9), (1.3, 1.3, 3.8), 'brick', .03); g.box((x, y, .3), (1.55, 1.55, .6), 'buff', .05); g.box((x, y, 3.9), (1.6, 1.6, .28), 'buff', .06); g.box((x, y, 2.3), (1.36, 1.36, .16), 'buff', .02); g.add(sphere(.42, 20, 12), 'buff', T(x, y, 4.5))
        g.box((x, y + s * 4.4, 1.0), (.34, 7.6, 2.0), 'brick', .02); g.box((x, y + s * 4.4, 2.08), (.5, 7.6, .16), 'buff', .03)
    O = [(x, -25 + 2.75 * math.cos(math.pi * i / 16), 3.7 + 1.5 * math.sin(math.pi * i / 16)) for i in range(17)]; g.tube(O, .06, 'black', 8); g.tube([(p[0], -25 + (p[1] + 25) * .9, 3.6 + (p[2] - 3.7) * .78) for p in O], .04, 'black', 6)
    for i in range(1, 16): g.rod(O[i], (O[i][0], -25 + (O[i][1] + 25) * .9, 3.6 + (O[i][2] - 3.7) * .78), .02, 'black', 5)
    g.add(lathe([(.12, 0), (.28, .12), (.24, .7), (.3, .76), (0, 1.05)], 6), 'black', T(x, -25, 4.0)); g.add(sphere(.2, 10, 8), 'bulb', T(x, -25, 4.35)); light('POINT', (x, -25, 4.2), 90, '#ffb768', .2); g.rod((x, -25, 5.0), (x, -25, 5.2), .03, 'black', 5)
    g.finish()
def green():
    """The lawn, trees, lamps, benches, and the open grate."""
    g = Group('green', set='campus', imp=.9)
    P = lambda x0, y0, x1, y1: g.box(((x0 + x1) / 2, (y0 + y1) / 2, .05), (x1 - x0, y1 - y0, .14), 'flock', .04)
    P(-57, -21.6, -42.5, -15.6); P(-31.5, -21.6, -17.5, -15.6); P(-57, -32.6, -17.5, -28.4); P(-57, -15.0, -53, 3.5); P(-21, -15.0, -17.5, 3.5)
    W = Group('walktrees', set='campus', imp=.8, angle=180)
    for i, (x, y, h) in enumerate([(-47.5, -18.4, 7.4), (-54.5, -19.4, 6.2), (-29.0, -18.0, 6.9), (-20.2, -19.4, 7.6), (-49.5, -30.4, 6.8), (-41.5, -30.8, 7.8), (-33, -30.2, 6.4), (-27.4, -31, 7.2), (-20.5, -30.6, 6.1), (-55, -31, 7.6), (-55, -8, 7), (-55.2, 0, 6.2), (-19.4, -9, 6.6), (-19.3, 0, 7.2)]): tree(W, x, y, h, i + 1, ['sponge', 'rust', 'sponge', 'spongeo'][i % 4])
    W.finish()
    for x in (-47, -39, -31, -23): lamp(g, x, -21.2, .1)
    for x in (-43, -35, -27): lamp(g, x, -28.8, .1)
    bench(g, -44.5, -21.0, 0, .1); bench(g, -33.6, -21.0, 0, .1); bench(g, -37, -28.9, math.pi, .1)
    # on one of them, a straw boater and a cane
    g.add(lathe([(.21, 0), (.2, .012), (.105, .014), (.102, .1), (.095, .108), (0, .11)], 28), 'paper', T(-33.2, -21.05, .6)); g.add(lathe([(.1055, .02), (.1045, .055)], 28), 'red', T(-33.2, -21.05, .6)); g.tube([(-34.2, -21.25, .12), (-34.12, -21.0, .92), (-34.1, -20.93, 1.0), (-34.09, -20.86, .98), (-34.09, -20.84, .92)], .013, 'bassd', 8)
    # the statue base in front of the door: a bronze figure is somebody else's, so an urn
    g.box((-37, -23.4 + 3.4, .5), (1.5, 1.5, .8), 'buff', .06)
    g.finish()
def tunnel():
    """Under the walk: lagged steam pipes, a cable tray, brick. From the grate at (-22, -24) north to the works."""
    g = Group('tunnel', set='works', imp=.55); x, w, z0, h = -24, 3.0, -5.4, 3.2; ya, yb = -26, 13.4
    # the vault
    A = [(w / 2, 0), (w / 2, h - .9)] + [(w / 2 * math.cos(a / 10 * math.pi), h - .9 + .9 * math.sin(a / 10 * math.pi)) for a in range(1, 10)] + [(-w / 2, h - .9), (-w / 2, 0)]
    def shell(y0, y1, cut=None):
        bm = bmesh.new(); r = [[bm.verts.new((x + p[0], y, z0 + p[1])) for p in A] for y in (y0, y1)]
        for i in range(len(A) - 1): bm.faces.new([r[0][i + 1], r[1][i + 1], r[1][i], r[0][i]])
        g.add(bm, 'brickd')
        for f in g.bm.faces[-0:]: pass
    shell(-22.8, 10.4)
    g.box((x, (ya + yb) / 2, z0 - .1), (w, yb - ya, .2), 'pave', 0)
    # the pit under the grate, and the one under the works
    for (y0, y1, top) in ((-26, -22.8, -.1), (10.4, 13.4, .5)):
        for s in (-1, 1): g.box((x + s * (w / 2 + .1), (y0 + y1) / 2, (z0 + top) / 2), (.2, y1 - y0, top - z0), 'brickd', 0)
        e = y0 - .1 if y0 < 0 else y1 + .1; g.box((x, e, (z0 + top) / 2), (w + .4, .2, top - z0), 'brickd', 0)
        o = y1 if y0 < 0 else y0; g.box((x, o, (z0 + h + top) / 2 - .05), (w, .2, top - z0 - h + .1), 'brickd', 0)
        for i in range(int((top - z0) / .34)): g.rod((x - 1.2 + (0 if y0 < 0 else 2.0), e + (.16 if y0 < 0 else -.16), z0 + .3 + i * .34), (x - .8 + (0 if y0 < 0 else 2.0), e + (.16 if y0 < 0 else -.16), z0 + .3 + i * .34), .025, 'steel', 6)
    for i in range(9):
        y = -21 + i * 3.8; g.add(sweep([(-.12, 0), (.12, 0), (.12, .14), (-.12, .14)], [(x + p[0] * .985, y, z0 + p[1] * .99) for p in A], up=(0, 1, 0)), 'buff')
    for (dx, z, r, m) in ((-1.05, 1.9, .27, 'white'), (-1.05, 1.15, .22, 'white'), (-1.12, .6, .11, 'red')):
        g.tube([(x + dx, y, z0 + z) for y in (-25.6, 13)], r, m, 14)
        for i in range(17): g.add(tube([(x + dx, -25 + i * 2.3, z0 + z), (x + dx, -24.92 + i * 2.3, z0 + z)], r + .025, 14), 'steel')
    for i in range(11):
        y = -24.5 + i * 3.6; g.box((x - 1.05, y, z0 + .75), (.1, .1, 1.5), 'black', .01); g.box((x + 1.15, y, z0 + 1.62), (.62, .06, .05), 'black', .005)
    # the tray, and the fibre in it
    for s in (.86, 1.44): g.box((x + s, (ya + yb) / 2, z0 + 1.7), (.03, yb - ya - .6, .12), 'steel', 0)
    g.box((x + 1.15, (ya + yb) / 2, z0 + 1.65), (.58, yb - ya - .6, .02), 'steel', 0)
    q = random.Random(3)
    for i in range(16):
        bx = x + .92 + (i % 8) * .065; bz = z0 + 1.7 + (i // 8) * .055; P = [(bx + q.uniform(-.03, .03), y, bz + q.uniform(-.008, .012)) for y in np.linspace(-25.4, 12.4, 22)]; P += [(bx, 12.8, bz + .2), (bx, 12.95, bz + 1.0), (bx, 12.95, .7)]
        g.tube(P, .026, 'ochre' if i % 5 else 'cream', 6)
    for i in range(5):
        y = -19 + i * 6.6; g.add(lathe([(.02, 0), (.16, .02), (.17, .1), (.05, .16), (0, .16)], 12), 'black', T(x + .2, y, z0 + h - .2)); g.add(sphere(.1, 10, 8), 'bulb', T(x + .2, y, z0 + h - .27)); light('POINT', (x + .2, y, z0 + h - .4), 55, '#ffbe78', .1)
    g.finish()
    c = Group('hatch', set='campus')  # the grate itself, swung open
    c.add(sweep([(-.18, -.1), (.18, -.1), (.18, .06), (-.18, .06)], [(x - 1.5, -26, .02), (x + 1.5, -26, .02), (x + 1.5, -22.8, .02), (x - 1.5, -22.8, .02)], True), 'black')
    X = T(x + 1.55, -24.4, .06) @ M.Rotation(math.radians(-74), 4, 'Y') @ T(1.5, 0, 0)
    for i in range(14): c.box((-1.4 + i * .215, 0, 0), (.05, 3.0, .1), 'black', 0, X=X)
    for y in (-1.5, -.5, .5, 1.5): c.box((0, y, 0), (2.95, .07, .12), 'black', 0, X=X)
    c.finish()
