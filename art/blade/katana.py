"""The sword. Every fitting is its own part, in its true place and size.

Metres. The blade runs along +X from the guard, edge down (-Z), and its curve
is one arc of radius R about a point above the guard, so the sword leaves its
scabbard by turning about that point. In three's axes: +X, edge -Y.

Usage: python katana.py out.glb
"""
import bpy, bmesh, math, sys
import numpy as np
from mathutils import Vector as V

L, KIS = .712, .036           # blade from guard to tip; its point section
R = 3.55                      # radius of the curve
W0, W1 = .0318, .0228         # width at the guard and at the yokote
K0, K1 = .0074, .0054         # thickness at the ridge
GRIP = .258
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.samples = 64
rng = np.random.default_rng(4)

def bend(x): return x * x / (2 * R) if x > 0 else x * x / (2 * R) * .5
def slope(x): return x / R if x > 0 else x / R * .5
def mesh(name, verts, faces, uv=None, uv1=None, smooth=40, mat=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.update()
    for nm, d in (('UVMap', uv), ('uv1', uv1)):
        if d is not None:
            l = me.uv_layers.new(name=nm)
            for p in me.polygons:
                for li, vi in zip(p.loop_indices, p.vertices): l.data[li].uv = d[vi]
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    return finish(o, smooth, mat)
def finish(o, smooth=40, mat=None):
    me = o.data
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = smooth > 0
    if smooth: me.set_sharp_from_angle(angle=math.radians(smooth))
    m = bpy.data.materials.get(mat or o.name) or bpy.data.materials.new(mat or o.name)
    me.materials.clear(); me.materials.append(m)
    return o
def grid(rows, closed=True, cap=(False, False)):
    """rows: list of rings (n x 3). Returns verts, quads."""
    n = len(rows[0]); vs = [v for r in rows for v in r]; f = []
    for i in range(len(rows) - 1):
        for j in range(n if closed else n - 1):
            a, b = i * n + j, i * n + (j + 1) % n
            f.append((a, b, b + n, a + n))
    if cap[0]: f.append(tuple(range(n))[::-1])
    if cap[1]: f.append(tuple((len(rows) - 1) * n + j for j in range(n)))
    return vs, f
def oval(a, b, n=48, e=2.35):
    """Superellipse in the (y, z) section: a across, b along the width."""
    o = []
    for i in range(n):
        t = 2 * math.pi * i / n; c, s = math.cos(t), math.sin(t)
        o.append((a * math.copysign(abs(c) ** (2 / e), c), b * math.copysign(abs(s) ** (2 / e), s)))
    return o
def ring(x, prof, dz=0):
    s = slope(x); z = bend(x) + dz
    return [(x - p[1] * s, p[0], z + p[1]) for p in prof]

# ── blade: shinogi-zukuri ──────────────────────────────────────────────────
YOK = L - KIS
def width(x):
    if x <= YOK: return W0 + (W1 - W0) * (max(x, 0) / YOK) ** .85
    u = (x - YOK) / KIS
    return W1 * max(0, 1 - u ** 1.75) ** .92
def thick(x):
    if x <= YOK: return K0 + (K1 - K0) * max(x, 0) / YOK
    u = (x - YOK) / KIS
    return K1 * max(0, 1 - u ** 1.5) ** .8
BACK = W0 * .46               # the spine sits this far above the middle of the grip
def section(x):
    w, k = width(x), thick(x)
    # v: 0 at the edge, 1 at the spine; flat, slightly full towards the edge, then the ridge, then the bevelled back
    P = [(0, 0), (.13, .115), (.32, .245), (.55, .385), (.70, .5), (.705, .5), (.85, .452), (.965, .405), (.97, .40), (1, 0)]
    side = [(v, h * k) for v, h in P]
    pts = side + [(v, -h) for v, h in side[-2:0:-1]]
    return [(h, BACK - w + v * w) for v, h in pts], [v for v, _ in pts], w, len(side)
xs = list(np.linspace(-.001, YOK, 84)) + [YOK + KIS * (1 - (1 - i / 26) ** 1.55) for i in range(1, 27)]
rows, uv, uv1 = [], [], []
for x in xs:
    pr, vs, w, ns = section(x)
    rows.append(ring(x, pr))
    for i, v in enumerate(vs):
        uv.append((x / L, v)); uv1.append((v * w * 100, min(1, max(0, (x - YOK) / KIS))))
v, f = grid(rows)
n = len(rows[0])
# the edge and the spine want hard lines: split along them by angle afterwards
blade = mesh('blade', v, f, uv, uv1, smooth=9)

# ── tang ───────────────────────────────────────────────────────────────────
NAK = .205
def nak(x):
    t = -x / NAK; w = W0 * .92 * (1 - .32 * t) * (1 if t < .93 else max(.25, (1 - t) / .07) ** .5); k = K0 * (1 - .3 * t)
    P = [(0, .0), (.02, .3), (.6, .5), (.95, .42), (1, .3)]
    side = [(v_, h * k) for v_, h in P]
    pts = side + [(v_, -h) for v_, h in side[-1:0:-1]]
    return [(h, BACK - .001 - w + v_ * w) for v_, h in pts], [v_ for v_, _ in pts]
rows, uv = [], []
for x in np.linspace(0, -NAK, 40):
    p, vv = nak(x); rows.append(ring(x, p)); uv += [(x * 10, q) for q in vv]
v, f = grid(rows, cap=(False, True)); mesh('tang', v, f, uv, smooth=30)

# ── habaki: the collar that wedges blade and scabbard together ─────────────
def habaki_sec(x, g):
    pr, vs, w, ns = section(max(x, 0)); c = BACK - w / 2
    return [(h * 1.0 + math.copysign(g, h) if abs(h) > 1e-6 else 0, z + (g * 1.1 if z > c else -g * 1.1) * (1 if abs(h) < k_ else .75)) for (h, z) in pr for k_ in (1e-4,)]
rows, uv = [], []
for x, g in ((.0005, .0002), (.0005, .00165), (.0012, .0019), (.016, .0016), (.0285, .00125), (.0296, .0009), (.0296, .0002)):
    r_ = habaki_sec(x, g); rows.append(ring(x, r_)); uv += [(x * 40, i / len(r_)) for i in range(len(r_))]
v, f = grid(rows); mesh('habaki', v, f, uv, smooth=24)

# ── flat fittings: outline with holes, given thickness and a soft edge ─────
def plate(name, outline, holes, x0, x1, bevel, mat=None, smooth=35, res=2):
    from mathutils.geometry import tessellate_polygon
    clean = lambda l: [p for i, p in enumerate(l) if math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) > 2e-5]
    loops = [clean(outline)] + [clean(h) for h in holes]
    pts = [p for l in loops for p in l]
    tri = tessellate_polygon([[V((p[0], p[1], 0)) for p in l] for l in loops])
    bm = bmesh.new(); A = [bm.verts.new((x0, p[0], p[1])) for p in pts]; B = [bm.verts.new((x1, p[0], p[1])) for p in pts]
    for t in tri:
        bm.faces.new([A[i] for i in t]); bm.faces.new([B[i] for i in t[::-1]])
    k = 0; rimE = []
    for l in loops:
        n_ = len(l)
        for i in range(n_):
            a_, b_ = k + i, k + (i + 1) % n_
            bm.faces.new((A[a_], A[b_], B[b_], B[a_])); rimE += [(A[a_], A[b_]), (B[a_], B[b_])]
        k += n_
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.dissolve_limit(bm, angle_limit=.001, verts=bm.verts, edges=[e for e in bm.edges if abs(e.verts[0].co.x - e.verts[1].co.x) < 1e-9 and all(abs(f.normal.x) > .9 for f in e.link_faces)])
    ed = [e for e in (bm.edges.get(p) for p in rimE) if e]
    bmesh.ops.bevel(bm, geom=ed, offset=bevel, segments=res, profile=.5, affect='EDGES', clamp_overlap=True)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    l = me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        for li, vi in zip(p.loop_indices, p.vertices): l.data[li].uv = (me.vertices[vi].co.y * 100, me.vertices[vi].co.z * 100)
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    return finish(o, smooth, mat)
slot = [(h * 1.12, z * 1.03) for h, z in section(0)[0]]
SEP = oval(.0118, .0193, 56, 2.2)
plate('seppa_a', SEP, [slot], -.0002, .0008 - .0002, .0002, 'seppa')
T = .0052; GT = -.0004           # guard: its blade side
# the guard's openings, clockwise from the top: an arch, three bars for three
# summers, a net, a spade, a voice
def arc(cx, cy, r, a0, a1, n): return [(cx + r * math.cos(a0 + (a1 - a0) * i / n), cy + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
def turn(pts, a, r=0):
    c, s = math.cos(a), math.sin(a); return [(p[0] * c - (p[1] + r) * s, p[0] * s + (p[1] + r) * c) for p in pts]
H = []
# arch: a gate within a gate, at the top
def gate(w, h, n=10): return [(-w, 0), (w, 0), (w, h * .45)] + [(w * math.cos(t), h * .45 + (h * .55) * math.sin(t)) for t in np.linspace(0, math.pi, n)[1:-1]] + [(-w, h * .45)]
RT = .0245
H.append([(p[0], p[1] + RT - .001) for p in gate(.0062, .0092)])
# the voice: a run of bars whose heights make a wave, on one flank
for i, hgt in enumerate((.0035, .0072, .0052, .0092, .0062, .0038)):
    a = math.radians(52 + i * 11.5); r0 = .0285 - hgt / 2
    H.append(turn([(-.0011, 0), (.0011, 0), (.0011, hgt), (-.0011, hgt)], a, r0))
# three summers: three slots that lengthen, on the other
for i, w_ in enumerate((9, 13, 17)):
    r0 = .0238 + i * .0033; a0, a1 = math.radians(-38 - w_), math.radians(-38 + w_)
    H.append(turn(arc(0, 0, r0 + .0017, a0 + math.pi / 2, a1 + math.pi / 2, 10) + arc(0, 0, r0, a1 + math.pi / 2, a0 + math.pi / 2, 10), 0))
# net: a lattice of lozenges
for i in range(3):
    for j in range(2):
        if j == 1 and i == 2: continue
        a = math.radians(-88 - i * 10 - j * 5); r0 = .0252 + j * .0043
        H.append(turn([(0, -.0021), (.0019, 0), (0, .0021), (-.0019, 0)], a, r0))
# spade, at the foot
sp = [(0, .0052)] + [(.0009, .0036), (.0026, .0019), (.0037, .0002), (.0036, -.0012), (.0025, -.0021), (.0011, -.0016), (.0005, -.001), (.0008, -.0032), (.0016, -.0042)]
sp = sp + [(-x, y) for x, y in sp[:0:-1]]
H.append([(p[0], p[1] * 1.0 - .0285) for p in sp])
# a mallow-shaped rim: eight shallow lobes
rim = []
for i in range(160):
    a = 2 * math.pi * i / 160; r_ = 1 - .017 * (abs(math.cos(a * 4)) ** .55 < .42) * 1 - .012 * (1 - abs(math.cos(a * 4)) ** .6)
    rim.append((.0378 * r_ * math.cos(a), .0402 * r_ * math.sin(a)))
tsu = plate('tsuba', rim, [slot] + H, GT - T, GT, .0006, 'tsuba', 32, 2)
plate('seppa_b', SEP, [slot], GT - T - .001, GT - T, .0002, 'seppa')

# ── grip ───────────────────────────────────────────────────────────────────
G0 = GT - T - .001; G1 = G0 - GRIP
def gripw(t): return 1 - .085 * math.sin(math.pi * min(1, max(0, t)) ** .9)
def grip_sec(t, g=0): k = gripw(t); return .0108 * k + g, .0166 * k + g
rows, uv = [], []
for t in np.linspace(0, 1, 40):
    a, b = grip_sec(t); x = G0 - .008 - t * (GRIP - .016); rows.append(ring(x, oval(a, b))); uv += [(x * 100, i / 48) for i in range(48)]
v, f = grid(rows); mesh('same', v, f, uv, smooth=60)
# collar and pommel
def lathey(name, st, mat=None, e=2.3, cap=(False, False), smooth=35):
    rows, uv = [], []
    for x, a, b in st: rows.append(ring(x, oval(a, b, 48, e))); uv += [(x * 100, i / 48) for i in range(48)]
    v, f = grid(rows, cap=cap); return mesh(name, v, f, uv, smooth=smooth, mat=mat)
a, b = grip_sec(0, .0016)
lathey('fuchi', [(G0, a * .7, b * .7), (G0, a, b), (G0 - .0007, a + .0005, b + .0005), (G0 - .0098, a + .0003, b + .0003), (G0 - .0105, a - .0003, b - .0003), (G0 - .0105, a - .0016, b - .0016)])
a, b = grip_sec(1, .0016)
lathey('kashira', [(G1 + .0125, a - .0016, b - .0016), (G1 + .0125, a, b), (G1 + .0115, a + .0004, b + .0004), (G1 + .003, a + .0002, b + .0002), (G1 - .0008, a * .93, b * .95), (G1 - .003, a * .74, b * .8), (G1 - .0042, a * .45, b * .52), (G1 - .0046, a * .12, b * .14)], cap=(False, True))
# menuki: a small gold paper plane under the wrap, one each side
for s_ in (1, -1):
    cx = G0 - .098 if s_ > 0 else G0 - .158; a, b = grip_sec(.42)
    P = [(.0175, 0, .0), (-.0135, .0, .0088), (-.0135, 0, -.0088), (-.0095, .0, .0), (-.0125, .0, .0022), (-.0125, 0, -.0022)]
    q = [(cx + p[0], s_ * (a + .0002 + (.0033 if i in (3,) else .0021 if i in (0,) else .0004)), p[2] + bend(cx)) for i, p in enumerate(P)]
    base = [(p[0], s_ * (a - .0012), p[2]) for p in q]
    F = [(0, 1, 4), (0, 4, 3), (0, 3, 5), (0, 5, 2)]
    k = len(q)
    F += [(0, 1, 1 + k, k), (1, 4, 4 + k, 1 + k), (4, 3, 3 + k, 4 + k), (3, 5, 5 + k, 3 + k), (5, 2, 2 + k, 5 + k), (2, 0, k, 2 + k)]
    mesh(f'menuki{"" if s_ > 0 else "_b"}', q + base, F, [(0, 0)] * (2 * k), smooth=0, mat='menuki')
# mekugi: the bamboo peg
v, f = grid([[(G0 - .062 + .0027 * math.cos(t), y, .0027 * math.sin(t) + bend(G0 - .062)) for t in np.linspace(0, 2 * math.pi, 16, endpoint=False)] for y in (-.0112, .0112)], cap=(True, True)); mesh('mekugi', v, f, [(0, 0)] * 32)
# ito: two flat braids wound against each other, folded at every crossing
PITCH = .0172; TURNS = 13; BW = .0089
start = G0 - .0145
def band(dirn, k0):
    rows, uv = [], []; N = 52; tot = TURNS * N
    for i in range(tot + 1):
        th = 2 * math.pi * i / N; x = start - PITCH * (i / N) - (0 if dirn > 0 else 0)
        t = (G0 - x) / GRIP; a, b = grip_sec(t)
        # where we are round the oval: 0 is the middle of a face
        ang = th if dirn > 0 else -th
        c, s = math.cos(ang), math.sin(ang)
        e = 2.35; y = math.copysign(abs(c) ** (2 / e), c); z = math.copysign(abs(s) ** (2 / e), s)
        near = max(0, abs(c) - .55) / .45; near = near * near * (3 - 2 * near)
        face = int(round(th / math.pi)); over = (face % 2 == 0) == (dirn > 0)
        lift = .0006 + near * (.0019 if over else .0004)
        # frame on the surface
        nrm = V((0, y / a, z / b)).normalized(); p = V((x, y * a, z * b)) + nrm * lift
        d = 2 * math.pi / N; ang2 = ang + (d if dirn > 0 else -d); c2, s2 = math.cos(ang2), math.sin(ang2)
        p2 = V((x - PITCH / N, math.copysign(abs(c2) ** (2 / e), c2) * a, math.copysign(abs(s2) ** (2 / e), s2) * b))
        tan = (p2 - V((x, y * a, z * b))).normalized(); side = tan.cross(nrm).normalized()
        fold = near ** 1.6; w = BW * (1 - .36 * fold); h = .00085 + .0011 * fold
        # the fold: the braid is turned on edge a little as it crosses
        tw = (.32 if over else -.12) * math.sin(min(1, near) * math.pi) * (1 if math.sin(th * 2) > 0 else -1)
        S_, N_ = side * math.cos(tw) + nrm * math.sin(tw), nrm * math.cos(tw) - side * math.sin(tw)
        ring_ = []
        for u, hh in ((-1, .15), (-.94, .62), (-.62, .92), (0, 1), (.62, .92), (.94, .62), (1, .15), (.9, -.2), (0, -.3), (-.9, -.2)):
            q = p + S_ * (u * w / 2) + N_ * (hh * h); ring_.append((q.x, q.y, q.z + bend(q.x))); uv.append((i / N * 5.2, .5 + u * .5))
        rows.append(ring_)
    v, f = grid(rows, cap=(True, True)); return v, f, uv
va, fa, ua = band(1, 0); vb, fb, ub = band(-1, 0); k = len(va)
ito = mesh('ito', va + vb, fa + [tuple(i + k for i in q) for q in fb], ua + ub, smooth=55)

# ── scabbard ───────────────────────────────────────────────────────────────
S0, S1 = .0006, L + .022
def saya_sec(x): t = x / S1; return .0128 - .0022 * t, .0196 - .0040 * t
def off(x): return -.0008
rows, uv = [], []
st_ = [(S0, -.0030), (S0, -.0004), (S0 + .0006, 0)] + [(x, 0) for x in np.linspace(.01, S1 - .012, 60)] + [(S1 - .008, -.0004), (S1 - .004, -.0016), (S1 - .0012, -.0040), (S1, -.0075)]
for x, g in st_:
    a, b = saya_sec(x); rows.append(ring(x, oval(a + g, b + g, 48, 2.3), off(x))); uv += [(x / S1, i / 48) for i in range(48)]
v, f = grid(rows, cap=(False, True)); mesh('saya', v, f, uv, smooth=50)
a, b = saya_sec(0)
lathey('koiguchi', [(S0 - .0002, a - .0030, b - .0030), (S0 - .0002, a - .0002, b - .0002), (S0 + .0004, a + .0005, b + .0005), (S0 + .0095, a + .0004, b + .0004), (S0 + .0099, a - .0001, b - .0001)], e=2.3)
lathey('throat', [(S0 + .0002, a - .0029, b - .0029), (S0 + .05, a - .0045, b - .0045)], e=2.3)
a1, b1 = saya_sec(S1)
lathey('kojiri', [(S1 - .022, a1 + .0002, b1 + .0002), (S1 - .022, a1 + .0010, b1 + .0010), (S1 - .006, a1 + .0008, b1 + .0008), (S1 - .0014, a1 - .0012, b1 - .0012), (S1 + .0004, a1 - .0048, b1 - .0048)], cap=(False, True), e=2.3)
# kurikata: the knob the cord passes through, on the outer face
kx = .082; a, b = saya_sec(kx)
v, f = grid([[(kx + .0125 * math.cos(t) * s_, a - .001 + h, .0062 * math.sin(t) * s2 + bend(kx) - .0008) for t in np.linspace(0, 2 * math.pi, 28, endpoint=False)] for h, s_, s2 in ((0, 1.1, 1.1), (.003, .98, .95), (.0078, .86, .9), (.0098, .62, .7), (.0102, .2, .2))], cap=(False, True)); mesh('kurikata', v, f, [(0, 0)] * len(v), smooth=50)
# sageo: a flat silk cord, through the knob, wound twice and let hang
def cord(name, pts, w=.0066, h=.0021, seg=6):
    P = [V(p) for p in pts]; C = []
    for i in range(len(P) - 1):
        p0, p1, p2, p3 = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        for j in range(seg):
            t = j / seg; C.append(.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    C.append(P[-1]); rows, uv, s = [], [], 0
    prev = None
    for i, c in enumerate(C):
        tan = (C[min(i + 1, len(C) - 1)] - C[max(i - 1, 0)]).normalized()
        x_ = c.x; a, b = saya_sec(max(.001, x_)); n_ = V((0, c.y / (a * a), (c.z - bend(x_)) / (b * b))); n_ = (n_ - tan * n_.dot(tan)).normalized()
        if prev is not None and n_.dot(prev) < 0: n_ = -n_
        prev = n_; sd = tan.cross(n_)
        if i: s += (c - C[i - 1]).length
        rows.append([tuple(c + sd * (math.cos(q) * w / 2) + n_ * (math.sin(q) * h / 2)) for q in np.linspace(0, 2 * math.pi, 10, endpoint=False)]); uv += [(s * 100, .5 + .5 * math.cos(q)) for q in np.linspace(0, 2 * math.pi, 10, endpoint=False)]
    v, f = grid(rows, cap=(True, True)); mesh(name, v, f, uv, smooth=60, mat='sageo')
def wrap(x0, x1, turns, g, ph=0, n=14):
    o = []
    for i in range(int(turns * n) + 1):
        t = i / (turns * n); x = x0 + (x1 - x0) * t; a, b = saya_sec(x); th = ph + turns * 2 * math.pi * t; o.append((x, (a + g) * math.cos(th), (b + g) * math.sin(th) + bend(x) - .0008))
    return o
a, b = saya_sec(kx)
cord('sageo', [(kx - .002, a + .006, .012 + bend(kx)), (kx, a + .0052, .003 + bend(kx)), (kx, a + .0052, -.003 + bend(kx))] + wrap(kx + .006, kx + .030, 3, .0015, -.7) + [(kx + .036, .012, .012), (kx + .05, .0145, -.004), (kx + .052, .0135, -.03), (kx + .047, .011, -.075), (kx + .052, .010, -.125), (kx + .049, .009, -.17)])
cord('sageo_b', [(kx, a + .0052, .003 + bend(kx)), (kx - .004, a + .0065, .014), (kx + .012, a + .004, .016), (kx + .034, .0165, .006), (kx + .043, .016, -.012), (kx + .040, .0145, -.045), (kx + .045, .012, -.09), (kx + .041, .010, -.14)])

# ── soft occlusion, stored per vertex ──────────────────────────────────────
bpy.context.view_layer.update()
hide = {'saya', 'koiguchi', 'kojiri', 'kurikata', 'sageo', 'sageo_b', 'throat'}
def bake(names, others):
    for o in sc.objects: o.hide_render = o.name not in others
    for n_ in names:
        o = sc.objects[n_]
        ca = o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = ca
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
sc.world = bpy.data.worlds.new('w'); sc.world.light_settings.distance = .012
al = {o.name for o in sc.objects}
bake([n_ for n_ in al if n_ not in hide and n_ != 'blade'], al - hide)
bake([n_ for n_ in ('koiguchi', 'kojiri', 'kurikata', 'sageo', 'sageo_b', 'saya', 'throat')], hide)
for o in sc.objects: o.hide_render = False
tris = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in sc.objects}
bpy.ops.export_scene.gltf(filepath=sys.argv[1], export_format='GLB', export_yup=True, export_apply=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT', export_normals=True, export_texcoords=True)
print(tris, sum(tris.values()))
