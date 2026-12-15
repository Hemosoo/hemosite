/**
 * The plane's world: its path, how far along it the plane is for any scroll
 * position, where each set piece stands, and the field of cards, chips and
 * dust it all hangs in. Everything is computed once, from the path.
 */
import * as THREE from "three";
import { CHECKPOINTS, INTRO, N, span } from "../journey";

const WEIGHT = CHECKPOINTS.map((c) => c.weight);

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (t: number) => t * t * (3 - 2 * t);
export const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));

/** Where the card rests as the first screen, and the plane sets off from. */
export const START = new THREE.Vector3(0, 4, 5.2);

/**
 * The path: away into the dark, winding past each set piece in turn, and
 * down onto the final table. CP_AT marks the control point each checkpoint's
 * stretch ends on.
 */
const CP: [number, number, number][] = [
  [0, 4, 5.2],
  [0.5, 4.25, 0.5],
  [1.4, 4.6, -8],
  [3.0, 5.1, -15.5],
  [1.2, 5.5, -23],
  [-2.2, 5.0, -30.5],
  [-3.0, 3.6, -38],
  [-1.2, 4.0, -45.5],
  [1.6, 4.6, -53],
  [3.4, 4.3, -60.5],
  [2.0, 4.7, -68],
  [-0.8, 5.1, -75.5],
  [-2.0, 5.3, -83],
  [-1.6, 4.2, -90],
  [-0.6, 2.4, -95],
  [0.1, 0.9, -98.6],
  [0.25, 0.17, -101.4],
];
const CP_AT = [2, 4, 6, 8, 10, 12, 16];

export const PATH = new THREE.CatmullRomCurve3(
  CP.map((c) => new THREE.Vector3(...c)),
  false,
  "centripetal"
);
PATH.arcLengthDivisions = 4000;

/** The u on the path nearest to a point. */
function nearestU(v: THREE.Vector3) {
  let best = 0;
  let bd = Infinity;
  const q = new THREE.Vector3();
  for (let i = 0; i <= 4000; i++) {
    const u = i / 4000;
    PATH.getPointAt(u, q);
    const d = q.distanceToSquared(v);
    if (d < bd) {
      bd = d;
      best = u;
    }
  }
  return best;
}
/** Where each stretch ends on the path. */
export const STOP = CP_AT.map((i, k) => (k === N - 1 ? 1 : nearestU(new THREE.Vector3(...CP[i]))));

/**
 * The speed through a stretch, in base stretches (a stop's hold is longer
 * the more it has to say): off from a crawl, a fast cruise, slowing into
 * slow motion past the set piece, and a crawl while its panel is up. The
 * crawl is the same at both ends, so the speed never jumps between stretches.
 * The last stretch comes to rest instead: the landing.
 */
function lut(weight: number, last: boolean) {
  const M = 600;
  const crawl = last ? 0 : 0.035 / Math.max(1, weight * 0.8);
  const v = (x: number) => {
    const up = smooth(seg(x, 0.0, 0.16));
    const cruise = 1 - 0.9 * smooth(seg(x, 0.28, 0.52)) - 0.1 * smooth(seg(x, 0.52, 0.66));
    const b = up * Math.max(0, cruise);
    return crawl + (1 - crawl) * b + (last ? 0.0004 : 0);
  };
  const c = new Float32Array(M + 1);
  for (let i = 1; i <= M; i++) c[i] = c[i - 1] + v(((i - 0.5) / M) * weight);
  for (let i = 0; i <= M; i++) c[i] /= c[M];
  return c;
}
const LUTS = WEIGHT.map((w, k) => lut(w, k === N - 1));
const at = (c: Float32Array, t: number) => {
  const x = clamp01(t) * (c.length - 1);
  const i = Math.floor(x);
  return i >= c.length - 1 ? 1 : c[i] + (c[i + 1] - c[i]) * (x - i);
};

