"""The swordsman: a puppet's build. Head, hands and shins are carved and painted
wood; the jacket, trousers and wraps are cloth stretched over it. Each piece is a
distance field, one rigid piece per bone. Metres, y up, facing +z, his left is +x;
every piece's origin is the joint it hangs from.

Usage: python figure.py out.glb
"""
import bpy, bmesh, math, sys
import numpy as np
from skimage.measure import marching_cubes
from scipy.ndimage import map_coordinates

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
A = lambda *p: np.array(p, float)
def ln(P): return np.sqrt((P * P).sum(-1))
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def cone(P, a, b, r0, r1, sq=(1, 1, 1)):
    """A limb: from a (radius r0) to b (radius r1), its section squashed."""
    s = A(*sq); Q = (P - a) / s; d = (b - a) / s; h = np.clip((Q @ d) / (d @ d), 0, 1)
    return (ln(Q - h[..., None] * d) - (r0 + (r1 - r0) * h)) * min(sq)
def ball(P, c, r): r = A(*r) if np.ndim(r) else A(r, r, r); q = (P - c) / r; return (ln(q) - 1) * r.min()
def slab(P, c, h, r=.01): q = np.abs(P - c) - (A(*h) - r); return ln(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r
def rot(P, ax, a, c=(0, 0, 0)):
    c = A(*c); Q = P - c; s, k = math.sin(a), math.cos(a); x, y, z = Q[..., 0], Q[..., 1], Q[..., 2]
    if ax == 'x': R = (x, k * y + s * z, -s * y + k * z)
    elif ax == 'y': R = (k * x - s * z, y, s * x + k * z)
    else: R = (k * x + s * y, -s * x + k * y, z)
    return np.stack(R, -1) + c
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

PARTS = []
def part(name, fn, lo, hi, tris, mat, vox=.0052, ink=None):
    ax = [np.arange(l, h + vox, vox) for l, h in zip(lo, hi)]
    G = np.stack(np.meshgrid(*ax, indexing='ij'), -1); D = fn(G)
    v, f, n, _ = marching_cubes(D, 0, spacing=(vox,) * 3); v += A(*lo)
    me = bpy.data.meshes.new(name); me.from_pydata([(p[0], -p[2], p[1]) for p in v], [], [tuple(int(i) for i in t) for t in f]); me.update()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / len(f))
    dg = bpy.context.evaluated_depsgraph_get(); me2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me2; me2.name = name
    bm = bmesh.new(); bm.from_mesh(me2); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me2); bm.free()
    for p in me2.polygons: p.use_smooth = True
    # occlusion and worn edges, read off the field itself
    V = np.array([(q.co.x, q.co.z, -q.co.y) for q in me2.vertices]); N = np.array([(q.normal.x, q.normal.z, -q.normal.y) for q in me2.vertices])
    at = lambda P: map_coordinates(D, ((P - A(*lo)) / vox).T, order=1, mode='nearest')
    ao = np.zeros(len(V)); w = 0
    for h in (.006, .014, .03, .05): ao += np.clip(at(V + N * h) / h, 0, 1) / (1 + h * 30); w += 1 / (1 + h * 30)
    ao /= w; edge = np.clip((at(V - N * .012) + .0105) / .0105, 0, 1)
    c = me2.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.stack([ao, edge, np.clip(ink(V), 0, 1) if ink else np.zeros(len(V)), np.ones(len(V))], -1).ravel())
    me2.color_attributes.active_color = c
    mt = bpy.data.materials.get(mat) or bpy.data.materials.new(mat); me2.materials.clear(); me2.materials.append(mt); PARTS.append((name, len(me2.polygons)))

# ── head: origin at the base of the neck. A little large, as a puppet's is ──
HS = 1.13; C = A(0, .150, .012)
def head_(P):
    P = P.copy(); P[..., 0] = np.abs(P[..., 0])
    d = ball(P, C + A(0, .018, -.012), (.0800, .0930, .0940))
    d = smin(d, ball(P, C + A(0, -.040, .022), (.0545, .0590, .0630)), .032)       # jaw
    d = smin(d, ball(P, C + A(0, -.079, .050), (.020, .016, .019)), .024)            # chin
    d = smin(d, ball(P, C + A(.037, -.021, .053), (.021, .017, .019)), .017)         # cheek
    d = smin(d, cone(P, A(0, -.02, -.004), A(0, .085, .002), .045, .041), .012)     # neck
    d = smax(d, -ball(P, C + A(.032, .000, .098), (.026, .0140, .021)), .010)       # eye sockets
    d = smin(d, ball(P, C + A(.031, -.0040, .0762), (.0175, .0088, .0085)), .003)    # lids, lowered
    d = smin(d, cone(P, C + A(.009, .0165, .0858), C + A(.050, .0225, .0650), .0062, .0040), .006) # brow
    d = smin(d, cone(P, C + A(0, .010, .083), C + A(0, -.026, .1010), .0052, .0088), .009) # nose
    d = smax(d, -cone(P, C + A(0, -.0525, .091), C + A(.0185, -.0515, .083), .0024, .0016), .003) # mouth
    d = smin(d, ball(P, C + A(.0825, -.010, -.006), (.0085, .024, .0155)), .005)      # ear
    return d
