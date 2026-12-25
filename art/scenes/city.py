"""The ground everything stands on, and the streets between."""
from stock import *
X0, X1, Y0, Y1 = -58, 52, -44, 44; D = 8.0
PITS = [(-25.5, -22.5, -26, -22.8), (-25.6, -22.4, 10.3, 13.5), (8.3, 11.1, -17.6, -13.2)]
def slab():
    g = Group('slab', set='ground', imp=1.0); ry = -35.0
    # top, with the openings down into it
    H = PITS + [(29.8, 32.2, -21.6, -19.2)]; xs = sorted({X0, X1, *[v for q in H for v in q[:2]]}); ys = sorted({ry, Y1, *[v for q in H for v in q[2:]]})
    bm = bmesh.new(); vd = {}
    def v(x, y): return vd.setdefault((x, y), None) or vd.__setitem__((x, y), bm.verts.new((x, y, 0))) or vd[(x, y)]
    for a, b in zip(xs, xs[1:]):
        for c, d in zip(ys, ys[1:]):
            if any(q[0] <= a and b <= q[1] and q[2] <= c and d <= q[3] for q in H): continue
            bm.faces.new([v(a, c), v(b, c), v(b, d), v(a, d)])
    g.add(bm, 'pave')
    for (a, b, c, e, m) in ((X0, Y1, X1, Y1, 0), (X0, ry, X0, Y1, 0), (X1, ry, X1, Y1, 0)): pass
    g.box(((X0 + X1) / 2, Y1, -D / 2), (X1 - X0, .1, D), 'strata', 0, off=(0, 0)); g.box((X0, (Y0 + Y1) / 2, -D / 2), (.1, Y1 - Y0, D), 'strata', 0, off=(0, 0)); g.box((X1, (Y0 + Y1) / 2, -D / 2), (.1, Y1 - Y0, D), 'strata', 0, off=(0, 0)); g.box(((X0 + X1) / 2, Y0, -1.4 - (D - 1.4) / 2), (X1 - X0, .1, D - 1.4), 'strata', 0, off=(0, 0))
    g.box(((X0 + X1) / 2, (Y0 + Y1) / 2, -D), (X1 - X0, Y1 - Y0, .1), 'bassd', 0)
    # the river: resin poured into a channel, with a stone edge
    g.box(((X0 + X1) / 2, (ry + Y0) / 2, -1.45), (X1 - X0, ry - Y0, .1), 'water', 0); g.box(((X0 + X1) / 2, ry, -.8), (X1 - X0, .5, 1.75), 'buff', .03)
    for i in range(27): g.box((X0 + 2.1 + i * 4.1, ry, .5), (.16, .16, .9), 'black', .01)
    for z in (.5, .9): g.box(((X0 + X1) / 2, ry, z), (X1 - X0 - 2, .06, .06), 'black', 0)
    g.finish()