/** How far along the path the plane is at scroll p. */
export function planeU(p: number) {
  if (p <= INTRO) return 0;
  let k = N - 1;
  for (let i = 0; i < N; i++) {
    if (p < span(i)[1]) {
      k = i;
      break;
    }
  }
  const [a, b] = span(k);
  const t = clamp01((p - a) / (b - a));
  const u0 = k === 0 ? 0 : STOP[k - 1];
  return u0 + (STOP[k] - u0) * at(LUTS[k], t);
}

/** Where in a stretch the set piece stands, in base stretches: as the plane slows past it. */
export const PASS_X = 0.56;
const UP = new THREE.Vector3(0, 1, 0);

export interface Anchor {
  /** The point on the path the plane passes the piece at. */
  pass: THREE.Vector3;
  /** The path's direction there, and the side the piece stands on. */
  tan: THREE.Vector3;
  side: THREE.Vector3;
  /** The piece's centre. */
  at: THREE.Vector3;
  /** Its yaw, so its front faces the path. */
  yaw: number;
  /** The camera's settled view of it, and where the lens focuses then. */
  cam: THREE.Vector3;
  look: THREE.Vector3;
  focus: THREE.Vector3;
}

/** Per piece: which side, how far off the path, how high; and the camera's offsets. */
const LAYOUT: Record<string, { side: number; off: number; dy: number; d: number; f: number; h: number; ly: number }> = {
  acapella: { side: 1, off: 3.2, dy: -0.4, d: 2.6, f: 3.3, h: 0.7, ly: 0.25 },
  hoop: { side: -1, off: 3.2, dy: -0.4, d: 2.8, f: 3.4, h: 0.8, ly: 0.35 },
  penn: { side: 1, off: 3.3, dy: 0.4, d: 3.3, f: 3.9, h: 0.6, ly: 0.2 },
  amazon: { side: -1, off: 3.1, dy: -0.1, d: 3.6, f: 4.0, h: 1.1, ly: 0.45 },
  poker: { side: 1, off: 0.6, dy: -1.35, d: 2.6, f: 3.4, h: 3.0, ly: 0 },
  earlier: { side: 1, off: 2.9, dy: 0.1, d: 2.6, f: 3.2, h: 0.5, ly: 0.45 },
};

export const ANCHORS: Anchor[] = CHECKPOINTS.map((c, k) => {
  const [a, b] = span(k);
  const u = planeU(a + (b - a) * (PASS_X / WEIGHT[k]));
  const pass = PATH.getPointAt(u);
  const tan = PATH.getTangentAt(u);
  const flat = tan.clone().setY(0).normalize();
  const right = new THREE.Vector3().crossVectors(flat, UP).normalize();
  if (c.piece === "end") {
    // The final table, centred under the landing; the camera behind and above.
    const land = PATH.getPointAt(1);
    const at = new THREE.Vector3(0, 0, land.z + 1.2);
    return {
      pass: land,
      tan: flat,
      side: right,
      at,
      yaw: 0,
      cam: land.clone().addScaledVector(flat, -4.6).add(new THREE.Vector3(1.1, 3.0, 0)),
      look: land.clone().addScaledVector(flat, 0.9).setY(0.5),
      focus: land.clone(),
    };
  }
  const L = LAYOUT[c.piece];
  const side = right.clone().multiplyScalar(L.side);
  const at = pass.clone().addScaledVector(side, L.off).add(new THREE.Vector3(0, L.dy, 0));
  const toPath = pass.clone().sub(at).setY(0).normalize();
  const yaw = Math.atan2(toPath.x, toPath.z);
  const cam = pass.clone().addScaledVector(side, -L.d).addScaledVector(flat, L.f).add(new THREE.Vector3(0, L.h, 0));
  const look = at.clone().add(new THREE.Vector3(0, L.ly, 0)).lerp(pass, 0.18);
  // Amazon's chips come out toward the camera: focus on them, not the tower.
  const focus = c.piece === "amazon" ? at.clone().add(cam.clone().sub(at).setY(0).normalize().multiplyScalar(1.9)).add(new THREE.Vector3(0, 0.9, 0)) : at.clone();
  return { pass, tan: flat, side, at, yaw, cam, look, focus };
});

