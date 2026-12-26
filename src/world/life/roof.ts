/**
 * Contact. A paper aeroplane folded from one of the press's sheets, thrown
 * out over the town from beside you: one when you arrive, one each time you
 * press, one when the address is copied. They settle on the square and stay.
 */
import * as THREE from "three";
import { ease, span } from "../../stage/shot";
import { LENGTH } from "../script";
import { add, at, page, plain } from "./parts";
import type { Beat, Kit, Life } from "./index";

/** The lamp on the table between the two chairs. */
export function lantern(k: Kit): Life {
  const root = new THREE.Group(), glass = plain(k, "tower", [0.6, 0.5, 0.36], 0.3, { emit: [4.6, 2.9, 1.35] });
  const g = add(root, new THREE.CylinderGeometry(0.106, 0.106, 0.13, 20, 1, true), glass, [-0.3, -15.6, 46.68], false);
  return {
    root, on: [70, 99],
    update({ time }) {
      g.scale.y = 1 + 0.02 * Math.sin(time * 5.3) * Math.sin(time * 1.7);
    },
  };
}

const MAX = 7;
export function planes(k: Kit): Life {
  const root = new THREE.Group(), m = plain(k, "tower", [0.95, 0.93, 0.88], 0.8, { two: true });
  m.map = page(5);
  // nose at −z; two wings with the sheet's own folds, and the keel under them
  const g = new THREE.BufferGeometry(), N = [0, 0, -2], P = [
    ...N, -0.09, 0.12, 1.5, -1.05, 0.34, 1.62, ...N, 1.05, 0.34, 1.62, 0.09, 0.12, 1.5,
    ...N, 0, -0.42, 1.42, -0.09, 0.12, 1.5, ...N, 0.09, 0.12, 1.5, 0, -0.42, 1.42,
    ...N, -1.05, 0.34, 1.62, -0.5, 0.29, 1.56, ...N, 0.5, 0.29, 1.56, 1.05, 0.34, 1.62,
  ];
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(P.flatMap((_, i) => (i % 3 ? [] : [0.5 + P[i] * 0.42, 0.5 - P[i + 2] * 0.24])), 2));
  g.computeVertexNormals();
  const air = Array.from({ length: MAX }, () => {
    const o = add(root, g, m);
    o.visible = false;
    o.scale.setScalar(1.15);
    return { o, t: -1, dur: 1, path: null as null | THREE.CatmullRomCurve3, bank: 0 };
  });
  let turn = 0, clicks = -1, next = 0.8, ask = 0;
  const send = () => void ask++;
  addEventListener("world:send", send);
  const throwOne = (b: Beat) => {
    const p = air[turn++ % MAX], r = () => Math.random() - 0.5;
    const from = b.cam.position.clone().add(new THREE.Vector3(5 + b.mx * 5, -5.5, -9).applyQuaternion(b.cam.quaternion));
    p.path = new THREE.CatmullRomCurve3([
      from, from.clone().add(new THREE.Vector3(5 + b.mx * 9, 3.5 + b.my * 5, -26).applyQuaternion(b.cam.quaternion)),
      at([21 + r() * 6, -34 + r() * 6, 52]), at([27 + r() * 5, -4, 46]), at([12, 15 + r() * 5, 38]), at([-13, 10 + r() * 5, 30]), at([-19 + r() * 3, -10, 21]), at([-13 + r() * 3, -25, 11]), at([-3 + r() * 5, -27.5 + r(), 3.6]), at([4.5 + r() * 7, -23.5 + r() * 5, 0.62]),
    ], false, "centripetal");
    p.t = 0;
    p.dur = 12.5 + r() * 2;
    p.bank = 0;
    p.o.visible = true;
  };
  const a = new THREE.Vector3(), d = new THREE.Vector3(), d2 = new THREE.Vector3();
  return {
    root, on: [75.6, 99], loose: true,
    update(b: Beat) {
      if (clicks < 0) clicks = b.clicks;
      const here = b.t > LENGTH - 0.6;
      next -= b.dt * (here ? 1 : 0);
      if (here && (b.clicks !== clicks || ask > 0 || next < 0)) {
        throwOne(b);
        next = 19 + Math.random() * 8;
        ask = 0;
      }
      clicks = b.clicks;
      for (const p of air) {
        if (p.t < 0 || !p.path) continue;
        p.t = Math.min(1, p.t + b.dt / p.dur);
        // quick off the hand, slow at the top, quicker as it comes down
        const s = p.t * 0.9 + 0.1 * ease(p.t), f = s + 0.035 * Math.sin(s * Math.PI * 2);
        p.path.getPointAt(Math.min(1, Math.max(0, f)), a);
        p.path.getTangentAt(Math.min(1, Math.max(0, f)), d);
        p.path.getTangentAt(Math.min(1, f + 0.02), d2);
        const land = span(p.t, 0.955, 1), yaw = Math.atan2(-d.x, -d.z), veer = d.x * d2.z - d.z * d2.x;
        p.bank += (-veer * 9 - p.bank) * Math.min(1, b.dt * 3);
        p.o.position.copy(a);
        p.o.position.y += Math.sin(b.time * 2.1 + p.dur * 9) * 0.25 * (1 - land) * ease(p.t * 5);
        p.o.rotation.set(Math.asin(Math.max(-1, Math.min(1, d.y))) * (1 - land) + land * -0.1, yaw, Math.max(-0.75, Math.min(0.75, p.bank)) * (1 - land) + land * 0.34, "YXZ");
      }
    },
    dispose() {
      removeEventListener("world:send", send);
    },
  };
}
