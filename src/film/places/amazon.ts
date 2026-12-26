/**
 * Amazon: one operations floor, three summers.
 *
 * 2026  the routing field: every cord is a route, and a call runs along it
 *       from its port up into the trough. Point at the field to send one.
 * 2025  the operations room: each line on the wall is one call. Most run
 *       clean; where a connection breaks up, the service picks that call out.
 * 2024  a compute node on the bench, fans running, and beside it titles being
 *       drafted, scored and one kept. (Bars, not words: the real ones aren't mine to show.)
 */
import * as THREE from "three";
import { loadPlace } from "../../stage/place";
import { look } from "../../stage/post";
import { damp, ease, path, setups, span } from "../../stage/shot";
import { at, NOISE, quad, shader } from "../../stage/screens";
import type { Ctx, LoadPlace } from "../../stage/types";
import { STOPS } from "../script";

/** Severed ends: what hangs from the trough swings, what stands on a port folds down over it. */
const SEVER = /* glsl */ `
 vec4 wq = modelMatrix * vec4(transformed, 1.); vRest = wq.xyz; vSince = uSev < 0. ? -1. : uSev - (7.3 - wq.z) / 9.;
 if (vSince > 0. && wq.y > .2) { float s = vSince, up = step(uSevH, wq.y), len = abs(wq.y - uSevH), r = fract(color.r * 91.7 + color.g * 13.); float w = up > .5 ? smoothstep(.9, 0., len) : smoothstep(.55, 0., len); w *= w;
  float fall = 1. - exp(-s * 6.) * cos(s * (9. + 5. * r)); float sway = exp(-s * 1.9) * sin(s * (7. + 4. * r) + r * 6.);
  if (up > .5) { wq.x += w * (.05 * fall + .16 * sway) ; wq.z += w * (.09 * exp(-s * 2.2) * sin(s * 6.) - .05 * (r - .5)); wq.y += w * .012; }
  else { wq.x += w * (.10 + .10 * r) * fall; wq.y -= w * (.16 + .16 * r) * fall; wq.z += w * (r - .5) * .16 * fall; } }
 vec4 mvPosition = viewMatrix * wq; gl_Position = projectionMatrix * mvPosition;`;

