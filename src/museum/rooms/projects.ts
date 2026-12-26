/**
 * Projects: how this website draws one frame, taken apart. Six sheets of
 * glass on a rail, each carrying one stage of a real frame from this same
 * site (its wires, its colours, its baked light, the sun, the picture). They
 * swing in edge-on, turn to face you and run together until six layers are
 * one image, then draw apart again. The pointer pulls the stack open like an
 * accordion. The sword is what separates them: one stroke across the finished
 * frame and it falls into its layers, each with a gilded edge. Cut them and
 * they mend, and turn over to another room's frame.
 */
import * as THREE from "three";
import { loadPlace, loadTexture } from "../../stage/place";
import { look } from "../../stage/post";
import { kata } from "../../blade/kata";
import { damp, newShot, path } from "../../stage/shot";
import { letter } from "../../stage/lettering";
import type { Ctx, LoadPlace } from "../../stage/types";
import { at } from "../../stage/screens";
import { STOPS } from "../script";
import { Cuts } from "../cuts";
import { holdAt, impact, jolt, openers, raised, ready, strike, yours } from "../moves";
import type { Act } from "../rig";
import { motor, passed, Spring, STAND, sun } from "./parts";
import { IN, page } from "../wall";

const NAMES = ["Geometry", "Colour", "Bounced light", "Sun", "Contact", "Frame"];
export const SUBJECTS = ["gate", "arc", "petals"];

