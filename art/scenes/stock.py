"""The model shop: what the tabletop world is made of, and the parts it's made from.
Everything is drawn in full-size metres; grain, felt and brush marks are kept as big as
they'd be on a 1:24 model, which is what makes it read as one."""
import sys, os; sys.path.insert(0, __file__.rsplit('/', 2)[0])
from kit import *; from props import *
G = 11  # how much larger the hand and the grain are than the thing depicted
def stock():
    mat('bass', 'oak_veneer_01', color=(1.22, 1.1, .9), sat=.5, rough=.62, nor=.35, scale=G * .7)
    mat('bassd', 'oak_veneer_01', color=(.62, .46, .33), sat=.7, rough=.55, nor=.4, scale=G * .7)
    mat('board', 'oak_wood_planks', color=(1.08, .93, .75), sat=.55, rough=.5, nor=.4, scale=1.6)
    mat('walnut', 'black_walnut_veneer_02', color=(.6, .36, .23), rough=.4, nor=.3, scale=G * .5, coat=.2)
    mat('plas', 'painted_plaster_wall', color=(.93, .88, .79), sat=.4, rough=.85, nor=.5, scale=G * .5)
    mat('white', 'painted_plaster_wall', color=(1.0, .97, .91), sat=.3, rough=.6, nor=.25, scale=G * .5)
    mat('card', 'painted_plaster_wall', color=(.44, .42, .385), sat=.3, rough=.92, nor=.35, scale=G * .4)
    mat('brick', 'painted_plaster_wall', color=(.50, .205, .13), sat=.5, rough=.78, nor=.45, scale=G * .5)
    mat('brickd', 'painted_plaster_wall', color=(.36, .155, .11), sat=.5, rough=.78, nor=.45, scale=G * .5)
    mat('serp', 'painted_plaster_wall', color=(.285, .345, .235), sat=.6, rough=.78, nor=.5, scale=G * .5)
    mat('buff', 'painted_plaster_wall', color=(.78, .65, .45), sat=.6, rough=.8, nor=.4, scale=G * .5)
    mat('ochre', 'painted_plaster_wall', color=(.70, .47, .20), sat=.6, rough=.75, nor=.4, scale=G * .5)
    mat('navy', 'painted_plaster_wall', color=(.075, .105, .19), sat=.5, rough=.6, nor=.35, scale=G * .5)
    mat('slate', 'dark_rock', color=(.42, .45, .50), sat=.35, rough=.65, nor=.3, scale=G * .3)
    mat('road', 'painted_concrete', color=(.23, .225, .22), sat=.3, rough=.9, nor=.6, scale=G * .5)
    mat('walk', 'painted_plaster_wall', color=(.42, .215, .15), sat=.5, rough=.8, nor=.4, scale=G * .5)
    mat('pave', 'painted_plaster_wall', color=(.60, .575, .53), sat=.3, rough=.85, nor=.4, scale=G * .5)
    mat('flock', 'terry_cloth', color=(.235, .27, .10), sat=.15, rough=1, nor=1.0, scale=3.2)
    mat('earth', 'dirty_carpet', color=(.42, .30, .20), sat=.6, rough=1, nor=.7, scale=5)
    mat('strata', files=strata(), dim=(14, 9), color=(1, 1, 1), nor=0, rough=.7)
    mat('water', color='#1b2a28', rough=.06, coat=.4)
    mat('brass', color='#b8904e', rough=.3, metal=1)
    mat('steel', color='#a9adb0', rough=.32, metal=1)
    mat('black', color='#1a1b1d', rough=.5, metal=.3)
    mat('red', color='#a5301c', rough=.36, coat=.3)
    mat('cream', color='#e6d9b8', rough=.4, coat=.2)
    mat('green', color='#2f4a3a', rough=.4, coat=.2)
    mat('velvet', 'velour_velvet', color=(.42, .035, .03), sat=.5, rough=.95, nor=.6, scale=3)
    mat('feltb', 'terry_cloth', color=(.055, .10, .24), sat=.1, rough=1, nor=.5, scale=1.4)
    mat('leather', 'brown_leather', color=(.55, .30, .19), sat=.9, rough=.45, scale=1.4)
    mat('rubber', color='#111214', rough=.7)
    mat('paper', color='#ebe4d2', rough=.85)
    mat('glass', color='#cfdcd8', rough=.05, alpha=.16)
    mat('pane', color='#1c2326', rough=.12)                                         # unlit, seen from the street
    mat('lit', color='#f3dcae', rough=.6, emit='#ffc070', power=5.5)                  # tracing paper with a lamp behind it
    mat('bulb', color='#fff0d0', rough=.4, emit='#ffc27a', power=60)
    mat('cool', color='#eef2f0', rough=.4, emit='#dfe9ff', power=16)
    for n, c in (('sponge', (.24, .27, .10)), ('spongeo', (.50, .34, .09)), ('rust', (.42, .17, .07))): mat(n, 'terry_cloth', color=c, sat=.2, rough=1, nor=1.6, scale=1.1)
