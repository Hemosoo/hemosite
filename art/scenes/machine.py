from room import *
def build():
    world((.86, .92, 1.0), 7.0); stock('plas', 'floor', 'cast', 'brass', 'brassb', 'steel', 'alub', 'blacksteel', 'ink', 'oak', 'glass', 'travertine', 'ceramic', 'white', 'rubber')
    mat('paper', color='#eeeae0', rough=.85, two=True); mat('verm', color='#c8401c', rough=.4)
    W = Group('walls', imp=.6); F = Group('floor', imp=.8); R = Group('roof', imp=.4); A = Group('router', imp=1.7); B = Group('wall2', imp=1.4); C = Group('press', imp=1.6)
    X0, X1, Y0, Y1, Z = -14, 14, -6.5, 3.2, 5.4
    hall(W, F, X0, X1, Y0, Y1, Z, door_in=(-13, -11.4, 2.7), door_out=(11.6, 13.2, 2.7))
    # the roof is shut but for one long slot over the machines
    R.box((0, -3.35, Z + .3), (28.6, 6.5, .6), 'cast', 0)
    for i in range(20): R.box((-14 + i * 1.474, 1.55, Z + .35), (.12, 3.5, .5), 'cast', .004)
    # ── 1. the router ──
    y = 1.55; ox = -8.2; paths = {}
    A.box((ox, y, .16), (4.3, .95, .3), 'travertine', .012)
    for x in (ox - 1.95, ox + 1.95): A.box((x, y + .18, 2.3), (.09, .09, 4.0), 'alub', .006, grain=2)
    A.box((ox, y + .18, 4.26), (3.99, .09, .09), 'alub', .006, grain=0); A.box((ox, y + .18, 1.42), (3.81, .05, .05), 'alub', .006, grain=0)
    def rail(pts, r=.0045, w=.026, m='brass', n=9):
        """Two rods and their ties under a ball's path."""
        P = [V(p) for p in pts]; L = [[], []]
        for i, p in enumerate(P):
            t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); s = t.cross(V((0, 0, 1))); s = s.normalized() if s.length > .05 else V((0, 1, 0)); dn = s.cross(t).normalized()
            if dn.z > 0: dn = -dn
            for k, q in ((-1, 0), (1, 1)): L[q].append(p + s * k * w * .72 + dn * .0375 * .82)
        for q in L: A.add(tube([tuple(v) for v in q], r, 8), m, uv='keep')
        for i in range(0, len(P), n): a, b = L[0][i], L[1][i]; A.add(tube([tuple(a), tuple((a + b) / 2 + V((0, 0, -.02))), tuple(b)], r * .8, 6), m, uv='keep')
    def curve(ps, k=8):
        """Catmull-Rom through points."""
        P = [V(p) for p in ps]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; o = []
        for i in range(1, len(P) - 2):
            a, b, c, d = P[i - 1:i + 3]
            for j in range(k): t = j / k; o.append(tuple(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
        return o + [tuple(P[-2])]
    lx = ox + 1.62; hx = ox - 1.35
    ret = curve([(lx, y, 4.02), (lx - .5, y, 3.98), (ox, y, 3.93), (hx + .55, y, 3.885), (hx + .1, y, 3.86), (hx, y, 3.8)]); rail(ret[1:-6]); paths['ret'] = ret
    A.add(lathe([(.02, 0), (.045, .01), (.06, .12), (.2, .28), (.26, .42), (.25, .42), (.19, .29), (.05, .13), (.04, .02)], 40), 'glass', T(hx, y, 3.42), uv='keep'); A.add(lathe([(.262, 0), (.27, .01), (.262, .02)], 40), 'brass', T(hx, y, 3.835), uv='keep')
    feed = curve([(hx, y, 3.5), (hx, y, 3.36), (hx + .06, y, 3.27), (hx + .4, y, 3.2), (ox - .55, y, 3.125), (ox - .31, y, 3.1)]); rail(feed[10:]); paths['feed'] = feed
    # the gate: a notched wheel that lets a good one through and turns a bad one back
    A.box((ox, y + .13, 3.08), (.5, .05, .62), 'alub', .008); A.cyl((ox, y - .02, 3.08), .035, .16, 'steel', axis='y', bevel=.004)
    g = Group('gate', dyn=True, pivot=(ox, y, 3.08)); n = 6; pts = []
    for i in range(n * 12):
        a = i * 2 * math.pi / (n * 12); d = abs(((a * n / (2 * math.pi) + .5) % 1) - .5) * 2 * math.pi / n; r_ = .29; c = .29 * math.sin(min(d, .13)) if d < .13 else 9; r_ = .29 - (math.sqrt(max(0, .0415 ** 2 - (d * .29) ** 2)) if d * .29 < .0415 else 0); pts.append((r_ * math.cos(a), r_ * math.sin(a)))
    g.add(prism(pts, .05, .003, [[(.17 * math.cos(b) + .042 * math.cos(q), .17 * math.sin(b) + .042 * math.sin(q)) for q in [j * math.pi / 8 for j in range(16)]] for b in [(k + .5) * 2 * math.pi / n for k in range(n)]]), 'brassb', T(ox, y + .025, 3.08) @ UP); g.cyl((ox, y - .045, 3.08), .055, .09, 'steel', axis='y', bevel=.006); g.finish()
    bad = curve([(ox - .3, y, 3.02), (ox - .42, y - .02, 2.8), (ox - .75, y - .06, 2.62), (ox - 1.2, y - .1, 2.5), (ox - 1.62, y - .16, 2.38), (ox - 1.72, y - .3, 2.27), (ox - 1.5, y - .38, 2.16), (ox - 1.2, y - .34, 2.07), (ox - 1.16, y - .16, 1.98), (ox - 1.4, y - .1, 1.9), (ox - 1.66, y - .14, 1.82)]); rail(bad[4:]); paths['bad'] = bad
    A.box((ox - 1.72, y - .16, 1.66), (.36, .34, .02), 'verm', .004)
    for s in (-1, 1): A.box((ox - 1.72 + s * .18, y - .16, 1.7), (.012, .34, .09), 'verm', .003); A.box((ox - 1.72, y - .16 + s * .17, 1.7), (.36, .012, .09), 'verm', .003)
    good = curve([(ox + .3, y, 3.03), (ox + .34, y, 2.9), (ox + .2, y, 2.79), (ox, y, 2.72)]); rail(good[2:-2], n=6); paths['good'] = good
    # the arm that finds each one its lane
    g = Group('arm', dyn=True, pivot=(ox, y, 2.66)); g.cyl((ox, y + .1, 2.66), .075, .05, 'brassb', axis='y', bevel=.005, seg=36); g.add(lathe([(.05, .02), (.062, 0), (.05, -.05), (.046, -.42), (.05, -.42), (.054, -.05), (.066, 0), (.054, .024)], 24), 'glass', T(ox, y, 2.66), uv='keep'); g.add(lathe([(.049, 0), (.058, .004), (.058, .03), (.049, .034)], 24), 'brass', T(ox, y, 2.24), uv='keep'); g.add(lathe([(.049, 0), (.06, .004), (.06, .03), (.049, .034)], 24), 'brass', T(ox, y, 2.6), uv='keep'); g.box((ox, y + .07, 2.45), (.018, .012, .4), 'brass', .003); g.finish()
    A.box((ox, y + .19, 2.66), (.24, .06, .24), 'alub', .01)
    N = 12; lanes = []
    for i in range(N):
        a = math.radians(-54 + 108 * i / (N - 1)); sx, sz = ox + .5 * math.sin(a), 2.66 - .5 * math.cos(a); X = ox - 1.27 + 2.54 * i / (N - 1); p = curve([(sx, y, sz), (ox + .66 * math.sin(a), y, 2.66 - .66 * math.cos(a)), (X * .75 + (ox + .7 * math.sin(a)) * .25, y, 1.92), (X, y, 1.66), (X, y, 1.42), (X, y, .74)], 7); lanes.append(p)
        A.add(tube(p, .046, 14, caps=False), 'glass', uv='keep')
        for q in (0, 21): A.add(lathe([(.0465, -.012), (.054, -.01), (.054, .01), (.0465, .012)], 20), 'brass', M.Translation(p[q]) @ (V(p[q + 1]) - V(p[q])).to_track_quat('Z', 'Y').to_matrix().to_4x4(), uv='keep')
        A.add(lathe([(.0465, 0), (.056, .002), (.056, .03), (.0465, .032)], 20), 'brass', T(X, y, .72), uv='keep'); A.box((X, y + .1, 1.42), (.03, .16, .03), 'brass', .003)
    paths['lanes'] = lanes
    col = [[(ox - 1.27 + 2.54 * i / (N - 1), y, .66)] for i in range(N)]; trough = curve([(ox - 1.42, y, .625), (ox, y, .56), (ox + 1.3, y, .5), (lx - .12, y, .47), (lx, y, .46)]); rail(trough); paths['trough'] = trough
    for i in range(5): px = ox - 1.3 + i * .64; A.rod((px, y, .31), (px, y, .56 - i * .02), .006, 'brass', 8)
    # the lift: a screw in a glass sleeve
    A.add(tube([(lx, y, .40), (lx, y, 4.1)], .125, 32, caps=False), 'glass', uv='keep')
    for z in (.4, 1.42, 2.7, 4.08): A.add(lathe([(.126, 0), (.14, .003), (.14, .035), (.126, .038)], 32), 'brass', T(lx, y, z), uv='keep')
    g = Group('screw', dyn=True, pivot=(lx, y, .4)); g.rod((lx, y, .32), (lx, y, 4.16), .02, 'steel', 16); turns, st_ = 26, 28; bm = bmesh.new(); V0 = [[bm.verts.new((lx + r_ * math.cos(k * 2 * math.pi / st_), y + r_ * math.sin(k * 2 * math.pi / st_), .4 + 3.66 * k / (turns * st_) + dz)) for r_, dz in ((.018, 0), (.115, 0), (.115, .006), (.018, .006))] for k in range(turns * st_ + 1)]
    for a, b in zip(V0, V0[1:]):
        for k in range(4): bm.faces.new([a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]])
    g.add(bm, 'brass', uv='box'); g.finish(); A.cyl((lx, y, .31), .1, .08, 'blacksteel', bevel=.01)
    paths['lift'] = [[lx, y, .46], [lx, y, 4.02], 26]
    b = Group('ball', dyn=True); b.add(sphere(.0375, 24, 14), 'steel', uv='keep'); b.finish()
    # ── 2. the listening wall ──
    w, h0, h1, yb = 6.3, .62, 3.72, 2.0
    for s in (-1, 1): B.box((s * (w / 2 + .05), yb, (h0 + h1) / 2), (.07, .16, h1 - h0 + .24), 'alub', .006, grain=2); B.box((s * (w / 2 + .05), yb, .25), (.07, .5, .5), 'blacksteel', .006)
    for z in (h0 - .08, h1 + .08): B.box((0, yb, z), (w + .17, .16, .07), 'alub', .006, grain=0); B.cyl((-w / 2, yb - .13, z), .012, w, 'steel', axis='x')
    rows = 30
    for i in range(rows): z = h0 + (h1 - h0) * (i + .5) / rows; B.add(tube([(-w / 2, yb, z), (w / 2, yb, z)], .0022, 5), 'steel', uv='keep')
    g = Group('reader', dyn=True, pivot=(0, yb - .13, 0)); g.box((0, yb - .13, (h0 + h1) / 2), (.03, .02, h1 - h0 + .2), 'brassb', .004, grain=2)
    for z in (h0 - .08, h1 + .08): g.box((0, yb - .13, z), (.16, .05, .06), 'brass', .008)
    g.finish(); g = Group('lens', dyn=True, pivot=(0, yb - .17, 2)); g.add(lathe([(.17, -.02), (.19, -.02), (.194, 0), (.19, .02), (.17, .02), (.168, 0)], 56), 'brass', T(0, yb - .17, 2) @ UP, uv='keep'); g.box((0, yb - .15, 2), (.05, .03, .09), 'brass', .006); g.finish()
    # ── 3. the title press ──
    cx, cy, cz, RR = 8.0, 1.5, 1.95, .46
    for s in (-1, 1): C.box((cx + s * 1.72, cy, 1.0), (.24, .8, 2.0), 'travertine', .012); C.cyl((cx + s * 1.62 - .05, cy, cz), .09, .1, 'brass', axis='x', bevel=.01, seg=32)
    C.cyl((cx - 1.7, cy, cz), .03, 3.4, 'steel', axis='x', seg=20); C.box((cx, cy, .08), (4.0, 1.5, .14), 'ink', .008)
    ND, faces = 9, 14; wd = [.34, .27, .40, .30, .36, .25, .38, .31, .33]; tot = sum(wd) + .012 * (ND - 1); xq = cx - tot / 2; drums = []; rr = random.Random(12)
    for i in range(ND):
        g = Group(f'drum{i}', dyn=True, pivot=(xq + wd[i] / 2, cy, cz)); prof = [(0, 0), (RR - .008, 0), (RR, .008), (RR, wd[i] - .008), (RR - .008, wd[i]), (0, wd[i])]; g.add(lathe(prof, faces * 4), 'alub', T(xq, cy, cz) @ M.Rotation(math.pi / 2, 4, 'Y'), uv='box'); fl = []
        for f in range(faces):
            L = wd[i] * rr.uniform(.34, .86); fl.append(round(L, 3)); a = f * 2 * math.pi / faces; X = T(xq + wd[i] / 2, cy, cz) @ M.Rotation(-a, 4, 'X') @ T(0, -RR - .004, 0); g.box((0, 0, 0), (L, .022, .072), 'brassb', .004, X=X, grain=0)
        g.finish(); drums.append(dict(x=round(xq + wd[i] / 2, 4), w=wd[i], f=fl)); xq += wd[i] + .012
    # the index: two brass jaws where the chosen line sits
    for s in (-1, 1): C.box((cx, cy - RR - .05, cz + s * .066), (tot + .1, .012, .012), 'brass', .002); 
    for s in (-1, 1): C.box((cx + s * (tot / 2 + .06), cy - RR - .03, cz), (.03, .06, .2), 'brass', .004); C.box((cx + s * (tot / 2 + .06), cy - .25, cz - .09), (.025, .5, .03), 'brass', .004)
    light('SUN', (0, 0, 20), 13.2, '#ffe6c4', .010, look=(3.2, 2.4, 20 - 9.0), bake='bounce')
    finish(W, F, R, A, B, C)
    return dict(cams=[((-8.4, -3.2, 1.7), (-8.0, 1.5, 2.2), 26), ((-1.4, -4.4, 1.6), (.6, 2, 2.0), 24), ((7.0, -2.0, 1.75), (8.4, 1.5, 1.7), 28), ((-11.5, -4.5, 1.6), (0, 1.5, 1.9), 22)], probe=(-3, -1.8, 1.9), lm=dict(main=(4096, 32)), exposure=-.7,
                extra=dict(paths={k: ([[round(c, 3) for c in p] for p in v] if k not in ('lanes', 'lift') else [[[round(c, 3) for c in p] for p in l] for l in v] if k == 'lanes' else v) for k, v in paths.items()}, wall=[w, h0, h1, yb, rows], drums=drums, press=[cx, cy, cz, RR, faces], router=[ox, y], sun=[-3.2, -2.4, 9.0]))
if __name__ == '__main__': run('machine', build, OUT)
