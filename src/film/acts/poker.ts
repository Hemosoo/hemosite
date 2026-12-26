/** Poker. Seven cards in the air, and one line that goes through every one of them. */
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
import { chip, stock } from "./props";

const HAND: [string, number, number, number, number, number, number][] = [
  // which, where it hangs, and how it is turned: tilt back, swing, roll
  ["Kd", 0.02, 1.36, 0.98, 0, 0, Math.PI / 2],
  ["9c", -0.33, 1.33, 0.7, 0.25, 0.35, 0.5],
  ["2c", 0.34, 1.4, 0.64, -0.2, -0.4, -0.35],
  ["10s", -0.15, 1.41, 0.4, 0.3, 0.1, 1.1],
  ["Ah", 0.2, 1.31, 0.34, -0.25, -0.2, 0.2],
  ["7d", -0.52, 1.37, 0.3, 0.1, 0.5, -0.7],
  ["6h", 0.56, 1.36, 0.28, 0.2, -0.55, 0.8],
];
export function pokerAct(p: PlaceScene, man: Man): Act {
  const END = STOPS[5].end, shot = p.shot, HIT = 6.9, card = p.bits!.card as (c: string) => THREE.Group, FELT = p.bits!.felt as number;
  const slow = warp([[HIT - 0.1, HIT - 0.1], [HIT, HIT], [HIT + 0.12, HIT + 0.05], [END, HIT + 0.2], [END + 2, HIT + 0.45]]);
  const n = new THREE.Vector3(-0.3, 0.95, 0.04).normalize(), O = new THREE.Vector3(0.02, 1.36, 0.98);
  const body = new Body(man, [
    { t: 0, p: [0.55, 0, 1.9], yaw: Math.PI, hands: "none", look: -0.2 },
    { t: 5.7, p: [0.55, 0, 1.9], yaw: Math.PI, hands: "none", look: -0.2 },
    { t: 6.3, p: [0.45, 0, 1.75], yaw: Math.PI, hands: "both", step: 0.4, low: 0.2, turn: -0.6 },
    { t: 6.62, p: [0.45, 0, 1.75], yaw: Math.PI, hands: "both", step: 0.4, low: 0.25, turn: -0.75 },
    { t: 6.98, p: [0.4, 0, 1.6], yaw: Math.PI, hands: "both", step: 0.7, low: 0.45, turn: 0.5, bend: 0.14 },
    { t: 7.4, p: [0.4, 0, 1.6], yaw: Math.PI, hands: "both", step: 0.7, low: 0.45, turn: 0.6, bend: 0.14 },
  ]);
  const k = kata([
    lensHold(shot, [0, 5.55], [0.42, -0.16, -1.2], [-0.35, 0.92, -0.1], [-0.9, -0.35, 0.1]),
    pose(6.25, { p: [0.86, 1.38, 1.62], d: [0.8, 0.42, 0.42], e: [0.3, -0.75, -0.55] }, 6.6),
    swing({ t: [6.6, 7.18], c: [0.34, 1.4, 1.62], from: [0.93, 0.32, 0.28], through: [-0.1, 0.02, -0.99], r: 0.46, hit: 0.5, past: 0.9, lag: 0.9 }),
    free([7.5, 9], (_u, o) => {
      o.p.set(-0.75, 1.3, 1.9);
      o.q.setFromEuler(new THREE.Euler(0, 2.6, -0.2));
    }),
  ]);
  const cards = HAND.map(([c, x, y, z, a, b, r], i) => {
    const src = card(c), root = new THREE.Group(), at = new THREE.Vector3(x, y, z);
    // the line decides how high each one hangs
    at.y = O.y - ((x - O.x) * n.x + (z - O.z) * n.z) / n.y + (i ? (y - 1.36) * 0.35 : 0);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, r)).premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(a, b, 0))).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2));
    const ln = n.clone().applyQuaternion(q.clone().invert()), pl = new THREE.Plane(ln, -ln.dot(O.clone().sub(at).applyQuaternion(q.clone().invert())));
    src.updateMatrixWorld(true);
    const halves = [new THREE.Group(), new THREE.Group()];
    for (const m of src.children as THREE.Mesh[]) {
      const s = slice(plain(m.geometry, m.matrixWorld), pl, { cap: false });
      [s.over, s.under].forEach((g, j) => {
        if (!g) return;
        const x = new THREE.Mesh(g, m.material);
        x.castShadow = true;
        halves[j].add(x);
      });
    }
    root.add(...halves);
    root.visible = false;
    p.scene.add(root);
    return { root, halves, at, q, n: ln, i };
  });
  const from = new THREE.Vector3(), spin = new THREE.Quaternion(), ax = new THREE.Vector3(), lamp = { from: new THREE.Vector3(1.0, 0.95, 3.0), at: new THREE.Vector3(0.1, 1.5, 1.2), fov: 60, k: 0 };
  const toss = stock(p, chip(p.place.env));
  return {
    toss,
    home: [0.42, 0.16],
    leave: across(shot(END, newShot()), { tilt: 17.5, off: 0, over: 1.8, hold: 0.3, slide: 0.004, back: 0.12, open: [86, 74] }),
    pose: (u, o) => void k.at(u > HIT ? HIT + (u - HIT) * 0.8 : u, o),
    loose: (u) => within(u, [[4.6, 5.5]], 0.35),
    man(u, s, time) {
      if (u > 7.4 || u < 5.6) return null;
      body.at(u, u < 5.75 ? null : s, time);
      lamp.k = 0.75 * within(u, [[6.2, 7.2]], 0.3);
      return { see: "glass", lamp: lamp.k > 0.01 ? lamp : undefined };
    },
    aura: (u) => 0.22 + 0.7 * within(u, [[6.4, 7.0]], 0.4),
    wake: (u) => (u > 6.4 ? 0 : 0.9),
    glint: (u) => (u > 6.3 && u < 6.6 ? (u - 6.3) * 3.8 - 0.05 : -9),
    ink(u, s) {
      s.bars = 0.085 * within(u, [[5.9, END + 0.6]], 0.4);
      s.straight = 1;
      s.dir.set(0.95, 0.31);
      s.c.set(0.5, 0.42);
      s.lines = 0.7 * within(u, [[6.78, 6.98]], 0.12);
      impact(s, u - HIT, { len: 0.09, dark: true });
      if (s.page) s.straight = 1;
      shake(s, u - HIT, 0.01);
      impact(s, u - END, { len: 0.09, dark: true });
      s.smear = 0.05 * pulse(u, HIT, 0.08, 0.16);
    },
    update(u) {
      const a = u > HIT - 0.1 ? slow(u) : u;
      for (const c of cards) {
        const t0 = 5.62 + c.i * 0.045, T = HIT - t0, q = (a - t0) / T;
        c.root.visible = q > 0 && u < END + 1.8;
        if (!c.root.visible) continue;
        // off the felt together; each gets to its place just as the edge does
        from.set(-0.06 + c.i * 0.02, FELT + 0.004, 0.1);
        const e = 1 - Math.pow(1 - Math.min(1, q), 2.2);
        c.root.position.lerpVectors(from, c.at, e);
        c.root.position.y += (q > 1 && c.i ? -(q - 1) * 0.12 : 0) + 0.12 * Math.sin(Math.PI * Math.min(1, q)) * (c.i % 2 ? 1 : 0.4);
        spin.setFromAxisAngle(ax.set(Math.sin(c.i * 2.4), 0.4, Math.cos(c.i * 1.7)).normalize(), (q < 1 ? 1 - q : c.i ? (1 - q) * 0.12 : 0) * (5 + c.i * 1.3));
        c.root.quaternion.copy(c.q).premultiply(spin);
        const s = Math.max(0, u - HIT), g = c.i ? 0.004 * ease(span(s, 0, 0.12)) + 0.018 * Math.max(0, a - HIT) * 4 : 0.0004 * ease(span(s, 0, 0.1));
        c.halves.forEach((h, j) => {
          h.position.copy(c.n).multiplyScalar((j ? -1 : 1) * g);
          h.quaternion.setFromAxisAngle(ax.set(1, 0, 0), c.i ? (j ? -1 : 1) * g * 9 : 0);
        });
      }
    },
  };
}