TRACK = rounded(-13.5, -30.5, 18.2, 39.2, 5.5, 8)
def streets():
    g = Group('streets', set='ground', imp=1.0); B = lambda x0, y0, x1, y1, m, z=.0, h=.06: g.box(((x0 + x1) / 2, (y0 + y1) / 2, z + h / 2 - .02), (x1 - x0, y1 - y0, h), m, .01)
    B(X0, -28.1, -15.5, -21.9, 'walk', 0, .05) if False else None
    # Locust Walk: brick, from the piers to the square
    for a, b, c, d in ((X0, -25.9, -25.6, -22.1), (-22.4, -25.9, -15.8, -22.1), (-25.6, -26.4, -22.4, -26.0), (-25.6, -22.7, -22.4, -22.1)): B(a, b, c, d, 'walk')
    B(-39.5, -22.1, -34.5, -20.4, 'walk'); B(-41.5, -21.4, -32.5, -20.0, 'pave', 0, .1)
    # roads
    for a, b, c, d in ((-16, -33, -11, 42), (15.4, -33, 20.6, 42), (-11, -33, 15.4, -28), (-11, 36.6, 15.4, 42), (-44, 24.5, -16, 29.5), (-57, 4.4, -16, 7.6)): B(a, b, c, d, 'road')
    q = [(-13.5, -30.5), (18.2, 39.2)]
    for i in range(18): B(-13.62, -26 + i * 3.6, -13.38, -24.4 + i * 3.6, 'cream', .045, .01) if False else None
    # tram rails, sunk
    for s in (-.72, .72): g.add(sweep([(-.05, 0), (.05, 0), (.05, .035), (-.05, .035)], [(p[0], p[1], .045) for p in rounded(-13.5 - s, -30.5 - s, 18.2 + s, 39.2 + s, 5.5 + s, 8)], True), 'steel')
    # the square at the tower's foot
    for i in range(13):
        for j in range(17): x, y = -10 + i * 1.95, -26.5 + j * 2.0; (not (-4.6 < x < 8.6 and -18.8 < y < -5.2)) and (y < 9) and (not (8 < x < 11.4 and -18 < y < -13)) and g.box((x, y, .02), (1.9, 1.95, .06), 'pave', .012, off=(i * .7, j * .9))
    for x, y in ((-8.6, -21), (-8.6, -9), (13.6, -21), (13.6, -6), (-8.6, 4), (13.6, 4)): lamp(g, x, y, .04)
    for x, y, rz in ((-3.6, -21, 0), (4.4, -21, 0), (-8.8, -14, math.pi / 2)): bench(g, x, y, rz, .04)
    for x, y in ((13.6, 14), (13.6, 26), (21.0, 10), (21.0, -10), (-9.6, 26), (-9.6, 32), (24, 41), (38, 41), (-20, 30.4), (-30, 30.4), (-40, 30.4), (-46, 8.2), (-30, 4.0), (-52, 8.2), (-6, -33.6), (8, -33.6), (26, -33.6), (-30, -33.8), (-46, -33.8), (44, -33.6), (43, -20), (43, 0), (43, 20)): lamp(g, x, y, .02, power=60)
    # moored on the river: two skiffs
    for x, y, rz in ((-20, -37.2, .1), (-15.5, -37.8, -.16), (30, -37.4, .05)):
        bm = bmesh.new(); n = 12; A, B_ = [], []
        for i in range(n + 1): t = i / n * 2 - 1; w = .62 * (1 - t * t) ** .6 + .01; A.append((bm.verts.new((t * 2.2, -w, .42 + .16 * t * t)), bm.verts.new((t * 2.2, w, .42 + .16 * t * t)), bm.verts.new((t * 2.0, 0, .02 + .1 * t * t))))
        for a, b in zip(A, A[1:]): bm.faces.new([a[0], b[0], b[2], a[2]]); bm.faces.new([a[2], b[2], b[1], a[1]])
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.05); g.add(bm, 'bassd', T(x, y, -1.42, rz=rz)); [g.box((k, 0, .34), (.24, 1.0, .05), 'bass', .005, X=T(x, y, -1.42, rz=rz)) for k in (-.8, .3)]
    g.finish()
