/**
 * Amazon: three machines along one wall, one for each summer.
 *
 * 2026  the router. Every ball is a write. The wheel gauges it; a good one is
 *       carried by the arm to its own lane, a bad one is turned back into the
 *       red tray. A screw lifts them all to go round again.
 * 2025  the listening wall. 2,520 enamelled leaves on thirty wires, a call on
 *       each wire. Where a connection breaks up the leaves flutter and show
 *       their amber backs, and the reader travels over to mark it.
 * 2024  the title press. Nine drums of raised lines: they turn past their
 *       choices and lock, one after another, into a finished title. The lines
 *       are blank; the real titles aren't mine to show.
 *
 * The sword passes through all three. It halves every ball in the lanes at
 * once and they go on round with a gold band; it parts the wall of leaves
 * along a line; it cuts nine drums in one stroke, and they close and print.
 */
import * as THREE from "three";
import { loadPlace } from "../../stage/place";
import { look } from "../../stage/post";
import { kata } from "../../blade/kata";
import { newShot, path } from "../../stage/shot";
import { at } from "../../stage/screens";
import type { Ctx, LoadPlace } from "../../stage/types";
import { STOPS } from "../script";
import { Cuts } from "../cuts";
import { leafGold } from "../gold";
import { holdAt, impact, jolt, openers, raised, ready, strike, yours } from "../moves";
import type { Act } from "../rig";
import { firstMesh, motor, passed, Spring, STAND, sun } from "./parts";
import { IN, page } from "../wall";

type P3 = [number, number, number];
/** A path walked by distance. */
class Track {
  pts: THREE.Vector3[];
  len: number[] = [0];
  constructor(p: number[][]) {
    this.pts = p.map((q) => at(q));
    for (let i = 1; i < this.pts.length; i++) this.len.push(this.len[i - 1] + this.pts[i].distanceTo(this.pts[i - 1]));
  }
  get L() {
    return this.len[this.len.length - 1];
  }
  at(s: number, o: THREE.Vector3) {
    let i = 1;
    while (i < this.len.length - 1 && s > this.len[i]) i++;
    const a = this.len[i - 1], b = this.len[i];
    return o.lerpVectors(this.pts[i - 1], this.pts[i], Math.max(0, Math.min(1, (s - a) / (b - a || 1))));
  }
}