export const load: LoadPlace = async (gl) => {
  const place = await loadPlace({ name: "amazon", bins: ["leds"], mirrored: { tile: 0.9 }, macro: { tile: 0.25, rack1: 0, rack2: 0, rack3: 0, steel: 0, blacksteel: 0 }, box: [[-1, -13.5, 0], [1, 12, 3.5]], keys: [[0, -10, 3.4, 1], [0, -5, 3.4, 1], [0, -1, 3.4, 1], [4.3, 3, 1.9, 0.6]] }, gl);
  place.u.uBoxed.value = 0;
  const scene = new THREE.Scene();
  scene.add(place.group);
  const time = place.u.uTime;

  // ── activity lights: each blinks to its own traffic ──
  const raw = new Int16Array(place.bins.leds), n = raw.length / 5;
  const lg = new THREE.InstancedBufferGeometry().copy(quad() as unknown as THREE.InstancedBufferGeometry);
  const pos = new Float32Array(n * 3), inf = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos.set([raw[i * 5] / 1000, raw[i * 5 + 2] / 1000, -raw[i * 5 + 1] / 1000], i * 3);
    inf.set([raw[i * 5 + 3], raw[i * 5 + 4], (i * 0.618) % 1], i * 3);
  }
  lg.setAttribute("aP", new THREE.InstancedBufferAttribute(pos, 3));
  lg.setAttribute("aI", new THREE.InstancedBufferAttribute(inf, 3));
  lg.instanceCount = n;
  const burst = { value: 0 };
  const leds = new THREE.Mesh(
    lg,
    shader(
      `${NOISE} varying vec2 vUv; varying vec3 vI, vA; uniform float uTime, uBurst;
void main(){ float r = length(vUv - .5) * 2.; float load = .35 + .5 * n1(uTime * .35 + vA.z * 1.3 + vI.y * 9.) + uBurst * .4 * exp(-abs(vA.z - 5.3) * .6);
  float b = step(1. - load, h2(vec2(floor(uTime * (6. + 9. * vI.z)), vI.z * 91.))); b = vI.x > 1.5 ? 1. : b;
  vec3 c = vI.x < .5 ? vec3(.12, 1., .42) : vI.x < 1.5 ? vec3(1., .5, .08) : vec3(.35, .62, 1.); gl_FragColor = vec4(c * b * (vI.x > 1.5 ? .8 : 1.5) * (1. - smoothstep(.55, 1., r)) + c * .02, 1.); if (r > 1.) discard; }`,
      { uTime: time, uBurst: burst },
      { vert: `attribute vec3 aP, aI; varying vec2 vUv; varying vec3 vI, vA; void main(){ vUv = uv; vI = aI; vA = aP; vec3 q = aP + vec3(-aI.y * .002, position.y * .0036, position.x * .0046 * -aI.y); gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`, two: true }
    )
  );
  leds.frustumCulled = false;
  scene.add(leds);

  // ── the cords: jacketed fibre, with a call travelling in some of them ──
  const cords = place.parts.cords as THREE.Mesh;
  const kick = { value: -9 };
  // the run of the blade along them: when it started, and where it crosses
  const sever = { t: { value: -1 }, h: { value: 1.5 } };
  cords.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const old = m.material as THREE.MeshStandardMaterial, before = old.onBeforeCompile;
    old.envMapIntensity = 0.55;
    old.onBeforeCompile = (s, r) => {
      before(s, r);
      s.uniforms.uTime = time;
      s.uniforms.uKick = kick;
      s.uniforms.uSev = sever.t;
      s.uniforms.uSevH = sever.h;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 color; varying vec3 vCord, vRest; varying float vAlong, vSince; uniform float uSev, uSevH;").replace("#include <project_vertex>", SEVER).replace("#include <fog_vertex>", "#include <fog_vertex>\n vCord = color.rgb; vAlong = uv.x;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vCord, vRest; varying float vAlong, vSince; uniform float uTime, uKick, uSevH;").replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\n float gap = vRest.y - uSevH - .02 * sin(vRest.z * 40.); if (vSince > 0. && abs(gap) < .006) discard;").replace(
        "#include <emissivemap_fragment>",
        `float per = 3.5 + 6. * vCord.g, on = step(.45, fract(vCord.r * 37.3)); float head = fract(uTime / per + vCord.g) * 5.; float d = head - vAlong;
 float p = on * step(0., d) * exp(-d * 9.); float k = (uTime - uKick - vCord.r * .5) * 3.2 - vAlong; p += step(0., k) * exp(-k * 6.) * step(uTime - uKick, 3.) * 1.4; if (vSince > 0.) { p *= step(0., gap); totalEmissiveRadiance += vec3(1.3, 2.2, 4.6) * exp(-abs(gap) * 150.) * exp(-vSince * 2.6); }
 totalEmissiveRadiance += vec3(1., .62, .2) * p * 1.6;`
      );
    };
    old.customProgramCacheKey = () => "cord-cut";
    old.needsUpdate = true;
  });

  // ── the wall: 44 calls at once ──
  const wall = new THREE.Mesh(
    quad(),
    shader(
      `${NOISE} varying vec2 vUv; varying vec3 vP; uniform float uTime, uSel;
float bad(float id){ return step(.86, h1(id * 3.7 + 1.)); }
void main(){
  vec2 p = vUv * vec2(12., 3.25); vec3 c = vec3(.004, .007, .011); float N = 44.;
  // left two thirds: every call a line, scrolling
  float x = p.x, row = floor(p.y / 3.25 * N), y = fract(p.y / 3.25 * N) - .5; float px = fwidth(p.x);
  if (x < 8.15 && x > .25 && row > 0. && row < N - 1.) {
    float sp = .22 + .12 * h1(row + 9.), X = x - uTime * sp, id = floor(X / 5.3 + h1(row) * 7.) + row * 31., lx = fract(X / 5.3 + h1(row) * 7.) * 5.3, len = 2.2 + 2.8 * h1(id);
    float live = step(.12, lx) * step(lx, len); float b = bad(id), z = smoothstep(.25, .4, lx / len) * (1. - smoothstep(.62, .75, lx / len)) * b;
    float w = (n1(X * 9. + id) - .5) * .16 + (n1(X * 47. + id) - .5) * 1.5 * z; float gap = z * step(.72, h2(vec2(floor(X * 13.), id)));
    float l = (1. - smoothstep(.07, .07 + fwidth(y) * 1.3, abs(y - w))) * live * (1. - gap); vec3 k = mix(vec3(.30, .43, .55) * (.5 + .5 * h1(id + 4.)), vec3(1., .5, .1) * 2.1, smoothstep(0., .5, z)); c += k * l * smoothstep(8.1, 7.6, x) * smoothstep(.25, .7, x);
    // the service marks the stretch it has found
    float br = b * step(.1, lx - len * .33) * step(lx, len * .74) * (1. - smoothstep(.0, .05, abs(abs(y) - .47))); c += vec3(1., .5, .1) * br * .5 * live;
  }
  // right: the call it picked, drawn large, and the spread of the rest beneath it
  if (x > 8.55 && x < 11.75) {
    float u = (x - 8.55) / 3.2; float t = floor(uTime / 7.), f = fract(uTime / 7.);
    if (p.y > 1.55 && p.y < 3.05) { float v = (p.y - 2.3) / .75, z = smoothstep(.34, .42, u) * (1. - smoothstep(.62, .7, u)), s = (n1(u * 40. + t * 9.) - .5) * .35 + (n1(u * 160. + t) - .5) * 1.7 * z; float dr = step(u, f * 1.6);
      c += mix(vec3(.4, .56, .7), vec3(1., .5, .1) * 1.7, z) * (1. - smoothstep(.02, .055, abs(v - s))) * dr; c += vec3(1., .5, .1) * .05 * z * step(.72, f * 1.6) * step(abs(v), 1.); }
    if (p.y > .3 && p.y < 1.3) { float cols = 40., i = floor(u * cols), hh = exp(-pow((i / cols - .22) * 5., 2.)) * .86 + exp(-pow((i / cols - .78) * 9., 2.)) * .2 + .03 * n1(i + uTime * .6); float bar = step(.18, fract(u * cols)) * step((p.y - .3), hh); c += mix(vec3(.2, .29, .37), vec3(1., .5, .1) * 1.2, step(.62, i / cols)) * bar * .8; }
  }
  // seams between the panels
  vec2 g = abs(fract(vUv * vec2(6., 3.)) - .5); c *= 1. - .75 * step(.4975, max(g.x, g.y)); gl_FragColor = vec4(c * 1.35, 1.); }`,
      { uTime: time, uSel: { value: 0 } }
    )
  );
  wall.scale.set(12, 3.25, 1);
  at([0, 12.19, 2.25], wall.position);
  scene.add(wall);

  // ── desk monitors, each its own corner of the same picture ──
  const mons = place.info.mons as number[][];
  const small = shader(
    `${NOISE} varying vec2 vUv; varying float vS; uniform float uTime;
void main(){ vec2 p = vUv; vec3 c = vec3(.006, .01, .015); float k = floor(vS * 3.);
  if (k < 1.) { float r = floor(p.y * 22.), ind = floor(h1(r + vS * 50. + floor(uTime * .25)) * 4.) * .035, l = .15 + .5 * h1(r * 3. + vS * 20.); float t = step(.3, fract(p.y * 22.)) * step(fract(p.y * 22.), .72); c += vec3(.26, .34, .42) * t * step(.05 + ind, p.x) * step(p.x, .05 + ind + l) * step(.12, fract(p.x * 34. + r * .3)) * step(.12, h1(r + 3.)); }
  else if (k < 2.) { vec2 g = p * vec2(4., 3.), i = floor(g), f = fract(g); float y = .5 + (n1(f.x * 7. + h2(i) * 40. + uTime * .5) - .5) * .6; c += vec3(.3, .44, .56) * (1. - smoothstep(.02, .06, abs(f.y - y))) * step(.08, f.x) * step(f.x, .92); c += vec3(.02, .03, .04) * step(.05, f.x) * step(.08, f.y); }
  else { float r = floor(p.y * 16.), y = fract(p.y * 16.) - .5; float b = step(.85, h1(r + floor(uTime * .2) + vS * 9.)); c += mix(vec3(.24, .34, .43), vec3(1., .5, .1), b) * (1. - smoothstep(.08, .2, abs(y - (n1(p.x * 30. + r * 9. - uTime * .6) - .5) * (.3 + b)))) * step(.05, p.x) * step(p.x, .95); }
  gl_FragColor = vec4(c * 1.25, 1.); }`,
    { uTime: time },
    { vert: "attribute float aS; varying vec2 vUv; varying float vS; void main(){ vUv = uv; vS = aS; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }" }
  );
  const mg = quad();
  mg.setAttribute("aS", new THREE.InstancedBufferAttribute(new Float32Array(mons.map((_, i) => (i * 0.618 + 0.2) % 1)), 1));
  const im = new THREE.InstancedMesh(mg, small, mons.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), K = new THREE.Vector3();
  mons.forEach((m, i) => im.setMatrixAt(i, M.compose(at(m, P), Q.setFromAxisAngle(Y, m[3]), K.set(m[4], m[5], 1))));
  im.frustumCulled = false;
  scene.add(im);

  // ── the bench: titles drafted, scored, one kept ──
  const b = place.info.bench as number[];
  const draft = new THREE.Mesh(
    quad(),
    shader(
      `${NOISE} varying vec2 vUv; varying vec3 vP; uniform float uTime;
void main(){ vec2 p = vUv; vec3 c = vec3(.007, .009, .012); float T = uTime / 6.5, q = floor(T), f = fract(T);
  // the query, then six candidates written out piece by piece
  if (p.y > .86 && p.y < .92) c += vec3(.55, .6, .64) * step(.07, p.x) * step(p.x, .07 + .3 + .2 * h1(q)) * step(.08, fract(p.x * 19. + h1(q)));
  float r = floor((.78 - p.y) / .115), v = fract((.78 - p.y) / .115); float best = floor(h1(q + 5.) * 6.);
  if (r >= 0. && r < 6. && p.y < .78) { float len = .34 + .22 * h1(r + q * 7.), done = clamp(f * 2.4 - r * .11, 0., 1.), w = .07 + len * done; float word = step(.13, fract(p.x * (15. + 3. * h1(r)) + h1(r * 3. + q)));
    float ink = step(.3, v) * step(v, .62) * step(.07, p.x) * step(p.x, w) * word; float keep = step(.72, f) * step(abs(r - best), .1); float drop = 1. - .8 * step(.72, f) * (1. - keep); c += mix(vec3(.34, .4, .45), vec3(1., .72, .36) * 1.5, keep) * ink * drop;
    float s = (.25 + .5 * h1(r * 5. + q)) * (1. - .0) + .22 * step(abs(r - best), .1); float sc = smoothstep(.5, .7, f); c += mix(vec3(.18, .24, .29), vec3(1., .6, .22), keep) * step(.4, v) * step(v, .54) * step(.72, p.x) * step(p.x, .72 + .21 * s * sc) * drop; }
  gl_FragColor = vec4(c * 1.5, 1.); }`,
      { uTime: time }
    )
  );
  draft.scale.set(b[4], b[5], 1);
  draft.rotation.y = b[3];
  at(b, draft.position);
  scene.add(draft);
  const fan = place.parts.fan, spin: THREE.Object3D[] = [];
  fan.removeFromParent();
  for (const f of place.info.fans as number[][]) {
    const h = new THREE.Group(), g = fan.clone();
    at(f, h.position);
    // the rotor was modelled facing up; the bank of fans faces along the chassis
    h.quaternion.setFromEuler(new THREE.Euler(0, -0.42, 0)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2));
    g.position.set(0, 0, 0);
    h.add(g);
    scene.add(h);
    spin.push(g);
  }

  const bc = place.info.benchcam as number[][], V = (p: number[]) => p as THREE.Vector3Tuple;
  const R = STOPS[1].rests;
  const shot = setups(
    [0, path([
      { t: 0, pos: [0.1, -13, 1.1], at: [0, -4, 1.3], mm: 27, ap: 0.2, focus: 5 },
      { t: 2.6, pos: [0.4, -10.9, 1.3], at: [-0.5, -6.2, 1.45], mm: 29, ap: 0.4, focus: 4.6 },
      { t: R[0], pos: [0.66, -9.15, 1.5], at: [-0.9, -5.95, 1.36], mm: 29, ap: 0.4, focus: 4.1, rest: true },
      { t: 5.3, pos: [0.72, -9.4, 1.2], at: [-0.7, -6.2, 1.3], mm: 27, ap: 0.3, focus: 3 },
    ])],
    // ahead of him, looking back down the field as the blade comes along it
    [5.2, path([
      { t: 5.2, pos: [0.42, -2.9, 1.18], at: [-0.72, -6.6, 1.36], mm: 27, ap: 0.12, focus: 3.6 },
      { t: 6.35, pos: [0.3, -1.9, 1.2], at: [-0.66, -5.6, 1.38], mm: 24, ap: 0.12, focus: 2.6 },
    ])],
    [6.3, path([
      { t: 6.3, pos: [0.15, -4.4, 1.35], at: [0.1, 4, 1.5], mm: 25, ap: 0.2, focus: 6 },
      { t: R[1], pos: [-0.15, 1.9, 2.3], at: [0.6, 12, 0.62], mm: 23, ap: 0.12, focus: 9, rest: true },
      { t: 9.25, pos: [-0.3, 0.9, 1.7], at: [0.4, 12, 1.5], mm: 24, ap: 0.1, focus: 9, rest: true },
      { t: 10.4, pos: [-0.15, 1.5, 1.75], at: [0.6, 12, 1.4], mm: 25, ap: 0.1, focus: 9 },
      { t: 11.7, pos: [1.4, 1.1, 2.0], at: [4.1, 5.2, 1.3], mm: 27, ap: 0.3, focus: 3.4 },
      { t: R[2], pos: V(bc[0]), at: [4.79, 2.66, 1.1], mm: 29, ap: 0.7, focus: 1.35, rest: true },
      { t: 14.5, pos: [3.3, 2.05, 1.2], at: [4.79, 2.95, 1.16], mm: 26, ap: 0.35, focus: 1.6, rest: true },
      { t: STOPS[1].end, pos: [3.36, 2.1, 1.2], at: [4.79, 2.95, 1.16], mm: 27, ap: 0.35, focus: 1.6, rest: true },
    ])],
  );
  let seen = 0, b0 = 0;
  const hit = new THREE.Vector3(), pl = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0.95);
  const L = look({ exposure: 1.75, contrast: 1.16, saturation: 1.02, shadows: [-0.004, 0.001, 0.007], highlights: [0.004, 0.002, -0.002], bloom: 0.06, vignette: 0.3 });
  return {
    scene,
    place,
    look: L,
    sway: 0.1,
    mirror: { y: 0, hide: [leds] },
    rim: [0.9, 1.05, 1.25, 0.2, 0.9, 0.3],
    bits: { sever: sever.t, sevH: sever.h, wall },
    shot,
    update(c: Ctx) {
      // the rows wake as you walk in; the hall dims behind you once you're in the room
      place.u.uLight.value = 0.1 + 0.9 * ease(span(c.u, 0.1, 1.5));
      L.exposure = 1.75 + 0.75 * ease(span(c.u, 6, 8)) + 0.55 * ease(span(c.u, 10, 12.4));
      if (c.clicks !== seen || (c.has && !c.moving && c.time - kick.value > 4 && c.u < 6 && c.ray.ray.intersectPlane(pl, hit) && Math.abs(hit.z - 5.4) < 1.3)) {
        seen = c.clicks;
        kick.value = c.time;
        b0 = 1;
      }
      b0 = damp(b0, 0, 1.2, c.dt);
      burst.value = b0;
      spin.forEach((s, i) => (s.rotation.y = c.time * (17 + i * 1.3)));
    },
  };
};
