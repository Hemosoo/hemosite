/**
 * PennSori's hall, from the stage: one follow spot on the desk at the back,
 * pointing at us through the haze, and the crowd black against it. People
 * are drawn at their real size, row on row, and no two rows alike; past the
 * first few they are only a ragged edge.
 */
import * as THREE from "three";
import { rng } from "./world";
import { BEAM_FRAG, BEAM_VERT, beamGeometry, BUILT_VERT, COMMON, GLOWS, Mason, type Site, STONE, UV_VERT, WALL } from "./worldKit";

/** The follow spot: where it stands. Everything here is lit by it. */
const SPOT = new THREE.Vector3(3.4, 5.7, -31);
const HAZE = /* glsl */ `
vec3 haze(vec3 p) {
  float off = (atan(p.x, -p.z) - ${Math.atan2(SPOT.x, -SPOT.z).toFixed(3)}) / 0.34;
  return vec3(0.052, 0.013, 0.027) + vec3(0.40, 0.205, 0.17) * exp(-off * off) * exp(-abs(p.y - 3.5) * 0.12);
}`;

const FABRIC_FRAG = /* glsl */ `
varying vec4 vF;
varying vec3 vI;
varying vec3 vP;
varying vec3 vN;
varying float vD;
${COMMON}
${HAZE}
void main() {
  float worn = texture2D(uNoise, vP.xy * 0.045 + vI.y * 0.3).r;
  vec3 col = vec3(0.020, 0.008, 0.013) * (0.5 + worn);
  col = mix(col, haze(vP) * (0.55 + 0.6 * worn), 1.0 - exp(-max(vD - 16.0, 0.0) * 0.021));
  gl_FragColor = vec4(mix(uFog, col, uShow), 1.0);
}`;

const CROWD_VERT = /* glsl */ `
attribute vec2 aRow; // its seed; how closely they stand
varying vec2 vU;
varying vec2 vR;
varying vec3 vP;
varying float vD;
void main() {
  vU = uv / 1.22;
  vR = aRow;
  vP = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vD = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const CROWD_FRAG = /* glsl */ `
