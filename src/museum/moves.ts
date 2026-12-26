/** What the sword's scripted moves are written with. */
import * as THREE from "three";
import { aim, free, newPose, swing, type Pose, type SwingDef, type V3 } from "../blade/kata";
import type { InkState } from "../blade/ink";
import { ease, newShot, span, type Shot } from "../stage/shot";
import type { Hold } from "./script";
import type { Page } from "./wall";

type ShotAt = (u: number, out: Shot) => Shot;
const sh = newShot(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(), F0 = new THREE.Vector3();
export const V = (p: V3) => new THREE.Vector3(...p);
const T = (v: THREE.Vector3): V3 => [v.x, v.y, v.z];

/** A pose in the camera's own space (x right, y up, looking down −z), carried along with it. */
export function lens(shot: ShotAt, t: [number, number], p: V3, d: V3, e: V3, s = 1) {
  const P = newPose();
  P.p.set(...p);
  aim(V(d), V(e), P.q);
  return free(t, (_k, out, at) => {
    shot(at, sh);
    up.set(Math.sin(sh.roll), Math.cos(sh.roll), 0);
    M.lookAt(sh.pos, sh.at, up);
    Q.setFromRotationMatrix(M);
    out.p.copy(P.p).applyQuaternion(Q).add(sh.pos);
    out.q.copy(P.q).premultiply(Q);
    out.draw = 1;
    out.s = s;
  });
}
/** Out of the way, low on the right: where it is as a room begins and ends. */
export const ready = (shot: ShotAt, t: [number, number]) => lens(shot, t, [0.62, -0.72, -0.95], [-0.3, 0.92, -0.25], [-0.9, -0.3, -0.3], 0.86);

/** A strike whose edge follows the line a→b as `eye` sees it. `near` brings the sword in from the wall, as a share of the way. */
export function lineCut(a: THREE.Vector3, b: THREE.Vector3, eye: THREE.Vector3, t: [number, number], o: { s?: number; tilt?: number; near?: number; hit?: number; past?: number } = {}) {
  const s = o.s ?? 1, near = o.near ?? 1, tilt = o.tilt ?? 0.5, A = b.clone().sub(a).normalize(), mid = a.clone().add(b).multiplyScalar(0.5).sub(eye).multiplyScalar(near).add(eye);
  F0.copy(mid).sub(eye).normalize();
  const P = new THREE.Vector3().crossVectors(F0, A).normalize();
  if (P.y < 0) P.negate();
  const f = P.multiplyScalar(Math.sin(tilt)).addScaledVector(F0, Math.cos(tilt)), d = (x: number, y: number): V3 => T(A.clone().multiplyScalar(x).addScaledVector(f, y));
  const def: SwingDef = { t, c: T(mid.addScaledVector(f, -0.42 * s)), from: d(-0.95, 0.42), through: d(0.12, 1), r: 0.13 * s, past: o.past ?? 1.05, hit: o.hit ?? 0.48, lag: 0.55, s };
  return swing(def);
}
/** The strikes that open a page, one for each of its strokes, from where the camera stands as the room begins. */
export function openers(p: Page, shot: ShotAt, t0: number) {
  const eye = shot(0, newShot()).pos.clone(), n = p.strokes.length, len = n > 1 ? 0.12 : 0.34;
  return p.strokes.map((k) => {
    const c = t0 + k.t + 0.05;
    return lineCut(k.a, k.b, eye, [c - len * 0.5, c + len * 0.5], { s: 0.92, near: 0.78, hit: 0.5 });
  });
}
/** A strike at `at`, seen from wherever the camera is by then. */
export function strike(shot: ShotAt, at: number, a: THREE.Vector3, b: THREE.Vector3, o: { s?: number; tilt?: number; near?: number; past?: number; len?: number } = {}) {
  const len = o.len ?? 0.62;
  return lineCut(a, b, shot(at, newShot()).pos.clone(), [at - len * 0.48, at + len * 0.52], { near: 0.72, ...o });
}
/** Drawn back over the shoulder, in the frame: the moment before. */
export const raised = (shot: ShotAt, t: [number, number], left = false, s = 0.8) => lens(shot, t, [left ? -0.42 : 0.42, 0.02, -1.25], [left ? 0.34 : -0.34, 0.9, 0.3], [left ? -0.9 : 0.9, 0.3, -0.3], s);
/** 1, except inside the windows, where the sword is about its own business. */
export const yours = (w: [number, number][], soft = 0.35) => (u: number) => 1 - Math.max(0, ...w.map(([a, b]) => Math.min(ease(span(u, a - soft, a)), 1 - ease(span(u, b, b + soft)))));
/** A bump: up over `up`, down over `down`. */
export const pulse = (u: number, at: number, a: number, b: number) => (u < at ? ease(span(u, at - a, at)) : 1 - ease(span(u, at, at + b)));

/** A strike lands: two or three drawings, then the picture. */
export function impact(s: InkState, d: number, o: { len?: number; first?: number; lines?: number } = {}) {
  const len = o.len ?? 0.11;
  if (d < -0.02 || d > len) return;
  s.page = 1;
  s.invert = d < (o.first ?? 0.035) ? 1 : 0;
  s.lines = o.lines ?? 1;
  s.seed = Math.floor(d / 0.04) + 20;
}
/** The same blow, held long enough to be read: `s` seconds for the drawings of `impact` with this `len`. */
export const holdAt = (at: number, len: number, s = 0.22): Hold => ({ a: at - 0.02, b: at + len, s });
/** Shaken by a blow: a new place each drawing, not a wobble. */
export function jolt(s: InkState, d: number, size = 0.01) {
  if (d < 0 || d > 0.5) return;
  const f = Math.floor(d / 0.034), k = Math.exp(-d * 8) * size;
  s.shake.x += Math.sin(f * 12.9898) * k;
  s.shake.y += Math.sin(f * 78.233 + 1) * k;
}
const pv = new THREE.Vector3();
export const onScreen = (p: THREE.Vector3, cam: THREE.Camera, out: THREE.Vector2) => (pv.copy(p).project(cam), out.set(pv.x * 0.5 + 0.5, pv.y * 0.5 + 0.5));
export const copyShot = (a: Shot, b: Partial<Shot>) => Object.assign(a, b);
export type { Pose };