export const load: LoadPlace = async (gl) => {
  const place = await loadPlace({ name: "passes", macro: { ando: 0.16, floor: 0.2 }, keys: [[-5, -4, 5, 1], [-5, 2, 5, 1], [0, -8, 4, 0.4]] }, gl);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.74, 0.86, 1.05).multiplyScalar(2.2);
  scene.add(place.group);
  sun(scene, place, 8.5, "#ffeacd", [-1, -1, 1], [7, 7.6]);
  const [, W, H, Z0] = place.info.plates as number[];
  const pics = await Promise.all(SUBJECTS.flatMap((s) => NAMES.map((_, i) => loadTexture(`pass_${s}_${i}.webp`, true, { max: 1600, repeat: false }))));
  const names = await Promise.all(NAMES.map((n) => letter([{ text: n, x: 0, y: 0.022, size: 0.085, weight: 600 }], 1, 0.12, 700)));
  const L = look({ exposure: 1.5, contrast: 1.0, saturation: 0.94, bloom: 0.03, vignette: 0.16, ao: 0.8, aoR: 0.4 });
  const sheet = NAMES.map((_, i) => {
    const o = place.parts[`plate${i}`], u = { a: { value: pics[i] }, b: { value: pics[i] }, n: { value: names[i] }, f: { value: pics[5] }, one: { value: 0 }, e: { value: 1 }, i: { value: i }, time: place.u.uTime };
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(W - 0.05, H - 0.05),
      new THREE.ShaderMaterial({
        uniforms: u, transparent: true, side: THREE.DoubleSide, depthWrite: false,
        vertexShader: "varying vec2 q; varying vec3 v, w; void main(){ q = uv; vec4 p = modelMatrix * vec4(position, 1.); v = cameraPosition - p.xyz; w = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * p; }",
        // light comes through the sheet from the room; the ink is thin
        fragmentShader: `varying vec2 q; varying vec3 v, w; uniform sampler2D a, b, n, f; uniform float one, e, i, time;
void main(){ bool back = dot(v, w) < 0.; vec2 p = back ? vec2(1. - q.x, q.y) : q; vec2 g = vec2(p.x, 1. - p.y); vec4 c = back ? texture2D(b, g) : texture2D(a, g), all = texture2D(f, g);
  // together they are one frame: every sheet hands over to it
  if (!back) c = mix(c, all, one);
  vec2 s = vec2(p.x * ${(W - 0.05).toFixed(3)} - .04, p.y * ${(H - 0.05).toFixed(3)} - .035); float t = s.x > 0. && s.x < 1. && s.y > 0. && s.y < .12 ? texture2D(n, vec2(s.x, s.y / .12)).r : 0.;
  float A = max(c.a * .97, t * .92 * (1. - one)); vec3 col = mix(c.rgb, vec3(.92), t * (1. - one) * step(c.a, .5)); gl_FragColor = vec4(col * e, A); }`,
      })
    );
    m.position.y = Z0 - 0.18 + H / 2;
    m.position.z = 0.011;
    m.renderOrder = 10 - i;
    o.add(m);
    o.traverse((x) => {
      if ((x as THREE.Mesh).isMesh && x !== m && ((x as THREE.Mesh).material as THREE.Material).name === "glass") (x as THREE.Mesh).castShadow = false;
    });
    return { o, u, m, z: new Spring(), turn: new Spring(), want: 0, home: o.position.z };
  });
  sheet.forEach((s) => (s.z.x = s.home));
  const enter = page(scene, [0, -11.3, 0], L.exposure, "blinds");
  page(scene, [4.4, 7.4, 0], L.exposure, "blank").at(-9);
  const rest = STOPS[2].rests[0], end = STOPS[2].end;
  const shot = path([
    { t: 0, pos: [0, -11.3 - STAND, 1.5], at: [0, -8, 1.5], mm: 24, ap: 0 },
    { t: 1.5, pos: [0, -9.1, 1.45], at: [0, 0, 1.25], mm: 24, ap: 0.03 },
    { t: 3.7, pos: [0, -7.0, 1.28], at: [0, 0, 1.24], mm: 29, ap: 0.05, rest: true },
    { t: rest, pos: [-3.7, -6.9, 1.62], at: [-0.35, -1.5, 1.1], mm: 25, ap: 0.05, focus: 5.4, rest: true },
    { t: 7.5, pos: [2.8, -4.6, 1.5], at: [4.2, 3, 1.45], mm: 25, ap: 0.05 },
    { t: 8.6, pos: [4.4, 3.4, 1.5], at: [4.4, 9, 1.5], mm: 24, ap: 0 },
    { t: end, pos: [4.4, 7.4 - STAND, 1.5], at: [4.4, 12, 1.5], mm: 24, ap: 0 },
  ]);
  const HIT = 4.1, a = at([-1.75, -1.25, 0.62]), b = at([1.75, -1.25, 1.78]);
  place.group.updateMatrixWorld(true);
  const solid: THREE.Mesh[] = [];
  sheet.forEach((s) => s.o.traverse((x) => void ((x as THREE.Mesh).isMesh && solid.push(x as THREE.Mesh))));
  const cuts = new Cuts(place, solid, { gap: 0.07, slip: 0.13, line: 0.006, hold: 2.9, shut: 0.9 });
  cuts.warm(scene);
  const move = kata([...openers(enter, shot, IN), raised(shot, [HIT - 0.8, HIT - 0.45], true), strike(shot, HIT, a, b, { s: 2.1, near: 0.78 }), ready(shot, [end - 0.45, end + 1])]);
  const way = b.clone().sub(a).normalize(), across = new THREE.Plane().setFromCoplanarPoints(a, b, shot(HIT, newShot()).pos.clone());
  let was = 0;
  const act: Act = {
    pose: (u, o) => void move.at(u, o),
    loose: yours([[-1, 0.9], [HIT - 0.75, HIT + 0.4], [end - 0.4, end + 1]]),
    home: [0.7, -0.3],
    aura: () => 0.6,
    holds: [holdAt(HIT, 0.09)],
    invites: [{ at: at([0, -1.3, 1.1]), tilt: -8 }],
    ink(u, s) {
      impact(s, u - HIT, { len: 0.09, first: 0.035 });
      jolt(s, u - HIT, 0.01);
    },
    cut({ plane, along }) {
      if (cuts.cut(plane, along)) next = Math.min(next, 4.4);
    },
  };
  let subject = 0, face = 0, next = 9, open = 1, sel = -1;
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.2), hit = new THREE.Vector3();
  const flip = () => {
    subject = (subject + 1) % SUBJECTS.length;
    face++;
    sheet.forEach((s, i) => {
      s.want = i * 0.13;
      // the side coming round carries the new frame
      const t = pics[subject * NAMES.length + i];
      if (face % 2) s.u.b.value = t;
      else s.u.a.value = t;
      s.u.f.value = pics[subject * NAMES.length + 5];
    });
  };
  return {
    scene, place, look: L, sway: 0.2, shot, act,
    update(c: Ctx) {
      const u = c.u, still = !c.moving && Math.abs(u - rest) < 0.5;
      enter.at(u - IN);
      if (passed(was, u, HIT)) cuts.cut(across, way);
      was = u;
      if (still) next -= c.dt;
      if (next < 0 && !cuts.busy) {
        next = 12;
        flip();
      }
      // apart → together (3.2 to 4.2) → apart again
      const shut = motor((u - 2.2) / 1.1) * (1 - (u < HIT ? 0 : 0.12 * (1 - Math.exp((HIT - u) / 0.03)) + 0.88 * motor((u - HIT - 0.16) / 0.95)));
      sel = -1;
      if (still && c.has && c.ray.ray.intersectPlane(plane, hit)) sel = hit.z;
      open = damp(open, still ? 0.86 + 0.14 * Math.sin(c.time * 0.5) : 1, 2, c.dt);
      sheet.forEach((s, i) => {
        const arrive = motor((u - 0.2 - i * 0.16) / 1.5);
        let z = s.home;
        // the pointer walks along the rail and the sheets there make room
        if (still && sel !== -1) z += Math.atan((s.home - sel) * 1.7) * 0.34;
        z = z * open;
        z = z * (1 - shut) + (1.2 - i * 0.032) * shut;
        s.o.position.z = s.z.to(z, 46, 12.5, c.dt);
        s.want = Math.max(0, s.want - c.dt);
        const goal = s.want > 0 ? Math.round(s.turn.x / Math.PI) * Math.PI : face * Math.PI;
        s.turn.to(goal, 20, 6.4, c.dt);
        s.o.rotation.y = s.turn.x + (1 - arrive) * (Math.PI * 0.5) + (still ? Math.sin(c.time * 0.6 + i) * 0.012 : 0);
        s.u.one.value = face % 2 ? 0 : shut * shut;
        s.u.e.value = 0.9 / L.exposure;
        // nearest last
        s.m.renderOrder = 20 + Math.round(s.o.position.z * 10);
      });
      place.group.updateMatrixWorld();
      cuts.update(c.dt);
    },
  };
};
