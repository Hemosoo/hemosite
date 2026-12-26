"""settle.py <in.glb> <out.glb>: no two faces of one thing in the same plane.

A box of brick standing in a band of stone ends exactly where the band does, so
the undersides of both lie in one plane and a graphics card can't say which is
in front: they flicker through each other as the thing moves. Where two faces
of a part look the same way in the same plane and overlap, the smaller is set
back a few millimetres into its own solid, corners and all. Surfaces keep their
texture and lightmap coordinates, so nothing has to be baked again.
"""
import json, struct, sys
import numpy as np

BACK, EPS, LEAST = .003, 3e-4, 5e-4  # set back by (m), counts as one plane (m), smallest overlap worth it (m²)
DT = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}


def matrix(n):
    if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
    M = np.eye(4); x, y, z, w = n.get('rotation', (0, 0, 0, 1)); s = np.array(n.get('scale', (1, 1, 1)), float)
    M[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * s
    M[:3, 3] = n.get('translation', (0, 0, 0)); return M


def shared(A, B):
    """Area common to two triangles in the plane, both wound the same way."""
    P = [tuple(p) for p in A]
    for i in range(3):
        (ax, ay), (bx, by) = B[i], B[(i + 1) % 3]; O = []
        side = [(bx - ax) * (q[1] - ay) - (by - ay) * (q[0] - ax) for q in P]
        for j, p in enumerate(P):
            q, a, b = P[(j + 1) % len(P)], side[j], side[(j + 1) % len(P)]
            if a >= 0: O.append(p)
            if a * b < 0: t = a / (a - b); O.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
        P = O
        if not P: return 0.
    return sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(P, P[1:] + P[:1])) / 2


def main(src, dst):
    raw = open(src, 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]; G = json.loads(raw[20:20 + n]); buf = bytearray(raw[28 + n:])

    def view(i):
        a = G['accessors'][i]; v = G['bufferViews'][a['bufferView']]; w = {'SCALAR': 1, 'VEC3': 3}[a['type']]; t = np.dtype(DT[a['componentType']])
        assert v.get('byteStride', t.itemsize * w) == t.itemsize * w, 'interleaved'
        return np.frombuffer(buf, t, a['count'] * w, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, w)

    def solids():
        """Every connected shell: its part, its corners in the world, its triangles."""
        S, seen = [], set()

        def walk(i, M, part):
            nd = G['nodes'][i]; M = M @ matrix(nd)
            for p in G['meshes'][nd['mesh']]['primitives'] if 'mesh' in nd else []:
                at = p['attributes']['POSITION']
                if at in seen: continue
                seen.add(at); v = view(at).astype(float); f = view(p['indices']).reshape(-1, 3).astype(int)
                _, w = np.unique(np.round(v, 5), axis=0, return_inverse=True); w = w.ravel(); up = np.arange(w.max() + 1)
                while True:  # corners joined by a triangle belong together
                    lo = up[w[f]].min(1); nx = up.copy(); np.minimum.at(nx, w[f].ravel(), np.repeat(lo, 3)); nx = nx[nx]
                    if (nx == up).all(): break
                    up = nx
                V, own = v @ M[:3, :3].T + M[:3, 3], up[w[f[:, 0]]]
                for s in np.unique(own): S.append(dict(part=part, at=at, M=M[:3, :3], w=w, f=f[own == s], V=V))
            for c in nd.get('children', []): walk(c, M, part)
        for r in G['scenes'][G.get('scene', 0)]['nodes']: walk(r, np.eye(4), r)
        return S

    for turn in range(6):
        F, moves = [], {}
        S = solids()
        for k, s in enumerate(S):
            P = s['V'][s['f']]; c = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); L = np.linalg.norm(c, axis=1); s['thin'] = np.ptp(P.reshape(-1, 3), axis=0).min()
            for j in np.nonzero(L > 1e-7)[0]: m = c[j] / L[j]; F.append((s['part'], k, m, m @ P[j, 0], P[j], L[j] / 2, s['f'][j]))
        # flat patches: one shell's triangles in one plane
        patch = {}
        for i, (part, k, m, d, *_r) in enumerate(F): patch.setdefault((part, k, *np.round(m * 200).astype(int), round(d / EPS)), []).append(i)
        near = {}
        for key, ix in patch.items(): near.setdefault((key[0], *(np.round(np.array(key[2:5]) / 8).astype(int)), round(key[5] / 8)), []).append(key)
        hit = 0; area = {k: sum(F[i][5] for i in ix) for k, ix in patch.items()}; box = {k: (np.min([F[i][4].min(0) for i in ix], 0), np.max([F[i][4].max(0) for i in ix], 0)) for k, ix in patch.items()}
        for key in patch:
            c = (key[0], *(np.round(np.array(key[2:5]) / 8).astype(int)), round(key[5] / 8)); m, d = F[patch[key][0]][2:4]
            for o in (np.array(np.meshgrid(*[(-1, 0, 1)] * 4)).reshape(4, -1).T):
                for b in near.get((c[0], *(np.array(c[1:]) + o)), []):
                    if b[1] <= key[1] or F[patch[b][0]][2] @ m < .9999: continue
                    if (box[key][0] > box[b][1] + 1e-4).any() or (box[b][0] > box[key][1] + 1e-4).any() or abs(m @ F[patch[b][0]][4][0] - d) > EPS: continue
                    u = np.cross(np.eye(3)[np.argmin(abs(m))], m); u /= np.linalg.norm(u); B = np.array([u, np.cross(m, u)]).T
                    both = 0.; Q = [F[j][4] @ B for j in patch[b]]
                    for i in patch[key]:
                        A = F[i][4] @ B
                        both += sum(shared(A, q) for q in Q if (A.min(0) < q.max(0)).all() and (q.min(0) < A.max(0)).all())
                    if both < LEAST: continue
                    hit += 1; moves.setdefault(min((area[key], -key[1], key), (area[b], -b[1], b))[2], 0)
        print(f'  pass {turn + 1}: {hit} doubled faces, {len(moves)} set back')
        if not moves: break
        push = {}
        for key in moves:
            s = S[key[1]]; m = F[patch[key][0]][2]
            for i in patch[key]:
                for q in s['w'][F[i][6]]: push.setdefault((s['at'], q), (s, []))[1].append(m)
        new = {}
        for (at, q), (s, ms) in push.items():
            N = np.unique(np.round(ms, 4), axis=0); by = np.linalg.lstsq(N, np.full(len(N), -min(BACK, .12 * s['thin'])), rcond=.05)[0]
            new.setdefault(at, view(at).copy())[s['w'] == q] += (np.linalg.inv(s['M']) @ by).astype(np.float32)
        for at, v in new.items():
            a = G['accessors'][at]; o = G['bufferViews'][a['bufferView']].get('byteOffset', 0) + a.get('byteOffset', 0); buf[o:o + v.nbytes] = v.astype(np.float32).tobytes(); a['min'], a['max'] = v.min(0).tolist(), v.max(0).tolist()
    j = json.dumps(G, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    open(dst, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(buf)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(buf), b'BIN\0') + bytes(buf))


main(*sys.argv[1:3])
