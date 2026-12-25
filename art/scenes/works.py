"""Amazon: a building sliced open like a section model, one summer to a floor.
Bottom, 2026: a wall of exactly 5,200 pigeonholes (the routing configurations), with one way in.
Middle, 2025: an exchange, every desk on its own line to one board. Top, 2024: a press that prints titles."""
from stock import *
X0, X1, Y0, Y1 = -41, -17, 8, 20; Z = [.6, 5.9, 11.2, 16.5]
def shell():
    g = Group('works', set='works', imp=.8); w = X1 - X0; cx, cy = (X0 + X1) / 2, (Y0 + Y1) / 2
    for i, z in enumerate(Z):
        t = .5 if i else .9; h = [(-25.6, -22.4, 10.3, 13.5)] if i == 0 else [(X0 + .9, X0 + 4.1, Y1 - 4.2, Y1 - 1.0)] if i < 3 else []
        # floors, with their holes; the cut edge shows the plies
        xs = sorted({X0, X1, *[v for q in h for v in q[:2]]}); ys = sorted({Y0, Y1, *[v for q in h for v in q[2:]]})
        for a, b in zip(xs, xs[1:]):
            for c, d in zip(ys, ys[1:]):
                if any(q[0] <= a and b <= q[1] and q[2] <= c and d <= q[3] for q in h): continue
                g.box(((a + b) / 2, (c + d) / 2, z - .02), (b - a, d - c, .04), 'board' if i < 3 else 'card', 0); g.box(((a + b) / 2, (c + d) / 2, z - .04 - (t - .04) / 2), (b - a, d - c, t - .04), 'plas', 0)
        g.box((cx, Y0 - .02, z - t / 2), (w + .8, .07, t), 'strata', .0, off=(0, i * 1.1)); g.box((cx, Y0 + .1, z + .03), (w, .12, .06), 'brass', .01)
    hs = [[(X1 - 3.4 + .0, 0, 0, 0)], [], []]
    g.box((cx, Y1 + .2, (Z[3] + .0) / 2), (w + .8, .4, Z[3]), 'plas', .02)
    g.box((X0 - .2, cy, Z[3] / 2), (.4, Y1 - Y0, Z[3]), 'plas', .02)
    # the east wall: a hatch upstairs for the belt
    g.wall(Y0, Y1, 0, Z[3], X1, .4, [(13.0, 15.0, Z[2] + .7, Z[2] + 2.9)], 'plas', axis='y')
    for s, x in ((0, X0 - .2), (0, X1 + .2)): g.box((x, Y0 - .02, Z[3] / 2), (.4, .07, Z[3]), 'strata', 0)
    g.box((cx, cy, Z[3] + .35), (w + .8, Y1 - Y0 + .4, .7), 'plas', .04); g.box((cx, Y0 - .24, Z[3] + .35), (w + .8, .07, .7), 'strata', 0)
    for x in (-37, -31, -25): g.box((x, cy + 1, Z[3] + 1.4), (3.2, 5.5, 1.4), 'card', .05); g.box((x, cy + 1, Z[3] + 2.12), (3.5, 5.8, .1), 'steel', .02)
    g.cyl((-20, 17, Z[3] + .6), 1.2, 2.6, 'bassd', seg=20); g.add(lathe([(1.35, 0), (0, .9)], 20), 'slate', T(-20, 17, Z[3] + 3.2))
    # timber columns and beams on every floor
    for z, z1 in zip(Z, Z[1:]):
        for x in (-35, -29, -23): g.box((x, 17.4, (z + z1) / 2 - .25), (.34, .34, z1 - z - .5), 'bass', .02, grain=2); g.box((x, cy, z1 - .72), (.3, Y1 - Y0 - .1, .46), 'bass', .02, grain=1)
        for y in (11, 14.2, 17.4): g.box((cx, y, z1 - .6), (w - .1, .16, .22), 'bass', .01, grain=0)
        g.box((cx, Y1 - .04, z + .12), (w, .06, .24), 'bassd', .01); g.box((X0 + .04, cy, z + .12), (.06, Y1 - Y0, .24), 'bassd', .01)
    # the lift between the floors: an open cage in the corner
    x, y = X0 + 2.5, Y1 - 2.6
    for sx in (-1.6, 1.6):
        for sy in (-1.6, 1.6): g.box((x + sx, y + sy, (Z[0] + Z[3]) / 2 - .3), (.1, .1, Z[3] - Z[0] - .6), 'black', .01)
    for z in np.arange(1.6, Z[3] - .6, 1.5):
        for a, b in (((-1.6, -1.6), (1.6, -1.6)), ((1.6, -1.6), (1.6, 1.6))): g.rod((x + a[0], y + a[1], z), (x + b[0], y + b[1], z), .025, 'black', 5)
    g.finish()
