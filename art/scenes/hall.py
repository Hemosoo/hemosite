"""PennSori and Dunking: a theatre and a gym back to back, sharing one floor. The stage boards
run on under the back curtain and become the court, and there's a hatch below the hoop."""
from stock import *
X0, X1 = 22, 40; CX = 31; YN, YP, YB, YS = 36, 15, 6.2, -22; F = 1.1; RIM = (31, -20.42); FONT = ROOT + '/cache/besley.ttf'
def theatre():
    g = Group('theatre', set='hall', imp=1.0)
    # walls, roof
    for x in (X0 - .2, X1 + .2): g.box((x, (YB + 31) / 2, 5.4), (.4, 31 - YB, 10.8), 'plas', .02)
    g.box((CX, (YB + 31) / 2, 10.95), (X1 - X0 + .8, 31 - YB + .4, .3), 'card', .02)
    g.wall(X0 - .4, X1 + .4, 0, 10.8, 31, .35, [(29.2, 32.8, 1.0, 4.4)], 'plas'); 
    # the raked floor, in steps, with an aisle up the middle
    n = 10; ys = np.linspace(16.6, 30.2, n + 1); q = random.Random(5)
    for i in range(n):
        z = .0 + i * .19; y0, y1 = ys[i], ys[i + 1]; g.box((CX, (y0 + y1) / 2, z / 2 - .1), (X1 - X0, y1 - y0, z + .2), 'velvet', 0)
        for s in (-1, 1):
            for k in range(9 + min(3, i // 3)):
                x = CX + s * (1.35 + k * .62); up = q.random() < .9
                X = T(x, y0 + .55, z, rz=math.pi)
                g.box((0, .24, .78), (.52, .09, .74), 'velvet', .035, X=X @ T(0, 0, 0, rx=-.16)); g.box((0, .30, .74), (.54, .03, .7), 'walnut', .01, X=X @ T(0, 0, 0, rx=-.16), grain=2)
                g.box((0, .08 if up else -.06, .5 + (.16 if up else 0)), (.5, .1 if up else .46, .46 if up else .1), 'velvet', .03, X=X)
                g.box((.31, .0, .34), (.05, .4, .68), 'bassd', .01, X=X); g.box((.31, -.03, .69), (.07, .42, .04), 'walnut', .01, X=X)
        for s in (-1, 1): g.add(sphere(.035, 8, 6), 'bulb', T(CX + s * .98, y0 + .04, z + .06))
    g.box((CX, 30.6, .95), (X1 - X0, 1.0, 1.9 + .0), 'velvet', 0)
    for s in (-1, 1):   # the side walls: panels, pilasters, a warm bracket between
        x = CX + s * 8.96
        for i in range(5):
            y = 17.6 + i * 3.1; g.box((x, y, 4.4), (.18, .5, 8.8), 'walnut', .02, grain=2); g.box((x, y + 1.55, 1.9), (.1, 2.3, 2.6), 'walnut', .02, grain=2); g.box((x, y + 1.55, 5.8), (.12, 2.2, 4.4), 'velvet', .02)
            if i < 4: g.add(lathe([(.02, -.18), (.1, -.08), (.13, .1), (.13, .13)], 12), 'brass', T(x - s * .24, y + 1.55, 3.6)); g.add(sphere(.075, 10, 8), 'bulb', T(x - s * .24, y + 1.55, 3.75)); light('POINT', (x - s * .32, y + 1.55, 3.95), 34, '#ffb066', .1)
        g.box((x, 23.8, .4), (.14, 15, .8), 'walnut', .02, grain=1); g.box((x, 23.8, 9.2), (.4, 15, .3), 'buff', .04)
    for i in range(6): y = 17.4 + i * 2.5; g.box((CX, y, 9.7), (X1 - X0, .3, .5), 'walnut', .02, grain=0)
    # the proscenium
    W, Hh = 11.4, 6.6; g.wall(X0, X1, 0, 10.8, YP, .5, [(CX - W / 2, CX + W / 2, -1, F + Hh)], 'walnut')
    A = [(CX - W / 2, F), (CX - W / 2, F + Hh), (CX + W / 2, F + Hh), (CX + W / 2, F)]
    for w, d, m in ((.34, .22, 'buff'), (.12, .32, 'brass')): g.add(sweep([(0, 0), (w, 0), (w, d), (0, d)], [(p[0] + (-.02 if p[0] < CX else .02), YP + .5, p[1] + (.02 if p[1] > 2 else 0)) for p in A], up=(0, 1, 0)), m)
    # the stage: boards from here to the far end of the gym
    g.box((CX, (YB + YP) / 2 + .7, F - .03), (X1 - X0, YP - YB + 1.6, .1), 'board', 0, grain=1); g.box((CX, YP + 1.46, F / 2 - .05), (W + 1.2, .08, F), 'walnut', .01, grain=0)
    for i in range(18): x = CX - 5.1 + i * .6; g.add(lathe([(.09, 0), (.09, .06), (.06, .1), (0, .1)], 10), 'brass', T(x, YP + 1.28, F + .02)); g.add(sphere(.045, 8, 6), 'bulb', T(x, YP + 1.24, F + .1))
    light('AREA', (CX, YP + 1.15, F + .16), 120, '#ffb76e', 10, .1, look=(CX, YP - 3, F + 2.4))
    # fly rail, ropes and sandbags in the wing
    for s in (-1, 1):
        x = CX + s * 8.3
        for i in range(7): y = 7.2 + i * 1.05; g.rod((x, y, F + 1), (x, y, 10.6), .02, 'bass', 5); g.cyl((x, y, F + .9 + (i % 3) * .7), .1, .34, 'bassd', seg=10)
        g.rod((x, 7, F + 1.1), (x, 14, F + 1.1), .05, 'steel', 8); g.box((x - s * .5, 8.6, F + .4), (.9, 1.3, .8), 'black', .02); g.box((x - s * .5, 10.6, F + .3), (.7, .7, .6), 'bass', .02)
    for y in (8.2, 10.6, 13): g.rod((X0 + .3, y, 9.1), (X1 - .3, y, 9.1), .05, 'steel', 8)
    for i in range(5):
        x = CX - 4 + i * 2; g.cyl((x, 13, 8.5), .16, .36, 'black', seg=14); g.box((x, 13, 8.98), (.05, .05, .2), 'black', 0)
    mic_stand(g, T(CX - .9, 11.0, F + .02))
    light('SPOT', (CX - 4.5, 27, 9.0), 5200, '#ffe2b8', .2, look=(CX - .9, 11.0, F), angle=11, blend=.35)
    light('SPOT', (CX + 3, 12.6, 8.6), 500, '#ffa45a', .3, look=(CX + .4, 9, F), angle=70, blend=.8)
    # curtains: the tabs tied back, a border over them
    def folds(x0, x1, y, z0, z1, amp, per, m='velvet', tie=None, seg=8):
        n = max(8, int(abs(x1 - x0) / per * seg)); bm = bmesh.new(); uv = bm.loops.layers.uv.new('u'); rows = []; k = 14
        for j in range(k + 1):
            v = j / k; z = z1 + (z0 - z1) * v; r = []
            for i in range(n + 1):
                u = i / n; x = x0 + (x1 - x0) * u
                if tie: s_ = math.exp(-((v - .62) / .2) ** 2) * .62 + max(0, v - .62) * .35; x = tie + (x - tie) * (1 - s_)
                r.append(bm.verts.new((x, y + amp * math.sin(u * abs(x1 - x0) / per * 6.283) * (1 - .3 * (1 - v)), z)))
            rows.append(r)
        for j in range(k):
            for i in range(n):
                f = bm.faces.new([rows[j][i], rows[j + 1][i], rows[j + 1][i + 1], rows[j][i + 1]])
                for l, c in zip(f.loops, [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]): l[uv].uv = (c[0] / seg * per, c[1] / k * abs(z1 - z0))
        r = bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.03); g.add(bm, m)
    folds(CX - 6.4, CX - 2.6, YP - .35, F + .02, F + 7.4, .13, .42, tie=CX - 6.4); folds(CX + 6.4, CX + 2.6, YP - .35, F + .02, F + 7.4, .13, .42, tie=CX + 6.4); folds(CX - 6.4, CX + 6.4, YP - .15, F + 5.5, F + 7.4, .1, .36)
    for s in (-1, 1): folds(CX + s * 8.8, CX + s * 5.2, 9.4, F, 9, .1, .5, 'black'); folds(CX + s * 8.8, CX + s * 5.0, 12, F, 9, .1, .5, 'black')
    g.finish()
def foyer():
    g = Group('foyer', set='hall', imp=.8)
    for x in (X0 - .2, X1 + .2): g.box((x, 33.5, 5.4), (.4, 5, 10.8), 'plas', .02)
    g.box((CX, 33.5, 10.95), (X1 - X0 + .8, 5.4, .3), 'card', .02); g.box((CX, 33.5, 6.2), (X1 - X0, 5, .3), 'plas', 0)
    # floor ramps up from the pavement to the back row
    g.box((CX, 33.6, .45), (X1 - X0, 5.2, 1.0), 'walk', 0, rot=(-.16, 0, 0)); g.box((CX, 33.6, .955), (3.0, 5.2, .03), 'velvet', 0, rot=(-.16, 0, 0))
    g.wall(X0 - .4, X1 + .4, 0, 12.4, YN, .4, [(26.6, 28.8, .2, 3.2), (29.2, 32.8, .2, 3.2), (33.2, 35.4, .2, 3.2)] + [(24.6 + i * 2.56, 26.0 + i * 2.56, 6.6, 9.8) for i in range(6)], 'buff')
    for i in range(6): sash(g, T(25.3 + i * 2.56, YN + .4, 6.6, rz=math.pi), 1.4, 3.2, 'white', 2, 4, i not in (1, 4))
    for i in range(7): g.box((24.0 + i * 2.56 - .0, YN + .48, 8.2), (.34, .2, 4.4), 'plas', .03)
    for z, d, h in ((5.9, .5, .3), (10.6, .6, .5), (12.4, .5, .3)): g.box((CX, YN + .4 + d / 2, z), (X1 - X0 + 1.2, d, h), 'plas', .05)
    # the canopy, its bulbs, and the letterboard round it
    g.box((CX, YN + 2.2, 4.3), (12.4, 3.6, .9), 'black', .03); g.box((CX, YN + 4.03, 4.3), (11.8, .05, .72), 'lit', 0)
    for s in (-1, 1): g.box((CX + s * 6.23, YN + 2.2, 4.3), (.05, 3.2, .72), 'lit', 0)
    for zz in (3.84, 4.76): g.box((CX, YN + 2.2, zz), (12.6, 3.8, .08), 'brass', .01)
    for i in range(24): g.add(sphere(.055, 8, 6), 'bulb', T(CX - 5.75 + i * .5, YN + 3.9, 3.76))
    for i in range(4):
        for k in range(10): g.add(sphere(.05, 8, 6), 'bulb', T(CX - 5.2 + k * 1.15, YN + .8 + i * .8, 3.79))
    light('AREA', (CX, YN + 2.2, 3.7), 420, '#ffbf78', 11, 3, look=(CX, YN + 2.2, 0))
    g.add(text_bm('PennSori', .72, .05, FONT, spacing=1.0), 'black', T(CX, YN + 4.08, 4.3, rz=math.pi) @ UP)
    for s in (-1, 1): g.rod((CX + s * 5, YN + 3.6, 4.7), (CX + s * 5, YN + .45, 7.4), .035, 'black', 6)
    # doors standing open, brass and glass
    for x, s in ((26.6, 1), (28.8, -1), (29.2, 1), (32.8, -1), (33.2, 1), (35.4, -1)):
        X = T(x, YN - .1, .2, rz=(-s * 1.45 if s > 0 else 1.45)); w = 1.05 * s
        for a, b, c, d in ((0, w, 0, .1), (0, w, 2.9, 3.0), (0, w, .9, 1.0)): g.box(((a + b) / 2, 0, (c + d) / 2), (abs(w), .05, d - c), 'brass', .006, X=X)
        for a in (0, w): g.box((a, 0, 1.5), (.07, .05, 3), 'brass', .006, X=X)
        g.box((w / 2, 0, 1.9), (abs(w), .012, 1.9), 'glass', 0, X=X)
    # the box office, a poster frame, a chandelier
    g.box((24.2, 33.2, 1.4), (2.4, 1.8, 2.8), 'walnut', .03, grain=2); g.box((25.42, 33.2, 1.9), (.04, 1.2, 1.0), 'lit', 0)
    for i in range(3): r = .9 - i * .28; g.add(tube([(CX + r * math.cos(a / 24 * 6.283), 33.6 + r * math.sin(a / 24 * 6.283), 5.0 - i * .28) for a in range(24)], .03, 6, closed=True), 'brass'); [g.add(sphere(.055, 8, 6), 'bulb', T(CX + r * math.cos(a / (12 - i * 3) * 6.283), 33.6 + r * math.sin(a / (12 - i * 3) * 6.283), 5.07 - i * .28)) for a in range(12 - i * 3)]
    g.rod((CX, 33.6, 4.4), (CX, 33.6, 6.1), .025, 'brass', 6); light('POINT', (CX, 33.6, 4.8), 260, '#ffb868', .5)
    g.finish()
def gym():
    g = Group('gym', set='hall', imp=1.1); H = 11.4; k = 1.45  # the floor's hatch: radius
    # hardwood, with the round hatch cut under the ring
    hole = [(RIM[0] + 1.05 * math.cos(a / 28 * 6.283), RIM[1] + 1.05 * math.sin(a / 28 * 6.283)) for a in range(28)]
    g.box((CX, (YB - 17.4) / 2, F - .03), (X1 - X0, YB + 17.4, .1), 'board', 0, grain=1); g.add(prism([(X0, YS), (X1, YS), (X1, -17.4), (X0, -17.4)], .1, 0, [hole]), 'board', T(0, 0, F - .08))
    g.add(sweep([(-.05, -.12), (.05, -.12), (.05, .012), (-.05, .012)], [(p[0], p[1], F + .02) for p in hole], True), 'brass')
    z = F + .023; W = .05
    def L(p, m='white', c=False): line(g, p, W, m, z, c, .004)
    cy, key = RIM[1] - .379 - 1.22 + 0, 4.88; by = RIM[1] - .41
    b0 = YS + .6; 
    # paint the key first, then its lines
    kx, kt = 2.44, by + 5.79
    g.add(prism([(RIM[0] - kx, by - 1.0), (RIM[0] + kx, by - 1.0), (RIM[0] + kx, kt), (RIM[0] - kx, kt)], .004, 0, [hole]), 'navy', T(0, 0, z - .004))
    L([(RIM[0] - kx, by - 1.0), (RIM[0] - kx, kt), (RIM[0] + kx, kt), (RIM[0] + kx, by - 1.0)]); L(arc_pts(RIM[0], kt, 1.83, 0, math.pi, 24)); L(arc_pts(RIM[0], RIM[1], 6.75, .22, math.pi - .22, 40)); L([(X0 + 1.0, by - 1.0), (X1 - 1.0, by - 1.0), (X1 - 1.0, YB - .6), (X0 + 1.0, YB - .6)], c=True)
    L([(X0 + 1, -7.6), (X1 - 1, -7.6)]); L(arc_pts(RIM[0], -7.6, 1.83, 0, 6.283 - .13, 40), c=True)
    # walls: white blockwork over a navy dado, clerestory all round, steel trusses
    for s, x in ((-1, X0 - .4), (1, X1)):
        g.wall(YS, YB, F - 1.1, H, x, .4, [(YS + 1.2 + i * 4.5, YS + 4.9 + i * 4.5, 8.4, 10.6) for i in range(6)], 'white', axis='y'); g.box((x + .2 - s * .22, (YS + YB) / 2, F + 1.7), (.06, YB - YS, 3.4), 'navy', .01)
        for i in range(6):
            y0 = YS + 1.2 + i * 4.5
            for j in range(6): g.box((x + .2, y0 + 3.7 * j / 5, 9.5), (.1, .06, 2.2), 'black', 0)
            for zz in (8.45, 9.5, 10.55): g.box((x + .2, y0 + 1.85, zz), (.1, 3.7, .06), 'black', 0)
    g.wall(X0 - .4, X1 + .4, 0, H, YS - .4, .4, [], 'white'); g.box((CX, YS + .04, F + 1.7), (X1 - X0, .06, 3.4), 'navy', .01)
    g.box((CX, YS + .1, F + 1.0), (6.4, .12, 1.9), 'navy', .04)
    for i in range(8): g.box((CX - 2.8 + i * .8, YS + .16, F + 1.0), (.76, .1, 1.86), 'velvet' if False else 'black', .03)
    g.wall(X0 - .4, X1 + .4, 0, H, YB, .3, [(CX - 5.4, CX + 5.4, F, F + 5.6)], 'white')
    g.box((CX, (YS + YB) / 2, H + .1), (X1 - X0 + .8, YB - YS + .4, .25), 'card', 0); g.box((CX, (YS + YB) / 2, H + .3), (X1 - X0 + 1.4, YB - YS + .6, .16), 'slate', .02)
    for i in range(7):
        y = YS + 2 + i * 4.05
        for zz in (H - .15, H - 1.15): g.box((CX, y, zz), (X1 - X0, .14, .12), 'steel', 0)
        for j in range(14): x = X0 + (X1 - X0) * j / 14; w = (X1 - X0) / 14; g.rod((x, y, H - 1.15 if j % 2 else H - .15), (x + w, y, H - .15 if j % 2 else H - 1.15), .035, 'steel', 5)
        if i % 2 == 0:
            for x in (CX - 5, CX, CX + 5): g.add(lathe([(.36, 0), (.33, .16), (.12, .36), (.1, .5), (0, .5)], 20), 'cream', T(x, y + 2, H - 1.75)); g.add(cyl(.32, .02, seg=18), 'cool', T(x, y + 2, H - 1.75)); light('SPOT', (x, y + 2, H - 1.8), 1500, '#fff0dc', .3, look=(x, y + 2, 0), angle=125, blend=.8)
    hoop(g, T(RIM[0], RIM[1], F, rz=math.pi), wall=1.0)
    # benches, a rack of balls, the red door, the clock
    for y in (-14, -10, -3): g.box((X0 + .7, y, F + .42), (.36, 3.2, .06), 'bass', .01, grain=1); [g.box((X0 + .7, y + s * 1.3, F + .2), (.3, .06, .4), 'steel', 0) for s in (-1, 1)]
    g.box((X1 - .03, -14.6, F + 1.1), (.08, 1.1, 2.2), 'red', .01); g.box((X1 - .1, -14.2, F + 1.05), (.05, .3, .06), 'steel', .01)
    g.cyl((CX + 5.4, YS + .06, F + 6.2), .46, .1, 'black', seg=30, axis='y'); g.cyl((CX + 5.4, YS + .15, F + 6.2), .42, .02, 'paper', seg=30, axis='y')
    for a, l in ((.6, .3), (2.2, .2)): g.rod((CX + 5.4, YS + .185, F + 6.2), (CX + 5.4 + l * math.sin(a), YS + .185, F + 6.2 + l * math.cos(a)), .012, 'black', 5)
    X = T(X1 - .8, -8.6, F)
    for zz in (.3, .8, 1.3):
        for s in (-.14, .14): g.rod(X @ V((s, -1, zz)), X @ V((s, 1, zz)), .018, 'steel', 6)
    for s in (-1, 1): g.box((0, s, .75), (.4, .05, 1.5), 'steel', .01, X=X)
    # what's between the court and the room below: joists, a pipe, a ring of light round the shaft
    g.finish()
    s = Group('under', set='den', imp=.7); q = random.Random(3); z0 = -1.8; C = [(RIM[0] + 1.12 * math.cos(a / 28 * 6.283), RIM[1] + 1.12 * math.sin(a / 28 * 6.283)) for a in range(29)]
    bm = bmesh.new(); r = [[bm.verts.new((*c, zz)) for c in C[:-1]] for zz in (z0, F - .1)]
    for i in range(28): bm.faces.new([r[0][i], r[1][i], r[1][(i + 1) % 28], r[0][(i + 1) % 28]])
    s.add(bm, 'strata', uv='box')
    for zz in (F - .5, F - 1.3, F - 2.1): s.add(tube([(RIM[0] + 1.08 * math.cos(a / 28 * 6.283), RIM[1] + 1.08 * math.sin(a / 28 * 6.283), zz) for a in range(28)], .035, 6, closed=True), 'brass')
    s.finish()
def shellout():
    """The outside of the hall: brick, a cornice, buttresses, a painted sign for nobody."""
    g = Group('hallout', set='city', imp=.8)
    for s, x in ((-1, X0 - .5), (1, X1 + .5)):
        g.box((x, 20.9, 5.3), (.2, 30, 10.7), 'brick', .02); g.box((x, 20.9, 10.9), (.5, 30.4, .4), 'buff', .04); g.box((x, 20.9, .4), (.4, 30.2, .8), 'buff', .03)
        g.wall(YS, YB, 0, 11.4, x - .1, .2, [(YS + 1.2 + i * 4.5, YS + 4.9 + i * 4.5, 8.4, 10.6) for i in range(6)], 'brick', axis='y'); g.box((x, (YS + YB) / 2, 11.5), (.5, YB - YS + .4, .3), 'buff', .03)
        for i in range(13): y = YS + .6 + i * 4.5; (y < 35) and g.box((x + s * .2, y, 4.9), (.4, .8, 9.8), 'brick', .03)
    g.box((CX, YS - .5, 5.6), (X1 - X0 + 1.2, .2, 11.4), 'brick', .02)
    for x, y in ((25, 24), (36, 27), (28, 19)): g.box((x, y, 11.8), (2.2, 1.6, 1.4), 'card', .03); g.cyl((x + 1.8, y + .6, 11.1), .2, 1.7, 'steel', seg=12)
    g.finish()
