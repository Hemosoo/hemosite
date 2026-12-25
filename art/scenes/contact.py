import sys; sys.path.insert(0, __file__.rsplit('/', 2)[0])
from kit import *; from mats import common; from props import *
def city(g, seed, x0, x1, y0, y1, n, hmin, hmax, C, gap=1.25):
    """Blocks with setbacks, mechanical floors and roof clutter. C collects what each one's windows are doing."""
    r = random.Random(seed); done = []
    for _ in range(n * 6):
        if len(done) >= n: break
        w, d = r.uniform(16, 34), r.uniform(16, 32); x, y = r.uniform(x0, x1), r.uniform(y0, y1)
        if any(abs(x - a) < (w + c) / 2 * gap and abs(y - b) < (d + e) / 2 * gap for a, b, c, e in done): continue
        done.append((x, y, w, d)); k = math.exp(-((x - 40) / 120) ** 2); h = r.uniform(hmin, hmax) * (.45 + .75 * k) * r.choice((.7, 1, 1, 1.3)); building(g, x, y, w, d, h, r, C)
def building(g, x, y, w, d, h, r, C):
    z = -16; s = r.random(); id = len(C); C.append(1); m = 'city'
    def blk(w, d, a, b, bev=.0):
        bm = box((w, d, b - a), bev); f0 = len(g.bm.faces); g.add(bm, m, T(x, y, (a + b) / 2), off=(id * 57.0 % 400, 0), smooth=False)
    if s < .4: blk(w, d, z, h)
    elif s < .75: a = h * r.uniform(.5, .75); blk(w, d, z, a); blk(w * .78, d * .78, a, h); 
    else: a, b = h * .5, h * .8; blk(w, d, z, a); blk(w * .84, d * .84, a, b); blk(w * .6, d * .6, b, h)
    g.box((x + w * .1, y, h + 2), (w * .3, d * .35, 4), 'cityd', 0)
    if r.random() < .3: g.rod((x, y, h + 3), (x, y, h + r.uniform(10, 22)), .25, 'cityd', 5)
