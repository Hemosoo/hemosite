"""Scene kit: model in metres (Z up), bake light in Cycles, export for the web.
Everything static in a scene is grouped into 'sets', each with one lightmap.
UV0 is in metres (materials tile by their real size); UV1 is the lightmap."""
import bpy, bmesh, math, json, os, random, sys, time, urllib.request, subprocess
import numpy as np
from mathutils import Vector as V, Matrix as M, Euler

ROOT = os.path.dirname(os.path.abspath(__file__))
CACHE = ROOT + '/cache'
UA = {'User-Agent': 'asset-build/1.0'}
T0 = time.time()
_out = os.fdopen(os.dup(1), 'w'); _nul = os.open(os.devnull, os.O_WRONLY); os.dup2(_nul, 1)
def log(*a): print(f'[{time.time()-T0:6.1f}]', *a, file=_out, flush=True)

# ── sourcing (Poly Haven, CC0) ─────────────────────────────────────────────
def fetch(url, path):
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        d = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90).read()
        open(path, 'wb').write(d)
    return path
def ph_json(kind, id):
    p = fetch(f'https://api.polyhaven.com/{kind}/{id}', f'{CACHE}/{kind}/{id}.json')
    return json.load(open(p))
def ph_tex(id, res='1k'):
    f = ph_json('files', id)
    out = {}
    for key, name in (('Diffuse', 'diff'), ('nor_gl', 'nor'), ('Rough', 'rough')):
        if key in f:
            r = f[key].get(res) or f[key]['1k']
            u = r['jpg']['url'] if 'jpg' in r else r['png']['url']
            out[name] = fetch(u, f'{CACHE}/tex/{id}_{name}_{res}.' + u.rsplit('.', 1)[1])
    dim = ph_json('info', id).get('dimensions') or [2000, 2000]
    return out, (dim[0] / 1000, dim[1] / 1000)

# ── scene state ────────────────────────────────────────────────────────────
class S: pass
st = S()
def reset(seed=7):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(seed); np.random.seed(seed)
    st.mats = {}; st.man = {}; st.sets = {}; st.dyn = []; st.lights = []; st.live = []
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.use_denoising = True
    sc.view_settings.view_transform = 'AgX'
    sc.render.threads_mode = 'AUTO'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    return sc
def world(color=(0, 0, 0), strength=1.0, hdri=None, rot=0.0, res='1k'):
    nt = bpy.context.scene.world.node_tree; bg = nt.nodes['Background']
    bg.inputs[1].default_value = strength
    if hdri:
        f = ph_json('files', hdri)['hdri'][res]['hdr']['url']
        p = fetch(f, f'{CACHE}/hdri/{hdri}_{res}.hdr')
        e = nt.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(p)
        mp = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord')
        mp.inputs['Rotation'].default_value[2] = rot
        nt.links.new(tc.outputs['Generated'], mp.inputs[0]); nt.links.new(mp.outputs[0], e.inputs[0])
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs[0].default_value = 1
        nt.links.new(e.outputs[0], mix.inputs[6]); mix.inputs[7].default_value = (*color, 1) if color != (0, 0, 0) else (1, 1, 1, 1)
        nt.links.new(mix.outputs[2], bg.inputs[0])
    else: bg.inputs[0].default_value = (*color, 1)

def lin(h):
    """#rrggbb or tuple → linear rgb."""
    if isinstance(h, str):
        h = h.lstrip('#'); h = h if len(h) == 6 else ''.join(x * 2 for x in h); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
        return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)
    return tuple(h)

def mat(name, tex=None, color=None, rough=None, metal=0.0, nor=1.0, scale=1.0, emit=None, power=1.0, alpha=1.0, res='1k', web=1024, rot=False, files=None, dim=None, two=False, sat=1.0, rmul=1.0, spec=0.5, coat=0.0, trans=0.0):
    """A material. tex: a Poly Haven id; color multiplies it. rough: value, or None to use the scan's."""
    if name in st.mats: return name
    c = lin(color) if color is not None else (1, 1, 1)
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Metallic'].default_value = metal
    b.inputs['Specular IOR Level'].default_value = spec
    rec = dict(color=list(c), rough=rough if rough is not None else 1.0, metal=metal, nor=nor, emit=None, alpha=alpha, two=two, coat=coat, trans=trans, sat=sat)
    uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'UV0'
    if tex or files:
        if not files: files, dim = ph_tex(tex, res)
        dim = (dim[0] * scale, dim[1] * scale)
        mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / dim[0], 1 / dim[1], 1)
        if rot: mp.inputs['Rotation'].default_value[2] = math.pi / 2
        nt.links.new(uv.outputs[0], mp.inputs[0])
        def node(p, data):
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(p, check_existing=True)
            if data: t.image.colorspace_settings.name = 'Non-Color'
            nt.links.new(mp.outputs[0], t.inputs[0]); return t
        d = node(files['diff'], False)
        hs = nt.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = sat
        nt.links.new(d.outputs[0], hs.inputs['Color'])
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
        nt.links.new(hs.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*c, 1)
        nt.links.new(mx.outputs[2], b.inputs['Base Color'])
        if rough is None and 'rough' in files:
            r = node(files['rough'], True); ma = nt.nodes.new('ShaderNodeMath'); ma.operation = 'MULTIPLY'; ma.inputs[1].default_value = rmul
            nt.links.new(r.outputs[0], ma.inputs[0]); nt.links.new(ma.outputs[0], b.inputs['Roughness']); rec['rough'] = rmul
        else: b.inputs['Roughness'].default_value = rough if rough is not None else .6
        if nor and 'nor' in files:
            n = node(files['nor'], True); nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs[0].default_value = nor; nm.uv_map = 'UV0'
            nt.links.new(n.outputs[0], nm.inputs[1]); nt.links.new(nm.outputs[0], b.inputs['Normal'])
        rec.update(tex=tex or name, files=files, dim=dim, rot=rot, web=web, rtex=rough is None and 'rough' in files, ntex=bool(nor) and 'nor' in files)
    else:
        b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough if rough is not None else .5
        rec['rough'] = rough if rough is not None else .5
    if emit is not None:
        e = lin(emit); b.inputs['Emission Color'].default_value = (*e, 1); b.inputs['Emission Strength'].default_value = power
        rec['emit'] = [x * power for x in e]
    if alpha < 1: b.inputs['Alpha'].default_value = alpha
    if trans: b.inputs['Transmission Weight'].default_value = trans
    if coat: b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .08
    m.use_backface_culling = not two
    st.mats[name] = m; st.man[name] = rec
    return name