def pendant(g, x, y, z, top, power=90, m='green', r=.42):
    g.rod((x, y, z + .3), (x, y, top), .018, 'black', 5); g.add(lathe([(r, 0), (r * .9, .08), (r * .35, .26), (.07, .34), (0, .34)], 20), m, T(x, y, z)); g.add(lathe([(0, .325), (.06, .325), (r * .33, .25), (r * .88, .07), (r * .98, 0)][::-1][::-1], 20), 'white', T(x, y, z)); g.add(sphere(.1, 10, 8), 'bulb', T(x, y, z + .1))
    light('SPOT', (x, y, z + .06), power * 2.2, '#ffd6a6', .16, look=(x, y, z - 5), angle=150, blend=.9)
def sorting():
    g = Group('sorting', set='works', imp=1.2); z = Z[0]; y = Y1 - .05
    # 104 × 50 pigeonholes, in eight cabinets of thirteen columns; the cards are laid in live
    W, H, x0, z0 = 19.2, 3.9, -36.4 + .2, z + .36; cw, ch = W / 104, H / 50
    g.box((x0 + W / 2, y - .02, z0 + H / 2), (W + .1, .03, H + .1), 'card', 0)
    for i in range(9): g.box((x0 + W * i / 8, y - .28, z0 + H / 2), (.09, .56, H + .22), 'walnut', .01, grain=2)
    for k in (z0 - .05, z0 + H + .05): g.box((x0 + W / 2, y - .28, k), (W + .3, .62, .1), 'walnut', .01, grain=0)
    for i in range(104):
        if i % 13: g.box((x0 + i * cw, y - .2, z0 + H / 2), (.016, .36, H), 'bass', 0)
    for j in range(1, 50): g.box((x0 + W / 2, y - .2, z0 + j * ch), (W, .36, .012), 'bass', 0)
    g.box((x0 + W / 2, y - .3, z + .15), (W + .3, .6, .3), 'walnut', .01)
    # the rail the carriage runs on
    for k in (z + .5, z + 4.55): g.box((x0 + W / 2, y - 1.25, k), (W + .8, .09, .12), 'brass', .01)
    for x in (x0 - .3, x0 + W + .3): g.box((x, y - 1.25, z + 2.4), (.12, .12, 4.3), 'black', .01)
    # the counter, and on it the one way in: a belt, a gauge, a chute for whatever doesn't pass
    g.box((-31, 12.6, z + .45), (8.4, 1.3, .9), 'bassd', .02, grain=0); g.box((-31, 12.6, z + .94), (8.7, 1.5, .08), 'walnut', .015, grain=0)
    for i in range(9): g.box((-34.9 + i * .98, 11.93, z + .45), (.06, .04, .74), 'walnut', .005)
    for s in (-.34, .34): g.box((-31.2, 12.6 + s, z + 1.08), (7.6, .05, .2), 'brass', .005)
    g.box((-31.2, 12.6, z + 1.02), (7.6, .62, .04), 'rubber', .005)
    for x in (-34.9, -27.5): g.cyl((x, 12.25, z + 1.02), .1, .7, 'steel', seg=14, axis='y')
    for s in (-.5, .5): g.box((-30.6, 12.6 + s, z + 1.6), (.5, .09, 1.24), 'black', .015); g.cyl((-30.6, 12.6 + s * 1.12, z + 2.0), .2, .03, 'brass', seg=20, axis='y')
    g.box((-30.6, 12.6, z + 2.2), (.6, 1.2, .16), 'brass', .015); g.tube([(-29.4, 11.9, z + 1.02), (-29.2, 11.6, z + .8), (-29.1, 11.3, z + .42)], .16, 'brass', 10)
    g.box((-29.1, 11.1, z + .22), (.8, .6, .44), 'bass', .01)
    # the old ways in, cut and capped
    q = random.Random(4)
    for i in range(9):
        x = -21.8 + i * .42; L = q.uniform(1.0, 2.2); g.tube([(x, 18.4, Z[1] - .6), (x, 18.2, Z[1] - 1.0), (x, 17.9, Z[1] - .7 - L)], .085, 'steel', 10); g.cyl((x, 17.9, Z[1] - .78 - L), .12, .13, 'red', seg=12)
    for x in (-37, -32.5, -28, -20.6): pendant(g, x, 14.4, z + 3.2, Z[1] - .6)
    for i in range(4): light('AREA', (x0 + 2.4 + i * 4.8, y - 2.3, z + 4.7), 150, '#ffdcb4', 4.4, .3, look=(x0 + 2.4 + i * 4.8, y, z + 1.8)); g.box((x0 + 2.4 + i * 4.8, y - 2.35, z + 4.8), (4.5, .24, .12), 'black', .01)
    for k in range(3): g.box((-38.8, 10 + k * .9, z + .4), (1.2, .7, .8), 'bass', .02); g.box((-38.8, 10 + k * .9, z + .82), (1.26, .76, .06), 'bassd', .01)
    g.finish()