def head(P): return head_(P / HS) * HS
def face(P):
    """What the brush did: brows, the line of the lashes, the mouth."""
    Q = P / HS; Q[..., 0] = np.abs(Q[..., 0]); f = Q[..., 2] > .04
    b = cone(Q, C + A(.009, .0165, .0900), C + A(.051, .0230, .0690), .0050, .0028); l = cone(Q, C + A(.0145, -.0088, .0850), C + A(.0480, -.0066, .0735), .0020, .0030); m = cone(Q, C + A(0, -.0525, .0930), C + A(.0165, -.0515, .0850), .0016, .0010)
    return f * np.maximum(np.maximum(smooth(.0022, -.0006, b), smooth(.0020, -.0004, l)), .7 * smooth(.0014, -.0004, m))
part('head', head, (-.13, -.075, -.13), (.13, .320, .150), 15000, 'skin', .0030, face)
# hair: a close cap, and over it locks cut as separate chips, each with a ridge
# down its back and a point; they leave the crown and are blown to his left and back
HC, HR = C + A(0, .020, -.014), A(.0855, .0905, .0945)
def cap(P):
    P = P / HS; d = ball(P, HC, HR); d = smax(d, (P[..., 2] - (.040 + .55 * (P[..., 1] - C[1] - .055))) * .8, .012); d = smax(d, -(P[..., 1] - (C[1] - .036 + .35 * np.maximum(0, P[..., 2] + .04) - .25 * np.maximum(0, -P[..., 2] - .03))), .012)
    return np.maximum(d, -head_(P) - .003) * HS
part('hair', cap, (-.13, .05, -.15), (.13, .340, .120), 2600, 'hair', .0046, lambda P: np.ones(len(P)))
rng = np.random.default_rng(5); WIND = A(.80, .16, -.60); UP = A(0, 1, 0); chips = [[], [], []]
def on(th, ph, r=1): return HC + HR * r * A(math.sin(th) * math.sin(ph), math.cos(th), math.sin(th) * math.cos(ph))
def chip(th, ph, L, w, lift, blow, curl=0., drop=0.):
    """A lock from (th, ph) on the skull, L radians long down the back of the head, face or side."""
    n = 7; S = np.linspace(0, 1, n); Pn = [on(th + s * L, ph + curl * s, 1.0 + .015 + .09 * math.sin(min(1, s * 1.6) * math.pi / 2) * lift + lift * .30 * s * s) + (WIND * blow - UP * drop) * s ** 2.2 for s in S]
    V, F, K = chips; b = len(V)
    for k, s in enumerate(S):
        t = Pn[min(n - 1, k + 1)] - Pn[max(0, k - 1)]; t /= np.linalg.norm(t); o = Pn[k] - HC; o -= t * (o @ t); o /= np.linalg.norm(o); side = np.cross(t, o)
        ww = w * (.62 + .75 * s - 1.37 * s ** 2.6) + .0004; hh = ww * .62
        for x, y, e in ((-1, 0, .25), (-.38, .82, .1), (.10, 1.0, .62), (.55, .62, .1), (1, -.05, .25), (0, -.55, 0)): V.append((Pn[k] + side * x * ww + o * y * hh) * HS); K.append((.45 + .55 * min(1, s * 1.8 + (y > .5) * .35), max(e * (.35 + .65 * s), smooth(.86, 1., s) * .8), 0, 1))
    for k in range(n - 1):
        for m in range(6): F.append((b + k * 6 + m, b + k * 6 + (m + 1) % 6, b + (k + 1) * 6 + (m + 1) % 6, b + (k + 1) * 6 + m))
    F.append(tuple(b + (n - 1) * 6 + m for m in range(6)))
