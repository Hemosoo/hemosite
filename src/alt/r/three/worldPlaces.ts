/**
 * Four of the worlds beyond the bamboo. Amazon: towers of racking, with
 * parcels riding belts strung between them. Dunking: a court under
 * floodlights, a night city behind the fence and a train going by. Poker: a
 * card hall, table after table under its own lamp, with great cards turning
 * in the air. Contact: open mountains, the moon, and paper lanterns rising.
 */
import * as THREE from "three";
import { rng } from "./world";
import { BEAM_FRAG, BEAM_VERT, beamGeometry, BUILT_VERT, COMMON, GLOWS, Mason, type Site, STONE, UV_VERT, WALL } from "./worldKit";

/** The moon over Contact: across from straight ahead, up, and its size (radians, near enough). */
const MOON = [0.125, 0.205, 0.092] as const;

/** Each sky as a body of GLSL: a is the angle across, y the height; it sets `col`. */
export const SKIES_B = {
  // Last light behind the racking: amber low, teal over it.
  depot: /* glsl */ `
    vec3 col = mix(vec3(0.42, 0.17, 0.045), vec3(0.03, 0.12, 0.16), smoothstep(0.0, 0.17, y));
    col = mix(col, vec3(0.006, 0.026, 0.055), smoothstep(0.13, 0.46, y));
    col += vec3(0.55, 0.22, 0.04) * exp(-pow2((a + 0.12) / 0.3)) * exp(-max(y, 0.0) * 11.0);
    float c = cloud(vec2(a * 0.7 + uTime * 0.002, y * 2.6));
    float bank = smoothstep(0.48, 0.72, c) * smoothstep(0.02, 0.1, y);
    col = mix(col, mix(vec3(0.40, 0.17, 0.06), vec3(0.03, 0.10, 0.14), smoothstep(0.05, 0.3, y)), bank * 0.55);
    col += stars(vec2(a, y)) * smoothstep(0.2, 0.42, y) * (1.0 - bank) * 0.7;`,
  // City night: the glow of the streets on low cloud.
  court: /* glsl */ `
    vec3 col = mix(vec3(0.16, 0.08, 0.11), vec3(0.022, 0.034, 0.10), smoothstep(0.0, 0.2, y));
    col = mix(col, vec3(0.006, 0.010, 0.036), smoothstep(0.15, 0.5, y));
    col += vec3(0.34, 0.13, 0.05) * exp(-pow2((a - 0.1) / 0.5)) * exp(-max(y, 0.0) * 12.0);
    float c = cloud(vec2(a * 0.5 - uTime * 0.0022, y * 2.0));
    col += vec3(0.075, 0.045, 0.08) * smoothstep(0.45, 0.78, c) * (1.0 - smoothstep(0.2, 0.55, y));
    col += stars(vec2(a, y)) * smoothstep(0.2, 0.45, y) * 0.5;`,
  // A big dim room: green dark, gold smoke.
  cards: /* glsl */ `
    vec3 col = mix(vec3(0.055, 0.075, 0.03), vec3(0.006, 0.026, 0.017), smoothstep(-0.02, 0.24, y));
    float c = cloud(vec2(a * 0.7 + uTime * 0.005, y * 1.8 - uTime * 0.003));
    col *= 0.55 + 0.95 * c;
    col += vec3(0.24, 0.15, 0.035) * exp(-pow2(a / 0.6)) * exp(-pow2((y - 0.05) / 0.09)) * (0.35 + 0.7 * c);`,
  // The open sky: a great moon, thin cloud across it, gold where the land ends.
  heights: /* glsl */ `
    vec3 col = mix(vec3(0.21, 0.135, 0.07), vec3(0.045, 0.058, 0.115), smoothstep(0.0, 0.16, y));
    col = mix(col, vec3(0.009, 0.014, 0.045), smoothstep(0.12, 0.46, y));
    vec2 m = (vec2(a, y) - vec2(${MOON[0]}, ${MOON[1]})) / ${MOON[2]};
    float r = length(m);
    float c = cloud(vec2(a * 0.8 + uTime * 0.0024, y * 3.4));
    float wisp = smoothstep(0.42, 0.72, c);
    float veil = 1.0 - wisp * 0.6;
    col += stars(vec2(a, y)) * smoothstep(0.1, 0.3, y) * smoothstep(1.3, 2.6, r) * veil;
    // Its light in the air, then the disc, with its seas and a softly shaded limb.
    col += vec3(0.42, 0.40, 0.42) * exp(-max(r - 1.0, 0.0) * 1.15) * 0.42 + vec3(0.12, 0.12, 0.16) * exp(-r * 0.32);
    float seas = smoothstep(0.42, 0.66, texture2D(uNoise, m * 0.085 + vec2(0.31, 0.62)).r * 0.65 + texture2D(uNoise, m * 0.23 + 0.13).r * 0.35);
    float pits = texture2D(uNoise, m * 0.62 + 0.4).r;
    vec3 disc = mix(vec3(1.0, 0.95, 0.84), vec3(0.60, 0.585, 0.58), seas * 0.85) * (0.86 + 0.22 * pits);
    disc *= 0.72 + 0.28 * sqrt(max(1.0 - r * r, 0.0));
    col = mix(col, disc * 1.02, (1.0 - smoothstep(0.975, 1.0, r)) * (0.5 + 0.5 * veil));
    col = mix(col, vec3(0.30, 0.25, 0.22) * (0.35 + 1.1 * exp(-r * 0.4)), wisp * 0.42 * smoothstep(0.03, 0.12, y));`,
};

