"""Poker: a panelled room under the court, its table right below the hoop. Then a passage, a glass
lift up the side of the tower, and Contact: the roof."""
from stock import *
RX, RY = 31, -20.42; X0, X1, Y0, Y1 = 23, 39, -25.6, -14.6; Z0, Z1 = -5.6, -1.8; TW = (-4, 8, -18, -6); LX, LY = 9.7, -14.6; TOP = 46.0
def panel(g, X, w, h, m='walnut'):
    n = max(1, round(w / 1.25)); p = w / n; g.box((w / 2, .06, h / 2), (w, .1, h), m, 0, X=X, grain=2)
    for i in range(n + 1): g.box((i * p, 0, h / 2), (.13, .06, h), m, .01, X=X, grain=2)
    for z in (.09, 1.05, h - .3): g.box((w / 2, 0, z), (w, .06, .17), m, .01, X=X, grain=0)
    for i in range(n):
        for a, b in ((.24, .92), (1.2, h - .46)): g.box(((i + .5) * p, .0, (a + b) / 2), (p - .32, .05, b - a), m, .022, X=X, grain=2)
    g.box((w / 2, -.05, h - .1), (w, .2, .2), m, .04, X=X, grain=0); g.box((w / 2, -.03, 1.14), (w, .1, .05), m, .015, X=X, grain=0)
