/**
 * The title and Penn, one room.
 *
 * It starts on a sheet of paper with a name on it. A blade comes through the
 * sheet and takes it apart; behind it the sword that did it hangs in the air
 * in eleven pieces over a gate in seventy. Both are put together: the sword
 * first, and then, as the last stones are lowered, it cuts the whole gate
 * across in one stroke. The upper half slides, every stone in its path open
 * and gilded, and settles back on a gold line. From then on the sword is yours.
 */
import * as THREE from "three";
import { kata, free, pose, type V3 } from "../../blade/kata";
import { loadPlace } from "../../stage/place";
import { look } from "../../stage/post";
import { clamp01, damp, ease, mmToFov, newShot, path, span } from "../../stage/shot";
import { letter, onFloor } from "../../stage/lettering";
import { at } from "../../stage/screens";
import type { Ctx, LoadPlace } from "../../stage/types";
import { STOPS } from "../script";
import { Cuts } from "../cuts";
import { holdAt, impact, jolt, lineCut, ready, yours } from "../moves";
import type { Act } from "../rig";
import type { Strip } from "../strip";
import { page } from "../wall";
import { motor, Spring, STAND, sun } from "./parts";

const Y = (x: number, y: number, z: number): V3 => [x, z, -y];
/** When the gate is struck, and along what line. */
const HIT = 4.25, A = at([-4.7, -0.7, 1.75]), B = at([4.7, -0.7, 4.0]);
const BIG = innerWidth / innerHeight < 0.9 ? 2.5 : 4.3;

