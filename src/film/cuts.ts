/**
 * How each place ends. The strike lands on the last frame of a place; for a
 * moment after it both places exist, the one that was cut coming apart in
 * front of the one behind it.
 */
import * as THREE from "three";
import { fall } from "../blade/worldcut";
import { clamp01, ease, span, type Shot } from "../stage/shot";

export interface Piece {
  side: number[];
  m: THREE.Matrix4;
}
export interface WorldStrike {
  /** Seconds both places are drawn for, from the strike. */
  over: number;
  planes: THREE.Plane[];
  /** Where the pieces are, u seconds after the strike. */
  pieces(u: number): Piece[];
  heat(u: number): { line: number; face: number; cool?: number; tint?: [number, number, number] };
}
interface Def {
  /** The cut's slope on screen, degrees, and how far above the eye it passes, metres. */
  tilt: number;
  off: number;
  /** The pitch of the cut away from the eye's own line, degrees. */
  pitch?: number;
  over: number;
  /** Seconds of stillness before anything moves. */
  hold: number;
  /** Shear along the cut, metres. */
  slide: number;
  /** How far behind the eye it hinges, metres, and how wide each half opens, degrees. */
  back: number;
  open: [number, number];
}
/** One cut across everything the eye can see. */
export function across(at: Shot, d: Def): WorldStrike {
  const f = at.at.clone().sub(at.pos).normalize(), r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(Math.sin(at.roll), Math.cos(at.roll), 0)).normalize(), up = new THREE.Vector3().crossVectors(r, f);
  const a = (d.tilt * Math.PI) / 180, along = r.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)), n = up.clone().multiplyScalar(Math.cos(a)).addScaledVector(r, -Math.sin(a));
  const pt = at.pos.clone().addScaledVector(n, d.off);
  if (d.pitch) n.applyAxisAngle(along, (d.pitch * Math.PI) / 180);
  const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, pt), hinge = pt.clone().addScaledVector(f, -d.back);
  const s = new THREE.Vector3(), A = new THREE.Matrix4(), B = new THREE.Matrix4();
  return {
    over: d.over, planes: [plane],
    pieces(u) {
      const g = clamp01((u - d.hold) / (d.over - d.hold)), sh = 1 - Math.pow(1 - clamp01((u - d.hold * 0.35) / (d.hold * 1.6 + 0.25)), 3), o = g * g * (1.6 - 0.6 * g);
      fall(s.copy(along).multiplyScalar(d.slide * sh), hinge, along, (d.open[0] * Math.PI * o) / 180, A);
      fall(s.copy(along).multiplyScalar(-d.slide * 0.35 * sh), hinge, along, (-d.open[1] * Math.PI * o) / 180, B);
      return [{ side: [1], m: A }, { side: [-1], m: B }];
    },
    heat: (u) => ({ line: 5 * Math.exp(-u * 2.2) + 0.35 * (1 - ease(span(u, 0.8, d.over))), face: 2.2, cool: clamp01(u / (d.over * 0.95)) }),
  };
}
/** Two cuts crossing in front of the eye: the picture leaves in four pieces. */
export function crossed(at: Shot, d: { tilts: [number, number]; off?: number; over: number; hold: number; back: number; open: number; slide?: number }): WorldStrike {
  const f = at.at.clone().sub(at.pos).normalize(), r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(r, f);
  const N = d.tilts.map((t) => { const a = (t * Math.PI) / 180; return up.clone().multiplyScalar(Math.cos(a)).addScaledVector(r, -Math.sin(a)); });
  const pt = at.pos.clone().addScaledVector(up, d.off ?? 0), planes = N.map((n) => new THREE.Plane().setFromNormalAndCoplanarPoint(n, pt)), hinge = pt.clone().addScaledVector(f, -d.back);
  const parts = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map((side, i) => {
    const dir = N[0].clone().multiplyScalar(side[0]).addScaledVector(N[1], side[1]).normalize();
    return { side, dir, axis: new THREE.Vector3().crossVectors(f, dir).normalize(), late: [0.04, 0.12, 0, 0.08][i], m: new THREE.Matrix4() };
  });
  const s = new THREE.Vector3();
  return {
    over: d.over, planes,
    pieces: (u) => parts.map((p) => {
      const g = clamp01((u - d.hold - p.late) / (d.over - d.hold - p.late)), jolt = 1 - Math.pow(1 - clamp01(u / 0.3), 3);
      fall(s.copy(p.dir).multiplyScalar((d.slide ?? 0.02) * jolt), hinge, p.axis, (d.open * Math.PI * g * g * (1.7 - 0.7 * g)) / 180, p.m);
      return { side: p.side, m: p.m };
    }),
    heat: (u) => ({ line: 5 * Math.exp(-u * 2.2), face: 2.2, cool: clamp01(u / (d.over * 0.95)) }),
  };
}
