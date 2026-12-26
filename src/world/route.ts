/**
 * The camera's whole route, as one line.
 *
 * The world sits on a workbench inside one of its own buildings, at 1:24. So a
 * point can be named in either of two frames: 0, the world we start in, and 1,
 * the model on its bench, which is the same world again. Every key is turned
 * into frame 0 before the line is drawn through them, so the dive onto the
 * bench is an ordinary stretch of the route. When the eye is near enough to
 * the model the world is simply renamed: what was the model is now the
 * world, and the workshop around it is the sky.
 */
import * as THREE from "three";
import { mmToFov } from "../stage/shot";

export const K = 24;
/** Where the model's origin stands, z up: the middle of the bench, and the middle of the slab. */
const C = [3, 17, 1.336], O = [-3, 0, 0];
export const toBench = (p: readonly number[]) => p.map((v, i) => C[i] + (v - O[i]) / K);

interface Key {
  t: number;
  pos: number[];
  at: number[];
  mm?: number;
  roll?: number;
  /** Focus distance in the key's own frame (0: on `at`), and how shallow. */
  focus?: number;
  ap?: number;
  rest?: true;
  /** Frame the key is named in. */
  f?: 1;
}
/** Metres, z up. */
const KEYS: Key[] = [
  // the opening: the face on the block, then back to give the sword room
  { t: -7, pos: [-54.55, -26.98, 1.5], at: [-53.2, -26.35, 1.52], mm: 34, ap: 0.3, focus: 1.05 },
  { t: -5.3, pos: [-55.7, -27.55, 1.35], at: [-53.2, -26.35, 1.3], mm: 30, ap: 0.2 },
  { t: -4.4, pos: [-56.9, -27.75, 0.95], at: [-53.2, -26.35, 1.12], mm: 26, ap: 0.12, roll: 0.05 },
  { t: -3.7, pos: [-57.2, -27.7, 0.62], at: [-53.2, -26.35, 1.1], mm: 24, ap: 0.1, roll: 0.03 },
  { t: -2.5, pos: [-56.6, -28.0, 0.5], at: [-53.2, -26.4, 1.3], mm: 26, ap: 0.1, roll: -0.03 },
  { t: -1.2, pos: [-55.4, -27.9, 1.05], at: [-53.1, -26.35, 1.25], mm: 32, ap: 0.16 },
  { t: 0, pos: [-57.2, -28.7, 0.8], at: [-49.05, -17.3, 3.75], mm: 24, ap: 0.1, focus: 4.8, rest: true },
  { t: 1.3, pos: [-56.0, -28.0, 0.7], at: [-51.4, -25.2, 1.95], mm: 23, ap: 0.08, roll: 0.06, focus: 3.6 },
  { t: 1.9, pos: [-55.7, -27.0, 0.72], at: [-50.6, -24.9, 1.95], mm: 22, ap: 0.08, roll: -0.05, focus: 3.4 },
  { t: 3.1, pos: [-51.4, -24.6, 1.45], at: [-36.5, -12.2, 6.8], mm: 24, ap: 0.08, focus: 9 },
  { t: 5, pos: [-46.6, -27.2, 1.4], at: [-32.4, -11.5, 6.2], mm: 24, ap: 0.06, focus: 11, rest: true },
  { t: 7.2, pos: [-33.5, -25.2, 1.9], at: [-24.5, -23.8, 0.3], mm: 26, ap: 0.12 },
  { t: 8.6, pos: [-25.6, -24.5, 1.6], at: [-23.9, -23.4, -2.6], mm: 25, ap: 0.12 },
  { t: 9.6, pos: [-24.0, -24.1, -2.4], at: [-23.9, -17, -4.3], mm: 23, ap: 0.12 },
  { t: 10.6, pos: [-24.0, -18, -3.75], at: [-23.7, -4, -3.7], mm: 22, ap: 0.12 },
  { t: 11.6, pos: [-24.0, -7.2, -3.95], at: [-23.95, 2, -3.95], mm: 22, ap: 0.12, focus: 5.6 },
  { t: 12.5, pos: [-23.9, 3, -3.75], at: [-23.9, 13, -3.2], mm: 22, ap: 0.12 },
  { t: 13.4, pos: [-24.0, 11.2, -2.9], at: [-24.2, 13.2, 1.6], mm: 22, ap: 0.12 },
  { t: 14.4, pos: [-24.4, 11.5, 1.6], at: [-28.5, 18.6, 3.2], mm: 22, ap: 0.1 },
  { t: 16, pos: [-20.6, 9.4, 3.3], at: [-32.6, 15.2, 2.5], mm: 22, ap: 0.05, rest: true },
  { t: 18.2, pos: [-27.0, 4.6, 5.2], at: [-28.6, 17, 5.6], mm: 23, ap: 0.05 },
  { t: 20.5, pos: [-37.6, 8.2, 7.35], at: [-28.6, 17.6, 7.5], mm: 22, ap: 0.05, rest: true },
  { t: 22.8, pos: [-31.6, 4.4, 11.2], at: [-29.4, 17, 11.2], mm: 23, ap: 0.05 },
  { t: 25, pos: [-20.2, 9.0, 13.7], at: [-30.8, 15.6, 13.1], mm: 23, ap: 0.05, rest: true },
  { t: 26.8, pos: [-20.8, 12.9, 13.2], at: [-16.6, 14.1, 12.5], mm: 25, ap: 0.14 },
  { t: 28, pos: [-16.4, 14, 12.95], at: [-9, 14, 8.9], mm: 23, ap: 0.12 },
  { t: 30, pos: [-6.6, 14, 6.74], at: [1.5, 15.6, 2.7], mm: 23, ap: 0.12 },
  { t: 32, pos: [0.6, 11.4, 4.7], at: [3, 17.0, 1.7], mm: 24, ap: 0.1 },
  { t: 34.5, pos: [4.9, 10.75, 3.7], at: [1.15, 17.0, 1.62], mm: 24, ap: 0.12, rest: true },
  { t: 37.4, pos: [8.6, 17.4, 3.5], at: [3.4, 17.4, 1.7], mm: 24, ap: 0.2 },
  { t: 39.6, pos: [150, 96, 32], at: [28, 34, 6], mm: 26, ap: 0.2, f: 1 },
  { t: 40.3, pos: [118, 86, 13], at: [44, 41, 22], mm: 22, ap: 0.12, f: 1 },
  { t: 40.5, pos: [111, 84.5, 12], at: [42, 40.5, 18], mm: 22, ap: 0.12, f: 1 },
  { t: 41.4, pos: [58, 76, 10], at: [31, 34, 5], mm: 27, ap: 0.12, f: 1 },
  { t: 43, pos: [31.6, 50, 2.7], at: [31, 34, 3.9], mm: 24, ap: 0.06, f: 1 },
  { t: 44.4, pos: [31, 38.4, 2.3], at: [31, 24, 3.4], mm: 24, ap: 0.06, f: 1 },
  { t: 45.6, pos: [31, 31, 3.3], at: [31, 14, 3.8], mm: 24, ap: 0.06, f: 1 },
  { t: 47, pos: [29.1, 25.2, 4.0], at: [32.3, 10, 4.0], mm: 23, ap: 0.05, f: 1, rest: true },
  { t: 49.4, pos: [31.0, 17.2, 3.0], at: [30.9, 6, 3.3], mm: 24, ap: 0.12, f: 1 },
  { t: 51, pos: [31.2, 10.0, 2.7], at: [30.9, -6, 3.0], mm: 24, ap: 0.12, focus: 5, f: 1 },
  { t: 54.5, pos: [34.1, -11.9, 1.75], at: [29.6, -20.4, 3.95], mm: 23, ap: 0.06, f: 1, rest: true },
  { t: 57.2, pos: [31.3, -18.6, 6.6], at: [31, -20.42, 3.6], mm: 24, ap: 0.2, f: 1 },
  { t: 58.2, pos: [31, -20.36, 5.3], at: [31, -20.42, 0], mm: 24, ap: 0.4, focus: 1.1, f: 1 },
  { t: 58.9, pos: [31, -20.4, 2.6], at: [31, -20.42, -3], mm: 22, ap: 0.2, focus: 4, f: 1 },
  { t: 59.6, pos: [31, -20.42, -1.5], at: [31.04, -20.36, -4.8], mm: 22, ap: 0.15, f: 1 },
  { t: 62, pos: [33.5, -18.7, -3.75], at: [29.0, -21.3, -4.65], mm: 23, ap: 0.12, f: 1, rest: true },
  { t: 64.4, pos: [27.4, -17.5, -3.95], at: [20, -16.9, -4.0], mm: 24, ap: 0.12, f: 1 },
  { t: 65.6, pos: [21.4, -16.85, -4.0], at: [11, -16.8, -4.0], mm: 23, ap: 0.14, f: 1 },
  { t: 67.5, pos: [10.9, -16.7, -4.0], at: [9.9, -13.6, -4.1], mm: 22, ap: 0.12, f: 1 },
  { t: 68.15, pos: [9.0, -15.42, -3.93], at: [10.75, -14.1, -4.25], mm: 21, ap: 0.1, f: 1 },
  { t: 68.42, pos: [9.0, -15.42, -3.89], at: [10.75, -14.15, -4.1], mm: 21, ap: 0.1, roll: -0.05, f: 1 },
  { t: 69.1, pos: [9.3, -15.1, -1.2], at: [11.0, -13.0, -0.6], mm: 21, ap: 0.06, f: 1 },
  { t: 70.2, pos: [9.7, -14.6, 9], at: [26, -3, 6.5], mm: 21, ap: 0.05, f: 1 },
  { t: 72.4, pos: [9.7, -14.6, 34], at: [20, 8, 16], mm: 21, ap: 0.05, f: 1 },
  { t: 74, pos: [9.4, -14.5, 47.7], at: [-6, -13.6, 47.0], mm: 22, ap: 0.08, f: 1 },
  // round to the north, and there he is
  { t: 74.9, pos: [3.6, -15.2, 48.0], at: [1.8, -6, 47.2], mm: 22, ap: 0.08, f: 1 },
  { t: 75.75, pos: [2.2, -15.6, 48.6], at: [4.6, -5, 47.4], mm: 22, ap: 0.08, f: 1 },
  { t: 76.55, pos: [4.3, -14.7, 49.2], at: [10, -9.4, 46.35], mm: 23, ap: 0.03, focus: 12, f: 1 },
  { t: 77.3, pos: [4.55, -14.5, 48.95], at: [10.2, -9.4, 46.2], mm: 24, ap: 0.03, focus: 12, f: 1 },
  { t: 77.85, pos: [4.3, -14.8, 49.1], at: [10, -9.5, 46.3], mm: 22, ap: 0.03, focus: 12, roll: 0.06, f: 1 },
  { t: 78.6, pos: [-16, -36, 60], at: [14, 0, 26], mm: 23, ap: 0.05, f: 1 },
  { t: 79.5, pos: [-32, -56, 62], at: [6, 6, 13], mm: 24, ap: 0.08, f: 1 },
  { t: 82, pos: [-40, -76, 54], at: [2, 13, 9], mm: 24, ap: 0.1, f: 1 },
  { t: 85, pos: [-20.5, -72, 42], at: [2.4, 28, 12], mm: 22, ap: 0.1, f: 1, rest: true },
];
/** Renamed here: the model becomes the world. */
export const SWITCH = 40.3;

