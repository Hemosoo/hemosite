/**
 * Penn: a campus gate in about eighty stones, hung in the air above its
 * plinth. It is lowered together piece by piece, in the order a mason would.
 * Afterwards any stone near the pointer slides out like a drawer to show it's
 * really separate; left alone, the machine tries one of them every so often.
 */
import * as THREE from "three";
import { loadPlace } from "../../stage/place";
import { look } from "../../stage/post";
import { clamp01, path } from "../../stage/shot";
import { letter, onFloor } from "../../stage/lettering";
import type { Ctx, LoadPlace } from "../../stage/types";
import { STOPS } from "../script";
import { leaves, motor, Spring, STAND, sun } from "./parts";

export const load: LoadPlace = async (gl) => {
  const place = await loadPlace({ name: "gate", paint: ["floor"], scored: { clay: [0.11, 0.036], slate: [0.13, 0.075] }, macro: { plas: 0.1, floor: 0.2, lime: 0.25, clay: 0.28, slate: 0.3 }, keys: [[0, -1, 8, 1], [0, 4, 8, 0.6], [-5, -6, 8, 0.6]] }, gl);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.74, 0.86, 1.05).multiplyScalar(2.2);
  scene.add(place.group);
  sun(scene, place, 12, "#ffeacd", [0, 1, 2.6], [8.6, 7.4], 3072);

  // the name on the floor you walk in over, drawn long so it stands up from the door
  const t = await letter([{ text: "Hemosoo Woo", x: 0.12, y: 0.36, size: 1.5, weight: 660, track: -0.04 }], 9.2, 1.7, 400);
  onFloor(place.u, t, -3.2, -5.7, 6.9, 3.5);

  type Row = number[];
  const rows = place.info.pieces as Row[];
  const stones = rows.map((r, i) => {
    const o = place.parts[`p${i}`], home = new THREE.Vector3(r[0], r[2], -r[1]), off = new THREE.Vector3(r[3], r[5], -r[4]);
    return { o, home, off, rot: new THREE.Euler(r[6], r[8], -r[7]), t0: 0.35 + (r[9] / 9.6) * 3.35, hang: !!r[10], s: new Spring(), out: new THREE.Vector3(Math.sign(home.x) * (Math.abs(home.x) > 1.5 ? 1 : 0), 0, Math.abs(home.x) > 1.5 ? 0.35 : 1).normalize(), ph: (i * 0.618) % 1 };
  });
  const cable = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0045, 0.0045, 1, 5, 1, true).translate(0, 0.5, 0), place.live({ color: [0.2, 0.2, 0.2], rough: 0.4, metal: 0.8 }), stones.length);
  cable.name = "cables";
  cable.frustumCulled = false;
  scene.add(cable);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler(), H = new THREE.Vector3(), W = new THREE.Vector3();
  const rest = STOPS[0].rests[0], end = STOPS[0].end;
  const shot = path([
    { t: 0, pos: [0.4, -10.7, 2.55], at: [0.3, 0, 2.75], mm: 20, ap: 0.05, focus: 9, rest: true },
    { t: 2.7, pos: [-2.6, -7.3, 1.2], at: [0.1, 0, 2.6], mm: 24, ap: 0.08 },
    { t: rest, pos: [3.3, -7.1, 1.42], at: [-2.1, 0, 2.38], mm: 24, ap: 0.08, rest: true },
    { t: 7.4, pos: [0.25, -3.6, 1.2], at: [0, 1, 1.35], mm: 25, ap: 0.12 },
    { t: 8.7, pos: [0, 0.8, 1.25], at: [0, 6, 1.35], mm: 24, ap: 0.08 },
    { t: 9.7, pos: [0, 5.0, 1.5], at: [0, 10, 1.5], mm: 24, ap: 0 },
    { t: end, pos: [0, 7.9 - STAND, 1.5], at: [0, 11, 1.5], mm: 24, ap: 0 },
  ]);
  const L = look({ exposure: 0.86, contrast: 1.06, saturation: 1.02, shadows: [0.004, 0.003, 0.002], highlights: [0, 0, 0], bloom: 0.025, vignette: 0.1, ao: 0.9, aoR: 0.5 });
  const exit = leaves(scene, [0, 7.9, 0], L.exposure);
  let test = 0, last = -1;
  return {
    scene, place, look: L, sway: 0.16, shot,
    update(c: Ctx) {
      const u = c.u, ray = c.ray.ray, still = !c.moving && Math.abs(u - rest) < 0.5;
      exit(1 - (u - 8.6) / 1.1);
      // the floor is wiped once the gate stands: the label takes over
      place.u.uPaintK.value = 0.95 * (1 - clamp01((u - 0.5) / 2));
      const slot = Math.floor(c.time / 4.2);
      if (slot !== last) {
        last = slot;
        test = Math.floor(Math.abs(Math.sin(slot * 12.9)) * stones.length);
      }
      const through = clamp01((u - 6.6) / 1.4) * (1 - clamp01((u - 9.2) / 0.6));
      stones.forEach((s, i) => {
        const k = clamp01((u - s.t0) / 1.5), a = motor(k * 1.25), b = motor((k - 0.3) / 0.7), open = 1 - b;
        // aloft, they turn a little in the air
        const w = c.time * 0.5 + s.ph * 6.28;
        P.set(s.home.x + s.off.x * (1 - a), s.home.y + s.off.y * (1 - b) + Math.sin(w) * 0.035 * open, s.home.z + s.off.z * (1 - a));
        E.set(s.rot.x * (1 - a) + Math.sin(w * 0.7) * 0.03 * open, s.rot.y * (1 - a) + Math.sin(w * 0.8 + 1) * 0.05 * open, s.rot.z * (1 - a) + Math.cos(w * 0.6) * 0.025 * open);
        let want = 0;
        if (k > 0.99) {
          if (c.has && still) want = Math.max(0, 1 - Math.sqrt(ray.distanceSqToPoint(H.copy(s.home))) / 0.62);
          else if (still && i === test && c.time / 4.2 - slot < 0.5) want = 0.62;
          // and the arch gives you room as you go through
          if (through && s.home.y < 2.3 && Math.abs(s.home.x) < 1.3) want = Math.max(want, through * 0.9);
        } else if (c.has && !c.moving) {
          // in the air the pointer nudges them away
          want = Math.max(0, 1 - Math.sqrt(ray.distanceSqToPoint(P)) / 1.1) * open;
        }
        const x = s.s.to(want * want, 60, 13, c.dt);
        if (k > 0.99 && through) P.x += Math.sign(s.home.x || 1) * x * 0.1;
        else if (k > 0.99) P.addScaledVector(s.out, x * 0.42);
        else P.addScaledVector(W.copy(P).sub(ray.origin).cross(ray.direction).cross(ray.direction).normalize(), -x * 0.45);
        s.o.position.copy(P);
        s.o.rotation.copy(E);
        // its cable: taut while it hangs, wound up once it's down
        const up = k > 0.99 ? clamp01((u - s.t0 - 1.5) / 0.9 + 0.02) : 0, foot = P.y + 0.12 + up * (8 - P.y);
        Q.identity();
        M.compose(H.set(P.x, foot, P.z), Q, S.set(s.hang ? 1 : 0, Math.max(0.001, 7.95 - foot), s.hang ? 1 : 0));
        cable.setMatrixAt(i, M);
      });
      cable.instanceMatrix.needsUpdate = true;
    },
  };
};
