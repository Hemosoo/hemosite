"""The swordsman: carved in distance fields, one rigid piece per bone, jointed
like an artist's mannequin. Metres, y up, facing +z, his left is +x; every
piece's origin is the joint it hangs from.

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
def part(name, fn, lo, hi, tris, mat, vox=.0052):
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
    c = me2.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.stack([ao, edge, np.zeros(len(V)), np.ones(len(V))], -1).ravel())
    me2.color_attributes.active_color = c
    mt = bpy.data.materials.get(mat) or bpy.data.materials.new(mat); me2.materials.clear(); me2.materials.append(mt); PARTS.append((name, len(me2.polygons)))

# ── head: origin at the base of the neck ───────────────────────────────────
C = A(0, .150, .012)
def head(P):
    P = P.copy(); P[..., 0] = np.abs(P[..., 0])
    d = ball(P, C + A(0, .018, -.012), (.0800, .0930, .0940))
    d = smin(d, ball(P, C + A(0, -.040, .022), (.0560, .0600, .0640)), .035)       # jaw
    d = smin(d, ball(P, C + A(0, -.078, .050), (.022, .018, .020)), .026)            # chin
    d = smin(d, ball(P, C + A(.036, -.022, .052), (.022, .020, .020)), .02)          # cheek
    d = smin(d, cone(P, A(0, -.02, -.004), A(0, .085, .002), .046, .042), .012)     # neck
    d = smax(d, -ball(P, C + A(.032, -.001, .097), (.024, .0135, .020)), .014)       # eye sockets
    d = smin(d, ball(P, C + A(.031, -.0045, .0765), (.0165, .0085, .008)), .004)     # lids, lowered
    d = smin(d, cone(P, C + A(.010, .021, .0835), C + A(.047, .018, .066), .0052, .0040), .008) # brow
    d = smin(d, cone(P, C + A(0, .008, .083), C + A(0, -.027, .1005), .0058, .0092), .011) # nose
    d = smax(d, -cone(P, C + A(0, -.0525, .091), C + A(.0175, -.0510, .083), .0026, .0016), .003) # mouth
    d = smin(d, ball(P, C + A(.0825, -.010, -.006), (.0085, .024, .0155)), .006)      # ear
    return d
part('head', head, (-.115, -.075, -.115), (.115, .285, .135), 1700, 'skin', .0036)
rng = np.random.default_rng(11)
LOCK = []
# locks that follow the skull from a crown set back and to one side, then leave
# it: a swept fringe, short sides, a ragged nape
HC, HR = C + A(0, .020, -.014), A(.0900, .0930, .0985)
def on(th, ph, r=1): return HC + HR * r * A(math.sin(th) * math.sin(ph), math.cos(th), math.sin(th) * math.cos(ph))
for i in range(26):
    ph = 2 * math.pi * i / 26 + rng.uniform(-.1, .1); fr = max(0, math.cos(ph)); bk = max(0, -math.cos(ph)); sw = .42 * fr
    end = 1.36 * fr + 1.62 * (1 - fr) * (1 - bk) + 2.02 * bk + rng.uniform(-.10, .12); k = [on(.16, ph + .5), on(end * .42, ph + .2 + sw * .3, 1.035 + rng.uniform(0, .05)), on(end * .76, ph + sw * .7, 1.075 + rng.uniform(0, .05)), on(end, ph + sw * 1.25, 1.055 + rng.uniform(.0, .10))]
    LOCK.append((k, .024 + rng.uniform(0, .006)))
for i in range(15):
    ph = 2 * math.pi * i / 15 + rng.uniform(-.2, .2); e = rng.uniform(.55, 1.0); LOCK.append(([on(.12, ph + .6, 1.02), on(e * .5, ph + .25, 1.10), on(e, ph, 1.17 + rng.uniform(0, .05))], .019))
def hair(P):
    d = ball(P, HC, HR * .97); d = smax(d, (P[..., 2] - (.050 + .55 * (P[..., 1] - C[1] - .055))) * .8, .02); d = smax(d, -(P[..., 1] - (C[1] - .030 + .35 * np.maximum(0, P[..., 2] + .04) - .25 * np.maximum(0, -P[..., 2] - .03))), .02)
    for k, r in LOCK:
        n = len(k) - 1; R = [r * (1 - .28 * i / n) if i < n else .0022 for i in range(n + 1)]; g = cone(P, k[0], k[1], R[0], R[1])
        for i in range(1, n): g = np.minimum(g, cone(P, k[i], k[i + 1], R[i], R[i + 1]))
        d = smin(d, g, .005)
    return np.maximum(d, -head(P) - .004)
part('hair', hair, (-.135, .035, -.150), (.135, .300, .140), 2600, 'hair', .0040)

# ── chest: origin at the waist joint ───────────────────────────────────────
def folds(P, k, s, a, seed=0): return a * np.sin(P[..., 1] * k + 2.3 * np.sin(np.arctan2(P[..., 0], P[..., 2]) * s + seed) + seed) * .5
def chest(P):
    X = np.abs(P[..., 0]); Q = P.copy(); Q[..., 0] = X
    d = cone(P, A(0, .03, 0), A(0, .27, -.006), .112, .128, (1.18, 1, .84))
    d = smin(d, cone(Q, A(.05, .335, -.012), A(.178, .315, -.010), .056, .058, (1, .95, 1)), .05)   # shoulders
    d = smin(d, ball(P, A(0, -.012, 0), (.146, .055, .110)), .03)                                 # gathered hem
    d += folds(P, 46, 2, .0065, .4) * smooth(.24, .02, P[..., 1]) + folds(P, 24, 1.4, .006, 2) * smooth(.32, .1, P[..., 1])
    d = smax(d, -cone(P, A(0, .33, .03), A(0, .47, .02), .044, .070), .012)                       # open neck
    d = smin(d, np.abs(cone(P, A(0, .345, .018), A(0, .385, .000), .060, .066, (1.08, 1, 1.0))) - .008 + np.maximum(0, np.abs(P[..., 1] - .366) - .020), .008)  # collar
    hd = ball(P, A(0, .335, -.098), (.112, .062, .054)); hd = smax(hd, -ball(P, A(0, .386, -.080), (.074, .045, .040)), .014); hd += folds(P, 60, 3, .005, 1)
    d = smin(d, hd, .02)                                                                          # hood, down
    zipx = np.abs(P[..., 0] - .004); d = np.where(P[..., 2] > 0, np.maximum(d, -(np.maximum(zipx - .0032, -(d + .005)))), d)
    d = smin(d, cone(P, A(.034, .325, .098), A(.040, .215, .124), .0042, .0042), .003); d = smin(d, cone(P, A(-.032, .325, .098), A(-.036, .235, .124), .0042, .0042), .003)
    return d
part('chest', chest, (-.27, -.085, -.175), (.27, .43, .165), 2600, 'cloth', .0058)
# ── pelvis: origin at the hips' middle; sash and the top of the trousers ───
def pelvis(P):
    d = cone(P, A(0, .115, 0), A(0, -.02, 0), .108, .120, (1.24, 1, .88)); Q = P.copy(); Q[..., 0] = np.abs(P[..., 0])
    d = smin(d, ball(Q, A(.088, -.035, 0), (.098, .10, .102)), .04)
    return d + folds(P, 30, 4, .005, 1) * smooth(.03, -.05, P[..., 1])
part('pelvis', pelvis, (-.215, -.16, -.15), (.215, .20, .15), 1300, 'trouser', .0062)
def sash(P):
    r = cone(P, A(0, .135, .0), A(0, .055, 0), .114, .121, (1.24, 1, .90)); d = np.maximum(np.abs(r) - .0075, np.abs(P[..., 1] - .098) - .031)
    d += .0035 * np.sin(P[..., 1] * 210 + 1.2 * np.sin(np.arctan2(P[..., 0], P[..., 2]) * 3)); k = ball(P, A(-.095, .095, .088), (.030, .026, .020)); d = smin(d, k, .012)
    for t in (A(-.115, -.045, .112), A(-.080, -.075, .118)): d = smin(d, cone(P, A(-.095, .088, .098), t, .012, .019, (1, 1, .42)), .008)
    return d
part('sash', sash, (-.19, -.105, -.14), (.19, .15, .15), 1300, 'sash', .0050)

# ── arms: hanging down from the shoulder ───────────────────────────────────
UA, FA, TH, SH = .272, .246, .425, .425
def upper(P):
    d = cone(P, A(0, .004, 0), A(0, -UA + .012, 0), .060, .050, (1, 1, 1.06)); d = smin(d, ball(P, A(0, -UA, 0), .047), .02)
    return d + folds(P, 58, 1, .0068, .7) * smooth(-.05, -.16, P[..., 1])
part('upper', upper, (-.085, -UA - .065, -.085), (.085, .080, .085), 760, 'cloth', .0052)
def fore(P):
    d = cone(P, A(0, 0, 0), A(0, -FA + .030, 0), .0475, .0395, (1, 1, 1)); d += folds(P, 74, 1, .0066, 1.9) * smooth(-.02, -.09, P[..., 1])
    return smin(d, np.maximum(np.abs(cone(P, A(0, -FA + .042, 0), A(0, -FA + .012, 0), .0375, .0355)) - .004, np.abs(P[..., 1] + FA - .024) - .017), .006)
part('fore', fore, (-.070, -FA - .012, -.070), (.070, .062, .070), 760, 'cloth', .0048)
# a fist round a grip that runs along local x; origin at the wrist
def hand(P):
    d = smin(cone(P, A(0, .012, 0), A(0, -.026, 0), .0215, .026, (1.15, 1, .85)), slab(P, A(0, -.058, .002), (.041, .034, .029), .018), .014)
    for i in range(4):
        x = -.030 + i * .020; d = smin(d, cone(P, A(x, -.044, .031), A(x, -.078, .026), .0108, .0102), .004); d = smin(d, cone(P, A(x, -.078, .026), A(x, -.086, -.004), .0102, .0092), .004)
    d = smin(d, cone(P, A(.036, -.026, .010), A(.044, -.056, .036), .0128, .0105), .008); d = smin(d, cone(P, A(.044, -.056, .036), A(.026, -.070, .043), .0105, .0088), .004)
    return smax(d, -cone(P, A(-.09, -.062, .008), A(.09, -.062, .008), .0150, .0150, (1, 1.15, .9)), .003)
part('hand', hand, (-.062, -.112, -.045), (.066, .040, .062), 900, 'skin', .0030)

# ── legs: wide trousers, boots ─────────────────────────────────────────────
def pleat(P, n, a, ph): t = np.arctan2(P[..., 0], P[..., 2]); return a * (np.abs(np.sin(t * n / 2 + ph)) ** .7 - .5)
def thigh(P):
    d = cone(P, A(0, .0, 0), A(0, -TH, 0), .104, .094, (.95, 1, 1.05)); return d + pleat(P, 7, .012, .3) * smooth(-.04, -.25, P[..., 1]) + folds(P, 22, 1, .008, 2)
part('thigh', thigh, (-.130, -TH - .115, -.135), (.130, .120, .135), 1050, 'trouser', .0068)
def shin(P):
    d = cone(P, A(0, 0, 0), A(0, -SH + .030, .004), .094, .116, (.93, 1, 1.05)); d += pleat(P, 7, .017, .3) * smooth(.02, -.25, P[..., 1]) + folds(P, 26, 1, .007, 3)
    hem = -(P[..., 1] + SH - .040 + .010 * np.sin(np.arctan2(P[..., 0], P[..., 2]) * 3.5)); d = smax(d, hem, .008)
    return smax(d, -cone(P, A(0, -SH - .05, .004), A(0, -SH + .10, .004), .105, .070, (.93, 1, 1.05)), .006)
part('shin', shin, (-.140, -SH - .02, -.145), (.140, .11, .150), 1200, 'trouser', .0066)
# origin at the ankle, .085 above the ground
def foot(P):
    d = cone(P, A(0, .070, -.004), A(0, -.030, -.008), .040, .046); d = smin(d, cone(P, A(0, -.040, -.036), A(0, -.052, .098), .040, .034, (1.02, 1, 1)), .03); d = smin(d, ball(P, A(0, -.050, .128), (.044, .034, .052)), .022)
    d = np.maximum(d, -(P[..., 1] + .070)); sole = np.maximum(slab(P, A(0, -.076, .044), (.050, .012, .148), .010), -1); q = P.copy(); q[..., 1] = -.052
    out = np.minimum(cone(q, A(0, -.052, -.040), A(0, -.052, .100), .046, .046, (1, 1, 1)), ball(q, A(0, -.052, .128), (.050, .05, .058))); sole = np.maximum(sole, out)
    d = smin(d, sole, .003)
    for i in range(4): d = smin(d, cone(P, A(-.022, .006 - i * .014, .040 + i * .019), A(.022, .006 - i * .014, .040 + i * .019), .0036, .0036), .002)
    return d
part('foot', foot, (-.066, -.095, -.105), (.066, .115, .205), 900, 'boot', .0044)
bpy.ops.export_scene.gltf(filepath=sys.argv[1], export_format='GLB', export_yup=True, export_apply=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
print(PARTS, sum(n for _, n in PARTS))
