"""Projects: the room the world is being built in. The bench is empty here: the world itself is on it."""
from stock import *
X0, X1, Y0, Y1, H = -6, 12, 10, 24, 7.2; BENCH = (3, 17, 1.0)
def shell():
    g = Group('studio', set='studio', imp=.8); w, d = X1 - X0, Y1 - Y0; cx, cy = (X0 + X1) / 2, (Y0 + Y1) / 2
    g.box((cx, cy, -.02), (w, d, .1), 'board', 0)
    # south wall: a big gridded window; east: the door and shelves; west: the belt comes in
    big = (2.2, 15.8, 1.1, 5.9)
    g.wall(X0, X1, 0, H, Y0, .4, [(X0 + big[0], X0 + big[1], big[2], big[3])], 'white'); g.wall(X0, X1, 0, H, Y1, .4, [(X0 + 3, X0 + 7, 3.2, 5.9), (X0 + 11, X0 + 15, 3.2, 5.9)], 'white')
    g.wall(Y0, Y1 + .4, 0, H, X0 - .4, .4, [(12.9, 15.1, 4.9, H - .1), (18, 22, 2.2, 5.6)], 'white', axis='y'); g.wall(Y0, Y1 + .4, 0, H, X1, .4, [(12, 16.5, 2.2, 5.6)], 'white', axis='y')
    def bars(x0, x1, z0, z1, y, nx, nz, ax='x'):
        P = (lambda a, z: (a, y, z)) if ax == 'x' else (lambda a, z: (y, a, z)); S = (lambda a, b: (a, .12, b)) if ax == 'x' else (lambda a, b: (.12, a, b))
        for i in range(nx + 1): g.box(P(x0 + (x1 - x0) * i / nx, (z0 + z1) / 2), S(.07 if 0 < i < nx else .14, z1 - z0), 'black', .008)
        for i in range(nz + 1): g.box(P((x0 + x1) / 2, z0 + (z1 - z0) * i / nz), S(x1 - x0, .07 if 0 < i < nz else .14), 'black', .008)
    bars(X0 + big[0], X0 + big[1], big[2], big[3], Y0 + .2, 10, 4); bars(X0 + 3, X0 + 7, 3.2, 5.9, Y1 + .2, 4, 3); bars(X0 + 11, X0 + 15, 3.2, 5.9, Y1 + .2, 4, 3); bars(18, 22, 2.2, 5.6, X0 - .2, 4, 3, 'y'); bars(12, 16.5, 2.2, 5.6, X1 + .2, 4, 3, 'y')
    # sawtooth roof: three teeth, glass to the north
    n = 3; t = d / n
    for i in range(n):
        y0 = Y0 + i * t; y1 = y0 + t; rise = 2.3; L = math.hypot(t, rise)
        g.box((cx, (y0 + y1) / 2, H + rise / 2 + .1), (w + .8, L, .14), 'white', 0, rot=(math.atan2(rise, t), 0, 0)); g.box((cx, (y0 + y1) / 2 - .02, H + rise / 2 + .24), (w + .9, L + .1, .12), 'slate', .02, rot=(math.atan2(rise, t), 0, 0))
        for k in range(13): x = X0 + w * k / 12; g.box((x, y1 - .03, H + rise / 2 + .05), (.07, .1, rise), 'black', .005)
        g.box((cx, y1 - .03, H + rise * .5), (w, .09, .07), 'black', .005); g.box((cx, y1 - .03, H + rise + .05), (w + .6, .3, .2), 'white', .02); g.box((cx, y1, H + .02), (w, .34, .3), 'white', .02)
        for k in range(7):   # trusses, bare wood
            x = X0 + .2 + (w - .4) * k / 6; g.box((x, (y0 + y1) / 2, H - .02), (.14, t, .22), 'bass', .01, grain=1); g.rod((x, y0 + t * .5, H), (x, y0 + t * .5, H + rise * .5), .05, 'bass', 6); g.rod((x, y0 + t * .5, H), (x, y0 + t * .85, H + rise * .85), .045, 'bass', 6)
        for s, x in ((-1, X0 - .2), (1, X1 + .2)): g.add(prism([(0, 0), (t, 0), (t, rise + .05), (0, 0.05)], .4, 0), 'white', M.Translation((x - .2, y0, H)) @ M((( 0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
    g.finish()
def bench():
    g = Group('bench', set='studio', imp=1.5); x, y, z = BENCH; W, D = 5.4, 4.4
    g.box((x, y, z - .06), (W, D, .12), 'bassd', .015, grain=0); g.box((x, y, z - .19), (W - .3, D - .3, .14), 'bass', .01, grain=0)
    for sx in (-1, 1):
        for sy in (-1, 1): g.box((x + sx * (W / 2 - .3), y + sy * (D / 2 - .3), (z - .26) / 2), (.18, .18, z - .26), 'bass', .012, grain=2)
        g.box((x + sx * (W / 2 - .3), y, .28), (.1, D - .8, .12), 'bass', .01, grain=1)
    g.box((x, y + .2, .3), (W - .8, D - 1.2, .05), 'bassd', .01, grain=0)
    q = random.Random(6)
    # under it: offcuts, rolls of drawings, a tin or two
    for i in range(16): g.box((x - 2 + i * .26, y - 1.0 + q.uniform(-.1, .1), .33 + q.uniform(.1, .22)), (q.uniform(.03, .16), q.uniform(.4, 1.1), q.uniform(.2, .44)), q.choice(['bass', 'strata', 'bassd', 'card', 'white']), .004, rot=(0, 0, q.uniform(-.1, .1)))
    for i in range(9): g.cyl((x - 1.4 + i * .13, y + .2, .42 + (i % 2) * .1), .05, 1.2, 'paper', seg=12, axis='y')
    # the edge of the bench, where hands have been: scalpel, rule, glue, brushes, a mug, paint tins
    e = y - D / 2 + .16
    g.box((x - 1.9, e, z + .006), (.62, .06, .006), 'steel', 0, rot=(0, 0, .08)); g.rod((x - 1.0, e - .04, z + .012), (x - .82, e + .02, z + .012), .006, 'steel', 6); g.box((x - .3, e, z + .003), (.55, .3, .006), 'green', 0, rot=(0, 0, -.05))
    for i, m in enumerate(('red', 'navy', 'ochre', 'green', 'white')): g.cyl((x + .5 + i * .13, e + .02 * (i % 2), z), .05, .075, m, seg=16, bevel=.005); g.add(lathe([(.04, .076), (0, .076)], 14), m, T(x + .5 + i * .13, e + .02 * (i % 2), z))
    g.add(lathe([(.045, 0), (.05, .01), (.05, .12), (.043, .12), (.04, .02), (0, .02)], 18), 'cream', T(x + 1.5, e, z))
    for i in range(8): a = q.uniform(0, 6.28); g.rod((x + 1.5 + .02 * math.cos(a), e + .02 * math.sin(a), z + .02), (x + 1.5 + .07 * math.cos(a), e + .07 * math.sin(a), z + q.uniform(.24, .34)), .005, q.choice(['bass', 'red', 'black']), 5)
    g.add(lathe([(.045, 0), (.05, .012), (.05, .1), (.045, .1), (.044, .03), (0, .03)], 20), 'white', T(x + 2.2, e + .02, z)); g.tube([(x + 2.25, e + .02, z + .08), (x + 2.29, e + .02, z + .07), (x + 2.29, e + .02, z + .035), (x + 2.25, e + .02, z + .025)], .007, 'white', 6)
    # two bench lamps on long arms: at night one of them is the moon
    for sx, sy, ox, oy in ((-1, 1, -.55, 1.15), (1, -1, 1.7, -.2)):
        bx, by = x + sx * (W / 2 - .12), y + sy * (D / 2 - .12); p = [(bx, by, z), (bx, by, z + .12), (bx + sx * .1, by, z + 1.25), (x + ox * 1.35, y + oy * 1.2, z + 2.25), (x + ox * 1.2, y + oy, z + 2.05)]
        g.cyl((bx, by, z), .09, .05, 'black', seg=16)
        for a, b in zip(p[1:], p[2:]): g.rod(a, b, .014, 'steel', 6); g.add(sphere(.03, 8, 6), 'black', T(*a))
        d = (V((x + ox * .4, y + oy * .4, z)) - V(p[-1])).normalized(); Xl = M.Translation(V(p[-1])) @ d.to_track_quat('-Z', 'Y').to_matrix().to_4x4()
        g.add(lathe([(.19, -.14), (.17, -.06), (.07, .04), (.05, .12), (0, .13)], 22), 'red' if sx < 0 else 'cream', Xl); g.add(lathe([(0, .02), (.06, .02), (.16, -.06), (.182, -.138)], 22), 'white', Xl); g.add(sphere(.055, 12, 8), 'bulb', Xl @ T(0, 0, -.07))
        light('SPOT', tuple(Xl @ V((0, 0, -.1))), 90, '#ffd2a0', .06, look=tuple(V(p[-1]) + d), angle=110, blend=.7)
    g.finish()
def around():
    g = Group('shopfit', set='studio', imp=.8); q = random.Random(9)
    # the wall of shelves, east
    x = X1 - .32
    for z in (.5, 1.1, 1.7): g.box((x, 20, z), (.5, 7.2, .05), 'bass', .008, grain=1)
    for y in (16.5, 18.2, 20, 21.8, 23.5): g.box((x, y, .95), (.5, .06, 1.9), 'bass', .008, grain=2)
    for z in (.53, 1.13, 1.73):
        y = 16.8
        while y < 23.2:
            w = q.uniform(.12, .5); h = q.uniform(.18, .48); m = q.choice(['card', 'white', 'bass', 'navy', 'ochre', 'green', 'brick', 'strata'])
            if q.random() < .3: g.cyl((x - .02, y + w / 2, z), min(w, .3) / 2, h, m, seg=16)
            else: g.box((x - .02, y + w / 2, z + h / 2), (.36, w, h), m, .006)
            y += w + q.uniform(.02, .2)
    # on the top shelf: a little stand of bamboo, from the site before this one
    for i in range(9): a, b = q.uniform(-.14, .14), q.uniform(-.3, .3); h = q.uniform(.5, .95); g.tube([(x + a, 22.4 + b, 1.76), (x + a + q.uniform(-.03, .03), 22.4 + b + q.uniform(-.05, .05), 1.76 + h)], .012, 'serp', 6); [g.box((x + a + q.uniform(-.08, .08), 22.4 + b + q.uniform(-.1, .1), 1.76 + h * q.uniform(.5, 1)), (.14, .02, .004), 'sponge', 0, rot=(q.uniform(-.6, .6), q.uniform(-.5, .5), q.uniform(0, 3))) for _ in range(5)]
    g.box((x, 22.4, 1.77), (.42, .8, .06), 'black', .01)
    # and on two pegs, the sword that used to follow the pointer
    kx = X1 - .06
    for y in (17.6, 18.6): g.rod((kx + .06, y, 2.62), (kx - .12, y, 2.66), .02, 'bassd', 6)
    g.tube([(kx - .06, 17.1 + i * .16, 2.7 + .05 * math.sin(i / 12 * math.pi)) for i in range(13)], .022, 'black', 8); g.cyl((kx - .06, 19.02, 2.7), .055, .02, 'brass', seg=16, axis='y'); g.tube([(kx - .06, 19.05, 2.7), (kx - .06, 19.5, 2.68)], .021, 'navy', 8)
    # the plan chest, west, and the drawings over it
    g.box((X0 + .75, 19.8, .5), (1.3, 3.6, 1.0), 'walnut', .02, grain=1)
    for i in range(7):
        g.box((X0 + 1.41, 19.8, .12 + i * .13), (.02, 3.4, .11), 'walnut', .004, grain=1)
        for y in (18.9, 20.7): g.box((X0 + 1.44, y, .12 + i * .13), (.03, .16, .03), 'brass', .004)
    for i in range(5): g.box((X0 + .8, 18.7 + i * .52, 1.02 + .004 * i), (.9, .8, .006), 'paper', 0, rot=(0, 0, q.uniform(-.2, .2)))
    # a saw table, a stool, sheets of ply against the wall
    for i in range(8): g.box((9.2 + i * .28, Y1 - .28 - i * .05, 1.05 + q.uniform(-.1, .2)), (1.5, .03, 2.1 + q.uniform(-.3, .2)), q.choice(['bass', 'strata', 'card', 'bassd']), .003, rot=(-.14, 0, q.uniform(-.03, .03)))
    for x, y in ((-.9, 14.2), (6.6, 19.6)):
        g.cyl((x, y, .68), .2, .05, 'bassd', seg=22, bevel=.01)
        for a in range(3): t = a * 2.094; g.rod((x + .1 * math.cos(t), y + .1 * math.sin(t), .68), (x + .26 * math.cos(t), y + .26 * math.sin(t), 0), .018, 'bass', 6)
        g.tube([(x + .19 * math.cos(t / 20 * 6.283), y + .19 * math.sin(t / 20 * 6.283), .3) for t in range(20)], .01, 'steel', 5, closed=True)
    g.box((-3.4, 11.4, .85), (3.4, 1.3, .08), 'bass', .01, grain=0); 
    for sx in (-1.5, 1.5):
        for sy in (-.5, .5): g.box((-3.4 + sx, 11.4 + sy, .4), (.1, .1, .82), 'bass', .01, grain=2)
    # on the side table: houses still being made
    for i in range(7): h = q.uniform(.3, .46); g.box((-4.7 + i * .4, 11.3 + q.uniform(-.2, .2), .89 + h / 2), (.22, .36, h), q.choice(['bass', 'white', 'brick']), .003, rot=(0, 0, q.uniform(-.3, .3)))
    # the chute the belt ends in
    g.box((-4.9, 14, 4.78), (1.6, 1.5, .1), 'bass', .01, rot=(0, .5, 0)); g.tube([(-4.3, 14, 4.35), (-3.6, 14, 3.5), (-3.4, 14, 2.0)], .42, 'steel', 14); g.box((-3.4, 14, .8), (1.3, 1.3, 1.0), 'bass', .01)
    for i in range(3): g.rod((-3.4, 13.4 + i * .6, 1.3), (-3.4, 13.4 + i * .6, 2.3), .02, 'black', 5)
    for x, y in ((-2, 21), (3, 13.2), (8.5, 14), (8, 21)): g.rod((x, y, 5.0), (x, y, H), .012, 'black', 5); g.add(lathe([(.34, 0), (.3, .06), (.1, .2), (.05, .3), (0, .3)], 20), 'green', T(x, y, 4.7)); g.add(lathe([(0, .19), (.09, .19), (.29, .055), (.335, 0)], 20), 'white', T(x, y, 4.7)); g.add(sphere(.08, 10, 8), 'bulb', T(x, y, 4.78)); light('SPOT', (x, y, 4.72), 90, '#ffd6a6', .1, look=(x, y, 0), angle=130, blend=.9)
    g.finish()