/** How far through checkpoint k's reaction the scroll is (a0, a1 in base stretches): 0 before, 1 after. */
export function react(k: number, p: number, a0 = 0.34, a1 = 0.68) {
  const [a, b] = span(k);
  const w = (b - a) / WEIGHT[k];
  return seg(p, a + w * a0, a + w * a1);
}

// ── the field ──────────────────────────────────────────────────────────────
export interface Floater {
  pos: THREE.Vector3;
  axis: THREE.Vector3;
  rot: number;
  spin: number;
  drift: THREE.Vector3;
  scale: number;
}

function rng(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/**
 * Cards and chips hanging in the dark all along the path, and dust. Each
 * keeps clear of a tube around the path and of the set pieces; some sit just
 * outside the tube, for the near passes that blur across the lens.
 */
export function buildField(opts: { cards: number; chips: number; dust: number }) {
  const r = rng(20261216);
  const tan = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const around = (u: number, radius: number, angle: number) => {
    const p = PATH.getPointAt(u);
    PATH.getTangentAt(u, tan);
    side.crossVectors(tan, UP).normalize();
    up.crossVectors(side, tan).normalize();
    return p.addScaledVector(side, Math.cos(angle) * radius).addScaledVector(up, Math.sin(angle) * radius);
  };
  const line = new THREE.Line3();
  const near = new THREE.Vector3();
  const moved = new THREE.Vector3();
  /** Where each piece is held: the scroll at which a drifting floater must be out of the way. */
  const holdP = ANCHORS.map((_, k) => {
    const [a, b] = span(k);
    return a + (b - a) * 0.8;
  });
  const clearOfPieces = (f: Floater) =>
    ANCHORS.every((a, k) => {
      moved.copy(f.pos).addScaledVector(f.drift, holdP[k]);
      if (k !== N - 1 && a.at.distanceTo(moved) < 3.6) return false;
      // Nothing between a settled camera and its piece.
      line.set(a.cam, a.at);
      line.closestPointToPoint(moved, true, near);
      return near.distanceTo(moved) > 1.9 && a.cam.distanceTo(moved) > 2.4;
    });
  const floater = (pos: THREE.Vector3, scale: number): Floater => ({
    pos,
    axis: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
    rot: r() * Math.PI * 2,
    spin: (r() - 0.5) * 7,
    drift: new THREE.Vector3(r() - 0.5, (r() - 0.5) * 0.6, r() - 0.5).multiplyScalar(1.6),
    scale,
  });
  const radius = () => (r() < 0.18 ? 0.9 + r() * 0.4 : 1.5 + Math.pow(r(), 1.4) * 5.5);
  const place = (n: number) => {
    const out: Floater[] = [];
    let guard = 0;
    while (out.length < n && guard++ < n * 20) {
      const u = 0.03 + r() * 0.9;
      const v = around(u, radius(), r() * Math.PI * 2);
      if (v.y < 1.0) continue;
      const f = floater(v, 0.8 + r() * 0.6);
      if (clearOfPieces(f)) out.push(f);
    }
    return out;
  };
  const cards = place(opts.cards);
  const chipsAll = place(opts.chips);
  const chips: Floater[][] = [[], [], []];
  chipsAll.forEach((c, i) => chips[i % 3].push(c));
  const dust = new Float32Array(opts.dust * 3);
  for (let i = 0; i < opts.dust; i++) {
    const v = around(r(), Math.pow(r(), 0.7) * 6, r() * Math.PI * 2);
    dust[i * 3] = v.x;
    dust[i * 3 + 1] = v.y;
    dust[i * 3 + 2] = v.z;
  }
  return { cards, chips, dust };
}

/** Things in the film the captions pin to: the three year chips, then the hand. Set by the pieces. */
export const pins: THREE.Object3D[] = [];