# ── groups: geometry is added to a named group, one mesh object each ───────
class Group:
    """imp: how much lightmap it earns, relative to the rest."""
    def __init__(s, name, set='main', imp=1.0, dyn=False, pivot=(0, 0, 0), angle=35):
        s.name = name; s.set = set; s.imp = imp; s.dyn = dyn; s.bm = bmesh.new(); s.mats = []; s.pivot = V(pivot); s.angle = angle
        s.uv = s.bm.loops.layers.uv.new('UV0'); s.extra = {}
    def slot(s, m):
        if m not in s.mats: s.mats.append(m)
        return s.mats.index(m)
    def add(s, bm, m, X=None, uv='box', off=None, grain=None, smooth=True, flip=False):
        """Move a piece into the group. uv 'box': metres, by facing; 'keep': as made."""
        if X is not None: bmesh.ops.transform(bm, matrix=X, verts=bm.verts)
        if flip: bmesh.ops.reverse_faces(bm, faces=bm.faces)
        elif all(len(e.link_faces) == 2 for e in bm.edges): bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        src = bm.loops.layers.uv.active; k = s.slot(m)
        if off is None: off = (random.random() * 7, random.random() * 7)
        if uv == 'box': bm.normal_update()
        vm = {v: s.bm.verts.new(v.co) for v in bm.verts}
        for f in bm.faces:
            try: nf = s.bm.faces.new([vm[v] for v in f.verts])
            except ValueError: continue
            nf.material_index = k; nf.smooth = smooth
            if uv == 'box':
                n = f.normal; a = max(range(3), key=lambda i: abs(n[i]))
                for l0, l1 in zip(f.loops, nf.loops):
                    p = l0.vert.co
                    q = (p.y, p.z) if a == 0 else (p.x, p.z) if a == 1 else (p.x, p.y)
                    if grain is not None and a != grain and grain != 2:
                        # keep the texture's u along the grain axis
                        q = (p[grain], p.z if a != 2 else p[1 - grain])
                    elif grain == 2 and a != 2: q = (p.z, p.y if a == 0 else p.x)
                    l1[s.uv].uv = (q[0] + off[0], q[1] + off[1])
            elif src:
                for l0, l1 in zip(f.loops, nf.loops): l1[s.uv].uv = l0[src].uv
        bm.free(); return s
    # shorthand
    def box(s, c, size, m, bevel=.008, rot=None, **k):
        X = M.Translation(V(c))
        if rot: X = X @ Euler(rot).to_matrix().to_4x4()
        return s.add(box(size, bevel), m, X if not k.get('X') else k.pop('X') @ X, **{a: b for a, b in k.items() if a != 'X'})
    def cyl(s, c, r, h, m, r2=None, seg=24, axis='z', bevel=0, **k):
        R = {'z': M.Identity(4), 'x': M.Rotation(math.pi / 2, 4, 'Y'), 'y': M.Rotation(-math.pi / 2, 4, 'X')}[axis]
        return s.add(cyl(r, h, r2, seg, bevel), m, M.Translation(V(c)) @ R, **k)
    def rod(s, a, b, r, m, seg=10, **k): return s.add(tube([a, b], r, seg), m, **k)
    def tube(s, pts, r, m, seg=10, closed=False, **k): return s.add(tube(pts, r, seg, closed), m, **k)
    def wall(s, x0, x1, z0, z1, y, th, holes, m, axis='x', **k):
        """A wall from x0 to x1 with rectangular openings (x0, x1, z0, z1); front face at y, going back by th."""
        xs = sorted({x0, x1, *[min(max(v, x0), x1) for h in holes for v in h[:2]]}); zs = sorted({z0, z1, *[min(max(v, z0), z1) for h in holes for v in h[2:]]})
        inh = lambda x, z: any(h[0] - 1e-6 < x < h[1] + 1e-6 and h[2] - 1e-6 < z < h[3] + 1e-6 for h in holes)
        bm = bmesh.new(); vd = {}
        def v(*p):
            q = tuple(round(c, 5) for c in p)
            if q not in vd: vd[q] = bm.verts.new(q)
            return vd[q]
        def quad(*p):
            try: bm.faces.new([v(*c) for c in p])
            except ValueError: pass
        P = (lambda a, d, z: (a, y + d, z)) if axis == 'x' else (lambda a, d, z: (y + d, a, z))
        for i in range(len(xs) - 1):
            for j in range(len(zs) - 1):
                a, b, c, d = xs[i], xs[i + 1], zs[j], zs[j + 1]
                if inh((a + b) / 2, (c + d) / 2): continue
                quad(P(a, 0, c), P(b, 0, c), P(b, 0, d), P(a, 0, d)); quad(P(b, th, c), P(a, th, c), P(a, th, d), P(b, th, d))
                for (p, q, ox, oz) in (((a, c), (a, d), -1, 0), ((b, d), (b, c), 1, 0), ((b, c), (a, c), 0, -1), ((a, d), (b, d), 0, 1)):
                    mx = (a - 1e-3 if ox < 0 else b + 1e-3) if ox else (a + b) / 2; mz = (c - 1e-3 if oz < 0 else d + 1e-3) if oz else (c + d) / 2
                    if mx < x0 or mx > x1 or mz < z0 or mz > z1 or inh(mx, mz): quad(P(p[0], 0, p[1]), P(p[0], th, p[1]), P(q[0], th, q[1]), P(q[0], 0, q[1]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return s.add(bm, m, off=k.pop('off', (0, 0)), **k)
    def finish(s):
        bmesh.ops.recalc_face_normals(s.bm, faces=s.bm.faces) if s.extra.get('recalc') else None
        me = bpy.data.meshes.new(s.name)
        if s.pivot.length: bmesh.ops.translate(s.bm, vec=-s.pivot, verts=s.bm.verts)
        s.bm.to_mesh(me); s.bm.free()
        for m in s.mats: me.materials.append(st.mats[m])
        o = bpy.data.objects.new(s.name, me); o.location = s.pivot; bpy.context.collection.objects.link(o)
        if s.angle < 180:
            me.set_sharp_from_angle(angle=math.radians(s.angle))
        o['imp'] = s.imp
        if s.set == 'proxy': o.visible_camera = False
        elif s.dyn: st.dyn.append(o)
        else: st.sets.setdefault(s.set, []).append(o)
        s.obj = o
        return o

def box(size, bevel=.008):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    b = min(bevel, min(size) * .45)
    if b > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=1, affect='EDGES', profile=.5)
    return bm
def cyl(r, h, r2=None, seg=24, bevel=0):
    if bevel:
        r2 = r if r2 is None else r2
        return lathe([(0, 0), (r - bevel, 0), (r, bevel), (r2, h - bevel), (r2 - bevel, h), (0, h)], seg)
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    bmesh.ops.translate(bm, vec=(0, 0, h / 2), verts=bm.verts)
    return cyl_uv(bm, r)
def cyl_uv(bm, r):
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        side = abs(f.normal.z) < .9 if f.normal.length else True
        for l in f.loops:
            p = l.vert.co; l[uv].uv = (math.atan2(p.y, p.x) * r, p.z) if side else (p.x, p.y)
    return bm
def lathe(profile, seg=32, arc=2 * math.pi):
    """profile: [(r, z)] bottom to top, turned about Z."""
    bm = bmesh.new(); full = abs(arc - 2 * math.pi) < 1e-6; n = seg if full else seg + 1
    uv = bm.loops.layers.uv.new('u'); rings = []; L = [0]
    for a, b in zip(profile, profile[1:]): L.append(L[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    for r, z in profile:
        if r < 1e-6: rings.append([bm.verts.new((0, 0, z))])
        else: rings.append([bm.verts.new((r * math.cos(arc * i / seg), r * math.sin(arc * i / seg), z)) for i in range(n)])
    if len(profile) > 3 and profile[0] == profile[-1]: [bm.verts.remove(v) for v in rings[-1]]; rings[-1] = rings[0]
    for k, (A, B) in enumerate(zip(rings, rings[1:])):
        rm = max(profile[k][0], profile[k + 1][0])
        for i in range(seg):
            j = (i + 1) % n
            vs = [A[i % len(A)], A[j % len(A)], B[j % len(B)], B[i % len(B)]]
            q = [(i, k), (i + 1, k), (i + 1, k + 1), (i, k + 1)]
            vv, qq = [], []
            for v, u in zip(vs, q):
                if v not in vv: vv.append(v); qq.append(u)
            if len(vv) < 3: continue
            try: f = bm.faces.new(vv)
            except ValueError: continue
            for l, u in zip(f.loops, qq): l[uv].uv = (u[0] / seg * arc * rm, L[u[1]])
    return bm
def prism(poly, h, bevel=0, holes=()):
    """Extrude a 2D outline (x, y) up by h; holes are cut through."""
    bm = bmesh.new(); edges = []
    for loop in [poly, *holes]:
        vs = [bm.verts.new((*p, 0)) for p in loop]
        edges += [bm.edges.new((vs[i], vs[(i + 1) % len(vs)])) for i in range(len(vs))]
    if holes: bmesh.ops.triangle_fill(bm, edges=edges, use_beauty=True, use_dissolve=True)
    else: bm.faces.new(bm.verts[:])
    bm.normal_update()
    for f in bm.faces:
        if f.normal.z > 0: f.normal_flip()
    r = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:])
    bmesh.ops.translate(bm, vec=(0, 0, h), verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)])
    bm.normal_update()
    if bevel:
        ed = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .6]
        bmesh.ops.bevel(bm, geom=ed, offset=bevel, segments=1, affect='EDGES', profile=.5)
    return bm