def lounge():
    g = Group('lounge', set='den', imp=1.15); h = Z1 - Z0; q = random.Random(12)
    g.box(((X0 + X1) / 2, (Y0 + Y1) / 2, Z0 - .05), (X1 - X0, Y1 - Y0, .1), 'bassd', 0, grain=0)
    panel(g, T(X0, Y1, Z0), X1 - X0, h); panel(g, T(X1, Y0, Z0, rz=math.pi), X1 - X0, h); panel(g, T(X1, Y1, Z0, rz=-math.pi / 2), Y1 - Y0, h)
    # west wall, with the way out to the lift
    d0, d1 = -15.9, -13.9; 
    panel(g, T(X0, Y0, Z0, rz=math.pi / 2), -17.6 - Y0, h); g.box((X0 - .06, (-17.6 - 16.0) / 2, Z0 + 3.2), (.1, 1.6, 1.2), 'walnut', 0); g.box((X0 - .06, -15.3, Z0 + h / 2), (.1, 1.4, h), 'walnut', 0, grain=2)
    for y in (-17.65, -15.95): g.box((X0 + .02, y, Z0 + 1.3), (.2, .14, 2.6), 'walnut', .02, grain=2)
    g.box((X0 + .02, -16.8, Z0 + 2.65), (.24, 1.9, .16), 'walnut', .02, grain=1)
    # coffered ceiling round the opening
    hole = [(RX + 1.12 * math.cos(a / 28 * 6.283), RY + 1.12 * math.sin(a / 28 * 6.283)) for a in range(28)]
    g.add(prism([(X0, Y0), (X1, Y0), (X1, Y1), (X0, Y1)], .1, 0, [hole]), 'cream', T(0, 0, Z1))
    for x in (25.2, 27.8, 34.2, 36.8): g.box((x, (Y0 + Y1) / 2, Z1 - .12), (.24, Y1 - Y0, .24), 'walnut', .02, grain=1)
    for y in (-23.6, -17.2): g.box(((X0 + X1) / 2, y, Z1 - .12), (X1 - X0, .24, .24), 'walnut', .02, grain=0)
    g.add(sweep([(0, 0), (.16, 0), (.16, -.22), (0, -.22)], [(p[0] * 1 + (p[0] - RX) * .02, p[1] + (p[1] - RY) * .02, Z1) for p in hole], True), 'brass')
    # the rug, and the table under the ring
    g.add(lathe([(3.1, 0), (3.1, .02), (2.92, .024), (0, .024)][::1], 48), 'velvet', T(RX, RY, Z0)); g.add(lathe([(2.72, .025), (2.62, .0252)], 48), 'cream', T(RX, RY, Z0)); g.add(lathe([(2.5, .025), (2.46, .0252)], 48), 'cream', T(RX, RY, Z0))
    X = T(RX, RY, Z0 + .02); R_ = 1.02
    g.add(lathe([(.62, 0), (.62, .05), (.42, .1), (.2, .2), (.15, .42), (.2, .56), (.46, .66), (.5, .7)], 32), 'walnut', X)
    g.add(lathe([(.4, .66), (R_ + .17, .69), (R_ + .2, .72), (R_ + .2, .76), (R_ + .15, .785), (R_ + .03, .785), (R_, .765)], 56), 'walnut', X); g.add(lathe([(R_ + .145, .78), (R_ + .12, .815), (R_ + .06, .825), (R_ + .01, .8), (R_ - .015, .765)], 56), 'leather', X)
    g.add(lathe([(R_, .764), (0, .764)], 56), 'feltb', X); g.add(lathe([(.68, .7652), (.665, .7652)], 56), 'cream', X)
    for i in range(6):
        a = -math.pi / 2 + (i + 0) * math.pi / 3
        if i == 0: continue
        club_chair(g, T(RX + 1.75 * math.cos(a), RY + 1.75 * math.sin(a), Z0 + .02, rz=a - math.pi / 2 + math.pi + q.uniform(-.12, .12) - math.pi), 'leather', 'walnut')
    light('SPOT', (RX, RY, Z1 + 1.2), 2600, '#ffe0b8', .5, look=(RX, RY, Z0), angle=62, blend=.55)
    # the bar on the east wall: bottles on lit shelves
    bx = X1 - .5
    g.box((bx - 1.9, -20.2, Z0 + .52), (.7, 5.0, 1.04), 'walnut', .02, grain=1); g.box((bx - 1.95, -20.2, Z0 + 1.08), (.86, 5.2, .07), 'walnut', .02, grain=1); g.tube([(bx - 2.36, -22.6, Z0 + .22), (bx - 2.36, -17.8, Z0 + .22)], .03, 'brass', 8)
    for z in (1.1, 1.62, 2.14, 2.66): g.box((bx + .2, -20.2, Z0 + z), (.44, 5.0, .04), 'walnut', .005, grain=1); g.box((bx + .36, -20.2, Z0 + z + .03), (.04, 4.9, .025), 'lit', 0)
    light('AREA', (bx + .1, -20.2, Z0 + 2.8), 46, '#ffcb94', .2, 4.8, look=(bx - .3, -20.2, Z0))
    for z in (1.12, 1.64, 2.16):
        y = -22.55
        while y < -17.9:
            r = q.uniform(.035, .055); hh = q.uniform(.24, .36); g.add(lathe([(r, 0), (r, hh * .6), (r * .4, hh * .76), (r * .34, hh), (0, hh)], 10), q.choice(['ochre', 'brickd', 'green', 'cream', 'black', 'navy']), T(bx + .16 + q.uniform(-.05, .05), y, Z0 + z)); y += r * 2 + q.uniform(.015, .09)
    for i in range(3): X_ = T(bx - 2.75, -21.6 + i * 1.4, Z0); g.add(lathe([(.2, 0), (.2, .03), (.03, .06), (.03, .7), (.19, .74), (.2, .8), (0, .82)], 18), 'leather', X_)
    # fireplace, south
    fx = 31; y = Y0 + .3
    g.box((fx, y, Z0 + .7), (2.6, .5, 1.4), 'slate', .02); g.box((fx, y + .04, Z0 + 1.46), (3.0, .66, .12), 'walnut', .02, grain=0); g.box((fx, y + .27, Z0 + .5), (1.3, .02, .9), 'black', 0); g.box((fx, y + .5, Z0 + .03), (2.8, .7, .06), 'slate', .01)
    for i in range(4): g.rod((fx - .34 + i * .2, y + .3, Z0 + .16 + (i % 2) * .07), (fx - .1 + i * .16, y + .44, Z0 + .22 + (i % 2) * .08), .05, 'bassd', 7)
    g.box((fx, y + .33, Z0 + .13), (.9, .16, .06), 'lit', .01); light('POINT', (fx, y + .75, Z0 + .4), 70, '#ff7a2a', .2)
    # a picture lamp over a drawing of the gate, sconces, wing chairs, a globe
    g.box((RX, Y0 + .1, Z0 + 2.5), (1.5, .06, 1.0), 'brass', .015); g.box((RX, Y0 + .14, Z0 + 2.5), (1.34, .02, .84), 'paper', 0)
    for x in (25.4, 28.0, 34.0, 36.6): g.add(lathe([(.02, -.2), (.05, -.1), (.02, 0), (.09, .02)], 10), 'brass', T(x, Y0 + .2, Z0 + 2.2)); g.add(lathe([(.15, 0), (.1, .24)], 14), 'lit', T(x, Y0 + .2, Z0 + 2.25)); light('POINT', (x, Y0 + .36, Z0 + 2.35), 26, '#ffc890', .1); g.add(lathe([(.15, 0), (.1, .24)], 14), 'lit', T(x, Y1 - .2, Z0 + 2.25)); light('POINT', (x, Y1 - .36, Z0 + 2.35), 26, '#ffc890', .1)
    club_chair(g, T(25.0, -23.4, Z0, rz=2.3), 'leather', 'walnut'); club_chair(g, T(27.2, -24.0, Z0, rz=2.9 + .6), 'leather', 'walnut')
    g.cyl((26.1, -24.3, Z0), .04, .5, 'brass', seg=10); g.cyl((26.1, -24.3, Z0 + .5), .28, .03, 'walnut', seg=24); g.add(lathe([(.05, 0), (.035, .02), (.03, .22), (.1, .26)], 14), 'brass', T(26.1, -24.3, Z0 + .53)); g.add(lathe([(.16, .24), (.09, .42)], 16), 'lit', T(26.1, -24.3, Z0 + .53)); light('POINT', (26.1, -24.3, Z0 + 1.05), 30, '#ffc890', .1)
    g.finish()