U = rng.uniform
for i in range(17):   # nape and sides, the longest
    ph = .98 + (2 * math.pi - 1.96) * i / 16 + U(-.05, .05); bk = max(0, -math.cos(ph)); chip(1.02 + .06 * bk, ph, .62 + .42 * bk + U(-.10, .10), .0205 + U(0, .004), .55 + U(-.2, .3), .016 + .022 * bk + U(0, .010), U(-.10, .10), .004)
for i in range(15):   # the row above
    ph = .80 + (2 * math.pi - 1.6) * i / 14 + U(-.08, .08); chip(.62, ph, .72 + U(-.10, .14), .0225 + U(0, .004), .80 + U(-.2, .35), .022 + U(0, .014), U(-.16, .10))
for i in range(11):   # the fringe: parted at his right, falling over the brow and swept across
    u = i / 10; ph = -.98 + 1.96 * u; chip(.60, ph, .66 + .20 * abs(u - .28) + U(-.05, .07), .0190 + U(0, .004), .62 + U(-.1, .25), .012 + .016 * u, .30 if u > .28 else -.22, .004)
for i in range(8):    # and a shorter one over it
    u = i / 7; ph = -.80 + 1.6 * u; chip(.34, ph, .62 + U(-.05, .1), .0210 + U(0, .004), .95 + U(-.1, .3), .020 + .014 * u, .28 if u > .3 else -.18)
for i in range(12):   # between those and the crown
    ph = .95 + (2 * math.pi - 1.9) * i / 11 + U(-.08, .08); chip(.30, ph, .74 + U(-.10, .12), .0230 + U(0, .004), .74 + U(-.15, .3), .024 + U(0, .014), U(-.1, .2))
for i in range(13):   # the crown, lifted by the wind
    ph = 2 * math.pi * i / 13 + U(-.15, .15); chip(.06, ph, .70 + U(-.08, .16), .0225 + U(0, .005), .62 + U(-.1, .45), .026 + U(0, .022), .35)
me = bpy.data.meshes.new('locks'); me.from_pydata([(p[0], -p[2], p[1]) for p in chips[0]], [], chips[1]); me.update()
bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
for p_ in me.polygons: p_.use_smooth = False
c_ = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); c_.data.foreach_set('color', np.array(chips[2], np.float32).ravel()); me.color_attributes.active_color = c_
me.materials.append(bpy.data.materials['hair']); sc.collection.objects.link(bpy.data.objects.new('locks', me)); PARTS.append(('locks', len(me.polygons)))

# ── jacket: origin at the waist joint. Crossed collar, dropped shoulders ───
def folds(P, k, s, a, seed=0): return a * np.sin(P[..., 1] * k + 2.3 * np.sin(np.arctan2(P[..., 0], P[..., 2]) * s + seed) + seed) * .5
def neckline(P):
    """0 on the collar's centre line, metres to either side; the left side laps over."""
    y = P[..., 1]; s = np.clip((y - .02) / .36, 0, 1); x0 = .070 * s ** 1.2 - .012 * (1 - s); return np.minimum(np.abs(P[..., 0] - x0), np.abs(P[..., 0] + x0 * 1.0 + .020 * (1 - s)) + 9 * (y < .055))
def chest_(P):
    X = np.abs(P[..., 0]); Q = P.copy(); Q[..., 0] = X
    d = cone(P, A(0, -.02, 0), A(0, .26, -.008), .122, .130, (1.17, 1, .86))
    d = smin(d, cone(Q, A(.04, .345, -.016), A(.172, .312, -.012), .054, .064, (1, .95, 1.05)), .055)
    return d + folds(P, 30, 2, .0055, .4) * smooth(.22, .0, P[..., 1]) + folds(P, 17, 1.2, .005, 2) * smooth(.32, .1, P[..., 1])
def chest(P):
    d = chest_(P); front = P[..., 2] > .0
    d = smax(d, -cone(P, A(0, .345, .036), A(0, .48, .020), .043, .070), .010)
    inside = np.where(front & (np.abs(P[..., 0]) < .070 * np.clip((P[..., 1] - .02) / .36, 0, 1) ** 1.2), 1, 0); d = np.where(inside > 0, d + .012, d)       # the shirt, set back
    band = np.maximum(np.abs(d - .004) - .006, neckline(P) - .017); band = np.where(front, band, 9); d = smin(d, np.maximum(band, -(P[..., 1] + .06)), .003)
    back = np.maximum(np.abs(cone(P, A(0, .335, .012), A(0, .395, -.012), .060, .068, (1.08, 1, 1.0))) - .0075, np.abs(P[..., 1] - .372) - .024); d = smin(d, np.where(P[..., 2] < .035, back, 9), .005)   # collar, standing off the nape
    return d
