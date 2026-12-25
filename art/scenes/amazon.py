import sys; sys.path.insert(0, __file__.rsplit('/', 2)[0])
from kit import *; from mats import common; from props import *
def build():
    world((.02, .025, .03), .15)
    common('blacksteel', 'steel', 'rubber', 'walnut', 'conc')
    mat('mesh', 'poly_wool_herringbone', color=(.18, .19, .2), scale=.5, two=True); mat('tile', 'granite_tile_03', color=(.95, 1.0, 1.06), rough=.32, nor=.35, scale=.3, sat=.2); mat('grille', color='#2a2d30', rough=.4, metal=.6)
    mat('yellow', color='#c58f12', rough=.42); mat('glass', color='#c8d8dc', rough=.04, alpha=.1); mat('lite', color='#ffffff', emit='#dfeaff', power=9); mat('wall', 'painted_plaster_wall', color=(.3, .32, .35)); mat('acou', 'poly_wool_herringbone', color=(.09, .095, .105), scale=1.6)
    mat('carpet', 'dirty_carpet', color=(.35, .37, .4), scale=.6); mat('lamp', color='#fff', emit='#ffc98a', power=12); mat('pcb', color='#0e2a1c', rough=.45); mat('gold', color='#b8903c', metal=1, rough=.3); mat('alu', 'metal_plate_02', color='#b9bdc1', rough=.34, metal=1, nor=0); mat('matb', color='#1b3550', rough=.8); mat('screenoff', color='#050607', rough=.12); mat('copper', color='#a4603a', metal=1, rough=.3); mat('paper', color='#d9d6cd', rough=.8)
    leds = []; R = {}
    for k in (1, 2, 3):
        L = []; F = project(f'rack{k}', .6, 2.0, rack_front(k, L)); mat(f'rack{k}', files=F, dim=(.6, 2.0), web=1536, metal=.25); R[k] = L
    H = Group('hall', imp=1.0); K = Group('racks', imp=1.1); N = Group('noc', imp=.8); D = Group('desk', imp=1.0); B = Group('bench', imp=2.4)
    # ── the hall: two rows facing a cold aisle ──
    Y0, n = -13.2, 22
    for s in (-1, 1):
        for i in range(n):
            y = Y0 + i * .6; k = 3 if (s < 0 and 11 <= i <= 14) else (1, 2, 2, 1, 1, 2, 1)[(i * 3 + (s > 0) * 2) % 7]
            X = T(s * .95, y + (.6 if s > 0 else 0), 0, rz=math.pi / 2 * -s) if s > 0 else T(s * .95, y, 0, rz=math.pi / 2)
            # x along the row, facing the aisle
            card(K, .6, 2.0, f'rack{k}', X @ T(0, .0, .1))
            for x, z, c in R[k]:
                p = X @ V((x, -.0165, z + .1)); leds.append([round(p.x, 4), round(p.y, 4), round(p.z, 4), c, s])
            K.box((.3, .01, .05), (.6, .06, .1), 'blacksteel', .004, X=X); K.box((.3, .0, 2.13), (.6, .08, .07), 'blacksteel', .004, X=X)
            for x in (.0, .6): K.box((x, -.012, 1.1), (.012, .05, 2.05), 'blacksteel', .003, X=X)
            K.box((.3, -.018, 2.128), (.1, .006, .03), 'paper', .001, X=X)
        K.box((s * 1.52, Y0 + n * .3, 1.08), (1.08, n * .6, 2.12), 'blacksteel', .01)
        # overhead: ladder tray and the yellow fibre trough
        for a in (.22, .62): H.box((s * (1.05 + a), Y0 + n * .3, 2.62), (.03, n * .6 + .4, .08), 'steel', .004)
        for i in range(44): H.box((s * 1.47, Y0 + .15 + i * .3, 2.6), (.4, .03, .02), 'steel', 0)
        for i in range(9): H.rod((s * 1.27, Y0 + 1 + i * 1.5, 2.6), (s * 1.27, Y0 + 1 + i * 1.5, 3.5), .006, 'steel', 6); H.rod((s * 1.67, Y0 + 1 + i * 1.5, 2.6), (s * 1.67, Y0 + 1 + i * 1.5, 3.5), .006, 'steel', 6)
        for j in range(9): H.tube([(s * (1.32 + j * .035), Y0 + t, 2.635 + .012 * math.sin(t * 1.7 + j)) for t in range(0, 14)], .013, ('rubber', 'blacksteel', 'matb')[j % 3], 6, uv='keep')
    H.add(sweep([(-.13, .0), (-.13, .11), (-.12, .11), (-.12, .01), (.12, .01), (.12, .11), (.13, .11), (.13, 0)], [(-.98, Y0 - .1, 2.36), (-.98, .1, 2.36)]), 'yellow', uv='keep')
    for i in range(7): H.box((-.98, Y0 + 1 + i * 2, 2.35), (.3, .1, .03), 'yellow', .005); H.rod((-1.1, Y0 + 1 + i * 2, 2.36), (-1.1, Y0 + 1 + i * 2, 3.5), .006, 'steel', 6)
    # raised floor, every fourth tile a grille
    for i in range(24):
        for j in range(3):
            c = (-.6 + j * .6, Y0 + .3 + i * .6, -.02)
            if j == 1 and i % 2 == 1:
                H.box(c, (.594, .594, .02), 'grille', .002)
                for a in range(11): H.box((c[0] - .25 + a * .05, c[1], -.006), (.018, .52, .008), 'rubber', 0)
            else: H.box(c, (.596, .596, .04), 'tile', .002)
    H.box((0, Y0 + n * .3, 3.6), (4.4, n * .6 + 1, .1), 'wall', 0)
    for i in range(6): H.box((0, Y0 + 1.1 + i * 2.2, 3.5), (.09, 1.7, .05), 'lite', .004); 
    for i in range(6): light('AREA', (0, Y0 + 1.1 + i * 2.2, 3.46), 34, '#dbe7ff', .1, 1.7, look=(0, Y0 + 1.1 + i * 2.2, 0))
    H.box((0, Y0 - .3, 1.8), (4.4, .1, 3.8), 'wall', 0)
    # ── patching: the routing field, each cord from its port up into the trough ──
    Cd = Group('cords', dyn=True, angle=180); random.seed(3)
    ports = [(Y0 + 11 * .6 + i * .6 + .077 + .446 * (.03 + .94 * (p + .5) / 24), .1 + .07 + r * 2 * U + U * .45) for i in range(4) for r in range(13) for p in range(24) if random.random() < .3]
    cu = Cd.bm.loops.layers.color.new('Col')
    for i, (y, z) in enumerate(ports):
        rk = int((y - (Y0 + 6.6)) / .6); e = Y0 + 6.6 + rk * .6 + (.045 if (y - Y0 - 6.6) % .6 < .3 else .555); sg = random.uniform(-.012, .012); x = -.95 + .02
        pts = [(x, y, z), (x + .022, y, z - .004), (x + .04 + abs(sg), y + (e - y) * .25, z - .022), (x + .045 + sg, y + (e - y) * .8, z - .016), (x + .05 + sg, e + sg, z + .06)]
        zz = z + .2
        while zz < 2.15: pts.append((x + .05 + sg + .006 * math.sin(zz * 9 + i), e + sg * 1.4, zz)); zz += .28
        pts += [(x + .05 + sg, e + sg, 2.24), (x + .03 + sg, e + sg * 3, 2.36), (x - .02 + sg * 3, e + sg * 4, 2.42), (x - .04 + sg * 3, e + .35, 2.4)]
        # smooth the corners once
        q = [pts[0]]
        for a, b in zip(pts, pts[1:]): q += [tuple(V(a).lerp(V(b), .25)), tuple(V(a).lerp(V(b), .75))]
        q.append(pts[-1]); f0 = len(Cd.bm.faces); Cd.add(tube(q, .0017 if i % 5 else .0022, 5), 'cord', uv='keep') if 'cord' in st.mats else (mat('cord', color='#d9a91c', rough=.4), Cd.add(tube(q, .0017, 5), 'cord', uv='keep'))
        Cd.bm.faces.ensure_lookup_table(); s = i / len(ports)
        for f in Cd.bm.faces[f0:]:
            for l in f.loops: l[cu] = (s, random.random() * 0 + (i * .618) % 1, 0 if i % 9 else 1, 1)
    # ── a glass front, then the operations room ──
    N.box((0, .2, 3.3), (15, .12, 1.6), 'wall', .01); 
    for x in (-7, -4.6, -2.3, -.95, .95, 2.3, 4.6, 7): N.box((x, .2, 1.3), (.06, .1, 2.6), 'blacksteel', .006)
    for a, b in ((-7, -4.6), (-4.6, -2.3), (-2.3, -.95), (.95, 2.3), (2.3, 4.6), (4.6, 7)): N.box(((a + b) / 2, .2, 1.3), (b - a - .06, .012, 2.55), 'glass', 0); N.box(((a + b) / 2, .2, .05), (b - a, .1, .1), 'blacksteel', .004)
    N.box((0, .2, 2.56), (14, .1, .08), 'blacksteel', .006); N.box((.0, 6.3, -.03), (15, 12.4, .06), 'carpet', 0, off=(0, 0)); N.box((0, 6.3, 4.3), (15, 12.4, .1), 'acou', 0)
    for s in (-1, 1): N.box((s * 7.5, 6.3, 2.1), (.1, 12.4, 4.4), 'acou', 0)
    for i in range(14):
        for s in (-1, 1): N.box((s * 7.4, .9 + i * .86, 2.1), (.09, .06, 4.2), 'walnut', .008, grain=2)
    N.box((0, 12.5, 2.1), (15, .1, 4.4), 'acou', 0); N.box((0, 12.3, 2.25), (12.3, .16, 3.5), 'blacksteel', .02); N.box((0, 12.2, .28), (12.6, .5, .5), 'walnut', .012, grain=0)
    mat('wallglow', color='#000', emit='#7fa6c8', power=.75); pr = Group('scr', set='proxy'); pr.add(plane(12, 3.2), 'wallglow', T(0, 12.18, 2.25) @ M.Rotation(math.pi / 2, 4, 'X')); 
    # two shallow arcs of desks
    mons = []
    for row, (R0, cy, nm) in enumerate(((9.5, 14.2, 5), (12.4, 14.6, 6))):
        zf = 0 if row == 0 else .16
        if row: N.box((0, 3.1, .08), (14.9, 3.4, .16), 'carpet', .01)
        for i in range(nm):
            t = -math.pi / 2 + (i - (nm - 1) / 2) * (2.05 / R0); X = T(R0 * math.cos(t), cy + R0 * math.sin(t), zf, rz=t + math.pi / 2)
            if row and R0 * math.cos(t) > -1.3: continue
            D.box((0, 0, .72), (1.96, .8, .035), 'walnut', .006, X=X, grain=0); D.box((0, .36, .4), (1.9, .02, .6), 'blacksteel', .004, X=X)
            for s in (-.92, .92): D.box((s, 0, .36), (.04, .7, .7), 'blacksteel', .006, X=X)
            for m, (mx, ma) in enumerate(((-.42, .16), (.42, -.16))):
                Y = X @ T(mx, .12, 1.12, rz=ma); D.box((0, 0, 0), (.78, .035, .44), 'blacksteel', .006, X=Y); D.box((0, -.0185, 0), (.765, .002, .42), 'screenoff', 0, X=Y); D.box((0, .05, -.2), (.05, .04, .36), 'blacksteel', .006, X=Y); D.box((0, .06, -.38), (.24, .18, .012), 'blacksteel', .004, X=Y)
                c = Y @ V((0, -.021, 0)); mons.append([round(v, 3) for v in (c.x, c.y, c.z, t + math.pi / 2 + ma, .75, .405)]); q = Y @ T(0, -.05, 0) @ M.Rotation(math.pi / 2, 4, 'X'); pr.add(plane(.74, .4), 'wallglow', q)
            D.box((-.1, -.18, .748), (.44, .13, .018), 'rubber', .004, X=X); D.box((.28, -.18, .75), (.06, .1, .026), 'rubber', .01, X=X); D.box((.62, -.1, .741), (.21, .3, .004), 'paper', 0, X=X @ T(0, 0, 0, rz=.05 * i))
            task_chair(D, X @ T(random.uniform(-.1, .1), -.62, 0, rz=math.pi + random.uniform(-.5, .5)))
    pr.finish()
    # ── a service bench: one compute node, lid off ──
    X = T(4.6, 3.0, .16, rz=-.42); at = lambda *p: [round(v, 3) for v in X @ V(p)]
    B.box((0, 0, .9), (1.9, .85, .05), 'walnut', .008, X=X, grain=0)
    for a in (-.88, .88):
        for b in (-.36, .36): B.box((a, b, .44), (.05, .05, .88), 'blacksteel', .006, X=X)
    B.box((0, 0, .3), (1.8, .76, .025), 'blacksteel', .005, X=X); B.box((-.1, -.02, .928), (1.25, .72, .006), 'matb', .002, X=X)
    S = X @ T(-.18, .02, .934)  # chassis 0.46 x 0.72 x 0.13
    B.box((0, 0, .004), (.72, .46, .008), 'alu', .002, X=S)
    for b in (-.228, .228): B.box((0, b, .066), (.72, .004, .13), 'alu', .001, X=S)
    B.box((.358, 0, .066), (.004, .46, .13), 'alu', .001, X=S); B.box((-.358, 0, .066), (.012, .46, .13), 'blacksteel', .002, X=S); B.box((.06, 0, .012), (.56, .44, .004), 'pcb', 0, X=S)
    for i in range(8): B.box((-.367, -.2 + i * .057, .066), (.012, .05, .11), 'blacksteel', .003, X=S)
    for gx in range(2):
        for gy in range(4):
            cx, cy = .02 + gx * .165, -.165 + gy * .11
            B.box((cx, cy, .022), (.14, .092, .014), 'copper', .002, X=S)
            for f in range(24): B.box((cx - .066 + f * .00575, cy, .066), (.0014, .09, .074), 'alu', 0, X=S)
            for q in (-1, 1): B.cyl((cx + q * .064, cy + .04, .1), .004, .008, 'steel', seg=8, X=None) if False else B.box((cx + q * .066, cy + .046, .1), (.008, .004, .012), 'steel', .001, X=S)
    for i in range(12): B.box((.285, -.2 + i * .0125 + (.12 if i > 5 else 0) + .02 * (i > 5), .035), (.12, .0035, .036), 'pcb', 0, X=S); B.box((.285, -.2 + i * .0125 + (.12 if i > 5 else 0) + .02 * (i > 5), .035), (.1, .005, .024), 'rubber', 0, X=S); B.box((.285, -.2 + i * .0125 + (.12 if i > 5 else 0) + .02 * (i > 5), .0165), (.115, .0038, .004), 'gold', 0, X=S)
    for i in range(5): y = -.18 + i * .09; B.box((-.16, y, .066), (.032, .086, .1), 'rubber', .004, X=S); B.add(sweep([(0, 0), (0, .006), (.004, .006), (.004, 0)], [(.036 * math.cos(a * .5236), .036 * math.sin(a * .5236), 0) for a in range(12)], closed=True), 'steel', S @ T(-.178, y, .066, ry=-math.pi / 2), uv='keep')
    for i in range(10): t = i / 9; B.add(tube([(.33, -.02 + i * .008, .03), (.3, -.02 + i * .008, .1 + .01 * math.sin(i)), (.1, .21 + .001 * i, .12), (-.12, .21, .06 + .004 * i)], .0022, 6), ('rubber', 'yellow', 'copper')[i % 3], S, uv='keep')
    Fn = []
    for i in range(5): c = S @ V((-.182, -.18 + i * .09, .066)); Fn.append([round(v, 4) for v in c])
    Fa = Group('fan', dyn=True)  # one rotor, instanced by the runtime
    Fa.cyl((0, 0, -.006), .012, .012, 'rubber', seg=16)
    for a in range(9):
        bm = bmesh.new(); r0, r1 = .011, .0345; t = a * 2 * math.pi / 9
        vs = [bm.verts.new((r * math.cos(t + d), r * math.sin(t + d), h)) for r, d, h in ((r0, 0, -.005), (r0, .55, .005), (r1, .85, .006), (r1, .3, -.006))]; bm.faces.new(vs); Fa.add(bm, 'fanb', smooth=False) if 'fanb' in st.mats else (mat('fanb', color='#17181b', rough=.4, two=True), Fa.add(bm, 'fanb'))
    # tools of the work around it
    B.box((.62, -.15, .932), (.3, .22, .006), 'paper', .001, X=X @ T(0, 0, 0, rz=.0)); B.box((.6, -.13, .938), (.3, .22, .004), 'paper', .001, X=X)
    B.rod(X @ V((.42, -.3, .938)), X @ V((.6, -.33, .938)), .007, 'yellow', 10); B.rod(X @ V((.6, -.33, .938)), X @ V((.72, -.35, .938)), .0025, 'steel', 8)
    M_ = X @ T(.55, .24, 1.28, rz=-.2); B.box((0, 0, 0), (.62, .03, .37), 'blacksteel', .006, X=M_); B.box((0, -.016, 0), (.6, .002, .345), 'screenoff', 0, X=M_); B.box((0, .04, -.18), (.05, .03, .34), 'steel', .006, X=M_); B.box((0, .04, -.348), (.26, .18, .01), 'steel', .004, X=M_)
    c = M_ @ V((0, -.019, 0)); bench_mon = [round(v, 3) for v in (c.x, c.y, c.z, -.42 - .2, .59, .335)]
    # an articulated lamp over the board
    L = [X @ V(p) for p in ((-.86, .32, .925), (-.86, .32, .95), (-.72, .3, 1.42), (-.3, .1, 1.72))]
    B.cyl(tuple(L[0]), .085, .025, 'blacksteel', bevel=.004); B.rod(L[1], L[2], .009, 'blacksteel', 8); B.rod(L[2], L[3], .009, 'blacksteel', 8); B.add(sphere(.018, 12, 8), 'steel', M.Translation(L[2])); 
    B.add(lathe([(.018, .12), (.035, .11), (.075, .02), (.085, 0), (.08, 0), (.07, .02), (.03, .1)], 28), 'blacksteel', M.Translation(L[3]) @ T(0, 0, -.1), uv='keep'); B.add(sphere(.028, 12, 8), 'lamp', M.Translation(L[3]) @ T(0, 0, -.045))
    light('SPOT', tuple(L[3] + V((0, 0, -.06))), 46, '#ffc78c', .035, look=tuple(S @ V((.02, 0, 0))), angle=115, blend=.7)
    for x in (-5.5, 0, 5.5): light('AREA', (x, 6.4, 4.15), 26, '#ffd9b0', .5, look=(x, 7, 0))
    for g in (H, K, N, D, B, Cd, Fa): g.finish()
    b = np.asarray([[l[0] * 1000, l[1] * 1000, l[2] * 1000, l[3], l[4]] for l in leds], np.int16); b.tofile(ROOT + '/out/web/s/amazon_leds.bin')
    return dict(cams=[((.55, -8.8, 1.5), (-.95, -5.3, 1.45), 30), ((-1.6, 1.2, 1.75), (1.6, 12, 1.9), 24), (at(-.95, -.95, 1.72), at(-.02, .06, .98), 34), ((0, -12.6, 1.3), (0, 0, 1.5), 28)], probe=(0, -4.5, 1.6),
                lm=dict(main=(3072, 40)), exposure=1.4, extra=dict(benchcam=[at(-.95, -.95, 1.72), at(.02, .06, .98), at(-1.5, -1.5, 1.9)], mons=mons, bench=bench_mon, fans=Fn, vcol=True))
if __name__ == '__main__': run('amazon', build, ROOT + '/out/web/s')
