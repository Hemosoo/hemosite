"""dragon.py <out.glb>: the dragon light sword, for the web.

A straight, single-edged Korean blade with a ring pommel, a dragon in the ring, crow's feathers on the grip
and its name let into the steel in gold. Blade along +X from the guard, edge down (-Z). Metres.
HANJA: a serif Korean font for the inscription. Every part is one mesh named for what it's made of (src/blade/dragon.ts);
uv0/uv1 carry what its shader needs, and soft occlusion is stored per vertex."""
import bpy, bmesh, math, os, sys
import numpy as np
from mathutils import Vector as V, Matrix as M
L, W0, W1, K = .735, .0315, .0275, .0066
GRIP = .205; E = -.0058 - GRIP
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'

def obj(name, bm, smooth=40):
    me = bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(smooth)); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def new(): bm = bmesh.new(); return bm, bm.loops.layers.uv.new('a'), bm.loops.layers.uv.new('b')
def loft(bm, rings, closed=True, cap=(True, True), uv=None):
    R = [[bm.verts.new(p) for p in r] for r in rings]; n = len(R[0])
    for k, (a, b) in enumerate(zip(R, R[1:])):
        for i in range(n if closed else n - 1):
            j = (i + 1) % n; f = bm.faces.new((a[i], a[j], b[j], b[i]))
            if uv:
                for l, (r, c) in zip(f.loops, ((k, i), (k, i + 1), (k + 1, i + 1), (k + 1, i))): l[uv[0]].uv = uv[1](r, c)
    if cap[0]: bm.faces.new(R[0][::-1])
    if cap[1]: bm.faces.new(R[-1])
    return R
def tube(bm, pts, rad, seg=8, flat=1.0):
    P = [V(p) for p in pts]; n = len(P); rings = []; up = V((0, 1, 0))
    for i, p in enumerate(P):
        t = (P[min(n - 1, i + 1)] - P[max(0, i - 1)]).normalized(); s = t.cross(up); s = s.normalized() if s.length > 1e-4 else V((1, 0, 0)); q = s.cross(t).normalized(); r = max(1e-5, rad(i / (n - 1)))
        rings.append([p + s * math.cos(a) * r + q * math.sin(a) * r * flat for a in [2 * math.pi * k / seg for k in range(seg)]])
    loft(bm, rings)
def bez(*P, n=22):
    out = []
    for i in range(n + 1):
        Q = [V(p) for p in P]; t = i / n
        while len(Q) > 1: Q = [a.lerp(b, t) for a, b in zip(Q, Q[1:])]
        out.append(Q[0])
    return out
def blob(bm, c, s, rot=0, seg=(24, 14)):
    r = bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=1); bmesh.ops.transform(bm, matrix=M.Translation(c) @ M.Rotation(rot, 4, 'Y') @ M.Diagonal((*s, 1)), verts=r['verts'])
ov = lambda x, a, b, n=40: [(x, a * math.cos(t), b * math.sin(t)) for t in [2 * math.pi * i / n for i in range(n)]]
def turned(bm, prof, n=40): loft(bm, [ov(x, a, b, n) for x, a, b in prof])
def fix(bm): bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return bm

# ── the blade: an edge, a long flat bevel, a flat back; the point cut at a slant. uv0 = along, up; uv1 = into the point ──
PT = .034; xs = [-.002, .02, .12, .24, .36, .48, .60, L - PT - .001] + [L - PT + PT * i / 14 for i in range(15)]; rings = []
for x in xs:
    w = W0 + (W1 - W0) * x / L; t = max(0, (x - (L - PT)) / PT); z1 = W0 * .5; z0 = z1 - w; k = K * (1 - .18 * x / L); lo = z0 + (z1 - .0006 - z0) * t ** 1.35; h = z1 - lo; q = min(1, h / w)
    rings.append([(x, 0, lo), (x, k * .30 * q, lo + h * .30), (x, k * .5 * q, lo + h * .62), (x, k * .46 * q, z1 - .0008), (x, k * .34 * q, z1), (x, -k * .34 * q, z1), (x, -k * .46 * q, z1 - .0008), (x, -k * .5 * q, lo + h * .62), (x, -k * .30 * q, lo + h * .30)])
up_ = [0, .30, .62, .97, 1, 1, .97, .62, .30, 0]
bm, a, b = new(); loft(bm, rings, uv=(a, lambda r, c: (xs[r] / L, up_[c]))); obj('blade', fix(bm), 5)