def tube(pts, r, seg=10, closed=False, caps=True):
    """A round section along points; r may be a list."""
    P = [V(p) for p in pts]; n = len(P); bm = bmesh.new(); uv = bm.loops.layers.uv.new('u'); rings = []; up = None; L = 0; Ls = []
    for i, p in enumerate(P):
        a = P[i - 1] if (i or closed) else p; b = P[(i + 1) % n] if (i < n - 1 or closed) else p
        t = (b - a).normalized()
        if up is None: up = t.orthogonal().normalized()
        up = (up - t * up.dot(t)).normalized(); s = t.cross(up)
        rr = r[i] if isinstance(r, (list, tuple)) else r
        if i: L += (p - P[i - 1]).length
        Ls.append(L)
        rings.append([bm.verts.new(p + (up * math.cos(2 * math.pi * k / seg) + s * math.sin(2 * math.pi * k / seg)) * rr) for k in range(seg)])
    rr = r if not isinstance(r, (list, tuple)) else max(r)
    for i in range(n if closed else n - 1):
        A, B = rings[i], rings[(i + 1) % n]
        for k in range(seg):
            f = bm.faces.new([A[k], A[(k + 1) % seg], B[(k + 1) % seg], B[k]])
            lb = Ls[i + 1] if i < n - 1 else L + (P[0] - P[-1]).length
            for l, u in zip(f.loops, [(Ls[i], k), (Ls[i], k + 1), (lb, k + 1), (lb, k)]): l[uv].uv = (u[0], u[1] / seg * 2 * math.pi * rr)
    if caps and not closed:
        bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    return bm
