from room import *
def build():
    ex = os.environ.get('EX') == '1'
    # Hey Day: the walls are the class's own red, and the plinth is College Green
    world((.86, .92, 1.0), 4.2); mat('plas', 'painted_plaster_wall', color='#ad1a20', sat=.2, rough=.9, nor=.35); mat('floor', 'smooth_concrete_floor', color=(1.75, 1.66, 1.5), sat=.4, rmul=.55, nor=.2, scale=1.3); mat('cast', 'concrete_slab_wall_02', color=(1.7, 1.62, 1.5), sat=.4, rough=.85)
    mat('clay', 'plastered_wall_02', color=(.70, .30, .19), sat=.55, rough=.72, nor=.3, scale=.5); mat('lime', 'plastered_wall_02', color=(1.08, 1.0, .86), sat=.75, rough=.78, nor=.35, scale=.6); mat('turf', 'forest_ground_04', color=(.42, .62, .16), rough=.95, nor=.6)
    mat('straw', files=straw(), dim=(.072, .072), web=512); mat('rb_red', color='#b8181f', rough=.5); mat('rb_white', color='#f1ece0', rough=.55); mat('rb_blue', color='#1b2f6b', rough=.5); mat('hickory', color='#a8712f', rough=.42)
    stock('plas', 'floor', 'cast', 'lime', 'clay', 'slate', 'brass', 'steel', 'blacksteel', 'ink', 'alab', 'oak', 'ando')
    W = Group('walls', imp=.7); F = Group('floor', imp=1.0); R = Group('roof', imp=.45); P = Group('plinth', imp=1.6)
    hall(W, F, -7.6, 7.6, -11, 5.2, 8.4, door_in=(-1.1, 1.1, 2.9), door_out=(-.55, .55, 2.2))
    beams(R, -7.6, 7.6, -11, 5.2, 8.4, 13)
    # the plinth: a low black slab, a brass datum let into it
    P.box((0, .2, .1), (9.4, 3.4, .16), 'ink', .006); P.box((0, .2, .182), (9.0, 3.0, .006), 'ando', 0)
    for s in (-1, 1): P.box((s * 2.60, .2, .187), (4.12, 3.32, .012), 'turf', 0)
    for n, f in (('hat', boater), ('cane', cane)): q = Group(n, dyn=True); f(q); q.finish()
    PIECES = []
    def piece(fn, pivot, off, rot=(0, 0, 0), order=0, hang=True):
        i = len(PIECES); g = Group(f'p{i}', dyn=True, pivot=pivot, angle=30); fn(g); o = g.finish()
        if ex: o.location = V(pivot) + V(off); o.rotation_euler = rot
        PIECES.append([*[round(v, 3) for v in (*pivot, *off, *rot, order)], 1 if hang else 0])
    U = T(0, 0, 0) @ UP; Z0 = .185; D = .62  # stones run from y = -D/2 to D/2, front to -Y
    ext = lambda poly, d, y, bev=.006, holes=(): (prism(poly, d, bev, holes), T(0, y + d, 0) @ UP)
    aw, sp, ri = .62, 1.0, .62
    r = random.Random(4)
    # ── piers, three courses each ──
    for s in (-1, 1):
        for c in range(3):
            z = Z0 + c * .34
            def f(g, s=s, z=z, c=c):
                g.box((s * 1.02, 0, z + .17), (.76, D, .334), 'lime', .012, off=(c * 1.7, s))
                for k in range(3): g.add(tube([(s * (.64 - k * .012 - .0), -D / 2 + .05 + k * .075, z + .003), (s * (.64 - k * .012), -D / 2 + .05 + k * .075, z + .331)], .026, 12), 'lime')
            piece(f, (s * 1.02, 0, z + .17), (s * (1.1 + c * .28), -.35 + c * .2, .5 + c * .62), (0, 0, s * .35), order=c * .5)
    # ── the arch: eleven wedges, dropped in from the springing up, the key last ──
    inn = gothic(aw * 2, sp - .0, ri, 8); out_ = gothic((aw + .3) * 2, sp, ri + .31, 8)
    def on(poly, t):
        L = [0]; 
        for a, b in zip(poly, poly[1:]): L.append(L[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
        q = t * L[-1]
        for i in range(len(L) - 1):
            if q <= L[i + 1] + 1e-9: k = (q - L[i]) / max(1e-9, L[i + 1] - L[i]); return (poly[i][0] + (poly[i + 1][0] - poly[i][0]) * k, poly[i][1] + (poly[i + 1][1] - poly[i][1]) * k)
    crop = lambda P_: [p for p in P_ if p[1] >= sp - 1e-3] or P_
    inn, out_ = crop(inn), crop(out_); n = 11
    for i in range(n):
        a, b = i / n, (i + 1) / n; k = 5; q = [on(inn, a + (b - a) * j / k) for j in range(k + 1)] + [on(out_, b - (b - a) * j / k) for j in range(k + 1)]; q = [(x, z + Z0 + .02) for x, z in q]; cx = sum(p[0] for p in q) / len(q); cz = sum(p[1] for p in q) / len(q); m = abs(i - 5) / 5
        def f(g, q=q):
            bm, X = ext(q, D + .05, -D / 2 - .05, .01); g.add(bm, 'lime', X)
        d = V((cx, 0, cz - Z0 - sp + .15)).normalized(); piece(f, (cx, 0, cz), (d.x * (1.0 + .5 * m), -.95 + .3 * m, d.z * 1.0 + 1.15), (0, (cx) * .8, 0), order=2 + (1 - m) * 1.4)
    # ── spandrels, either side of the arch ──
    for s in (-1, 1):
        o = [p for p in out_ if p[0] * s >= -1e-6]; o = sorted(o, key=lambda p: p[1]); poly = [(s * 1.4, sp + Z0 + .02), *[(p[0] + s * .006, p[1] + Z0 + .024) for p in o], (s * .003, 2.13 + Z0), (s * 1.4, 2.13 + Z0)]
        if s < 0: poly = poly[::-1]
        piece(lambda g, poly=poly: g.add(*(lambda t: (t[0], 'clay', t[1]))(ext(poly, D - .04, -D / 2 + .02, .006))), (s * 1.05, 0, 1.75 + Z0), (s * 1.7, .5, 1.0), (0, 0, s * -.5), order=3.6)
    # ── a carved band: eight blind arches ──
    zb = 2.15 + Z0
    def band(g):
        hs = [[(x + (-1.225 + .35 * i), z * .82 + zb + .05) for x, z in gothic(.24, .14, .13, 5)] for i in range(8)]
        bm, X = ext([(-1.42, zb), (1.42, zb), (1.42, zb + .34), (-1.42, zb + .34)], .1, -D / 2 - .03, .004, hs); g.add(bm, 'lime', X); g.box((0, .02, zb + .17), (2.84, D - .1, .34), 'lime', .006)
        for z in (zb + .012, zb + .33): g.box((0, -.02, z), (2.92, D + .08, .035), 'lime', .012)
    piece(band, (0, 0, zb + .17), (0, -1.5, 1.6), (.5, 0, 0), order=4.4)
    # ── the great window: its stone, its tracery, its lit alabaster ──
    zw = zb + .355; wh = 1.12
    def wall_(g): bm, X = ext([(-1.4, zw), (1.4, zw), (1.4, zw + wh), (-1.4, zw + wh)], D - .06, -D / 2 + .03, .006, [[(-.72, zw + .14), (.72, zw + .14), (.72, zw + .98), (-.72, zw + .98)]]); g.add(bm, 'clay', X)
    piece(wall_, (0, 0, zw + .56), (0, 1.35, .9), (0, 0, 0), order=5)
    def frame(g):
        bm, X = ext([(-.84, zw + .05), (.84, zw + .05), (.84, zw + 1.07), (-.84, zw + 1.07)], .16, -D / 2 - .04, .012, [[(-.70, zw + .16), (.70, zw + .16), (.70, zw + .96), (-.70, zw + .96)]]); g.add(bm, 'lime', X)
        for i in range(1, 4): g.box((-.7 + .35 * i, -D / 2 + .06, zw + .56), (.045, .08, .8), 'lime', .012)
        g.box((0, -D / 2 + .06, zw + .66), (1.4, .075, .04), 'lime', .01)
    piece(frame, (0, 0, zw + .56), (0, -1.9, 1.9), (0, 0, 0), order=6)
    def glow(g):
        g.box((0, -D / 2 + .13, zw + .56), (1.42, .02, .82), 'alab', 0)
        for i in range(1, 12): g.box((-.71 + i * 1.42 / 12, -D / 2 + .117, zw + .56), (.006, .006, .82), 'brass', 0)
        for i in range(1, 7): g.box((0, -D / 2 + .117, zw + .15 + i * .117), (1.42, .006, .006), 'brass', 0)
    piece(glow, (0, 0, zw + .56), (0, -1.15, 2.7), (0, 0, 0), order=5.6)
    # ── the top storey, its two windows, the parapet ──
    zt = zw + wh + .02
    def top(g):
        hs = [[(s * .62 - .36, zt + .16), (s * .62 + .36, zt + .16), (s * .62 + .36, zt + .62), (s * .62 - .36, zt + .62)] for s in (-1, 1)]; bm, X = ext([(-1.4, zt), (1.4, zt), (1.4, zt + .8), (-1.4, zt + .8)], D - .06, -D / 2 + .03, .006, hs); g.add(bm, 'clay', X)
        for s in (-1, 1):
            bm, X = ext([(s * .62 - .43, zt + .09), (s * .62 + .43, zt + .09), (s * .62 + .43, zt + .7), (s * .62 - .43, zt + .7)], .12, -D / 2 - .02, .01, [[(s * .62 - .35, zt + .17), (s * .62 + .35, zt + .17), (s * .62 + .35, zt + .61), (s * .62 - .35, zt + .61)]]); g.add(bm, 'lime', X)
            for i in (-1, 1): g.box((s * .62 + i * .117, -D / 2 + .05, zt + .39), (.035, .06, .44), 'lime', .008)
            g.box((s * .62, -D / 2 + .1, zt + .39), (.72, .015, .46), 'alab', 0)
    piece(top, (0, 0, zt + .4), (0, .4, 2.3), (0, 0, 0), order=6.8)
    zp = zt + .82
    piece(lambda g: (g.box((0, 0, zp + .06), (2.94, D + .1, .12), 'lime', .02), g.box((0, 0, zp + .19), (2.8, D, .16), 'lime', .008)), (0, 0, zp + .12), (0, -.7, 2.55), (-.35, 0, 0), order=7.6)
    for i in range(5): piece(lambda g, i=i: (g.box((-1.12 + i * .56, 0, zp + .40), (.33, D - .04, .25), 'lime', .008), g.box((-1.12 + i * .56, 0, zp + .54), (.38, D + .03, .05), 'lime', .012)), (-1.12 + i * .56, 0, zp + .42), ((i - 2) * .5, 0, 2.3 + .28 * abs(i - 2)), (0, 0, (i - 2) * .3), order=8.2 + .12 * abs(i - 2))
    # ── four turrets, in drums ──
    H_ = [.62, .74, .74, .74, .74, .66]
    for sx in (-1, 1):
        for sy in (-1, 1):
            z = Z0; x, y = sx * 1.62, sy * .3
            octa = lambda r_: [(r_ * math.cos(math.pi / 8 + i * math.pi / 4), r_ * math.sin(math.pi / 8 + i * math.pi / 4)) for i in range(8)]
            for k, h in enumerate(H_):
                def f(g, z=z, k=k, h=h, x=x, y=y, sx=sx):
                    g.add(prism(octa(.265), h - .004, .004), 'clay', T(x, y, z), smooth=False); g.add(prism(octa(.295 if k else .33), .06 if k else .16, .012), 'lime', T(x, y, z), smooth=False)
                    if k in (1, 3, 5): g.box((x, y - .245, z + h * .55), (.09, .03, .3), 'ink', .004); g.box((x, y - .252, z + h * .55 + .17), (.13, .04, .04), 'lime', .008); g.box((x, y - .252, z + h * .55 - .17), (.13, .04, .04), 'lime', .008)
                piece(f, (x, y, z + h / 2), (sx * (.9 + .22 * k), sy * .5 - .2 + .1 * ((k * 5) % 3), .35 + k * .42), (0, 0, sx * (.8 + .3 * k)), order=.4 + k * 1.35 + (0 if sy < 0 else .35)); z += h
            def cap(g, z=z, x=x, y=y):
                g.add(prism(octa(.325), .07, .014), 'lime', T(x, y, z), smooth=False); g.add(lathe([(.27, 0), (.262, .05), (.2, .3), (.1, .55), (.03, .72), (.022, .76)], 8), 'slate', T(x, y, z + .07, rz=math.pi / 8), smooth=False)
                g.add(lathe([(0, 0), (.03, .01), (.016, .05), (.046, .09), (.05, .115), (.04, .145), (.012, .17), (.008, .3), (0, .31)], 20), 'brass', T(x, y, z + .82), uv='keep')
            piece(cap, (x, y, z + .3), (sx * 1.7, sy * .4, 1.55 + (.4 if sy > 0 else 0)), (0, 0, 2.2 * sx), order=9 + (0 if sy < 0 else .3))
    # ── the wings: three floors of wall, a slate roof, one dormer ──
    for s in (-1, 1):
        x0, x1 = 1.9, 4.3; hf = .86
        for f_ in range(3):
            z = Z0 + f_ * (hf + .004); xs = [2.5, 3.1, 3.7]
            def f(g, z=z, f_=f_, s=s):
                hs = [[(s * x - .16, z + .22), (s * x + .16, z + .22), (s * x + .16, z + .66), (s * x - .16, z + .66)] for x in xs]; bm, X = ext([(s * x0, z), (s * x1, z), (s * x1, z + hf), (s * x0, z + hf)][::s], .5, -.18, .006, hs); g.add(bm, 'clay', X)
                for x in xs:
                    bm, X = ext([(s * x - .21, z + .16), (s * x + .21, z + .16), (s * x + .21, z + .72), (s * x - .21, z + .72)], .07, -.215, .008, [[(s * x - .155, z + .225), (s * x + .155, z + .225), (s * x + .155, z + .655), (s * x - .155, z + .655)]]); g.add(bm, 'lime', X); g.box((s * x, -.15, z + .44), (.022, .04, .43), 'lime', .005); g.box((s * x, -.15, z + .52), (.31, .035, .02), 'lime', .005)
                    g.box((s * x, -.1, z + .44), (.32, .012, .44), 'alab' if r.random() < .34 else 'ink', 0)
                g.box((s * (x0 + x1) / 2, .05, z + .03), (x1 - x0 + .03, .57, .06 if f_ else .14), 'lime', .012)
            piece(f, (s * 3.1, .07, z + hf / 2), (s * (.75 + .55 * f_), .9 - .75 * f_, .55 + .85 * f_), (0, 0, s * (-.22 + .22 * f_)), order=1.2 + f_ * 1.5)
        z = Z0 + 3 * (hf + .004)
        piece(lambda g, z=z, s=s: g.box((s * 3.1, .07, z + .04), (2.5, .62, .08), 'lime', .015), (s * 3.1, .07, z + .04), (s * 1.5, .5, 1.9), (0, .12 * s, 0), order=5.6)
        def roof(g, z=z, s=s):
            bm = prism([(-.36, 0), (.36, 0), (0, .62)], 2.44, .004); g.add(bm, 'slate', T(s * 3.1 - 1.22, .07, z + .085) @ M(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
        piece(roof, (s * 3.1, .07, z + .35), (s * 1.0, .2, 2.7), (0, s * -.2, 0), order=6.4)
        def dorm(g, z=z, s=s):
            bm, X = ext([(s * 3.1 - .24, z + .08), (s * 3.1 + .24, z + .08), (s * 3.1 + .24, z + .42), (s * 3.1, z + .72), (s * 3.1 - .24, z + .42)], .4, -.30, .006); g.add(bm, 'clay', X); g.box((s * 3.1, -.305, z + .29), (.22, .014, .26), 'alab', 0); bm, X = ext([(s * 3.1 - .155, z + .12), (s * 3.1 + .155, z + .12), (s * 3.1 + .155, z + .46), (s * 3.1 - .155, z + .46)], .04, -.33, .006, [[(s * 3.1 - .11, z + .165), (s * 3.1 + .11, z + .165), (s * 3.1 + .11, z + .415), (s * 3.1 - .11, z + .415)]]); g.add(bm, 'lime', X)
        piece(dorm, (s * 3.1, -.1, z + .4), (s * .7, -1.5, 2.3), (0, 0, s * .4), order=7.4)
        piece(lambda g, z=z, s=s: (g.box((s * 4.02, .07, z + .62), (.22, .3, 1.1), 'clay', .006), g.box((s * 4.02, .07, z + 1.19), (.28, .36, .06), 'lime', .012), *[g.add(cyl(.045, .16, seg=16), 'clay', T(s * 4.02, .07 + q, z + 1.22)) for q in (-.08, .08)]), (s * 4.02, .07, z + .7), (s * 1.7, .2, 2.0), (0, 0, s * .9), order=8)
    # the hoist: a black steel frame under the beams, with a drum over every stone
    for x in (-5.4, 0, 5.4): R.box((x, .1, 8.12), (.1, 4.4, .16), 'blacksteel', .004)
    for y in (-1.6, -.5, .6, 1.7): R.box((0, y, 7.98), (11.6, .07, .12), 'blacksteel', .004)
    light('SUN', (0, 0, 20), 11.4, '#ffe6c4', .012, look=(4.3, 5.6, 20 - 7.4), bake='bounce')
    finish(W, F, R, P)
    return dict(cams=[((-1.6, -8.6, 1.55), (.5, .6, 2.75), 24), ((-4.6, -5.6, 1.6), (.4, 0, 2.2), 28), ((2.4, -3.0, 1.2), (.2, 0, 2.3), 30)], probe=(0, -3.4, 2.0), lm=dict(main=(3072, 48)), exposure=-.9, extra=dict(pieces=PIECES, sun=[-4.3, -5.6, 7.4]))
if __name__ == '__main__': run('gate', build, OUT)
