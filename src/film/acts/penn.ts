/**
 * Penn. The first cut is the smallest thing in the film: one leaf, in front
 * of the lens. The second is the largest: the quad, sky and all.
 */
import * as THREE from "three";
import { Body, type Man } from "../../blade/man";
import { kata, newPose, swing, warp } from "../../blade/kata";
import { slice } from "../../blade/slice";
import { ease, newShot, span } from "../../stage/shot";
import type { PlaceScene } from "../../stage/types";
import { across } from "../cuts";
import type { Act } from "../rig";
import { STOPS } from "../script";
import { impact, lensCut, lensHold, onLens, onScreen, pulse, shake, sheath, within } from "./kit";
import { leaf, stock } from "./props";
import { leafGeometry, leafMaterial } from "./leaf";

export const WIDE = 8.15;
export function pennAct(p: PlaceScene, man: Man): Act {
  const END = STOPS[0].end, CUT = 2.62, shot = p.shot;
  const body = new Body(man, [
    { t: -9, p: [1.35, 0, 21.4], yaw: 2.75, hands: "left", turn: -0.25, look: -0.35, nod: 0.12 },
    { t: 0.5, p: [1.35, 0, 21.4], yaw: 2.75, hands: "left", turn: -0.25, look: -0.35, nod: 0.12 },
    { t: 1.1, p: [1.35, 0, 21.4], yaw: 2.4, hands: "draw", low: 0.35, step: 0.4 },
    { t: 4.0, p: [0.1, 0, 6.4], yaw: 0, hands: "none", look: 0.2 },
    { t: 6.3, p: [0.1, 0, 6.4], yaw: 0, hands: "none", look: 0.2 },
    { t: 6.31, p: [0.1, 0, 14.0], yaw: 0, hands: "draw", low: 0.25, step: -0.35, nod: 0.25 },
    { t: 7.0, p: [0.1, 0, 14.0], yaw: 0.12, hands: "draw", low: 0.7, step: -0.75, turn: 0.35, bend: 0.3, nod: -0.1 },
    { t: 8.2, p: [0.1, 0, 14.0], yaw: 0.16, hands: "draw", low: 0.8, step: -0.8, turn: 0.45, bend: 0.32, nod: -0.15 },
    { t: 8.55, p: [0.0, 0, 14.5], yaw: -0.2, hands: "right", low: 0.7, step: -1.0, turn: -0.75, bend: 0.12, nod: -0.05 },
    { t: 9.0, p: [0.0, 0, 14.5], yaw: -0.25, hands: "right", low: 0.7, step: -1.0, turn: -0.9, bend: 0.1 },
  ]);
  const k = kata([
    sheath(body, 0, [-9, 0.62], 0, 0),
    sheath(body, 0, [0.62, 0.95], 0, 1.02, (x) => x * x),
    lensCut(shot, { t: [2.05, 3.0], c: [0.44, -0.5, -0.6], from: [0.62, 1, -0.1], through: [-0.62, 0.72, 0.02], r: 0.34, hit: 0.6, past: 0.95, lag: 0.7 }),
    lensHold(shot, [3.6, 5.85], [0.62, -0.2, -1.5], [-0.35, 0.92, -0.1], [-0.9, -0.35, 0.1]),
    sheath(body, 7.0, [6.32, 6.95], 1.02, 0, (x) => 1 - (1 - x) ** 3),
    sheath(body, 8.1, [7.2, 7.72], 0, 0),
    sheath(body, 8.1, [7.72, 7.8], 0, 0.035),
    sheath(body, 8.2, [8.2, 8.3], 0.035, 1, (x) => x * x),
    swing({ t: [8.3, 8.83], c: [0.05, 1.2, 14.45], from: [0.55, -0.18, -0.8], through: [-0.12, 0.05, 1], r: 0.5, hit: 0.42, past: 0.62, lag: 0.9 }),
  ]);
  // ── the leaf ──
  const mat = leafMaterial(), pl = new THREE.Plane(new THREE.Vector3(-0.42, 0.9, 0.05).normalize(), 0.004);
  const h = slice(leafGeometry(), pl), whole = new THREE.Group(), halves = [h.over!, h.under!].map((x) => new THREE.Mesh(x, [mat, mat]));
  whole.add(...halves);
  p.scene.add(whole);
  const slow = warp([[CUT, 0], [CUT + 0.35, 0.05], [CUT + 0.9, 0.2], [CUT + 1.9, 1.15], [CUT + 3, 2.4]]), P = newPose(), n = pl.normal, him = new THREE.Vector3(0, 1.15, 14.4);
  const toss = stock(p, leaf());
  return {
    toss,
    home: [0.5, -0.12],
    leave: across(shot(END, newShot()), { tilt: 20, off: 0.12, over: 1.9, hold: 0.45, slide: 0.9, back: 7, open: [88, 52] }),
    pose: (u, o) => void k.at(u, o),
    loose: (u) => within(u, [[-0.4, 0.05], [4.6, 5.65]], 0.4),
    kept: (u, c) => u < 1 && !c.has,
    scab: (u) => (u < 1.2 || u > 6.3 ? 1 : 0),
    man(u, s, time) {
      body.at(u, u > 1.2 && u < 6.3 ? null : s, time);
      return { see: "glass", saya: body.saya };
    },
    hide: (u) => u > 6.3 && u < 7.72,
    aura: (u) => (u < 1 ? 0 : u < 6 ? 0.25 + 0.35 * pulse(u, CUT, 0.5, 0.8) : ease(span(u, 7.72, 8.2)) * 0.9 + 0.35 * ease(span(u, 8.25, 8.35))),
    wake: (u) => (u < 0.9 || (u > 6.2 && u < 8.2) ? 0 : 0.9),
    glint: (u) => (u > 7.7 && u < 8.2 ? 0.02 + (u - 7.7) * 0.02 : u > 2 && u < 3 ? (u - 2) * 1.4 : -9),
    ink(u, s) {
      s.bars = 0.085 * ease(span(u, 5.9, 6.5)) * (1 - ease(span(u, END + 0.9, END + 1.5)));
      if (u > WIDE) onScreen(him, camOf(shot, u), s.c);
      s.lines = 0.7 * ease(span(u, 8.18, 8.4)) * (1 - ease(span(u, 8.6, 9)));
      s.smear = 0.08 * pulse(u, 8.5, 0.12, 0.2);
      impact(s, u - 8.52, { len: 0.085, first: 0.04 });
      impact(s, u - END);
      shake(s, u - END, 0.012);
    },
    update(u) {
      p.place.u.uPool.value.set(0.1, 15.6, 2.3, u > 6.2 && u < 14 ? 1 : 0);
      const live = u > 0.2 && u < 5.4;
      whole.visible = live;
      if (!live) return;
      // it comes down past the lens, rocking, and hangs there as the blade arrives
      const d = Math.min(0, u - CUT), a = u < CUT ? d : slow(u), sway = Math.sin(d * 2.6) * 0.16 * Math.min(1, -d);
      P.p.set(0.018 + sway + (u < CUT ? 0 : 0.012 * a), -0.008 - d * 0.2 + (u < CUT ? 0 : -0.05 * a * a), -0.5);
      P.q.setFromEuler(new THREE.Euler(-0.35 + d * 1.1, 0.5 + d * 0.9, 0.35 + sway * 2.4));
      onLens(shot, u, P);
      whole.position.copy(P.p);
      whole.quaternion.copy(P.q);
      halves.forEach((m, i) => {
        const s = i ? -1 : 1, t = Math.max(0, a);
        if (u < CUT) return void (m.position.set(0, 0, 0), m.quaternion.identity());
        m.position.copy(n).multiplyScalar(s * (0.02 * (1 - Math.exp(-t * 14)) + 0.05 * t)).add(new THREE.Vector3(s * 0.02 * t, -0.16 * t * t * (i ? 1.2 : 0.8), 0.03 * t * s));
        m.quaternion.setFromEuler(new THREE.Euler(s * 1.3 * t, 0.9 * t, s * 1.6 * t));
      });
    },
  };
}
const cam = new THREE.PerspectiveCamera(40, 1.78), S = newShot();
function camOf(shot: PlaceScene["shot"], u: number) {
  shot(u, S);
  cam.fov = S.fov;
  cam.position.copy(S.pos);
  cam.lookAt(S.at);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  return cam;
}