// ── Amazon: a skyline of shelves ───────────────────────────────────────────
const BELT = 7;
const CARTON = /* glsl */ `
/** A carton's front: q across and up it (0..1), s its seed. */
vec3 carton(vec2 q, float s, float wide) {
  vec3 c = mix(vec3(0.36, 0.205, 0.095), vec3(0.52, 0.32, 0.16), h1(s));
  float tape = smoothstep(0.085, 0.07, abs(q.x - 0.5));
  c = mix(c, c * 1.35 + vec3(0.05, 0.035, 0.01), tape);
  vec2 l = abs(q - vec2(0.77, 0.3)) - vec2(0.13, 0.12);
  c = mix(c, vec3(0.72, 0.70, 0.65), step(max(l.x, l.y), 0.0) * step(0.35, h1(s + 2.0)));
  vec2 e = min(q, 1.0 - q) * vec2(wide, 1.0);
  return c * (0.62 + 0.38 * smoothstep(0.0, 0.09, min(e.x, e.y))) * (0.8 + 0.25 * q.y);
}`;
const DEPOT_FRAG = /* glsl */ `
varying vec4 vF;
varying vec3 vI;
varying vec3 vP;
varying vec3 vN;
varying float vD;
${COMMON}
${CARTON}
void main() {
  float kind = floor(vI.x + 0.5);
  vec3 n = normalize(vN);
  // Amber from the west, behind and to the left; the belts' own light from below.
  float warm = max(dot(n, normalize(vec3(-0.75, 0.1, 0.45))), 0.0);
  float cool = max(dot(n, normalize(vec3(0.6, 0.6, 0.6))), 0.0);
  vec3 light = vec3(0.20, 0.25, 0.30) + vec3(1.15, 0.58, 0.22) * warm + vec3(0.26, 0.46, 0.55) * cool;
  vec3 col = vec3(0.045, 0.065, 0.085) * light;
  if (kind == 0.0) {
    // A bay: uprights, a beam, and what's on the shelf.
    float bays = max(1.0, floor(vF.z / 2.7));
    float bw = vF.z / bays;
    vec2 cell = vec2(vF.x / bw, vF.y / 1.75);
    vec2 id = floor(cell);
    vec2 q = vec2(fract(cell.x) * bw, fract(cell.y) * 1.75);
    float s = h2(id + floor(vI.y * 37.0));
    col = vec3(0.012, 0.016, 0.022) + vec3(0.10, 0.045, 0.012) * exp(-q.y * 1.1);
    float slots = 1.0 + floor(s * 3.0);
    float in_ = (q.x - 0.16) / (bw - 0.32) * slots;
    float slot = floor(in_);
    float sb = h1(s * 91.0 + slot * 7.0);
    float bh = 0.55 + 0.85 * h1(sb * 53.0);
    float bx = fract(in_);
    float by = (q.y - 0.2) / bh;
    float gap = 0.05;
    if (in_ > 0.0 && in_ < slots && bx > gap && bx < 1.0 - gap && by > 0.0 && by < 1.0 && sb > 0.12) {
      col = carton(vec2((bx - gap) / (1.0 - 2.0 * gap), by), sb * 40.0, bw / slots / bh) * light;
      // Now and then one is called for, and lights up.
      float call = step(0.955, h1(sb * 77.0 + floor(uTime * 0.22 + sb * 9.0)));
      col += vec3(1.0, 0.46, 0.06) * call * (0.35 + 0.35 * sin(uTime * 5.0));
    }
    float beam = step(q.y, 0.2);
    float post = step(min(q.x, bw - q.x), 0.085);
    col = mix(col, vec3(0.95, 0.36, 0.045) * (light * 0.55 + 0.12), beam);
    col = mix(col, vec3(0.05, 0.15, 0.22) * (light + 0.25), post);
  }
  if (kind == 7.0) {
    // A belt's side: a strip of light, with marks running the way it runs.
    float run = fract(vF.x / 2.4 - uTime * 1.35 * (vI.y > 0.5 ? 1.0 : -1.0));
    float strip = smoothstep(0.5, 0.36, abs(vF.y / vF.w - 0.5));
    col = vec3(1.25, 0.56, 0.10) * strip * (0.4 + 0.8 * smoothstep(0.55, 0.62, run) * smoothstep(1.0, 0.93, run)) + vec3(0.02, 0.03, 0.04);
    if (n.y > 0.6) col = vec3(0.025, 0.03, 0.036) * (0.7 + 0.6 * step(0.5, fract(vF.x / 0.6 - uTime * 5.4)));
  }
  if (kind != 7.0) col *= mix(0.62, 0.4, smoothstep(18.0, 60.0, vD));
  float air = 1.0 - exp(-max(vD - 20.0, 0.0) * 0.019);
  float low = exp(-max(vP.y, 0.0) * 0.32);
  vec3 haze = mix(vec3(0.20, 0.10, 0.05), vec3(0.035, 0.095, 0.12), smoothstep(0.0, 16.0, vP.y));
  col = mix(col, haze, clamp(air + low * 0.5, 0.0, 0.92));
  gl_FragColor = vec4(mix(uFog, col, uShow), 1.0);
}`;
const PARCEL_VERT = /* glsl */ `
attribute vec3 aA;
attribute vec3 aB;
attribute vec4 aRide; // phase, trips a second, size, seed
uniform float uTime;
varying vec2 vQ;
varying vec3 vN;
varying float vS;
varying float vD;
void main() {
  vec3 along = normalize(aB - aA);
  vec3 across = normalize(cross(vec3(0.0, 1.0, 0.0), along));
  vec3 up = cross(along, across);
  float t = fract(aRide.x + uTime * aRide.y);
  float wide = 0.8 + 0.35 * fract(aRide.w * 3.7);
  float tall = 0.7 + 0.5 * fract(aRide.w * 5.3);
  vec3 p = position * vec3(aRide.z * wide, aRide.z * tall, aRide.z);
  p.y += aRide.z * tall * 0.5 + 0.2;
  vec3 at = mix(aA, aB, t) + along * p.x + up * p.y + across * p.z;
  vQ = uv;
  vN = along * normal.x + up * normal.y + across * normal.z;
  vS = aRide.w * 60.0;
  vec4 mv = modelViewMatrix * vec4(at, 1.0);
  vD = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const PARCEL_FRAG = /* glsl */ `