def chestink(P): b = np.where(P[..., 2] > 0, smooth(.0195, .0165, neckline(P)), 0); k = smooth(.345, .352, P[..., 1]) * (np.hypot(P[..., 0], P[..., 2]) < .092); return np.maximum(b, k) * (P[..., 1] > -.06)
part('chest', chest, (-.27, -.095, -.180), (.27, .43, .175), 9000, 'cloth', .0044, chestink)
def muffler(P):
    """The scarf's two turns round the neck; the rest of it is live."""
    t = np.arctan2(P[..., 0], P[..., 2]); r = np.hypot(P[..., 0] / 1.12, P[..., 2] + .006); d = 9 * np.ones(r.shape)
    for y0, r0, w, h, a in ((.372, .100, .030, .036, .020), (.408, .086, .026, .032, -.016)):
        y = P[..., 1] - y0 - a * np.cos(t + .5) + .020 * np.cos(t); rr = r - r0 - .008 * np.cos(t); f = 1 + .13 * np.sin(t * 5 + y * 70) + .08 * np.sin(t * 11 + y0 * 90 + y * 120)
        d = smin(d, (np.sqrt((rr / w) ** 2 + (y / h) ** 2 + 1e-9) - f) * min(w, h) * .9, .004)
    return d
part('muffler', muffler, (-.165, .30, -.160), (.165, .475, .160), 5000, 'scarf', .0038)
# ── pelvis: the jacket's skirt, the sash that holds it, and what holds the sword
def pelvis(P):
    d = cone(P, A(0, .115, 0), A(0, -.02, 0), .110, .124, (1.22, 1, .90)); Q = P.copy(); Q[..., 0] = np.abs(P[..., 0])
    d = smin(d, ball(Q, A(.080, -.035, 0), (.100, .10, .108)), .04); return d + folds(P, 30, 4, .004, 1) * smooth(.03, -.05, P[..., 1])
part('pelvis', pelvis, (-.215, -.16, -.15), (.215, .20, .15), 1800, 'trouser', .0062)
def sash(P):
    r = cone(P, A(0, .150, .0), A(0, .045, 0), .122, .131, (1.20, 1, .92)); y = P[..., 1] + .010 * np.sin(np.arctan2(P[..., 0], P[..., 2]) + .6); d = np.maximum(np.abs(r) - .0085, np.abs(y - .098) - .040)
    d += .0042 * np.sin(y * 165 + 1.1 * np.sin(np.arctan2(P[..., 0], P[..., 2]) * 2)); k = ball(P, A(-.088, .100, -.112), (.034, .028, .024)); d = smin(d, k, .010)
    for t, a in ((A(-.150, .020, -.150), .011), (A(-.050, .010, -.158), .010)): d = smin(d, cone(P, A(-.088, .100, -.118), t, .012, .024, (1, 1, .5)), .006)
    return d
part('sash', sash, (-.21, -.045, -.20), (.21, .17, .17), 3600, 'sash', .0044)

def spiral(P, pitch, a): f = (P[..., 1] / pitch + np.arctan2(P[..., 0], P[..., 2]) / math.pi * .5) % 1; return a * (f - .5) * smooth(0, .12, 1 - f)
# ── arms: hanging down from the shoulder; the sleeve is wide and stops short ─
UA, FA, TH, SH = .272, .246, .425, .425
def upper(P):
    d = cone(P, A(0, .006, 0), A(0, -UA + .010, 0), .066, .066, (1, 1, 1.08)); return d + folds(P, 34, 1, .0075, .7) * smooth(-.03, -.16, P[..., 1])
part('upper', upper, (-.095, -UA - .080, -.095), (.095, .090, .095), 1500, 'cloth', .0050)
def fore(P):
    s = cone(P, A(0, 0, 0), A(0, -.150, -.014), .066, .082, (.92, 1, 1.12)); s += folds(P, 40, 1, .006, 1.9) * smooth(-.02, -.09, P[..., 1]); s = smax(s, -(P[..., 1] + .150 + .10 * P[..., 2]), .004)
    s = smax(s, -cone(P, A(0, -.07, -.004), A(0, -.20, -.020), .054, .079, (.92, 1, 1.12)), .004); return s
