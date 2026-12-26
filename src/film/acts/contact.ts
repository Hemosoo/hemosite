/**
 * Contact. This once he can be seen: a shape against the lights. The last cut
 * is the night itself, and there was a morning behind it. He leaves the sword
 * standing in the deck; it's yours. Every press on the sky opens it again.
 */
import * as THREE from "three";
import { Chips } from "../../blade/bits";
import { kata, pose, swing } from "../../blade/kata";
import { Body, type Man } from "../../blade/man";
import { clamp01, ease, span } from "../../stage/shot";
import type { PlaceScene } from "../../stage/types";
import type { Act } from "../rig";
import { STOPS } from "../script";
import { impact, pulse, shake, within } from "./kit";

export const PLANT = new THREE.Vector3(2.25, 0.6, -0.95);
export function contactAct(p: PlaceScene, man: Man): Act {
  const REST = STOPS[6].rests[0], HIT = 2.72, OPEN = 3.35, X = -0.42, Z = -1.35, IN = 5.02;
  // where he ends up: clear of the address, and still in the picture on a phone
  const LAST: [number, number, number] = [innerWidth < innerHeight ? 2.55 : 3.35, 0, -2.6];
  const slit = p.bits!.slit as { n: { value: THREE.Vector3[] }; c: { value: THREE.Vector3[] }; w: { value: THREE.Vector2[] } }, dawn = p.bits!.dawn as { value: number };
  const body = new Body(man, [
    { t: 0, p: [X, 0, Z], yaw: Math.PI, hands: "right", look: 0.1 },
    { t: 1.7, p: [X, 0, Z], yaw: Math.PI, hands: "right", look: 0.1 },
    { t: 2.2, p: [X, 0, Z], yaw: Math.PI, hands: "both", low: 0.5, step: 0.5, turn: 0.55, bend: 0.12 },
    { t: 2.42, p: [X, 0, Z], yaw: Math.PI, hands: "both", low: 0.55, step: 0.55, turn: 0.65, bend: 0.14 },
    { t: 2.85, p: [X, 0, Z - 0.1], yaw: Math.PI, hands: "both", low: 0.3, step: 0.8, turn: -0.5, bend: -0.14, nod: -0.2 },
    { t: 3.5, p: [X, 0, Z - 0.1], yaw: Math.PI, hands: "both", low: 0.28, step: 0.8, turn: -0.55, bend: -0.14, nod: -0.3 },
    { t: 3.9, p: [X, 0, Z], yaw: Math.PI - 0.5, hands: "right", low: 0, step: 0.1, nod: -0.1 },
    { t: 3.95, p: [X, 0, Z], yaw: Math.PI - 0.5, hands: "right", walk: true },
    { t: 4.85, p: [PLANT.x - 0.42, 0, PLANT.z - 0.25], yaw: 0.9, hands: "right", low: 0.05 },
    { t: IN, p: [PLANT.x - 0.42, 0, PLANT.z - 0.25], yaw: 0.9, hands: "right", low: 0.4, bend: 0.3, step: 0.3 },
    { t: 5.25, p: [PLANT.x - 0.42, 0, PLANT.z - 0.25], yaw: 1.0, hands: "none", low: 0, walk: true },
    { t: 7.2, p: LAST, yaw: Math.PI, hands: "none", look: 0.15 },
    { t: 7.5, p: LAST, yaw: Math.PI, hands: "none", look: 0.15 },
  ]);
  const down = { p: [PLANT.x, PLANT.y, PLANT.z] as [number, number, number], d: [0.06, -1, 0.05] as [number, number, number], e: [0.9, 0.05, 0.42] as [number, number, number] };
  const k = kata([
    pose(0, { p: [X - 0.3, 0.86, Z + 0.02], d: [-0.35, -0.72, -0.35], e: [-0.7, 0.3, -0.3] }, 1.7),
    pose(2.2, { p: [X - 0.36, 0.84, Z + 0.1], d: [-0.62, -0.52, 0.55], e: [0.1, -0.75, -0.62] }, 2.36),
    swing({ t: [2.36, 3.0], c: [X, 1.34, Z - 0.05], from: [-0.7, -0.6, 0.32], through: [0.24, 0.6, -0.76], r: 0.5, hit: 0.56, past: 0.62, lag: 1 }),
    pose(3.5, { p: [X + 0.4, 1.78, Z - 0.18], d: [0.72, 0.66, 0.1], e: [0.4, -0.5, 0.3] }, 3.55),
    pose(3.95, { p: [X + 0.42, 0.9, Z + 0.3], d: [0.5, -0.65, 0.4], e: [0.3, -0.5, -0.6] }, 4.0),
    pose(4.8, { ...down, p: [PLANT.x, 1.08, PLANT.z] }, 4.88),
    pose(IN, down, 99),
  ]);
  // the opening he makes: across the whole of the sky, down to the right
  const N0 = new THREE.Vector3(-0.33, 0.93, 0.27).normalize(), C0 = new THREE.Vector3(-0.02, 0.27, -1);
  C0.addScaledVector(N0, -C0.dot(N0)).normalize();
  slit.n.value[0].copy(N0);
  slit.c.value[0].copy(C0);
  const yours: { t: number; slot: number }[] = [];
  let slot = 0, taken = false, since = 0, last = 0, press = 0;
  const was = new THREE.Vector2(), v = new THREE.Vector3();
  const chips = new Chips({ n: 46, size: [0.003, 0.011], colours: ["#2b2119", "#4a3a2c"], long: 3, floor: 0.0, ambient: 0.35, each: (_i, r, q, w) => {
    const a = r() * 6.28;
    q.set(PLANT.x + Math.cos(a) * 0.03, 0.012, PLANT.z + Math.sin(a) * 0.03);
    w.set(Math.cos(a) * (0.3 + r() * 0.9), 0.8 + r() * 1.8, Math.sin(a) * (0.3 + r() * 0.9));
  } });
  p.scene.add(chips.mesh);
  return {
    home: [0.5, -0.2],
    pose: (u, o) => void k.at(u, o),
    loose: (u) => ease(span(u, REST - 0.4, REST - 0.1)),
    // it stands in the ground until you reach for it, and goes back there if you leave it alone
    kept(u, c) {
      if (u < REST - 0.3) {
        taken = false;
        since = last = c.time;
        press = c.clicks;
        return true;
      }
      const moved = Math.hypot(c.px - was.x, c.py - was.y) > 0.004;
      was.set(c.px, c.py);
      if (moved || c.clicks !== press) last = c.time;
      if (c.clicks !== press || (moved && c.has && c.time - since > 1.6)) taken = true;
      else if (c.time - last > 11) taken = false;
      press = c.clicks;
      return !taken;
    },
    open(dir, along) {
      slot = (slot % 3) + 1;
      const n = v.crossVectors(dir, along).normalize();
      if (n.y < 0) n.negate();
      slit.n.value[slot].copy(n);
      slit.c.value[slot].copy(dir);
      yours.push({ t: 0, slot });
    },
    man(u, s, time) {
      body.at(u, u < IN + 0.1 ? s : null, time);
      return { see: "seen" };
    },
    aura: (u) => (u > IN ? 0.12 : 0.2 + 0.75 * within(u, [[2.1, 2.9]], 0.5)),
    wake: (u) => (u > 2 && u < 3.3 ? 0 : 0.7),
    glint: (u) => (u > 2.0 && u < 2.36 ? (u - 2) * 3.2 - 0.05 : -9),
    ink(u, s) {
      s.bars = 0.085 * within(u, [[0.5, 4.6]], 0.7);
      s.c.set(0.5, 0.34);
      s.lines = 0.7 * within(u, [[2.52, 2.8]], 0.14);
      s.smear = 0.05 * pulse(u, HIT, 0.08, 0.16);
      impact(s, u - HIT, { len: 0.09, dark: true });
      shake(s, u - HIT, 0.012);
      shake(s, u - OPEN, 0.007);
      shake(s, u - IN, 0.004);
    },
    update(u, c) {
      const o = Math.max(0, u - OPEN), run = ease(clamp01(o / 0.16)), wide = 0.0012 * run + 0.105 * ease(clamp01((o - 0.3) / 1.9));
      slit.w.value[0].set(o > 0 ? wide * (1 + 0.03 * Math.sin(c.time * 0.5)) : 0, 0.06 + 0.86 * run);
      let more = 0;
      for (let i = yours.length - 1; i >= 0; i--) {
        const y = yours[i];
        y.t += c.dt;
        const w = ease(clamp01(y.t / 0.12)) * 0.0014 + 0.055 * ease(clamp01((y.t - 0.22) / 1.1)) * (1 - ease(clamp01((y.t - 9) / 5)));
        slit.w.value[y.slot].set(y.t > 14 || u < REST - 1 ? 0 : w, 0.05 + 0.42 * ease(clamp01(y.t / 0.12)));
        more = Math.max(more, w * 5);
        if (y.t > 14) yours.splice(i, 1);
      }
      dawn.value = ease(clamp01((o - 0.35) / 2)) * 0.8 + more;
      p.rim = [0.42 + 2.2 * dawn.value, 0.4 + 1.1 * dawn.value, 0.5 + 0.4 * dawn.value, 0, 0.4, -1];
      chips.at(u - IN);
    },
  };
}
