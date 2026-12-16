/**
 * Real 3D letters in the site's own display face (Archivo, widest and
 * heaviest), with no font files beyond the webfont the page already loads.
 *
 * Each glyph is drawn large on a canvas, its outline traced (marching
 * squares, then simplified), and the outline extruded into solid letters.
 * The same mask is kept for sampling: the particles that a title breaks into,
 * and the ones that gather into the next, are scattered over its glyphs.
 */
import * as THREE from "three";

const PX = 220;
const CELL = 2;
const FONT = '"Archivo Variable", "Schibsted Grotesk Variable", system-ui, sans-serif';

export interface Glyph {
  /** Extruded geometry, centred on x, baseline at y = 0, cap height 1, depth along z (centred). */
  geo: THREE.ExtrudeGeometry;
  /** Advance width at cap height 1. */
  advance: number;
  /** Filled points of the glyph's face, at cap height 1, centred on x. */
  pts: Float32Array;
}

const cache = new Map<string, Glyph>();

function setFont(x: CanvasRenderingContext2D) {
  x.font = `900 expanded ${PX}px ${FONT}`;
  const anyx = x as CanvasRenderingContext2D & { fontStretch?: string };
  if ("fontStretch" in anyx) anyx.fontStretch = "expanded";
}

type P = [number, number];

/** Marching squares over a binary mask: closed loops of the boundary. */
function trace(mask: Uint8Array, w: number, h: number): P[][] {
  const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < w && y < h ? mask[y * w + x] : 0);
  // Segments between edge midpoints, keyed by their endpoints.
  const next = new Map<string, P>();
  const key = (p: P) => `${p[0]},${p[1]}`;
  const add = (a: P, b: P) => next.set(key(a), b);
  for (let y = -1; y < h; y++) {
    for (let x = -1; x < w; x++) {
      const tl = at(x, y);
      const tr = at(x + 1, y);
      const br = at(x + 1, y + 1);
      const bl = at(x, y + 1);
      const c = (tl << 3) | (tr << 2) | (br << 1) | bl;
      if (c === 0 || c === 15) continue;
      const T: P = [x + 0.5, y];
      const R: P = [x + 1, y + 0.5];
      const B: P = [x + 0.5, y + 1];
      const L: P = [x, y + 0.5];
      // Oriented so the filled side is always on the same hand.
      switch (c) {
        case 1: add(L, B); break;
        case 2: add(B, R); break;
        case 3: add(L, R); break;
        case 4: add(R, T); break;
        case 5: add(L, T); add(R, B); break;
        case 6: add(B, T); break;
        case 7: add(L, T); break;
        case 8: add(T, L); break;
        case 9: add(T, B); break;
        case 10: add(T, R); add(B, L); break;
        case 11: add(T, R); break;
        case 12: add(R, L); break;
        case 13: add(R, B); break;
        case 14: add(B, L); break;
      }
    }
  }
  const loops: P[][] = [];
  const seen = new Set<string>();
  for (const [k0, first] of next) {
    if (seen.has(k0)) continue;
    const start = k0.split(",").map(Number) as P;
    const loop: P[] = [start];
    seen.add(k0);
    let cur = first;
    let guard = 0;
    while (guard++ < 200000) {
      const k = key(cur);
      if (k === k0) break;
      if (seen.has(k)) break;
      seen.add(k);
      loop.push(cur);
      const n = next.get(k);
      if (!n) break;
      cur = n;
    }
    if (loop.length > 6) loops.push(loop);
  }
  return loops;
}

/** Ramer–Douglas–Peucker on a closed loop. */
function simplify(loop: P[], eps: number): P[] {
  const rdp = (pts: P[]): P[] => {
    if (pts.length < 3) return pts;
    const [ax, ay] = pts[0];
    const [bx, by] = pts[pts.length - 1];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    let best = -1;
    let bi = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / len;
      if (d > best) {
        best = d;
        bi = i;
      }
    }
    if (best <= eps) return [pts[0], pts[pts.length - 1]];
    const l = rdp(pts.slice(0, bi + 1));
    const r = rdp(pts.slice(bi));
    return l.slice(0, -1).concat(r);
  };
  // Split the loop at its farthest pair so RDP has two open runs.
  const half = Math.floor(loop.length / 2);
  const a = rdp(loop.slice(0, half + 1));
  const b = rdp(loop.slice(half).concat([loop[0]]));
  return a.slice(0, -1).concat(b.slice(0, -1));
}