def houses():
    g = Group('houses', set='city', imp=.75); q = random.Random(21); M_ = ['brick', 'brick', 'brickd', 'brick', 'buff', 'plas', 'ochre']
    def row(x, y, rz, n, dx, dy, w=5.2, **k):
        for i in range(n): rowhouse(g, x + dx * i * w, y + dy * i * w, rz, w - .02, k.get('d', 9), q.choice([3, 3, 3, 4]) if 'fl' not in k else k['fl'], q.choice(M_), shop=q.random() < k.get('shop', .2))
    row(-44 + 2.6, 30.8, 0, 6, 1, 0, shop=.3)                                          # north-west, facing the road south
    row(-54.6, 9.6, math.pi / 2 - math.pi / 2, 3, 1, 0, fl=3) if False else None
    row(-47.4, 11, math.pi / 2, 3, 0, 1, d=9)                                           # west of the works, facing it
    row(-47.4, 33, math.pi / 2, 2, 0, 1, d=9)
    row(-7.4, 29.4, 0, 3, 1, 0, d=6.2, shop=.6) if False else None
    row(43.6, -31.0, -math.pi / 2, 14, 0, 1, d=8, shop=.15) if False else None
    for i in range(13): rowhouse(g, 44.2, -29.4 + i * 5.2, -math.pi / 2, 5.18, 7.6, q.choice([3, 3, 4]), q.choice(M_), shop=q.random() < .15)   # east edge, facing the hall
    for i in range(4): rowhouse(g, 23.6 + i * 5.2, -32.2 + 3.6 - .0, math.pi - math.pi, 5.18, 5.2, 2, q.choice(M_), shop=True) if False else None
    for i in range(3): rowhouse(g, -8 + i * 5.2, 35.6, math.pi, 5.18, 6.4, q.choice([3, 4]), q.choice(M_), shop=True)                         # north of the studio, facing the road
    g.finish()
    t = Group('avenue', set='ground', imp=.6, angle=180)
    for x, y, h, s in ((-7.2, -24, 6, 31), (-1, -24.4, 6.6, 32), (6, -24.2, 5.8, 33), (12.6, -24.4, 6.4, 34), (-7.6, -1, 6.2, 35), (13.4, 0, 6.6, 36), (-7.8, 6, 5.6, 37)): tree(t, x, y, h, s, ['sponge', 'spongeo', 'sponge', 'rust'][s % 4])
    for i, (x, y) in enumerate([(-43, 23.2), (-34, 23.2), (-25, 23.2), (43, -24), (42.8, -12), (42.8, 6), (42.8, 14), (42.8, 27), (22.4, 41), (40, 41.4), (-50, 5.6 - 1.8), (-44, -34), (-8, -34), (14, -34), (36, -30), (28, -30), (22.5, -30.5), (-37.2, 3.9), (-24, 3.9)]): tree(t, x, y, 5.4 + (i * 37 % 10) * .2, 60 + i, ['sponge', 'sponge', 'rust', 'spongeo'][i % 4], fine=False)
    t.finish()
def tram():
    """One red car. Modelled along +X, on its own pivot."""
    g = Group('tram', dyn=True, angle=30); L, W = 8.6, 2.3
    g.box((0, 0, .62), (L - .3, W - .16, .36), 'black', .03); g.box((0, 0, 1.24), (L, W, .95), 'red', .1); g.box((0, 0, 1.68), (L + .04, W + .04, .09), 'cream', .02); g.box((0, 0, 3.02), (L + .1, W + .06, .26), 'cream', .1); g.box((0, 0, 3.22), (L * .72, W * .6, .22), 'cream', .06)
    for i in range(9): x = -L / 2 + .06 + i * (L - .12) / 8; [g.box((x, s * (W / 2 - .05), 2.3), (.12, .1, 1.3), 'cream', .01) for s in (-1, 1)]
    for s in (-1, 1): g.box((0, s * (W / 2 - .07), 2.3), (L - .2, .02, 1.16), 'lit', 0); g.box((s * (L / 2 - .05), 0, 2.3), (.02, W - .3, 1.1), 'lit', 0); g.add(sphere(.11, 12, 8), 'bulb', T(s * (L / 2 + .02), 0, 1.3)); [g.box((s * (L / 2 - .04), k, 2.3), (.1, .1, 1.3), 'cream', .01) for k in (-W / 2 + .06, 0, W / 2 - .06)]
    for x in (-2.6, -1.5, 1.5, 2.6): [g.cyl((x, s * .72 - .05, .36), .32, .1, 'steel', seg=18, axis='y') for s in (-1, 1)]
    g.finish()
def ball():
    from b1.dunking import unit
    mat('ballm', files=basketball(), dim=(1, 1), web=1024); g = Group('ball', dyn=True); g.add(unit(sphere(.1195, 48, 28)), 'ballm', uv='keep'); g.finish()
