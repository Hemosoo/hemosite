/**
 * The title and Penn, one room.
 *
 * It opens on a stage print two storeys tall. The sword falls out of the sky,
 * comes through the paper and cuts it corner to corner, trailing five silks;
 * the lower half swings down from the one corner that still holds. That is
 * the title. Then the print is hoisted away, the gate that hung behind it in
 * seventy pieces is put together, and as the last stones land the sword cuts
 * all of it across in one stroke. The hats go up. The upper half slides,
 * every stone in its path open and gilded, and settles back on a gold line.
 * From then on the sword is yours.
 */
import * as THREE from "three";
import { aim, kata, free, newPose, pose, type V3 } from "../../blade/kata";
import type { Lead } from "../../blade/silks";
import { loadPlace } from "../../stage/place";
import { look } from "../../stage/post";
import { clamp01, damp, ease, mmToFov, newShot, path, span } from "../../stage/shot";
import { at } from "../../stage/screens";
import type { Ctx, LoadPlace } from "../../stage/types";
import { STOPS } from "../script";
import { Cuts } from "../cuts";
import { holdAt, impact, jolt, lineCut, ready, yours } from "../moves";
import type { Act } from "../rig";
import type { Strip } from "../strip";
import { CROSS, print } from "../print";
import { page } from "../wall";
import { heyday } from "./heyday";
import { motor, Spring, STAND, sun } from "./parts";

const Y = (x: number, y: number, z: number): V3 => [x, z, -y];
/** When the gate is struck, and along what line. */
const HIT = 4.25, A = at([-4.7, -0.7, 1.75]), B = at([4.7, -0.7, 4.0]);
/** When the blade meets the paper, and how it comes: down to the right and out towards you. */
const T0 = -2.35, WAY = at([0.8, -0.4, -0.4]).normalize(), EDGE = at([-0.3, -0.62, 0.8]);
const NARROW = innerWidth / innerHeight < 0.9, BIG = NARROW ? 2.6 : 3.9;

