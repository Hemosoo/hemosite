/**
 * PennSori. Somebody is standing in the light; all there is of him is the
 * shadow. He cuts the beam. What's left of the light stops in mid-air, goes
 * back where it came from, and in the dark two strokes cross.
 */
import * as THREE from "three";
import { Sparks } from "../../blade/bits";
import { free, kata, pose, swing } from "../../blade/kata";
import { Body, type Man } from "../../blade/man";
import { ease, newShot, span } from "../../stage/shot";
import type { PlaceScene } from "../../stage/types";
import { crossed } from "../cuts";
import type { Act } from "../rig";
import { STOPS } from "../script";
import { impact, lensCut, lensHold, pulse, shake, within } from "./kit";
import { score, stock } from "./props";

export function pennsoriAct(p: PlaceScene, man: Man): Act {
  const END = STOPS[3].end, shot = p.shot, HIT = 8.24, lights = p.bits!.lights as { end: number; k: number };
  // the light comes from the back of the house, so he faces it
  const Z = 0.35, X = -0.42;
  const body = new Body(man, [
    { t: 0, p: [-6.6, 0, -1.4], yaw: 1.4, hands: "right", walk: true },
    { t: 5.2, p: [X, 0, Z - 0.5], yaw: 0, hands: "none", look: 0 },
    { t: 7.1, p: [X, 0, Z - 0.5], yaw: 0, hands: "none", nod: -0.1 },
    { t: 7.62, p: [X, 0, Z - 0.5], yaw: 0, hands: "both", step: 0.4, low: 0.45, turn: -0.55, bend: 0.12 },
    { t: 7.98, p: [X, 0, Z - 0.5], yaw: 0, hands: "both", step: 0.45, low: 0.55, turn: -0.7, bend: 0.16 },
    { t: 8.3, p: [X + 0.05, 0, Z - 0.3], yaw: 0, hands: "both", step: 0.8, low: 0.35, turn: 0.5, bend: -0.1, nod: -0.25 },
    { t: 8.8, p: [X + 0.05, 0, Z - 0.3], yaw: 0, hands: "both", step: 0.8, low: 0.32, turn: 0.55, bend: -0.12, nod: -0.25 },
  ]);
  const k = kata([
    free([0, 4.6], (u, o) => {
      // along the rail and out onto the boards, held low
      o.p.set(-6.4 + 5.9 * u, 0.86 + 0.02 * Math.sin(u * 40), -1.7 + 1.35 * u);
      o.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-0.8, -0.45, -0.4).normalize(), new THREE.Vector3(-0.403, 0.893, -0.2).normalize(), new THREE.Vector3(0.4472, 0, -0.894)));
      o.q.normalize();
    }),
    lensHold(shot, [5.5, 7.15], [0.45, -0.2, -1.25], [-0.35, 0.92, -0.1], [-0.9, -0.35, 0.1]),
    pose(7.62, { p: [X - 0.34, 0.86, Z - 0.42], d: [-0.62, -0.5, -0.6], e: [-0.1, -0.7, 0.65] }, 7.95),
    swing({ t: [7.95, 8.55], c: [X, 1.32, Z - 0.3], from: [-0.72, -0.66, -0.1], through: [0.35, 0.72, 0.62], r: 0.5, hit: 0.48, past: 0.55, lag: 0.9 }),
    lensCut(shot, { t: [8.72, 9.06], c: [0.5, -0.6, -1.0], from: [0.5, 1, 0.1], through: [-0.9, 0.42, -0.1], r: 0.42, hit: 0.5, past: 1.0, lag: 0.6 }),
    lensCut(shot, { t: [9.12, 9.42], c: [-0.5, -0.6, -1.0], from: [-0.5, 1, 0.1], through: [0.9, 0.42, -0.1], r: 0.42, hit: 0.5, past: 1.0, lag: 0.6 }),
  ]);
  const sp = new Sparks(90, 3, [9, 6.4, 3.6], 77);
  p.scene.add(sp.mesh);
  const at = new THREE.Vector3(X + 0.55, 1.95, Z + 0.25);
  const toss = stock(p, score(p.place.env));
  return {
    toss,
    home: [0.02, 0.3],
    leave: crossed(shot(END, newShot()), { tilts: [33, -33], over: 1.7, hold: 0.36, back: 3, open: 62, slide: 0.05 }),
    pose: (u, o) => void k.at(u, o),
    loose: (u) => within(u, [[6.5, 7.05]], 0.35),
    man(u, s, time) {
      if (u > 8.7) return null;
      body.at(u, u > 4.7 && u < 7.2 ? null : s, time);
      return { see: "dark" };
    },
    aura: (u) => 0.22 + 0.7 * ease(span(u, 7.4, 7.9)),
    wake: (u) => (u > 7.4 ? 0 : 0.9),
    glint: (u) => (u > 7.6 && u < 7.95 ? (u - 7.6) * 3.4 - 0.05 : -9),
    ink(u, s) {
      s.bars = 0.085 * within(u, [[7.55, END + 0.6]], 0.35);
      s.lines = 0.5 * within(u, [[8.1, 8.3]], 0.1);
      s.c.set(0.52, 0.55);
      s.smear = 0.05 * pulse(u, HIT, 0.08, 0.16);
      impact(s, u - HIT, { len: 0.09, dark: true });
      shake(s, u - HIT, 0.012);
      impact(s, u - END, { len: 0.1, dark: true });
      shake(s, u - END, 0.014);
    },
    update(u) {
      const d = u - HIT, L = 17.6;
      // it stops where the edge crossed it, hangs there, and is gone up its own length
      lights.end = d < 0 ? 99 : L - 17.4 * ease(span(d, 0.18, 0.62));
      lights.k = d < 0 ? 1 : 0.02 + 0.55 * Math.exp(-d * 9);
      sp.at(d, at);
    },
  };
}
