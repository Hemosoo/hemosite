import sys; sys.path.insert(0, __file__.rsplit('/', 2)[0])
from kit import *; from mats import common
WIN = []  # glazed openings: centre, width, height, on
def window(g, f, x, y, z, w, h, lights=2, transom=True, face=1, on=None, lat=True):
    """A mullioned window in a limestone surround, standing proud of the brick. (x, z): bottom centre."""
    s = .16
    for sx in (-1, 1):
        g.box((x + sx * (w / 2 + s / 2 - .02), y - .03, z + h / 2), (s, .34, h + .02), 'lime', .012)
        # quoins: long and short stones bonding into the brick
        for i in range(int(h / .42)):
            if i % 2 == 0: g.box((x + sx * (w / 2 + s + .06), y - .015, z + .21 + i * .42), (.16, .1, .36), 'lime', .01)
    g.box((x, y - .07, z - .09), (w + .62, .42, .16), 'lime', .02)          # sill
    g.box((x, y - .03, z + h + .1), (w + .34, .34, .22), 'lime', .012)       # head
    g.add(sweep([(0, 0), (.07, 0), (.09, .04), (.09, .08), (0, .1)], [(x + w / 2 + .3, y - .14, z + h - .18), (x + w / 2 + .3, y - .14, z + h + .24), (x - w / 2 - .3, y - .14, z + h + .24), (x - w / 2 - .3, y - .14, z + h - .18)], up=(0, -1, 0)), 'lime', uv='keep')
    for i in range(1, lights): g.box((x - w / 2 + w * i / lights, y + .1, z + h / 2), (.1, .16, h), 'lime', .02)
    if transom: g.box((x, y + .1, z + h * .64), (w, .15, .09), 'lime', .02)
    if lat:
        pw = w / lights
        for i in range(lights):
            cx = x - w / 2 + pw * (i + .5)
            for a in (-1 / 6, 1 / 6): f.box((cx + a * pw, y + .16, z + h / 2), (.014, .012, h), 'lead', 0)
            n = max(3, round(h / .3))
            for j in range(1, n): f.box((cx, y + .16, z + h * j / n), (pw, .012, .014), 'lead', 0)
    st_on = on if on is not None else (1 if random.random() < .42 else 0)
    WIN.append([round(v, 3) for v in (x, y + .17, z + h / 2, w, h)] + [round(st_on * random.uniform(.45, 1.0), 2), lights])
def octa(r): return [(r * math.cos(math.pi / 8 + i * math.pi / 4), r * math.sin(math.pi / 8 + i * math.pi / 4)) for i in range(8)]
def turret(g, x, y, H, r=1.25):
    g.add(prism(octa(r), H), 'brick', T(x, y, 0), off=(0, 0))
    g.add(prism(octa(r + .14), .9, .03), 'lime', T(x, y, 0)); 
    for z in (.9, 4.9, 8.9, 13.2, H - 1.5): g.add(prism(octa(r + .1), .2, .04), 'lime', T(x, y, z))
    # stone bands and slit windows
    for k, z in enumerate((6.4, 10.6, 15.0)):
        for a in range(8):
            if a % 2 == 0: continue
            t = a * math.pi / 4; R = r * math.cos(math.pi / 8)
            X = T(x + R * math.cos(t), y + R * math.sin(t), z, rz=t)
            g.box((0, 0, .6), (.12, .42, 1.3), 'lime', .02, X=X); g.box((.05, 0, .6), (.06, .2, 1.0), 'lead', 0, X=X)
    # parapet: merlons and an ogee stone cap with a finial
    for a in range(8):
        t = a * math.pi / 4; R = r * math.cos(math.pi / 8)
        g.box((0, 0, .4), (.24, .6, .8), 'lime', .02, X=T(x + R * math.cos(t), y + R * math.sin(t), H, rz=t))
    prof = [(r * .86, 0), (r * .9, .25), (r * .84, .7), (r * .62, 1.25), (r * .36, 1.75), (r * .2, 2.3), (r * .13, 2.9), (r * .1, 3.2)]
    g.add(lathe(prof, 8), 'lime', T(x, y, H + .1, rz=math.pi / 8), uv='box', smooth=False)
    g.add(lathe([(0, 0), (.16, .03), (.22, .14), (.12, .25), (.17, .36), (.06, .5), (0, .95)], 12), 'lime', T(x, y, H + 3.25), uv='keep')