const ROWS = KEYS.map((k) => {
  const P = k.f ? toBench(k.pos) : k.pos, A = k.f ? toBench(k.at) : k.at, s = k.f ? 1 / K : 1;
  const d = Math.hypot(...k.pos.map((v, i) => v - k.at[i]));
  return [P[0], P[2], -P[1], A[0], A[2], -A[1], Math.log(k.mm ?? 24), k.roll ?? 0, Math.log((k.focus ?? d) * s), k.ap ?? 0];
});
const T = KEYS.map((k) => k.t), W = ROWS[0].length;
const TAN = ROWS.map((r, i) => {
  if (KEYS[i].rest || i === 0 || i === ROWS.length - 1) return r.map(() => 0);
  const a = ROWS[i - 1], b = ROWS[i + 1], h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i];
  return r.map((v, j) => {
    const s0 = (v - a[j]) / h0, s1 = (b[j] - v) / h1;
    return s0 * s1 <= 0 ? 0 : (2 * s0 * s1) / (s0 + s1);
  });
});
export interface Eye {
  /** Which world is ours just now. */
  f: 0 | 1;
  pos: THREE.Vector3;
  at: THREE.Vector3;
  fov: number;
  roll: number;
  focus: number;
  ap: number;
}
export const newEye = (): Eye => ({ f: 0, pos: new THREE.Vector3(), at: new THREE.Vector3(), fov: 50, roll: 0, focus: 5, ap: 0 });
const Cy = new THREE.Vector3(C[0], C[2], -C[1]), Oy = new THREE.Vector3(O[0], O[2], -O[1]);
/** Frame 0 → the model's own metres, and back. */
export const into = (v: THREE.Vector3) => v.sub(Cy).multiplyScalar(K).add(Oy);
export const outOf = (v: THREE.Vector3) => v.sub(Oy).divideScalar(K).add(Cy);

