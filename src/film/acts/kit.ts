/** What the takes are written with. */
import * as THREE from "three";
import { drawnFrom, type Body } from "../../blade/man";
import { free, newPose, swing, type Pose, type SwingDef, type V3 } from "../../blade/kata";
import type { InkState } from "../../blade/ink";
import { ease, newShot, span, type Shot } from "../../stage/shot";

/** 1 inside any of the windows, with soft shoulders outside them. */
export const within = (u: number, w: [number, number][], soft = 0.45) => Math.max(0, ...w.map(([a, b]) => Math.min(ease(span(u, a - soft, a)), 1 - ease(span(u, b, b + soft)))));
/** A bump: up over `up`, down over `down`. */
export const pulse = (u: number, at: number, up: number, down: number) => (u < at ? ease(span(u, at - up, at)) : 1 - ease(span(u, at, at + down)));
export const V = (p: V3) => new THREE.Vector3(...p);

type ShotAt = (u: number, out: Shot) => Shot;
const sh = newShot(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), up = new THREE.Vector3();
/** Turn a pose written in the camera's own space (x right, y up, looking down -z) into the place's. */
export function onLens(shot: ShotAt, u: number, p: Pose) {
  shot(u, sh);
  up.set(Math.sin(sh.roll), Math.cos(sh.roll), 0);
  M.lookAt(sh.pos, sh.at, up);
  Q.setFromRotationMatrix(M);
  p.p.applyQuaternion(Q).add(sh.pos);
  p.q.premultiply(Q);
  return p;
}
/** A cut written in front of the lens. */
export function lensCut(shot: ShotAt, o: SwingDef) {
  const s = swing(o);
  return { ...s, at: (t: number, out: Pose) => void onLens(shot, t, (s.at(t, out), out)) };
}
export const lensHold = (shot: ShotAt, t: [number, number], p: V3, d: V3, e: V3) => {
  const P = newPose();
  P.p.set(...p);
  const x = V(d).normalize(), z = V(e).cross(x).normalize(), y = z.clone().cross(x);
  P.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  return free(t, (_u, out, at) => {
    out.p.copy(P.p);
    out.q.copy(P.q);
    out.draw = 1;
    onLens(shot, at, out);
  });
};
/** In or out of the scabbard at his hip, as he stands at time `when`. */
export function sheath(body: Body, when: number, t: [number, number], a: number, b: number, k = (x: number) => x * x * (3 - 2 * x)) {
  let S: Pose | null = null;
  return free(t, (u, out) => {
    if (!S) {
      body.at(when, null);
      S = { p: body.saya.p.clone(), q: body.saya.q.clone(), draw: 0 };
    }
    drawnFrom(S, a + (b - a) * k(u), out);
  });
}
/** The page for two or three drawings at the moment of a strike: black on white, then white on black, then gone.
 *  A place that is already dark stays black. */
export function impact(s: InkState, d: number, o: { len?: number; first?: number; dark?: boolean } = {}) {
  const len = o.len ?? 0.15;
  if (d < -0.03 || d > len) return;
  s.page = 1;
  s.invert = !o.dark && d < (o.first ?? 0.045) ? 1 : 0;
  s.lines = 1;
  s.seed = Math.floor(d / 0.042) + 20;
}
/** Where a point in the place lands on screen, 0..1. */
const pv = new THREE.Vector3();
export const onScreen = (p: THREE.Vector3, cam: THREE.Camera, out: THREE.Vector2) => (pv.copy(p).project(cam), out.set(pv.x * 0.5 + 0.5, pv.y * 0.5 + 0.5));
/** A decaying shake that lands on a new frame each drawing, not a wobble. */
export function shake(s: InkState, d: number, size = 0.012) {
  if (d < 0 || d > 0.5) return;
  const f = Math.floor(d / 0.034), k = Math.exp(-d * 8) * size;
  s.shake.set(Math.sin(f * 12.9898) * k, Math.sin(f * 78.233 + 1) * k);
}
export { Z };
