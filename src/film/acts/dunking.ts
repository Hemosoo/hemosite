/**
 * Dunking. The ball goes up. On the wall, somebody's shadow goes up after it.
 */
import * as THREE from "three";
import { free, kata, pose, swing, warp } from "../../blade/kata";
import { Body, type Man } from "../../blade/man";
import { plain, slice } from "../../blade/slice";
import { ease, newShot, span } from "../../stage/shot";
import type { PlaceScene } from "../../stage/types";
import { across } from "../cuts";
import type { Act } from "../rig";
import { STOPS } from "../script";
import { impact, lensHold, pulse, shake, within } from "./kit";
import { hollow, stock } from "./props";

export const AIR = new THREE.Vector3(0.02, 3.5, 0.62);
export function dunkingAct(p: PlaceScene, man: Man): Act {
  const END = STOPS[4].end, shot = p.shot, HIT = 6.98;
  const slow = warp([[5.9, 5.9], [6.55, 6.62], [6.98, 6.98], [7.4, 7.03], [END, 7.1], [END + 2, 7.2]]);
  const body = new Body(man, [
    { t: 0, p: [2.6, 0, 9.5], yaw: Math.PI, hands: "right", walk: true },
    { t: 3.4, p: [1.35, 0, 4.4], yaw: Math.PI, hands: "none", look: 0.2 },
    { t: 5.5, p: [1.35, 0, 4.4], yaw: Math.PI, hands: "none", nod: -0.2 },
    { t: 5.75, p: [1.35, 0, 4.4], yaw: Math.PI, hands: "right", low: 0.4, step: 0.6, walk: true },
    { t: 6.42, p: [0.36, 0, 1.75], yaw: Math.PI - 0.2, hands: "right", low: 0.55, step: 0.8, bend: 0.3 },
    { t: 6.98, p: [0.2, 0.32, 1.12], yaw: Math.PI - 0.1, hands: "right", low: 0.15, step: 0.7, bend: -0.12, turn: 0.35, air: 1.05, nod: -0.35 },
    { t: 7.3, p: [0.2, 0.2, 1.0], yaw: Math.PI, hands: "right", low: 0.1, step: 0.6, bend: 0.2, turn: -0.3, air: 0.95, nod: 0 },
  ]);
  const k = kata([
    free([0, 3.0], (u, o) => {
      o.p.set(2.35 - 1.2 * u, 0.86, 9.25 - 5 * u);
      o.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0.3, -0.42, 0.857).normalize(), new THREE.Vector3(0.139, 0.907, 0.396).normalize(), new THREE.Vector3(-0.944, 0, 0.33)));
      o.q.normalize();
    }),
    lensHold(shot, [3.9, 5.35], [0.5, -0.22, -1.3], [-0.35, 0.92, -0.1], [-0.9, -0.35, 0.1]),
    pose(5.75, { p: [1.62, 0.92, 4.5], d: [0.5, -0.3, 0.8], e: [0.3, -0.9, -0.3] }, 5.85),
    pose(6.4, { p: [0.62, 1.25, 1.95], d: [0.45, -0.25, 0.85], e: [0.3, -0.9, -0.3] }, 6.45),
    swing({ t: [6.72, 7.3], c: [0.32, 3.12, 1.05], from: [0.35, 0.75, 0.62], through: [-0.42, 0.34, -0.8], r: 0.5, hit: 0.45, past: 0.45, lag: 0.9 }),
  ]);
  // ── the ball: the hoop's own, in two halves that have always been two ──
  const proto = p.place.parts.ball, m0 = (() => {
    let r: THREE.Mesh | null = null;
    proto.traverse((o) => void ((o as THREE.Mesh).isMesh && (r ??= o as THREE.Mesh)));
    return r! as THREE.Mesh;
  })();
  proto.updateMatrixWorld(true);
  const g = plain(m0.geometry, m0 === proto ? m0.matrix.clone().setPosition(0, 0, 0) : m0.matrix.clone().premultiply(proto.matrix.clone().setPosition(0, 0, 0)));
  g.computeBoundingSphere();
  const c0 = g.boundingSphere!.center;
  g.translate(-c0.x, -c0.y, -c0.z);
  const nCut = new THREE.Vector3(0.42, 0.9, 0.05).normalize(), h = slice(g, new THREE.Plane(nCut, 0), { cap: false });
  const inside = new THREE.MeshStandardMaterial({ color: "#1b120d", roughness: 0.9, side: THREE.BackSide, envMap: p.place.env, envMapIntensity: 0.5 });
  const ball = new THREE.Group(), halves = [h.over!, h.under!].map((x) => {
    const q = new THREE.Group();
    q.add(new THREE.Mesh(x, m0.material), new THREE.Mesh(x, inside));
    q.children.forEach((c) => (c.userData.hollow = true));
    ball.add(q);
    return q;
  });
  p.scene.add(ball);
  const lamp = { from: new THREE.Vector3(-0.9, 1.25, 8.2), at: new THREE.Vector3(0.05, 2.6, 0.9), fov: 42, k: 0 };
  const toss = stock(p, hollow(m0.material as THREE.Material, p.place.env, g.boundingSphere!.radius));
  return {
    toss,
    home: [0.44, -0.12],
    leave: across(shot(END, newShot()), { tilt: -25, off: 0, over: 1.8, hold: 0.32, slide: 0.03, back: 0.5, open: [84, 70] }),
    pose: (u, o) => void k.at(u > 6.9 ? slow(u) : u, o),
    loose: (u) => within(u, [[4.6, 5.25]], 0.35),
    man(u, s, time) {
      if (u > 7.6) return null;
      body.at(u > 6.9 ? slow(u) : u, u > 3.2 && u < 5.6 ? null : s, time);
      lamp.k = 0.82 * within(u, [[0.4, 3.2], [5.6, 7.5]], 0.3);
      return { see: "glass", lamp: lamp.k > 0.01 ? lamp : undefined };
    },
    aura: (u) => 0.22 + 0.7 * within(u, [[6.3, 7.4]], 0.4),
    wake: (u) => (u > 6.5 ? 0 : 0.9),
    ink(u, s) {
      s.bars = 0.085 * within(u, [[5.8, END + 0.5]], 0.4);
      s.lines = 0.7 * within(u, [[6.72, 7.02]], 0.16);
      s.c.set(0.5, 0.52);
      s.smear = 0.07 * pulse(u, HIT, 0.1, 0.18);
      impact(s, u - HIT, { len: 0.12 });
      shake(s, u - HIT, 0.012);
      impact(s, u - END, { len: 0.09, first: 0.045 });
    },
    update(u) {
      const a = u > 6.9 ? slow(u) : u, t = a - 5.95, T = HIT - 5.95;
      ball.visible = u > 5.95 && u < END + 1.8;
      if (!ball.visible) return;
      // up from the left wing, and never comes down
      const q = Math.min(1, t / T), x0 = new THREE.Vector3(-2.3, 1.5, 3.6);
      ball.position.lerpVectors(x0, AIR, q);
      ball.position.y += 4.9 * T * T * q * (1 - q);
      ball.rotation.set(-3.2 * (q - 1) + 0.05 * Math.max(0, u - HIT), 0.4, 0.3 * (q - 1));
      const s = Math.max(0, u - HIT), gap = 0.0025 * ease(span(s, 0, 0.1)) + 0.002 * s;
      halves.forEach((m, i) => m.position.copy(nCut).multiplyScalar((i ? -1 : 1) * gap));
    },
  };
}