def passage():
    """Racks of bottles, and the lift at the end."""
    g = Group('passage', set='den', imp=.6); y0, y1 = -17.6, -16.0; x0, x1 = LX - 1.35, X0; h = 2.7; q = random.Random(4)
    g.box(((x0 + x1) / 2, (y0 + y1) / 2 + .7, Z0 - .05), (x1 - x0, 3.2, .1), 'pave', 0); 
    for y in (y0 - .05, y1 + .05):
        a = x0 if y < -17 else LX + 1.35; g.box(((a + x1) / 2, y + (-.05 if y < -17 else .05), Z0 + h / 2), (x1 - a, .1, h), 'plas', 0)
    n = 9; bm = bmesh.new(); P = [((y0 + y1) / 2 + (y1 - y0) / 2 * math.cos(math.pi * i / n), Z0 + 1.9 + .8 * math.sin(math.pi * i / n)) for i in range(n + 1)]; a = [bm.verts.new((LX + 1.35, *p)) for p in P]; b = [bm.verts.new((x1, *p)) for p in P]
    for i in range(n): bm.faces.new([a[i + 1], a[i], b[i], b[i + 1]])
    g.add(bm, 'plas')
    for i in range(5):
        x = 12.6 + i * 2.1
        for y, s in ((y1 - .02, -1),):
            g.box((x + .5, y + s * .1, Z0 + .8), (1.5, .24, .05), 'bassd', .005)
            for zz in (.25, .8, 1.35, 1.9): g.box((x + .5, y + s * .12, Z0 + zz), (1.6, .28, .04), 'bassd', .005, grain=0)
            for zz in (.33, .88, 1.43):
                for k in range(11): q.random() < .8 and g.cyl((x - .2 + k * .14, y + s * .28, Z0 + zz), .045, .26, q.choice(['black', 'green', 'brickd']), seg=8, axis='y')
        g.add(sphere(.05, 10, 8), 'bulb', T(x - .6, y0 + .12, Z0 + 1.95)); light('POINT', (x - .6, y0 + .25, Z0 + 1.95), 11, '#ffc890', .1)
    # the shaft, down here
    for (cx, cy, sx, sy) in ((LX - 1.4, LY - .8, .1, 4.4), (LX, LY + 1.4, 2.8, .1)): g.box((cx, cy, (Z0 - .1) / 2), (sx, sy, -Z0 - .1), 'brickd', 0)
    # the lift's landing: a lamp, a brass panel, a grille folded back
    g.add(lathe([(.02, -.18), (.09, -.08), (.12, .1), (.12, .12)], 12), 'brass', T(LX - 1.22, -16.8, Z0 + 2.1)); g.add(sphere(.07, 10, 8), 'bulb', T(LX - 1.22, -16.8, Z0 + 2.24)); light('POINT', (LX - 1.0, -16.8, Z0 + 2.3), 30, '#ffc890', .1)
    g.box((LX - 1.32, -15.6, Z0 + 1.3), (.04, .16, .34), 'brass', .01); [g.cyl((LX - 1.29, -15.6, Z0 + 1.22 + k * .14), .03, .02, 'paper', seg=12, axis='x') for k in range(2)]
    for k in range(5): g.box((LX - 1.15 + k * .055, -15.94, Z0 + 1.2), (.02, .05, 2.4), 'brass', 0)
    for zz in (-4.6, -1.4): light('POINT', (LX, LY + 1.1, zz), 24, '#ffc890', .1); g.add(sphere(.06, 10, 8), 'bulb', T(LX, LY + 1.28, zz))
    g.box((LX + 1.4, LY + .0, (Z0 - .1) / 2), (.1, 2.8, -Z0 - .1), 'brickd', 0); g.box((LX, y0 - .05, (Z0 - .1) / 2), (2.8, .1, -Z0 - .1), 'brickd', 0)
    g.finish()