varying vec2 vQ;
varying vec3 vN;
varying float vS;
varying float vD;
${COMMON}
${CARTON}
void main() {
  vec3 n = normalize(vN);
  vec3 light = vec3(0.34, 0.36, 0.40) + vec3(1.2, 0.62, 0.24) * max(dot(n, normalize(vec3(-0.6, -0.1, 0.7))), 0.0) + vec3(0.3, 0.45, 0.5) * max(n.y, 0.0);
  vec3 col = carton(vQ, floor(vS), 1.0) * light;
  col += vec3(0.5, 0.2, 0.03) * (1.0 - smoothstep(0.0, 0.3, vQ.y)) * (1.0 - abs(n.y));
  col = mix(col, vec3(0.10, 0.095, 0.085), clamp(1.0 - exp(-max(vD - 20.0, 0.0) * 0.0155), 0.0, 0.9));
  gl_FragColor = vec4(mix(uFog, col, uShow), 1.0);
}`;

export function buildDepot({ mesh, mist, lamps, r, lite }: Site) {
  const b = new Mason();
  const rr = rng(1994);
  let seed = 1;
  const rack = (x: number, z: number, w: number, h: number, yaw = 0) => {
    const s = seed++;
    b.place(x, z, yaw);
    b.box(0, 0, w, 3.4, 0, h, WALL, s);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box((sx * w) / 2, sz * 1.75, 0.3, 0.3, 0, h + 0.9, STONE, s);
    if (h > 15) lamps.push({ x, y: h + 1.3, z, s: 1.7, c: new THREE.Color(1.5, 0.35, 0.08), p: rr() });
  };
  const AX = -8;
  for (let i = 0; i < 6; i++) {
    const z = -20 - i * 8.5;
    for (const side of [-1, 1]) {
      const w = 8.2;
      rack(AX + side * (7.6 + w / 2 + rr()), z, w, 7 + i * 1.8 + rr() * 6);
      rack(AX + side * (18.5 + w / 2 + rr() * 2), z - 4, w, 9 + i * 1.9 + rr() * 8);
    }
  }
  for (let i = 0; i < 22; i++) {
    const a = -1.05 + (i / 21) * 2.1;
    if (Math.abs(a + 0.12) < 0.07) continue;
    const R = 56 + rr() * 24;
    rack(Math.sin(a) * R, -Math.cos(a) * R, 8.2 + rr() * 5, 15 + rr() * 17, -a);
  }

  // The belts, and what rides on them.
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const belts: { a: THREE.Vector3; b: THREE.Vector3; size: number }[] = [
    { a: V(-52, 4.6, -15), b: V(44, 6.2, -18.5), size: 1.5 },
    { a: V(46, 11.2, -29), b: V(-54, 9.4, -25), size: 1.6 },
    { a: V(-60, 15.5, -43), b: V(56, 14.2, -40), size: 1.8 },
    { a: V(-10.6, 2.2, -13), b: V(-7.4, 21, -72), size: 1.6 },
    { a: V(58, 19.5, -56), b: V(-60, 21.5, -58), size: 2 },
  ];
  const A: number[] = [];
  const B: number[] = [];
  const ride: number[] = [];
  const X = new THREE.Vector3();
  const Y = new THREE.Vector3();
  const Z = new THREE.Vector3();
  belts.forEach((bt) => {
    X.copy(bt.b).sub(bt.a);
    const len = X.length();
    X.normalize();
    Z.crossVectors(X, Y.set(0, 1, 0)).normalize();
    Y.crossVectors(Z, X).normalize();
    // Seen from in front whichever way it runs: the lit side faces us.
    const flip = Z.z < 0;
    if (flip) {
      X.negate();
      Z.negate();
    }
    b.at.makeBasis(X, Y, Z).setPosition((bt.a.x + bt.b.x) / 2, (bt.a.y + bt.b.y) / 2, (bt.a.z + bt.b.z) / 2);
    b.box(0, 0, len, 2.1, -0.32, 0.46, BELT, flip ? 0 : 1);
    for (let t = 0.06; t < 1; t += 9 / len) {
      const p = V(0, 0, 0).lerpVectors(bt.a, bt.b, t);
      b.place(p.x, p.z);
      b.box(0, 0, 0.26, 0.26, 0, p.y - 0.3, STONE, 1);
      b.box(0, 0, 0.4, 2.3, p.y - 0.62, 0.28, STONE, 1);
    }
    const n = Math.floor(len / (lite ? 6.5 : 3.9));
    for (let j = 0; j < n; j++) {
      if (r() < 0.16) continue;
      A.push(...bt.a.toArray());
      B.push(...bt.b.toArray());
      ride.push((j + r() * 0.35) / n, 3.1 / len, bt.size * (0.62 + r() * 0.4), r());
    }
  });
  mesh(b.build(), { vertexShader: BUILT_VERT, fragmentShader: DEPOT_FRAG });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = box.index;
  for (const k of ["position", "normal", "uv"]) g.setAttribute(k, box.attributes[k]);
  g.setAttribute("aA", new THREE.InstancedBufferAttribute(new Float32Array(A), 3));
  g.setAttribute("aB", new THREE.InstancedBufferAttribute(new Float32Array(B), 3));
  g.setAttribute("aRide", new THREE.InstancedBufferAttribute(new Float32Array(ride), 4));
  g.instanceCount = ride.length / 4;
  mesh(g, { vertexShader: PARCEL_VERT, fragmentShader: PARCEL_FRAG });
  mist(-23, -0.4, 120, 6, "#4a2a14", 0.3);
  mist(-50, -0.4, 170, 14, "#4d3018", 0.7);
}

// ── Dunking: the court, the city ───────────────────────────────────────────
const COURT_FRAG = /* glsl */ `
varying vec4 vF;
varying vec3 vI;
varying vec3 vP;
varying vec3 vN;
varying float vD;
${COMMON}
void main() {
  float kind = floor(vI.x + 0.5);
  vec3 n = normalize(vN);
  float s = floor(vI.y * 10.0);
  float brick = h1(s + 3.0);
  vec3 base = mix(vec3(0.045, 0.05, 0.085), vec3(0.115, 0.055, 0.05), step(0.55, brick));
  vec3 col = base * (0.55 + 0.9 * max(dot(n, normalize(vec3(0.5, 0.3, 0.8))), 0.0));
  if (kind == 0.0) {
    vec2 size = vec2(1.7, 2.3);
    float cols = max(1.0, floor(vF.z / size.x));
    vec2 cell = vec2(vF.x / vF.z * cols, vF.y / size.y);
    vec2 id = floor(cell);
    vec2 q = fract(cell) - 0.5;
    float pane = step(abs(q.x), 0.27) * step(abs(q.y), 0.3);
    float who = h2(id + s * 3.1);
    float on = step(0.52, who);
    vec3 lamp = who < 0.84 ? vec3(1.0, 0.60, 0.25) : who < 0.95 ? vec3(0.62, 0.78, 1.0) : vec3(1.0, 0.30, 0.42);
    // Someone gets home; someone goes to bed.
    on *= step(0.08, fract(who * 17.0 + uTime * 0.006));
    vec3 glass = mix(vec3(0.012, 0.018, 0.04), lamp * (0.38 + 0.5 * h1(who * 31.0)) * (0.7 + 0.5 * (0.5 - q.y)), on);
    col = mix(col, glass, pane);
    col *= 1.0 - 0.35 * step(0.44, abs(q.y)) * step(0.6, brick);
  }
  float air = 1.0 - exp(-max(vD - 24.0, 0.0) * 0.014);
  float low = exp(-max(vP.y, 0.0) * 0.22);
  col = mix(col, mix(vec3(0.125, 0.062, 0.072), vec3(0.03, 0.036, 0.085), smoothstep(0.0, 18.0, vP.y)), clamp(air + low * 0.45, 0.0, 0.92));
  gl_FragColor = vec4(mix(uFog, col, uShow), 1.0);
}`;
/** Chain link: two families of wires, faded in by how finely they can be drawn. */
const FENCE_FRAG = /* glsl */ `
uniform float uShow;
varying vec2 vU;
void main() {
  vec2 g = vec2(vU.x + vU.y, vU.x - vU.y) / 0.62;
  vec2 w = max(fwidth(g), 1e-4);
  vec2 d = abs(fract(g - 0.5) - 0.5);
  vec2 wire = 1.0 - smoothstep(vec2(0.035), vec2(0.035) + w * 1.3, d);
  float a = max(wire.x, wire.y) * clamp(0.32 / max(w.x, w.y), 0.0, 1.0);
  float post = step(abs(fract(vU.x / 6.0 + 0.5) - 0.5) * 6.0, 0.075);
  float rail = step(abs(vU.y - 6.9), 0.07) + step(abs(vU.y - 3.4), 0.05);
  float solid = min(1.0, post + rail);
  a = max(a * 0.26, solid * 0.9) * step(vU.y, 7.0);
  vec3 col = mix(vec3(0.20, 0.23, 0.33), vec3(0.06, 0.075, 0.12), solid) * (0.55 + 0.75 * smoothstep(0.0, 7.0, vU.y));
  gl_FragColor = vec4(col, a * uShow);
}`;
/** A lit train on the viaduct, through every so often. */
const TRAIN_VERT = /* glsl */ `
uniform float uTime;
varying vec2 vQ;
varying vec3 vN;
varying float vD;
void main() {
  vec3 p = position;
  vQ = vec2(position.x, position.y);
  vN = normal;
  p.x += 150.0 - mod(uTime * 17.0 + 95.0, 300.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vD = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const TRAIN_FRAG = /* glsl */ `
uniform vec3 uFog;
uniform float uShow;
varying vec2 vQ;
varying vec3 vN;
varying float vD;
void main() {
  float car = fract(vQ.x / 14.0);
  if (car < 0.02) discard;
  vec3 col = vec3(0.10, 0.11, 0.15);
  float y = vQ.y;
  float win = step(abs(y - 0.35), 0.52) * step(0.12, fract(vQ.x / 1.75)) * step(0.05, car) * step(car, 0.97);
  col = mix(col, vec3(1.25, 0.95, 0.60) * (0.75 + 0.25 * sin(vQ.x * 3.0)), win * step(0.5, abs(vN.z)));
  col += vec3(1.0, 0.28, 0.06) * step(abs(y + 0.72), 0.09) * 0.8;
  col = mix(col, vec3(0.10, 0.06, 0.08), clamp(1.0 - exp(-max(vD - 24.0, 0.0) * 0.012), 0.0, 0.8));
  gl_FragColor = vec4(mix(uFog, col, uShow), 1.0);
}`;

export function buildCourt({ mesh, mist, lamps }: Site) {
  const b = new Mason();
  const r = rng(2323);
  let seed = 1;
  const block = (x: number, z: number, w: number, d: number, h: number, yaw = 0) => {
    const s = seed++;
    b.place(x, z, yaw);
    b.box(0, 0, w, d, 0, h, WALL, s);
    b.box(0, 0, w + 0.5, d + 0.5, h, 0.5, STONE, s);
    const top = r();
    if (top < 0.35) {
      // A water tank on its legs.
      for (const [lx, lz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(lx * 0.9 + w * 0.15, lz * 0.9, 0.2, 0.2, h + 0.5, 1.8, STONE, s);
      b.box(w * 0.15, 0, 2.6, 2.6, h + 2.3, 2.5, STONE, s);
      b.spire(w * 0.15, 0, 2.9, h + 4.8, 1.3, s, STONE);
    } else if (top < 0.7) b.box(-w * 0.18, 0, w * 0.4, d * 0.5, h + 0.5, 2, STONE, s);
    if (h > 25) {
      b.box(0, 0, 0.3, 0.3, h, 6, STONE, s);
      lamps.push({ x, y: h + 6, z, s: 1.5, c: new THREE.Color(1.6, 0.12, 0.1), p: r() });
    }
  };
  for (let i = 0; i < 13; i++) block(-62 + i * 10.2 + r() * 2, -36 - r() * 4, 8 + r() * 2.2, 8, 5 + r() * 6);
  for (let i = 0; i < 17; i++) block(-88 + i * 11 + r() * 3, -56 - r() * 8, 8 + r() * 4, 9, 8 + r() * 12);
  for (let i = 0; i < 20; i++) {
    const a = -1.05 + (i / 19) * 2.1;
    const R = 92 + r() * 24;
    block(Math.sin(a) * R, -Math.cos(a) * R, 10 + r() * 6, 10, 14 + r() * 24, -a);
  }
  // The viaduct in front of them.
  b.place(0, -27);
  b.box(0, 0, 220, 4, 8.2, 0.9, STONE, 90);
  b.box(0, 2, 220, 0.2, 9.1, 0.6, STONE, 90);
  for (let i = -9; i <= 9; i++) b.box(i * 11 + 3, 0, 1.1, 2.6, 0, 8.2, STONE, 91);
  // Floodlights at the court's corners, on lattice masts.
  const at: number[] = [];
  const tint: number[] = [];
  const white = new THREE.Color(1.35, 1.4, 1.6);
  for (const [x, z, h] of [[-27, -10, 13.5], [-9, -17, 14.5], [13, -17, 14.5], [31, -10, 13.5]] as const) {
    b.place(x, z);
    for (const s of [-1, 1]) b.box(s * 0.32, 0, 0.16, 0.16, 0, h, STONE, 95);
    for (let y = 1; y < h; y += 1.3) b.box(0, 0, 0.64, 0.1, y, 0.12, STONE, 95);
    b.box(0, 0, 4.4, 0.4, h, 2.3, STONE, 96);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++) lamps.push({ x: x - 1.6 + i * 1.07, y: h + 0.6 + j * 1.1, z: z + 0.4, s: 1.7, c: white, p: 0.2 });
    for (const p of [0.35, 1.5]) {
      at.push(x, h + 1, z + 0.4, p + x * 0.01);
      tint.push(0.6, 0.68, 0.95, 24);
    }
  }
  mesh(b.build(), { vertexShader: BUILT_VERT, fragmentShader: COURT_FRAG });
  mesh(beamGeometry(at, tint), { vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, side: THREE.DoubleSide, ...GLOWS }, 2, { uSweep: { value: 0.06 } });

  const train = new THREE.BoxGeometry(56, 2.6, 2.4);
  train.translate(0, 10.6 - 0.2, -27);
  // Its own frame for painting: feet at the rails.
  const p = train.attributes.position as THREE.BufferAttribute;
  const lift = 10.4;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - lift);
  mesh(train, { vertexShader: TRAIN_VERT.replace("vec3 p = position;", `vec3 p = position + vec3(0.0, ${lift.toFixed(1)}, 0.0);`), fragmentShader: TRAIN_FRAG });

  const fence = new THREE.PlaneGeometry(120, 7.4);
  const uv = fence.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 120, uv.getY(i) * 7.4);
  fence.translate(0, 3.7, -12);
  mesh(fence, { vertexShader: UV_VERT, fragmentShader: FENCE_FRAG, transparent: true, depthWrite: false }, 1);
  mist(-32, -0.4, 170, 8, "#3a2028", 0.5);
}

// ── Poker: the card hall ───────────────────────────────────────────────────
const CARDS_FRAG = /* glsl */ `
varying vec4 vF;
varying vec3 vI;
varying vec3 vP;
varying vec3 vN;
varying float vD;
${COMMON}
void main() {
  float kind = floor(vI.x + 0.5);
  vec3 n = normalize(vN);
  vec3 gold = vec3(0.80, 0.50, 0.15);
  vec3 col = vec3(0.012, 0.045, 0.03) * (0.6 + 0.9 * max(n.z, 0.0));
  if (kind == 0.0) {
    // Panelling: tall arched alcoves edged in gold, a lantern burning in each.
    float cols = max(1.0, floor(vF.z / 3.1));
    float cw = vF.z / cols;
    float id = floor(vF.x / cw);
    vec2 q = vec2((fract(vF.x / cw) - 0.5) * cw, vF.y);
    float w = cw * 0.33;
    float top = vF.w * 0.62;
    float d = length(vec2(q.x, max(q.y - top, 0.0))) - w;
    d = max(d, 0.75 - q.y);
    float line = smoothstep(0.075, 0.03, abs(d)) + 0.6 * smoothstep(0.05, 0.02, abs(d - 0.2));
    float lamp = length((q - vec2(0.0, vF.w * 0.52)) * vec2(1.0, 0.8));
    float flick = 0.85 + 0.15 * sin(uTime * 2.3 + id * 7.0 + vI.y * 5.0);
    vec3 inside = vec3(0.10, 0.055, 0.014) + vec3(1.0, 0.52, 0.14) * exp(-lamp * 1.5) * 0.95 * flick;
    col = mix(col * (0.8 + 0.5 * step(0.5, fract(vF.x / 0.5))), inside, 1.0 - smoothstep(-0.02, 0.02, d));
    col += gold * line * 0.5;
    float band = smoothstep(0.1, 0.05, abs(vF.y - vF.w + 0.55)) + smoothstep(0.07, 0.03, abs(vF.y - vF.w + 1.0));
    col += gold * band * 0.4;
  }
  if (kind == 1.0) {
    // Pillars and rails: dark lacquer, a gold edge.
    vec2 e = min(vF.xy, vF.zw - vF.xy);
    col = vec3(0.022, 0.028, 0.02) * (0.7 + 0.8 * max(n.z, 0.0)) + gold * (1.0 - smoothstep(0.035, 0.07, min(e.x, e.y))) * 0.42;
  }
  float air = 1.0 - exp(-max(vD - 14.0, 0.0) * 0.019);
  col = mix(col, vec3(0.045, 0.062, 0.026), clamp(air, 0.0, 0.88));
  gl_FragColor = vec4(mix(uFog, col, uShow), 1.0);
}`;
/** A table from above and aside: felt under its lamp, a padded rail, cards and chips on it. */
const TABLE_VERT = /* glsl */ `
attribute vec4 aAt; // where; a, its turn
varying vec2 vQ;
varying float vS;
varying float vPart;
varying float vD;
void main() {
  float c = cos(aAt.w);
  float s = sin(aAt.w);
  vec3 p = position;
  p.xz = mat2(c, s, -s, c) * p.xz;
  vQ = uv;
  vS = aAt.w * 17.0 + aAt.x;
  vPart = normal.y;
  vec4 mv = modelViewMatrix * vec4(p + aAt.xyz, 1.0);
  vD = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const TABLE_FRAG = /* glsl */ `
varying vec2 vQ;
varying float vS;
varying float vPart;
varying float vD;
${COMMON}
void main() {
  vec3 col = vec3(0.05, 0.022, 0.012);
  if (vPart > 0.5) {
    float r = length(vQ);
    float pool = exp(-r * r * 1.5);
    col = vec3(0.02, 0.30, 0.14) * (0.16 + 1.15 * pool);
    col += vec3(0.75, 0.52, 0.18) * smoothstep(0.018, 0.006, abs(r - 0.66)) * (0.25 + 0.6 * pool);
    // Five on the board; stacks round the edge.
    vec2 b = vQ * vec2(1.55, 1.0) + vec2(0.0, 0.03);
    float k = floor((b.x + 0.5) / 0.2);
    vec2 c = vec2(fract((b.x + 0.5) / 0.2) - 0.5, b.y / 0.27);
    if (k >= 0.0 && k < 3.0 + floor(h1(vS) * 3.0) && abs(c.x) < 0.38 && abs(c.y) < 0.5) col = vec3(0.92, 0.88, 0.78) * (0.3 + 0.85 * pool);
    float a = atan(vQ.y, vQ.x) / 6.2831853 * 8.0;
    float seat = floor(a + 0.5);
    float ang = seat / 8.0 * 6.2831853;
    float st = length(vQ - vec2(cos(ang), sin(ang)) * 0.54);
    float ch = h1(seat + vS);
    vec3 chip = ch < 0.35 ? vec3(0.8, 0.09, 0.08) : ch < 0.7 ? vec3(0.9, 0.86, 0.78) : vec3(0.1, 0.14, 0.5);
    col = mix(col, chip * (0.25 + 0.8 * pool), 1.0 - smoothstep(0.05, 0.065, st));
    // The rail.
    float rail = smoothstep(0.83, 0.85, r);
    col = mix(col, vec3(0.13, 0.05, 0.022) * (0.5 + 1.4 * smoothstep(0.84, 0.92, r) * smoothstep(1.0, 0.92, r)), rail);
  }
  col = mix(col, vec3(0.045, 0.062, 0.026), clamp(1.0 - exp(-max(vD - 14.0, 0.0) * 0.019), 0.0, 0.88));
  gl_FragColor = vec4(mix(uFog, col, uShow), 1.0);
}`;
/** Great cards, turning slowly in the air: our own faces, one big pip and its corners. */
const FLOAT_VERT = /* glsl */ `
attribute vec4 aAt; // where; a, size
attribute vec3 aSpin; // phase, speed, which card
uniform float uTime;
varying vec2 vQ;
varying float vFace;
varying float vWhich;
varying float vLit;
varying float vD;
void main() {
  float ph = aSpin.x * 6.2831853;
  float turn = 0.75 * sin(ph + uTime * aSpin.y * 1.6) + (fract(aSpin.x * 7.0) < 0.3 ? 3.14159 : 0.0);
  float lean = 0.22 * sin(ph * 3.0 + uTime * 0.23);
  vec3 p = vec3(position.xy * vec2(1.0, 1.4) * aAt.w, 0.0);
  p.xy = mat2(cos(lean), sin(lean), -sin(lean), cos(lean)) * p.xy;
  vec3 n = vec3(sin(turn), 0.0, cos(turn));
  p = vec3(p.x * cos(turn), p.y, -p.x * sin(turn));
  vec3 at = aAt.xyz + p + vec3(0.0, 0.28 * sin(uTime * 0.5 + ph * 2.0), 0.0);
  vQ = position.xy * 2.0;
  vec4 mv = modelViewMatrix * vec4(at, 1.0);
  vec3 vn = normalize((modelViewMatrix * vec4(n, 0.0)).xyz);
  vFace = dot(vn, -normalize(mv.xyz));
  vLit = 0.42 + 0.58 * abs(vn.z);
  vWhich = aSpin.z;
  vD = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const FLOAT_FRAG = /* glsl */ `
varying vec2 vQ;
varying float vFace;
varying float vWhich;
varying float vLit;
varying float vD;
${COMMON}
float heart(vec2 p) {
  p.x = abs(p.x);
  p.y += 0.5;
  if (p.y + p.x > 1.0) return length(p - vec2(0.25, 0.75)) - 0.3535;
  vec2 a = p - vec2(0.0, 1.0);
  vec2 b = p - 0.5 * max(p.x + p.y, 0.0);
  return sqrt(min(dot(a, a), dot(b, b))) * sign(p.x - p.y);
}
float stem(vec2 p) { return max(abs(p.x) - 0.05 - 0.16 * smoothstep(-0.25, -0.6, p.y), abs(p.y + 0.42) - 0.2); }
float pip(vec2 p, float w) {
  if (w < 0.5) return heart(p);
  if (w < 1.5) return (abs(p.x) * 1.25 + abs(p.y) * 0.95 - 0.52) * 0.7;
  if (w < 2.5) return min(heart(vec2(p.x, -p.y + 0.06)), stem(p));
  float c = min(length(p - vec2(0.0, 0.24)), min(length(p - vec2(-0.25, -0.08)), length(p - vec2(0.25, -0.08)))) - 0.225;
  return min(c, stem(p));
}
void main() {
  vec2 q = vQ * vec2(1.0, 1.4);
  vec2 e = abs(q) - vec2(1.0, 1.4) + 0.14;
  float card = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - 0.14;
  if (card > 0.0) discard;
  vec3 col;
  if (vFace > 0.0) {
    col = vec3(0.86, 0.80, 0.68);
    vec3 ink = vWhich < 1.5 ? vec3(0.70, 0.045, 0.05) : vec3(0.025, 0.03, 0.03);
    float d = pip(q / 1.05, vWhich) * 1.05;
    vec2 c = q.y > 0.0 ? q : -q;
    d = min(d, pip((c - vec2(-0.72, 1.06)) / 0.3, vWhich) * 0.3);
    col = mix(ink, col, smoothstep(-0.008, 0.014, d));
    col = mix(vec3(0.62, 0.42, 0.15), col, smoothstep(0.0, 0.02, abs(card + 0.075) - 0.008));
  } else {
    // The back: green, a gold lattice in a gold frame.
    vec2 g = abs(fract(vec2(q.x + q.y, q.x - q.y) * 2.6) - 0.5);
    float lat = smoothstep(0.07, 0.03, min(g.x, g.y));
    col = vec3(0.015, 0.12, 0.07) + vec3(0.55, 0.36, 0.11) * lat * 0.75 * step(card, -0.17);
    col = mix(vec3(0.72, 0.49, 0.18), col, smoothstep(0.0, 0.02, abs(card + 0.13) - 0.022));
  }
  // Lit from the tables below.
  col *= vLit * (0.62 + 0.42 * (0.5 - vQ.y * 0.5));
  col = mix(col, vec3(0.045, 0.062, 0.026), clamp(1.0 - exp(-max(vD - 13.0, 0.0) * 0.021), 0.0, 0.85));
  gl_FragColor = vec4(mix(uFog, col, uShow), 1.0);
}`;
const CARPET_FRAG = /* glsl */ `
varying vec2 vU;
uniform float uShow;
void main() {
  // A lattice of diamonds in gold thread, dimming into the room.
  vec2 g = vec2(vU.x + vU.y, vU.x - vU.y) / 2.6;
  vec2 f = abs(fract(g) - 0.5);
  float w = 0.012 + vU.y * 0.0011;
  float line = 1.0 - smoothstep(w, w * 2.6, 0.5 - max(f.x, f.y));
  float dot_ = 1.0 - smoothstep(0.05, 0.075 + w, length(fract(g) - 0.5));
  float fade = smoothstep(0.0, 7.0, vU.y) * exp(-vU.y * 0.032) * smoothstep(48.0, 30.0, abs(vU.x));
  gl_FragColor = vec4(vec3(0.42, 0.26, 0.07) * (line * 0.5 + dot_ * 0.65) * fade * uShow, 1.0);
}`;

export function buildCards({ mesh, mist, lamps, r, lite }: Site) {
  const b = new Mason();
  // The walls curve round the room; pillars stand before them.
  const N = 13;
  for (let i = 0; i < N; i++) {
    const a = -1.2 + ((i + 0.5) / N) * 2.4;
    const R = 40;
    b.place(Math.sin(a) * R, -Math.cos(a) * R, -a);
    b.box(0, 0, 7.6, 1, 0, 8.4, WALL, i);
    b.box(-3.75, 0.9, 0.95, 0.95, 0, 9.4, STONE, i);
    b.box(-3.75, 0.9, 1.35, 1.35, 0, 0.7, STONE, i);
    b.box(-3.75, 0.9, 1.35, 1.35, 7.4, 0.5, STONE, i);
    // A gallery above, a rail in front of it.
    b.box(0, 0.7, 7.7, 0.3, 8.4, 1.1, STONE, i);
    b.box(0, -3, 7.8, 0.5, 9.5, 7, WALL, i + 20);
  }
  // Its lamps' shades and cords, over the tables.
  const tables: number[] = [];
  const spots: [number, number][] = [
    [-7.6, -7.5], [-1.4, -11.5], [6.2, -9.5], [-13.8, -13.5], [-6.6, -17], [2.6, -18.5], [11.5, -16], [-19.5, -20], [-12.4, -24], [-2.4, -26], [8, -25], [17.5, -23], [-24, -27.5], [-8, -32], [5, -33], [16, -31],
  ];
  const warm = new THREE.Color(1.35, 0.82, 0.32);
  spots.forEach(([x, z], i) => {
    tables.push(x, 1.05, z, (r() - 0.5) * 1.2);
    b.place(x, z);
    b.box(0, 0, 0.9, 0.55, 0, 1, STONE, i);
    b.box(0, 0, 0.035, 0.035, 3.7, 9, STONE, i);
    b.spire(0, 0, 1.15, 3.2, 0.62, i, STONE);
    lamps.push({ x, y: 3.16, z, s: 2.1, c: warm, p: r() });
  });
  // Paper lanterns strung high across the room.
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < 15; i++) {
      const t = i / 14;
      const x = -26 + t * 52;
      const z = -15 - k * 9 - 3 * Math.sin(t * Math.PI);
      const y = 5.4 + k * 1.05 - 1.1 * Math.sin(((t * 3) % 1) * Math.PI);
      b.place(x, z);
      b.box(0, 0, 0.3, 0.3, y - 0.24, 0.48, STONE, i);
      lamps.push({ x, y, z: z + 0.2, s: 1.25, c: i % 3 === 1 ? new THREE.Color(1.3, 0.34, 0.12) : warm, p: r() });
    }
  mesh(b.build(), { vertexShader: BUILT_VERT, fragmentShader: CARDS_FRAG });

  // The tables: an oval top (its normal up), and a skirt.
  const S = 36;
  const pos: number[] = [];
  const nrm: number[] = [];
  const uv: number[] = [];
  const [rx, rz] = [2.05, 1.25];
  for (let i = 0; i < S; i++) {
    const [a0, a1] = [(i / S) * Math.PI * 2, ((i + 1) / S) * Math.PI * 2];
    const [x0, z0, x1, z1] = [Math.cos(a0), Math.sin(a0), Math.cos(a1), Math.sin(a1)];
    pos.push(0, 0, 0, x1 * rx, 0, z1 * rz, x0 * rx, 0, z0 * rz);
    uv.push(0, 0, x1, z1, x0, z0);
    pos.push(x0 * rx, 0, z0 * rz, x1 * rx, 0, z1 * rz, x1 * rx, -0.24, z1 * rz, x0 * rx, 0, z0 * rz, x1 * rx, -0.24, z1 * rz, x0 * rx, -0.24, z0 * rz);
    for (let j = 0; j < 3; j++) nrm.push(0, 1, 0);
    for (let j = 0; j < 6; j++) {
      nrm.push(1, 0, 0);
      uv.push(0, 0);
    }
  }
  const tg = new THREE.InstancedBufferGeometry();
  tg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  tg.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  tg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  tg.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(tables), 4));
  tg.instanceCount = tables.length / 4;
  mesh(tg, { vertexShader: TABLE_VERT, fragmentShader: TABLE_FRAG, side: THREE.DoubleSide });

  // The cards in the air: the near ones large, clear of the middle.
  const at: number[] = [];
  const spin: number[] = [];
  const hang: [number, number, number, number][] = [
    [-7.4, 2.0, -7, 1.5], [-3.4, 3.0, -13, 1.7], [2.4, 3.1, -11, 1.5], [9.8, 3.0, -14, 1.7], [-13, 2.7, -14, 2.0], [-0.4, 4.0, -21, 2.2], [-10, 6.8, -29, 2.4], [14.5, 6.2, -26, 2.2], [-20, 4.2, -25, 1.9], [6.6, 7, -31, 2.4],
  ];
  hang.slice(0, lite ? 6 : 10).forEach(([x, y, z, s], i) => {
    at.push(x, y, z, s);
    spin.push(r(), (i % 2 ? 1 : -1) * (0.22 + r() * 0.2), i % 4);
  });
  const quad = new THREE.PlaneGeometry(1, 1);
  const fg = new THREE.InstancedBufferGeometry();
  fg.index = quad.index;
  fg.setAttribute("position", quad.attributes.position);
  fg.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
  fg.setAttribute("aSpin", new THREE.InstancedBufferAttribute(new Float32Array(spin), 3));
  fg.instanceCount = at.length / 4;
  mesh(fg, { vertexShader: FLOAT_VERT, fragmentShader: FLOAT_FRAG, side: THREE.DoubleSide });

  const floor = new THREE.PlaneGeometry(100, 44);
  const fu = floor.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < fu.count; i++) fu.setXY(i, (fu.getX(i) - 0.5) * 100, fu.getY(i) * 44);
  floor.rotateX(-Math.PI / 2);
  floor.translate(0, 0.05, -26);
  mesh(floor, { vertexShader: UV_VERT, fragmentShader: CARPET_FRAG, ...GLOWS }, 1);
  mist(-22, -0.2, 90, 4.5, "#3a3a14", 0.4);
}

