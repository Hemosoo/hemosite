/**
 * Dunking: the gym. On the painted block a hand has left chalk, higher each
 * time until it reaches ten feet, and then no higher; the shoes hang from the
 * rim by their laces. And a shot, held still so you can walk round it: seven
 * steel rings hang on thin wires along the path the next ball will take. Point
 * higher or lower and the arc changes: the wires run up and down, each ring
 * leans to face the ball, and when they've settled the plinth throws one
 * clean through all seven; they hold still until it is past. The flight, the
 * ring and the net are simulated.
 *
 * The wires start out longer than they need to be, with a weight on each. The
 * sword flies the shot before the ball does and cuts them along its arc; the
 * ends stay where they fell. A cut of yours hangs in the air: the next ball to
 * cross it goes on in two gilded halves, through the rings and the net, and
 * closes again.
 */
import * as THREE from "three";
import { aim, contact, flight, Hoop, type Ball } from "../../stage/ball";
import { loadPlace, loadTexture } from "../../stage/place";
import { look } from "../../stage/post";
import { aim as point, free, kata } from "../../blade/kata";
import { at } from "../../stage/screens";
import { clamp01, damp, ease, path } from "../../stage/shot";
import { small } from "../../stage/tier";
import type { Ctx, LoadPlace } from "../../stage/types";
import { STOPS } from "../script";
import { Cuts } from "../cuts";
import { leafGold } from "../gold";
import { holdAt, impact, jolt, openers, raised, ready, yours } from "../moves";
import type { Act } from "../rig";
import { motor, Spring, STAND, sun } from "./parts";
import { IN, page } from "../wall";

const N = 7, INNER = 0.185;

