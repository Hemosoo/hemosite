/**
 * PennSori: a black stage before the group comes on. One microphone, one
 * light on it, and the green and the pink of the show on the walls behind.
 * Round it hangs a chord you can stand inside: four rings of rods, one ring
 * to a voice, the bass outermost and longest. Each
 * ring swings as a standing wave, and the four waves are in the whole-number
 * ratios of the chord being held, so the shapes only close up when the
 * voices agree. Under them a black plate of sand finds the same chord as a
 * figure. The sword goes through all of it at once, on a slant, the way
 * bamboo is cut to test an edge: a hundred and eighteen rods let go of their
 * lower halves, which drop, stand on end in the sand, and are drawn up again
 * and joined with gold. Every stroke of yours does it again, and moves the chord.
 */
import * as THREE from "three";
import { loadPlace } from "../../stage/place";
import { look } from "../../stage/post";
import { kata } from "../../blade/kata";
import { at } from "../../stage/screens";
import { damp, path } from "../../stage/shot";
import type { Ctx, LoadPlace } from "../../stage/types";
import { STOPS } from "../script";
import { also, leafGold } from "../gold";
import { holdAt, impact, jolt, openers, raised, ready, strike, yours } from "../moves";
import type { Act } from "../rig";
import { motor, passed, Spring, STAND } from "./parts";
import { IN, page } from "../wall";
import { sing } from "./voices";

/** Four-part chords as ratios over one root: root position, first inversion, a fourth above, a dominant. */
const CHORDS = [[2, 3, 4, 5], [5, 6, 8, 10], [4, 6, 9, 12], [3, 4, 5, 8]];
const VOICES = [
  { r: 3, n: 40, len: 2.3, w: 0.021, col: "ink" },
  { r: 2, n: 34, len: 1.75, w: 0.016, col: "brass" },
  { r: 1, n: 26, len: 1.25, w: 0.0125, col: "ceramic" },
  { r: 0, n: 18, len: 0.85, w: 0.0095, col: "brass" },
];