def phone(g, X):
    g.box((0, 0, .05), (.2, .2, .09), 'black', .02, X=X); g.cyl(tuple(X @ V((0, -.03, .09))), .06, .02, 'brass', seg=14); g.tube([tuple(X @ V(p)) for p in ((-.13, .03, .15), (-.1, .03, .18), (.1, .03, .18), (.13, .03, .15))], .025, 'black', 6)
def exchange():
    g = Group('exchange', set='works', imp=1.1); z = Z[1]; q = random.Random(8)
    # the board: a lamp for every line, on a panel of dark cloth
    g.box((-28, Y1 - .14, z + 2.5), (17.4, .24, 3.5), 'bassd', .03, grain=0); g.box((-28, Y1 - .27, z + 2.5), (17.0, .04, 3.1), 'navy', 0)
    for i in range(18): g.box((-28 - 8.5 + i * 1.0, Y1 - .3, z + 2.5), (.02, .03, 3.1), 'brass', 0)
    pos = []
    for r_ in range(3):
        for c in range(6):
            x, y = -36.2 + c * 3.1 + (r_ % 2) * .5, 10.0 + r_ * 2.45; X = T(x, y, z, rz=0); pos.append([round(x, 2), round(y, 2)])
            g.box((0, 0, .74), (1.9, .85, .05), 'bass', .012, X=X, grain=0)
            for sx in (-.88, .88): g.box((sx, 0, .36), (.05, .78, .72), 'bassd', .01, X=X)
            g.box((0, .4, .98), (1.9, .04, .46), 'green' if (r_ + c) % 3 else 'ochre', .01, X=X); phone(g, X @ T(-.5, -.05, .765, rz=q.uniform(-.3, .3)))
            g.box((.2, .12, 1.0), (.62, .05, .4), 'black', .015, X=X); g.box((.2, .09, 1.0), (.56, .01, .34), 'cool' if q.random() < .8 else 'pane', 0, X=X); g.box((.2, .16, .8), (.08, .08, .1), 'black', 0, X=X)
            for k in range(q.randint(1, 3)): g.box((.65 + q.uniform(-.05, .1), -.15 + k * .1, .775 + k * .008), (.22, .3, .008), 'paper', 0, rot=(0, 0, q.uniform(-.4, .4)), X=X)
            task_chair(g, X @ T(q.uniform(-.15, .15), -.75, 0, rz=math.pi + q.uniform(-.5, .5)), 'velvet' if (r_ * 6 + c) == 8 else 'card', 'black')
            # its line, up to the ceiling tray and along to the board
            g.tube([tuple(X @ V((-.5, .1, .8))), tuple(X @ V((-.5, .36, 1.3))), tuple(X @ V((-.5, .4, 3.6))), (x - .5, y + .5, Z[2] - .95)], .016, 'cream' if q.random() < .7 else 'red', 5)
    for r_ in range(3): g.box((-28.4, 10.5 + r_ * 2.45, Z[2] - .98), (17.4, .4, .05), 'steel', .005)
    g.box((-20.0, 14.5, Z[2] - .98), (.4, 10, .05), 'steel', .005); g.box((-19.0, 14, z + 1.0), (.9, 3.6, 2.0), 'black', .02)
    for k in range(9): g.box((-19.46, 14, z + .25 + k * .2), (.02, 3.3, .12), 'steel', 0)
    for x in (-36, -30, -24): pendant(g, x, 11.4, z + 3.0, Z[2] - .6, 80, 'cream')
    for x in (-34, -28, -22): light('AREA', (x, Y1 - 1.6, z + 4.4), 60, '#ffd9a8', 3.4, .3, look=(x, Y1, z + 2.0))
    g.finish(); return pos