def lamp(g, x, y, z=0):
    """A lamp post after the ones on the walk: fluted iron, a four-sided lantern."""
    g.add(lathe([(0, 0), (.2, 0), (.2, .12), (.15, .16), (.14, .42), (.1, .5), (.075, .62), (.06, 1.6), (.05, 3.0), (.075, 3.04), (.05, 3.1), (.1, 3.2), (.05, 3.24), (0, 3.24)], 16), 'iron', T(x, y, z), uv='keep')
    for a in range(4):
        t = a * math.pi / 2 + math.pi / 4
        g.rod((x + .1 * math.cos(t), y + .1 * math.sin(t), z + 3.24), (x + .19 * math.cos(t), y + .19 * math.sin(t), z + 3.72), .011, 'iron', 6)
    g.add(lathe([(.2, 0), (.24, .02), (.2, .06), (.1, .2), (.05, .26), (.05, .3), (.02, .36), (0, .44)], 4), 'iron', T(x, y, z + 3.72, rz=math.pi / 4), uv='box', smooth=False)
    g.add(lathe([(.09, 0), (.165, .44)], 4), 'lampglass', T(x, y, z + 3.27, rz=math.pi / 4), uv='box', smooth=False)
    light('POINT', (x, y, z + 3.5), 210, '#ffb561', .12)
def bench(g, x, y, rz):
    X = T(x, y, 0, rz=rz)
    for i in range(5): g.box((0, -.2 + i * .1, .45), (1.7, .075, .035), 'oakd', .008, X=X, grain=0)
    for i in range(4): g.box((0, .27 + i * .02, .56 + i * .1), (1.7, .03, .075), 'oakd', .008, X=X, grain=0)
    for s in (-.72, .72):
        for a, b in (((s, -.2, 0), (s, -.2, .43)), ((s, .22, 0), (s, .36, .92)), ((s, -.24, .43), (s, .28, .43)), ((s, -.2, .43), (s, -.2, .66)), ((s, -.22, .66), (s, .3, .66))):
            g.rod(X @ V(a), X @ V(b), .022, 'iron', 8)