def sweep(profile, pts, closed=False, up=(0, 0, 1)):
    """A 2D profile (side, up) carried along points, mitred: mouldings, rails, kerbs."""
    P = [V(p) for p in pts]; n = len(P); U = V(up); bm = bmesh.new(); uv = bm.loops.layers.uv.new('u'); rings = []; Ls = [0]
    for i in range(1, n): Ls.append(Ls[-1] + (P[i] - P[i - 1]).length)
    for i, p in enumerate(P):
        a = (p - P[i - 1]).normalized() if (i or closed) else None; b = (P[(i + 1) % n] - p).normalized() if (i < n - 1 or closed) else None
        t = ((a or b) + (b or a)).normalized(); side = t.cross(U).normalized()
        k = 1 / max(.3, side.dot((b or a).cross(U).normalized()))
        rings.append([bm.verts.new(p + side * x * k + U * y) for x, y in profile])
    m = len(profile); pl = [0]
    for i in range(1, m + 1): pl.append(pl[-1] + math.dist(profile[i - 1], profile[i % m]))
    for i in range(n if closed else n - 1):
        A, B = rings[i], rings[(i + 1) % n]; l0 = Ls[i]; l1 = Ls[i + 1] if i < n - 1 else Ls[-1] + (P[0] - P[-1]).length
        for k in range(m):
            f = bm.faces.new([A[k], B[k], B[(k + 1) % m], A[(k + 1) % m]])
            for l, u in zip(f.loops, [(l0, pl[k]), (l1, pl[k]), (l1, pl[k + 1]), (l0, pl[k + 1])]): l[uv].uv = u
    if not closed: bm.faces.new(rings[0]); bm.faces.new(rings[-1][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm
def plane(w, d, nx=1, ny=1):
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=nx, y_segments=ny, size=.5)
    bmesh.ops.scale(bm, vec=(w, d, 1), verts=bm.verts); return bm
def sphere(r, seg=32, rings=16):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r, calc_uvs=True); return bm
def arc_pts(cx, cy, r, a0, a1, n): return [(cx + r * math.cos(a0 + (a1 - a0) * i / n), cy + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
def gothic(w, spring, rise=None, n=8):
    """Outline of a pointed-arch opening from the ground: width w, springing at `spring`. Four-centred if rise is small."""
    rise = rise or w * .866; h = w / 2
    R = (h * h + rise * rise) / (2 * h)  # circle through the springing and the apex, centred on the springing line
    th = math.asin(min(1, rise / R)); L = []
    for i in range(n + 1): a = th * i / n; L.append((h - R + R * math.cos(a), spring + R * math.sin(a)))
    return [(h, 0)] + L + [(-x, y) for x, y in L[::-1][1:]] + [(-h, 0)]
def T(x=0, y=0, z=0, rz=0, rx=0, ry=0, s=1): return M.Translation((x, y, z)) @ Euler((rx, ry, rz)).to_matrix().to_4x4() @ M.Scale(s, 4)
UP = M.Rotation(math.pi / 2, 4, 'X')  # stands an (x, y) outline upright, facing −Y

def text_bm(s, size=1, depth=.02, font=None, align='CENTER', bevel=0, spacing=1.0, res=4):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.extrude = depth / 2; cu.align_x = align; cu.align_y = 'CENTER'; cu.space_character = spacing
    cu.resolution_u = res; cu.bevel_depth = bevel; cu.bevel_resolution = 1
    if font: cu.font = bpy.data.fonts.load(font, check_existing=True)
    o = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(o); bpy.context.view_layer.update()
    me = o.to_mesh(); bm = bmesh.new(); bm.from_mesh(me); o.to_mesh_clear(); bpy.data.objects.remove(o)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.normal_update(); return bm

# ── sourced models ─────────────────────────────────────────────────────────
def model(id, tris=8000, res='1k', web=512, pick=None):
    """A Poly Haven model as {part: (bmesh, material)}; reduced to about `tris`."""
    key = f'_{id}_{tris}_{pick}'
    if hasattr(st, key): return getattr(st, key)
    g = ph_json('files', id)['gltf'][res]['gltf']; d = f'{CACHE}/models/{id}_{res}'
    p = fetch(g['url'], f'{d}/{id}.gltf')
    for rel, inc in g['include'].items(): fetch(inc['url'], f'{d}/{rel}')
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=p)
    new = [o for o in bpy.data.objects if o not in before]; parts = []
    meshes = [o for o in new if o.type == 'MESH' and (pick is None or pick(o.name))]
    total = sum(len(o.data.loop_triangles) or (o.data.calc_loop_triangles() or len(o.data.loop_triangles)) for o in meshes)
    for o in meshes:
        ratio = min(1, tris / max(1, total))
        if ratio < 1: dm = o.modifiers.new('d', 'DECIMATE'); dm.ratio = ratio
        dg = bpy.context.evaluated_depsgraph_get(); me = o.evaluated_get(dg).to_mesh()
        X = o.matrix_world.copy()
        for mi, mt in enumerate(o.data.materials or [None]):
            bm = bmesh.new(); bm.from_mesh(me)
            if len(o.data.materials) > 1: bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index != mi], context='FACES')
            if not bm.faces: bm.free(); continue
            bm.transform(X); parts.append((bm, reg(mt, d, id, web)))
    for o in new: bpy.data.objects.remove(o, do_unlink=True)
    setattr(st, key, parts); return parts