// ── Contact: the heights ───────────────────────────────────────────────────
const RANGE_VERT = /* glsl */ `
attribute vec2 aCrest; // how far below the crest; which range
varying vec2 vC;
varying vec3 vP;
varying vec3 vN;
void main() {
  vC = aCrest;
  vP = position;
  vN = normal;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const RANGE_FRAG = /* glsl */ `
varying vec2 vC;
varying vec3 vP;
varying vec3 vN;
${COMMON}
void main() {
  vec3 n = normalize(vN);
  float far = vC.y;
  float a = atan(vP.x, -vP.z);
  // Backlit by the moon: bright along the slopes that turn to it, snow on the high ground.
  float lit = max(dot(n, normalize(vec3(0.45, 0.62, -0.12))), 0.0);
  float grain = texture2D(uNoise, vec2(a * 3.0, vP.y * 0.07)).r * 0.6 + texture2D(uNoise, vec2(a * 9.0, vP.y * 0.21)).r * 0.4;
  float snow = smoothstep(0.42, 0.62, grain + (vP.y - 9.0) * 0.045) * step(0.5, far);
  vec3 rock = mix(vec3(0.020, 0.025, 0.040), vec3(0.036, 0.044, 0.075), grain);
  vec3 col = rock + mix(vec3(0.075, 0.08, 0.115), vec3(0.42, 0.43, 0.50), snow) * lit * (0.4 + 0.9 * grain);
  col += vec3(0.50, 0.46, 0.42) * exp(-vC.x * 3.4) * 0.16 * (0.4 + 0.9 * exp(-abs(a - ${MOON[0]}) * 2.6));
  // Gold air pooling in the valleys between them.
  float pool = exp(-max(vP.y, 0.0) * mix(0.34, 0.16, far * 0.34));
  col = mix(col, vec3(0.085, 0.088, 0.125), far * 0.2);
  col = mix(col, vec3(0.235, 0.165, 0.10), clamp(pool * 0.95, 0.0, 0.95));
  gl_FragColor = vec4(mix(uFog, col, uShow), 1.0);
}`;
const PAGODA_FRAG = /* glsl */ `
varying vec4 vF;
varying vec3 vI;
varying vec3 vP;
varying vec3 vN;
varying float vD;
${COMMON}
void main() {
  float kind = floor(vI.x + 0.5);
  vec3 col = vec3(0.022, 0.024, 0.036) + vec3(0.13, 0.13, 0.17) * max(dot(normalize(vN), normalize(vec3(0.6, 0.7, -0.1))), 0.0);
  if (kind == 0.0) {
    vec2 q = vec2(fract(vF.x / vF.z * 3.0) - 0.5, vF.y / vF.w - 0.5);
    float pane = step(abs(q.x), 0.36) * step(abs(q.y), 0.32);
    float bars = step(0.07, abs(q.x)) * step(0.06, abs(q.y));
    col = mix(col, vec3(1.15, 0.62, 0.20) * (0.8 + 0.12 * sin(uTime * 1.3 + vI.y)), pane * mix(0.45, 1.0, bars));
  }
  col = mix(col, vec3(0.19, 0.135, 0.085), clamp(exp(-max(vP.y, 0.0) * 0.5) * 0.8 + 0.12, 0.0, 0.9));
  gl_FragColor = vec4(mix(uFog, col, uShow), 1.0);
}`;
/** Paper lanterns let go from the valley, rising and leaning on the wind. */
const LANTERN_VERT = /* glsl */ `
attribute vec4 aAt; // where they start; a, size
attribute vec3 aRise; // phase, speed, sway
uniform float uTime;
varying vec2 vQ;
varying float vA;
varying float vS;
void main() {
  float t = fract(aRise.x + uTime * aRise.y);
  vec3 at = aAt.xyz + vec3(sin(uTime * 0.27 + aRise.z * 9.0) * 1.1 + t * 5.0 * (aRise.z - 0.35), t * 24.0, 0.0);
  vA = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.72, 1.0, t));
  vS = aRise.z;
  vQ = position.xy * 2.0;
  vec4 mv = modelViewMatrix * vec4(at, 1.0);
  mv.xy += position.xy * aAt.w * 4.0;
  gl_Position = projectionMatrix * mv;
}`;
const LANTERN_FRAG = /* glsl */ `
uniform float uShow;
uniform float uTime;
varying vec2 vQ;
varying float vA;
varying float vS;
void main() {
  vec2 q = vQ * 4.0;
  // A paper drum, wider at the top, brightest low down where the flame is.
  float w = 0.62 + 0.16 * q.y;
  float d = max(abs(q.x) - w, abs(q.y) - 0.92);
  float body = 1.0 - smoothstep(-0.06, 0.06, d);
  float flame = 0.86 + 0.14 * sin(uTime * 5.0 + vS * 50.0);
  vec3 paper = mix(vec3(1.35, 0.72, 0.22), vec3(0.95, 0.30, 0.07), clamp(q.y * 0.5 + 0.5, 0.0, 1.0));
  float halo = exp(-length(vQ) * 4.2) * (1.0 - smoothstep(0.75, 1.0, length(vQ)));
  gl_FragColor = vec4((paper * body * flame + vec3(1.0, 0.45, 0.12) * halo * 0.34) * vA * uShow, 1.0);
}`;

export function buildHeights({ mesh, mist, r, lite }: Site) {
  // Ranges, one behind another: ribbons whose crests are sums of ridged waves.
  const n1 = (x: number, s: number) => {
    let v = 0;
    let a = 1;
    let f = 1;
    for (let o = 0; o < 6; o++) {
      const w = Math.sin(x * f * 2.1 + s * (o + 1) * 1.7) * 0.5 + Math.sin(x * f * 3.7 + s * 2.3 + o) * 0.5;
      v += (1 - Math.abs(w)) * a;
      a *= 0.5;
      f *= 2.03;
    }
    return v / 1.97;
  };
  const pos: number[] = [];
  const crest: number[] = [];
  const idx: number[] = [];
  const COLS = 260;
  const ROWS = 9;
  const ranges = [
    { R: 84, lo: 6, hi: 19, f: 3.1, s: 5.2, k: 3 },
    { R: 68, lo: 3, hi: 13.5, f: 4.0, s: 1.9, k: 2 },
    { R: 54, lo: 1.2, hi: 7.6, f: 5.2, s: 8.4, k: 1 },
    { R: 42, lo: 0.3, hi: 3.9, f: 6.6, s: 3.3, k: 0 },
  ];
  // Nearest first, so what they hide is never painted.
  [...ranges].reverse().forEach((g) => {
    const base = pos.length / 3;
    for (let i = 0; i <= COLS; i++) {
      const a = -1.35 + (i / COLS) * 2.7;
      // Lower under the moon, so it rides clear.
      const dip = 1 - 0.4 * Math.exp(-(((a - 0.1) / 0.2) ** 2));
      const h = (g.lo + (g.hi - g.lo) * Math.pow(n1(a * g.f, g.s), 1.7)) * dip;
      for (let j = 0; j <= ROWS; j++) {
        const t = j / ROWS;
        // Spurs: each column's slope swings in and out as it comes down.
        const spur = (n1(a * g.f * 3.2 + t * 0.8, g.s + 4) - 0.55) * 7 * t;
        const R = g.R - t * 7 - spur;
        pos.push(Math.sin(a) * R, h * (1 - Math.pow(t, 0.85)) - t * 0.5, -Math.cos(a) * R);
        crest.push(h * Math.pow(t, 0.85), g.k);
        if (i < COLS && j < ROWS) {
          const c = base + i * (ROWS + 1) + j;
          idx.push(c, c + 1, c + ROWS + 1, c + 1, c + ROWS + 2, c + ROWS + 1);
        }
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aCrest", new THREE.Float32BufferAttribute(crest, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  mesh(g, { vertexShader: RANGE_VERT, fragmentShader: RANGE_FRAG, side: THREE.DoubleSide });

  // A tower of roofs on the near shoulder, and a few houses below it.
  const b = new Mason();
  const roofs = (x: number, z: number, w: number, floors: number, y0: number) => {
    b.place(x, z, 0.25);
    b.box(0, 0, w * 1.25, w * 1.25, 0, y0, STONE, 1);
    let y = y0;
    for (let i = 0; i < floors; i++) {
      const k = 1 - i * 0.13;
      b.box(0, 0, w * k, w * k, y, w * 0.5, WALL, i + x);
      b.spire(0, 0, w * k * 1.75, y + w * 0.5, w * 0.36, i, STONE);
      y += w * 0.68;
    }
    b.box(0, 0, 0.09, 0.09, y - 0.2, w * 0.75, STONE, 1);
  };
  roofs(-16.6, -32, 2.5, 5, 1.6);
  for (const [x, z] of [[-14, -32], [-20, -33], [-5.4, -34], [-26, -32], [-3, -36], [13, -34], [16, -36]]) roofs(x, z, 1.5, 1, 0.8 + r() * 0.5);
  mesh(b.build(), { vertexShader: BUILT_VERT, fragmentShader: PAGODA_FRAG, side: THREE.DoubleSide });

  const at: number[] = [];
  const rise: number[] = [];
  for (let i = 0; i < (lite ? 34 : 72); i++) {
    const z = -20 - r() * 34;
    at.push((r() - 0.5) * 1.5 * -z, -0.5, z, 0.34 + r() * 0.26);
    rise.push(r(), 0.011 + r() * 0.009, r());
  }
  const quad = new THREE.PlaneGeometry(1, 1);
  const lg = new THREE.InstancedBufferGeometry();
  lg.index = quad.index;
  lg.setAttribute("position", quad.attributes.position);
  lg.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
  lg.setAttribute("aRise", new THREE.InstancedBufferAttribute(new Float32Array(rise), 3));
  lg.instanceCount = at.length / 4;
  mesh(lg, { vertexShader: LANTERN_VERT, fragmentShader: LANTERN_FRAG, ...GLOWS }, 2);
  mist(-26, -0.4, 110, 4.2, "#3b2c1c", 0.2);
  mist(-38, -0.4, 140, 6.5, "#4a3722", 0.6);
}
