/**
 * A real cut: a mesh divided by a plane into two closed meshes, with every
 * attribute carried across the cut and the new faces filled in, holes and
 * all. The caps are a second material group; their uv is metres on the plane.
 */
import * as THREE from "three";

interface Side {
  data: number[][];
  index: number[];
  map: Map<number, number>;
}
const key = (x: number, y: number, z: number, q: number) => `${Math.round(x / q)},${Math.round(y / q)},${Math.round(z / q)}`;

export interface Halves {
  /** On the plane's normal side, and on the other; null where nothing is left. */
  over: THREE.BufferGeometry | null;
  under: THREE.BufferGeometry | null;
}
/** Read any attribute, however it's packed, as plain floats. */
function flat(g: THREE.BufferGeometry, name: string) {
  const a = g.attributes[name], n = a.itemSize, o = new Float32Array(a.count * n);
  for (let i = 0; i < a.count; i++) for (let j = 0; j < n; j++) o[i * n + j] = a.getComponent(i, j);
  return { o, n };
}
export function slice(g: THREE.BufferGeometry, plane: THREE.Plane, opts: { cap?: boolean; weld?: number } = {}): Halves {
  const names = ["position", ...Object.keys(g.attributes).filter((k) => k !== "position")];
  const src = names.map((k) => flat(g, k)), P = src[0].o, count = P.length / 3;
  const ix = g.index, tris = ix ? ix.count : count, get = (i: number) => (ix ? ix.getX(i) : i);
  const d = new Float32Array(count), n = plane.normal;
  for (let i = 0; i < count; i++) {
    const v = P[i * 3] * n.x + P[i * 3 + 1] * n.y + P[i * 3 + 2] * n.z + plane.constant;
    d[i] = Math.abs(v) < 1e-6 ? 1e-6 : v;
  }
  // groups survive: the caps from an earlier cut stay caps
  const groups = g.groups.length ? g.groups : [{ start: 0, count: tris, materialIndex: 0 }];
  const mk = (): Side[] => [0, 1].map(() => ({ data: names.map(() => []), index: [], map: new Map() }));
  const S = [mk(), mk()];
  const put = (s: Side, i: number) => {
    let k = s.map.get(i);
    if (k === undefined) {
      k = s.data[0].length / 3;
      src.forEach((a, j) => { for (let c = 0; c < a.n; c++) s.data[j].push(a.o[i * a.n + c]); });
      s.map.set(i, k);
    }
    return k;
  };
  const mix = (s: Side, i: number, j: number, t: number) => {
    const k = s.data[0].length / 3;
    src.forEach((a, m) => { for (let c = 0; c < a.n; c++) s.data[m].push(a.o[i * a.n + c] * (1 - t) + a.o[j * a.n + c] * t); });
    return k;
  };
  const seg: number[][] = [];
  for (const gr of groups) {
    const m = Math.min(1, gr.materialIndex ?? 0);
    for (let q = gr.start; q < gr.start + gr.count && q < tris; q += 3) {
      const v = [get(q), get(q + 1), get(q + 2)], up = v.map((i) => d[i] > 0);
      const c = +up[0] + +up[1] + +up[2];
      if (c === 3 || c === 0) {
        const s = S[c ? 0 : 1][m];
        s.index.push(put(s, v[0]), put(s, v[1]), put(s, v[2]));
        continue;
      }
      // one corner alone on its side
      const lone = up.findIndex((u) => u === (c === 1)), a = v[lone], b = v[(lone + 1) % 3], e = v[(lone + 2) % 3];
      const tb = d[a] / (d[a] - d[b]), te = d[a] / (d[a] - d[e]);
      const s1 = S[c === 1 ? 0 : 1][m], s2 = S[c === 1 ? 1 : 0][m];
      const b1 = mix(s1, a, b, tb), e1 = mix(s1, a, e, te);
      s1.index.push(put(s1, a), b1, e1);
      const b2 = mix(s2, a, b, tb), e2 = mix(s2, a, e, te), B = put(s2, b), E = put(s2, e);
      s2.index.push(b2, B, E, b2, E, e2);
      const l = (k: number) => s1.data[0].slice(k * 3, k * 3 + 3), pb = l(b1), pe = l(e1);
      // wound so that the solid is on the left, seen from the upper side
      seg.push(c === 1 ? [...pb, ...pe] : [...pe, ...pb]);
    }
  }
  if (opts.cap !== false && seg.length) cap(seg, plane, S, names, src.map((a) => a.n), opts.weld ?? 1e-5);
  const build = (two: Side[]) => {
    if (!two[0].index.length && !two[1].index.length) return null;
    const o = new THREE.BufferGeometry(), off = two[0].data[0].length / 3;
    names.forEach((k, j) => o.setAttribute(k, new THREE.BufferAttribute(new Float32Array([...two[0].data[j], ...two[1].data[j]]), src[j].n)));
    const idx = new Uint32Array(two[0].index.length + two[1].index.length);
    idx.set(two[0].index);
    two[1].index.forEach((i, k) => (idx[two[0].index.length + k] = i + off));
    o.setIndex(new THREE.BufferAttribute(idx, 1));
    o.addGroup(0, two[0].index.length, 0);
    if (two[1].index.length) o.addGroup(two[0].index.length, two[1].index.length, 1);
    o.computeBoundingBox();
    o.computeBoundingSphere();
    return o;
  };
  return { over: build(S[0]), under: build(S[1]) };
}
const U = new THREE.Vector3(), W = new THREE.Vector3();
/** Two axes across a plane; the same plane always gives the same pair. */
export function axes(n: THREE.Vector3) {
  U.set(0, 1, 0);
  if (Math.abs(n.y) > 0.9) U.set(1, 0, 0);
  W.crossVectors(n, U).normalize();
  U.crossVectors(W, n).normalize();
  return [U.clone(), W.clone()] as const;
}
function cap(seg: number[][], plane: THREE.Plane, S: Side[][], names: string[], sizes: number[], weld: number) {
  const [u, w] = axes(plane.normal), from = new Map<string, number[][]>();
  const uniq = seg.filter((s) => Math.hypot(s[0] - s[3], s[1] - s[4], s[2] - s[5]) > weld * 0.5);
  for (const s of uniq) {
    const k = key(s[0], s[1], s[2], weld);
    const l = from.get(k);
    if (l) l.push(s);
    else from.set(k, [s]);
  }
  const loops: THREE.Vector3[][] = [], used = new Set<number[]>();
  for (const s of uniq) {
    if (used.has(s)) continue;
    const loop: THREE.Vector3[] = [];
    let cur: number[] | undefined = s;
    while (cur && !used.has(cur)) {
      used.add(cur);
      loop.push(new THREE.Vector3(cur[0], cur[1], cur[2]));
      const near: number[][] = [];
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) near.push(...(from.get(`${Math.round(cur[3] / weld) + a},${Math.round(cur[4] / weld) + b},${Math.round(cur[5] / weld) + c}`) ?? []));
      cur = near.find((x) => !used.has(x));
    }
    if (loop.length > 2) loops.push(loop);
  }
  const flat2 = loops.map((l) => {
    const p = l.map((v) => new THREE.Vector2(v.dot(u), v.dot(w)));
    // straight runs need only their ends
    const keep: number[] = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[(i + p.length - 1) % p.length], b = p[i], c = p[(i + 1) % p.length];
      if (Math.abs((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)) > 1e-11) keep.push(i);
    }
    return { p: keep.map((i) => p[i]), v: keep.map((i) => l[i]), area: 0 };
  }).filter((l) => l.p.length > 2);
  flat2.forEach((l) => (l.area = THREE.ShapeUtils.area(l.p)));
  // which way the outlines run depends on the pair of axes; the largest loop is an outline
  flat2.sort((a, b) => Math.abs(b.area) - Math.abs(a.area));
  const inside = (q: THREE.Vector2, P: THREE.Vector2[]) => {
    let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i].y > q.y !== P[j].y > q.y && q.x < ((P[j].x - P[i].x) * (q.y - P[i].y)) / (P[j].y - P[i].y) + P[i].x) c = !c;
    return c;
  };
  const depth = flat2.map((l, i) => flat2.filter((m, j) => j < i && inside(l.p[0], m.p)).length);
  const pi = names.indexOf("position"), ni = names.indexOf("normal"), ui = names.indexOf("uv"), ci = names.indexOf("color");
  flat2.forEach((l, i) => {
    if (depth[i] % 2) return;
    const holes = flat2.filter((m, j) => j > i && depth[j] === depth[i] + 1 && inside(m.p[0], l.p));
    const all = [l, ...holes], pts = all.flatMap((h) => h.v), pp = all.flatMap((h) => h.p);
    const face = THREE.ShapeUtils.triangulateShape(l.p, holes.map((h) => h.p));
    for (const side of [0, 1]) {
      const s = S[side][1], base = s.data[0].length / 3, sg = side ? 1 : -1;
      pts.forEach((v, k) => names.forEach((_, j) => {
        const N = sizes[j];
        if (j === pi) s.data[j].push(v.x, v.y, v.z);
        else if (j === ni) s.data[j].push(plane.normal.x * sg, plane.normal.y * sg, plane.normal.z * sg);
        else if (j === ui) s.data[j].push(pp[k].x, pp[k].y);
        else for (let c = 0; c < N; c++) s.data[j].push(j === ci ? 1 : 0);
      }));
      for (const [a, b, c] of face) {
        const A = pts[a], B = pts[b], C = pts[c];
        const nx = U.subVectors(B, A).cross(W.subVectors(C, A)).dot(plane.normal) * sg;
        if (nx > 0) s.index.push(base + a, base + b, base + c);
        else s.index.push(base + a, base + c, base + b);
      }
    }
  });
}
/** Cut again and again: each plane divides every piece so far. */
export function dice(g: THREE.BufferGeometry, planes: THREE.Plane[], opts?: { weld?: number }) {
  let parts: { g: THREE.BufferGeometry; side: number[] }[] = [{ g, side: [] }];
  for (const p of planes) {
    parts = parts.flatMap(({ g: h, side }) => {
      const r = slice(h, p, opts);
      return [...(r.over ? [{ g: r.over, side: [...side, 1] }] : []), ...(r.under ? [{ g: r.under, side: [...side, -1] }] : [])];
    });
  }
  return parts;
}
/** A geometry with its attributes as plain floats, moved by m: packed meshes can't be moved in place. */
export function plain(g: THREE.BufferGeometry, m?: THREE.Matrix4) {
  const o = new THREE.BufferGeometry();
  for (const n of Object.keys(g.attributes)) {
    const a = g.attributes[n], out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) out[i * a.itemSize + j] = a.getComponent(i, j);
    o.setAttribute(n, new THREE.BufferAttribute(out, a.itemSize));
  }
  o.setIndex(g.index);
  if (m) o.applyMatrix4(m);
  return o;
}