export const load: LoadPlace = async (gl) => {
  const place = await loadPlace({ name: "arc", envK: 0.5, mirrored: { oakf: 0.9, navyf: 0.9 }, paint: ["navyw"], macro: { plas: 0.1, oakf: 0.18, navyf: 0.18, navyw: 0.12 }, keys: [[-3.6, -8, 7.5, 1], [-3.6, -2, 7.5, 1], [2, -5, 6, 0.4]] }, gl);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.74, 0.86, 1.05).multiplyScalar(2.2);
  scene.add(place.group);
  sun(scene, place, 13.6, "#ffe0b6", [0, -3.6, 2.4], [7.6, 7]);
  const L = look({ exposure: 0.72, contrast: 1.28, saturation: 1.36, bloom: 0.03, vignette: 0.14, ao: 0.8, aoR: 0.4 });

  // ── chalk: every reach, left to right, on the block beside the court ──
  place.u.uPaint.value = await loadTexture("chalk.webp", false, { max: small() ? 2048 : 4096, repeat: false, flip: true });
  place.u.uPaintC.value.setRGB(1.2, 1.18, 1.12);
  place.u.uPaintK.value = 0.9;
  // it begins at y 3.25 and runs 9 m towards you, 2.4 m tall from 1.35 m up, on the wall's face at x 4.376
  place.u.uPaintM.value.set(0, 0, 1 / 9, 3.25 / 9, 0, 1 / 2.4, 0, -1.35 / 2.4, 5, 0, 0, 0.5 - 5 * 4.376, 0, 0, 0, 1);

  // ── the shoes, hung up by their laces ──
  const shoes = [0, 1].map((i) => {
    const o = place.parts[`shoe${i}`];
    o.position.copy(at([-0.17, -0.165 - 0.02 * i, 3.045]));
    return { o, x: new Spring(), z: new Spring(), y: new Spring() };
  });

  const ball = place.parts.ball;
  ball.removeFromParent();
  const cord = place.live({ color: [0.82, 0.8, 0.75], rough: 0.85 });
  const hoop = new Hoop(ball, 4, cord, { glass: -0.405, x: [-4.9, 4.3], z: [-3.3, 13.4] });
  scene.add(hoop.group);
  const under = contact(hoop.balls, 9, 16, -0.3, 5, 0.6);
  scene.add(under.mesh);

  const steel = place.live({ color: [0.62, 0.63, 0.64], rough: 0.16, metal: 1 }), brass = place.live({ color: [0.5, 0.29, 0.095], rough: 0.26, metal: 1 }), dark = place.live({ color: [0.1, 0.1, 0.105], rough: 0.4, metal: 0.8 });
  /** How high the wires hang from, how thick they are, and how much of each is cut off. */
  const TOP = 7.7, WIRE = 0.0042, OVER = 1.5, leaf = leafGold(place);
  const hoopG = new THREE.TorusGeometry(INNER + 0.008, 0.008, 14, 72), line = new THREE.CylinderGeometry(WIRE, WIRE, 1, 8, 1, true).translate(0, 0.5, 0), knuckle = new THREE.CylinderGeometry(0.014, 0.014, 0.05, 18), drum = new THREE.CylinderGeometry(0.05, 0.05, 0.09, 24).rotateZ(Math.PI / 2), bob = new THREE.LatheGeometry([[0, -0.075], [0.004, -0.07], [0.022, -0.012], [0.022, 0.012], [0.006, 0.03], [0, 0.032]].map(([x, y]) => new THREE.Vector2(x, y)), 20);
  const mk = (g: THREE.BufferGeometry, m: THREE.Material) => {
    const x = new THREE.Mesh(g, m);
    x.castShadow = x.receiveShadow = true;
    return x;
  };
  const rings = Array.from({ length: N }, (_, i) => {
    const g = new THREE.Group(), rod = mk(line, dark), ring = mk(hoopG, steel), k = mk(knuckle, brass), d = mk(drum, dark);
    d.position.y = TOP;
    k.rotation.x = Math.PI / 2;
    g.add(rod, ring, k, d);
    g.position.set(0, 0, 6.7 - i * 0.93);
    scene.add(g);
    // the length it won't need with the weight that kept it straight, and its two gilded ends
    const off = new THREE.Group(), long = mk(line, dark), weight = mk(bob, brass), end = mk(new THREE.CylinderGeometry(0.008, 0.008, 0.016, 14), leaf), stub = mk(new THREE.CylinderGeometry(0.008, 0.008, 0.016, 14), leaf);
    long.scale.y = OVER;
    long.position.y = weight.position.y = -OVER / 2;
    end.position.y = OVER / 2;
    off.add(long, weight, end);
    scene.add(off);
    g.add(stub);
    return { g, rod, ring, k, off, stub, h: new Spring(), a: new Spring(), hit: new Spring(), sw: new Spring() };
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
      targets[i].y = a.y + (b.y - a.y) * k;
      targets[i].a = Math.atan2(T.V[j].y, -T.V[j].z);
    });
  };
  trace();
  rings.forEach((r, i) => ((r.h.x = targets[i].y), (r.a.x = targets[i].a)));
  const first = targets.map((t) => t.y);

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
    { t: rest, pos: [-3.05, -6.35, 1.3], at: [0.92, -0.65, 2.42], mm: 19, ap: 0.035, focus: 5.8, rest: true },
    { t: 7.2, pos: [-1.1, -2.2, 1.7], at: [-0.1, 2.5, 1.9], mm: 24, ap: 0.06 },
    { t: 8.2, pos: [0, 2.7, 1.5], at: [0, 8, 1.5], mm: 24, ap: 0 },
    { t: end, pos: [0, 6 - STAND, 1.5], at: [0, 10, 1.5], mm: 24, ap: 0 },
  ]);
  // ── the sword flies the arc ──
  const GO = 3.35, FLY = 0.62, arc = T.P.map((p) => p.clone()), Z0 = 7.4, Z1 = 0.7, d3 = new THREE.Vector3(), e3 = new THREE.Vector3();
  const along = (z: number, o: THREE.Vector3) => {
    const j = Math.max(1, arc.findIndex((p) => p.z <= z)), p = arc[j - 1], q = arc[j] ?? p;
    return o.lerpVectors(p, q, clamp01((p.z - z) / Math.max(1e-6, p.z - q.z)));
  };
  const zAt = (x: number) => Z0 + (Z1 - Z0) * x, when = rings.map((r) => GO + (FLY * (Z0 - r.g.position.z)) / (Z0 - Z1));
  const move = kata([
    ...openers(enter, shot, IN),
    raised(shot, [GO - 0.75, GO - 0.4]),
    free([GO, GO + FLY], (x, o) => {
      // across the path, edge forward: the guard on the far side, the middle of the blade on the line
      const z = zAt(x);
      along(z, o.p);
      along(z - 0.1, d3).sub(o.p).normalize();
      point(e3.set(-1, 0.12 * Math.sin(x * 9), 0.1), d3, o.q);
      o.s = 1.9;
      o.p.addScaledVector(e3.normalize(), -0.42 * o.s);
      o.p.y -= INNER * 0.2;
      o.draw = 1;
    }),
    raised(shot, [GO + FLY + 0.55, GO + FLY + 0.7], true),
    ready(shot, [end - 0.45, end + 1]),
  ]);
  const balls: THREE.Mesh[] = [], owner = new Map<THREE.Mesh, number>();
  [...hoop.balls.map((b) => b.mesh), next].forEach((o, i) => o.traverse((x) => {
    if (!(x as THREE.Mesh).isMesh) return;
    balls.push(x as THREE.Mesh);
    owner.set(x as THREE.Mesh, i);
  }));
  const cuts = new Cuts(place, balls, { gap: 0.045, slip: 0, line: 0.0035, hold: 1.5, shut: 0.35 }), hostOf = (m: THREE.Mesh) => owner.get(m.parent as THREE.Mesh) ?? owner.get(m);
  cuts.warm(scene);
  let wire: THREE.Plane | null = null;
  const side = new Float32Array(hoop.balls.length), split = (i: number, n: THREE.Plane, p: THREE.Vector3) => {
    scene.updateMatrixWorld();
    cuts.cut(new THREE.Plane().setFromNormalAndCoplanarPoint(n.normal, p), e3.set(0, 0, 0), { D: d3.copy(n.normal).multiplyScalar(0.045).clone(), under: 1, only: (m) => hostOf(m) === i });
  };
  const act: Act = {
    pose: (u, o) => void move.at(u, o),
    loose: yours([[-1, 0.8], [GO - 0.7, GO + FLY + 0.1], [end - 0.4, end + 1]]),
    home: [0.36, -0.1],
    aura: () => 0.7,
    // the first is close enough to see; the last is a long way off
    holds: [holdAt(when[0], 0.045), holdAt(when[N - 1], 0.09, 0.18)],
    invites: [{ at: at([0.9, 3.4, 1.35]), phone: at([0.5, 3.4, 5.6]), tilt: -5 }],
    ink(u, s) {
      // one drawing for the first rod and one for the last; the rest go by
      impact(s, u - when[0], { len: 0.045, first: 0.0 });
      impact(s, u - when[N - 1], { len: 0.09, first: 0.035 });
      when.forEach((w) => jolt(s, u - w, 0.004));
    },
    cut({ plane }) {
      wire = plane;
      let near = -1, d = 1.1;
      hoop.balls.forEach((b, i) => {
        side[i] = plane.distanceToPoint(b.p);
        if (b.live && b.age < 1.6 && Math.abs(side[i]) < d) d = Math.abs(side[(near = i)]);
      });
      // a ball that was close enough was hit
      if (near >= 0 && d < 0.3) {
        split(near, plane, hoop.balls[near].p);
        wire = null;
      } else ask = true;
    },
  };
  /** The ball on its way through: the rings are set for it, and hold until it's past the last. */
  let flying: Ball | null = null;
  const PAST = rings[N - 1].g.position.z - 0.3;
  let load = 0, wait = 1.2, auto = 0, want = 56, ask = false;
  const ARCS = [56, 63, 51, 68, 58];
  return {
    scene, place, look: L, sway: 0.16, shot, act,
    mirror: { y: 0.0135, hide: [under.mesh] },
    update(c: Ctx) {
      const u = c.u, still = !c.moving && Math.abs(u - rest) < 0.5, up = clamp01((u - GO - FLY - 0.6) / 0.2);
      enter.at(u - IN);
      // pointing chooses the arc; left alone it works through a few
      if (still && c.has) want = 59 + c.my * 10;
      else want = ARCS[auto % ARCS.length];
      if (flying && (!flying.live || flying.p.z < PAST || flying.age > 4)) flying = null;
      if (!flying && load < 0.95) loft = damp(loft, want, 5, c.dt);
      trace();
      let calm = 0;
      rings.forEach((r, i) => {
        // the nearest ring answers first
        const k = 60 - i * 5, since = u - when[i], e = motor((since - 0.12) / 0.5);
        r.h.to(since < 1 ? first[i] : targets[i].y, k, 11, c.dt);
        // the ring opens out of the cut
        r.ring.scale.setScalar(Math.max(0.001, e * (1 + 0.25 * Math.sin(Math.PI * clamp01((since - 0.3) / 0.6)) * Math.exp(-since))));
        r.k.scale.setScalar(Math.max(0.001, e));
        const cutY = first[i] + INNER + 0.02, y0 = cutY - OVER / 2, tl = Math.sqrt((2 * (y0 - 0.022)) / 9), s = clamp01(since / tl), lie = Math.PI / 2;
        r.off.position.set(ease(s) * (0.35 + ((i * 0.618) % 1) * 0.6) * (i % 3 === 1 ? -0.55 : 1), Math.max(0.022, y0 - 4.5 * Math.max(0, since) ** 2) + (s >= 1 ? 0.05 * Math.abs(Math.sin((since - tl) * 8)) * Math.exp(-(since - tl) * 5) : 0), r.g.position.z + ease(s) * Math.sin(i * 7.7) * 0.35);
        r.off.rotation.set(0, since > 0 ? ease(s) * Math.sin(i * 5.3) * 0.7 : 0, since > 0 ? lie * s ** 1.6 * (i % 3 === 1 ? -1 : 1) : 0, "YXZ");
        r.stub.visible = since > 0;
        r.a.to(targets[i].a, k, 9, c.dt);
        r.hit.to(0, 260, 5, c.dt);
        calm = Math.max(calm, Math.abs(r.h.v) + Math.abs(r.h.x - targets[i].y) * 6, Math.abs(r.a.x - targets[i].a));
        r.ring.position.y = r.h.x;
        r.ring.rotation.x = r.a.x + r.hit.x;
        // before the cut the wire carries on down through where the ring will be
        const y = r.h.x + INNER + 0.02;
        r.k.position.y = r.stub.position.y = y;
        r.rod.position.y = y;
        r.rod.scale.y = TOP - y;
        // it hangs, so it's never quite still, and a ball going through sets it swinging about its drum
        r.sw.to(0.0035 * Math.sin(c.time * 0.9 + i * 1.3), 9, 0.7, c.dt);
        r.g.rotation.x = r.sw.x;
        r.g.position.y = TOP * (1 - Math.cos(r.sw.x));
        r.g.position.z = 6.7 - i * 0.93 - Math.sin(r.sw.x) * TOP;
      });
      if (!flying) load = Math.min(1, load + c.dt / 1.1);
      next.position.set(0, 0.9 + 0.27 * motor(load), 7.9);
      wait -= c.dt;
      if (up >= 1 && load >= 1 && calm < 0.12 && u < 7 && (ask || wait < 0)) {
        const b = (flying = hoop.shoot(from, loft, 0, rim));
        b.mesh.quaternion.copy(next.quaternion);
        load = 0;
        ask = false;
        auto++;
        wait = 3.4;
      }
      hoop.step(c.dt);
      hoop.balls.forEach((b, i) => {
        if (!wire || !b.live) return;
        const d = wire.distanceToPoint(b.p);
        // it meets the cut that was left hanging, or as near as it gets
        if (b.age > 0.05 && (d * side[i] < 0 || (b.age > 0.75 && b.age < 1.2 && b.v.y < 0))) {
          split(i, wire, b.p);
          wire = null;
        } else side[i] = d;
      });
      cuts.update(c.dt);
      // each ring rings as the ball goes through
      for (const b of hoop.balls) {
        if (!b.live) continue;
        rings.forEach((r) => {
          const z = r.g.position.z;
          if (b.p.z <= z && b.p.z - b.v.z * c.dt > z && Math.abs(b.p.y - r.h.x) < 0.15 && b.v.z < -1) {
            r.hit.v += 1.1;
            r.sw.v += 0.02;
          }
        });
      }
      // whatever goes through the rim knocks them, and they swing it out
      for (const b of hoop.balls) {
        if (!b.live || b.p.y > 3.05 || b.p.y - b.v.y * c.dt < 3.05 || Math.hypot(b.p.x, b.p.z) > 0.3) continue;
        shoes.forEach((s, i) => {
          s.x.v += 1.5 - i * 0.6;
          s.z.v += 0.9 * (i ? -1 : 1);
          s.y.v += 1.6 * (i ? 1 : -1);
        });
      }
      shoes.forEach((s, i) => s.o.rotation.set(s.x.to(0.022 * Math.sin(c.time * 0.8 + i), 19, 0.5, c.dt), s.y.to(0.1 * Math.sin(c.time * 0.37 + i * 2), 3, 0.5, c.dt), s.z.to(0.026 * Math.sin(c.time * 0.66 + i * 1.3), 19, 0.5, c.dt)));
      under.update();
    },
  };
};
