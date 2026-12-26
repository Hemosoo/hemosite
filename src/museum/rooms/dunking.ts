/**
 * Dunking: a shot, held still so you can walk round it. Seven steel rings
 * stand on telescoping rods along the path the next ball will take. Point
 * higher or lower and the arc changes: the rods run up and down, each ring
 * leans to face the ball, and when they've settled the plinth throws one
 * clean through all seven. The flight, the ring and the net are simulated.
 */
import * as THREE from "three";
import { aim, contact, flight, Hoop } from "../../stage/ball";
import { letter, onWall } from "../../stage/lettering";
import { loadPlace } from "../../stage/place";
import { look } from "../../stage/post";
import { damp, path } from "../../stage/shot";
import type { Ctx, LoadPlace } from "../../stage/types";
import { STOPS } from "../script";
import { motor, Spring, STAND, sun } from "./parts";
import { IN, page } from "../wall";

const N = 7, INNER = 0.185;

export const load: LoadPlace = async (gl) => {
  const place = await loadPlace({ name: "arc", paint: ["plas"], macro: { plas: 0.1, oakf: 0.18, travertine: 0.2 }, keys: [[-3.6, -8, 7.5, 1], [-3.6, -2, 7.5, 1], [2, -5, 6, 0.4]] }, gl);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.74, 0.86, 1.05).multiplyScalar(2.2);
  scene.add(place.group);
  sun(scene, place, 13.6, "#ffe6c4", [0, -3.6, 2.4], [7.6, 7]);
  const L = look({ exposure: 0.8, contrast: 1.08, saturation: 1.02, bloom: 0.03, vignette: 0.14, ao: 0.8, aoR: 0.4 });

  // the height of the ring, measured on the wall
  onWall(place.u, await letter([{ text: "10 ft", x: 1.25, y: 0.3, size: 0.34 }, { text: "—".repeat(60), x: -0.4, y: 0.021, size: 0.16, track: -0.2 }], 9.2, 0.8, 300), -4.9, 2.995, 3.4, 9.2, 0.8);

  const ball = place.parts.ball, foot = place.parts.foot;
  ball.removeFromParent();
  foot.removeFromParent();
  const cord = place.live({ color: [0.82, 0.8, 0.75], rough: 0.85 });
  const hoop = new Hoop(ball, 4, cord, { glass: -0.405, x: [-4.9, 4.3], z: [-3.3, 13.4] });
  scene.add(hoop.group);
  const under = contact(hoop.balls, 9, 16, -0.3, 5, 0.6);
  scene.add(under.mesh);

  const steel = place.live({ color: [0.62, 0.63, 0.64], rough: 0.16, metal: 1 }), brass = place.live({ color: [0.5, 0.29, 0.095], rough: 0.26, metal: 1 });
  const hoopG = new THREE.TorusGeometry(INNER + 0.008, 0.008, 14, 72), outer = new THREE.CylinderGeometry(0.0165, 0.0165, 1.35, 20).translate(0, 0.675, 0), inner = new THREE.CylinderGeometry(0.0105, 0.0105, 4.4, 16).translate(0, -2.2, 0), knuckle = new THREE.CylinderGeometry(0.018, 0.018, 0.05, 18), collar = new THREE.CylinderGeometry(0.021, 0.021, 0.04, 20);
  const mk = (g: THREE.BufferGeometry, m: THREE.Material) => {
    const x = new THREE.Mesh(g, m);
    x.castShadow = x.receiveShadow = true;
    return x;
  };
  const rings = Array.from({ length: N }, (_, i) => {
    const g = new THREE.Group(), f = foot.clone(), rod = mk(inner, steel), ring = mk(hoopG, steel), k = mk(knuckle, brass), c = mk(collar, brass);
    f.position.set(0, 0, 0);
    c.position.y = 1.35;
    k.rotation.x = Math.PI / 2;
    g.add(f, mk(outer, steel), c, rod, ring, k);
    g.position.set(0, 0.035, 6.7 - i * 0.93);
    scene.add(g);
    return { g, rod, ring, k, h: new Spring(), a: new Spring(), hit: new Spring() };
  });
  const from = new THREE.Vector3(0, 1.17, 7.9), rim = new THREE.Vector3(0, 3.05, 0), v = new THREE.Vector3();
  let loft = 56, traced = -1, T = flight(from, aim(from, rim, loft, v));
  const targets = rings.map(() => ({ y: 2, a: 0 }));
  const trace = () => {
    if (Math.abs(loft - traced) < 0.05) return;
    traced = loft;
    T = flight(from, aim(from, rim, loft, v));
    rings.forEach((r, i) => {
      const z = r.g.position.z, j = Math.max(1, T.P.findIndex((p) => p.z <= z)), a = T.P[j - 1], b = T.P[j] ?? a, k = (a.z - z) / Math.max(1e-6, a.z - b.z);
      targets[i].y = a.y + (b.y - a.y) * k - 0.035;
      targets[i].a = Math.atan2(T.V[j].y, -T.V[j].z);
    });
  };
  trace();
  rings.forEach((r, i) => ((r.h.x = 1.3), (r.a.x = targets[i].a)));

  // the next ball, waiting on the plinth
  const next = ball.clone();
  scene.add(next);
  next.traverse((o) => void (o.castShadow = true));

  const enter = page(scene, [-3.4, -16, 0], L.exposure, "gash");
  page(scene, [0, 6.0, 0], L.exposure, "blank").at(-9);
  const rest = STOPS[4].rests[0], end = STOPS[4].end;
  const shot = path([
    { t: 0, pos: [-3.4, -16 - STAND, 1.5], at: [-3.4, -12, 1.5], mm: 24, ap: 0 },
    { t: 1.3, pos: [-3.4, -14.2, 1.45], at: [-2.2, -6, 2.0], mm: 24, ap: 0.03 },
    { t: 3.2, pos: [-0.5, -10.4, 1.3], at: [0, -4, 2.7], mm: 24, ap: 0.05 },
    { t: rest, pos: [-4.1, -6.9, 1.15], at: [0.75, -2.35, 2.46], mm: 20, ap: 0.04, focus: 5.6, rest: true },
    { t: 7.2, pos: [-1.1, -2.2, 1.7], at: [-0.1, 2.5, 1.9], mm: 24, ap: 0.06 },
    { t: 8.2, pos: [0, 2.7, 1.5], at: [0, 8, 1.5], mm: 24, ap: 0 },
    { t: end, pos: [0, 6 - STAND, 1.5], at: [0, 10, 1.5], mm: 24, ap: 0 },
  ]);
  let seen = -1, load = 0, wait = 1.2, auto = 0, want = 56, ask = false;
  const ARCS = [56, 63, 51, 68, 58];
  return {
    scene, place, look: L, sway: 0.16, shot,
    update(c: Ctx) {
      const u = c.u, still = !c.moving && Math.abs(u - rest) < 0.5, up = motor((u - 1.0) / 2.2);
      enter.at(u - IN);
      if (seen < 0) seen = c.clicks;
      if (c.clicks !== seen && still) ask = true;
      seen = c.clicks;
      // pointing chooses the arc; left alone it works through a few
      if (still && c.has) want = 59 + c.my * 10;
      else want = ARCS[auto % ARCS.length];
      if (load < 0.95) loft = damp(loft, want, 5, c.dt);
      trace();
      let calm = 0;
      rings.forEach((r, i) => {
        // the nearest ring answers first
        const k = 60 - i * 5, e = motor((u - 0.9 - i * 0.16) / 1.6);
        r.h.to(1.3 + (targets[i].y - 1.3) * e, k, 11, c.dt);
        r.a.to(targets[i].a, k, 9, c.dt);
        r.hit.to(0, 260, 5, c.dt);
        calm = Math.max(calm, Math.abs(r.h.v) + Math.abs(r.h.x - targets[i].y) * 6);
        r.ring.position.y = r.h.x;
        r.ring.rotation.x = r.a.x + r.hit.x;
        r.rod.position.y = r.k.position.y = r.h.x - INNER - 0.014;
      });
      load = Math.min(1, load + c.dt / 1.1);
      next.position.set(0, 0.9 + 0.27 * motor(load), 7.9);
      wait -= c.dt;
      if (up >= 1 && load >= 1 && calm < 0.12 && u < 7 && (ask || wait < 0)) {
        const b = hoop.shoot(from, loft, 0, rim);
        b.mesh.quaternion.copy(next.quaternion);
        load = 0;
        ask = false;
        auto++;
        wait = 3.4;
      }
      hoop.step(c.dt);
      // each ring rings as the ball goes through
      for (const b of hoop.balls) {
        if (!b.live) continue;
        rings.forEach((r) => {
          const z = r.g.position.z;
          if (b.p.z <= z && b.p.z - b.v.z * c.dt > z && Math.abs(b.p.y - r.h.x) < 0.15 && b.v.z < -1) r.hit.v += 1.1;
        });
      }
      under.update();
    },
  };
};
