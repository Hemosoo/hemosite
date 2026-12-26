/**
 * Choreography. A kata is a pure function of time: resting poses and strikes
 * in order, with the hand's travel filled in between. Because nothing is
 * accumulated, a strike can be slowed, held, or run backwards, and the trail
 * can ask where the blade was a moment ago.
 *
 * The sword's own axes: blade along +X from the guard, edge towards -Y.
 */
import * as THREE from "three";

export type V3 = [number, number, number];
export interface Pose {
  /** The guard. */
  p: THREE.Vector3;
  q: THREE.Quaternion;
  /** 0 sheathed .. 1 fully drawn. */
  draw: number;
  /** Its size: 1 is life size. */
  s: number;
}
export const newPose = (): Pose => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), draw: 1, s: 1 });
export const copyPose = (a: Pose, b: Pose) => (a.p.copy(b.p), a.q.copy(b.q), (a.draw = b.draw), (a.s = b.s), a);

const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
/** The turn that points the blade along d with its edge towards e. */
export function aim(d: THREE.Vector3, e: THREE.Vector3, out: THREE.Quaternion) {
  X.copy(d).normalize();
  Z.crossVectors(e, X).normalize();
  Y.crossVectors(Z, X);
  return out.setFromRotationMatrix(M.makeBasis(X, Y, Z));
}

interface Item {
  t0: number;
  t1: number;
  at(t: number, out: Pose): void;
}
export interface PoseDef {
  p: V3;
  /** Where the blade points, and where its edge faces. */
  d: V3;
  e: V3;
  draw?: number;
  s?: number;
}
export function pose(t: number, o: PoseDef, until = t): Item {
  const P = newPose();
  P.p.set(...o.p);
  aim(new THREE.Vector3(...o.d), new THREE.Vector3(...o.e), P.q);
  P.draw = o.draw ?? 1;
  P.s = o.s ?? 1;
  return { t0: t, t1: until, at: (_t, out) => void copyPose(out, P) };
}
export interface SwingDef {
  t: [number, number];
  /** Shoulder: the point the hands travel round. */
  c: V3;
  /** Blade direction at the start of the cut and at the moment of impact. */
  from: V3;
  through: V3;
  /** How far past the impact it carries, as a share of the angle before it. */
  past?: number;
  /** Shoulder to hands, metres. */
  r?: number;
  /** Extra angle, for cuts of more than half a turn. */
  turn?: number;
  /** When the edge meets its mark, 0..1 of the swing. */
  hit?: number;
  /** The shoulder's own travel during the cut (a step in). */
  step?: V3;
  /** How far the wrists hold the blade back before they let it go, radians. */
  lag?: number;
  s?: number;
}
/** The arm's angle over a cut: drawn back a little, whipped through, carried and settled. */
export function whip(u: number, hit: number) {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  if (u < hit) {
    const s = u / hit;
    return -0.07 * Math.sin(Math.min(1, s / 0.42) * Math.PI) * (s < 0.42 ? 1 : 0) + 0.62 * Math.pow(Math.max(0, (s - 0.3) / 0.7), 2.6);
  }
  const s = (u - hit) / (1 - hit);
  return 0.62 + 0.38 * (1 - Math.pow(1 - s, 3.2)) + 0.018 * Math.sin(s * Math.PI) * s;
}
export function swing(o: SwingDef): Item & { impact: number; n: THREE.Vector3; plane: THREE.Plane } {
  const [t0, t1] = o.t, hit = o.hit ?? 0.5, r = o.r ?? 0.52, lag = o.lag ?? 0.9;
  const a = new THREE.Vector3(...o.from).normalize(), b = new THREE.Vector3(...o.through).normalize();
  const n = new THREE.Vector3().crossVectors(a, b).normalize();
  const v = new THREE.Vector3().crossVectors(n, a);
  const angle = Math.acos(THREE.MathUtils.clamp(a.dot(b), -1, 1)) + (o.turn ?? 0), past = o.past ?? 0.6;
  const c = new THREE.Vector3(...o.c), st = new THREE.Vector3(...(o.step ?? [0, 0, 0])), H = new THREE.Vector3(), D = new THREE.Vector3(), E = new THREE.Vector3();
  return {
    t0, t1, n, impact: t0 + (t1 - t0) * hit,
    plane: new THREE.Plane().setFromNormalAndCoplanarPoint(n, c.clone().addScaledVector(st, 0.62)),
    at(t, out) {
      const u = THREE.MathUtils.clamp((t - t0) / (t1 - t0), 0, 1), w = whip(u, hit), ang = angle * (w <= 0.62 ? w / 0.62 : 1 + (past * (w - 0.62)) / 0.38);
      const hold = lag * (1 - THREE.MathUtils.smoothstep(w, 0.12, 0.66)) * THREE.MathUtils.smoothstep(u, 0, hit * 0.5) - 0.16 * THREE.MathUtils.smoothstep(w, 0.7, 1);
      H.copy(a).multiplyScalar(Math.cos(ang)).addScaledVector(v, Math.sin(ang));
      const bl = ang - hold;
      D.copy(a).multiplyScalar(Math.cos(bl)).addScaledVector(v, Math.sin(bl));
      E.crossVectors(n, D);
      out.p.copy(c).addScaledVector(st, w).addScaledVector(H, r);
      aim(D, E, out.q);
      out.draw = 1;
      out.s = o.s ?? 1;
    },
  };
}
/** Any stretch written by hand. */
export const free = (t: [number, number], at: (u: number, out: Pose, t: number) => void): Item => ({ t0: t[0], t1: t[1], at: (x, o) => at(THREE.MathUtils.clamp((x - t[0]) / Math.max(1e-6, t[1] - t[0]), 0, 1), o, x) });