def reg(mt, d, id, web):
    """Register an imported glTF material with the manifest."""
    name = f'{id}__{mt.name if mt else "x"}'.split('.')[0]
    if name in st.mats: return name
    im = {}
    if mt and mt.use_nodes:
        for n in mt.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image:
                f = bpy.path.abspath(n.image.filepath); b = os.path.basename(f).lower()
                k = 'diff' if 'diff' in b or 'col' in b else 'nor' if 'nor' in b else 'arm' if 'arm' in b else 'rough' if 'rough' in b else None
                if k: im[k] = f
    if 'arm' in im:
        from PIL import Image
        r = im['arm'].rsplit('.', 1)[0] + '_r.png'
        if not os.path.exists(r): Image.open(im['arm']).convert('RGB').split()[1].save(r)
        im['rough'] = r
        im['metalavg'] = float(np.asarray(Image.open(im['arm']).convert('RGB').resize((64, 64)))[..., 2].mean() / 255)
    if 'diff' not in im: return mat(name, color=(.5, .5, .5), rough=.5)
    met = im.pop('metalavg', 0.0)
    cut = bool(mt.surface_render_method == 'BLENDED' or any(n.type == 'MATH' for n in mt.node_tree.nodes)) if mt else False
    n = mat(name, files={k: v for k, v in im.items() if k != 'arm'}, dim=(1, 1), metal=1.0 if met > .6 else 0.0, web=web, two=cut)
    if cut: st.man[name]['cut'] = True
    return n
def put(g, parts, X):
    for bm, m in parts: g.add(bm.copy(), m, X, uv='keep')

# ── light ──────────────────────────────────────────────────────────────────
def light(kind, loc, power, color=(1, 1, 1), size=.1, size_y=None, look=None, angle=60, blend=.5, bake=True, rot=None):
    l = bpy.data.lights.new('l', kind); l.energy = power; l.color = lin(color)
    if kind == 'AREA':
        l.size = size
        if size_y: l.shape = 'RECTANGLE'; l.size_y = size_y
    elif kind == 'SUN': l.angle = size
    else: l.shadow_soft_size = size
    if kind == 'SPOT': l.spot_size = math.radians(angle); l.spot_blend = blend
    o = bpy.data.objects.new('l', l); o.location = loc
    if look is not None: o.rotation_euler = (V(look) - V(loc)).to_track_quat('-Z', 'Y').to_euler()
    if rot: o.rotation_euler = rot
    bpy.context.collection.objects.link(o)
    if not bake: st.lights.append(o)
    if bake == 'bounce': st.live.append(o)
    return o