export const load: LoadPlace = async (gl) => {
  const place = await loadPlace({ name: "gate", paint: ["floor"], scored: { clay: [0.11, 0.036], slate: [0.13, 0.075] }, macro: { plas: 0.1, floor: 0.2, lime: 0.25, clay: 0.28, slate: 0.3 }, keys: [[0, -1, 8, 1], [0, 4, 8, 0.6], [-5, -6, 8, 0.6]] }, gl);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.74, 0.86, 1.05).multiplyScalar(2.2);
  scene.add(place.group);
  sun(scene, place, 12, "#ffeacd", [0, 0, 2.6], [8.6, 7.6], 3072);
  const L = look({ exposure: 0.92, contrast: 1.24, saturation: 1.02, shadows: [0.004, 0.003, 0.002], highlights: [0, 0, 0], bloom: 0.025, vignette: 0.1, ao: 0.9, aoR: 0.5 });

  // the name on the floor you walk in over, drawn long so it stands up from the door
  const t = await letter([{ text: "Hemosoo Woo", x: 0.12, y: 0.36, size: 1.5, weight: 660, track: -0.04 }], 9.2, 1.7, 400);
  onFloor(place.u, t, -3.2, -5.7, 6.9, 3.5);
  // and on the sheet you see it through
  const tall = innerWidth / innerHeight < 0.9, k = tall ? 0.34 : 0.56, HS = tall ? 8.4 : 4.6;
  const sheet = await letter(tall ? [{ text: "Hemosoo", x: 2.5, y: HS / 2 + 0.06, size: k, weight: 620, align: "center", track: -0.05 }, { text: "Woo", x: 2.5, y: HS / 2 - 0.24, size: k, weight: 620, align: "center", track: -0.05 }] : [{ text: "Hemosoo Woo", x: 2.5, y: 2.14, size: k, weight: 620, align: "center", track: -0.05 }], 5, HS, tall ? 460 : 700);
  const EYE: V3 = [0.4, -10.7, 2.55], SHEET: V3 = [0.385, -8.8, 2.585];
  const name = page(scene, SHEET, L.exposure, "name", { w: 5, h: HS, text: sheet, quick: [0, 0.78, 0.96], wet: [0.42, 0.08, 0.08] }), T0 = -3.42;

  type Row = number[];
  const rows = place.info.pieces as Row[];
  const stones = rows.map((r, i) => {
    const o = place.parts[`p${i}`], home = new THREE.Vector3(r[0], r[2], -r[1]), off = new THREE.Vector3(r[3], r[5] * 1.45 + 1.7, -r[4]);
    o.position.copy(home);
    return { o, home, off, rot: new THREE.Euler(r[6], r[8], -r[7]), t0: 0.3 + (r[9] / 9.6) * 2.35, hang: !!r[10], s: new Spring(), out: new THREE.Vector3(Math.sign(home.x) * (Math.abs(home.x) > 1.5 ? 1 : 0), 0, Math.abs(home.x) > 1.5 ? 0.35 : 1).normalize(), ph: (i * 0.618) % 1 };
  });
  const DUR = 1.25;
  const cable = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0045, 0.0045, 1, 5, 1, true).translate(0, 0.5, 0), place.live({ color: [0.2, 0.2, 0.2], rough: 0.4, metal: 0.8 }), stones.length);
  cable.name = "cables";
  cable.frustumCulled = false;
  scene.add(cable);

  // ── the cut through all of it ──
  place.group.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  stones.forEach((s) => s.o.traverse((x) => void ((x as THREE.Mesh).isMesh && meshes.push(x as THREE.Mesh))));
  const cuts = new Cuts(place, meshes, { gap: 0.15, slip: 0.2, line: 0.012 }), way = B.clone().sub(A).normalize(), n = new THREE.Vector3(-way.y, way.x, 0).normalize();
  const great = cuts.cut(new THREE.Plane().setFromNormalAndCoplanarPoint(n, A), way, { fixed: true, D: way.clone().multiplyScalar(-0.42).addScaledVector(n, 0.17), under: 0 })!;
  cuts.warm(scene);

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler(), H = new THREE.Vector3(), W = new THREE.Vector3();
  const rest = STOPS[0].rests[0], end = STOPS[0].end;
  const shot = path([
    { t: 0, pos: EYE, at: [0.3, 0, 2.75], mm: 20, ap: 0.05, focus: 6.2, rest: true },
    { t: 2.5, pos: [-2.9, -8.2, 1.15], at: [0.1, 0, 2.7], mm: 23, ap: 0.08 },
    { t: 4.3, pos: [-1.2, -8.6, 1.1], at: [-0.2, 0, 2.75], mm: 22, ap: 0.06 },
    { t: rest, pos: [3.3, -7.1, 1.42], at: [-2.1, 0, 2.38], mm: 24, ap: 0.08, rest: true },
    { t: 7.4, pos: [0.25, -3.6, 1.2], at: [0, 1, 1.35], mm: 25, ap: 0.12 },
    { t: 8.7, pos: [0, 0.8, 1.25], at: [0, 6, 1.35], mm: 24, ap: 0.08 },
    { t: 9.7, pos: [0, 4.6, 1.5], at: [0, 10, 1.5], mm: 24, ap: 0 },
    { t: end, pos: [0, 7.9 - STAND, 1.5], at: [0, 11, 1.5], mm: 24, ap: 0 },
  ]);
  page(scene, [0, 7.9, 0], L.exposure, "blank").at(-9);

  // ── the sword ──
  const eye = at(EYE), [s0, s1, s2] = name.strokes, tip = 0.3;
  const move = kata([
    // behind the paper; its point comes through and is drawn down across the name
    free([-9, T0 + 0.5], (_u, out, u) => {
      const q = ease(span(u, T0, T0 + 0.42)), in_ = ease(span(u, T0 - 0.13, T0 - 0.02)) * (1 - ease(span(u, T0 + 0.43, T0 + 0.5)));
      out.p.lerpVectors(s0.a, s0.b, 0.02 + q * 0.96);
      const d = W.set(-0.18, 0.1, 1).normalize(), e = H.copy(s0.b).sub(s0.a).normalize(), X = d.clone().addScaledVector(e, -d.dot(e)).normalize(), z = e.clone().negate().cross(X).negate();
      out.q.setFromRotationMatrix(M.makeBasis(X, e.clone().negate(), z.crossVectors(X, e.clone().negate())));
      out.s = 1.15;
      out.p.addScaledVector(X, -0.712 * out.s + tip * in_ - 0.05 * (1 - in_));
      out.draw = 1;
    }),
    lineCut(s1.a, s1.b, eye, [T0 + 0.66, T0 + 0.97], { s: 1, near: 0.72, hit: 0.5 }),
    lineCut(s2.a, s2.b, eye, [T0 + 0.99, T0 + 1.28], { s: 1, near: 0.72, hit: 0.18, past: 0.8 }),
    pose(-1.15, { p: Y(0.42, -5.5, 2.12), d: [0.975, 0.2, 0.1], e: [0.2, -1, 0.12], s: BIG }, 1.6),
    // whole, it stands on end, and comes for the gate
    pose(2.75, { p: Y(-3.4, -3.9, 2.2), d: [-0.42, 0.86, 0.2], e: [-0.8, -0.35, -0.3], s: 3.9 }, 3.3),
    lineCut(A, B, at([-1.2, -8.6, 1.4]), [HIT - 0.42, HIT + 0.4], { s: 5.2, near: 0.78, tilt: 0.42, past: 0.75 }),
    ready(shot, [end - 0.45, end + 1]),
  ]);
  let snap = -9, mend = 0, seen = -1, shut = 0, since = 0;
  const sq = (x: number) => 1 + 1.7 * (x - 1) ** 3 + 0.7 * (x - 1) ** 2;
  const act: Act = {
    pose: (u, o) => void move.at(u, o),
    loose: yours([[-9, HIT + 0.5], [end - 0.4, end + 1]], 0.4),
    home: [0.62, -0.12],
    apart(u, i) {
      const off = clamp01(sq(motor((u + 1.0 - i * 0.045) / 0.5))) * +(u > -1.05), on = 1 - motor((u - 0.12 - i * 0.082) / 0.5);
      return Math.min(off, on) * (1 - shut);
    },
    hang: (u) => ease(span(u, -0.9, -0.45)) * (1 - ease(span(u, 0.35, 0.8))),
    glint: (u) => (u > 1.35 && u < 2.4 ? (u - 1.4) * 1.5 : shut > 0.98 ? (performance.now() / 1000 - snap - 0.5) * 2 : Math.abs(u) < 0.05 ? ((performance.now() / 1000) % 6.5) * 0.55 - 0.4 : -9),
    aura: (u) => (u < -2 ? 0.35 : u < 1.2 ? 0 : u < 3.4 ? 0.35 * ease(span(u, 1.2, 2.2)) : 0.8),
    wake: (u) => (u < -1.2 || u > 1.5 ? 0.8 : 0),
    invites: [{ at: at([-1.1, -1.2, 1.75]), tilt: -5 }],
    // the name cut, the gate cut, and the three drawings of that
    holds: [holdAt(T0 + 0.83, 0.05, 0.2), holdAt(HIT, 0.04), { a: HIT + 0.04, b: HIT + 0.6, s: 0.78 }],
    ink(u, s) {
      impact(s, u - (T0 + 0.83), { len: 0.05, first: 0.02 });
      jolt(s, u - (T0 + 0.83), 0.008);
      impact(s, u - HIT, { len: 0.05, first: 0.03 });
      jolt(s, u - HIT, 0.012);
      if (u > HIT - 0.12 && u < HIT + 0.05) s.smear = 0.05 * (1 - Math.abs(u - HIT + 0.03) / 0.12);
    },
    cut: (s) => void cuts.cut(s.plane, s.along),
  };
  // ── three drawings of one stroke ──
  const wide = newShot(), close = newShot(), under = newShot();
  Object.assign(wide, { pos: at([0.6, -10.6, 3.2]), at: at([0, 0, 3.2]), fov: mmToFov(30) });
  const strip = (u: number): Strip | null => {
    const d = u - HIT;
    if (d < 0.04 || d > 0.66) return null;
    const drift = d * 0.5;
    close.pos.copy(at([-2.5 + drift, -2.3, 1.95]));
    close.at.copy(at([-1.3 + drift, 0, 2.62]));
    close.fov = 42;
    under.pos.copy(at([3.1 - drift, -2.6, 0.75]));
    under.at.copy(at([2.5 - drift, 0.4, 3.25]));
    under.fov = 50;
    return { k: Math.min(ease(span(d, 0.04, 0.1)), 1 - ease(span(d, 0.56, 0.66))), cuts: [[0, 0.44, 1, 0.68], [0.46, 0, 0.58, 1]], shots: [wide, close, under], inked: [1, 0, d < 0.3 ? 1 : 0] };
  };
  let test = 0, last = -1;
  return {
    scene, place, look: L, sway: 0.16, shot, act, strip,
    update(c: Ctx) {
      const u = c.u, ray = c.ray.ray, still = !c.moving && Math.abs(u - rest) < 0.5;
      name.at(u - T0);
      // at the title a press puts the sword together for a moment
      if (seen < 0) seen = c.clicks;
      if (c.clicks !== seen && Math.abs(u) < 0.05 && performance.now() / 1000 - snap > 2.6) snap = performance.now() / 1000;
      seen = c.clicks;
      const sn = performance.now() / 1000 - snap;
      shut = u > -0.05 && u < 0.4 ? motor(sn / 0.42) * (1 - motor((sn - 1.5) / 0.9)) : 0;
      // the floor is wiped once the gate stands: the label takes over
      place.u.uPaintK.value = 0.95 * (1 - clamp01((u - 0.5) / 2));
      const slot = Math.floor(c.time / 4.2);
      if (slot !== last) {
        last = slot;
        test = Math.floor(Math.abs(Math.sin(slot * 12.9)) * stones.length);
      }
      // struck: nothing, then all of it at once; and after a while it closes on its own
      const d = u - HIT;
      mend = still ? damp(mend, +(c.time - since > 2.4), 1.7, c.dt) : u < HIT ? 0 : mend;
      if (!still) since = c.time;
      great.open = d < 0 ? 0 : (0.1 * (1 - Math.exp(-d / 0.02)) + 0.9 * motor((d - 0.3) / 1.0)) * (1 - motor(mend * 1.04));
      great.seam = d < 0 ? 0 : ease(span(mend, 0.8, 0.98));
      const through = clamp01((u - 6.6) / 1.4) * (1 - clamp01((u - 9.2) / 0.6)), quiet = !cuts.busy && great.open < 0.02;
      stones.forEach((s, i) => {
        const k = clamp01((u - s.t0) / DUR), a = motor(k * 1.25), b = motor((k - 0.3) / 0.7), open = 1 - b;
        // aloft, they turn a little in the air
        const w = c.time * 0.5 + s.ph * 6.28;
        P.set(s.home.x + s.off.x * (1 - a), s.home.y + s.off.y * (1 - b) + Math.sin(w) * 0.035 * open, s.home.z + s.off.z * (1 - a));
        E.set(s.rot.x * (1 - a) + Math.sin(w * 0.7) * 0.03 * open, s.rot.y * (1 - a) + Math.sin(w * 0.8 + 1) * 0.05 * open, s.rot.z * (1 - a) + Math.cos(w * 0.6) * 0.025 * open);
        let want = 0;
        if (k > 0.99) {
          if (still && quiet && i === test && c.time / 4.2 - slot < 0.5) want = 0.62;
          // the arch gives you room as you go through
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
        const up = k > 0.99 ? clamp01((u - s.t0 - DUR) / 0.6 + 0.02) : 0, foot = P.y + 0.12 + up * (8 - P.y);
        Q.identity();
        M.compose(H.set(P.x, foot, P.z), Q, S.set(s.hang ? 1 : 0, Math.max(0.001, 7.95 - foot), s.hang ? 1 : 0));
        cable.setMatrixAt(i, M);
      });
      cable.instanceMatrix.needsUpdate = true;
      place.group.updateMatrixWorld();
      cuts.update(c.dt);
    },
  };
};