/** Light seen from the side, in a little haze: strongest down the middle, gone by the floor. */
function beam(from: THREE.Vector3, to: THREE.Vector3, half: number, len: number, col: [number, number, number], k: number) {
  const r = Math.tan((half * Math.PI) / 180) * len, g = new THREE.CylinderGeometry(0.06, r, len, 48, 1, true).translate(0, -len / 2, 0);
  const m = new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Vector3(...col).multiplyScalar(k) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 n, v; varying float d; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -p.xyz; d = -position.y / ${len.toFixed(2)}; gl_Position = projectionMatrix * p; }`,
    fragmentShader: "varying vec3 n, v; varying float d; uniform vec3 c; void main(){ float e = abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(c * pow(e, 2.4) * (1. - smoothstep(.45, 1., d)) / (.25 + 2.2 * d), 1.); }",
  });
  const o = new THREE.Mesh(g, m);
  o.position.copy(from);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), to.clone().sub(from).normalize());
  o.name = "beam";
  return o;
}

export const load: LoadPlace = async (gl) => {
  const place = await loadPlace({ name: "chord", macro: { ando: 0.16, floor: 0.2 }, keys: [[0, 0, 8, 1.4]] }, gl);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.05, 0.07, 0.14).multiplyScalar(0.5);
  scene.add(place.group);
  // the one light on the microphone is live; its bounce, and the green and the pink, are baked
  const [kx, ky, kz, lx, ly, lz, watts, wide] = place.info.key as number[], from = at([kx, ky, kz]), to = at([lx, ly, lz]);
  const key = new THREE.SpotLight("#ffe9c8", watts / (4 * Math.PI), 0, (wide * Math.PI) / 360, 0.22, 2);
  key.position.copy(from);
  key.target.position.copy(to);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 12;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.012;
  key.shadow.radius = 3;
  scene.add(key, key.target);
  place.u.uLive.value = 1;
  place.group.traverse((o) => void ((o as THREE.Mesh).isMesh && (o.castShadow = o.receiveShadow = true)));
  const beams = [beam(from, to, wide / 2, 8, [1, 0.88, 0.7], 0.05), beam(at([-3.6, -2.2, 6.6]), at([-3.9, 5.6, 2.0]), 22, 8.5, [0.06, 0.62, 0.2], 0.045), beam(at([4.4, -1.5, 6.4]), at([4.4, 4.6, 2.2]), 22, 7, [1, 0.12, 0.34], 0.045)];
  scene.add(...beams);
  const rings = place.info.rings as number[], top = place.info.top as number;
  const L = look({ exposure: 0.82, contrast: 1.08, saturation: 1.0, bloom: 0.03, vignette: 0.16, ao: 0.8, aoR: 0.4 });
  const mats: Record<string, THREE.Material> = {
    ink: place.live({ color: [0.012, 0.012, 0.014], rough: 0.3 }),
    brass: place.live({ color: [0.5, 0.29, 0.095], rough: 0.24, metal: 1 }),
    ceramic: place.live({ color: [0.8, 0.77, 0.7], rough: 0.2 }),
  };
  const leaf = leafGold(place);
  const wire = place.live({ color: [0.3, 0.3, 0.3], rough: 0.4, metal: 0.8 });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), T = new THREE.Vector3(), T2 = new THREE.Vector3(), D = new THREE.Vector3(), Q2 = new THREE.Quaternion(), NIL = new THREE.Matrix4().makeScale(0, 0, 0);
  /** How long the cut halves stand in the sand. */
  const BACK = 2.7;
  const rows = VOICES.map((v) => {
    const cap = v.w * 0.9, prof = [[0, -v.len / 2], [v.w * 0.7, -v.len / 2], [v.w, -v.len / 2 + cap], [v.w, v.len / 2 - cap], [v.w * 0.7, v.len / 2], [0, v.len / 2]].map(([x, y]) => new THREE.Vector2(x, y));
    const rod = new THREE.InstancedMesh(new THREE.LatheGeometry(prof, 18), mats[v.col], v.n * 2), gold = new THREE.InstancedMesh(new THREE.CylinderGeometry(v.w * 1.05, v.w * 1.05, 0.02, 20), leaf, v.n * 2), line = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0022, 0.0022, 1, 4, 1, true).translate(0, 0.5, 0), wire, v.n);
    rod.castShadow = rod.receiveShadow = true;
    gold.castShadow = true;
    rod.frustumCulled = line.frustumCulled = gold.frustumCulled = false;
    scene.add(rod, line, gold);
    const cuts = Array.from({ length: v.n }, () => ({ f: 0, t: -1, x: new THREE.Vector3(), low: 0 }));
    return { v, rod, line, gold, cuts, ph: 0, amp: 0, det: new Spring(), push: Array.from({ length: v.n }, () => new Spring()), n: new Spring() };
  });
  rows.forEach((r, i) => (r.n.x = CHORDS[0][i]));

  // ── the plate: sand gathers where the plate is still ──
  const [pr, pz] = place.info.plate as number[];
  const su = { m: { value: new THREE.Vector4(2, 3, 4, 5) }, k: { value: 1 }, hit: { value: new THREE.Vector4(9, 9, 0, 0) } };
  const grain = place.live({ color: [1, 1, 1], rough: 0.92 });
  grain.transparent = true;
  grain.polygonOffset = true;
  grain.polygonOffsetFactor = grain.polygonOffsetUnits = -2;
  also(grain as Parameters<typeof also>[0], "sand", (s) => {
    Object.assign(s.uniforms, su);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vP;").replace("#include <begin_vertex>", "#include <begin_vertex>\n vP = position.xz;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec2 vP; uniform vec4 m, hit; uniform float k; float sandR;
float sh(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float sn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(sh(i), sh(i + vec2(1, 0)), f.x), mix(sh(i + vec2(0, 1)), sh(i + vec2(1, 1)), f.x), f.y); }
// modes of a round plate: rings from the high voices, spokes from the low
float mode(vec2 p){ float r = length(p) / ${pr.toFixed(2)}, a = atan(p.y, p.x); return cos(r * 3.1416 * m.z * .72) * cos(a * m.x) + cos(r * 3.1416 * m.w * .62 + .6) * cos(a * m.y * 2.) * .8 + cos(r * 3.1416 * (m.x + m.y) * .5) * .45; }
float heap(vec2 p){ vec2 w = (vec2(sn2(p * 7.), sn2(p * 7. + 40.)) - .5) * .05; float s = abs(mode(p + w)); float d = exp(-s * s * mix(3., 26., k)); return d * smoothstep(1., .93, length(p) / ${pr.toFixed(2)}) * (1. - hit.w * exp(-dot(p - hit.xy, p - hit.xy) * 14.)); }`)
      .replace("#include <color_fragment>", `float sH = heap(vP); sandR = sh(floor(vP * 420.)); diffuseColor.rgb = mix(vec3(.72, .68, .60), vec3(.98, .95, .88), sandR); diffuseColor.a = step(1. - sH * 1.25 - .012, sh(floor(vP * 210.))) * smoothstep(0., .1, sH + .02);`)
      .replace("#include <normal_fragment_maps>", `{ float ex = .012; vec3 q = normalize(vec3(-(heap(vP + vec2(ex, 0.)) - sH) / ex * .05, 1., -(heap(vP + vec2(0., ex)) - sH) / ex * .05)); q += (vec3(sandR, .5, sh(floor(vP * 420.) + 9.)) - .5) * .55; normal = normalize((viewMatrix * vec4(q, 0.)).xyz); }`);
  });
  const sand = new THREE.Mesh(new THREE.CircleGeometry(pr - 0.02, 96).rotateX(-Math.PI / 2), grain);
  sand.position.y = pz + 0.0025;
  sand.receiveShadow = true;
  scene.add(sand);

  const enter = page(scene, [0, -8.5, 0], L.exposure, "moon");
  // the way out stays dark until you turn to it
  const out = page(scene, [0, 8.5, 0], L.exposure, "blank");
  out.at(-9);
  const rest = STOPS[3].rests[0], end = STOPS[3].end;
  const shot = path([
    { t: 0, pos: [0, -8.5 - STAND, 1.5], at: [0, -4, 1.5], mm: 24, ap: 0 },
    { t: 1.6, pos: [0, -5.9, 1.2], at: [0, 0, 2.6], mm: 22, ap: 0.05 },
    { t: 3.6, pos: [0.5, -2.6, 0.75], at: [0, 0.35, 5.2], mm: 20, ap: 0.06 },
    { t: rest, pos: [-2.35, -4.35, 1.65], at: [0.95, 0.3, 1.98], mm: 21, ap: 0.04, focus: 4.9, rest: true },
    { t: 7.4, pos: [-3.6, 1.2, 1.8], at: [-0.6, 6, 1.6], mm: 23, ap: 0.05 },
    { t: 8.4, pos: [0, 5.7, 1.5], at: [0, 9, 1.5], mm: 24, ap: 0 },
    { t: end, pos: [0, 8.5 - STAND, 1.5], at: [0, 13, 1.5], mm: 24, ap: 0 },
  ]);
  /** Everything the plane meets is cut there, nearest first. */
  const sever = (pl: THREE.Plane, eye: THREE.Vector3) => {
    let n = 0;
    rows.forEach((r) => r.cuts.forEach((k, i) => {
      if (k.t >= 0 && k.t < BACK + 1.1) return;
      D.copy(T.set(Math.cos((i / r.v.n) * Math.PI * 2) * rings[r.v.r], top, Math.sin((i / r.v.n) * Math.PI * 2) * rings[r.v.r])).sub(k.x).normalize();
      const s = -pl.distanceToPoint(k.x) / pl.normal.dot(D), f = s / r.v.len + 0.5;
      if (!(f * r.v.len > 0.13 && (1 - f) * r.v.len > 0.13)) return;
      k.f = f;
      k.t = -Math.min(0.12, 0.016 * k.x.distanceTo(eye));
      n++;
    }));
    return n;
  };
  const HIT = 4.7, a = at([2.5, -0.8, 2.72]), b = at([-2.5, -0.8, 3.3]), slant = new THREE.Plane().setFromCoplanarPoints(a, b, at([0, 3, 3.1]));
  const move_ = kata([...openers(enter, shot, IN), raised(shot, [HIT - 0.85, HIT - 0.45]), strike(shot, HIT, a, b, { s: 2.6, near: 0.75 }), ready(shot, [end - 0.45, end + 1])]);
  let was = 0;
  const act: Act = {
    pose: (u, o) => void move_.at(u, o),
    loose: yours([[-1, 1.0], [HIT - 0.8, HIT + 0.4], [end - 0.4, end + 1]]),
    home: [0.66, -0.2],
    aura: () => 0.6,
    holds: [holdAt(HIT, 0.1)],
    invites: [{ at: at([0, -0.8, 2.6]), tilt: 6 }],
    ink(u, s) {
      impact(s, u - HIT, { len: 0.1, first: 0.035 });
      jolt(s, u - HIT, 0.01);
    },
    cut({ plane, c }) {
      sever(plane, c.cam.position);
      move(true);
    },
  };
  let chord = 0, held = 0, tune = 1;
  const plate = new THREE.Plane(new THREE.Vector3(0, 1, 0), -pz), hit = new THREE.Vector3();
  const move = (loud: boolean) => {
    chord = (chord + 1) % CHORDS.length;
    held = 0;
    tune = 0;
    if (loud) sing(CHORDS[chord]);
    rows.forEach((r) => (r.det.v += 1.6));
  };
  return {
    scene, place, look: L, sway: 0.18, shot, act, steel: 1.5, fill: 0.5,
    update(c: Ctx) {
      const u = c.u, still = !c.moving && Math.abs(u - rest) < 0.5;
      enter.at(u - IN);
      out.dim(0.004 + 0.996 * motor((u - rest - 0.5) / 1.7));
      if (passed(was, u, HIT)) sever(slant, c.cam.position);
      was = u;
      held += c.dt;
      if (held > 15 && still) move(false);
      tune = damp(tune, 1, 0.7, c.dt);
      const ray = c.ray.ray, grow = motor((u - 0.6) / 2.6);
      let off = 0;
      rows.forEach((r, i) => {
        const n = r.n.to(CHORDS[chord][i], 9, 4.2, c.dt), R = rings[r.v.r], base = 1.55 + (3 - i) * 0.0 + r.v.len / 2 + i * 0.42;
        r.det.to(0, 6, 1.4, c.dt);
        // slow enough to read: the ratio is kept, the pitch is three hundred times lower
        r.ph += c.dt * n * 0.24 * (1 + r.det.x * 0.05);
        r.amp = damp(r.amp, (0.34 - i * 0.045) * (0.75 + 0.25 * Math.sin(c.time * 0.23 + i)), 1.5, c.dt);
        for (let k = 0; k < r.v.n; k++) {
          const a = (k / r.v.n) * Math.PI * 2, x = Math.cos(a) * R, z = Math.sin(a) * R;
          const wave = Math.sin(a * Math.round(n) + 0.6) * Math.cos(r.ph) + 0.35 * Math.sin(a * Math.round(n) - r.ph * 0.5);
          P.set(x, base + wave * r.amp + (1 - grow) * (top - base - r.v.len / 2 - 0.15), z);
          let want = 0;
          if (still && c.has) want = Math.max(0, 1 - Math.sqrt(ray.distanceSqToPoint(P)) / 0.6);
          const p = r.push[k].to(want, 30, 3.2, c.dt);
          off = Math.max(off, want);
          // it hangs on one long wire, so a nudge is a swing
          T.set(x, top, z);
          D.set(x, 0, z).normalize().multiplyScalar(p * 0.42);
          D.x += Math.sin(c.time * 0.9 + k * 1.7 + i) * 0.006;
          P.x += D.x;
          P.z += D.z;
          Q.setFromUnitVectors(up, D.copy(T).sub(P).normalize());
          const cut = r.cuts[k], len = r.v.len;
          cut.x.copy(P);
          if (cut.t > -0.5) cut.t += c.dt;
          if (cut.t <= -0.5) {
            r.rod.setMatrixAt(k, M.compose(P, Q, S.set(1, 1, 1)));
            r.rod.setMatrixAt(k + r.v.n, NIL);
            r.gold.setMatrixAt(k, NIL);
            r.gold.setMatrixAt(k + r.v.n, NIL);
          } else {
            const f = cut.f, lo = f * len, t = Math.max(0, cut.t - 0.05), late = BACK + ((k * 0.618) % 1) * 0.5, up = motor((cut.t - late) / 1.1);
            // the part that's still hung
            D.set(0, lo / 2, 0).applyQuaternion(Q).add(P);
            r.rod.setMatrixAt(k, M.compose(D, Q, S.set(1, 1 - f, 1)));
            D.set(0, lo - len / 2 + 0.01, 0).applyQuaternion(Q).add(P);
            r.gold.setMatrixAt(k, M.compose(D, Q, S.set(1, 1, 1)));
            // and the part that isn't: down, a knock, on its end in the sand, and up again
            D.set(0, (lo - len) / 2, 0).applyQuaternion(Q).add(P);
            const floor = (R < pr ? pz : 0.0) + lo / 2, h = Math.max(0, D.y - floor), g = 7, tl = Math.sqrt((2 * h) / g), after = t - tl;
            const fall = t < tl ? (g * t * t) / 2 : h - 0.05 * Math.abs(Math.sin(after * 9)) * Math.exp(-after * 5);
            const lean = t < tl ? 0.05 * Math.sin((t / tl) * Math.PI) : 0.035 * Math.sin(after * 11) * Math.exp(-after * 3);
            D.y -= fall * (1 - up);
            Q2.setFromAxisAngle(T2.set(Math.cos(k * 2.4), 0, Math.sin(k * 2.4)), lean * (1 - up));
            if (up > 0 || t <= 0) Q2.slerp(Q, up || 1);
            r.rod.setMatrixAt(k + r.v.n, M.compose(D, Q2, S.set(1, f, 1)));
            D.add(T2.set(0, lo / 2 - 0.01, 0).applyQuaternion(Q2));
            r.gold.setMatrixAt(k + r.v.n, M.compose(D, Q2, S.set(1, 1, 1)));
          }
          D.set(0, r.v.len / 2, 0).applyQuaternion(Q).add(P);
          r.line.setMatrixAt(k, M.compose(D, Q, S.set(1, D.distanceTo(T), 1)));
        }
        r.gold.instanceMatrix.needsUpdate = r.rod.instanceMatrix.needsUpdate = r.line.instanceMatrix.needsUpdate = true;
        su.m.value.setComponent(i, n);
      });
      su.k.value = damp(su.k.value, tune * (1 - off * 0.6), 2.4, c.dt);
      const on = still && c.has && ray.intersectPlane(plate, hit) && Math.hypot(hit.x, hit.z) < pr;
      if (on) su.hit.value.set(hit.x, hit.z, 0, su.hit.value.w);
      su.hit.value.w = damp(su.hit.value.w, on ? 0.85 : 0, 3, c.dt);
    },
  };
};