export const load: LoadPlace = async (gl) => {
  const place = await loadPlace({ name: "gate", envK: 0.45, scored: { clay: [0.11, 0.036], slate: [0.13, 0.075] }, macro: { plas: 0.1, floor: 0.2, lime: 0.25, clay: 0.28, slate: 0.3 }, keys: [[0, -1, 8, 1], [0, 4, 8, 0.6], [-5, -6, 8, 0.6]] }, gl);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.74, 0.86, 1.05).multiplyScalar(2.2);
  scene.add(place.group);
  sun(scene, place, 12, "#ffeacd", [0, 0, 2.6], [8.6, 7.6], 3072);
  const L = look({ exposure: 0.66, contrast: 1.33, saturation: 1.42, shadows: [0.004, 0.003, 0.002], highlights: [0, 0, 0], bloom: 0.025, vignette: 0.1, ao: 0.9, aoR: 0.5 });

  const EYE: V3 = [0.35, -10.75, 2.2], paper = await print(place);
  scene.add(paper.group);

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
  const hats = heyday(scene, place, HIT);

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler(), H = new THREE.Vector3(), W = new THREE.Vector3();
  const rest = STOPS[0].rests[0], end = STOPS[0].end;
  const shot = path([
    // on the print, until it's cut; then back far enough to see what did it
    { t: -4.6, pos: [-1.5, -8.2, 3.7], at: [-1.0, -4.3, 4.0], mm: 28, ap: 0.03, focus: 3.9 },
    { t: T0, pos: [-0.9, -9.0, 3.1], at: [-0.85, -4.3, 3.55], mm: 25, ap: 0.03, focus: 4.6 },
    { t: 0, pos: EYE, at: [0.05, 0, 3.05], mm: 21, ap: 0.03, focus: 5.6, rest: true },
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
  const LS = 0.735 * BIG, tipAt = at(NARROW ? [1.25, -7.05, 1.5] : [3.22, -7.05, 1.3]), hung = tipAt.clone().addScaledVector(WAY, -LS), sky = at([-13, 7, 15.5]), g0 = new THREE.Vector3(), g1 = new THREE.Vector3();
  let clock = 0, gust = 0, seen = -1;
  const fall: Parameters<typeof free>[1] = (_k, out, u) => {
    // out of the sky; along the cut with the point through the paper; then through after it, and it hangs there
    const q = (u - T0) / CROSS;
    g0.copy(paper.a).addScaledVector(WAY, -0.62 * LS);
    g1.copy(paper.b).addScaledVector(WAY, -0.44 * LS);
    if (q < 0) out.p.lerpVectors(g0, sky, clamp01(-q * CROSS / 0.55));
    else if (q < 1) out.p.lerpVectors(g0, g1, q);
    else {
      const k = 1 - Math.exp(-(u - T0 - CROSS) * 5.5), still = ease(span(u, T0 + 0.7, T0 + 1.9));
      out.p.lerpVectors(g1, hung, k);
      out.p.x += Math.sin(clock * 0.5) * 0.045 * still;
      out.p.y += Math.sin(clock * 0.73 + 1) * 0.06 * still;
      out.p.addScaledVector(WAY, gust * 0.25 * Math.sin(clock * 9) * still);
    }
    const w = ease(span(u, T0 + 0.7, T0 + 1.9));
    aim(W.copy(WAY).add(H.set(0.02 * Math.sin(clock * 0.6) * w, 0.035 * Math.sin(clock * 0.47 + 2) * w, 0)), H.copy(EDGE), out.q);
    out.s = BIG;
    out.draw = 1;
  };
  const move = kata([
    free([-9, 0.4], fall),
    // it stands on end, and comes for the gate
    pose(2.75, { p: Y(-3.4, -3.9, 2.2), d: [-0.42, 0.86, 0.2], e: [-0.8, -0.35, -0.3], s: 3.9 }, 3.3),
    lineCut(A, B, at([-1.2, -8.6, 1.4]), [HIT - 0.42, HIT + 0.4], { s: 5.2, near: 0.78, tilt: 0.42, past: 0.75 }),
    ready(shot, [end - 0.45, end + 1]),
  ]);
  // ── the silks behind it: down out of the sky, through the cut, to the ring ──
  const now = newPose(), knots = Array.from({ length: 5 }, () => Array.from({ length: 9 }, () => new THREE.Vector3())), lines = knots.map((k) => new THREE.CatmullRomCurve3(k, false, "centripetal")), ring = new THREE.Vector3(), slit = new THREE.Vector3(), straight = new THREE.Vector3();
  const lead: Lead = {
    k: 1, wide: NARROW ? 0.4 : 0.52,
    at: (i, t, out) => void lines[i].getPoint(t ** 1.25, out),
  };
  const led = (u: number): Lead | null => {
    if (u > 1.1) return null;
    move.at(u, now);
    ring.set(-0.266 * now.s, 0, 0).applyQuaternion(now.q).add(now.p);
    const through = ease(span(u, T0 + CROSS * 0.5, T0 + CROSS + 0.75));
    knots.forEach((K, i) => {
      const j = i - 2, al = 0.6 - 0.085 * i;
      slit.lerpVectors(paper.a, paper.b, al).add(at([0, -0.02, -0.1 - 0.34 * al]));
      const set = (n: number, x: number, y: number, z: number) => K[n].copy(at([x, y, z]));
      K[0].copy(ring);
      K[1].copy(ring).addScaledVector(WAY, -0.3).y += 0.06 * j;
      K[2].copy(slit).add(at([0.42, -0.62, -0.02 + 0.17 * j]));
      K[3].copy(slit).add(at([-0.15, 0.1, 0.05 + 0.05 * j]));
      set(4, -2.6 - 0.28 * i, -3 + 0.12 * i, 3.55 + 0.12 * i);
      set(5, -3.7 - 0.52 * i, -2.2 + 0.3 * i, 5 + 0.28 * j);
      set(6, -4.4 - 0.6 * i, -1.7 + 0.4 * i, 7.4);
      set(7, -4.7 - 0.5 * i, -0.9 + 0.5 * i, 10.2);
      set(8, -5.8 - 0.5 * i, 1.2, 14.5);
      // while it's still falling they are only its wake
      for (let n = 1; n < 9; n++) {
        straight.copy(ring).addScaledVector(WAY, -n * 1.9);
        straight.x += Math.sin(n * 0.9 + i) * 0.09 * n;
        straight.y += j * 0.075 * n + Math.sin(n * 1.3 + i * 2) * 0.05 * n;
        K[n].lerp(straight, 1 - through);
        K[n].addScaledVector(H.set(Math.sin(clock * 0.8 + n + i), Math.cos(clock * 0.65 + n * 1.4 + i), 0), (0.035 + gust * 0.12) * Math.min(1, n / 3));
      }
    });
    lead.k = 1 - ease(span(u, 0.2, 1.0));
    return lead;
  };
  let mend = 0, since = 0;
  const act: Act = {
    pose: (u, o) => void move.at(u, o),
    loose: yours([[-9, HIT + 0.5], [end - 0.4, end + 1]], 0.4),
    home: [0.26, 0.2],
    lead: led,
    glint: (u) => (u > 1.35 && u < 2.4 ? (u - 1.4) * 1.5 : Math.abs(u) < 0.05 ? (clock % 6.5) * 0.55 - 0.4 : -9),
    aura: (u) => (u < T0 + 0.5 ? 0.7 : u < 1.2 ? 0 : u < 3.4 ? 0.35 * ease(span(u, 1.2, 2.2)) : 0.8),
    wake: (u) => (u < T0 + 0.4 || u > 1.5 ? 0.8 : 0),
    invites: [{ at: at([-1.1, -1.2, 1.75]), tilt: -5 }],
    // the print cut, the gate cut, and the three drawings of that
    holds: [holdAt(T0 + 0.1, 0.05, 0.3), holdAt(HIT, 0.04), { a: HIT + 0.04, b: HIT + 0.6, s: 0.78 }],
    ink(u, s) {
      impact(s, u - (T0 + 0.1), { len: 0.05, first: 0.025 });
      jolt(s, u - (T0 + 0.1), 0.012);
      impact(s, u - HIT, { len: 0.05, first: 0.03 });
      jolt(s, u - HIT, 0.012);
      if (u > HIT - 0.12 && u < HIT + 0.05) s.smear = 0.05 * (1 - Math.abs(u - HIT + 0.03) / 0.12);
    },
    cut(s) {
      cuts.cut(s.plane, s.along);
      hats.cut(s.plane);
    },
    update: (u, _c, rig) => void (rig.silks.gust = u < 1 ? gust : 0),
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
      clock = c.time;
      // at the title a press is a gust through all of it
      if (seen < 0) seen = c.clicks;
      if (c.clicks !== seen && Math.abs(u) < 0.05) gust = 1;
      seen = c.clicks;
      gust *= Math.exp(-c.dt * 1.5);
      paper.at(u - T0, 9.5 * span(u, 0.12, 1.5) ** 2, gust, c.time);
      hats.update(u, c.time, c.dt);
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