def tower():
    """Fourteen floors of cream stone and paper windows, stepping back to a terrace."""
    g = Group('tower', set='tower', imp=.8); x0, x1, y0, y1 = TW; fl = 3.35; w = x1 - x0; d = y1 - y0; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; hh = TOP
    n = 13; zs = [4.6 + i * 3.1 for i in range(n)]
    for k, (X, W) in enumerate(((T(x0, y0, 0), w), (T(x1, y0, 0, rz=math.pi / 2), d), (T(x1, y1, 0, rz=math.pi), w), (T(x0, y1, 0, rz=-math.pi / 2), d))):
        wins = [(1.35 + i * (W - 2.7) / 5, z, 1.05, 1.9) for z in zs for i in range(6)]
        if k == 1: wins = [q for q in wins if not (1.2 < q[0] < 5.6)]
        front(g, X, W, hh, wins, 'plas', .3, 'bassd', 2, 2, sill=False)
        for i in range(7):   # piers run the whole height; spandrels sit back
            xx = .42 + i * (W - .84) / 6
            if k == 1 and 1.4 < xx < 5.4: continue
            g.box((xx, -.16, (hh + 4) / 2 - 0), (.52 if i in (0, 6) else .36, .34, hh - 4), 'plas', .03, X=X)
        for z in zs: g.box((W / 2, -.03, z - .62), (W - 1, .1, .34), 'buff', .015, X=X)
        for z, dd, ht in ((4.0, .5, .5), (hh - .7, .55, .4), (hh + .1, .75, .4)): g.box((W / 2, -dd / 2 + .1, z), (W + dd, dd, ht), 'buff', .05, X=X)
        for i in range(5): g.add(prism([(q_[0], q_[1]) for q_ in gothic(1.7, 1.9, .85, 6)], .1, 0), 'lit', X @ T(1.6 + i * (W - 3.2) / 4, -.02, .5) @ UP)
    g.box((cx, cy, hh - .1), (w - .3, d - .3, .2), 'board', 0, grain=1)
    # the terrace: parapet with a brass rail, chairs, a lamp, a hat
    for (a, b, c, e) in ((cx, y0 + .2, w, .4), (cx, y1 - .2, w, .4), (x0 + .2, cy, .4, d)): g.box((a, b, hh + .5), (c, e, 1.0), 'plas', .03); g.box((a, b, hh + 1.04), (c + .1, e + .14, .12), 'buff', .03)
    g.box((x1 - .2, cy + 3.4, hh + .5), (.4, d - 6.8, 1.0), 'plas', .03); g.box((x1 - .2, y0 + 1.0, hh + .5), (.4, 2.0, 1.0), 'plas', .03)
    for x, y, rz in ((-1.6, -15.8, 2.75), (.9, -16.1, 3.45)): club_chair(g, T(x, y, hh, rz=rz), 'leather', 'walnut')
    g.cyl((-.35, -15.6, hh), .035, .52, 'brass', seg=10); g.cyl((-.35, -15.6, hh + .52), .3, .03, 'walnut', seg=24); g.add(lathe([(.09, 0), (.08, .03), (.1, .05), (.1, .2), (.03, .26), (0, .27)], 14), 'black', T(-.3, -15.6, hh + .55)); g.add(sphere(.065, 10, 8), 'bulb', T(-.3, -15.6, hh + .68)); light('POINT', (-.3, -15.6, hh + .95), 60, '#ffb768', .12)
    for x, y in ((-3, -7.2), (0, -7.0), (3.2, -7.2), (6.6, -7.4), (-3.1, -12)): g.box((x, y, hh + .3), (1.1, .9, .6), 'bassd', .02); g.add(blob(.62, int(x * 7 + 50), .8), 'sponge', T(x, y, hh + .85))
    for i in range(12): a = -3.4 + i * .9; g.add(sphere(.05, 8, 6), 'bulb', T(a, -6.5, hh + 2.6 - .5 * math.sin((i % 4 + .5) / 4 * 3.14)))
    for x in (-3.6, 0, 3.6, 7.2): g.rod((x, -6.5, hh), (x, -6.5, hh + 2.7), .035, 'black', 6)
    light('AREA', (1.8, -6.7, hh + 2.3), 60, '#ffb768', 10, .1, look=(1.8, -9, hh))
    # the head of the lift, and a water tank on legs
    g.cyl((5.2, -9.4, hh + 2.2), 1.3, 2.4, 'bassd', seg=22, grain=2); g.add(lathe([(1.45, 0), (0, 1.0)], 22), 'slate', T(5.2, -9.4, hh + 4.6))
    for a in range(4): t = a * math.pi / 2 + .78; g.rod((5.2 + math.cos(t), -9.4 + math.sin(t), hh), (5.2 + math.cos(t), -9.4 + math.sin(t), hh + 2.2), .07, 'black', 6)
    g.finish()
    L = Group('lift', set='tower', imp=.6); r = 1.3; ht = TOP + 3.4
    for sx in (-r, r):
        for sy in (-r, r): L.box((LX + sx, LY + sy, ht / 2), (.14, .14, ht), 'black', .01)
    for i in range(int(ht / 3.1) + 1):
        z = .2 + i * 3.1
        for a, b in (((-r, -r), (r, -r)), ((r, -r), (r, r)), ((r, r), (-r, r))): L.box((LX + (a[0] + b[0]) / 2, LY + (a[1] + b[1]) / 2, z), (abs(b[0] - a[0]) + .1, abs(b[1] - a[1]) + .1, .1), 'black', .008)
    for (cx_, cy_, sx, sy) in ((LX, LY - r, 2 * r, .02), (LX + r, LY, .02, 2 * r), (LX, LY + r, 2 * r, .02)): L.box((cx_, cy_, ht / 2), (sx, sy, ht - .4), 'glass', 0)
    L.box((LX, LY, ht + .1), (2.9, 2.9, .2), 'slate', .03); L.box((x1 + .15, LY, TOP - .06), (.7, 2.2, .1), 'brass', .01)
    L.finish()