def press():
    g = Group('press', set='works', imp=1.2); z = Z[2]; R_ = []
    # side frames, cylinders between them, and the web of paper that runs through; the cylinders turn live
    C = (-5.4, -1.3, 2.8); hw, zc = 1.5, 2.2; arc = lambda cx, z, r, a0, a1, n=10: [(cx + r * math.cos(a0 + (a1 - a0) * i / n), z + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
    P = [(-8.2, 0), (7.6, 0), (7.6, .9), (6.9, 1.3), (5.4, 1.4)]
    for cx in C[::-1]: P += [(cx + hw, 1.55)] + arc(cx, zc, hw, 0, math.pi) + [(cx - hw, 1.55)]
    P += [(-7.4, 1.4), (-8.2, 1.0)]
    win = lambda cx, w, z0: [(cx - w, z0), (cx + w, z0), *arc(cx, zc, w, 0, math.pi, 10)]
    hole = [win(cx, 1.16, .95) for cx in C] + [[(cx + .3 * math.cos(a / 14 * 6.283), .48 + .3 * math.sin(a / 14 * 6.283)) for a in range(14)] for cx in (-7.3, -3.35, .75, 4.9, 6.4)]
    for y in (13.2, 16.4):
        g.add(prism(P, .2, .03, hole), 'green', T(-29, y + .1, z) @ UP)
        for cx in C:   # what each cylinder's ends sit in
            for zz in (1.62, 2.84): g.box((-29 + cx, y, z + zz), (2.36, .2, .2), 'green', .03); g.cyl((-29 + cx, y - .16, z + zz), .2, .32, 'brass', seg=18, axis='y')
            for a in np.linspace(.35, math.pi - .35, 7): g.cyl((-29 + cx + 1.33 * math.cos(a), y - .13, z + zc + 1.33 * math.sin(a)), .045, .04, 'steel', seg=8, axis='y')
        g.box((-29.3, y, z + .06), (16.2, .34, .12), 'black', .02)
    for x in (-37.0, -21.8): g.box((x, 14.8, z + .5), (.18, 3.2, .22), 'black', .01)
    for cx in C: g.box((-29 + cx, 14.8, z + 3.62), (.5, 3.4, .14), 'green', .03); g.cyl((-29 + cx, 14.8, z + 3.69), .16, .3, 'brass', seg=14); g.add(tube([(-29 + cx + .3 * math.cos(k / 16 * 6.283), 14.8 + .3 * math.sin(k / 16 * 6.283), z + 4.02) for k in range(16)], .025, 6, closed=True), 'red'); [g.rod((-29 + cx, 14.8, z + 4.0), (-29 + cx + .3 * math.cos(k * 1.571), 14.8 + .3 * math.sin(k * 1.571), z + 4.02), .015, 'red', 5) for k in range(4)]
    # ink fountains over the plate cylinders, a guard rail, the panel with its two gauges
    for cx in C: g.box((-29 + cx, 14.8, z + 3.36), (.34, 2.7, .1), 'steel', .01)
    for x in np.linspace(-36.8, -21.8, 9): g.rod((x, 12.5, z), (x, 12.5, z + .95), .025, 'brass', 6)
    for zz in (.5, .95): g.rod((-36.8, 12.5, z + zz), (-21.8, 12.5, z + zz), .022, 'brass', 6)
    g.box((-21.0, 12.9, z + .7), (.7, .4, 1.4), 'green', .03); g.box((-21.0, 12.76, z + 1.48), (.72, .5, .1), 'steel', .01, rot=(.5, 0, 0))
    for s_ in (-.17, .17): g.cyl((-21.0 + s_, 12.68, z + 1.0), .11, .03, 'brass', seg=18, axis='y'); g.cyl((-21.0 + s_, 12.66, z + 1.0), .09, .02, 'paper', seg=18, axis='y')
    for cx in C: R_ += [[round(-29 + cx, 3), round(z + 1.62, 3), .6], [round(-29 + cx, 3), round(z + 2.84, 3), .44]]
    R_ = [[-36.3, round(z + 1.45, 3), .6], *R_, [-23.9, round(z + 1.75, 3), .22], [-22.4, round(z + 1.02, 3), .16]]
    # the stack of blank rolls, ink tins
    for i, (x, zz) in enumerate(((-39.2, .6), (-39.2, 1.8), (-38.1, 1.2))): g.cyl((x, 10.4, z + zz), .58, 2.4, 'paper', seg=28, axis='y'); g.cyl((x, 10.3, z + zz), .12, 2.6, 'bassd', seg=12, axis='y')
    q = random.Random(2)
    for i in range(7): g.cyl((-34.5 + (i % 4) * .4, 10.2 + (i // 4) * .4, z), .16, .34, q.choice(['red', 'navy', 'steel']), seg=14)
    # the folding table, then the belt out through the wall
    g.box((-20.6, 14.0, z + .82), (5.0, 1.3, .06), 'rubber', .01)
    for s in (-.72, .72): g.box((-20.6, 14.0 + s, z + .86), (5.0, .07, .22), 'brass', .01)
    for x in (-22.8, -20.6, -18.4):
        for s in (-.6, .6): g.box((x, 14 + s, z + .4), (.08, .08, .8), 'black', .01)
    for x in (-37, -31, -25, -19.6): pendant(g, x, 12.2, z + 3.6, Z[3] - .6, 95, 'red')
    light('AREA', (-29.2, 14.8, z + 3.9), 230, '#ffdcb4', 13, .5, look=(-29.2, 14.8, z)); light('AREA', (-29.2, 12.0, z + 4.3), 150, '#ffdcb4', 13, .4, look=(-29.2, 14.6, z + 1))
    for i in range(11):   # printed sheets drying on a line
        x = -39.6 + i * .62; g.add(plane(.5, .7), 'paper', T(x, 19.2, z + 2.9, rx=math.pi / 2 + q.uniform(-.12, .12)))
    g.rod((-40.8, 19.2, z + 3.27), (-32.6, 19.2, z + 3.27), .012, 'black', 5)
    g.finish(); return R_
def bridge():
    """The belt out: a glazed timber truss from the top floor down into the studio."""
    g = Group('bridge', set='works', imp=.7); a, b = V((-16.8, 14, Z[2] + .82)), V((-5.6, 14, 5.15)); d = (b - a); L = d.length; ang = math.atan2(-d.z, d.x); X = M.Translation(a) @ M.Rotation(ang, 4, 'Y'); n = 8
    g.box((L / 2, 0, -.18), (L, 2.1, .16), 'bass', .02, X=X, grain=0); g.box((L / 2, 0, -.02), (L, 1.2, .05), 'rubber', .01, X=X)
    for s in (-1.02, 1.02):
        g.box((L / 2, s, 2.1), (L, .14, .16), 'bass', .02, X=X, grain=0); g.box((L / 2, s * .69, .05), (L, .06, .18), 'brass', .01, X=X)
        for i in range(n + 1): g.box((L * i / n, s, .95), (.12, .12, 2.3), 'bass', .01, X=X, grain=2)
        for i in range(n): p = X @ V((L * i / n, s, -.05 if i % 2 else 2.0)); q = X @ V((L * (i + 1) / n, s, 2.0 if i % 2 else -.05)); g.rod(tuple(p), tuple(q), .035, 'black', 6)
    for i in range(n + 1): g.box((L * i / n, 0, 2.2), (.12, 2.2, .12), 'bass', .01, X=X)
    g.box((L / 2, 0, 2.32), (L, 2.3, .06), 'slate', .01, X=X)
    for i in (1, 4, 7): p = X @ V((L * i / n, 0, 2.05)); g.add(sphere(.09, 10, 8), 'bulb', T(*p)); light('POINT', tuple(p - V((0, 0, .1))), 26, '#ffd6a6', .1)
    m = X @ V((L / 2, 0, -.3)); 
    for s in (-.9, .9): g.rod((m.x - .3, 14 + s, 0), (m.x, 14 + s, m.z), .09, 'black', 8); g.rod((m.x + .9, 14 + s, 0), (m.x, 14 + s, m.z), .07, 'black', 8)
    g.finish(); return dict(a=[round(v, 3) for v in a], b=[round(v, 3) for v in b])
