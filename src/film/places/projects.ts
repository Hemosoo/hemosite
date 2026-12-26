/**
 * Projects: this website, shown as an exhibit. On the table is the opening
 * scene's own geometry, a twenty-secondth of its size, and a scanner that
 * rides over it taking it through the stages it was built in: wireframe,
 * clay, baked light, finished. Drag the pointer to move the scanner; press
 * for the next stage. The lightboxes behind hold the other places; press one
 * to go there.
 */
import * as THREE from "three";
import { loadModel, loadPlace, loadTexture } from "../../stage/place";
import { look } from "../../stage/post";
import { damp, ease, path, setups, span } from "../../stage/shot";
import { at } from "../../stage/screens";
import type { Ctx, LoadPlace } from "../../stage/types";
import { STOPS } from "../script";

const S = 1 / 14.2;
/** Modelled origin → table: the gate stands a little behind the middle. */
const TOP = 0.8845, ZOFF = -0.38;
const HALF: [number, number] = [2.02, 0.79];

export const load: LoadPlace = async (gl) => {
  const [place, model] = await Promise.all([
    loadPlace({ name: "projects", mirrored: { polish: 0.85 }, macro: { polish: 0.35, board: 0.25, ply: 0.15 }, box: [[-6.4, -6.2, 0], [6.4, 5.2, 4.6]], keys: [[-2.3, -2.2, 4.1, 1], [2.3, -2.6, 4.1, 1], [-6, 0, 4.3, 0.5], [6, 0, 4.3, 0.5]] }, gl),
    loadModel("penn"),
  ]);
  place.u.uBoxed.value = 0;
  const scene = new THREE.Scene();
  scene.add(place.group);

  // ── the model ──
  const U = { uG: { value: 0 }, uLo: { value: 0 }, uHi: { value: 1 }, uLm: { value: model.lm }, uR: { value: model.range }, uTime: place.u.uTime, uHalf: { value: new THREE.Vector2(...HALF) }, uCz: { value: -0.2 }, uL1: { value: at([-2.3, -2.2, 4.1]) }, uL2: { value: at([2.3, -2.6, 4.1]) } };
  const rig = new THREE.Group();
  rig.scale.setScalar(S);
  rig.position.set(0, TOP, ZOFF);
  scene.add(rig);
  const VERT = `attribute vec2 uv1; varying vec2 vU, vL; varying vec3 vW, vN; uniform mat3 uMap; void main(){ vU = (uMap * vec3(uv, 1.)).xy; vL = uv1; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const HEAD = `varying vec3 vW; uniform float uG, uLo, uHi; uniform vec2 uHalf; uniform float uCz;
float stage(){ return vW.x < uG ? uLo : uHi; } bool off(){ return abs(vW.x) > uHalf.x || abs(vW.z - uCz) > uHalf.y; }`;
  const mats: THREE.Material[] = [];
  for (const p of model.parts) {
    if (p.mat === "lampglass" || p.mat === "straw") continue;
    const d = p.def;
    const m = new THREE.ShaderMaterial({
      side: d.two ? THREE.DoubleSide : THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
      uniforms: { ...U, tC: { value: p.map }, uHas: { value: p.map ? 1 : 0 }, uCol: { value: new THREE.Vector3(...d.color) }, uMap: { value: p.map ? p.map.matrix : new THREE.Matrix3() }, uEm: { value: new THREE.Vector3(...(d.emit ?? [0, 0, 0])) } },
      vertexShader: VERT,
      fragmentShader: `varying vec2 vU, vL; varying vec3 vN; uniform sampler2D tC, uLm; uniform vec3 uCol, uEm, uL1, uL2; uniform float uHas, uR, uTime; ${HEAD}
void main(){ if (off()) discard; float s = stage(); vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.);
  vec3 a = uL1 - vW, b = uL2 - vW; float lit = max(0., dot(n, normalize(a))) * 11. / dot(a, a) + max(0., dot(n, normalize(b))) * 8. / dot(b, b) + .05 + .04 * n.y;
  vec3 L = texture2D(uLm, vL).rgb * uR; vec3 c;
  if (s < .5) c = vec3(.012, .013, .015) * (1. + lit);
  else if (s < 1.5) c = vec3(.62, .6, .57) * lit;
  else if (s < 2.5) c = vec3(.8) * L * 1.15 + vec3(.01);
  else { vec3 t = uCol * (uHas > .5 ? texture2D(tC, vU).rgb : vec3(1.)); c = t * (L * 1.35 + lit * .16) + uEm * .12; }
  // the line of light the scanner lays across it
  float e = abs(vW.x - uG); c += vec3(1., .96, .88) * (smoothstep(.0045, .0, e) * 1.6 + exp(-e * 38.) * .1) * (.35 + .65 * max(0., n.y));
  gl_FragColor = vec4(c, 1.); }`,
    });
    mats.push(m);
    if (/brick|lime|stone|slate|roof/.test(p.mat)) m.userData.cap = /brick/.test(p.mat) ? "#7a4636" : "#a89c86";
    const s = new THREE.Mesh(p.mesh.geometry, m);
    s.applyMatrix4(p.mesh.matrixWorld);
    rig.add(s);
    // every edge of the same mesh, as lines
    const g = p.mesh.geometry, ix = g.index!, li = new Uint32Array(ix.count * 2);
    for (let i = 0, k = 0; i < ix.count; i += 3) {
      const x = ix.getX(i), y = ix.getX(i + 1), z = ix.getX(i + 2);
      li[k++] = x; li[k++] = y; li[k++] = y; li[k++] = z; li[k++] = z; li[k++] = x;
    }
    const lg = new THREE.BufferGeometry().setAttribute("position", g.attributes.position);
    lg.setIndex(new THREE.BufferAttribute(li, 1));
    const lm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: `${HEAD} void main(){ if (off() || stage() > .5) discard; gl_FragColor = vec4(vec3(.62, .72, .8) * .55, .5); }` });
    mats.push(lm);
    const ln = new THREE.LineSegments(lg, lm);
    ln.applyMatrix4(p.mesh.matrixWorld);
    ln.renderOrder = 1;
    rig.add(ln);
  }
  // its lit windows, only on the finished side
  const win = model.info.win as number[][], wg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1) as unknown as THREE.InstancedBufferGeometry);
  wg.setAttribute("a", new THREE.InstancedBufferAttribute(new Float32Array(win.flatMap((w) => [w[0], w[2], -w[1], w[5]])), 4));
  wg.setAttribute("b", new THREE.InstancedBufferAttribute(new Float32Array(win.flatMap((w) => [w[3], w[4]])), 2));
  wg.instanceCount = win.length;
  const wm = new THREE.ShaderMaterial({ uniforms: U, vertexShader: "attribute vec4 a; attribute vec2 b; varying vec3 vW; varying float o; varying vec2 u; void main(){ u = position.xy; o = a.w; vec4 w = modelMatrix * vec4(a.xyz + vec3(position.xy * b, .02), 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: `${HEAD} varying float o; varying vec2 u; void main(){ if (off()) discard; float s = stage(); if (s < 1.5) discard; vec3 w = s > 2.5 ? mix(vec3(.01, .014, .022), vec3(1.5, .82, .36) * (.75 + .5 * u.y), o) : vec3(.02 + o * .9); gl_FragColor = vec4(w, 1.); }` });
  mats.push(wm);
  const wmesh = new THREE.Mesh(wg, wm);
  wmesh.frustumCulled = false;
  rig.add(wmesh);

  // ── the lightboxes ──
  const boxes = place.info.boxes as number[][], wall = place.info.wall as number, GO = [0, 1, 3, 4, 5, 6];
  const shots = await Promise.all(GO.map((k) => loadTexture(`box_${k}.webp`, true, { repeat: false }).catch(() => null)));
  const lb = boxes.map(([a, b, z0, z1], i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(b - a, z1 - z0), new THREE.ShaderMaterial({ uniforms: { t: { value: shots[i] }, k: { value: 1 } }, vertexShader: "varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "varying vec2 u; uniform sampler2D t; uniform float k; void main(){ vec3 c = texture2D(t, vec2(u.x, 1. - u.y)).rgb; vec2 e = min(u, 1. - u); gl_FragColor = vec4((c * 1.25 + .006) * k * (.82 + .18 * smoothstep(0., .12, min(e.x, e.y))), 1.); }" }));
    at([(a + b) / 2, wall + 0.16, (z0 + z1) / 2], m.position);
    m.userData.k = GO[i];
    scene.add(m);
    return m;
  });

  const gantry = place.parts.gantry;
  const spots = [new THREE.SpotLight("#ffe4c4", 60, 9, 0.5, 0.7, 2), new THREE.SpotLight("#ffe4c4", 50, 9, 0.5, 0.7, 2)];
  spots.forEach((s, i) => {
    s.position.copy(at([i ? 2.3 : -2.3, i ? -2.6 : -2.2, 4.1]));
    s.target.position.set(i ? 0.8 : -0.8, 1, -0.2);
    scene.add(s, s.target);
  });

  const rest = STOPS[2].rests[0];
  const shot = setups(
    [0, path([
      { t: 0, pos: [0, -7.4, 1.5], at: [0, 1, 1.45], mm: 30, ap: 0.2, focus: 7 },
      { t: 1.6, pos: [0.5, -5.2, 1.42], at: [0.1, 0.6, 1.3], mm: 30, ap: 0.25, focus: 5 },
      { t: 3.7, pos: [1.7, -1.55, 1.22], at: [0.0, 0.3, 1.02], mm: 32, ap: 0.7, focus: 1.9 },
      { t: rest, pos: [-1.0, -3.05, 1.92], at: [-0.8, 0.6, 1.0], mm: 25, ap: 0.18, focus: 3.3, rest: true },
      { t: 6.5, pos: [-0.9, -3.3, 1.7], at: [-0.5, 0.6, 1.1], mm: 25, ap: 0.18, focus: 3.3 },
    ])],
    // from the side and low, so that the floor has him in it
    [6.35, path([
      { t: 6.35, pos: [2.7, -2.75, 0.62], at: [-0.5, -0.95, 1.5], mm: 20, ap: 0.06, focus: 3.4 },
      { t: 7.75, pos: [2.5, -2.65, 0.58], at: [-0.5, -0.95, 1.45], mm: 20.5, ap: 0.06, focus: 3.4 },
    ])],
    // square on to the gate, at the height of somebody walking up to it
    [7.75, path([
      { t: 7.75, pos: [0, -1.5, 1.06], at: [0, 0.6, 1.36], mm: 24, ap: 0.12, focus: 1.6 },
      { t: STOPS[2].end, pos: [0, -1.28, 1.05], at: [0, 0.6, 1.38], mm: 24, ap: 0.12, focus: 1.4, rest: true },
    ])],
  );
  let dir = 1, from = -2.12, clock = 0, lo = 1, hi = 0, seen = -1, tapped = -1, held = 0;
  const tab = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.0), hit = new THREE.Vector3();
  const RUN = 7.5, WAIT = 1.6, next = () => {
    // turn round: what was revealed is now what's there
    const now = dir > 0 ? lo : hi, n = (now + 1) % 4;
    dir = -dir;
    from = dir > 0 ? -2.12 : 2.12;
    clock = 0;
    lo = dir > 0 ? n : now;
    hi = dir > 0 ? now : n;
  };
  return {
    scene,
    place,
    look: look({ exposure: 1.55, contrast: 1.12, saturation: 1.0, shadows: [0.0, 0.0, 0.003], highlights: [0.003, 0.001, -0.002], bloom: 0.045, vignette: 0.26 }),
    sway: 0.14,
    mirror: { y: 0, hide: [] },
    rim: [1.0, 0.94, 0.85, 0.5, 0.8, -0.3],
    shot,
    update(c: Ctx) {
      clock += c.dt;
      const over = c.has && !c.moving && c.ray.ray.intersectPlane(tab, hit) && Math.abs(hit.x) < 2.6 && Math.abs(hit.z + 0.2) < 1.25;
      held = damp(held, over ? 1 : 0, 4, c.dt);
      if (c.u > rest + 0.7) {
        lo = hi = 3;
        clock = RUN;
      }
      let g = from + (-from * 2) * ease(span(clock, 0, RUN));
      if (over && hit) g += (THREE.MathUtils.clamp(hit.x, -2.1, 2.1) - g) * ease(held);
      U.uG.value = damp(U.uG.value, g, 7, c.dt);
      gantry.position.x = U.uG.value;
      if (!over && clock > RUN + ((dir > 0 ? lo : hi) === 3 ? 5 : WAIT)) next();
      U.uLo.value = lo;
      U.uHi.value = hi;
      const h = c.has ? c.ray.intersectObjects(lb, false)[0]?.object : undefined;
      for (const b of lb) {
        const k = (b.material as THREE.ShaderMaterial).uniforms.k;
        k.value = damp(k.value, b === h ? 1.7 : 1, 6, c.dt);
      }
      if (seen < 0) seen = c.clicks;
      if (c.clicks !== seen) {
        seen = c.clicks;
        if (!h) next();
      }
      if (c.taps !== tapped) {
        if (tapped >= 0 && h && !c.moving) window.dispatchEvent(new CustomEvent("film:go", { detail: h.userData.k }));
        tapped = c.taps;
      }
    },
    dispose: () => mats.forEach((m) => m.dispose()),
  };
};
