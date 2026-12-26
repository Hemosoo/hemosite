/**
 * Projects. The thing on the table is this website's first scene. He takes
 * it from above, down the middle, and it opens the way a section drawing does.
 */
import * as THREE from "three";
import { Sparks } from "../../blade/bits";
import { free, kata, pose, swing } from "../../blade/kata";
import { Body, type Man } from "../../blade/man";
import { ease, newShot, span } from "../../stage/shot";
import type { PlaceScene } from "../../stage/types";
import { across } from "../cuts";
import type { Act } from "../rig";
import { STOPS } from "../script";
import { impact, lensHold, pulse, shake, within } from "./kit";
import { block, stock } from "./props";

export function projectsAct(p: PlaceScene, man: Man): Act {
  const END = STOPS[2].end, shot = p.shot, HIT = 7.42;
  const body = new Body(man, [
    { t: 0, p: [0.3, 0, 4.6], yaw: Math.PI, hands: "right", low: 0.1, walk: true },
    { t: 2.2, p: [0.0, 0, 2.6], yaw: Math.PI, hands: "none" },
    { t: 5.8, p: [0.0, 0, 2.6], yaw: Math.PI, hands: "none" },
    { t: 6.4, p: [0.02, 0, 1.55], yaw: Math.PI, hands: "both", step: 0.45, low: 0.1, bend: -0.12, nod: 0.1 },
    { t: 7.12, p: [0.02, 0, 1.55], yaw: Math.PI, hands: "both", step: 0.5, low: 0.12, bend: -0.16, nod: 0.12 },
    { t: 7.5, p: [0.02, 0, 1.4], yaw: Math.PI, hands: "both", step: 0.85, low: 0.6, bend: 0.32 },
    { t: 7.75, p: [0.02, 0, 1.4], yaw: Math.PI, hands: "both", step: 0.85, low: 0.62, bend: 0.34 },
    // out of the picture before the picture opens
    { t: 7.76, p: [0.02, 0, 5], yaw: Math.PI, hands: "none" },
  ]);
  const k = kata([
    free([0, 1.9], (u, o) => {
      o.p.set(0.02, 0.86, 4.35 - 2 * u);
      o.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0.2, -0.42, 0.885).normalize(), new THREE.Vector3(0.09, 0.907, 0.41).normalize(), new THREE.Vector3(-0.975, 0, 0.22)));
      o.q.normalize();
    }),
    lensHold(shot, [3.4, 5.75], [0.5, -0.2, -1.3], [-0.35, 0.92, -0.1], [-0.9, -0.35, 0.1]),
    pose(6.4, { p: [0.03, 2.02, 1.42], d: [0, 0.72, 0.69], e: [0, 0.69, -0.72] }, 7.02),
    swing({ t: [7.02, 7.66], c: [0.02, 1.5, 1.28], from: [0, 0.94, 0.34], through: [0, -0.12, -0.99], r: 0.56, hit: 0.62, past: 0.1, lag: 0.8 }),
    pose(7.74, { p: [0.02, 1.0, 0.8], d: [0, -0.1, -0.99], e: [0, -0.99, 0.1] }, 7.75),
    pose(7.76, { p: [0.02, 1.0, 6], d: [0, -0.1, -0.99], e: [0, -0.99, 0.1] }),
  ]);
  const sp = new Sparks(130, 2.2, [6, 5.4, 4.6], 31, { from: new THREE.Vector3(0.02, 2.05, -0.2), to: new THREE.Vector3(0.02, 0.92, 0.35), dur: 0.05 });
  p.scene.add(sp.mesh);
  const lamp = { from: new THREE.Vector3(5.4, 1.15, 2.2), at: new THREE.Vector3(0, 1.55, 1.3), fov: 40, k: 0 };
  const toss = stock(p, block(p.place.env));
  return {
    toss,
    home: [0.46, -0.1],
    leave: across(shot(END, newShot()), { tilt: 90, off: 0, over: 1.9, hold: 0.42, slide: 0, back: 1.6, open: [80, 80] }),
    pose: (u, o) => void k.at(u, o),
    loose: (u) => within(u, [[4.4, 5.65]], 0.4),
    man(u, s, time) {
      if (u > 7.75) return null;
      body.at(u, u > 1.9 && u < 5.8 ? null : s, time);
      lamp.k = 0.8 * within(u, [[6.3, 7.7]], 0.2);
      return { see: "glass", lamp: lamp.k > 0.01 ? lamp : undefined };
    },
    aura: (u) => 0.22 + 0.75 * ease(span(u, 6.3, 7.1)) * (1 - ease(span(u, 7.6, 7.9))),
    wake: (u) => (u > 6.3 ? 0 : 0.9),
    glint: (u) => (u > 6.55 && u < 7.05 ? (u - 6.55) * 2.6 - 0.05 : -9),
    ink(u, s) {
      s.bars = 0.085 * within(u, [[6.35, END + 0.9]], 0.4);
      s.lines = 0.7 * within(u, [[7.24, 7.55]], 0.14);
      s.c.set(0.4, 0.5);
      s.smear = 0.06 * pulse(u, HIT, 0.1, 0.2);
      impact(s, u - HIT, { len: 0.085, dark: true });
      shake(s, u - HIT, 0.01);
      impact(s, u - END, { len: 0.13 });
      shake(s, u - END, 0.012);
    },
    update(u) {
      sp.at(u - HIT);
    },
  };
}