# ── gold let into the flat: the name on one side, and on both a line that runs like a dragon to the point ──
y = -K * .5; bpy.ops.object.text_add(); t = bpy.context.object; t.data.font = bpy.data.fonts.load(os.environ['HANJA']); t.data.size = .0215; t.data.extrude = .00013; t.data.resolution_u = 4; t.data.space_character = 1.35; t.data.body = '龍光劍'; t.data.align_y = 'CENTER'
t.matrix_world = M.Translation((.040, y, .0028)) @ M.Rotation(math.pi / 2, 4, 'X'); bpy.ops.object.select_all(action='DESELECT'); t.select_set(True); bpy.context.view_layer.objects.active = t; bpy.ops.object.convert(target='MESH'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bm, a, b = new(); bm.from_mesh(bpy.context.object.data); bpy.data.objects.remove(bpy.context.object)
for s in (-1, 1):
    P = []
    for i in range(121): q = i / 120; x = (.125 if s < 0 else .04) + q * (.50 if s < 0 else .585); P.append((x, s * K * .5 * (1 - .18 * x / L) * .985, .0040 + .0030 * (1 - .55 * q) * math.sin(q * 30)))
    tube(bm, P, lambda q: .00042 * (1 - .55 * q), 5)
    for i in range(4, 117, 4): p = V(P[i]); d = 1 if math.sin(i / 120 * 30) > 0 else -1; k = 1 - .5 * i / 120; tube(bm, bez(p, p + V((-.003, 0, .0022 * d)) * k, p + V((-.0065, 0, .0018 * d)) * k, n=5), lambda q, k=k: .00034 * k * (1 - q) + .00005, 4)
obj('inlay', bm, 50)

# ── collar, guard, the bands that hold the grip, their beads and rays ──
bm, a, b = new()
turned(bm, [(.030, .0040, .0166), (.030, .0052, .0178), (.0, .0062, .0186), (-.001, .0062, .0186)])
turned(bm, [(.0, .006, .018), (.0, .0165, .0275), (-.0012, .0178, .0288), (-.0046, .0178, .0288), (-.0058, .0165, .0275), (-.0058, .008, .018)], 56)
turned(bm, [(-.0058, .0122, .0176), (-.0070, .0136, .0190), (-.0085, .0128, .0182), (-.0225, .0126, .0180), (-.0240, .0136, .0190), (-.0252, .0122, .0176)])
turned(bm, [(E + .020, .0118, .0172), (E + .0188, .0134, .0188), (E + .0172, .0124, .0178), (E + .003, .0126, .0182), (E + .0015, .0138, .0194), (E, .0128, .0184), (E - .004, .0100, .0150), (E - .006, .0060, .0100)])
fix(bm)
def beads(x, a_, b_, n, r):
    for i in range(n):
        t = 2 * math.pi * i / n; o = V((0, a_ * math.cos(t), b_ * math.sin(t))); q = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r); bmesh.ops.translate(bm, vec=o + V((x, 0, 0)), verts=q['verts']); d = o.normalized()
        # the half that's sunk in the band is never seen
        F = {f for v in q['verts'] for f in v.link_faces}; bmesh.ops.delete(bm, geom=[f for f in F if (f.calc_center_median() - o - V((x, 0, 0))).dot(d) < -.35 * r], context='FACES')
beads(-.0029, .0180, .0290, 58, .00125); beads(-.0085, .0131, .0185, 40, .00100); beads(-.0226, .0129, .0183, 40, .00100); beads(E + .0172, .0127, .0181, 40, .00100); beads(E + .003, .0129, .0185, 40, .00100)
for x0, a_, b_ in ((-.0155, .0127, .0181), (E + .0101, .0125, .0180)):
    for i in range(22): t = 2 * math.pi * i / 22; c = V((x0, a_ * math.cos(t), b_ * math.sin(t))); tube(bm, [c + V((-.0052, 0, 0)), c, c + V((.0052, 0, 0))], lambda q: .0011 * math.sin(math.pi * min(.98, max(.02, q))) + .0002, 6)
obj('fit', bm, 42)