const o = new Array<number>(W);
export function eyeAt(t: number, out: Eye): Eye {
  let i = 0;
  while (i < T.length - 2 && t > T[i + 1]) i++;
  const h = T[i + 1] - T[i], s = Math.min(1, Math.max(0, (t - T[i]) / h)), s2 = s * s, s3 = s2 * s;
  for (let j = 0; j < W; j++) o[j] = (2 * s3 - 3 * s2 + 1) * ROWS[i][j] + (s3 - 2 * s2 + s) * h * TAN[i][j] + (3 * s2 - 2 * s3) * ROWS[i + 1][j] + (s3 - s2) * h * TAN[i + 1][j];
  out.pos.set(o[0], o[1], o[2]);
  out.at.set(o[3], o[4], o[5]);
  out.fov = mmToFov(Math.exp(o[6]));
  out.roll = o[7];
  out.focus = Math.exp(o[8]);
  out.ap = o[9];
  out.f = t >= SWITCH ? 1 : 0;
  if (out.f) {
    into(out.pos);
    into(out.at);
    out.focus *= K;
  }
  return out;
}
/** The section drawing: distance walked against height, from the camera itself. */
export function profile(n: number) {
  const e = newEye(), p = new THREE.Vector3(), out: { t: number; d: number; z: number }[] = [];
  let d = 0;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * T[T.length - 1];
    eyeAt(t, e);
    const z = e.pos.y;
    // on the bench a stride is a stride again
    if (i) d += Math.min(9, Math.hypot(e.pos.x - p.x, e.pos.z - p.z));
    p.copy(e.pos);
    out.push({ t, d, z });
  }
  return out;
}