export const load: LoadPlace = async (gl) => {
  const place = await loadPlace({ name: "machine", macro: { plas: 0.1, floor: 0.2, travertine: 0.25, alub: 0.1, brassb: 0.1 }, keys: [[-8, 1, 6, 1], [0, 1, 6, 1], [8, 1, 6, 1], [0, -5, 5, 0.4]] }, gl);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.74, 0.86, 1.05).multiplyScalar(2.2);
  scene.add(place.group);
  const key = sun(scene, place, 13.5, "#ffeacd", [-8, 0.6, 2.2], [5.2, 4.6], 2048), at0 = key.position.clone(), tg0 = key.target.position.clone();

  // ───────────────────────────── the router
  const J = place.info.paths as Record<string, unknown>;
  const T = { ret: new Track(J.ret as P3[]), feed: new Track(J.feed as P3[]), good: new Track(J.good as P3[]), bad: new Track(J.bad as P3[]), trough: new Track(J.trough as P3[]), lanes: (J.lanes as P3[][]).map((l) => new Track(l)) };
  const lift = J.lift as [P3, P3, number], a0 = at(lift[0]), a1 = at(lift[1]);
  const [ox, oy] = place.info.router as number[], hub = at([ox, oy, 2.66]);
  const wheel = place.parts.gate, arm = place.parts.arm, screw = place.parts.screw, ballM = firstMesh(place.parts.ball);
  place.parts.ball.removeFromParent();
  const NB = 34, balls = new THREE.InstancedMesh(ballM.geometry, ballM.material, NB);
  balls.castShadow = true;
  balls.frustumCulled = false;
  scene.add(balls);
  type Leg = "ret" | "feed" | "wait" | "gate" | "good" | "arm" | "lane" | "trough" | "lift" | "bad" | "tray";
  interface B { leg: Leg; s: number; v: number; lane: number; bad: boolean; p: THREE.Vector3; q: THREE.Quaternion; cut: THREE.Quaternion; t: number }
  const LN = T.lanes.length, seq = [3, 8, 1, 10, 5, 0, 7, 11, 4, 9, 2, 6];
  let turn = 0;
  const B_: B[] = Array.from({ length: NB }, (_, i) => ({ leg: i < 9 ? "feed" : i < 22 ? "lift" : "lane", s: 0, v: 0, lane: i % LN, bad: false, p: new THREE.Vector3(), q: new THREE.Quaternion(), cut: new THREE.Quaternion(), t: -1 }));
  B_.forEach((b, i) => {
    if (b.leg === "feed") b.s = T.feed.L - i * 0.08;
    if (b.leg === "lift") b.s = ((i - 9) / 13) * (a1.y - a0.y);
    if (b.leg === "lane") b.s = T.lanes[b.lane].L * 0.6 * ((i * 0.37) % 1);
  });
  // one through the wheel every beat; the arm is always on its way to the next lane
  const BEAT = 0.92;
  let beat = 0, wheelA = 0, armA = 0, armTo = 0, gateB: B | null = null, clock = 0;
  const armAt = (lane: number) => ((-54 + (108 * lane) / (LN - 1)) * Math.PI) / 180;
  const d = new THREE.Vector3(), ax = new THREE.Vector3(), dq = new THREE.Quaternion(), M = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
  // a ball that has been cut: two halves with gilded faces, and then a gold band for as long as you stay
  const BR = 0.0375, leafG = leafGold(place), inst = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], n: number) => {
    const x = new THREE.InstancedMesh(g, m, n);
    x.castShadow = x.receiveShadow = true;
    x.frustumCulled = false;
    scene.add(x);
    return x;
  };
  const halves = inst(new THREE.SphereGeometry(BR, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), ballM.material, NB * 2), capG = new THREE.CircleGeometry(BR * 0.99, 24).rotateX(Math.PI / 2);
  for (let i = 0, uv = capG.attributes.uv; i < uv.count; i++) uv.setXY(i, uv.getX(i) * BR * 2, uv.getY(i) * BR * 2);
  const inside = inst(capG, leafG, NB * 2), bands = inst(new THREE.TorusGeometry(BR, 0.0024, 7, 32).rotateX(Math.PI / 2), leafG, NB), nil = new THREE.Matrix4().makeScale(0, 0, 0), up = new THREE.Vector3(0, 1, 0), q2 = new THREE.Quaternion(), flip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI), P2 = new THREE.Vector3();
  let slow = 0;
  /** Halve every ball `which` says, across the plane. */
  const halve = (n: THREE.Vector3, which: (b: B) => boolean) => {
    let k = 0;
    for (const b of B_) {
      if (!which(b)) continue;
      // the cut belongs to the ball: it turns with it
      b.cut.copy(b.q).invert().multiply(q2.setFromUnitVectors(up, n));
      b.t = 0;
      k++;
    }
    if (k) slow = 0.75;
  };
  const router = (dt: number, time: number) => {
    const real = dt;
    // the moment of the cut is held, so that you see it
    slow = Math.max(0, slow - dt);
    dt *= slow > 0.25 ? 0.04 : 1 - slow * 3.8;
    clock += dt;
    const lead = clock / BEAT;
    if (Math.floor(lead) !== beat) {
      beat = Math.floor(lead);
      // whoever is first in the queue
      const q = B_.filter((b) => b.leg === "feed" || b.leg === "wait").sort((x, y) => y.s - x.s)[0];
      if (q && q.s > T.feed.L - 0.06) {
        q.leg = "gate";
        q.s = 0;
        turn++;
        q.bad = turn % 8 === 5;
        q.lane = seq[turn % seq.length];
        gateB = q;
        if (!q.bad) armTo = armAt(q.lane);
      } else gateB = null;
    }
    const f = lead - beat, step = motor(Math.min(1, f * 1.7));
    // a good one goes over the top with the wheel; a bad one, the wheel backs away from
    const dir = gateB?.bad ? -1 : 1;
    wheelA = (gateB ? step * dir : 0) * (Math.PI / 3);
    wheel.rotation.z = -wheelA;
    armA += (armTo - armA) * (1 - Math.exp(-dt * 7));
    arm.rotation.z = armA;
    screw.rotation.y = (-clock * 26 * 2 * Math.PI) / ((a1.y - a0.y) / 0.34);
    const feed = B_.filter((b) => b.leg === "feed").sort((x, y) => y.s - x.s);
    feed.forEach((b, i) => {
      const stop = T.feed.L - i * 0.078;
      b.v = Math.min(0.75, b.v + dt * 1.6);
      b.s = Math.min(stop, b.s + b.v * dt);
      if (b.s >= stop) b.v = 0;
    });
    let tray = 0;
    for (const b of B_) {
      d.copy(b.p);
      const roll = (tr: Track, g: number, max: number, then: () => void) => {
        b.v = Math.min(max, b.v + g * dt);
        b.s += b.v * dt;
        if (b.s >= tr.L) {
          b.s -= tr.L;
          then();
        }
      };
      switch (b.leg) {
        case "gate": {
          const a = Math.PI - step * (b.bad ? -0.22 : Math.PI);
          b.p.set(hub.x + Math.cos(a) * 0.29, hub.y + 0.42 + Math.sin(a) * 0.29, hub.z);
          if (f > 0.6 || gateB !== b) {
            b.leg = b.bad ? "bad" : "good";
            b.s = 0;
            b.v = 0.25;
          }
          break;
        }
        case "good": roll(T.good, 2.4, 1.1, () => void Object.assign(b, { leg: "arm", s: 0 })); break;
        case "arm":
          b.v = Math.min(1.6, b.v + dt * 3);
          b.s += b.v * dt;
          if (b.s > 0.5) Object.assign(b, { leg: "lane", s: b.s - 0.5 });
          break;
        case "lane": roll(T.lanes[b.lane], 1.5, 1.35, () => void Object.assign(b, { leg: "trough", s: Math.max(0, b.p.x - T.trough.pts[0].x), v: 0.2 })); break;
        case "bad": roll(T.bad, 0.9, 0.85, () => void Object.assign(b, { leg: "tray", s: 0 })); break;
        case "tray": b.s += dt; if (b.s > 14) Object.assign(b, { leg: "lift", s: 0 }); tray++; break;
        case "trough": roll(T.trough, 0.35, 0.6, () => void Object.assign(b, { leg: "lift", s: 0 })); break;
        case "lift":
          b.s += dt * 0.34;
          if (b.s >= a1.y - a0.y) Object.assign(b, { leg: "ret", s: 0, v: 0.15 });
          break;
        case "ret": roll(T.ret, 0.3, 0.7, () => void Object.assign(b, { leg: "feed", s: 0, v: 0.4 })); break;
      }
      switch (b.leg) {
        case "feed": T.feed.at(b.s, b.p); break;
        case "good": T.good.at(b.s, b.p); break;
        case "arm": b.p.set(hub.x + Math.sin(armA) * b.s, hub.y - Math.cos(armA) * b.s, hub.z); break;
        case "lane": T.lanes[b.lane].at(b.s, b.p); break;
        case "bad": T.bad.at(b.s, b.p); break;
        case "tray": b.p.copy(at([ox - 1.72 + ((tray % 3) - 1) * 0.085, oy - 0.2 + (tray % 2) * 0.085, 1.71])); break;
        case "trough": T.trough.at(b.s, b.p); break;
        case "lift": { const r = b.s * 2.2; b.p.set(a0.x + Math.cos(r) * 0.074, a0.y + b.s, a0.z + Math.sin(r) * 0.074); break; }
        case "ret": T.ret.at(b.s, b.p); break;
      }
      // roll by the distance covered
      d.subVectors(b.p, d);
      const L = d.length();
      if (L > 1e-5 && L < 0.4) b.q.premultiply(dq.setFromAxisAngle(ax.set(d.z, 0, -d.x).normalize(), L / 0.0375));
    }
    B_.forEach((b, i) => {
      if (b.t >= 0) b.t += real;
      const whole = b.t < 0, o = whole ? 0 : 0.028 * (0.25 * (1 - Math.exp(-b.t / 0.02)) + 0.75 * motor((b.t - 0.12) / 0.5)) * (1 - motor((b.t - 1.35) / 0.55));
      balls.setMatrixAt(i, whole ? M.compose(b.p, b.q, one) : nil);
      if (whole) for (const [m, j] of [[halves, i * 2], [halves, i * 2 + 1], [inside, i * 2], [inside, i * 2 + 1], [bands, i]] as const) m.setMatrixAt(j, nil);
      else {
        q2.copy(b.q).multiply(b.cut);
        for (let s = 0; s < 2; s++) {
          if (s) q2.multiply(flip);
          M.compose(P2.set(0, o, 0).applyQuaternion(q2).add(b.p), q2, one);
          halves.setMatrixAt(i * 2 + s, M);
          inside.setMatrixAt(i * 2 + s, M);
        }
        bands.setMatrixAt(i, b.t > 1.8 ? M.compose(b.p, q2, one) : nil);
      }
    });
    for (const m of [balls, halves, inside, bands]) m.instanceMatrix.needsUpdate = true;
    void time;
  };

  // ───────────────────────────── the listening wall
  const [w, h0, h1, yb, rows] = place.info.wall as number[], cols = 84, leaf = new THREE.InstancedBufferGeometry();
  {
    const lw = (w / cols) * 0.86, lh = ((h1 - h0) / rows) * 0.84, s = new THREE.Shape();
    const r = 0.008;
    s.moveTo(-lw / 2 + r, -lh / 2).lineTo(lw / 2 - r, -lh / 2).quadraticCurveTo(lw / 2, -lh / 2, lw / 2, -lh / 2 + r).lineTo(lw / 2, lh / 2 - r).quadraticCurveTo(lw / 2, lh / 2, lw / 2 - r, lh / 2).lineTo(-lw / 2 + r, lh / 2).quadraticCurveTo(-lw / 2, lh / 2, -lw / 2, lh / 2 - r).lineTo(-lw / 2, -lh / 2 + r).quadraticCurveTo(-lw / 2, -lh / 2, -lw / 2 + r, -lh / 2);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.0035, bevelEnabled: false, curveSegments: 3 }).translate(0, -lh * 0.12, -0.00175);
    leaf.setAttribute("position", g.attributes.position);
    leaf.setAttribute("normal", g.attributes.normal);
    leaf.setAttribute("uv", g.attributes.uv);
    const a = new Float32Array(cols * rows * 2);
    for (let i = 0; i < cols * rows; i++) a.set([i % cols, Math.floor(i / cols)], i * 2);
    leaf.setAttribute("aC", new THREE.InstancedBufferAttribute(a, 2));
    leaf.instanceCount = cols * rows;
  }
  const wu = { uTime: { value: 0 }, uHit: { value: new THREE.Vector4(-99, 0, 0, 0) }, uL: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, 1, 99)) }, uLo: { value: new THREE.Vector4() }, uLg: { value: new THREE.Vector4() } };
  /** Lines the sword has drawn through the wall: each opens, closes, and leaves its leaves gold. */
  const lines = [0, 1, 2, 3].map(() => ({ t: 99 }));
  let nextLine = 0;
  const part = (plane: THREE.Plane) => {
    const { x, y, z } = plane.normal, l = Math.hypot(x, y);
    if (l < 0.05) return;
    wu.uL.value[nextLine].set(x / l, y / l, (plane.constant - z * yb) / l);
    lines[nextLine].t = 0;
    nextLine = (nextLine + 1) % 4;
  };
  /** Which wire, where along it, and how long a bad stretch lasts: shared with the reader. */
  const FAULT = (n: number) => {
    const h = (x: number) => ((Math.sin(x * 127.1 + 3.3) * 43758.5453) % 1 + 1) % 1;
    return { row: 3 + Math.floor(h(n) * (rows - 6)), x: 0.16 + h(n + 0.5) * 0.68 };
  };
  const swing = /* glsl */ `
attribute vec2 aC; uniform vec3 uL[4]; uniform vec4 uLo, uLg; varying float vGold; uniform float uTime; uniform vec4 uHit, uF0, uF1; varying float vBack;
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float turn(vec2 c){ float r = c.y, x = c.x / ${cols}.; float sp = .10 + .05 * h1(r + 2.);
  // speech: a slow envelope and a quicker ripple, running along the wire
  float t = x - uTime * sp, env = smoothstep(.25, .75, .5 + .5 * sin(t * 9. + r * 2.1) * sin(t * 4.3 + r)); float a = (sin(t * 52. + r * 1.7) * .55 + sin(t * 97. + r * 4.) * .25) * (.25 + .75 * env);
  for (int i = 0; i < 2; i++) { vec4 f = i == 0 ? uF0 : uF1; float k = f.w * (1. - smoothstep(.035, .06, abs(x - f.y))) * (1. - step(.5, abs(r - f.x))); a = mix(a, 3.1416 + .5 * sin(uTime * 31. + c.x * 5.) * h1(floor(uTime * 9.) + c.x), k); }
  vec2 q = vec2((x - .5) * ${w.toFixed(2)}, (r + .5) / ${rows}. * ${(h1 - h0).toFixed(2)} + ${h0.toFixed(2)}); float dd = distance(q, uHit.xy); a += uHit.z * 1.5 * exp(-dd * dd * 5.) + uHit.w * sin(dd * 9. - uTime * 7.) * exp(-dd * 1.6);
  // along a cut the leaves stand edge-on, and those further off feel it go by
  for (int i = 0; i < 4; i++) { float e = dot(uL[i].xy, q) + uL[i].z, o = uLo[i]; a = mix(a, 1.5708 * sign(e), o * exp(-e * e * 9.)); a += o * .7 * sin(abs(e) * 7. - uTime * 5.) * exp(-abs(e) * 1.1); }
  return a; }
vec2 parted(vec2 c){ vec2 q = vec2((c.x / ${cols}. - .5) * ${w.toFixed(2)}, (c.y + .5) / ${rows}. * ${(h1 - h0).toFixed(2)} + ${h0.toFixed(2)}), m = vec2(0.); for (int i = 0; i < 4; i++) { float e = dot(uL[i].xy, q) + uL[i].z; m += uL[i].xy * sign(e) * uLo[i] * .17 * exp(-abs(e) * 1.5); } return m; }
float gilt(vec2 c){ vec2 q = vec2((c.x / ${cols}. - .5) * ${w.toFixed(2)}, (c.y + .5) / ${rows}. * ${(h1 - h0).toFixed(2)} + ${h0.toFixed(2)}); float g = 0.; for (int i = 0; i < 4; i++) g = max(g, uLg[i] * step(abs(dot(uL[i].xy, q) + uL[i].z), .058)); return g; }`;
  const f0 = new THREE.Vector4(5, 0.5, 0, 0), f1 = new THREE.Vector4(5, 0.5, 0, 0);
  const inject = (m: THREE.Material, colour: boolean) => {
    const before = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      before.call(m, s, r);
      Object.assign(s.uniforms, wu, { uF0: { value: f0 }, uF1: { value: f1 } });
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${swing}`).replace("#include <begin_vertex>", `float an = turn(aC), ca = cos(an), sa = sin(an); vec3 transformed = vec3(position.x, position.y * ca - position.z * sa, position.y * sa + position.z * ca) + vec3((aC.x + .5) / ${cols}. * ${w.toFixed(3)} - ${(w / 2).toFixed(3)}, ${h0.toFixed(3)} + (aC.y + .5) / ${rows}. * ${(h1 - h0).toFixed(3)}, ${(-yb).toFixed(3)}); transformed.xy += parted(aC); vGold = gilt(aC); vBack = 0.;`);
      if (colour) {
        s.vertexShader = s.vertexShader.replace("#include <beginnormal_vertex>", "vec3 objectNormal; { float an = turn(aC), ca = cos(an), sa = sin(an); objectNormal = vec3(normal.x, normal.y * ca - normal.z * sa, normal.y * sa + normal.z * ca); }").replace("vBack = 0.;", "vBack = step(normal.z, -.5);");
        s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vBack, vGold;").replace("#include <color_fragment>", "#include <color_fragment>\n diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(.78, .30, .02), step(.5, vBack)), vec3(.74, .36, .06), vGold);").replace("#include <metalnessmap_fragment>", "float metalnessFactor = metalness; metalnessFactor = max(metalnessFactor, vGold * .95);");
      }
    };
    m.customProgramCacheKey = () => `leaf${colour}`;
  };
  const lm = place.live({ color: [0.78, 0.76, 0.71], rough: 0.28 });
  inject(lm, true);
  const blades = new THREE.Mesh(leaf, lm), dm = new THREE.MeshDepthMaterial();
  inject(dm, false);
  blades.customDepthMaterial = dm;
  blades.castShadow = blades.receiveShadow = true;
  blades.frustumCulled = false;
  scene.add(blades);
  const reader = place.parts.reader, lens = place.parts.lens, rx = new Spring(), rz = new Spring();
  rz.x = 2;
  let fault = -1, fT = 0;
  const F = { row: 10, x: 0.5 };
  const listen = (dt: number, time: number) => {
    wu.uTime.value = time;
    lines.forEach((l, i) => {
      l.t += dt;
      wu.uLo.value.setComponent(i, l.t > 60 ? 0 : (0.3 * (1 - Math.exp(-l.t / 0.02)) + 0.7 * motor((l.t - 0.1) / 0.6)) * (1 - motor((l.t - 2.3) / 1.2)));
      wu.uLg.value.setComponent(i, l.t > 60 ? 0 : Math.min(1, l.t / 0.05));
    });
    fT += dt;
    // break up, be noticed, be marked, clear
    if (fault < 0 || fT > 7.5) {
      fault++;
      fT = 0;
      f1.copy(f0);
      Object.assign(F, FAULT(fault));
      f0.set(F.row, F.x, 0, 0);
    }
    f0.w = Math.min(1, fT * 1.4);
    f1.w = Math.max(0, f1.w - dt * 1.2);
    const go = fT > 1.1;
    rx.to(go ? (F.x - 0.5) * w : rx.x, 16, 8, dt);
    rz.to(go ? h0 + ((F.row + 0.5) / rows) * (h1 - h0) : rz.x, 22, 9, dt);
    reader.position.x = lens.position.x = rx.x;
    lens.position.y = rz.x;
  };

  // ───────────────────────────── the title press
  interface Drum { x: number; w: number; f: number[] }
  const drums = place.info.drums as Drum[], faces = (place.info.press as number[])[4];
  const D = drums.map((_, i) => ({ o: place.parts[`drum${i}`], s: new Spring(), at: 0 }));
  let round = -1, pT = 99;
  const cuts = new Cuts(place, D.map((x) => firstMesh(x.o)), { gap: 0.05, slip: 0.06, line: 0.0045, hold: 2.6, shut: 0.7 });
  cuts.warm(scene);
  const press = (dt: number) => {
    cuts.update(dt);
    // open, they wait; closed, they print again
    if (cuts.busy) pT = 10.6;
    pT += dt;
    if (pT > 11) {
      round++;
      pT = 0;
    }
    D.forEach((x, i) => {
      // spin up, look through a few, settle: left to right, as a sentence is written
      const go = 0.5 + i * 0.62, k = pT - go;
      if (k > 0 && k - dt <= 0) x.at += faces + 3 + ((round * 5 + i * 7) % faces);
      const near = Math.abs(x.at - x.s.x);
      // fast far away, then click into the slot
      x.s.to(x.at, near > 1.2 ? 5 : 90, near > 1.2 ? 4.4 : 15, dt);
      x.o.rotation.x = (x.s.x * 2 * Math.PI) / faces;
    });
  };

  const R = STOPS[1].rests, end = STOPS[1].end;
  const shot = path([
    { t: 0, pos: [-12.2, -8.9 - STAND, 1.5], at: [-12.2, -4, 1.5], mm: 24, ap: 0 },
    { t: 1.0, pos: [-12.2, -7.2, 1.5], at: [-11.6, -2, 1.55], mm: 24, ap: 0 },
    { t: 1.7, pos: [-11.6, -4.7, 1.5], at: [-9.0, 1.2, 1.9], mm: 23, ap: 0.05 },
    { t: R[0], pos: [-6.35, -4.72, 1.85], at: [-5.42, 1.5, 2.2], mm: 23, ap: 0.12, focus: 4.8, rest: true },
    { t: 6.3, pos: [-4.3, -1.6, 1.6], at: [-1.6, 1.9, 2.0], mm: 24, ap: 0.12 },
    { t: R[1], pos: [1.5, -3.5, 1.5], at: [0.05, 2, 1.55], mm: 23, ap: 0.08, focus: 5, rest: true },
    { t: 10.7, pos: [5.0, -1.8, 2.1], at: [7.6, 1.4, 1.9], mm: 26, ap: 0.2 },
    { t: R[2], pos: [7.7, -3.1, 1.75], at: [6.95, 1.3, 1.82], mm: 25, ap: 0.14, focus: 4.4, rest: true },
    { t: 14.4, pos: [11.7, 0.2, 1.55], at: [12.5, 4, 1.4], mm: 25, ap: 0 },
    { t: 15.2, pos: [12.4, 3.4, 1.5], at: [12.4, 8, 1.5], mm: 24, ap: 0 },
    { t: end, pos: [12.4, 5.8 - STAND, 1.5], at: [12.4, 9, 1.5], mm: 24, ap: 0 },
  ]);
  const L = look({ exposure: 0.6, contrast: 1.07, saturation: 1.0, bloom: 0.02, vignette: 0.1, ao: 0.85, aoR: 0.3 });
  const enter = page(scene, [-12.2, -8.9, 0], L.exposure, "slope");
  page(scene, [12.4, 5.8, 0], L.exposure, "blank").at(-9);
  const wall = new THREE.Plane(new THREE.Vector3(0, 0, 1), yb), hit = new THREE.Vector3(), feel = new Spring(), shove = new Spring();
  // ── the sword ──
  const H = [3.5, 7.7, 12.0], lineOf = [[at([-9.75, 1.25, 1.5]), at([-6.7, 1.25, 2.0])], [at([-3.3, 2, 0.95]), at([3.3, 2, 3.3])], [at([9.9, 1.0, 1.72]), at([6.1, 1.0, 2.24])]];
  const planes = lineOf.map(([a, b], i) => new THREE.Plane().setFromCoplanarPoints(a, b, shot(H[i], newShot()).pos.clone()));
  const move = kata([
    ...openers(enter, shot, IN),
    raised(shot, [H[0] - 0.75, H[0] - 0.5], true), strike(shot, H[0], ...(lineOf[0] as [THREE.Vector3, THREE.Vector3]), { s: 1.9 }),
    raised(shot, [H[1] - 0.75, H[1] - 0.5], true), strike(shot, H[1], ...(lineOf[1] as [THREE.Vector3, THREE.Vector3]), { s: 3.4, near: 0.8 }),
    raised(shot, [H[2] - 0.75, H[2] - 0.5]), strike(shot, H[2], ...(lineOf[2] as [THREE.Vector3, THREE.Vector3]), { s: 2.2 }),
    ready(shot, [end - 0.45, end + 1]),
  ]);
  let was = 0;
  const act: Act = {
    pose: (u, o) => void move.at(u, o),
    loose: yours([[-1, 0.8], ...H.map((h) => [h - 0.7, h + 0.4] as [number, number]), [end - 0.4, end + 1]]),
    home: (u) => (Math.abs(u - R[1]) < 1 ? [0.55, -0.35] : u < 6 ? [-0.62, -0.1] : [0.68, -0.2]),
    wake: () => 0.8,
    aura: () => 0.6,
    holds: H.map((h) => holdAt(h, 0.075)),
    invites: [{ at: at([-8.1, 1.1, 1.5]), tilt: -6 }, { at: at([0.4, 1.9, 2.55]), tilt: -7 }, { at: at([8, 1, 2.1]), tilt: 5 }],
    ink(u, s) {
      for (const h of H) {
        impact(s, u - h, { len: 0.075, first: 0.03 });
        jolt(s, u - h, 0.009);
      }
    },
    cut({ plane, along, u }) {
      if (u < 6.2) halve(plane.normal, (b) => Math.abs(plane.distanceToPoint(b.p)) < 0.085);
      else if (u < 10.6) {
        part(plane);
        shove.v = 4;
      } else cuts.cut(plane, along);
    },
  };
  return {
    scene, place, look: L, sway: 0.13, shot, act,
    update(c: Ctx) {
      const u = c.u;
      if (passed(was, u, H[0])) halve(planes[0].normal, (b) => b.leg === "lane");
      if (passed(was, u, H[1])) {
        part(planes[1]);
        shove.v = 5;
      }
      if (passed(was, u, H[2])) cuts.cut(planes[2], lineOf[2][1].clone().sub(lineOf[2][0]).normalize());
      was = u;
      enter.at(u - IN);
      // the sun's shadow follows whichever machine you're at
      const fx = u < 6.2 ? -8.2 : u < 10.6 ? 0 : 8.2, dx = fx + 8;
      key.position.set(at0.x + dx, at0.y, at0.z);
      key.target.position.set(tg0.x + dx, tg0.y, tg0.z);
      if (u < 7) router(c.dt, c.time);
      if (u > 4.4 && u < 12.6) {
        const on = c.has && !c.moving && Math.abs(u - R[1]) < 0.6 && c.ray.ray.intersectPlane(wall, hit);
        if (on) wu.uHit.value.set(hit.x, hit.y, 0, 0);
        wu.uHit.value.z = feel.to(on ? 1 : 0, 40, 10, c.dt);
        wu.uHit.value.w = shove.to(0, 5, 2.2, c.dt);
        listen(c.dt, c.time);
      }
      if (u > 8.7) {
        press(c.dt);
      }
    },
  };
};