# ── crow's feathers, laid like slates from the pommel up. uv0 = across, along one feather; uv1 = which ──
a_, b_ = .0098, .0150; x0, x1 = -.0258, E + .0195
bm, a, b = new(); loft(bm, [ov(x, a_, b_, 24) for x in np.linspace(x0, x1, 4)]); fix(bm); rows, per = 17, 9; ln = .0215; rng = np.random.default_rng(3); NU, NV = 6, 7
for r in range(rows):
    xr = min(x1 + (x0 - x1 - .001) * (r / (rows - 1)), x0)
    for k in range(per):
        t0 = 2 * math.pi * (k + .5 * (r % 2)) / per + rng.normal(0, .03); wd = 2 * math.pi / per * .66; G = []; who = (rng.random(), rng.random())
        for i in range(NV + 1):
            v = i / NV; w = wd * (math.sin(math.pi * min(1, .16 + v * .84)) ** .62 if v < 1 else 0) * (1 - .15 * v); row = []
            for j in range(NU + 1):
                u = j / NU * 2 - 1; t = t0 + u * w; lift = .0006 + .0024 * v ** 1.5 + .0011 * (1 - abs(u)) - .0007 * abs(u) ** 2; x = max(xr - v * ln + abs(u) * .003 * v + .004, x1 - .0015); row.append((bm.verts.new((x, (a_ + lift) * math.cos(t), (b_ + lift) * math.sin(t))), (u * .5 + .5, v)))
            G.append(row)
        for i in range(NV):
            for j in range(NU):
                q = [G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]]; f = bm.faces.new([p[0] for p in q])
                for l, p in zip(f.loops, q): l[a].uv = p[1]; l[b].uv = who
bmesh.ops.dissolve_degenerate(bm, dist=1e-7, edges=bm.edges); obj('feathers', bm, 80)

# ── the ring is a dragon's body: its scales are the shader's. uv0 = round the ring, round the body ──
A, B = .0262, .0365; cx = E - .004 - A + .001; rr = .0063; N, S = 150, 16; rings = []
for i in range(N + 1):
    t = 2 * math.pi * i / N; c = V((cx + A * math.cos(t), 0, B * math.sin(t))); d = V((-A * math.sin(t), 0, B * math.cos(t))).normalized(); s = V((d.z, 0, -d.x)); rings.append([c + s * math.cos(q) * rr + V((0, 1, 0)) * math.sin(q) * rr * .92 for q in [2 * math.pi * j / S for j in range(S)]])
bm, a, b = new(); loft(bm, rings, cap=(False, False), uv=(a, lambda r, c: (r / N, c / S))); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); obj('ring', fix(bm), 180)
# its head comes up inside with the pearl in its teeth; u away from the grip, v towards the back
e = E - .0; p = lambda u, v, y=0: (E - .004 - u * .93, y * .95, v * .93 + .0004)
bm, a, b = new(); body = bez(p(-.004, .010), p(.010, .022), p(.030, .020), p(.034, .006), n=30); tube(bm, body, lambda q: .0072 - .0022 * q, 20, .8); blob(bm, V(p(.0345, .0035)), (.0068, .0058, .0082), .25)
tube(bm, bez(p(.0345, .002), p(.0350, -.008), p(.0315, -.0135), p(.0335, -.0195), n=18), lambda q: .0056 * (1 - .52 * q) + .0008 * math.sin(q * 9), 16, .9); blob(bm, V(p(.0350, -.0192)), (.0032, .0040, .0028))
tube(bm, bez(p(.0290, .002), p(.0220, -.004), p(.0205, -.0105), p(.0245, -.0155), n=16), lambda q: .0040 * (1 - .6 * q), 14, .85)
for s in (-1, 1):
    tube(bm, bez(p(.0375, .003, s * .0032), p(.0440, .010, s * .0052), p(.0400, .0215, s * .0060), p(.0455, .0285, s * .0048), n=20), lambda q: .0021 * (1 - q) + .0003, 10)
    blob(bm, V(p(.0378, -.0030, s * .0044)), (.0021, .0014, .0026)); tube(bm, bez(p(.0405, .0015, s * .0040), p(.0412, -.004, s * .0052), p(.0385, -.0075, s * .0046), n=10), lambda q: .0011 * math.sin(math.pi * max(.05, min(.95, q))) + .0003, 8)
    tube(bm, bez(p(.0330, -.0165, s * .0032), p(.0400, -.024, s * .0062), p(.0350, -.030, s * .0070), p(.0290, -.0265, s * .0060), n=18), lambda q: .0008 * (1 - q) + .0002, 8)
    for i, (u0, v0, l) in enumerate(((.0300, .0070, .0125), (.0255, .0050, .0135), (.0215, .0075, .012), (.0250, .0125, .0145), (.0180, .0130, .012))): tube(bm, bez(p(u0, v0, s * .0045), p(u0 - .3 * l, v0 - .15 * l, s * .0066), p(u0 - .8 * l, v0 + .3 * l, s * .0056), p(u0 - 1.0 * l, v0 - .25 * l, s * .0040), n=14), lambda q: .0017 * math.sin(math.pi * (.25 + .75 * q)) + .00015, 8)
    for k in range(3): blob(bm, V(p(.0318 - k * .0004, -.0085 - k * .0032, s * .0026)), (.0014, .0006, .0007))