def build():
    world(hdri='qwantani_night_puresky', strength=.5, rot=.6, color=(.75, .88, 1.15))
    common('blacksteel', 'steel', 'rubber', 'brass', 'white', 'iron')
    mat('decking', 'wood_planks', color=(.62, .48, .36), rmul=.8, scale=.8); mat('gravel', 'gravel_concrete_02', color=(.45, .45, .47)); mat('parap', 'red_brick_03', color=(.62, .5, .46), sat=.8); mat('cop', 'concrete_wall_008', color=(.62, .62, .62)); mat('planter', 'concrete_wall_008', color=(.42, .42, .43)); mat('soil', 'forest_ground_04', color=(.3, .26, .2))
    mat('city', color='#0b0d12', rough=.6); mat('cityd', color='#090a0d', rough=.8); mat('lampb', color='#fff', emit='#ffb469', power=16); mat('cushion', 'rough_linen', color=(.72, .68, .6), scale=.4); mat('teak', 'oak_wood_planks', color=(.72, .5, .34), rough=.5); mat('tank', 'dark_wooden_planks', color=(.55, .45, .38), scale=.7); mat('paper', color='#d9d6cd', rough=.8); mat('zinc', color='#7d8186', rough=.45, metal=.8)
    F = Group('deck', imp=1.0); P = Group('props', imp=1.5); R = Group('roof', imp=.5); Ct = Group('citylm', set='city', imp=1)
    # a timber deck over gravel, a brick parapet with a stone coping, a steel rail
    n = 62
    for i in range(n): F.box((0, -4.4 + i * .102, .06), (10.4, .094, .03), 'decking', .004, grain=0)
    for y in (-4.46, 1.9): F.box((0, y, .03), (10.4, .04, .1), 'decking', .006, grain=0)
    F.box((0, -2, -.04), (24, 18, .06), 'gravel', 0, off=(0, 0))
    for (cx, cy, w, d) in ((0, 3.1, 24, .3), (-9.2, -3, .3, 12), (9.2, -3, .3, 12)):
        F.box((cx, cy, .3), (w, d, .78), 'parap', 0, off=(0, 0)); F.box((cx, cy, .73), (w + .1, d + .1, .09), 'cop', .015)
    for i in range(16): F.rod((-9 + i * 1.2, 3.1, .77), (-9 + i * 1.2, 3.1, 1.14), .012, 'blacksteel', 8)
    F.tube([(-9.1, 3.1, 1.15), (9.1, 3.1, 1.15)], .02, 'blacksteel', 12, uv='keep')
    # two chairs turned to the view, a low table between them, a lamp, two cups
    def lounge(X):
        for s in (-.3, .3): P.add(tube([(s, -.42, .04), (s, -.36, .4), (s, .28, .3), (s, .5, .92)], .017, 10), 'blacksteel', X, uv='keep'); P.add(tube([(s, .1, .32), (s, .42, .04)], .017, 10), 'blacksteel', X, uv='keep'); P.add(tube([(s, -.36, .4), (s * 1.12, -.36, .58), (s * 1.12, .3, .6), (s, .4, .62)], .015, 10), 'blacksteel', X, uv='keep'); P.box((s * 1.12, -.04, .6), (.07, .6, .022), 'teak', .008, X=X, grain=1)
        for i in range(8): P.box((0, -.32 + i * .078, .385 - i * .0118), (.62, .066, .018), 'teak', .005, X=X, grain=0)
        for i in range(8): P.box((0, .3 + i * .027, .36 + i * .078), (.62, .018, .066), 'teak', .005, X=X, grain=0, rot=(-.33, 0, 0))
        b = box((.56, .56, .09), .035); P.add(b, 'cushion', X @ T(0, -.06, .42, rx=-.15)); b = box((.56, .1, .52), .038); P.add(b, 'cushion', X @ T(0, .34, .66, rx=-.33))
    lounge(T(-1.05, .55, .075, rz=math.pi + .22)); lounge(T(1.0, .5, .075, rz=math.pi - .28))
    P.add(lathe([(0, 0), (.16, 0), (.16, .015), (.025, .03), (.022, .4), (.28, .41), (.285, .425), (.28, .44), (0, .44)], 40), 'blacksteel', T(-.02, .62, .075), uv='keep')
    P.add(lathe([(0, 0), (.06, 0), (.062, .012), (.012, .02), (.011, .2), (.02, .205), (.02, .21)], 24), 'brass', T(.1, .7, .515), uv='keep'); P.add(sphere(.05, 24, 16), 'lampb', T(.1, .7, .765), uv='keep'); light('POINT', (.1, .7, .82), 13, '#ffb066', .06)
    for x, y in ((-.13, .54), (-.04, .8)): P.add(lathe([(0, 0), (.03, 0), (.036, .07), (.033, .07), (.028, .008), (0, .008)], 24), 'white', T(x, y, .515), uv='keep'); P.add(tube([(x + .034 + .02 * math.sin(a), y, .515 + .035 + .018 * math.cos(a)) for a in [i * math.pi / 8 for i in range(9)]], .004, 6), 'white', uv='keep')
    # a folded paper plane left on the coping: one more thing for people who look
    Xp = T(1.9, 3.06, .782, rz=2.3); fold = {'n': (0, .13, .012), 'l': (-.052, -.07, .024), 'r': (.052, -.07, .024), 'k': (0, -.075, -.0), 'a': (-.007, -.074, .023), 'b': (.007, -.074, .023)}
    mat('paper2', color='#d9d6cd', rough=.8, two=True); bm = bmesh.new(); v = {k: bm.verts.new(p) for k, p in fold.items()}; [bm.faces.new([v[c] for c in t]) for t in ('nla', 'nbr', 'nak', 'nkb')]; Pp = Group('plane', dyn=True); Pp.add(bm, 'paper2', smooth=False); Pp.finish()
    # planters, a stair head with one lamp, a water tank on legs, vents
    for x in (-4.3, 4.35): P.box((x, 1.35, .33), (1.5, .5, .5), 'planter', .02); P.box((x, 1.35, .565), (1.4, .4, .05), 'soil', 0)
    R.box((6.6, -6.3, 1.4), (3.2, 3.0, 2.9), 'parap', 0, off=(0, 0)); R.box((6.6, -6.3, 2.9), (3.5, 3.3, .12), 'cop', .02); R.box((5.6, -4.78, 1.08), (.95, .06, 2.1), 'blacksteel', .01); R.box((5.6, -4.68, 2.42), (.16, .14, .2), 'lampb', .02); light('POINT', (5.6, -4.4, 2.35), 26, '#ffb066', .08)
    for i in range(3): R.cyl((-7.4 + i * .95, -4.2 + .3 * i, 0), .14, .7 + .2 * i, 'zinc', seg=20); R.add(lathe([(.2, 0), (.22, .02), (.12, .14), (0, .16)], 20), 'zinc', T(-7.4 + i * .95, -4.2 + .3 * i, .72 + .2 * i), uv='keep')
    for a in range(4): t = a * math.pi / 2 + .78; R.rod((-6.6 + 1.1 * math.cos(t), -8 + 1.1 * math.sin(t), 0), (-6.6 + 1.0 * math.cos(t), -8 + 1.0 * math.sin(t), 2.7), .05, 'blacksteel', 8)
    R.add(lathe([(0, 2.7), (1.3, 2.7), (1.25, 5.1), (0, 5.1)], 40), 'tank', T(-6.6, -8, 0), uv='keep'); R.add(lathe([(1.4, 5.1), (0, 6.0)], 40), 'zinc', T(-6.6, -8, 0), uv='keep')
    for z in (3.1, 3.7, 4.3, 4.8): R.add(tube([(-6.6 + 1.3 * math.cos(a), -8 + 1.3 * math.sin(a), z) for a in [i * 2 * math.pi / 40 for i in range(40)]], .014, 6, True), 'blacksteel', uv='keep')
    # the city: unlit solids; the runtime puts people in them
    C = []
    city(Ct, 3, -330, 340, 250, 420, 46, 30, 92, C); city(Ct, 5, -420, 440, 440, 640, 44, 40, 130, C); city(Ct, 9, -300, 320, 205, 240, 12, 12, 30, C, 1.4)
    # three towers of their own shape, near the middle: a stone clock tower and two glass ones, loosely after Philadelphia's
    def clock(x, y):
        z0 = -16; Ct.box((x, y, 12), (46, 40, 56), 'stonec', 0); Ct.box((x, y, 62), (17, 17, 48), 'stonec', 0); Ct.box((x, y, 88), (19, 19, 3), 'stonec', 0)
        Ct.add(lathe([(8.5, 0), (8.2, 10), (7.2, 16), (4.8, 24), (3.2, 30), (1.6, 33), (1.4, 38), (.0, 39)], 8), 'stonec', T(x, y, 89), uv='box', smooth=False); Ct.box((x, y, 131), (1.6, 1.6, 7), 'stonec', .3)
        for s in (-1, 1): Ct.add(cyl(3.1, .4), 'clockf', T(x, y - 8.25, 101, rx=math.pi / 2))
    mat('stonec', color='#2a2620', rough=.8, emit='#ffbe7a', power=.05); mat('clockf', color='#fff', emit='#ffe2ae', power=2.4); clock(-46, 300)
    r = random.Random(2); C += [1]; id = len(C)
    for a, b, w in ((-16, 118, 34), (118, 138, 29), (138, 150, 23)): Ct.box((38, 330, (a + b) / 2), (w, w, b - a), 'city', 0, off=(31, 0))
    Ct.add(cyl(16.2, 26, .4, 4), 'cityc', T(38, 330, 150, rz=math.pi / 4), uv='box', smooth=False); Ct.rod((38, 330, 172), (38, 330, 206), .5, 'cityd', 6); mat('cityc', color='#10141c', rough=.4, emit='#9fc0ff', power=.05)
    bm = box((38, 26, 212), 0); [setattr(v.co, 'z', v.co.z - (0 if v.co.x < 0 else 22)) for v in bm.verts if v.co.z > 0]; Ct.add(bm, 'city', T(108, 372, 90), off=(77, 0), smooth=False); C += [1, 1]
    Ct.box((0, 206, -15), (900, 3, 4), 'cityd', 0)
    for i in range(9): x = -150 + i * 0; Ct.box((-128 + 0, 96 + i * 13, -9.5), (7, 1.6, 9), 'cityd', 0)
    Ct.box((-128, 148, -4.6), (10, 118, 1.1), 'cityd', 0)
    for i in range(12): Ct.rod((-123.2, 94 + i * 9.6, -4), (-123.2, 94 + i * 9.6, 1.2), .09, 'cityd', 5)
    Ct.finish(); city_o = st.sets.pop('city')[0]; st.dyn.append(city_o)
    for g in (F, P, R): g.finish()
    light('AREA', (0, 60, 20), 60000, '#8fa6d8', 90, 16, look=(0, 0, 1))
    return dict(cams=[((.35, -5.6, 1.75), (.2, 40, 6.5), 26), ((-2.8, -2.2, 1.35), (0, .7, .6), 35), ((0, -7, 1.7), (0, 10, 3), 28)], probe=(0, -1.2, 1.6), lm=dict(main=(3072, 48)), exposure=2.2, sky=True)
if __name__ == '__main__': run('contact', build, ROOT + '/out/web/s')