# ── render, bake ───────────────────────────────────────────────────────────
def cam(loc, look, lens=35, pano=False):
    c = bpy.data.cameras.new('c'); c.lens = lens; c.clip_start = .02; c.clip_end = 2000
    if pano: c.type = 'PANO'; c.panorama_type = 'EQUIRECTANGULAR'
    o = bpy.data.objects.new('c', c); o.location = loc
    o.rotation_euler = (math.pi / 2, 0, -math.pi / 2) if pano else (V(look) - V(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(o); bpy.context.scene.camera = o; return o
def still(path, loc, look, lens=35, size=(960, 540), spp=48, exposure=0):
    sc = bpy.context.scene; cam(loc, look, lens); sc.render.resolution_x, sc.render.resolution_y = size; sc.render.resolution_percentage = 100
    sc.cycles.samples = spp; sc.view_settings.exposure = exposure; sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 92
    sc.render.filepath = path; bpy.ops.render.render(write_still=True); log('still', path)
def probe(path, loc, spp=96, size=(1024, 512), hide=()):
    sc = bpy.context.scene; cam(loc, None, pano=True); sc.render.resolution_x, sc.render.resolution_y = size
    for o in hide: o.hide_render = True
    sc.cycles.samples = spp; sc.render.image_settings.file_format = 'HDR'; sc.view_settings.view_transform = 'Raw'; sc.render.filepath = path
    bpy.ops.render.render(write_still=True); sc.view_settings.view_transform = 'AgX'
    for o in hide: o.hide_render = False
    log('probe', path)

def select(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
def unwrap(objs, margin=.0025):
    """UV1 for a set: each object unwrapped, scaled by its importance, then packed together."""
    for o in objs:
        me = o.data
        if 'UV1' not in me.uv_layers: me.uv_layers.new(name='UV1')
        me.uv_layers.active = me.uv_layers['UV1']
        select([o]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0, area_weight=0, correct_aspect=False, scale_to_bounds=False)
        bpy.ops.object.mode_set(mode='OBJECT')
        # world size of one uv unit, so every object starts at the same density
        me.calc_loop_triangles(); n = len(me.loops); uv = np.empty(n * 2, np.float32); me.uv_layers['UV1'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
        lt = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', lt); lt = lt.reshape(-1, 3)
        co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
        lv = np.empty(n, np.int32); me.loops.foreach_get('vertex_index', lv)
        a, b, c = (uv[lt[:, i]] for i in range(3)); ua = np.abs((b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1])).sum() / 2
        A, B, C = (co[lv[lt[:, i]]] for i in range(3)); wa = np.linalg.norm(np.cross(B - A, C - A), axis=1).sum() / 2
        uv *= math.sqrt(wa / max(ua, 1e-9)) * o['imp']; me.uv_layers['UV1'].data.foreach_set('uv', uv.ravel())
    select(objs)
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.data.uv_layers.active = o.data.uv_layers['UV1']
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, rotate_method='AXIS_ALIGNED', scale=True, margin_method='FRACTION', margin=margin, shape_method='AABB')
    bpy.ops.object.mode_set(mode='OBJECT'); return o

def denoise(arr):
    """Intel's denoiser through the compositor. arr: h×w×3 float."""
    h, w = arr.shape[:2]; old = bpy.context.window.scene if bpy.context.window else bpy.context.scene
    im = bpy.data.images.new('dn', w, h, float_buffer=True, alpha=False); px = np.ones((h, w, 4), np.float32); px[..., :3] = arr; im.pixels.foreach_set(px.ravel())
    sc = bpy.data.scenes.new('dn'); sc.render.engine = 'CYCLES'; sc.cycles.samples = 1; sc.render.resolution_x = w; sc.render.resolution_y = h; sc.render.resolution_percentage = 100
    c = bpy.data.objects.new('dc', bpy.data.cameras.new('dc')); sc.collection.objects.link(c); sc.camera = c
    sc.use_nodes = True; nt = sc.node_tree; nt.nodes.clear()
    a = nt.nodes.new('CompositorNodeImage'); a.image = im; d = nt.nodes.new('CompositorNodeDenoise'); d.use_hdr = True; o = nt.nodes.new('CompositorNodeComposite')
    nt.links.new(a.outputs[0], d.inputs[0]); nt.links.new(d.outputs[0], o.inputs[0])
    sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'; sc.view_settings.view_transform = 'Raw'
    p = f'{ROOT}/out/_dn.exr'; sc.render.filepath = p; bpy.ops.render.render(write_still=True, scene=sc.name)
    r = bpy.data.images.load(p); r.colorspace_settings.name = 'Non-Color'; out = np.empty(w * h * 4, np.float32); r.pixels.foreach_get(out)
    bpy.data.images.remove(r); bpy.data.scenes.remove(sc); bpy.data.images.remove(im); os.remove(p)
    return out.reshape(h, w, 4)[..., :3]

def bake(o, size=2048, spp=96, bounces=4):
    """Everything but the live lights in full, plus only the bounce of the live ones."""
    a = _bake(o, size, spp, bounces)
    if not st.live: return a
    others = [x for x in bpy.data.objects if x.type == 'LIGHT' and x not in st.live]; w = bpy.context.scene.world; bg = [n for n in w.node_tree.nodes if n.type == 'BACKGROUND'][0]; k = bg.inputs['Strength'].default_value
    for x in others: x.hide_render = True
    em = []
    for m in bpy.data.materials:
        b = m.node_tree and m.node_tree.nodes.get('Principled BSDF')
        if b and b.inputs['Emission Strength'].default_value > 0: em.append((b, b.inputs['Emission Strength'].default_value)); b.inputs['Emission Strength'].default_value = 0
    bg.inputs['Strength'].default_value = 0
    for x in st.live: x.hide_render = False
    c = _bake(o, size, spp, bounces, only='INDIRECT', live=True)
    bg.inputs['Strength'].default_value = k
    for b, v in em: b.inputs['Emission Strength'].default_value = v
    for x in others: x.hide_render = False
    return a + c
def _bake(o, size, spp, bounces, only=None, live=False):
    sc = bpy.context.scene; img = bpy.data.images.new('lm', size, size, float_buffer=True, alpha=False)
    keep = []
    for m in o.data.materials:
        nt = m.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.nodes.active = t; b = nt.nodes['Principled BSDF']; keep.append((m, t, b.inputs['Metallic'].default_value, b.inputs['Transmission Weight'].default_value))
        b.inputs['Metallic'].default_value = 0; b.inputs['Transmission Weight'].default_value = 0
        for k in list(b.inputs['Normal'].links): nt.links.remove(k)
    for l in st.lights: l.hide_render = True
    for l in st.live: l.hide_render = not live
    for d in st.dyn: d.hide_render = True
    sc.cycles.samples = spp; sc.cycles.max_bounces = bounces + 2; sc.cycles.diffuse_bounces = bounces; sc.cycles.glossy_bounces = 2; sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
    sc.cycles.sample_clamp_indirect = 6
    select([o]); o.data.uv_layers.active = o.data.uv_layers['UV1']
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={only} if only else {'DIRECT', 'INDIRECT'}, margin=12, margin_type='EXTEND', use_clear=True)
    px = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(size, size, 4)[..., :3].copy()
    for m, t, me, tr in keep: m.node_tree.nodes.remove(t); b = m.node_tree.nodes['Principled BSDF']; b.inputs['Metallic'].default_value = me; b.inputs['Transmission Weight'].default_value = tr
    for l in st.lights: l.hide_render = False
    for l in st.live: l.hide_render = False
    for d in st.dyn: d.hide_render = False
    bpy.data.images.remove(img); log('baked', o.name, size, spp, 'max', float(px.max()), 'mean', float(px.mean()))
    return denoise(px)
def save_lm(arr, path, q=88):
    """sRGB-encoded, scaled by a stored range."""
    from PIL import Image
    rng = float(np.percentile(arr.max(axis=2), 99.85)); rng = max(rng, 1e-3)
    x = np.clip(arr / rng, 0, 1); s = np.where(x <= .0031308, x * 12.92, 1.055 * np.power(np.maximum(x, 1e-9), 1 / 2.4) - .055)
    # Blender's rows run upward
    Image.fromarray((np.flipud(s) * 255 + np.random.rand(*s.shape)).clip(0, 255).astype(np.uint8)).save(path, quality=q, method=6)
    return rng

# ── out ────────────────────────────────────────────────────────────────────
def webtex(dst, only):
    """Colour, and normal.xy + roughness in one image, for the web."""
    from PIL import Image
    os.makedirs(dst, exist_ok=True); out = {}
    for name in only:
        r = st.man[name]
        if 'files' not in r: continue
        f = r['files']; key = r['tex'].replace('/', '_'); sz = r['web']
        a = f'{dst}/{key}_c.webp'
        if not os.path.exists(a):
            im = Image.open(f['diff']); im = im.convert('RGBA') if r.get('cut') and im.mode in ('RGBA', 'LA', 'P') else im.convert('RGB')
            im.thumbnail((sz, sz), Image.LANCZOS); im.save(a, quality=82, method=6)
        if r.get('ntex') or r.get('rtex'):
            b = f'{dst}/{key}_n.webp'
            if not os.path.exists(b):
                n = Image.open(f['nor']).convert('RGB') if 'nor' in f else Image.new('RGB', Image.open(f['diff']).size, (128, 128, 255))
                g = Image.open(f['rough']).convert('L') if 'rough' in f else Image.new('L', n.size, 200)
                n.thumbnail((sz, sz), Image.LANCZOS); g = g.resize(n.size, Image.LANCZOS); x, y, _ = n.split()
                Image.merge('RGB', (x, y, g)).save(b, quality=88, method=6, exact=True)
def export(name, dst, baked, probe_loc=None, extra=None, more=()):
    """baked: {set: (object, lightmap array)}. Writes name.glb, name_<set>.webp, name.json."""
    os.makedirs(dst, exist_ok=True); objs = []; lm = {}
    for k, (o, arr) in baked.items():
        o.name = f'lm_{k}'; o.data.uv_layers.active = o.data.uv_layers['UV0']; objs.append(o)
        rng = save_lm(arr, f'{dst}/{name}_{k}.webp'); lm[k] = rng
    objs += [*more, *st.dyn]; select(objs)
    used = sorted({m.name for o in objs if o.type == 'MESH' for m in o.data.materials})
    raw = f'{ROOT}/out/{name}_raw.glb'
    # the runtime makes the materials: export only names and geometry
    sw = {}
    for o in objs:
        if o.type != 'MESH': continue
        for i, m in enumerate(o.data.materials):
            if m.name not in sw: n = bpy.data.materials.new('x_' + m.name); sw[m.name] = n
            o.data.materials[i] = sw[m.name]
    bpy.ops.export_scene.gltf(filepath=raw, export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_texcoords=True, export_normals=True, export_tangents=False, export_animations=False, export_materials='EXPORT', export_image_format='NONE', export_vertex_color='ACTIVE' if (extra or {}).get('vcol') else 'NONE', export_extras=True, export_cameras=False, export_lights=False)
    webtex(dst + '/../tex', used)
    mats = {}
    for m in used:
        r = dict(st.man[m]); r.pop('files', None)
        if 'tex' in r: r['tex'] = r['tex'].replace('/', '_')
        mats[m] = {k: v for k, v in r.items() if v is not None and v is not False and k[0] != '_'}
    if probe_loc is not None: probe(f'{dst}/{name}_env.hdr', probe_loc, size=(512, 256), spp=160)
    json.dump({**dict(lm=lm, mats=mats, probe=list(probe_loc or (0, 0, 0))), **(extra or {})}, open(f'{dst}/{name}.json', 'w'), separators=(',', ':'))
    tri = sum(len(o.data.loop_triangles) or (o.data.calc_loop_triangles() or len(o.data.loop_triangles)) for o in objs if o.type == 'MESH')
    log('exported', name, 'tris', tri, 'raw MB', round(os.path.getsize(raw) / 1e6, 1))

# ── trees: trunk and limbs as tubes; leaves as points for the runtime ───────
def tree(g, at, h=9, m='bark', seed=1, spread=.5, r=.2, leaves=5000, crown=.35, levels=4):
    rnd = random.Random(seed); tips = []
    def limb(p, d, L, rad, lv):
        n = 5 if lv < 3 else 3; pts = [p]; rs = [rad]; q = V(p); dd = V(d)
        for i in range(n):
            dd = (dd + V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-.35, .7))) * (.1 + .06 * lv)).normalized()
            q = q + dd * L / n; pts.append(tuple(q)); rs.append(rad * (1 - .55 * (i + 1) / n))
            if lv >= 2: tips.append((tuple(q), lv))
            if lv and lv < levels and i >= 1:
                for _ in range(1 if lv < 2 else 2):
                    a = rnd.uniform(0, 6.283); side = dd.orthogonal().normalized(); side.rotate(M.Rotation(a, 3, dd))
                    limb(tuple(q), (dd * (1 - spread * .5) + side * spread * 1.2 + V((0, 0, .12))).normalized(), L * rnd.uniform(.5, .72), rs[-1] * .62, lv + 1)
        g.add(tube(pts, rs, max(4, 12 - lv * 2)), m, uv='keep')
        if lv < levels: limb(tuple(q), dd, L * .66, rs[-1] * .95, lv + 1)
    x, y, z = at
    # the flare at the foot
    g.add(tube([(x, y, z - .1), (x, y, z + .25), (x, y, z + .8)], [r * 1.9, r * 1.35, r * 1.05], 14), m, uv='keep')
    p = V((x, y, z + .7)); H = h * crown; q = p + V((rnd.uniform(-.2, .2), rnd.uniform(-.2, .2), H))
    g.add(tube([tuple(p), tuple(p.lerp(q, .5) + V((rnd.uniform(-.08, .08), rnd.uniform(-.08, .08), 0))), tuple(q)], [r * 1.05, r * .92, r * .8], 14), m, uv='keep')
    k = 4 + seed % 2; a0 = rnd.uniform(0, 6.28)
    for i in range(k):
        a = a0 + i * 6.283 / k + rnd.uniform(-.3, .3); limb(tuple(q), (math.cos(a) * spread, math.sin(a) * spread, 1), h * .26 * rnd.uniform(.85, 1.15), r * .5, 1)
    return [c for c, lv in tips]