for i in range(9): q = i / 8; c = body[int(q * 29)]; t = (body[min(30, int(q * 29) + 1)] - c).normalized(); o_ = V((-t.z, 0, t.x)); o_ = o_ if o_.x < 0 or o_.z > 0 else -o_; tube(bm, bez(c + o_ * .005, c + o_ * .0095, c + o_ * .0105 - t * .005, n=8), lambda q: .0015 * (1 - q) + .0002, 8)
h = obj('dragon', bm, 60); r = h.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = .00036; sm = h.modifiers.new('s', 'SMOOTH'); sm.factor = .5; sm.iterations = 2; dg = bpy.context.evaluated_depsgraph_get(); n0 = len(h.evaluated_get(dg).data.polygons) * 2; de = h.modifiers.new('d', 'DECIMATE'); de.ratio = 11000 / n0
bpy.ops.object.select_all(action='DESELECT'); h.select_set(True); bpy.context.view_layer.objects.active = h; bpy.ops.object.convert(target='MESH')
for q in h.data.polygons: q.use_smooth = True
bm, a, b = new(); blob(bm, V(p(.0258, -.0125)), (.0036, .0036, .0036)); obj('pearl', bm, 80)
bm, a, b = new()
for s in (-1, 1): blob(bm, V(p(.0378, -.0032, s * .0053)), (.0009, .0007, .0009), seg=(10, 6))
obj('eyes', bm, 80)

# ── its scabbard, for the last room: black lacquer, and gold where a hand or a cord would wear it ──
sec = lambda x: (.0092 - .0016 * x / L, .0206 - .0026 * x / L)
bm, a, b = new(); X = [.002, .05, .2, .4, .6, L + .012]; loft(bm, [ov(x, *sec(x), 36) for x in X]); obj('saya', fix(bm), 40)
bm, a, b = new(); m_ = lambda x, k: tuple(q + k for q in sec(x))
turned(bm, [(.0005, .0066, .0190), (.0, *m_(0, .0006)), (.0012, *m_(0, .0016)), (.034, *m_(.034, .0012)), (.0352, *m_(.035, .0019)), (.037, *m_(.037, .0019)), (.038, *m_(.038, .0002))])
for x in (.115, .245):
    turned(bm, [(x - .010, *m_(x, .0001)), (x - .0092, *m_(x, .0014)), (x - .0064, *m_(x, .0018)), (x - .005, *m_(x, .0011)), (x + .005, *m_(x, .0011)), (x + .0064, *m_(x, .0018)), (x + .0092, *m_(x, .0014)), (x + .010, *m_(x, .0001))]); c = V((x, 0, sec(x)[1] + .0062)); tube(bm, [c + V((.0052 * math.cos(t), 0, .0052 * math.sin(t))) for t in [2 * math.pi * i / 20 for i in range(21)]], lambda q: .0011, 8)
e = L + .012; turned(bm, [(e - .046, *m_(e - .046, .0001)), (e - .045, *m_(e - .045, .0017)), (e - .042, *m_(e - .042, .0017)), (e - .040, *m_(e - .04, .0010)), (e + .001, *m_(e, .0010)), (e + .006, *m_(e, -.0008)), (e + .009, *m_(e, -.004)), (e + .010, .001, .004)])
obj('mounts', fix(bm), 35)
bm, a, b = new(); loft(bm, [ov(-.0002, .0062, .0186, 24), ov(.028, .0050, .0170, 24)], cap=(False, True)); obj('throat', bm, 60)

# ── soft occlusion, stored per vertex ──
bpy.context.view_layer.update(); hide = {'saya', 'mounts', 'throat'}; sc.world = bpy.data.worlds.new('w'); sc.world.light_settings.distance = .010; sc.cycles.samples = 64; al = {o.name for o in sc.objects}
def bake(names, others):
    for o in sc.objects: o.hide_render = o.name not in others
    for n_ in names:
        o = sc.objects[n_]; ca = o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = ca; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
bake(sorted(al - hide), al - hide); bake(sorted(hide), hide)
for o in sc.objects:
    o.hide_render = False
    for n_ in ('a', 'b'):
        if n_ not in o.data.uv_layers: o.data.uv_layers.new(name=n_)
tris = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in sc.objects}
bpy.ops.export_scene.gltf(filepath=sys.argv[1], export_format='GLB', export_yup=True, export_apply=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='NONE', export_normals=True, export_texcoords=True)
print(tris, sum(tris.values()))
