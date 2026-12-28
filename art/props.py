"""Things more than one place has use for."""
from kit import *
U = .04445
def rack_front(kind, leds):
    """What stands in one 19-inch rack, 0.6 x 2.0 m. leds collects (x, z, colour)."""
    def build(g):
        rnd = random.Random(kind); B = (lambda *a, **k: g.box(*a, **k)) if g else (lambda *a, **k: None); C = (lambda *a, **k: g.cyl(*a, **k)) if g else (lambda *a, **k: None)
        if g:
            for n, c, r in (('r_post', '#1c1e21', .5), ('r_dark', '#0b0c0e', .7), ('r_face', '#26292d', .42), ('r_face2', '#3a3d41', .38), ('r_steel', '#8d9196', .32), ('r_port', '#050506', .8), ('r_tag', '#b9bdb8', .6), ('r_blue', '#2c4a6e', .5), ('r_orange', '#a3561c', .5)): mat(n, color=c, rough=r)
        B((.3, .2, 1), (.6, .02, 2), 'r_dark', 0)
        for x in (.03, .57): B((x, .05, 1), (.06, .1, 2), 'r_post', .003)
        for x in (.068, .532):
            B((x, .03, 1), (.016, .02, 1.96), 'r_steel', .001)
            for i in range(126): B((x, .019, .06 + i * U / 3), (.007, .004, .007), 'r_port', 0)
        z = .07; x0, W = .077, .446
        plan = {1: ['sw', 'pp', 'sw'] + ['s1'] * 4 + ['bl'] + ['s2'] * 6 + ['s1'] * 6 + ['bl', 'bl'] + ['s2'] * 4 + ['pp', 'sw'],
                2: ['s2'] * 5 + ['bl'] + ['s4'] * 3 + ['s1'] * 5 + ['pp', 'sw', 'bl'] + ['s1'] * 6 + ['s2'] * 2, 3: ['pp', 'cm'] * 14 + ['sw'] * 4 + ['bl'] * 4}[kind]
        for u in plan:
            n = {'s2': 2, 's4': 4}.get(u, 1); h = U * n
            if z + h > 1.95: break
            c = z + h / 2; y = -.004 + rnd.choice((0, 0, .004)); X = lambda a: x0 + a * W
            if u != 'cm': B((.3, .03 + y, c), (W, .06, h - .0016), 'r_face' if u != 'bl' else 'r_post', .0012)
            if u == 'bl':
                for i in range(18): B((X((i + .5) / 18), y - .001, c), (.012, .006, h * .5), 'r_dark', 0)
            elif u in ('s1', 's2'):
                rows = 1; cols = 8 if u == 's1' else 24; bw = W * (.62 if u == 's1' else .86) / cols; bx = x0 + W * (.06 if u == 's1' else .07)
                for i in range(cols):
                    a = bx + bw * (i + .5)
                    B((a, y - .004, c), (bw * .9, .012, h * .84), 'r_face2', .001); B((a, y - .011, c - h * .05), (bw * .6, .004, h * .5), 'r_dark', .0005)
                    B((a, y - .013, c + h * .3), (bw * .62, .008, h * .1), 'r_steel', .001)
                    if rnd.random() < .8: leds.append((a + bw * .22, c - h * .36, 0 if rnd.random() < .8 else 1))
                if u == 's1':
                    for i in range(26):
                        for j in range(3): C((X(.7 + .24 * i / 26), y - .003, c - h * .28 + j * h * .28), .0028, .004, 'r_port', seg=6, axis='y')
                B((X(.965), y - .012, c), (.012, .02, h * .62), 'r_steel', .002); leds.append((X(.94), c + h * .22, 2))
                for e in (.012, .988): B((X(e), y - .008, c), (.01, .016, h * .7), 'r_post', .002)
            elif u == 's4':
                for r in range(3):
                    for i in range(12):
                        a = x0 + W * (.05 + .9 * (i + .5) / 12); q = z + h * (r + .5) / 3
                        B((a, y - .004, q), (W * .9 / 12 * .92, .012, h / 3 * .86), 'r_face2', .001); B((a, y - .012, q), (W * .9 / 12 * .7, .004, h / 3 * .55), 'r_dark', 0); B((a - .008, y - .014, q - h * .12), (.012, .006, .003), 'r_steel', 0); leds.append((a + .012, q - h * .125, 0))
            elif u == 'sw':
                for i in range(24):
                    for j in range(2):
                        a = X(.05 + .74 * (i + .5 + .3 * (i // 6)) / 25); q = c + (j - .5) * h * .44
                        B((a, y - .003, q), (.0118, .01, h * .36), 'r_steel', .0006); B((a, y - .0085, q), (.0092, .004, h * .26), 'r_port', 0); leds.append((a, q + (j - .5) * h * .5, 0 if rnd.random() < .75 else 1))
                for i in range(4): B((X(.86 + i * .035), y - .004, c), (.012, .012, h * .6), 'r_steel', .0008); B((X(.86 + i * .035), y - .011, c), (.0085, .004, h * .4), 'r_port', 0)
            elif u == 'pp':
                for i in range(24): a = X(.03 + .94 * (i + .5) / 24); B((a, y - .003, c - h * .05), (.0142, .01, h * .5), 'r_post', .001); B((a, y - .0085, c - h * .05), (.0105, .004, h * .34), 'r_port', 0); B((a, y - .001, c + h * .34), (.012, .003, h * .14), 'r_tag', 0)
            elif u == 'cm':
                for i in range(5): B((X(.1 + .2 * i), y - .02, c), (.006, .05, h * .8), 'r_post', .002)
            for e in (.006, .994): C((X(e), y - .002, c), .0032, .005, 'r_steel', seg=8, axis='y')
            z += h
    return build
def task_chair(g, X, m='mesh', f='blacksteel'):
    """An office chair: star base, gas lift, a mesh back on a frame."""
    for a in range(5):
        t = a * 2 * math.pi / 5; c, s = math.cos(t), math.sin(t)
        g.add(tube([(0, 0, .09), (.17 * c, .17 * s, .085), (.31 * c, .31 * s, .06)], [.024, .019, .013], 8), f, X, uv='keep'); g.add(cyl(.027, .04, seg=12), 'rubber', X @ T(.31 * c, .31 * s - .02, .028, rx=-math.pi / 2), uv='keep')
    g.add(cyl(.026, .34, seg=12), 'steel', X @ T(0, 0, .08), uv='keep'); g.box((0, 0, .43), (.24, .26, .035), f, .01, X=X)
    bm = box((.49, .47, .06), .028); g.add(bm, m, X @ T(0, -.01, .48))
    pts = [(-.2, .25, .6), (-.225, .3, .82), (-.2, .33, 1.02), (-.1, .335, 1.1), (.1, .335, 1.1), (.2, .33, 1.02), (.225, .3, .82), (.2, .25, .6), (.08, .23, .55), (-.08, .23, .55)]
    g.add(tube(pts, .012, 8, True), f, X, uv='keep'); g.add(tube([(0, .1, .43), (0, .27, .47), (0, .315, .72)], .017, 8), f, X, uv='keep')
    bm = bmesh.new(); C = [[bm.verts.new((x * (.205 + .018 * math.sin(j / 5 * 3.1)), .25 + .085 * (j / 5) ** .8 - .02 * (1 - x * x), .58 + j * .102)) for x in (-1, -.5, 0, .5, 1)] for j in range(6)]
    for j in range(5):
        for i in range(4): bm.faces.new([C[j][i], C[j][i + 1], C[j + 1][i + 1], C[j + 1][i]])
    g.add(bm, m, X)
    for s in (-1, 1): g.add(tube([(s * .23, .02, .44), (s * .29, .03, .5), (s * .29, .03, .66)], .013, 8), f, X, uv='keep'); g.box((s * .29, 0, .68), (.075, .25, .03), 'rubber', .01, X=X)
def basketball(name='ball'):
    """Files for a ball: pebbled leather with its eight panels, on a 2:1 sphere map."""
    d = f'{CACHE}/proj'; os.makedirs(d, exist_ok=True); F = {k: f'{d}/{name}_{k}.png' for k in ('diff', 'nor', 'rough')}
    if not all(os.path.exists(p) for p in F.values()):
        from PIL import Image
        W, H = 2048, 1024; v, u = np.mgrid[0:H, 0:W]; th = (v + .5) / H * np.pi; ph = (u + .5) / W * 2 * np.pi
        x, y, z = np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph), np.cos(th)
        # seams: three great circles' worth, two of them bowed
        e = lambda f, w: np.clip(1 - np.abs(f) / w, 0, 1)
        s = np.maximum.reduce([e(z, .017), e(x, .017), e(np.abs(y) - np.sqrt(np.clip(.30 + .55 * z * z, 0, 1)) * .93, .02)])
        s = np.clip(s * 2.2, 0, 1); rng = np.random.default_rng(2)
        # pebbles: a jittered cell field in 3D-ish space
        n = 90; k = np.stack([x, y, z], -1) * n * .55; c0 = np.floor(k); best = np.full((H, W), 9.0)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    c = c0 + (dx, dy, dz); h = np.sin(c @ np.array([[127.1, 269.5, 113.5], [311.7, 183.3, 271.9], [74.7, 246.1, 124.6]])) * 43758.5; j = h - np.floor(h); best = np.minimum(best, np.linalg.norm(c + j - k, axis=-1))
        bump = np.clip(1 - best * 1.25, 0, 1) ** .7 * (1 - s) - s * 2.2
        gy, gx = np.gradient(bump); gx /= np.maximum(np.sin(th), .15); K = 1.6; nz = 1 / np.sqrt(1 + (gx * K) ** 2 + (gy * K) ** 2); N = np.stack([-gx * K * nz, gy * K * nz, nz], -1)
        wear = np.clip(np.sin(x * 5 + 1) * np.sin(y * 4) * np.sin(z * 6 + 2) + .5, 0, 1)
        col = np.array([.60, .235, .075]) * (1 + (wear[..., None] - .5) * .22) * (0.86 + .2 * np.clip(bump, 0, 1))[..., None]; col = col * (1 - s[..., None]) + np.array([.035, .03, .028]) * s[..., None]
        sr = lambda a: (np.clip(a, 0, 1) * 255).astype(np.uint8)
        Image.fromarray(sr(col ** (1 / 1.35))).save(F['diff']); Image.fromarray(sr(N * .5 + .5)).save(F['nor']); Image.fromarray(sr(.52 + .2 * wear - .1 * np.clip(bump, 0, 1) + .2 * s)).save(F['rough'])
    return F
def unit_uv(bm):
    uv = bm.loops.layers.uv.active
    return bm
def hoop(g, X, wall=1.2):
    """Backboard, breakaway rim and wall mount. Origin under the ring's centre on the floor; the board is at +Y."""
    by = .151 + .2286 + .0254  # ring centre to glass
    mats = dict(boardglass=dict(color='#dfeaee', rough=.03, alpha=.16), pad=dict(color='#111a33', rough=.55), rimr=dict(color='#c2410f', rough=.38), blacksteel=dict(color='#191b1e', rough=.45, metal=.5), white=dict(color='#e8e6e1', rough=.55), steel=dict(color='#a9adb2', rough=.3, metal=1))
    for n, k in mats.items(): mat(n, **k)
    g.box((0, by + .012, 3.05 + .39), (1.83, .012, 1.07), 'boardglass', 0, X=X)
    zc = 3.05 + .39
    for s in (-1, 1): g.box((s * .925, by + .012, zc), (.03, .04, 1.11), 'steel', .004, X=X); g.box((0, by + .012, zc + s * .545), (1.88, .04, .03), 'steel', .004, X=X)
    # painted lines on the glass: the target and the edge
    y = by + .004
    for s in (-1, 1): g.box((s * .28, y, 3.05 + .23), (.05, .002, .46), 'white', 0, X=X); g.box((s * .885, y, zc), (.05, .002, 1.05), 'white', 0, X=X); g.box((0, y, zc + s * .505), (1.72, .002, .05), 'white', 0, X=X)
    g.box((0, y, 3.05 + .435), (.56, .002, .05), 'white', 0, X=X); g.box((0, y, 3.05 + .025), (.56, .002, .05), 'white', 0, X=X)
    # pads on the lower edge
    g.add(sweep([(-.035, -.03), (-.035, .03), (.035, .03), (.035, -.03)], [(-.93, by + .012, zc - .2), (-.93, by + .012, zc - .56), (.93, by + .012, zc - .56), (.93, by + .012, zc - .2)], up=(0, 1, 0)), 'pad', X, uv='keep')
    # the ring, its brace, the plate
    R = .2286 + .009; g.add(tube([(R * math.cos(a), R * math.sin(a), 3.05) for a in [i * 2 * math.pi / 48 for i in range(48)]], .009, 12, True), 'rimr', X, uv='keep')
    for s in (-1, 1): g.add(tube([(s * .2, .13, 3.05), (s * .13, .27, 3.03), (s * .085, .345, 3.0)], .0085, 10), 'rimr', X, uv='keep')
    g.box((0, by - .055, 3.02), (.2, .06, .1), 'rimr', .008, X=X); g.box((0, by - .012, 3.0), (.19, .02, .19), 'rimr', .004, X=X); g.box((0, by - .1, 3.045), (.16, .11, .008), 'rimr', .002, X=X)
    for a in range(12):
        t = a * 2 * math.pi / 12 + .13; g.add(tube([(R * math.cos(t - .04), R * math.sin(t - .04), 3.045), (R * math.cos(t - .02), R * math.sin(t - .02), 3.028), (R * math.cos(t + .02), R * math.sin(t + .02), 3.028), (R * math.cos(t + .04), R * math.sin(t + .04), 3.045)], .0025, 6), 'rimr', X, uv='keep')
    # frame and arms back to the wall
    for s in (-1, 1):
        g.box((s * .45, by + .06, zc), (.05, .05, 1.0), 'blacksteel', .004, X=X)
        for z in (zc - .35, zc + .4): g.add(tube([(s * .45, by + .08, z), (s * .62, by + wall, z + .06)], .024, 10), 'blacksteel', X, uv='keep')
        g.add(tube([(s * .45, by + .08, zc - .35), (s * .62, by + wall, zc + .44)], .016, 8), 'blacksteel', X, uv='keep')
        g.box((s * .62, by + wall, zc + .05), (.1, .03, 1.3), 'blacksteel', .004, X=X)
    for z in (zc - .35, zc + .4): g.box((0, by + .06, z), (.95, .05, .05), 'blacksteel', .004, X=X)
def mic_stand(g, X, h=1.52, straight=True, run=((.35, .3, .005), (.6, .1, .005), (.95, .35, .005), (1.6, .9, .005), (2.8, 1.2, .005))):
    """A round-base stand with a clip and a dynamic vocal microphone in it."""
    mat('micgrille', files=grille_tex(), dim=(.012, .012), metal=1, color=(.62, .63, .66), web=128); mat('micbody', color='#141416', rough=.38, metal=.35)
    for n, k in dict(blacksteel=dict(color='#191b1e', rough=.45, metal=.5), steel=dict(color='#a9adb2', rough=.3, metal=1), rubber=dict(color='#101113', rough=.75)).items(): mat(n, **k)
    g.add(lathe([(0, 0), (.128, 0), (.13, .004), (.128, .011), (.09, .018), (.03, .024), (.018, .034), (.0125, .05), (.0125, h * .62), (.016, h * .62), (.0175, h * .63), (.0175, h * .68), (.015, h * .69), (.0085, h * .69), (.0085, h - .05), (0, h - .05)], 40), 'blacksteel', X, uv='keep')
    for i in range(14): a = i * 2 * math.pi / 14; g.rod(X @ V((.0168 * math.cos(a), .0168 * math.sin(a), h * .635)), X @ V((.0168 * math.cos(a), .0168 * math.sin(a), h * .675)), .0016, 'rubber', 5)
    Y = X @ T(0, 0, h - .05, rx=.62)
    g.add(lathe([(0, 0), (.009, 0), (.011, .01), (.011, .03), (0, .03)], 16), 'steel', X @ T(0, 0, h - .06), uv='keep')
    g.add(lathe([(.0148, .0), (.0168, .002), (.0172, .05), (.0152, .052)], 24, math.pi * 1.55), 'rubber', Y @ T(0, 0, .0, rz=1.2), uv='keep')
    g.add(lathe([(0, -.075), (.0095, -.075), (.0105, -.07), (.0118, 0), (.0145, .055), (.0175, .078), (.0195, .083), (.0195, .092), (.0215, .094)], 32), 'micbody', Y, uv='keep')
    g.add(lathe([(.0215, .094), (.0248, .1), (.0258, .112), (.0254, .118)], 40), 'micgrille', Y, uv='keep'); g.add(lathe([(.0254, .118), (.0264, .1195), (.0264, .1235), (.0254, .125)], 40), 'steel', Y, uv='keep')
    g.add(lathe([(.0254, .125), (.0252, .134), (.0215, .146), (.0135, .1535), (0, .1555)], 40), 'micgrille', Y, uv='keep')
    # the lead: down the stand, across the boards
    pts = [Y @ V((0, 0, -.075)), Y @ V((0, 0, -.12)), X @ V((.02, .03, h * .8)), X @ V((-.022, .012, h * .6)), X @ V((.02, -.01, h * .35)), X @ V((.03, .02, .12)), X @ V((.1, .12, .012)), *[X @ V(p) for p in run]]
    q = pts
    for _ in range(2):
        r = [q[0]]
        for a, b in zip(q, q[1:]): r += [a.lerp(b, .25), a.lerp(b, .75)]
        q = r + [q[-1]]
    g.add(tube(q, .0032, 8), 'rubber', uv='keep')
def grille_tex():
    d = f'{CACHE}/proj'; os.makedirs(d, exist_ok=True); F = {k: f'{d}/grille_{k}.png' for k in ('diff', 'nor', 'rough')}
    if not os.path.exists(F['rough']):
        from PIL import Image
        n = 128; v, u = np.mgrid[0:n, 0:n] / n; a = np.sin(u * 4 * np.pi * 2); b = np.sin(v * 4 * np.pi * 2); w1 = np.abs(np.cos(u * 4 * np.pi)); w2 = np.abs(np.cos(v * 4 * np.pi)); m = np.maximum(w1, w2); hh = np.where(m > .74, (m - .74) / .26, -1.2); gy, gx = np.gradient(hh); nz = 1 / np.sqrt(1 + 9 * gx ** 2 + 9 * gy ** 2)
        sr = lambda x: (np.clip(x, 0, 1) * 255).astype(np.uint8); g_ = np.where(hh > 0, .75 + .25 * hh, .03); Image.fromarray(sr(np.stack([g_] * 3, -1))).save(F['diff']); Image.fromarray(sr(np.stack([-gx * 3 * nz, gy * 3 * nz, nz], -1) * .5 + .5)).save(F['nor']); Image.fromarray(sr(np.where(hh > 0, .3, .9))).save(F['rough'])
    return F
def theatre_seat(g, X, up=True, cloth='velvet'):
    """A tip-up auditorium seat: ply shell, stuffed back and squab, cast standard."""
    bm = bmesh.new(); n, m_ = 6, 5
    def pad(w, h, th, puff, sub=(6, 6)):
        b = bmesh.new(); bmesh.ops.create_grid(b, x_segments=sub[0], y_segments=sub[1], size=.5)
        F = b.faces[:]; r = bmesh.ops.extrude_face_region(b, geom=F); top = [v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)]
        for v in b.verts:
            t = v in top if False else None
        tset = set(top)
        for v in b.verts:
            x, y = v.co.x, v.co.y; e = max(0, 1 - (2 * abs(x)) ** 4) * max(0, 1 - (2 * abs(y)) ** 4); v.co = (x * w, y * h, th + puff * e ** .5 if v in tset else 0)
        return b
    B = X @ T(0, .26, .44) @ Euler((math.pi / 2 - .2, 0, 0)).to_matrix().to_4x4()
    g.add(pad(.48, .52, .05, .045), cloth, B @ T(0, .26, 0)); g.add(box((.5, .56, .018), .008), 'walnut', B @ T(0, .26, -.012), grain=1)
    S = X @ T(0, .22, .43) @ Euler((1.25 if up else .06, 0, 0)).to_matrix().to_4x4()
    g.add(pad(.47, .44, .05, .035), cloth, S @ T(0, -.2, .0)); g.add(box((.47, .45, .016), .007), 'walnut', S @ T(0, -.2, -.012), grain=1)
def seat_standard(g, X):
    g.add(prism([(-.05, 0), (.12, 0), (.1, .03), (.075, .42), (.12, .6), (-.27, .63), (-.27, .585), (-.03, .56), (.0, .42), (-.03, .03)], .035, .004), 'iron', X @ T(.0175, .1, 0, rz=math.pi / 2) @ UP)
    g.box((0, -.02, .645), (.055, .36, .025), 'walnut', .01, X=X, grain=1)
def straw():
    """Plaited straw, 72 mm square of it."""
    d = f'{CACHE}/proj'; os.makedirs(d, exist_ok=True); F = {k: f'{d}/straw_{k}.png' for k in ('diff', 'nor', 'rough')}
    if not os.path.exists(F['rough']):
        from PIL import Image
        n = 512; v, u = np.mgrid[0:n, 0:n] / n; rng = np.random.default_rng(6); row = np.floor(v * 16); uu = u * 8 + .5 * (row % 2); cu = uu - np.floor(uu); cv = v * 16 - row; k = rng.random((16, 8))[row.astype(int), np.floor(uu).astype(int) % 8]
        h = np.sin(np.pi * cv) ** .5 * (.55 + .45 * np.sin(np.pi * cu)) ; h += .12 * np.sin(cv * 25); gy, gx = np.gradient(h); K = 9.; z = 1 / np.sqrt(1 + (gx * K) ** 2 + (gy * K) ** 2); a, b, c = (np.array(x) for x in ((.93, .80, .55), (.80, .62, .36), (.40, .26, .12))); m = np.clip(h * 1.5, 0, 1)[..., None]
        sr = lambda x: (np.clip(x, 0, 1) * 255).astype(np.uint8); Image.fromarray(sr(c + (a * k[..., None] + b * (1 - k[..., None]) - c) * m)).save(F['diff']); Image.fromarray(sr(np.stack([-gx * K * z, gy * K * z, z], -1) * .5 + .5)).save(F['nor']); Image.fromarray(sr(.52 + .25 * (1 - m[..., 0]))).save(F['rough'])
    return F
def boater(g, k=1.0, seg=44):
    """A straw hat, its brim at z = 0, with the class ribbon."""
    X = M.Scale(k, 4); g.add(lathe([(.093, .0), (.152, .003), (.1535, .006), (.152, .009), (.096, .007), (.0945, .010), (.0925, .086), (.088, .091), (0, .093)], seg), 'straw', X, uv='keep')
    for i, m in enumerate(('rb_red', 'rb_white', 'rb_blue', 'rb_white', 'rb_red')): g.add(lathe([(.0955, .012 + i * .0078), (.0965, .0123 + i * .0078), (.0965, .0195 + i * .0078), (.0955, .0198 + i * .0078)], seg), m, X, uv='keep')
def cane(g, h=.92):
    r = random.Random(3); P = [(r.uniform(-.003, .003), r.uniform(-.003, .003), h * i / 6) for i in range(7)] + [(.055 * (1 - math.cos(a)), 0, h + .055 * math.sin(a)) for a in [math.pi * i / 10 for i in range(1, 11)]] + [(.11, 0, h - .05)]; g.add(tube(P, .0105, 9), 'hickory', uv='keep')
def high_top(g, X):
    """A basketball shoe, toe along +X, sole at z = 0."""
    xs = np.linspace(0, 1, 26); L = .305; N = 22; bm = bmesh.new()
    wid = lambda t: (.034 + .020 * math.sin(min(1, t / .75) * math.pi * .5) + .004 * math.sin(t * 6)) * (1 if t < .82 else max(.02, 1 - ((t - .82) / .18) ** 2.6) ** .5) * (.55 + .45 * min(1, t / .06) ** .5)
    hgt = lambda t: float(np.interp(t, [0, .04, .10, .30, .42, .55, .72, .88, .97, 1], [.105, .142, .150, .146, .112, .086, .064, .052, .036, .018])); R = []
    for t in xs:
        w, h, z0 = wid(t), hgt(t), .024; nar = float(np.interp(t, [0, .3, .5, 1], [.62, .62, .80, .9])); ring = []
        for k in range(N): a = 2 * math.pi * k / N; c, s = math.cos(a), math.sin(a); zz = z0 + (h - z0) * (.5 + .5 * math.copysign(abs(s) ** .62, s)); f = (zz - z0) / (h - z0); ring.append(bm.verts.new((t * L, math.copysign(abs(c) ** .7, c) * w * (1 - (1 - nar) * f), zz)))
        R.append(ring)
    for a, b in zip(R, R[1:]):
        for k in range(N): bm.faces.new((a[k], a[(k + 1) % N], b[(k + 1) % N], b[k]))
    bm.faces.new(R[0][::-1]); bm.faces.new(R[-1]); g.add(bm, 'knit', X)
    outl = [(t * L * 1.03 - .004, wid(t) * 1.10) for t in np.linspace(0, 1, 22)]; poly = outl + [(x, -y) for x, y in outl[::-1]]
    g.add(prism(poly, .030, .006), 'foam', X); g.add(prism([(x, y * 1.02) for x, y in poly], .009, .002), 'gum', X @ T(0, 0, -.004))
    g.add(sphere(1, 20, 10), 'lining', X @ T(.062, 0, .147) @ M.Diagonal((.050, .024, .008, 1))); g.add(sphere(1, 16, 8), 'knit', X @ T(.128, 0, .150, ry=.62) @ M.Diagonal((.034, .025, .007, 1)))
    for i in range(6): t = .37 + .058 * i; h = hgt(t) + .003; w = .026; g.add(tube([(t * L, -w, h - .012), (t * L + .004, 0, h + .003), (t * L, w, h - .012)], .0028, 6), 'lace', X)
    for s in (-1, 1):
        q = np.linspace(0, 1, 20); P = [(x, s * (wid(x / L) * float(np.interp(z / hgt(x / L), [0, 1], [1.02, .76])) + .0012), z) for x, z in [(.02 + .22 * a, .050 + .034 * math.sin(a * 5.2 + .3) * (1 - .5 * a)) for a in q]]; g.add(tube(P, [.0055 * math.sin(math.pi * min(.97, max(.08, a))) + .001 for a in q], 7), 'gum', X)
    return X @ V((.115, 0, .150))
def cmu():
    """Painted concrete block, 1.6 m square of it."""
    d = f'{CACHE}/proj'; os.makedirs(d, exist_ok=True); F = {k: f'{d}/cmu_{k}.png' for k in ('diff', 'nor', 'rough')}
    if not os.path.exists(F['rough']):
        from PIL import Image
        n = 1024; v, u = np.mgrid[0:n, 0:n] / n; rng = np.random.default_rng(4); row = np.floor(v * 8); uu = u * 4 + .5 * (row % 2); cu = uu - np.floor(uu); cv = v * 8 - row
        e = np.minimum(np.minimum(cu, 1 - cu) * .4, np.minimum(cv, 1 - cv) * .2); joint = np.clip(1 - e / .0065, 0, 1) ** .7
        def nz(k, s):
            a = np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) * np.exp(-((np.fft.fftfreq(n)[:, None] ** 2 + np.fft.fftfreq(n)[None] ** 2) * (n / k) ** 2) * 4)).real; return a / a.std() * s
        hh = -joint * 5 + nz(220, .28) + nz(60, .25); gy, gx = np.gradient(hh); K = .9; z = 1 / np.sqrt(1 + (gx * K) ** 2 + (gy * K) ** 2); t = rng.random((9, 9))[row.astype(int), np.floor(uu).astype(int) % 4]
        c = .86 + (t - .5) * .035 - joint * .1 + nz(8, .012); sr = lambda x: (np.clip(x, 0, 1) * 255).astype(np.uint8)
        Image.fromarray(sr(np.stack([c, c * .993, c * .975], -1))).save(F['diff']); Image.fromarray(sr(np.stack([-gx * K * z, gy * K * z, z], -1) * .5 + .5)).save(F['nor']); Image.fromarray(sr(.5 + joint * .3 + nz(30, .03))).save(F['rough'])
    return F