def cloud(tips, per=6, s=.32): return [(c[0] + random.gauss(0, s), c[1] + random.gauss(0, s), c[2] + random.gauss(-.05, s * .8)) for c in tips for _ in range(per)]
def leaf_proxy(pts, col='#5a6a2c', size=.2, n=900):
    """Stand-in foliage: shades the bake, is not exported."""
    mat('leafproxy', color=col, rough=.8, two=True); g = Group('proxy', set='proxy')
    for p in random.sample(pts, min(n, len(pts))): g.add(plane(size, size), 'leafproxy', T(*p, rx=random.uniform(0, 3), ry=random.uniform(0, 3), rz=random.uniform(0, 3)))
    g.finish()

def sky(name, dst, size=(2048, 1024)):
    """The sky as the runtime sees it: same orientation as the probe."""
    from PIL import Image
    obs = [o for o in bpy.data.objects if o.type in ('MESH', 'LIGHT') and not o.hide_render]
    p = f'{ROOT}/out/_sky.hdr'; bpy.context.scene.cycles.use_denoising = False; probe(p, (0, 0, 0), 4, size, obs); bpy.context.scene.cycles.use_denoising = True
    im = bpy.data.images.load(p); im.colorspace_settings.name = 'Non-Color'; a = np.empty(size[0] * size[1] * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(size[1], size[0], 4)[..., :3]; bpy.data.images.remove(im)
    return save_lm(a, f'{dst}/{name}_sky.webp', 90)

def run(name, build, dst):
    """python scene.py still|bake [scale]"""
    mode = sys.argv[1] if len(sys.argv) > 1 else 'still'; k = float(sys.argv[2]) if len(sys.argv) > 2 else 1
    reset(); c = build(); log('built', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'), 'faces')
    if mode == 'still':
        pick = [int(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 else range(len(c['cams']))
        for i in pick: still(f'{ROOT}/out/{name}_{i}.jpg', *c['cams'][i], size=(int(960 * k), int(540 * k)), spp=int(24 * k) + 8, exposure=c.get('exposure', 0))
        return
    baked = {}
    for s, (size, spp) in c['lm'].items():
        o = unwrap(st.sets[s]); log('unwrapped', s, len(o.data.polygons)); st.sets[s] = [o]; baked[s] = o
    out = {s: (o, bake(o, int(c['lm'][s][0] * k), c['lm'][s][1])) for s, o in baked.items()}
    ex = dict(c.get('extra') or {})
    if c.get('sky'): ex['skyRange'] = sky(name, dst)
    export(name, dst, out, c['probe'], ex)

def project(name, w, h, build, px=1024, spp=12):
    """Model something in full, facing -Y in (0..w, 0..h), and project it to a colour + normal picture. Returns files for mat()."""
    d = f'{CACHE}/proj'; os.makedirs(d, exist_ok=True); F = {k: f'{d}/{name}_{k}.png' for k in ('diff', 'nor', 'rough')}
    if all(os.path.exists(p) for p in F.values()): build(None); return F
    home = bpy.context.window.scene if bpy.context.window else bpy.context.scene
    keep = set(bpy.data.objects); hid = {o: o.hide_render for o in keep}
    for o in keep: o.hide_render = True
    g = Group('proj_' + name, set='_proj'); build(g); o = g.finish(); st.sets.pop('_proj')
    c = bpy.data.cameras.new('oc'); c.type = 'ORTHO'; c.ortho_scale = max(w, h); co = bpy.data.objects.new('oc', c); co.location = (w / 2, -3, h / 2); co.rotation_euler = (math.pi / 2, 0, 0); bpy.context.collection.objects.link(co)
    sc = bpy.context.scene; sc.camera = co; sc.render.resolution_x = px; sc.render.resolution_y = round(px * h / w); vt = sc.view_settings.view_transform; sc.render.image_settings.file_format = 'PNG'; sc.cycles.samples = spp; den = sc.cycles.use_denoising; sc.cycles.use_denoising = False; ex = sc.view_settings.exposure; sc.view_settings.exposure = 0
    for kind in ('diff', 'nor', 'rough'):
        for m in o.data.materials:
            nt = m.node_tree; out = nt.nodes['Material Output']; em = nt.nodes.get('pe') or nt.nodes.new('ShaderNodeEmission'); em.name = 'pe'; b = nt.nodes['Principled BSDF']
            for l in list(em.inputs[0].links): nt.links.remove(l)
            if kind == 'diff':
                ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .03; ao.samples = 8; ao.inputs[0].default_value = b.inputs['Base Color'].default_value; nt.links.new(ao.outputs[0], em.inputs[0])
            elif kind == 'nor':
                ge = nt.nodes.new('ShaderNodeNewGeometry'); se = nt.nodes.new('ShaderNodeSeparateXYZ'); cb = nt.nodes.new('ShaderNodeCombineXYZ'); nt.links.new(ge.outputs['Normal'], se.inputs[0])
                for i, (j, s) in enumerate(((0, .5), (2, .5), (1, -.5))):
                    ma = nt.nodes.new('ShaderNodeMath'); ma.operation = 'MULTIPLY_ADD'; ma.inputs[1].default_value = s; ma.inputs[2].default_value = .5; nt.links.new(se.outputs[j], ma.inputs[0]); nt.links.new(ma.outputs[0], cb.inputs[i])
                nt.links.new(cb.outputs[0], em.inputs[0])
            else: r = b.inputs['Roughness'].default_value; em.inputs[0].default_value = (r, r, r, 1)
            nt.links.new(em.outputs[0], out.inputs[0])
        sc.view_settings.view_transform = 'Standard' if kind == 'diff' else 'Raw'; sc.render.filepath = F[kind]; bpy.ops.render.render(write_still=True)
    for m in o.data.materials: m.node_tree.links.new(m.node_tree.nodes['Principled BSDF'].outputs[0], m.node_tree.nodes['Material Output'].inputs[0])
    sc.view_settings.view_transform = vt; sc.view_settings.exposure = ex; sc.cycles.use_denoising = den; bpy.data.objects.remove(o); bpy.data.objects.remove(co)
    for o2, v in hid.items(): o2.hide_render = v
    log('projected', name); return F
def card(g, w, h, m, X):
    """A flat w by h picture facing -Y, its corner at the origin, unwrapped to the picture."""
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('u'); f = bm.faces.new([bm.verts.new(p) for p in ((0, 0, 0), (w, 0, 0), (w, 0, h), (0, 0, h))])
    for l, c in zip(f.loops, ((0, 0), (w, 0), (w, h), (0, h))): l[uv].uv = c
    g.add(bm, m, X, uv='keep')
