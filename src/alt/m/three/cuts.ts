/**
 * The card and the three cuts through it, as plain geometry.
 *
 * The card is a rounded rectangle in its own XY plane (front toward +Z), the
 * size of a playing card, 2.5 x 3.5. Three straight cuts partition it into
 * convex pieces. Each piece remembers which side of every cut it lies on, so
 * it knows which way to slide when that cut opens.
 */
import * as THREE from "three";

export const W = 2.5;
export const H = 3.5;
/** The printed face's corner radius (textures.ts rounds at 54/1000 of the width). */
const R = 0.135;
/** Card stock: the faces sit this far apart, so a turning piece shows an edge. */
export const T = 0.016;

export type V2 = [number, number];

export interface Cut {
  /** Where the blade enters the card, and where it leaves it. */
  from: V2;
  to: V2;
  /** Along the cut, in the direction the blade travels. */
  d: V2;
  /** Across the cut: the "+" side. */
  n: V2;
  /** The figure's anchor, on the cut. */
  anchor: V2;
}

const sub = (a: V2, b: V2): V2 => [a[0] - b[0], a[1] - b[1]];
const norm = (a: V2): V2 => {
  const l = Math.hypot(a[0], a[1]) || 1;
  return [a[0] / l, a[1] / l];
};
const cross = (a: V2, b: V2) => a[0] * b[1] - a[1] * b[0];

/** A line through two points (it runs past the card both ways). */
function cut(start: V2, end: V2, anchorX: number): Cut {
  const d = norm(sub(end, start));
  const n: V2 = [-d[1], d[0]];
  // The anchor: the point on the line with this x.
  const t = (anchorX - start[0]) / (end[0] - start[0]);
  const anchor: V2 = [anchorX, start[1] + (end[1] - start[1]) * t];
  return { from: start, to: end, d, n, anchor };
}

/**
 * The three strikes, in order. Kept below the face: the first two cross on
 * the chest in an X, the third runs level between the photograph and the
 * printed name.
 */
export const CUTS: Cut[] = [
  // Falling, from the upper right to the lower left.
  cut([1.25, 0.55], [-1.25, -0.65], 0.95),
  // Rising, from the lower right to the upper left.
  cut([1.25, -1.0], [-1.25, 0.45], -0.95),
  // Level, left to right.
  cut([-1.25, -1.1], [1.25, -1.02], 0.05),
];

/** Signed side of a point relative to a cut: > 0 on the "+" (n) side. */
export const side = (c: Cut, p: V2) => cross(c.d, sub(p, c.from));

/** The card's outline: a rounded rectangle, counter-clockwise. */
function outline(): V2[] {
  const pts: V2[] = [];
  const corners: [number, number, number][] = [
    [W / 2 - R, -H / 2 + R, -Math.PI / 2],
    [W / 2 - R, H / 2 - R, 0],
    [-W / 2 + R, H / 2 - R, Math.PI / 2],
    [-W / 2 + R, -H / 2 + R, Math.PI],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= 6; i++) {
      const a = a0 + (i / 6) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R]);
    }
  }
  return pts;
}