def build():
    global WIN; WIN.clear()
    world(hdri='qwantani_dusk_2_puresky', strength=.3, rot=2.2)
    common('brick', 'lime', 'slate', 'walk', 'pave', 'soil', 'bark', 'iron', 'lead', 'oakd', 'brass')
    mat('lampglass', color='#ffe0b0', rough=.4, emit='#ffb866', power=14); mat('grass', color='#26341a', rough=1)
    mat('straw', color='#c9a868', rough=.8); mat('ribbonr', color='#8f1420', rough=.6); mat('ribbonb', color='#16285a', rough=.6)
    mat('kerb', 'concrete_pavement', color=(1, .98, .94)); mat('bake_win', color='#000000', emit='#ff9c48', power=2.2)
    T_ = Group('tower', imp=1.15); L_ = Group('lead', imp=.35); W = Group('wings', imp=.75); G = Group('ground', imp=1.0); P = Group('props', imp=1.3)
    # ── gate tower: 9 m across, an arch through it ──
    hw, D, H = 4.4, 7.0, 17.0; aw, spr, rise = 3.9, 2.7, 1.75
    arch = gothic(aw, spr, rise, 10)
    face = [(-hw, 0)] + [(hw, 0)] + [(hw, H), (-hw, H)]
    notch = [(-hw, 0), (-aw / 2, 0)] + [p for p in arch[::-1][1:-1]] + [(aw / 2, 0), (hw, 0), (hw, 7.2), (-hw, 7.2)]
    for y0, fl in ((0, 1), (D - .8, 0)): T_.add(prism(notch, .8), 'brick', T(0, y0 + .8, 0) @ UP, off=(0, 0))
    # the big window over the arch, and the storey above it
    holes = [(-1.7, 1.7, 8.2, 11.6), (-2.5, -.35, 13.4, 15.2), (.35, 2.5, 13.4, 15.2)]
    T_.wall(-hw, hw, 7.2, H, 0, .8, holes, 'brick'); T_.box((0, D - .4, (7.2 + H) / 2), (2 * hw, .8, H - 7.2), 'brick', 0, off=(0, 0))
    for s in (-1, 1): T_.box((s * (hw - .3), D / 2, H / 2), (.6, D, H), 'brick', 0, off=(0, 0))
    T_.box((0, D / 2, H - .3), (2 * hw, D, .2), 'slate', 0)
    window(T_, L_, 0, 0, 8.2, 3.4, 3.4, 4, True, on=1); window(T_, L_, -1.42, 0, 13.4, 2.15, 1.8, 3, False, on=1); window(T_, L_, 1.42, 0, 13.4, 2.15, 1.8, 3, False, on=0)
    # stone porch around the arch: stepped orders and a hood
    for k, (o, dy) in enumerate(((.0, .0), (.22, -.12), (.44, -.24))):
        g2 = gothic(aw + 2 * o, spr, rise + o * .8, 14)
        T_.add(sweep([(0, 0), (0, .2), (.05, .26), (.12, .26), (.16, .2), (.24, .2), (.24, 0)], [(x, dy, z) for x, z in g2], up=(0, -1, 0)), 'lime', uv='keep')
    hood = gothic(aw + 1.5, spr, rise + .72, 14)[2:-2]
    T_.add(sweep([(0, 0), (0, .22), (.06, .3), (.14, .3), (.2, .16), (.2, 0)], [(x, -.3, z) for x, z in hood], up=(0, -1, 0)), 'lime', uv='keep')
    # spandrel panel, tracery panels and shields above the arch
    T_.box((0, -.1, 6.3), (7.2, .28, 1.5), 'lime', .03)
    for i in range(9):
        x = -3.2 + i * .8
        T_.add(sweep([(0, 0), (0, .06), (.05, .06), (.05, 0)], [(x + px, -.24, 5.72 + pz) for px, pz in gothic(.6, .62, .4, 5)], closed=True, up=(0, -1, 0)), 'lime', uv='keep')
    sh = [(-.34, .4), (.34, .4), (.34, 0), (.22, -.3), (0, -.48), (-.22, -.3), (-.34, 0)]
    for x in (-2.65, 2.65): T_.add(prism(sh[::-1], .12, .02), 'lime', T(x, -.04, 4.85) @ UP); T_.box((x, -.17, 4.9), (.42, .05, .1), 'lime', .02)
    for z in (5.42, 7.12, 12.5, 16.1): T_.box((0, -.1, z), (2 * hw, .34, .2), 'lime', .04)
    # parapet
    for i in range(7): T_.box((-3.3 + i * 1.1, .15, H + .55), (.62, .4, 1.1), 'lime', .03)
    T_.box((0, .15, H + .1), (2 * hw, .5, .3), 'lime', .03)
    for sx in (-1, 1): turret(T_, sx * (hw + .35), .1, 18.2)
    # passage: vault, ribs, paving, a lantern
    N = 10; vault = gothic(aw, spr, rise, N)
    bm = bmesh.new(); r0 = [bm.verts.new((x, .7, z)) for x, z in vault]; r1 = [bm.verts.new((x, D - .7, z)) for x, z in vault]
    for i in range(len(vault) - 1): bm.faces.new([r0[i], r0[i + 1], r1[i + 1], r1[i]][::1])
    bm.normal_update(); T_.add(bm, 'lime', flip=bm.faces[:][len(vault) // 2].normal.z > 0)
    for k in range(5): T_.add(sweep([(-.14, 0), (-.1, .1), (.1, .1), (.14, 0)], [(x * .985, .9 + k * 1.3, z * .985) for x, z in vault], up=(0, 1, 0)), 'lime', uv='keep')
    P.rod((0, 3.4, 4.35), (0, 3.4, 3.75), .012, 'iron', 6); P.add(lathe([(.02, 0), (.13, .02), (.17, .42), (.05, .56), (0, .6)], 6), 'lampglass', T(0, 3.4, 3.2), uv='box', smooth=False)
    light('POINT', (0, 3.4, 3.1), 90, '#ffb066', .15)
    # ── wings: three storeys, gabled dormers ──
    def wing(sx, x0, x1, y, seed):
        random.seed(seed); a, b = (x0, x1) if sx > 0 else (-x1, -x0); H2 = 10.4; bays = int((x1 - x0) / 3.3); hs = []; dw = (b - a) / bays
        for f in range(3):
            for i in range(bays):
                cx = a + dw * (i + .5)
                if f == 0 and i == bays // 2: continue
                z = 1.3 + f * 3.15; hs.append((cx - .8, cx + .8, z, z + 1.75)); window(W, L_, cx, y, z, 1.6, 1.75, 3 if f == 1 else 2, lat=(x0 < 14 or f < 2))
        cx = a + dw * (bays // 2 + .5); door = (cx - .7, cx + .7, 0, 2.7); hs.append(door)
        W.wall(a, b, 0, H2, y, .5, hs, 'brick')
        # entry: stone doorcase, oak door, steps, a lantern
        for s in (-1, 1): W.box((cx + s * .85, y - .08, 1.4), (.32, .5, 2.8), 'lime', .03)
        W.box((cx, y - .1, 2.95), (2.3, .56, .36), 'lime', .04); W.box((cx, y + .22, 1.35), (1.4, .1, 2.7), 'oakd', .01, grain=2)
        for k in range(3): W.box((cx, y - .5 - .3 * (2 - k), .09 + k * .16), (2.4 - k * .1, .9, .17), 'lime', .02)
        W.box((cx, y - .2, 2.45), (.2, .2, .3), 'lampglass', .02); light('POINT', (cx, y - .5, 2.4), 60, '#ffae60', .1)
        for z in (.55, 4.12, 7.28): W.box(((a + b) / 2, y - .05, z), (b - a, .2, .16 if z > 1 else .3), 'lime', .03)
        W.box(((a + b) / 2, y - .08, .2), (b - a, .3, .5), 'lime', .03)
        # carved bosses along the string course
        for i in range(bays + 1):
            bm = sphere(.17, 10, 8); 
            for v in bm.verts: v.co *= 1 + random.uniform(-.22, .22)
            W.add(bm, 'lime', T(a + dw * i, y - .2, 7.28))
        W.box(((a + b) / 2, y + .1, H2 + .12), (b - a, .75, .26), 'lime', .04)
        # roof, gables
        rp = [(0, 0), (5.2, 4.2), (10.4, 0)]
        bm = prism([(0, 0), (10.4, 0), (5.2, 4.4)], b - a); W.add(bm, 'slate', T(a, y + .1, H2 + .2) @ M(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
        for i in range(0, bays, 2):
            cx = a + dw * (i + .5)
            if i == bays // 2: continue
            W.add(prism([(-1.45, 0), (1.45, 0), (1.45, 1.6), (0, 3.5), (-1.45, 1.6)], 2.6), 'brick', T(cx, y + 2.7, H2 + .2) @ UP, off=(0, 0))
            for s in (-1, 1): W.add(sweep([(-.12, -.05), (-.12, .3), (.12, .3), (.12, -.05)], [(cx + s * 1.6, y + .1, H2 + 1.65), (cx, y + .1, H2 + 3.75)][::s], up=(0, -1, 0)), 'lime', uv='keep')
            window(W, L_, cx, y - .13, H2 + .55, 1.3, 1.4, 2, lat=False)
        # a chimney
        W.box((a + (b - a) * .72, y + 6, H2 + 4.6), (1.5, .9, 3.4), 'brick', 0, off=(0, 0)); W.box((a + (b - a) * .72, y + 6, H2 + 6.35), (1.7, 1.1, .3), 'lime', .04)
    wing(1, 6.0, 29, 1.6, 3); wing(-1, 6.0, 29, 1.6, 5)
    # through the arch: the inner court, and the range that closes it
    fy = 33; hs = []
    for f in range(3):
        for i in range(9):
            cx = -13.2 + i * 3.3; z = 1.3 + f * 3.15
            if i == 4 and f == 0: continue
            hs.append((cx - .8, cx + .8, z, z + 1.75)); window(W, L_, cx, fy, z, 1.6, 1.75, 2, lat=False, on=(None if abs(i - 4) > 1 else 1))
    hs.append((-1.1, 1.1, 0, 3.0)); W.wall(-15, 15, 0, 10.4, fy, .5, hs, 'brick'); W.box((0, fy + .3, 1.5), (2.2, .1, 3), 'oakd', .01, grain=2); W.box((0, fy - .1, 3.2), (2.9, .5, .4), 'lime', .04)
    for z in (.4, 4.12, 7.28, 10.5): W.box((0, fy - .06, z), (30, .24, .2), 'lime', .03)
    W.add(prism([(0, 0), (10.4, 0), (5.2, 4.4)], 30), 'slate', T(-15, fy + .1, 10.6) @ M(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
    G.add(plane(3.2, 27, 3, 20), 'walk', T(0, 19.6, 0), off=(0, 0))
    for s in (-1, 1): G.add(plane(16, 27, 8, 14), 'soil', T(s * 9.6, 19.6, 0), off=(0, 0)); G.box((s * 1.66, 19.6, .02), (.12, 26, .1), 'kerb', .012)
    light('POINT', (1.2, fy - 1.0, 2.9), 130, '#ffb066', .12); light('POINT', (-2.6, 17, 3.4), 170, '#ffb066', .12); lamp(P, -2.6, 17)
    # ── ground ──
    G.add(plane(5.2, 46, 4, 40), 'walk', T(0, -18.5, 0), off=(0, 0)); G.add(plane(aw, 9, 1, 8), 'pave', T(0, 4, .001), off=(0, 0))
    for s in (-1, 1):
        G.add(plane(1.3, 38, 1, 30), 'pave', T(s * 3.35, -22.6, .004), off=(.3, 0)); G.box((s * 2.66, -22.6, .02), (.12, 38, .1), 'kerb', .012); G.box((s * 4.06, -22.6, .03), (.12, 38, .12), 'kerb', .012)
        G.add(plane(27, 40, 20, 30), 'soil', T(s * (4.1 + 13.5), -21.4, 0), off=(0, 0))
        G.add(plane(27, 3.2, 14, 2), 'pave', T(s * 15.4, -.1, .006), off=(0, 0)); G.box((s * 17.8, -1.75, .03), (27, .12, .12), 'kerb', .012)
    for y in (-8.5, -17.5, -27): lamp(P, 4.75, y); 
    for y in (-13, -22): lamp(P, -4.75, y)
    bench(P, -5.2, -8.6, 2.0 - .45); bench(P, 5.4, -13.2, -1.57)
    # what Hey Day leaves behind: a straw boater on the bench, a cane against it
    X = T(-5.12, -8.35, .485, rz=.4); P.add(lathe([(0, 0), (.165, 0), (.165, .006), (.092, .008), (.09, .085), (.085, .09), (0, .09)], 32), 'straw', X, uv='keep')
    P.add(lathe([(.0925, .012), (.0935, .012), (.0925, .034)], 32), 'ribbonr', X, uv='keep'); P.add(lathe([(.0922, .036), (.0932, .036), (.0918, .058)], 32), 'ribbonb', X, uv='keep')
    c = [(-4.72, -9.0, .02), (-4.95, -9.12, .78)] + [(-4.95 - .055 + .055 * math.cos(t), -9.12, .78 + .07 * math.sin(t)) for t in (.5, 1.1, 1.7, 2.4, 3.1)] + [(-5.06, -9.12, .72)]
    P.tube(c, .011, 'straw', 8, uv='keep')
    leaves = []
    for i, (x, y, h, sp, r) in enumerate(((-8.2, -11, 10.5, .52, .24), (8.6, -9.4, 9.5, .5, .21), (-9.4, -21.5, 12, .55, .27), (9.2, -20, 11, .52, .24), (13.5, -13, 10, .5, .22), (-15, -14, 10.5, .5, .22), (-7.4, -30, 11, .55, .26), (7.6, -31, 11, .55, .26))):
        l = tree(P if i < 4 else W, (x, y, 0), h, seed=11 + i, spread=sp, r=r, levels=3); leaves += l
    random.seed(4); leaf_proxy(cloud(leaves, 3), n=7000, size=.24)
    # lit rooms spill onto the reveals
    B = Group('winproxy', set='proxy')
    for w in WIN:
        if w[5] > 0: B.add(plane(w[3], w[4]), 'bake_win', T(w[0], w[1] + .05, w[2]) @ M.Rotation(math.pi / 2, 4, 'X'))
    B.finish()
    for g in (T_, L_, W, G, P): g.finish()
    lv = np.asarray(leaves, np.float32); open(f'{ROOT}/out/web/s/penn_leaves.bin', 'wb').write(np.round(lv * 100).astype(np.int16).tobytes())
    return dict(sky=True, cams=[((-1.3, -27, 1.3), (.4, 0, 6.2), 26), ((2.2, -10.5, 1.1), (-.6, 0, 6.6), 24), ((-3.6, -10.2, .9), (-5.2, -8.4, .55), 40)], probe=(0, -11, 2.2),
                lm=dict(main=(3072, 40)), exposure=1.1, extra=dict(win=WIN, leaves=len(leaves), lamps=[[4.75, -8.5], [4.75, -17.5], [4.75, -27], [-4.75, -13], [-4.75, -22]]))
if __name__ == '__main__': run('penn', build, ROOT + '/out/web/s')