varying vec2 vU; // metres: along the row, and up from its floor
varying vec2 vR;
varying vec3 vP;
varying float vD;
${COMMON}
${HAZE}
float limb(vec2 p, vec2 a, vec2 b) {
  vec2 d = b - a;
  return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0));
}
float blend(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
/** One person, p from between their feet. */
float person(vec2 p, float s) {
  float tall = 1.48 + 0.36 * h1(s);
  float move = sin(uTime * (0.9 + 0.5 * h1(s + 1.0)) + s * 5.0) * 0.022;
  vec2 head = vec2(0.10 * (h1(s + 2.0) - 0.5) + move, tall - 0.11);
  float size = 0.092 + 0.022 * h1(s + 3.0);
  float d = length((p - head) * vec2(1.16, 0.92)) - size;
  float hair = h1(s + 4.0);
  if (hair < 0.38) d = blend(d, length((p - head + vec2(0.0, 0.11)) * vec2(1.0, 0.6)) - size * 1.12, 0.05);
  else if (hair > 0.9) d = blend(d, length(p - head - vec2(0.03, 0.115)) - 0.048, 0.03);
  else if (hair > 0.8) d = min(d, max(abs(p.x - head.x - 0.05) - 0.14, abs(p.y - head.y - 0.045) - 0.016));
  float wide = 0.19 + 0.075 * h1(s + 5.0);
  vec2 chest = vec2(move * 0.4, tall - 0.64);
  float torso = (length((p - chest) / vec2(wide, 0.37)) - 1.0) * wide;
  d = blend(d, min(torso, limb(p, head, chest) - 0.05), 0.09);
  // A few have their hands up, each in their own way.
  float up = h1(s + 6.0);
  if (up > 0.84) {
    float side = h1(s + 7.0) < 0.5 ? -1.0 : 1.0;
    vec2 sh = chest + vec2(side * wide * 0.82, 0.21);
    vec2 el = sh + vec2(side * (0.02 + 0.15 * h1(s + 8.0)), 0.10 + 0.17 * h1(s + 9.0));
    vec2 ha = el + vec2(side * (0.10 - 0.24 * h1(s + 10.0)) + move * 2.0, 0.20 + 0.09 * h1(s + 11.0));
    d = blend(d, min(limb(p, sh, el) - 0.047, limb(p, el, ha) - 0.034), 0.04);
    d = min(d, length((p - ha - vec2(0.0, 0.03)) * vec2(1.2, 0.85)) - 0.045);
  }
  return d;
}
void main() {
  // They bunch and thin out along the row.
  float x = vU.x + 0.35 * sin(vU.x * 0.61 + vR.x * 9.0);
  float lift = 0.16 * (texture2D(uNoise, vec2(vU.x * 0.035, vR.x * 0.37)).r - 0.5);
  float cell = floor(x / vR.y);
  float d = vU.y - 0.95 - lift;
  for (int i = -1; i <= 1; i++) {
    float id = cell + float(i);
    float s = h2(vec2(id, vR.x)) * 97.0;
    if (h1(s + 12.0) < 0.1) continue;
    float at = (id + 0.5 + (h1(s + 13.0) - 0.5) * 0.75) * vR.y;
    d = min(d, person(vec2(x - at, vU.y - lift), s));
  }
  if (d > 0.0) discard;
  vec3 air = haze(vP);
  // Light creeps round the edges of whoever stands before the spot.
  float edge = smoothstep(-0.03, 0.0, d) * smoothstep(0.9, 1.5, vU.y) * texture2D(uNoise, vU * vec2(0.23, 0.4) + vR.x).r;
  vec3 col = vec3(0.007, 0.003, 0.005) + air * edge * 0.8;
  col = mix(col, air, (1.0 - exp(-max(vD - 11.0, 0.0) * 0.034)) * (0.5 + 0.5 * smoothstep(0.6, 1.7, vU.y)));
  gl_FragColor = vec4(mix(uFog, col, uShow), 1.0);
}`;

/** The spot itself: a hard small source, its bloom in the haze, uneven shafts coming off it. */
const SPOT_FRAG = /* glsl */ `
varying vec2 vU;
${COMMON}
void main() {
  vec2 q = (vU - 0.5) * vec2(46.0, 34.0);
  float r = length(q);
  float t = atan(q.x, -q.y);
  float shafts = texture2D(uNoise, vec2(t * 0.42 + 0.17, uTime * 0.004)).r * 0.65 + texture2D(uNoise, vec2(t * 1.3 + 0.6, uTime * 0.007 + 0.4)).r * 0.35;
  shafts = smoothstep(0.42, 0.78, shafts) * exp(-abs(t) * 0.55);
  float smoke = 0.55 + 0.9 * cloud(q * 0.012 + vec2(uTime * 0.005, -uTime * 0.003));
  float fade = smoothstep(17.0, 6.0, r);
  vec3 col = vec3(1.0, 0.66, 0.52) * (exp(-r * 0.62) * 0.55 + shafts * exp(-r * 0.12) * 0.24 * smoke) * fade;
  col += vec3(1.0, 0.36, 0.42) * exp(-r * 0.2) * 0.13 * smoke * fade;
  col += vec3(1.6, 1.35, 1.15) * smoothstep(0.42, 0.24, r);
  gl_FragColor = vec4(col * uShow, 1.0);
}`;

/** Phones and light sticks: few, small, held where someone happened to hold them. */
const HELD_VERT = /* glsl */ `
attribute vec4 aAt;
attribute vec4 aTint;
uniform float uTime;
varying vec2 vQ;
varying vec3 vC;
void main() {
  vQ = position.xy * 2.0;
  vC = aTint.rgb;
  float ph = aTint.a;
  vec3 at = aAt.xyz + vec3(sin(uTime * (0.7 + ph * 0.6) + ph * 40.0) * 0.12, sin(uTime * 1.1 + ph * 70.0) * 0.03, 0.0);
  vec4 mv = modelViewMatrix * vec4(at, 1.0);
  mv.xy += position.xy * aAt.w;
  gl_Position = projectionMatrix * mv;
}`;
const HELD_FRAG = /* glsl */ `
uniform float uShow;
varying vec2 vQ;
varying vec3 vC;
void main() {
  float d = length(vQ);
  if (d > 1.0) discard;
  gl_FragColor = vec4(vC * (smoothstep(0.24, 0.12, d) + (1.0 - d) * (1.0 - d) * 0.16) * uShow, 1.0);
}`;

/** The floor they stand on: it rakes up toward the back. */
const FLOOR = (R: number) => -0.62 + (R - 9) * 0.085;
const TIERS = [
  { R: 35, y: 4.1, rows: 2 },
  { R: 46, y: 9.4, rows: 2 },
];

export function buildHall({ mesh, lamps, r, lite }: Site) {
  const b = new Mason();
  const SEG = 30;
  const arc = (R0: number, y0: number, R1: number, y1: number, kind: number, seed: number) => {
    b.at.identity();
    for (let i = 0; i < SEG; i++) {
      const a0 = -1.15 + (i / SEG) * 2.3;
      const a1 = -1.15 + ((i + 1) / SEG) * 2.3;
      const p = (R: number, a: number, y: number): [number, number, number] => [Math.sin(a) * R, y, -Math.cos(a) * R];
      b.quad([p(R0, a0, y0), p(R0, a1, y0), p(R1, a1, y1), p(R1, a0, y1)], R0 * (a1 - a0), 1, kind, seed, 0, 1);
    }
  };
  TIERS.forEach((t, i) => {
    arc(t.R - 0.7, t.y - 1.5, t.R - 0.7, t.y + 0.9, WALL, i);
    arc(t.R - 0.7, t.y - 1.5, t.R + 8, t.y - 1, STONE, i + 3);
    arc(t.R + 7, t.y - 1, t.R + 7, t.y + 6, WALL, i + 5);
  });
  // The desk at the back, on scaffold, with the spot on top; and the rig, hung a little off square.
  b.place(SPOT.x, SPOT.z);
  for (const x of [-1.9, -0.5, 1.7]) for (const z of [-0.9, 0.9]) b.box(x, z, 0.1, 0.1, -1, 6.2, STONE, 9);
  b.box(-0.1, 0, 4.2, 2.2, 2.3, 0.18, STONE, 9);
  b.box(-0.1, 0, 4.2, 2.2, 4.2, 0.18, STONE, 9);
  b.box(-0.5, 0.6, 1.1, 0.5, 4.38, 0.7, STONE, 9);
  b.box(0, -0.35, 0.8, 0.5, 5.3, 0.8, STONE, 9);
  for (const [z, y, x0, w] of [[-20, 7.1, -19, 30], [-27, 9.4, -6, 34]] as const) {
    b.place(0, z);
    for (const [dy, dz] of [[0, 0], [0.8, 0], [0, -0.8]]) b.box(x0 + w / 2, dz, w, 0.1, y + dy, 0.1, STONE, 1);
    for (let x = x0; x < x0 + w - 1; x += 1.1) b.quad([[x, y, 0], [x + 0.08, y, 0], [x + 1.1, y + 0.8, 0], [x + 1.02, y + 0.8, 0]], 0.1, 1.3, STONE, 1, 0, 1);
    for (let x = x0 + 1; x < x0 + w; x += 1.2 + r() * 4.5) b.box(x, 0, 0.35, 0.4, y - 0.65, 0.6, STONE, 1);
  }
  mesh(b.build(), { vertexShader: BUILT_VERT, fragmentShader: FABRIC_FRAG, side: THREE.DoubleSide });

  // The rows, nearest first, so what they hide is never worked out.
  const pos: number[] = [];
  const uv: number[] = [];
  const row: number[] = [];
  const idx: number[] = [];
  const rows: [number, number][] = [];
  for (let R = 9.4; R < 30; R += (lite ? 2.3 : 1.45) + r() * 0.5) rows.push([R, FLOOR(R) + (r() - 0.5) * 0.12]);
  for (const t of TIERS) for (let i = 0; i < t.rows; i++) rows.push([t.R + i * 1.6, t.y - 0.5 + i * 0.55]);
  const H = 2.35 * 1.22;
  rows.forEach(([R, y], k) => {
    const base = pos.length / 3;
    const slip = r() * 0.05;
    const seed = 1.3 + k * 2.7 + r();
    const pitch = 0.5 + r() * 0.12;
    for (let i = 0; i <= SEG; i++) {
      const a = -1.15 + (i / SEG) * 2.3 + slip;
      for (const h of [0, H]) {
        pos.push(Math.sin(a) * R, y + h, -Math.cos(a) * R);
        uv.push((a + 1.3) * R, h);
        row.push(seed, pitch);
      }
      if (i < SEG) idx.push(base + i * 2, base + i * 2 + 2, base + i * 2 + 1, base + i * 2 + 1, base + i * 2 + 2, base + i * 2 + 3);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("aRow", new THREE.Float32BufferAttribute(row, 2));
  g.setIndex(idx);
  mesh(g, { vertexShader: CROWD_VERT, fragmentShader: CROWD_FRAG, side: THREE.DoubleSide });

  // Held lights gather in a few knots, with strays.
  const rr = rng(406);
  const at: number[] = [];
  const tint: number[] = [];
  const hold = (R: number, a: number, y: number) => {
    const c = rr() < 0.7 ? [1, 0.86, 0.72] : [1, 0.34, 0.46];
    const m = 0.16 + 0.6 * rr() * rr();
    at.push(Math.sin(a) * R, y, -Math.cos(a) * R, 0.3 + rr() * 0.22);
    tint.push(c[0] * m, c[1] * m, c[2] * m, rr());
  };
  for (const [a, R, n] of [[-0.5, 19, 7], [-0.2, 25, 5], [0.24, 17, 4], [0.52, 24, 6]] as const)
    for (let i = 0; i < n; i++) {
      const q = R + (rr() - 0.5) * 6;
      hold(q, a + (rr() + rr() - 1) * 0.2, FLOOR(q) + 2.3 + rr() * 0.4);
    }
  for (let i = 0; i < 9; i++) hold(35.5, -0.8 + rr() * 1.6, 5.3 + rr() * 0.4);
  const q = new THREE.PlaneGeometry(1, 1);
  const hg = new THREE.InstancedBufferGeometry();
  hg.index = q.index;
  hg.setAttribute("position", q.attributes.position);
  hg.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
  hg.setAttribute("aTint", new THREE.InstancedBufferAttribute(new Float32Array(tint), 4));
  hg.instanceCount = at.length / 4;
  mesh(hg, { vertexShader: HELD_VERT, fragmentShader: HELD_FRAG, ...GLOWS }, 1);

  const flare = new THREE.PlaneGeometry(46, 34);
  flare.translate(SPOT.x, SPOT.y, SPOT.z + 1.2);
  mesh(flare, { vertexShader: UV_VERT, fragmentShader: SPOT_FRAG, ...GLOWS }, 2);
  // Three lamps on the rig, barely up, unevenly hung.
  const rig: [number, number, number, number][] = [[-15.5, 6.6, -20, 0.4], [-11.8, 6.6, -20, 2.1], [8.2, 6.6, -20, 3.3]];
  mesh(beamGeometry(rig.flat(), rig.flatMap((_, i) => [0.5, 0.2 + i * 0.03, 0.24, 20])), { vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, side: THREE.DoubleSide, ...GLOWS }, 2, { uSweep: { value: 0.4 } });
  for (const [x, y, z] of rig) lamps.push({ x, y, z, s: 0.8, c: new THREE.Color(0.8, 0.42, 0.4), p: 0.3 });
}