/** Keep the part of a convex polygon on one side of a cut (Sutherland–Hodgman). */
function clip(poly: V2[], c: Cut, keep: 1 | -1): V2[] {
  const out: V2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const sa = side(c, a) * keep;
    const sb = side(c, b) * keep;
    if (sa >= 0) out.push(a);
    if (sa * sb < 0) {
      const t = sa / (sa - sb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

const area = (p: V2[]) => {
  let s = 0;
  for (let i = 0; i < p.length; i++) s += cross(p[i], p[(i + 1) % p.length]);
  return s / 2;
};

export interface Piece {
  points: V2[];
  centroid: V2;
  /** +1 / -1 for each cut. */
  signs: number[];
  /** A fixed random axis and amount for its slow turn once it's free. */
  spin: [number, number, number];
  spinAmount: number;
}

/** Seeded random, so every load breaks the card the same way. */
export function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function pieces(): Piece[] {
  let polys: V2[][] = [outline()];
  for (const c of CUTS) {
    const next: V2[][] = [];
    for (const p of polys) {
      for (const k of [1, -1] as const) {
        const q = clip(p, c, k);
        if (q.length >= 3 && Math.abs(area(q)) > 0.004) next.push(q);
      }
    }
    polys = next;
  }
  const r = rng(7);
  return polys.map((points) => {
    let cx = 0;
    let cy = 0;
    for (const [x, y] of points) {
      cx += x;
      cy += y;
    }
    const centroid: V2 = [cx / points.length, cy / points.length];
    const spin: [number, number, number] = [r() - 0.5, r() - 0.5, (r() - 0.5) * 0.6];
    const l = Math.hypot(...spin) || 1;
    return {
      points,
      centroid,
      signs: CUTS.map((c) => (side(c, centroid) > 0 ? 1 : -1)),
      spin: [spin[0] / l, spin[1] / l, spin[2] / l],
      spinAmount: 0.35 + r() * 0.5,
    };
  });
}

/** Where a cut's line enters and leaves the card's rectangle. */
export function segment(c: Cut): [V2, V2] {
  const ts: number[] = [];
  const [px, py] = c.from;
  const [dx, dy] = c.d;
  for (const [x0, axis] of [
    [-W / 2, 0],
    [W / 2, 0],
    [-H / 2, 1],
    [H / 2, 1],
  ] as const) {
    const den = axis === 0 ? dx : dy;
    if (Math.abs(den) < 1e-9) continue;
    const t = (x0 - (axis === 0 ? px : py)) / den;
    const x = px + dx * t;
    const y = py + dy * t;
    if (Math.abs(x) <= W / 2 + 1e-6 && Math.abs(y) <= H / 2 + 1e-6) ts.push(t);
  }
  ts.sort((a, b) => a - b);
  const a = ts[0] ?? 0;
  const b = ts[ts.length - 1] ?? 1;
  return [
    [px + dx * a, py + dy * a],
    [px + dx * b, py + dy * b],
  ];
}

/**
 * A piece as solid card stock: the printed face, the back, and the edge
 * between them. Positions are relative to the piece's centroid; UVs come
 * from card space, so the print stays continuous across every cut.
 * Groups: 0 face, 1 back, 2 edge.
 */
export function pieceGeometry(p: Piece): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const nrm: number[] = [];
  const [cx, cy] = p.centroid;
  const pts = area(p.points) < 0 ? [...p.points].reverse() : p.points;
  const N = pts.length;
  const z = T / 2;
  const push = (x: number, y: number, zz: number, u: number, v: number, nx: number, ny: number, nz: number) => {
    pos.push(x - cx, y - cy, zz);
    uv.push(u, v);
    nrm.push(nx, ny, nz);
  };
  const g = new THREE.BufferGeometry();
  // Face: a fan, counter-clockwise seen from +Z.
  for (let i = 1; i < N - 1; i++) {
    for (const q of [pts[0], pts[i], pts[i + 1]]) push(q[0], q[1], z, q[0] / W + 0.5, q[1] / H + 0.5, 0, 0, 1);
  }
  const faceCount = (N - 2) * 3;
  // Back: the same fan, reversed, seen from -Z; the print mirrored so it reads from behind.
  for (let i = 1; i < N - 1; i++) {
    for (const q of [pts[0], pts[i + 1], pts[i]]) push(q[0], q[1], -z, 0.5 - q[0] / W, q[1] / H + 0.5, 0, 0, -1);
  }
  // Edge: a quad per side.
  for (let i = 0; i < N; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % N];
    const ex = b[0] - a[0];
    const ey = b[1] - a[1];
    const l = Math.hypot(ex, ey) || 1;
    const nx = ey / l;
    const ny = -ex / l;
    const quad: [V2, number][] = [
      [a, -z],
      [b, -z],
      [b, z],
      [a, -z],
      [b, z],
      [a, z],
    ];
    for (const [q, zz] of quad) push(q[0], q[1], zz, 0, 0, nx, ny, 0);
  }
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.addGroup(0, faceCount, 0);
  g.addGroup(faceCount, faceCount, 1);
  g.addGroup(faceCount * 2, N * 6, 2);
  return g;
}