SUIT = {'s': '\u2660', 'h': '\u2665', 'd': '\u2666', 'c': '\u2663'}
def _suit(d, s, cx, cy, r, col):
    if s == 'h' or s == 's':
        f = 1 if s == 'h' else -1; q = [(cx, cy + f * r)]
        for i in range(41): t = -math.pi + i / 40 * 2 * math.pi; q.append((cx + r * .94 * math.sin(t) ** 3, cy - f * r * (.8125 * math.cos(t) - .3125 * math.cos(2 * t) - .125 * math.cos(3 * t) - .0625 * math.cos(4 * t)) * .98))
        d.polygon(q[1:], fill=col)
        if s == 's': d.polygon([(cx, cy + r * .1), (cx + r * .34, cy + r * 1.02), (cx - r * .34, cy + r * 1.02)], fill=col)
    elif s == 'd': d.polygon([(cx, cy - r), (cx + r * .74, cy), (cx, cy + r), (cx - r * .74, cy)], fill=col)
    else:
        for a, b in ((0, -.48), (-.5, .22), (.5, .22)): d.ellipse((cx + a * r - r * .46, cy + b * r - r * .46, cx + a * r + r * .46, cy + b * r + r * .46), fill=col)
        d.polygon([(cx, cy - r * .1), (cx + r * .32, cy + r), (cx - r * .32, cy + r)], fill=col)