export interface Kata {
  at(t: number, out: Pose): Pose;
  items: Item[];
}
const A = newPose(), B = newPose(), A2 = newPose(), B2 = newPose(), va = new THREE.Vector3(), vb = new THREE.Vector3();
export function kata(items: Item[]): Kata {
  return {
    items,
    at(t, out) {
      let i = 0;
      while (i < items.length - 1 && t >= items[i + 1].t0) i++;
      const it = items[i];
      if (t <= it.t1 || i === items.length - 1) {
        it.at(Math.min(Math.max(t, it.t0), it.t1), out);
        return out;
      }
      // between two: leave as the last one was moving, arrive as the next one starts
      const nx = items[i + 1], h = nx.t0 - it.t1, s = (t - it.t1) / h, e = 0.004;
      it.at(it.t1, A);
      nx.at(nx.t0, B);
      it.at(it.t1 - e, A2);
      nx.at(nx.t0 + e, B2);
      va.copy(A.p).sub(A2.p).multiplyScalar(it.t1 - it.t0 > e ? h / e : 0).clampLength(0, A.p.distanceTo(B.p) * 1.6 + 0.12);
      vb.copy(B2.p).sub(B.p).multiplyScalar(nx.t1 - nx.t0 > e ? h / e : 0).clampLength(0, A.p.distanceTo(B.p) * 1.2 + 0.08);
      const s2 = s * s, s3 = s2 * s, k = s2 * (3 - 2 * s);
      out.p.copy(A.p).multiplyScalar(2 * s3 - 3 * s2 + 1).addScaledVector(va, s3 - 2 * s2 + s).addScaledVector(B.p, 3 * s2 - 2 * s3).addScaledVector(vb, s3 - s2);
      out.q.slerpQuaternions(A.q, B.q, k);
      out.draw = A.draw + (B.draw - A.draw) * k;
      out.s = A.s * Math.pow(B.s / A.s, k);
      return out;
    },
  };
}
/** Time that slows: pairs of [clock, action], joined smoothly. */
export function warp(keys: [number, number][]) {
  const n = keys.length, m = keys.map((_, i) => {
    if (i === 0 || i === n - 1) { const [a, b] = i ? [keys[n - 2], keys[n - 1]] : [keys[0], keys[1]]; return (b[1] - a[1]) / (b[0] - a[0]); }
    const s0 = (keys[i][1] - keys[i - 1][1]) / (keys[i][0] - keys[i - 1][0]), s1 = (keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]);
    return s0 * s1 <= 0 ? 0 : (2 * s0 * s1) / (s0 + s1);
  });
  return (t: number) => {
    if (t <= keys[0][0]) return keys[0][1] + (t - keys[0][0]) * m[0];
    if (t >= keys[n - 1][0]) return keys[n - 1][1] + (t - keys[n - 1][0]) * m[n - 1];
    let i = 0;
    while (t > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], s = (t - keys[i][0]) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * keys[i][1] + (s3 - 2 * s2 + s) * h * m[i] + (3 * s2 - 2 * s3) * keys[i + 1][1] + (s3 - s2) * h * m[i + 1];
  };
}
