/**
 * Amazon. Three summers, three cuts, no two alike: a run along the cords, a
 * cut thrown the length of the room into the wall of calls, and a lid taken
 * off the whole building at the height of the bench.
 */
import * as THREE from "three";
import { Sparks } from "../../blade/bits";
import { Cleave } from "../../blade/cleave";
import { free, kata, pose, swing } from "../../blade/kata";
import { Body, type Man } from "../../blade/man";
import { newShot } from "../../stage/shot";
import type { PlaceScene } from "../../stage/types";
import { across } from "../cuts";
import type { Act } from "../rig";
import { STOPS } from "../script";
import { impact, lensHold, onLens, pulse, shake, within } from "./kit";
import { parcel, stock } from "./props";

const RUN = [5.45, 6.12] as const, H = 1.47, THROW = 9.62, HIT = 9.86;
export function amazonAct(p: PlaceScene, man: Man): Act {
  const END = STOPS[1].end, shot = p.shot, B = p.bits!, wall = B.wall as THREE.Mesh;
  const body = new Body(man, [
    // through the cut, and on down the aisle
    { t: 0, p: [0.05, 0, 12.2], yaw: Math.PI, hands: "right", low: 0.25, step: 0.5, walk: true, bend: 0.1 },
    { t: 2.7, p: [0.1, 0, 7.4], yaw: Math.PI, hands: "none", look: 0.3 },
    { t: 4.5, p: [0.1, 0, 7.4], yaw: Math.PI, hands: "none", look: 0.5 },
    { t: 5.19, p: [-0.05, 0, 8.2], yaw: Math.PI, hands: "right", low: 0.6, step: 0.7, bend: 0.3 },
    { t: RUN[0], p: [-0.12, 0, 8.2], yaw: Math.PI, hands: "right", low: 0.7, step: 0.8, bend: 0.5, turn: -0.4, walk: true },
    { t: RUN[1] + 0.12, p: [-0.05, 0, 1.6], yaw: Math.PI, hands: "right", low: 0.6, step: 0.7, bend: 0.3 },
    { t: 6.6, p: [-0.05, 0, 1.6], yaw: Math.PI, hands: "none", low: 0.2 },
    { t: 8.7, p: [0.15, 0, -4.4], yaw: Math.PI, hands: "none" },
    { t: 9.2, p: [0.15, 0, -4.4], yaw: Math.PI, hands: "both", low: 0.5, step: 0.6, turn: -0.3, bend: 0.05 },
    { t: 9.65, p: [0.12, 0, -4.9], yaw: Math.PI, hands: "both", low: 0.75, step: 0.95, turn: 0.3, bend: 0.3 },
    { t: 10.3, p: [0.12, 0, -4.9], yaw: Math.PI, hands: "both", low: 0.7, step: 0.95, turn: 0.35, bend: 0.3 },
  ]);
  const near = (t0: number, t1: number, y: number) =>
    free([t0, t1], (u, o) => {
      // carried low beside him, edge out
      const z = 12.2 + (7.4 - 12.2) * u;
      o.p.set(-0.36, y + 0.02 * Math.sin(u * 22), z - 0.1);
      o.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-0.28, -0.42, 0.86).normalize(), new THREE.Vector3(-0.13, 0.9, 0.4).normalize(), new THREE.Vector3(-0.95, 0, -0.31)));
      o.q.normalize();
    });
  const k = kata([
    near(0, 2.4, 0.86),
    lensHold(shot, [3.3, 4.75], [0.5, -0.18, -1.3], [-0.35, 0.92, -0.1], [-0.9, -0.35, 0.1]),
    pose(5.22, { p: [-0.42, 1.3, 7.95], d: [-0.42, 0.18, 0.9], e: [-0.9, -0.1, -0.4] }, 5.32),
    // the point goes in and stays in, all the way down
    free([RUN[0], RUN[1]], (u, o) => {
      const z = 7.5 - 6.2 * u;
      o.p.set(-0.5, H - 0.02 + 0.012 * Math.sin(u * 40), z - 0.35);
      const d = new THREE.Vector3(-0.62, 0.02, 0.78).normalize(), e = new THREE.Vector3(-0.3, 0, -1), Z = e.clone().cross(d).normalize();
      o.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(d, Z.clone().cross(d), Z));
    }),
    pose(6.2, { p: [-0.2, 1.5, 0.7], d: [0.5, 0.6, 0.6], e: [0.6, 0.2, -0.7] }, 6.24),
    lensHold(shot, [7.2, 8.75], [0.55, -0.2, -1.4], [-0.35, 0.92, -0.1], [-0.9, -0.35, 0.1]),
    pose(9.2, { p: [0.42, 1.62, -4.55], d: [0.62, 0.62, 0.5], e: [0.5, -0.4, -0.75] }, 9.36),
    swing({ t: [9.36, 9.98], c: [0.12, 1.32, -4.85], from: [0.62, 0.8, 0.34], through: [-0.42, -0.56, -0.72], r: 0.5, hit: 0.44, past: 0.5, lag: 1.0 }),
    pose(10.4, { p: [-0.42, 0.95, -5.1], d: [-0.8, -0.45, -0.2], e: [-0.3, -0.7, 0.4] }, 10.5),
    lensHold(shot, [11.7, 13.15], [0.42, -0.16, -1.2], [-0.35, 0.92, -0.1], [-0.9, -0.35, 0.1]),
    // the lid: drawn back past the lens, then one flat line through everything
    free([14.35, 14.72], (_u, o, t) => {
      o.p.set(0.44, -0.075, -0.52);
      o.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0.86, 0.03, 0.5).normalize(), new THREE.Vector3(-0.026, 1, 0).normalize(), new THREE.Vector3(-0.5, 0, 0.86).normalize()));
      onLens(shot, t, o);
    }),
    free([14.8, 15.12], (u, o, t) => {
      const w = u < 0.5 ? 0.5 * Math.pow(u / 0.5, 2.6) : 1 - 0.5 * Math.pow((1 - u) / 0.5, 2.6), a = -0.52 + 3.3 * w, r = 0.52;
      o.p.set(Math.cos(a) * r * 0.9, -0.08, -0.35 - Math.sin(a) * r * 0.8);
      const d = new THREE.Vector3(Math.cos(a + 0.1), 0.0, -Math.sin(a + 0.1)), Z = new THREE.Vector3(0, 1, 0), e = new THREE.Vector3().crossVectors(Z, d);
      o.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(d, e.clone().negate(), Z.clone().negate()));
      onLens(shot, t, o);
    }),
  ]);
  // ── the run ──
  const from = new THREE.Vector3(-0.92, H, 7.3), to = new THREE.Vector3(-0.92, H, 1.3), D = RUN[1] - RUN[0];
  const sp = new Sparks(260, 3.2, [4.4, 5.6, 9], 5, { from, to, dur: D }, new THREE.Vector3(1.6, 0.6, 0.6));
  p.scene.add(sp.mesh);
  // ── the wall of calls, as a thing that can come down ──
  const g = new THREE.BoxGeometry(12, 3.25, 0.06), uv = g.attributes.uv as THREE.BufferAttribute, nz = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) if (nz.getZ(i) < 0.5) uv.setXY(i, 0.001, 0.001);
  g.clearGroups();
  const dark = new THREE.MeshStandardMaterial({ color: "#14171c", roughness: 0.5, metalness: 0.5, envMap: p.place.env, envMapIntensity: 0.5 });
  const W = wall.position, q = (x: number, y: number, a: number) => new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(-Math.sin(a), Math.cos(a), 0.12).normalize(), new THREE.Vector3(W.x + x, W.y + y, W.z));
  const blow = new Cleave(g, [wall.material as THREE.Material, dark], {
    planes: [q(0.4, 0.05, 0.56), q(0.4, 0.05, 0.56 + 0.1), q(-1.6, -0.2, -1.05), q(2.6, 0.5, 1.35), q(4.6, 0, -0.75)],
    at: W, floors: [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Plane(new THREE.Vector3(0, 0, 1), -(W.z - 0.35))],
    push: (c) => ({ wait: Math.abs(c.x - 0.4) * 0.05 + (c.y > W.y ? 0.12 : 0.02), v: new THREE.Vector3((c.x - W.x) * 0.12, 0.1, 0.5), w: new THREE.Vector3(0.25, 0, (c.x - 0.4) * -0.05) }),
    seconds: 3.2, bounce: 0.1,
  });
  p.scene.add(blow.group);
  const hot = new Sparks(120, 6, [5, 6.4, 10], 21, { from: new THREE.Vector3(-5, 0.6, W.z + 0.1), to: new THREE.Vector3(5.6, 4, W.z + 0.1), dur: 0.12 }, new THREE.Vector3(0, 1, 3));
  p.scene.add(hot.mesh);
  const o = new THREE.Vector3(0.1, 1.45, -5), n = new THREE.Vector3(-Math.sin(0.62), Math.cos(0.62), 0), f = new THREE.Vector3(0, 0.08, -1).normalize();
  const toss = stock(p, parcel(p.place.env));
  return {
    toss,
    home: (u) => (u < 6.3 ? [0.38, -0.1] : u < 10.5 ? [0.74, 0.3] : [0.1, 0.36]),
    leave: across(shot(END, newShot()), { tilt: 1.5, off: -0.075, over: 1.9, hold: 0.42, slide: 0.35, back: 2.2, open: [74, 9] }),
    pose: (u, out) => void k.at(u, out),
    loose: (u) => within(u, [[3.9, 4.45], [8.0, 8.65], [12.5, 13.05]], 0.4),
    man(u, s, time) {
      if (u > 10.9) return null;
      body.at(u, s, time);
      return { see: "glass" };
    },
    aura: (u) => 0.22 + 0.6 * pulse(u, 5.8, 0.5, 0.6) + 0.6 * pulse(u, THROW, 0.4, 0.7) + 0.75 * pulse(u, 14.9, 0.5, 0.5),
    wake: (u) => (u > 14.3 ? 0 : 0.9),
    glint: (u) => (u > 14.4 && u < 14.75 ? (u - 14.4) * 3.2 - 0.05 : -9),
    wave(u, w) {
      const d = u - THROW, r = 1 + 7.2 * Math.max(0, d) / (HIT - THROW);
      w.set(o, f, n, r, d > 0 && u < HIT + 0.05 ? 1.6 : 0, 0.42, 0.7);
    },
    ink(u, s) {
      s.bars = 0.085 * Math.max(within(u, [[5.2, 6.3]], 0.3), within(u, [[9.1, 10.2]], 0.35), within(u, [[14.3, END + 1.0]], 0.4));
      if (u > RUN[0] && u < RUN[1]) {
        s.lines = 0.55 * within(u, [[RUN[0] + 0.1, RUN[1] - 0.1]], 0.1);
        s.c.set(0.42, 0.5);
        shake(s, (u - RUN[0]) % 0.2, 0.004);
      }
      s.smear = 0.12 * pulse(u, RUN[1], 0.12, 0.12) + 0.05 * pulse(u, THROW + 0.05, 0.1, 0.25);
      impact(s, u - HIT, { len: 0.12 });
      shake(s, u - HIT, 0.012);
      impact(s, u - END, { len: 0.13 });
      shake(s, u - END, 0.01);
    },
    update(u) {
      B.sever.value = u < RUN[0] ? -1 : u - RUN[0];
      B.sevH.value = H;
      sp.at(u - RUN[0] + 0.02);
      const t = u - HIT;
      wall.visible = t < 0;
      blow.group.visible = t >= 0 && t < 5;
      if (blow.group.visible) blow.at(t < 0.35 ? t * 0.12 : 0.042 + (t - 0.35));
      hot.at(t);
    },
  };
}