const area = (l: P[]) => {
  let s = 0;
  for (let i = 0; i < l.length; i++) {
    const [x1, y1] = l[i];
    const [x2, y2] = l[(i + 1) % l.length];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
};
const inside = (pt: P, l: P[]) => {
  let c = false;
  for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
    const [xi, yi] = l[i];
    const [xj, yj] = l[j];
    if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};

export function glyph(ch: string, depth = 0.32): Glyph {
  const id = `${ch}|${depth}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const W = Math.round(PX * 1.7);
  const H = Math.round(PX * 1.3);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  setFont(x);
  x.fillStyle = "#fff";
  x.textBaseline = "alphabetic";
  x.textAlign = "left";
  const m = x.measureText(ch);
  const base = Math.round(H * 0.86);
  const left = Math.round((W - m.width) / 2);
  x.fillText(ch, left, base);
  // Cap height, from the font's own metrics where it has them.
  const capPx = m.actualBoundingBoxAscent > 0 && /[A-Z]/.test(ch) ? m.actualBoundingBoxAscent : PX * 0.72;
  const scale = 1 / (ch === " " ? PX * 0.72 : Math.max(1, capPxFor(x, capPx)));
  const advance = m.width * scale;

  const gw = Math.ceil(W / CELL);
  const gh = Math.ceil(H / CELL);
  const data = x.getImageData(0, 0, W, H).data;
  const mask = new Uint8Array(gw * gh);
  const filled: number[] = [];
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      const px = Math.min(W - 1, gx * CELL + 1);
      const py = Math.min(H - 1, gy * CELL + 1);
      const v = data[(py * W + px) * 4 + 3] > 127 ? 1 : 0;
      mask[gy * gw + gx] = v;
      if (v) filled.push(gx, gy);
    }
  }
  // Grid units → glyph units: x centred on the advance, y up from the baseline.
  const cx = (left + m.width / 2) / CELL;
  const toG = ([gx, gy]: P): THREE.Vector2 => new THREE.Vector2((gx - cx) * CELL * scale, (base / CELL - gy) * CELL * scale);

  const loops = trace(mask, gw, gh)
    .map((l) => simplify(l, 0.7))
    .filter((l) => l.length >= 3 && Math.abs(area(l)) > 4);
  // A loop is a hole if an odd number of others contain it.
  const depthOf = loops.map((l, i) => loops.reduce((n, o, j) => (j !== i && inside(l[0], o) ? n + 1 : n), 0));
  const shapes: THREE.Shape[] = [];
  const outers: { loop: P[]; shape: THREE.Shape }[] = [];
  loops.forEach((l, i) => {
    if (depthOf[i] % 2 !== 0) return;
    let pts = l.map(toG);
    if (THREE.ShapeUtils.isClockWise(pts)) pts = pts.reverse();
    const sh = new THREE.Shape(pts);
    shapes.push(sh);
    outers.push({ loop: l, shape: sh });
  });
  loops.forEach((l, i) => {
    if (depthOf[i] % 2 === 0) return;
    // The smallest outer that holds it.
    let best: { loop: P[]; shape: THREE.Shape } | null = null;
    let bestA = Infinity;
    for (const o of outers) {
      const a = Math.abs(area(o.loop));
      if (a < bestA && inside(l[0], o.loop)) {
        best = o;
        bestA = a;
      }
    }
    if (!best) return;
    let pts = l.map(toG);
    if (!THREE.ShapeUtils.isClockWise(pts)) pts = pts.reverse();
    best.shape.holes.push(new THREE.Path(pts));
  });
  const geo = new THREE.ExtrudeGeometry(shapes, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.022,
    bevelSegments: 2,
    curveSegments: 1,
    steps: 1,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();

  // Face points for the particles, a few thousand at most.
  const stride = Math.max(1, Math.floor(filled.length / 2 / 1600));
  const pts: number[] = [];
  for (let i = 0; i < filled.length; i += 2 * stride) {
    const v = toG([filled[i] + 0.5, filled[i + 1] + 0.5]);
    pts.push(v.x, v.y);
  }
  const g: Glyph = { geo, advance, pts: new Float32Array(pts) };
  cache.set(id, g);
  return g;
}

/** Cap height in px: the height of "H", the same for every letter of a word. */
let capCache = 0;
function capPxFor(x: CanvasRenderingContext2D, fallback: number) {
  if (capCache) return capCache;
  const m = x.measureText("H");
  capCache = m.actualBoundingBoxAscent > 0 ? m.actualBoundingBoxAscent : fallback;
  return capCache;
}

/** Letters of a line, laid out at cap height 1: each glyph and its centre x. */
export function layout(text: string, tracking = 0.06) {
  const out: { ch: string; g: Glyph | null; x: number }[] = [];
  let pen = 0;
  for (const ch of text) {
    if (ch === " ") {
      pen += 0.42;
      continue;
    }
    const g = glyph(ch);
    out.push({ ch, g, x: pen + g.advance / 2 });
    pen += g.advance + tracking;
  }
  const width = pen - tracking;
  out.forEach((o) => (o.x -= width / 2));
  return { letters: out, width };
}