const TIMES = {
  // t: sun azimuth (degrees from east, anticlockwise), height, strength, its colour | sky colour × strength | air | glow | air density | lamps outdoors | exposure
  rows: [
    [0, -40, 17, 2.3, 1.0, 0.68, 0.38, 0.36, 0.42, 0.58, 0.78, 0.69, 0.6, 0.34, 0.2, 0.08, 0.0048, 0.6, 1.1],
    [5, -48, 26, 2.3, 1.0, 0.76, 0.5, 0.5, 0.57, 0.72, 0.88, 0.82, 0.76, 0.2, 0.13, 0.06, 0.0042, 0.12, 1.0],
    [10, -74, 36, 1.5, 1.0, 0.88, 0.7, 0.85, 0.9, 0.98, 0.82, 0.86, 0.9, 0.3, 0.2, 0.1, 0.005, 0.0, 1.05],
    [20, -104, 42, 1.0, 1.0, 0.9, 0.74, 0.92, 0.95, 1.0, 0.82, 0.86, 0.9, 0.3, 0.2, 0.1, 0.005, 0.0, 1.0],
    [30, -118, 30, 1.0, 1.0, 0.78, 0.5, 0.8, 0.8, 0.84, 0.84, 0.8, 0.76, 0.5, 0.3, 0.12, 0.005, 0.0, 1.0],
    [34.5, -122, 27, 1.0, 1.0, 0.7, 0.4, 0.66, 0.64, 0.7, 0.8, 0.72, 0.66, 0.5, 0.28, 0.1, 0.005, 0.1, 1.05],
    [38.5, -140, 12, 0.7, 1.0, 0.52, 0.24, 0.34, 0.36, 0.5, 0.42, 0.36, 0.4, 0.5, 0.22, 0.08, 0.0052, 0.6, 1.2],
    [40.1, -148, 6, 0.0, 1.0, 0.42, 0.2, 0.22, 0.27, 0.43, 0.24, 0.24, 0.3, 0.2, 0.09, 0.03, 0.0054, 0.9, 1.3],
    [42, -152, 3, 0.0, 1.0, 0.4, 0.2, 0.13, 0.19, 0.36, 0.1, 0.13, 0.22, 0.12, 0.05, 0.02, 0.0056, 1.0, 1.35],
    [50, -152, 3, 0.0, 1.0, 0.4, 0.2, 0.09, 0.14, 0.29, 0.06, 0.085, 0.15, 0, 0, 0, 0.005, 1.0, 1.35],
    [79, -152, 3, 0.0, 1.0, 0.4, 0.2, 0.05, 0.08, 0.18, 0.018, 0.026, 0.048, 0, 0, 0, 0.0042, 1.0, 1.4],
  ],
};
export interface Hour {
  sun: THREE.Vector3;
  sunK: number;
  sunC: THREE.Vector3;
  day: THREE.Vector3;
  air: THREE.Vector3;
  glow: THREE.Vector3;
  airK: number;
  lamps: number;
  exposure: number;
}
export const newHour = (): Hour => ({ sun: new THREE.Vector3(), sunK: 1, sunC: new THREE.Vector3(), day: new THREE.Vector3(), air: new THREE.Vector3(), glow: new THREE.Vector3(), airK: 0, lamps: 0, exposure: 1 });
export function hourAt(t: number, h: Hour) {
  const R = TIMES.rows;
  let i = 0;
  while (i < R.length - 2 && t > R[i + 1][0]) i++;
  const s = Math.min(1, Math.max(0, (t - R[i][0]) / (R[i + 1][0] - R[i][0]))), k = s * s * (3 - 2 * s), v = R[i].map((a, j) => a + (R[i + 1][j] - a) * k);
  const az = (v[1] * Math.PI) / 180, el = (v[2] * Math.PI) / 180;
  h.sun.set(Math.cos(el) * Math.cos(az), Math.sin(el), -Math.cos(el) * Math.sin(az));
  h.sunK = v[3];
  h.sunC.set(v[4], v[5], v[6]);
  h.day.set(v[7], v[8], v[9]);
  h.air.set(v[10], v[11], v[12]);
  h.glow.set(v[13], v[14], v[15]);
  h.airK = v[16];
  h.lamps = v[17];
  h.exposure = v[18];
  return h;
}