def strata():
    """The edge of the baseboard: plies of birch with their glue lines, and cork between."""
    d = f'{CACHE}/proj'; os.makedirs(d, exist_ok=True); F = {'diff': f'{d}/strata_diff.png'}
    if not os.path.exists(F['diff']):
        from PIL import Image
        w, h = 1024, 658; r = np.random.default_rng(5); im = np.zeros((h, w, 3)); y = 0
        while y < h:
            t = int(r.integers(15, 24)); c = np.array([.66, .47, .28]) * r.uniform(.8, 1.12) if r.random() < .72 else np.array([.36, .22, .125])
            g = np.repeat(r.standard_normal((t, w // 32 + 1)), 32, 1)[:, :w] * .035 + r.standard_normal((t, w)) * .03; im[y:y + t] = (c + g[: min(t, h - y), :, None]) if y + t <= h else (c + g[:h - y, :, None]); im[max(0, y - 2):y] *= .38; y += t
        Image.fromarray((np.clip(im, 0, 1) ** (1 / 1.0) * 255).astype(np.uint8)).save(F['diff'])
    return F

R = random.Random(11)
def pane(g, X, w, h, on=None):
    on = R.random() < .42 if on is None else on
    g.add(plane(w, h), 'lit' if on else 'pane', X @ M.Rotation(math.pi / 2, 4, 'X'))
def sash(g, X, w, h, trim='white', nx=2, ny=2, on=None, deep=.22, arch=False, sill=True, t=.09):
    """A window: the paper pane, its bars, and the stone round it. X: centre of the foot, facing -Y."""
    pane(g, X @ T(0, deep, h / 2), w, h, on)
    b = lambda c, s, m=trim: g.box(c, s, m, .012, X=X)
    b((0, deep - .04, t / 2), (w, .08, t)); b((0, deep - .04, h - t / 2), (w, .08, t))
    for s in (-1, 1): b((s * (w - t) / 2, deep - .04, h / 2), (t, .08, h))
    for i in range(1, nx): b((-w / 2 + w * i / nx, deep - .045, h / 2), (.055, .06, h - .1))
    for i in range(1, ny): b((0, deep - .045, h * i / ny), (w - .1, .06, .055))
    if sill: b((0, -.04, -.07), (w + .34, .34, .14)); b((0, -.02, h + .13), (w + .3, .16, .26))
def front(g, X, w, h, wins, m, th=.3, trim='white', nx=2, ny=2, on=None, sill=True):
    """A wall w wide standing at X (its lower left corner, facing -Y) with windows [(x, z, w, h)] set into it."""
    bm = Group('_t'); bm.wall(0, w, 0, h, 0, th, [(x - a / 2, x + a / 2, z, z + b) for x, z, a, b in wins], m)
    me = bm.bm; g.add(me.copy(), m, X); me.free()
    for x, z, a, b in wins: sash(g, X @ T(x, 0, z), a, b, trim, nx, ny, on, sill=sill)
def grid(w, cols, zs, ww, wh, skip=()): return [((i + .5) * w / cols, z, ww, wh) for z in zs for i in range(cols) if (i, z) not in skip]

def rowhouse(g, x, y, rz, w=5.2, d=9, floors=3, m='brick', shop=False):
    """Philadelphia: brick, white cornice, marble steps. Foot of the front at (x, y), facing -Y turned by rz."""
    X = T(x, y, 0, rz=rz); h = floors * 3.05 + .7; n = 2 if w < 6 else 3; zs = [1.0 + 3.05 * i for i in range(floors)]
    W = [q for q in grid(w, n, zs, 1.05, 1.75) if not (q[1] == zs[0] and q[0] < w / n)]
    if shop: W = [q for q in W if q[1] != zs[0]]
    front(g, X @ T(-w / 2, 0, 0), w, h, W + ([(w / 2, .7, w * .72, 2.0)] if shop else []), m, nx=2, ny=2)
    for a, sx in ((0, -1), (0, 1)): g.box((sx * (w / 2 - .15), d / 2 + .15, h / 2), (.3, d - .3, h), m, .01, X=X)
    front(g, X @ T(w / 2, d, 0, rz=math.pi), w, h, [(q[0], q[1], .95, 1.5) for q in grid(w, n, zs, 1, 1.5)], m)
    g.box((0, d / 2, h - .32), (w - .5, d - .5, .12), 'card', 0, X=X)
    g.box((0, -.18, h + .02), (w + .1, .52, .26), 'white', .03, X=X); g.box((0, -.1, h - .32), (w, .3, .3), 'white', .02, X=X)
    k = int(w / .42)
    for i in range(k): g.box((-w / 2 + (i + .5) * w / k, -.2, h - .18), (.12, .22, .18), 'white', 0, X=X)
    if not shop:
        dx = -w / 2 + w / n / 2; g.box((dx, -.02, 1.55), (1.15, .2, 2.5), 'white', .02, X=X); g.box((dx, -.1, 1.45), (.86, .12, 2.1), R.choice(['green', 'navy', 'red', 'black']), .015, X=X)
        for i in range(3): g.box((dx, -.3 - .3 * (2 - i) * .9, .07 + .14 * i), (1.2, .34, .14), 'white', .015, X=X)
    else: g.box((0, -.55, 3.0), (w * .8, 1.1, .08), R.choice(['green', 'red', 'cream']), .02, rot=(-.32, 0, 0), X=X)
    if R.random() < .8: g.box((R.uniform(-1, 1), d * R.uniform(.3, .8), h + .5), (.6, 1.0, 1.7), m, .02, X=X)
    if R.random() < .4: g.cyl(tuple(X @ V((R.uniform(-1, 1), d * .6, h - .2))), .55, 1.3, 'bassd', seg=14)

def blob(r, seed, squash=.85, seg=3):
    """A torn piece of dyed sponge: lumpy at the scale of the piece, open and ragged at the scale of a pore."""
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=seg, radius=r); q = random.Random(seed); o = V((q.uniform(0, 99), q.uniform(0, 99), q.uniform(0, 99)))
    from mathutils import noise
    for v in bm.verts:
        d = v.co.normalized(); n = noise.noise(d * 1.6 + o) * .38 + noise.noise(d * 4.2 + o) * .22 + (abs(noise.noise(d * 9.5 + o)) - .25) * .42; v.co *= 1 + n; v.co.z *= squash
    return bm
CRUMBS = []
def tree(g, x, y, h=6.5, seed=0, m='sponge', z=0, fine=True):
    """Twisted wire for the trunk and limbs, bits of sponge pulled over the ends."""
    q = random.Random(seed); top = []; k = 6
    for i in range(k):
        a = i * 6.283 / k + q.uniform(-.4, .4); r = h * q.uniform(.15, .29); e = h * q.uniform(.62, .86); w = .045
        P = [(x + w * math.cos(a), y + w * math.sin(a), z), (x + w * math.cos(a + 1.4), y + w * math.sin(a + 1.4), z + h * .16), (x + w * math.cos(a + 2.8), y + w * math.sin(a + 2.8), z + h * .32), (x + r * .4 * math.cos(a), y + r * .4 * math.sin(a), z + h * .5), (x + r * math.cos(a), y + r * math.sin(a), z + e)]
        g.tube(P, [.1, .085, .08, .055, .025], 'bassd', 5); top.append((P[-1], .145)); b = a + q.uniform(-.7, .7); t = (P[3][0] + r * .75 * math.cos(b), P[3][1] + r * .75 * math.sin(b), P[3][2] + h * q.uniform(.06, .16)); g.tube([P[3], t], [.045, .02], 'bassd', 4); top.append((t, .105))
    top += [((x + q.uniform(-.3, .3), y + q.uniform(-.3, .3), z + h * .9), .15), ((x, y, z + h * .72), .17)]
    for i, (p, r) in enumerate(top):
        if not fine and i % 2 and i < 2 * k: continue
        s = h * r * q.uniform(.85, 1.2) * (1 if fine else 1.3); b = blob(s, seed * 17 + i, q.uniform(.7, .95), 2)
        if fine: # crumbs shed over it, laid in live
            b.verts.ensure_lookup_table(); [CRUMBS.append((v.co.x * 1.04 + p[0], v.co.y * 1.04 + p[1], v.co.z * 1.04 + p[2], q.uniform(.09, .2), 'sponge spongeo rust'.split().index(m))) for v in b.verts if q.random() < .55]
        g.add(b, m, T(*p))
def lamp(g, x, y, z=0, h=4.2, arm=0, power=70, glow=True):
    g.add(lathe([(.2, 0), (.2, .1), (.1, .3), (.055, .6), (.045, h - .3), (.09, h - .24), (.05, h - .1), (.02, h - .06)], 10), 'black', T(x, y, z)); g.add(sphere(.2, 12, 8), 'bulb', T(x, y, z + h + .1)); g.add(lathe([(.23, h + .26), (.12, h + .36), (0, h + .42)], 10), 'black', T(x, y, z))
    if glow: light('POINT', (x, y, z + h + .1), power, '#ffb768', .2)
def bench(g, x, y, rz=0, z=0):
    X = T(x, y, z, rz=rz)
    for i in range(4): g.box((0, -.2 + i * .13, .46), (1.9, .1, .05), 'bassd', .008, X=X)
    for i in range(3): g.box((0, .27, .62 + i * .13), (1.9, .05, .1), 'bassd', .008, X=X)
    for s in (-1, 1): g.box((s * .8, .02, .22), (.07, .5, .44), 'black', .008, X=X); g.box((s * .8, .28, .68), (.07, .06, .5), 'black', .008, X=X)
def line(g, pts, w, m, z, closed=False, h=.03):
    g.add(sweep([(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)], [(p[0], p[1], z) for p in pts], closed), m)
def rounded(x0, y0, x1, y1, r, n=6):
    P = []
    for cx, cy, a in ((x1 - r, y0 + r, -math.pi / 2), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, math.pi / 2), (x0 + r, y0 + r, math.pi)): P += arc_pts(cx, cy, r, a, a + math.pi / 2, n)
    return P