part('fore', fore, (-.105, -.185, -.120), (.105, .085, .110), 2600, 'cloth', .0044, lambda P: smooth(-.128, -.133, P[..., 1] + .10 * P[..., 2]))
def wrist(P):
    d = cone(P, A(0, -.02, 0), A(0, -FA + .010, 0), .040, .0300, (1, 1, .94)); return d + spiral(P, .026, .0036)
part('wrist', wrist, (-.055, -FA - .025, -.055), (.055, .030, .055), 2200, 'wrap', .0034)
# a fist round a grip that runs along local x; origin at the wrist
def hand_(P):
    d = smin(cone(P, A(0, .012, 0), A(0, -.026, 0), .0215, .026, (1.15, 1, .85)), slab(P, A(0, -.058, .002), (.041, .034, .029), .018), .014)
    for i in range(4):
        x = -.030 + i * .020; d = smin(d, cone(P, A(x, -.044, .031), A(x, -.078, .026), .0108, .0102), .0025); d = smin(d, cone(P, A(x, -.078, .026), A(x, -.086, -.004), .0102, .0092), .0025)
    d = smin(d, cone(P, A(.036, -.026, .010), A(.044, -.056, .036), .0128, .0105), .008); d = smin(d, cone(P, A(.044, -.056, .036), A(.026, -.070, .043), .0105, .0088), .003)
    return smax(d, -cone(P, A(-.09, -.062, .008), A(.09, -.062, .008), .0150, .0150, (1, 1.15, .9)), .002)
part('hand', hand_, (-.062, -.112, -.045), (.066, .040, .062), 4200, 'skin', .0024)

# ── legs: full trousers caught in below the knee, wrapped shins, split-toed boots
def pleat(P, n, a, ph): t = np.arctan2(P[..., 0], P[..., 2]); return a * (np.abs(np.sin(t * n / 2 + ph)) ** .7 - .5)
def thigh(P):
    d = cone(P, A(0, .0, 0), A(0, -TH + .02, .004), .106, .104, (.95, 1, 1.04)); return d + pleat(P, 7, .013, .3) * smooth(-.02, -.22, P[..., 1]) + folds(P, 20, 1, .007, 2)
part('thigh', thigh, (-.130, -TH - .115, -.135), (.130, .125, .140), 2400, 'trouser', .0058)
def shin(P):
    d = cone(P, A(0, .0, .002), A(0, -.120, .006), .098, .074, (.95, 1, 1.05)); d += pleat(P, 9, .014, .3) * smooth(.04, -.06, P[..., 1]) * smooth(-.155, -.11, P[..., 1]); d = smax(d, -(P[..., 1] + .158), .012)
    return d
part('shin', shin, (-.125, -.185, -.130), (.125, .115, .140), 3200, 'trouser', .0052)
def shinwrap(P):
    d = cone(P, A(0, -.12, .002), A(0, -SH + .035, -.004), .0600, .0440, (.96, 1, 1.06)); d = smin(d, ball(P, A(0, -.215, -.022), (.050, .090, .048)), .03); return d + spiral(P, .034, .0050)
part('shinwrap', shinwrap, (-.085, -SH - .02, -.095), (.085, -.10, .090), 7000, 'wrap', .0030)
# origin at the ankle, .085 above the ground
def foot(P):
    d = cone(P, A(0, .055, -.006), A(0, -.030, -.010), .047, .046); d = smin(d, cone(P, A(0, -.040, -.036), A(0, -.052, .096), .042, .035, (1.04, 1, 1)), .03); d = smin(d, ball(P, A(0, -.051, .126), (.047, .033, .050)), .020)
    d = smax(d, -cone(P, A(.012, -.03, .150), A(.012, -.03, .200), .0035, .0035, (1, 9, 1)), .004)                                   # the split
    d = np.maximum(d, -(P[..., 1] + .072)); q = P.copy(); q[..., 1] = -.052; out = np.minimum(cone(q, A(0, -.052, -.040), A(0, -.052, .098), .048, .047), ball(q, A(0, -.052, .126), (.052, .05, .056))); return smin(d, np.maximum(np.abs(P[..., 1] + .077) - .009, out), .002)
part('foot', foot, (-.068, -.095, -.105), (.068, .112, .200), 3600, 'boot', .0038, lambda P: smooth(-.066, -.069, P[..., 1]))
bpy.ops.export_scene.gltf(filepath=sys.argv[1], export_format='GLB', export_yup=True, export_apply=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
print(PARTS, sum(n for _, n in PARTS))
