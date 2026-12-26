/** Camera moves: keyed in seconds, smooth in velocity, at rest where told to be. */
import * as THREE from "three";

export interface Shot {
  pos: THREE.Vector3;
  at: THREE.Vector3;
  fov: number;
  roll: number;
  /** Focus distance; 0 focuses on `at`. */
  focus: number;
  ap: number;
}
export interface Key {
  t: number;
  /** Metres, z up, as modelled. */
  pos: THREE.Vector3Tuple;
  at: THREE.Vector3Tuple;
  /** Focal length, in mm on a full frame. */
  mm?: number;
  roll?: number;
  focus?: number;
  ap?: number;
  rest?: boolean;
}
export const newShot = (): Shot => ({ pos: new THREE.Vector3(), at: new THREE.Vector3(), fov: 40, roll: 0, focus: 0, ap: 0 });
export const mmToFov = (mm: number) => (2 * Math.atan(12 / mm) * 180) / Math.PI;

export function path(keys: Key[]) {
  const rows = keys.map((k) => [k.pos[0], k.pos[2], -k.pos[1], k.at[0], k.at[2], -k.at[1], Math.log(k.mm ?? 35), k.roll ?? 0, k.focus ?? 0, k.ap ?? 0]);
  const T = keys.map((k) => k.t);
  const n = rows[0].length;
  const tan = rows.map((r, i) => {
    if (keys[i].rest || i === 0 || i === rows.length - 1) return r.map(() => 0);
    const a = rows[i - 1], b = rows[i + 1], h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i];
    // the usual three-point slope, held back where the motion turns round
    return r.map((v, j) => {
      const s0 = (v - a[j]) / h0, s1 = (b[j] - v) / h1;
      return s0 * s1 <= 0 ? 0 : (2 * s0 * s1) / (s0 + s1);
    });
  });
  const o = new Array<number>(n);
  return (t: number, out: Shot) => {
    let i = 0;
    while (i < T.length - 2 && t > T[i + 1]) i++;
    const h = T[i + 1] - T[i], s = Math.min(1, Math.max(0, (t - T[i]) / h)), s2 = s * s, s3 = s2 * s;
    for (let j = 0; j < n; j++) o[j] = (2 * s3 - 3 * s2 + 1) * rows[i][j] + (s3 - 2 * s2 + s) * h * tan[i][j] + (3 * s2 - 2 * s3) * rows[i + 1][j] + (s3 - s2) * h * tan[i + 1][j];
    out.pos.set(o[0], o[1], o[2]);
    out.at.set(o[3], o[4], o[5]);
    out.fov = mmToFov(Math.exp(o[6]));
    out.roll = o[7];
    out.focus = o[8];
    out.ap = o[9];
    return out;
  };
}
/** Several set-ups in one take: each path runs from its own time to the next one's. */
export const setups = (...a: [number, (t: number, out: Shot) => Shot][]) => (t: number, out: Shot) => {
  let i = a.length - 1;
  while (i > 0 && t < a[i][0]) i--;
  return a[i][1](t, out);
};
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const ease = (x: number) => ((x = clamp01(x)), x * x * (3 - 2 * x));
export const span = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
export const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