CARDS = ['Ah', 'Kd', '10s', '9c', '7d', '6h', '2c', 'back']
def card_atlas():
    """Eight pictures: seven faces, set in Caslon, and the back."""
    d = f'{CACHE}/proj'; os.makedirs(d, exist_ok=True); p = f'{d}/cards3.png'
    if not os.path.exists(p):
        from PIL import Image, ImageDraw, ImageFont
        k = 2; w, h = 256 * k, 358 * k; A = Image.new('RGB', (w * 4, h * 2)); f = f'{ROOT}/fonts/caslon.ttf'
        for i, c in enumerate(CARDS):
            im = Image.new('RGB', (w, h), (246, 243, 236)); q = ImageDraw.Draw(im)
            if c == 'back':
                q.rectangle((0, 0, w, h), fill=(244, 241, 234)); m = 20 * k; q.rectangle((m, m, w - m, h - m), fill=(20, 38, 84))
                n = 8
                for a in range(n):
                    for b in range(11):
                        x0, y0 = m + (w - 2 * m) * a / n, m + (h - 2 * m) * b / 11; x1, y1 = m + (w - 2 * m) * (a + 1) / n, m + (h - 2 * m) * (b + 1) / 11; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
                        q.polygon([(cx, y0 + 5 * k), (x1 - 4 * k, cy), (cx, y1 - 5 * k), (x0 + 4 * k, cy)], outline=(214, 220, 232), width=2 * k)
                        if (a + b) % 2: q.polygon([(cx, cy - 7 * k), (cx + 6 * k, cy), (cx, cy + 7 * k), (cx - 6 * k, cy)], fill=(214, 220, 232))
                q.rectangle((m, m, w - m, h - m), outline=(214, 220, 232), width=3 * k)
            else:
                r, s = c[:-1], c[-1]; col = (164, 22, 24) if s in 'hd' else (22, 22, 24); ft = ImageFont.truetype(f, 62 * k); q.text((34 * k, 40 * k), r, font=ft, fill=col, anchor='mm'); _suit(q, s, 34 * k, 90 * k, 16 * k, col)
                n = {'A': 1, 'K': 0}.get(r) if r in 'AK' else int(r); X = (88 * k, 128 * k, 168 * k)
                L = {1: [(1, .5)], 2: [(1, .17), (1, .83)], 6: [(0, .17), (2, .17), (0, .5), (2, .5), (0, .83), (2, .83)], 7: [(0, .17), (2, .17), (1, .335), (0, .5), (2, .5), (0, .83), (2, .83)], 9: [(0, .17), (2, .17), (0, .39), (2, .39), (1, .5), (0, .61), (2, .61), (0, .83), (2, .83)], 10: [(0, .17), (2, .17), (1, .28), (0, .39), (2, .39), (0, .61), (2, .61), (1, .72), (0, .83), (2, .83)]}.get(n, [])
                for x, y in L: _suit(q, s, X[x], h * y, (52 if n == 1 else 19) * k, col)
                if r == 'K': q.text((w / 2, h / 2 - 4 * k), 'K', font=ImageFont.truetype(f, 200 * k), fill=col, anchor='mm')
                b = im.crop((0, 0, 66 * k, 116 * k)).rotate(180); im.paste(b, (w - 66 * k, h - 116 * k))
            A.paste(im, ((i % 4) * w, (i // 4) * h))
        A.save(p)
    return p
def playing_card(g, X, c, m='cardm', bend=0.0):
    """63 x 88 mm, rounded, face up (or 'back')."""
    w, h, r = .0315, .044, .0035; out = []
    for cx, cy, a0 in ((w - r, h - r, 0), (-w + r, h - r, 90), (-w + r, -h + r, 180), (w - r, -h + r, 270)):
        for i in range(4): a = math.radians(a0 + i * 30); out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('u'); i = CARDS.index(c); ox, oy = (i % 4) / 4, 1 - (i // 4 + 1) / 2
    top = [bm.verts.new((x, y, .0004 + bend * (x / w) ** 2)) for x, y in out]; f = bm.faces.new(top)
    for l, (x, y) in zip(f.loops, out): l[uv].uv = (ox + (x / w * .5 + .5) / 4, oy + (y / h * .5 + .5) / 2)
    bot = [bm.verts.new((x, y, 0)) for x, y in out]
    for k in range(len(out)):
        q = bm.faces.new([bot[k], bot[(k + 1) % len(out)], top[(k + 1) % len(out)], top[k]])
        for l in q.loops: l[uv].uv = (ox + .125, oy + .004)
    g.add(bm, m, X, uv='keep')
CHIPS = [('#d9d4c6', '#1b2a52'), ('#7e1418', '#e0dccf'), ('#1c4d33', '#e0dccf'), ('#17264f', '#d9b25a')]
def chip_atlas():
    d = f'{CACHE}/proj'; os.makedirs(d, exist_ok=True); p = f'{d}/chips.png'
    if not os.path.exists(p):
        from PIL import Image, ImageDraw
        n = 512; A = Image.new('RGB', (n * 4, n + 64))
        for i, (a, b) in enumerate(CHIPS):
            im = Image.new('RGB', (n, n), a); q = ImageDraw.Draw(im)
            for k in range(6): q.pieslice((0, 0, n, n), k * 60 - 9, k * 60 + 9, fill=b)
            q.ellipse((70, 70, n - 70, n - 70), fill=a); q.ellipse((92, 92, n - 92, n - 92), outline=b, width=5)
            for k in range(48): t = k * math.pi / 24; x, y = n / 2 + 172 * math.cos(t), n / 2 + 172 * math.sin(t); q.ellipse((x - 3, y - 3, x + 3, y + 3), fill=b)
            q.ellipse((128, 128, n - 128, n - 128), fill=(236, 231, 219)); _suit(q, 'shcd'[i], n / 2, n / 2, 62, a if i else (27, 42, 82))
            A.paste(im, (i * n, 0)); s = Image.new('RGB', (n, 64), a); q = ImageDraw.Draw(s)
            for k in range(6): c = (k * 60 % 360) / 360 * n; [q.rectangle((c - 13 + o, 0, c + 13 + o, 64), fill=b) for o in (0, n)]
            A.paste(s, (i * n, n))
        A.save(p)
    return p
def chip(g, X, k, seg=28, m='chipm'):
    r, h, b = .0195, .0033, .0004; bm = bmesh.new(); uv = bm.loops.layers.uv.new('u'); H = 512 + 64; P = [(r - b, 0), (r, b), (r, h - b), (r - b, h)]
    R = [[bm.verts.new((a * math.cos(2 * math.pi * i / seg), a * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)] for a, z in P]
    for j in range(3):
        for i in range(seg):
            f = bm.faces.new([R[j][i], R[j][(i + 1) % seg], R[j + 1][(i + 1) % seg], R[j + 1][i]])
            for l, (a, c) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): l[uv].uv = ((k + .01 + .98 * a / seg) / 4, (4 + 56 * c / 3) / H)
    for ring, fl in ((R[3], 1), (R[0], -1)):
        f = bm.faces.new(ring[::fl])
        for l in f.loops: x, y = l.vert.co.x / r, l.vert.co.y / r; l[uv].uv = ((k + .5 + x * .5) / 4, (64 + 256 + y * 256) / H)
    g.add(bm, m, X, uv='keep')
def stack(g, x, y, z, ks, seg=28, X=None):
    for i, k in enumerate(ks): chip(g, (X or T()) @ T(x + random.gauss(0, .0006), y + random.gauss(0, .0006), z + i * .00332, rz=random.uniform(0, 6.28)), k, seg)
def poker_table(g, X, R=.98, h=.76, felt='felt', rail='walnut', pad='railpad', base='walnut'):
    """A round table: turned walnut rail, padded armrest, a betting line on navy speed cloth."""
    g.add(lathe([(R - .205, h - .004), (R - .21, h), (0, h)], 96), felt, X, uv='box')
    g.add(lathe([(R - .14, h + .004), (R - .145, h + .01), (R - .2, h + .01), (R - .21, h + .004), (R - .21, h - .012)], 96), rail, X, uv='keep')
    g.add(lathe([(R - .142, h - .02), (R - .14, h + .012), (R - .125, h + .038), (R - .09, h + .056), (R - .05, h + .05), (R - .018, h + .024), (R - .008, h - .012), (R - .02, h - .045), (R - .06, h - .06)][::-1], 96), pad, X, uv='keep')
    g.add(lathe([(R - .09, h - .15), (R - .03, h - .145), (R - .022, h - .06), (R - .05, h - .05), (R - .2, h - .05)], 96), rail, X, uv='keep')
    g.add(lathe([(0, 0), (.42, 0), (.42, .05), (.36, .085), (.2, .12), (.15, .2), (.13, .36), (.16, .5), (.26, .6), (.5, h - .14), (R - .1, h - .13)], 48), base, X, uv='keep')
    g.add(lathe([(.542, h + .0004), (.539, h + .0009), (.535, h + .0009), (.532, h + .0004)], 96), 'linep', X, uv='keep')
def club_chair(g, X, m='leatherc', w='walnut'):
    """A barrel-backed card chair: channelled leather, brass nails, splayed walnut legs."""
    # the shell: an arc of channels leaning out
    n = 11; a0, a1 = math.radians(-18), math.radians(198)
    for i in range(n):
        t0 = a0 + (a1 - a0) * i / n; t1 = a0 + (a1 - a0) * (i + 1) / n; k = 1 - abs((i + .5) / n - .5) * 2; H = .30 + .22 * min(1, k * 1.9) ** 1.2; bm = bmesh.new(); L = []
        for j in range(7):
            v = j / 6; z = .40 + H * v; lean = .035 * v; ro, ri = .315 + lean, .245 + lean * .9; row = []
            for q in range(5): u = q / 4; t = t0 + (t1 - t0) * u; bulge = .016 * math.sin(u * math.pi) ** .6; row.append((ri - bulge, t, z))
            for q in range(5): u = 1 - q / 4; t = t0 + (t1 - t0) * u; row.append((ro, t, z))
            L.append([bm.verts.new((r * math.cos(t), r * math.sin(t), zz)) for r, t, zz in row])
        for A, B in zip(L, L[1:]):
            for q in range(10): bm.faces.new([A[q], A[(q + 1) % 10], B[(q + 1) % 10], B[q]])
        c = [bm.verts.new(v.co + V((0, 0, .022 if q not in (0, 4, 5, 9) else .012))) for q, v in enumerate(L[-1])]
        for q in range(10): bm.faces.new([L[-1][q], L[-1][(q + 1) % 10], c[(q + 1) % 10], c[q]])
        bm.faces.new(c); bm.faces.new(L[0][::-1]); g.add(bm, m, X)
    g.add(lathe([(0, .33), (.25, .33), (.275, .35), (.28, .42), (.262, .455), (.2, .475), (0, .482)], 40), m, X @ T(0, -.02, 0) @ M.Scale(1.04, 4, (0, 1, 0)), uv='keep')
    g.add(lathe([(.22, .3), (.318, .3), (.322, .33), (.318, .4), (.3, .41)], 40), w, X, uv='keep')
    for i in range(44): t = 2 * math.pi * i / 44; g.add(cyl(.0042, .004, .002, 6), 'brass', X @ T(.32 * math.cos(t), .32 * math.sin(t), .392, rz=t, ry=math.pi / 2), uv='keep')
    for a in (45, 135, 225, 315): t = math.radians(a); g.add(tube([(.22 * math.cos(t), .22 * math.sin(t), .31), (.3 * math.cos(t), .3 * math.sin(t), .004)], [.024, .013], 10), w, X, uv='keep')

def pile(g, cx, cy, z, n, sx, sy, seg=24, seed=5):
    """Chips tossed in: each one rests on whatever is already under it."""
    r = random.Random(seed); D = []; H = .0034
    for i in range(n):
        x, y = cx + r.gauss(0, sx), cy + r.gauss(0, sy); under = [(b, math.hypot(x - a[0], y - a[1])) for a in D for b in [a]  if math.hypot(x - a[0], y - a[1]) < .0388]
        h = max([b[2] + H for b, _ in under], default=z); t = 0; ax = 0
        if len(under) == 1 and under[0][1] > .021: b = under[0][0]; ax = math.atan2(b[1] - y, b[0] - x); t = -math.asin(min(.16, H / (.0195 + .021))); h = b[2] + H * .5
        D.append((x, y, h)); chip(g, T(x, y, h) @ M.Rotation(ax, 4, 'Z') @ M.Rotation(t, 4, 'Y') @ M.Rotation(r.uniform(0, 6), 4, 'Z'), r.choice((0, 0, 1, 1, 2, 3)), seg)
