/**
 * What stands beyond the bamboo at each stop: a place of its own. Penn has a
 * stone campus at dusk, Projects a city whose windows are lines of code,
 * building itself, PennSori the hall as the singers see it. Real geometry a
 * few dozen metres off, so it slides against the stalks as the lens swings.
 *
 * Each world has its own frame: the origin on the floor under the set piece,
 * -Z the way the lens looks through the hold, X to its right. The scene fog
 * would swallow anything this far away, so these shaders carry their own
 * haze, and `uShow` brings the whole of it up out of the fog's flat colour.
 */
import * as THREE from "three";
import { rng } from "./world";

export type WorldKind = "campus" | "city" | "hall";

const COMMON = /* glsl */ `
uniform float uTime;
uniform float uShow;
uniform vec3 uFog;
uniform sampler2D uNoise;
float h1(float n) { return fract(sin(n * 127.1 + 3.7) * 43758.5453); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cloud(vec2 p) {
  return texture2D(uNoise, p).r * 0.55 + texture2D(uNoise, p * 2.1 + 0.3).r * 0.3 + texture2D(uNoise, p * 4.3 + 0.7).r * 0.15;
}`;

/** Smooth noise that tiles, looked up instead of computed: the skies fill the screen. */
function noiseTexture() {
  const N = 128;
  const G = 16;
  const r = rng(4242);
  const grid = Array.from({ length: G * G }, () => r());
  const at = (x: number, y: number) => grid[((y + G) % G) * G + ((x + G) % G)];
  const data = new Uint8Array(N * N * 4);
  const s = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const gx = (x / N) * G;
      const gy = (y / N) * G;
      const x0 = Math.floor(gx);
      const y0 = Math.floor(gy);
      const fx = s(gx - x0);
      const fy = s(gy - y0);
      const v = (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
      const o = (y * N + x) * 4;
      data[o] = data[o + 1] = data[o + 2] = Math.round(v * 255);
      data[o + 3] = 255;
    }
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// ── the sky behind it all ──────────────────────────────────────────────────
const SKY_R = 92;
const SKY_SPAN = 1.45;
function skyGeometry() {
  const g = new THREE.PlaneGeometry(1, 1, 48, 1);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) * 2 * SKY_SPAN;
    const y = p.getY(i) + 0.5;
    p.setXYZ(i, Math.sin(a) * SKY_R, -8 + y * 78, -Math.cos(a) * SKY_R);
  }
  return g;
}
const SKY_VERT = /* glsl */ `
varying vec2 vA;
void main() {
  vA = vec2(atan(position.x, -position.z), position.y / ${SKY_R.toFixed(1)});
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const SKIES: Record<WorldKind, string> = {
  // Dusk over the towers: rose low down, violet, then night, with lit cloud.
  campus: /* glsl */ `
    vec3 col = mix(vec3(0.30, 0.10, 0.13), vec3(0.075, 0.05, 0.17), smoothstep(0.02, 0.2, y));
    col = mix(col, vec3(0.014, 0.018, 0.075), smoothstep(0.16, 0.48, y));
    col += vec3(0.42, 0.17, 0.09) * exp(-pow2((a + 0.16) / 0.34)) * exp(-max(y, 0.0) * 9.0);
    float c = cloud(vec2(a * 0.55 + uTime * 0.0016, y * 1.9));
    float bank = smoothstep(0.5, 0.74, c) * smoothstep(0.03, 0.14, y);
    col = mix(col, vec3(0.34, 0.13, 0.19) * (1.15 - 1.6 * y), bank * 0.6 * (1.0 - smoothstep(0.3, 0.6, y)));
    col += stars(vec2(a, y)) * smoothstep(0.14, 0.36, y) * (1.0 - bank);`,
  // Behind the code city: a cold glow off the streets, rain of light above.
  city: /* glsl */ `
    vec3 col = mix(vec3(0.02, 0.15, 0.24), vec3(0.007, 0.03, 0.095), smoothstep(0.0, 0.2, y));
    col = mix(col, vec3(0.003, 0.009, 0.035), smoothstep(0.2, 0.55, y));
    col += vec3(0.05, 0.42, 0.6) * exp(-pow2((a + 0.14) / 0.26)) * exp(-max(y, 0.0) * 8.0) * 0.8;
    float c = cloud(vec2(a * 0.6 - uTime * 0.002, y * 2.2));
    col += vec3(0.02, 0.10, 0.17) * smoothstep(0.5, 0.8, c) * (1.0 - smoothstep(0.3, 0.6, y));
    float lane = floor(a * 120.0);
    float on = step(0.86, h1(lane));
    float fall = fract(y * 1.6 + uTime * (0.05 + 0.09 * h1(lane + 7.0)) + h1(lane + 3.0));
    col += vec3(0.12, 0.6, 0.85) * on * smoothstep(0.72, 1.0, fall) * smoothstep(0.46, 0.2, abs(fract(a * 120.0) - 0.5)) * smoothstep(0.08, 0.3, y) * 0.5;`,
  // The hall: no sky at all, just haze that the lights have got into.
  hall: /* glsl */ `
    vec3 col = mix(vec3(0.15, 0.035, 0.10), vec3(0.028, 0.008, 0.04), smoothstep(0.0, 0.42, y));
    float c = cloud(vec2(a * 0.8 + uTime * 0.006, y * 1.6 - uTime * 0.003));
    col *= 0.6 + 0.9 * c;
    col += vec3(0.3, 0.09, 0.17) * exp(-pow2(a / 0.55)) * exp(-pow2((y - 0.14) / 0.12)) * (0.45 + 0.6 * c) * 0.6;`,
};
const skyFrag = (k: WorldKind) => /* glsl */ `
varying vec2 vA;
${COMMON}
float pow2(float x) { return x * x; }
vec3 stars(vec2 p) {
  vec2 g = p * 95.0;
  vec2 i = floor(g);
  vec2 q = fract(g) - 0.5 - (vec2(h2(i + 3.1), h2(i + 8.3)) - 0.5) * 0.6;
  float s = step(0.93, h2(i)) * smoothstep(0.16, 0.0, length(q));
  return vec3(0.8, 0.85, 1.0) * s * (0.55 + 0.45 * sin(uTime * (0.6 + 2.0 * h2(i + 1.7)) + 40.0 * h2(i)));
}
void main() {
  float a = vA.x;
  float y = vA.y;
  ${SKIES[k]}
  float side = 1.0 - smoothstep(${(SKY_SPAN * 0.66).toFixed(3)}, ${(SKY_SPAN * 0.98).toFixed(3)}, abs(a));
  gl_FragColor = vec4(mix(uFog, col, uShow * side), 1.0);
}`;

// ── building things ────────────────────────────────────────────────────────
/** What a face is: a wall with windows, plain stone, a roof, a lit clock, cloth. */
const WALL = 0;
const STONE = 1;
const ROOF = 2;
const CLOCK = 3;
const RED = 4;
const BLUE = 5;
const DOOR = 6;

/** Collects flat faces into one mesh: a place is one draw call. */
class Mason {
  pos: number[] = [];
  nrm: number[] = [];
  /** Metres across and up the face; the face's size. */
  uv: number[] = [];
  /** Kind, the building's seed, height as a share of the building's. */
  info: number[] = [];
  at = new THREE.Matrix4();
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private c = new THREE.Vector3();
  private d = new THREE.Vector3();
  private n = new THREE.Vector3();
  place(x: number, z: number, yaw = 0) {
    this.at.makeRotationY(yaw).setPosition(x, 0, z);
    return this;
  }
  /** Corners anticlockwise from the bottom left, seen from outside. */
  quad(p: [number, number, number][], w: number, h: number, kind: number, seed: number, v0: number, v1: number) {
    const [A, B, C, D] = [this.a, this.b, this.c, this.d];
    A.fromArray(p[0]).applyMatrix4(this.at);
    B.fromArray(p[1]).applyMatrix4(this.at);
    C.fromArray(p[2]).applyMatrix4(this.at);
    D.fromArray(p[3]).applyMatrix4(this.at);
    const n = this.n.copy(B).sub(A).cross(new THREE.Vector3().copy(D).sub(A));
    if (n.lengthSq() < 1e-9) n.copy(C).sub(B).cross(new THREE.Vector3().copy(D).sub(B));
    n.normalize();
    const put = (v: THREE.Vector3, u: number, t: number) => {
      this.pos.push(v.x, v.y, v.z);
      this.nrm.push(n.x, n.y, n.z);
      this.uv.push(u * w, t * h, w, h);
      this.info.push(kind, seed, t ? v1 : v0);
    };
    put(A, 0, 0);
    put(B, 1, 0);
    put(C, 1, 1);
    put(A, 0, 0);
    put(C, 1, 1);
    put(D, 0, 1);
  }
  box(x: number, z: number, w: number, d: number, y: number, h: number, kind: number, seed: number, v0 = 0, v1 = 1) {
    const [l, r, f, b, t] = [x - w / 2, x + w / 2, z + d / 2, z - d / 2, y + h];
    this.quad([[l, y, f], [r, y, f], [r, t, f], [l, t, f]], w, h, kind, seed, v0, v1);
    this.quad([[r, y, f], [r, y, b], [r, t, b], [r, t, f]], d, h, kind, seed + 0.13, v0, v1);
    this.quad([[l, y, b], [l, y, f], [l, t, f], [l, t, b]], d, h, kind, seed + 0.27, v0, v1);
    this.quad([[l, t, f], [r, t, f], [r, t, b], [l, t, b]], w, d, kind === WALL ? ROOF : kind, seed, v1, v1);
  }
  /** A pitched roof, its ridge running along x. */
  gable(x: number, z: number, w: number, d: number, y: number, h: number, seed: number) {
    const [l, r, f, b, t] = [x - w / 2, x + w / 2, z + d / 2, z - d / 2, y + h];
    const s = Math.hypot(d / 2, h);
    this.quad([[l, y, f], [r, y, f], [r, t, z], [l, t, z]], w, s, ROOF, seed, 1, 1);
    this.quad([[r, y, b], [l, y, b], [l, t, z], [r, t, z]], w, s, ROOF, seed, 1, 1);
    this.quad([[r, y, f], [r, y, b], [r, t, z], [r, t, z]], d, h, STONE, seed, 1, 1);
    this.quad([[l, y, b], [l, y, f], [l, t, z], [l, t, z]], d, h, STONE, seed, 1, 1);
  }
  /** The same, its ridge toward the lens: a gabled front. */
  front(x: number, z: number, w: number, d: number, y: number, h: number, seed: number) {
    const [l, r, f, b, t] = [x - w / 2, x + w / 2, z + d / 2, z - d / 2, y + h];
    const s = Math.hypot(w / 2, h);
    this.quad([[l, y, f], [r, y, f], [x, t, f], [x, t, f]], w, h, STONE, seed, 1, 1);
    this.quad([[r, y, f], [r, y, b], [x, t, b], [x, t, f]], d, s, ROOF, seed, 1, 1);
    this.quad([[l, y, b], [l, y, f], [x, t, f], [x, t, b]], d, s, ROOF, seed, 1, 1);
  }
  spire(x: number, z: number, w: number, y: number, h: number, seed: number, kind = ROOF) {
    const e = w / 2;
    const s = Math.hypot(e, h);
    const c: [number, number][] = [[x - e, z + e], [x + e, z + e], [x + e, z - e], [x - e, z - e]];
    for (let i = 0; i < 4; i++) {
      const [p, q] = [c[i], c[(i + 1) % 4]];
      this.quad([[p[0], y, p[1]], [q[0], y, q[1]], [x, y + h, z], [x, y + h, z]], w, s, kind, seed, 1, 1);
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute("aFace", new THREE.Float32BufferAttribute(this.uv, 4));
    g.setAttribute("aInfo", new THREE.Float32BufferAttribute(this.info, 3));
    g.computeBoundingSphere();
    return g;
  }
}

const BUILT_VERT = /* glsl */ `
attribute vec4 aFace;
attribute vec3 aInfo;
varying vec4 vF;
varying vec3 vI;
varying vec3 vP;
varying vec3 vN;
varying float vD;
void main() {
  vF = aFace;
  vI = aInfo;
  vP = position;
  vN = normal;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vD = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

/** Stone at dusk: a cool light from the left, the sky's rose from behind, warm windows. */
const CAMPUS_FRAG = /* glsl */ `
varying vec4 vF;
varying vec3 vI;
varying vec3 vP;
varying vec3 vN;
varying float vD;
${COMMON}
void main() {
  float kind = floor(vI.x + 0.5);
  vec3 n = normalize(vN);
  float cool = max(dot(n, normalize(vec3(-0.7, 0.55, 0.5))), 0.0);
  float rose = max(dot(n, normalize(vec3(0.75, 0.2, 0.25))), 0.0);
  vec2 course = vec2(vF.x / 0.95 + 0.5 * mod(floor(vF.y / 0.42), 2.0), vF.y / 0.42);
  float block = h2(floor(course) + floor(vI.y * 50.0));
  vec2 cf = fract(course);
  float joint = (1.0 - smoothstep(0.02, 0.09, cf.y)) * 0.5;
  vec3 base = mix(vec3(0.20, 0.12, 0.115), vec3(0.30, 0.19, 0.165), block);
  base *= 1.0 - 0.45 * joint;
  base *= 0.75 + 0.5 * texture2D(uNoise, vP.xy * 0.06).r;
  if (kind == 2.0) base = vec3(0.055, 0.062, 0.095) * (0.8 + 0.4 * step(0.5, fract(vF.y / 0.5)));
  if (kind == 4.0) base = vec3(0.55, 0.02, 0.045);
  if (kind == 5.0) base = vec3(0.03, 0.07, 0.42);
  vec3 col = base * (vec3(0.30, 0.27, 0.42) + vec3(0.62, 0.68, 1.05) * cool + vec3(0.85, 0.34, 0.26) * rose);
  if (kind == 0.0) {
    // Tall pointed windows in pairs, most of them lit.
    vec2 cell = vec2(2.3, 3.5);
    float cols = max(1.0, floor(vF.z / cell.x));
    float cw = vF.z / cols;
    vec2 id = floor(vec2(vF.x / cw, vF.y / cell.y));
    vec2 q = vec2((fract(vF.x / cw) - 0.5) * cw, (fract(vF.y / cell.y) - 0.44) * cell.y);
    float half_ = 0.52;
    float top = 0.72;
    float arch = length(vec2(abs(q.x) + 0.42, max(q.y - top, 0.0))) - (half_ + 0.42);
    float d = max(max(abs(q.x) - half_, arch), -q.y - 1.05);
    float inside = 1.0 - smoothstep(-0.02, 0.03, d);
    float frame = (1.0 - smoothstep(0.1, 0.16, d)) * (1.0 - inside);
    float bars = max(smoothstep(0.07, 0.04, abs(q.x)), smoothstep(0.05, 0.02, abs(fract(q.y / 0.62) - 0.5) * 0.62));
    float who = h2(id + floor(vI.y * 91.0));
    float lit = step(0.26, who) * (0.55 + 0.75 * h1(who * 9.0));
    lit *= 1.0 - 0.12 * sin(uTime * (0.5 + who) + who * 30.0);
    vec3 glass = mix(vec3(0.02, 0.03, 0.07), vec3(1.25, 0.60, 0.20) * lit, step(0.05, lit));
    glass *= mix(0.55, 1.1, smoothstep(1.4, -1.0, q.y));
    col = mix(col, base * 1.7 * (0.35 + cool), frame * 0.7);
    col = mix(col, mix(glass, col * 0.35, bars * 0.85), inside);
    // What spills out onto the stone under each sill.
    col += vec3(0.30, 0.12, 0.035) * lit * exp(-max(d, 0.0) * 2.4) * (1.0 - inside) * 0.55;
  }
  if (kind == 3.0) {
    vec2 q = vF.xy / vF.zw * 2.0 - 1.0;
    float r = length(q);
    if (r > 1.0) discard;
    float t = atan(q.x, q.y);
    float tick = step(0.74, r) * step(r, 0.9) * smoothstep(0.2, 0.12, abs(fract(t / 0.5236 + 0.5) - 0.5));
    float ha = 5.5;
    vec2 h = vec2(sin(ha), cos(ha));
    vec2 m = vec2(sin(0.9), cos(0.9));
    float hands = max(smoothstep(0.08, 0.04, abs(q.x * h.y - q.y * h.x)) * step(0.0, dot(q, h)) * step(r, 0.5), smoothstep(0.06, 0.03, abs(q.x * m.y - q.y * m.x)) * step(0.0, dot(q, m)) * step(r, 0.72));
    col = mix(vec3(1.5, 0.98, 0.52), vec3(0.06, 0.03, 0.02), max(max(tick, hands), smoothstep(0.92, 0.95, r)));
  }
  if (kind == 6.0) {
    vec2 q = vec2(vF.x - vF.z * 0.5, vF.y);
    float w = vF.z * 0.5;
    float a = length(vec2(abs(q.x) + w * 0.6, max(q.y - vF.w * 0.5, 0.0))) - w * 1.6;
    if (a > 0.0) discard;
    col = vec3(1.5, 0.74, 0.26) * mix(0.95, 0.3, clamp(q.y / vF.w, 0.0, 1.0)) * (1.0 - 0.7 * smoothstep(-0.32, -0.18, a));
  }
  // Air: rose dusk between here and there, thickest along the ground.
  float air = 1.0 - exp(-max(vD - 22.0, 0.0) * 0.0165);
  float low = exp(-max(vP.y, 0.0) * 0.42) * (0.55 + 0.6 * cloud(vec2(vP.x * 0.012 + uTime * 0.003, vP.y * 0.05)));
  col = mix(col, vec3(0.17, 0.075, 0.15), clamp(air + low * 0.75, 0.0, 0.94));
  gl_FragColor = vec4(mix(uFog, col, uShow), 1.0);
}`;

/** Dark glass whose lit windows are lines of code, drawn as wire first, then filled. */
const CITY_FRAG = /* glsl */ `
varying vec4 vF;
varying vec3 vI;
varying vec3 vP;
varying vec3 vN;
varying float vD;
${COMMON}
void main() {
  float seed = vI.y;
  float s1 = h1(floor(seed * 10.0) + 1.0);
  float s2 = h1(floor(seed * 10.0) + 5.0);
  // Everything goes up as you arrive; after that about a third keep rebuilding.
  float cyc = fract(uTime * (0.018 + 0.02 * s1) + s2);
  float again = step(0.66, s1);
  float up = clamp(uShow * 2.2 - s2 * 0.9, 0.0, 1.0);
  float wire = min(up * 1.15, mix(1.2, smoothstep(0.0, 0.3, cyc) * 1.1 + step(0.94, cyc) * 0.0, again));
  float fill = min(up * up * 1.1, mix(1.2, smoothstep(0.16, 0.6, cyc) * 1.1, again));
  if (vI.z > wire) discard;
  float solid = step(vI.z, fill);
  vec2 e = min(vF.xy, vF.zw - vF.xy);
  float px = max(vD * 0.0015, 0.03);
  float edge = 1.0 - smoothstep(px, px * 2.6, min(e.x, e.y));
  vec2 g = abs(fract(vF.xy / vec2(1.25, 1.25) - 0.5) - 0.5) * 1.25;
  float mesh = 1.0 - smoothstep(px * 0.5, px * 1.7, min(g.x, g.y));
  vec3 line = mix(vec3(0.09, 0.62, 0.95), vec3(0.45, 0.92, 1.0), s1);
  vec3 col = line * (edge * 0.95 + mesh * 0.2 * (1.0 - solid)) * (vI.x > 0.5 ? 0.35 : 1.0);
  float see = max(edge, mesh * 0.6);
  if (solid < 0.5 && see < 0.06) discard;
  vec3 n = normalize(vN);
  float face = 0.6 + 0.4 * max(dot(n, normalize(vec3(-0.5, 0.2, 0.8))), 0.0);
  if (solid > 0.5) {
    vec3 glass = mix(vec3(0.004, 0.016, 0.036), vec3(0.012, 0.055, 0.1), vI.z) * face;
    col = glass + line * edge * (vI.x > 0.5 ? 0.18 : 0.5);
    if (vI.x < 0.5) {
      // Each floor is a line: an indent, then words of different lengths.
      float rowH = 0.62;
      float row = floor(vF.y / rowH);
      float block = floor(row / 7.0);
      float skip = step(0.82, h2(vec2(row, seed)));
      float indent = floor(h2(vec2(row, seed + 2.0)) * 4.0) * 0.55 * step(1.0, mod(row, 7.0));
      float x = vF.x - 0.4 - indent;
      float len = (vF.z - 0.8) * (0.3 + 0.7 * h2(vec2(row, seed + 4.0))) - indent;
      float word = floor(x / 0.95);
      float wl = 0.3 + 0.55 * h2(vec2(word, row + seed * 31.0));
      float wx = fract(x / 0.95) * 0.95;
      float on = step(0.0, x) * step(x, len) * step(wx, wl) * (1.0 - skip);
      float bar = smoothstep(0.16, 0.12, abs(fract(vF.y / rowH) - 0.5) * rowH);
      float pick = h2(vec2(word + 11.0, row + seed));
      vec3 ink = pick < 0.6 ? vec3(0.16, 0.66, 0.86) : pick < 0.8 ? vec3(0.75, 0.93, 1.0) : pick < 0.92 ? vec3(0.42, 0.36, 1.0) : vec3(1.0, 0.56, 0.2);
      // The line being typed: a bright cursor runs along a few of them.
      float typing = step(0.93, h2(vec2(row, floor(uTime * 0.25) + seed)));
      float cur = fract(uTime * 0.25) * len;
      on *= mix(1.0, step(x, cur), typing);
      col += ink * on * bar * face * (0.42 + 0.3 * h2(vec2(block, seed + 9.0)) + 0.5 * typing);
    }
  }
  // Where it is being drawn right now.
  col += vec3(0.5, 1.2, 1.5) * (exp(-abs(vI.z - fill) * 85.0) * step(fill, 1.0) + exp(-abs(vI.z - wire) * 85.0) * step(wire, 1.0) * see);
  float air = 1.0 - exp(-max(vD - 24.0, 0.0) * 0.017);
  float low = exp(-max(vP.y, 0.0) * 0.36);
  col = mix(col, vec3(0.012, 0.085, 0.145), clamp(air * 0.8 + low * 0.5, 0.0, 0.9));
  gl_FragColor = vec4(mix(uFog, col, min(1.0, uShow * 1.5)), 1.0);
}`;

/** The hall's fabric: balcony fronts with a strip of light, dark tiers, rigging. */
const HALL_FRAG = /* glsl */ `
varying vec4 vF;
varying vec3 vI;
varying vec3 vP;
varying vec3 vN;
varying float vD;
${COMMON}
void main() {
  float kind = floor(vI.x + 0.5);
  vec3 col = vec3(0.028, 0.009, 0.026) * (0.7 + 0.5 * max(normalize(vN).y, 0.0));
  if (kind == 0.0) {
    // A balcony front: colour runs round it in time.
    float strip = smoothstep(0.16, 0.08, abs(vF.y - vF.w * 0.74));
    float run = 0.5 + 0.5 * sin(vP.x * 0.24 - uTime * 1.6 + vI.y * 2.1);
    vec3 c = mix(vec3(1.0, 0.16, 0.42), vec3(1.0, 0.56, 0.30), run);
    col += c * strip * (0.22 + 0.42 * run) + c * 0.07 * smoothstep(0.0, vF.w, vF.y);
  }
  float air = 1.0 - exp(-max(vD - 20.0, 0.0) * 0.017);
  col = mix(col, vec3(0.10, 0.025, 0.07), clamp(air, 0.0, 0.85));
  gl_FragColor = vec4(mix(uFog, col, uShow), 1.0);
}`;

// ── places ─────────────────────────────────────────────────────────────────
function buildCampus() {
  const b = new Mason();
  const r = rng(1740);
  /** A crenellated tower with corner pinnacles. */
  const tower = (x: number, z: number, w: number, h: number, seed: number, spire = 0) => {
    b.place(x, z);
    b.box(0, 0, w, w, 0, h, WALL, seed);
    for (const [sx, sz] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
      b.box((sx * w) / 2, (sz * w) / 2, 0.95, 0.95, 0, h + 0.9, STONE, seed);
      b.spire((sx * w) / 2, (sz * w) / 2, 1.15, h + 0.9, 2.5, seed);
    }
    for (const y of [h * 0.36, h * 0.7, h - 0.3]) b.box(0, 0, w + 0.5, w + 0.5, y, 0.3, STONE, seed);
    const teeth = Math.max(3, Math.round(w / 1.3));
    for (let i = 0; i < teeth; i++) b.box(-w / 2 + ((i + 0.5) * w) / teeth, w / 2, (w / teeth) * 0.55, 0.4, h, 0.85, STONE, seed);
    if (spire) b.spire(0, 0, w * 0.86, h, spire, seed);
  };
  /** A long hall: buttresses, dormers and chimneys along a steep roof. */
  const hall = (x: number, z: number, w: number, d: number, h: number, seed: number, yaw = 0) => {
    b.place(x, z, yaw);
    b.box(0, 0, w, d, 0, h, WALL, seed);
    b.box(0, 0, w + 0.5, d + 0.5, h - 0.15, 0.35, STONE, seed);
    b.gable(0, 0, w + 0.4, d + 0.4, h + 0.2, d * 0.62, seed);
    const n = Math.round(w / 4.6);
    for (let i = 0; i <= n; i++) {
      const bx = -w / 2 + (i * w) / n;
      b.box(bx, d / 2 + 0.35, 0.7, 0.8, 0, h * 0.86, STONE, seed);
      b.spire(bx, d / 2 + 0.35, 0.8, h * 0.86, 1.3, seed);
      if (i < n && i % 2 === 0) {
        const dx = bx + w / n / 2;
        b.box(dx, d / 2 - 0.9, 1.9, 1.6, h, 2.1, WALL, seed + i);
        b.front(dx, d / 2 - 0.9, 2.2, 1.8, h + 2.1, 1.5, seed + i);
      }
      if (i % 3 === 1) b.box(bx, -d * 0.1, 0.8, 0.8, h + d * 0.35, d * 0.45, STONE, seed);
    }
  };
  hall(5, -36, 40, 8, 7.4, 2);
  hall(-26, -31, 20, 7, 6.6, 5, 0.42);
  hall(33, -30, 20, 7, 6.6, 7, -0.5);
  // The great tower, its clock, and the arch under it.
  tower(-9.5, -34, 7, 18.5, 11);
  b.quad([[-1.45, 13.7, 3.62], [1.45, 13.7, 3.62], [1.45, 16.6, 3.62], [-1.45, 16.6, 3.62]], 2.9, 2.9, CLOCK, 1, 0, 1);
  b.quad([[-1.9, 0, 3.6], [1.9, 0, 3.6], [1.9, 5.6, 3.6], [-1.9, 5.6, 3.6]], 3.8, 5.6, DOOR, 1, 0, 1);
  for (const [sx, kind] of [[-2.7, RED], [2.7, BLUE]] as const) b.quad([[sx - 0.55, 6.4, 4.15], [sx + 0.55, 6.4, 4.15], [sx + 0.55, 12.2, 4.15], [sx - 0.55, 12.2, 4.15]], 1.1, 5.8, kind, 1, 0, 1);
  tower(15, -40, 5, 14.5, 17, 8);
  tower(-23, -44, 5, 15.5, 23, 11);
  tower(29, -46, 6, 17, 29);
  // The rest of the town, a haze further.
  for (let i = 0; i < 22; i++) {
    const a = -1.05 + (i / 21) * 2.1 + (r() - 0.5) * 0.06;
    const R = 58 + r() * 14;
    const [x, z] = [Math.sin(a) * R, -Math.cos(a) * R];
    if (r() < 0.42) tower(x, z, 4 + r() * 2.5, 14 + r() * 9, 40 + i, r() < 0.65 ? 6 + r() * 7 : 0);
    else hall(x, z, 11 + r() * 7, 7, 8 + r() * 4, 40 + i, -a);
  }
  return b.build();
}

function buildCity() {
  const b = new Mason();
  const r = rng(2718);
  let seed = 1;
  const block = (x: number, z: number, w: number, d: number, h: number, yaw = 0) => {
    b.place(x, z, yaw);
    const s = seed++;
    // Set back as it rises, like the real thing.
    const tiers = h > 16 ? 3 : h > 10 ? 2 : 1;
    let y = 0;
    for (let i = 0; i < tiers; i++) {
      const k = 1 - i * 0.2;
      const th = i === tiers - 1 ? h - y : h * (i === 0 ? 0.55 : 0.27);
      b.box(0, 0, w * k, d * k, y, th, WALL, s, y / h, (y + th) / h);
      y += th;
    }
    if (h > 18) b.box(0, 0, 0.16, 0.16, h, h * 0.28, STONE, s, 1, 1);
  };
  // An avenue, off to the left of the middle, running to a bright vanishing point.
  const AX = -9;
  for (let i = 0; i < 9; i++) {
    const z = -21 - i * 6.4;
    for (const side of [-1, 1]) {
      const w = 4.2 + r() * 1.3;
      block(AX + side * (5.4 + w / 2 + r() * 0.6), z, w, 4.8, 7 + i * 1.1 + r() * 8);
      block(AX + side * (12.6 + w / 2 + r() * 2), z - 2 + r() * 3, w, 5, 9 + i * 1.3 + r() * 10);
    }
  }
  for (let i = 0; i < 34; i++) {
    const a = -1.0 + (i / 33) * 2.0;
    if (Math.abs(a + 0.15) < 0.09) continue;
    const R = 44 + r() * 32;
    block(Math.sin(a) * R, -Math.cos(a) * R, 4 + r() * 3, 4 + r() * 3, 11 + r() * 20, -a);
  }
  return b.build();
}

const HALL_TIERS = [
  { R: 31, y: 2.7, rows: 4 },
  { R: 41, y: 5.6, rows: 4 },
  { R: 52, y: 9.0, rows: 5 },
];
function buildHall() {
  const b = new Mason();
  const SEG = 30;
  const arc = (R0: number, y0: number, R1: number, y1: number, kind: number, seed: number, h: number) => {
    b.at.identity();
    for (let i = 0; i < SEG; i++) {
      const a0 = -1.15 + (i / SEG) * 2.3;
      const a1 = -1.15 + ((i + 1) / SEG) * 2.3;
      const p = (R: number, a: number, y: number): [number, number, number] => [Math.sin(a) * R, y, -Math.cos(a) * R];
      b.quad([p(R0, a0, y0), p(R0, a1, y0), p(R1, a1, y1), p(R1, a0, y1)], R0 * (a1 - a0), h, kind, seed, 0, 1);
    }
  };
  HALL_TIERS.forEach((t, i) => {
    arc(t.R - 0.6, t.y - 1.7, t.R - 0.6, t.y + 0.5, WALL, i, 2.2);
    arc(t.R - 0.6, t.y - 1.7, t.R + 9, t.y - 1.2, STONE, i, 9);
    for (let k = 0; k < t.rows; k++) arc(t.R + k * 1.5, t.y + k * 0.45, t.R + (k + 1) * 1.5, t.y + k * 0.45, STONE, i, 1.5);
  });
  // The rig overhead: two trusses, crossed-braced.
  for (const [z, y] of [[-19, 6.6], [-33, 10.4]] as const) {
    b.place(0, z);
    for (const [dy, dz] of [[0, 0], [1.1, 0], [0, -1.1], [1.1, -1.1]]) b.box(0, dz, 64, 0.14, y + dy, 0.14, STONE, 1);
    for (let i = 0; i < 44; i++) {
      const x = -32 + i * 1.46;
      b.quad([[x, y, 0], [x + 0.12, y, 0], [x + (i % 2 ? 1.5 : 1.5), y + 1.1, 0], [x + 1.38, y + 1.1, 0]], 0.1, 1.6, STONE, 1, 0, 1);
      if (i % 5 === 2) b.box(x, 0, 0.7, 0.7, y - 0.9, 0.8, STONE, 1);
    }
  }
  return b.build();
}

// ── things that glow, in one kind of quad ──────────────────────────────────
/** Soft round lights that face the lens: lamps, windows' halos, spot heads. */
const GLOW_VERT = /* glsl */ `
attribute vec4 aAt; // where, and how big
attribute vec4 aTint; // colour, and its phase
uniform float uTime;
varying vec2 vQ;
varying vec3 vC;
void main() {
  vQ = position.xy * 2.0;
  vC = aTint.rgb * (0.88 + 0.12 * sin(uTime * 1.7 + aTint.a * 40.0));
  vec4 mv = modelViewMatrix * vec4(aAt.xyz, 1.0);
  mv.xy += position.xy * aAt.w;
  gl_Position = projectionMatrix * mv;
}`;
const GLOW_FRAG = /* glsl */ `
uniform float uShow;
varying vec2 vQ;
varying vec3 vC;
void main() {
  float d = length(vQ);
  if (d > 1.0) discard;
  float a = pow(1.0 - d, 2.6) * 0.55 + smoothstep(0.13, 0.07, d) * 1.6;
  gl_FragColor = vec4(vC * a * uShow, 1.0);
}`;
type Light = { x: number; y: number; z: number; s: number; c: THREE.Color; p: number };
function glowGeometry(list: Light[]) {
  const q = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = q.index;
  g.setAttribute("position", q.attributes.position);
  g.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l) => [l.x, l.y, l.z, l.s])), 4));
  g.setAttribute("aTint", new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l) => [l.c.r, l.c.g, l.c.b, l.p])), 4));
  g.instanceCount = list.length;
  return g;
}

/** Banks of mist lying between the layers. */
const MIST_FRAG = /* glsl */ `
varying vec2 vU;
uniform vec3 uTint;
uniform float uSeed;
${COMMON}
void main() {
  float c = cloud(vec2(vU.x * 1.3 + uTime * 0.004 + uSeed, vU.y * 0.35 + uSeed));
  float shape = smoothstep(0.0, 0.12, vU.y) * (1.0 - smoothstep(0.15, 0.95, vU.y + (0.5 - c) * 0.9));
  shape *= smoothstep(0.0, 0.2, vU.x) * smoothstep(1.0, 0.8, vU.x);
  gl_FragColor = vec4(uTint, shape * (0.35 + 0.65 * c) * 0.62 * uShow);
}`;
const UV_VERT = "varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";

// ── the avenue's floor ─────────────────────────────────────────────────────
const STREET_FRAG = /* glsl */ `
varying vec2 vU;
${COMMON}
void main() {
  // vU in metres: across the avenue, and away down it.
  vec2 g = abs(fract(vU / 1.6 - 0.5) - 0.5) * 1.6;
  float w = 0.02 + vU.y * 0.0013;
  float grid = (1.0 - smoothstep(w, w * 2.4, min(g.x, g.y))) * exp(-vU.y * 0.03);
  float lane = floor(vU.x / 1.6);
  float dir = h1(lane) < 0.5 ? -1.0 : 1.0;
  float run = fract(vU.y / 26.0 * dir + uTime * (0.12 + 0.12 * h1(lane + 4.0)) + h1(lane + 9.0));
  float pulse = smoothstep(0.86, 1.0, run) * smoothstep(0.16, 0.05, abs(fract(vU.x / 1.6) - 0.5) * 1.6);
  vec3 tint = h1(lane + 2.0) < 0.75 ? vec3(0.25, 0.95, 1.25) : vec3(1.3, 0.62, 0.22);
  float edge = smoothstep(40.0, 24.0, abs(vU.x)) * smoothstep(0.0, 9.0, vU.y);
  gl_FragColor = vec4((vec3(0.04, 0.36, 0.55) * grid * 0.8 + tint * pulse * 1.2) * edge * uShow, 1.0);
}`;

// ── the crowd ──────────────────────────────────────────────────────────────
const CROWD_VERT = /* glsl */ `
attribute vec4 aAt; // where they stand; a, their phase
attribute float aRow;
uniform float uTime;
varying vec2 vQ;
varying float vSeed;
varying float vDist;
varying float vWave;
void main() {
  vQ = vec2(position.x * 2.0, position.y + 0.5);
  vSeed = aAt.w;
  vec3 at = aAt.xyz;
  // On the beat, not quite together.
  at.y += 0.09 * abs(sin(uTime * 2.3 + aAt.w * 1.7));
  vWave = 0.5 + 0.5 * sin(at.x * 0.13 - uTime * 0.85 + aRow * 0.25);
  vec4 mv = modelViewMatrix * vec4(at, 1.0);
  mv.xy += vec2(position.x * 1.5, (position.y + 0.5) * 2.1) * 0.86;
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const CROWD_FRAG = /* glsl */ `
uniform vec3 uFog;
uniform float uShow;
varying vec2 vQ;
varying float vSeed;
varying float vDist;
varying float vWave;
void main() {
  vec2 q = vec2(vQ.x * 0.75, vQ.y * 2.1);
  float head = length((q - vec2(0.0, 1.42)) * vec2(1.12, 0.95)) - 0.2;
  float body = length((q - vec2(0.0, 0.62)) * vec2(1.0, 0.74)) - 0.44;
  float up = step(0.45, fract(vSeed * 7.31));
  vec2 ap = q - vec2(0.36, 0.95);
  vec2 ad = vec2(0.10, 0.75);
  float arm = up > 0.5 ? length(ap - ad * clamp(dot(ap, ad) / dot(ad, ad), 0.0, 1.0)) - 0.075 : 1.0;
  float d = min(min(head, body), arm);
  if (d > 0.0) discard;
  // Black against the light, with the stage's glow along the top of them.
  // Lit from the stage's side and above only: a crescent on the hair and shoulders.
  vec2 hn = (q - vec2(0.0, 1.42)) / 0.2;
  float crown = head < 0.0 ? smoothstep(0.55, 1.0, dot(hn, vec2(0.35, 0.94))) : 0.0;
  float shoulder = head >= 0.0 && body < 0.0 ? smoothstep(-0.06, 0.0, body) * smoothstep(0.85, 1.1, q.y) * 0.6 : 0.0;
  float rim = crown + shoulder + (arm < 0.0 && head >= 0.0 ? 0.25 : 0.0);
  vec3 col = vec3(0.012, 0.004, 0.014) + mix(vec3(0.75, 0.2, 0.34), vec3(0.9, 0.5, 0.32), vWave) * rim * 0.3;
  col = mix(col, vec3(0.10, 0.025, 0.07), clamp((1.0 - exp(-max(vDist - 16.0, 0.0) * 0.02)), 0.0, 0.8));
  gl_FragColor = vec4(mix(uFog, col, uShow), 1.0);
}`;
/** Their light sticks: held up, swaying together, colour washing across the hall. */
const STICK_VERT = /* glsl */ `
attribute vec4 aAt;
attribute float aRow;
uniform float uTime;
varying vec2 vQ;
varying vec3 vC;
void main() {
  vQ = position.xy * 2.0;
  float ph = aAt.w;
  float sway = sin(uTime * 1.55 + aAt.x * 0.05 + sin(ph) * 0.35);
  float wave = 0.5 + 0.5 * sin(aAt.x * 0.13 - uTime * 0.85 + aRow * 0.25);
  float odd = fract(ph * 3.17);
  vC = mix(vec3(1.0, 0.17, 0.46), vec3(1.0, 0.60, 0.33), wave);
  vC = odd > 0.86 ? vec3(0.95, 0.9, 1.0) : odd > 0.74 ? vec3(0.52, 0.32, 1.0) : vC;
  vC *= 0.75 + 0.5 * wave;
  vec3 at = aAt.xyz + vec3(0.54, 1.95 + 0.09 * abs(sin(uTime * 2.3 + ph * 1.7)), 0.0);
  float lean = sway * 0.42;
  vec4 mv = modelViewMatrix * vec4(at, 1.0);
  // Softer with distance, so the far tiers glitter behind the title instead of fighting it.
  vC *= mix(0.42, 1.0, exp(-max(-mv.z - 16.0, 0.0) * 0.07));
  vec2 p = vec2(position.x * 0.5, position.y * 0.92);
  mv.xy += vec2(p.x * cos(lean) - p.y * sin(lean), p.x * sin(lean) + p.y * cos(lean)) + vec2(-sin(lean) * 0.75, 0.0);
  gl_Position = projectionMatrix * mv;
}`;
const STICK_FRAG = /* glsl */ `
uniform float uShow;
varying vec2 vQ;
varying vec3 vC;
void main() {
  vec2 q = vec2(vQ.x * 0.31, vQ.y * 0.575);
  float d = length(vec2(q.x, max(abs(q.y) - 0.27, 0.0)));
  float core = smoothstep(0.075, 0.035, d);
  float halo = exp(-d * 13.0) * smoothstep(0.31, 0.2, d);
  gl_FragColor = vec4((mix(vC, vec3(1.0), 0.25) * core * 0.6 + vC * halo * 0.3) * uShow, 1.0);
}`;
/** A beam from the rig: a long soft wedge, sweeping. */
const BEAM_VERT = /* glsl */ `
attribute vec4 aAt; // the lamp; a, its phase
attribute vec4 aTint; // colour; a, its reach
uniform float uTime;
varying vec2 vQ;
varying vec3 vC;
void main() {
  float t = position.y + 0.5;
  float ph = aAt.w;
  float pan = sin(uTime * 0.42 + ph * 1.9) * 0.55 + sin(ph * 5.0) * 0.18;
  vec3 dir = normalize(vec3(sin(pan), -0.42 - 0.24 * sin(uTime * 0.31 + ph), 0.55 + 0.3 * cos(ph * 3.0)));
  vec3 at = (modelViewMatrix * vec4(aAt.xyz, 1.0)).xyz;
  vec3 end = (modelViewMatrix * vec4(aAt.xyz + dir * aTint.a, 1.0)).xyz;
  vec3 p = mix(at, end, t);
  vec2 along = normalize(end.xy - at.xy + vec2(1e-4, 0.0));
  p.xy += vec2(-along.y, along.x) * position.x * mix(0.22, 4.2, t);
  vQ = vec2(position.x * 2.0, t);
  vC = aTint.rgb;
  gl_Position = projectionMatrix * vec4(p, 1.0);
}
`.replace("projectionMatrix * vec4(p, 1.0)", "projectionMatrix * vec4(p.xy, min(p.z, -0.2), 1.0)");
const BEAM_FRAG = /* glsl */ `
varying vec2 vQ;
varying vec3 vC;
${COMMON}
void main() {
  float x = 1.0 - abs(vQ.x);
  float dust = 0.6 + 0.8 * cloud(vec2(vQ.x * 0.12 + uTime * 0.01, vQ.y * 0.5 - uTime * 0.02));
  float a = x * x * (1.0 - vQ.y) * (1.0 - vQ.y) * smoothstep(0.0, 0.015, vQ.y) * dust;
  gl_FragColor = vec4(vC * a * 0.62 * uShow, 1.0);
}`;

export interface World {
  kind: WorldKind;
  group: THREE.Group;
  set(show: number, time: number, fog: THREE.Color): void;
  dispose(): void;
}

export function makeWorld(kind: WorldKind, noise: THREE.Texture, lite: boolean): World {
  const group = new THREE.Group();
  // The built places stand at a size and a distance that show their rooflines, with sky above.
  const place = new THREE.Group();
  if (kind !== "hall") {
    place.scale.setScalar(kind === "campus" ? 0.6 : 0.55);
    place.position.z = kind === "campus" ? -15 : -12;
  }
  group.add(place);
  const shared = { uTime: { value: 0 }, uShow: { value: 0 }, uFog: { value: new THREE.Color() }, uNoise: { value: noise } };
  const trash: { dispose(): void }[] = [];
  const mesh = (g: THREE.BufferGeometry, m: THREE.ShaderMaterialParameters, order = 0, uniforms: Record<string, { value: unknown }> = {}) => {
    const mat = new THREE.ShaderMaterial({ toneMapped: false, ...m, uniforms: { ...shared, ...uniforms } });
    const o = new THREE.Mesh(g, mat);
    o.renderOrder = order;
    o.frustumCulled = false;
    trash.push(g, mat);
    (order === 5 ? group : place).add(o);
    return o;
  };
  const glow = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const;
  const r = rng(kind.length * 977);
  // Drawn after everything solid, so only the sky that shows is painted.
  mesh(skyGeometry(), { vertexShader: SKY_VERT, fragmentShader: skyFrag(kind), side: THREE.DoubleSide, depthWrite: false }, 5);

  const mist = (z: number, y: number, w: number, h: number, tint: string, seed: number) => {
    const g = new THREE.PlaneGeometry(w, h);
    g.translate(0, y + h / 2, z);
    mesh(g, { vertexShader: UV_VERT, fragmentShader: MIST_FRAG, transparent: true, depthWrite: false }, 1, { uTint: { value: new THREE.Color(tint) }, uSeed: { value: seed } });
  };
  const lamps: Light[] = [];

  if (kind === "campus") {
    mesh(buildCampus(), { vertexShader: BUILT_VERT, fragmentShader: CAMPUS_FRAG });
    // Lamps up the walk to the tower, and along the front of the halls.
    const warm = new THREE.Color(1.5, 0.74, 0.28);
    const posts = new Mason();
    const lamp = (x: number, z: number, h: number) => {
      posts.place(x, z);
      posts.box(0, 0, 0.13, 0.13, 0, h, STONE, 1);
      posts.box(0, 0, 0.44, 0.44, h, 0.12, STONE, 1);
      lamps.push({ x, y: h + 0.35, z, s: 2, c: warm, p: r() });
    };
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const z = -13 - t * 15;
      for (const s of [-1, 1]) lamp(-3.2 - t * 6 + s * (3 - t * 0.5), z, 3.4);
    }
    for (let i = 0; i < 8; i++) lamp(-32 + i * 9.4 + (i > 2 ? 2 : 0), -26.5 - 2 * Math.cos(i), 3.2);
    mesh(posts.build(), { vertexShader: BUILT_VERT, fragmentShader: CAMPUS_FRAG });
    mist(-27, -0.4, 110, 5.5, "#4a2440", 0.2);
    mist(-49, -0.4, 150, 12, "#5a2a45", 0.6);
  } else if (kind === "city") {
    mesh(buildCity(), { vertexShader: BUILT_VERT, fragmentShader: CITY_FRAG });
    const street = new THREE.PlaneGeometry(80, 78, 1, 1);
    const uv = street.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - 0.5) * 80, uv.getY(i) * 78);
    street.rotateX(-Math.PI / 2);
    street.translate(-9, 0.06, -10 - 39);
    mesh(street, { vertexShader: UV_VERT, fragmentShader: STREET_FRAG, ...glow }, 1);
    mist(-31, -0.3, 120, 6, "#0c4a66", 0.4);
    mist(-56, -0.3, 160, 13, "#0f5a7c", 0.8);
  } else {
    mesh(buildHall(), { vertexShader: BUILT_VERT, fragmentShader: HALL_FRAG, side: THREE.DoubleSide });
    const at: number[] = [];
    const row: number[] = [];
    const add = (R: number, a: number, y: number, k: number) => {
      at.push(Math.sin(a) * R, y, -Math.cos(a) * R, r() * 60);
      row.push(k);
    };
    const step = lite ? 2 : 1;
    let k = 0;
    // Back to front, so the near ones stand over the far.
    for (let t = HALL_TIERS.length - 1; t >= 0; t--)
      for (let i = HALL_TIERS[t].rows - 1; i >= 0; i--, k++) {
        const R = HALL_TIERS[t].R + i * 1.5 + 0.6;
        const n = Math.floor((R * 2.2) / (1.25 * step));
        for (let j = 0; j < n; j++) if (r() < 0.9) add(R, -1.1 + (2.2 * (j + r() * 0.6)) / n, HALL_TIERS[t].y + i * 0.45, k);
      }
    for (let R = 29; R > 8.5; R -= 1.5, k++) {
      const n = Math.floor((R * 2.2) / (1.3 * step));
      for (let j = 0; j < n; j++) if (r() < 0.9) add(R + r() * 0.7, -1.1 + (2.2 * (j + r() * 0.7)) / n, -1.15 + (R - 8.5) * 0.055 + r() * 0.25, k);
    }
    const q = new THREE.PlaneGeometry(1, 1);
    const crowd = (keep: (i: number) => boolean) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = q.index;
      g.setAttribute("position", q.attributes.position);
      const a: number[] = [];
      const b: number[] = [];
      row.forEach((v, i) => {
        if (!keep(i)) return;
        a.push(at[i * 4], at[i * 4 + 1], at[i * 4 + 2], at[i * 4 + 3]);
        b.push(v);
      });
      g.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(a), 4));
      g.setAttribute("aRow", new THREE.InstancedBufferAttribute(new Float32Array(b), 1));
      g.instanceCount = b.length;
      return g;
    };
    mesh(crowd(() => true), { vertexShader: CROWD_VERT, fragmentShader: CROWD_FRAG });
    // Those with an arm up have a light in it (the same test as the crowd's shader).
    mesh(crowd((i) => (at[i * 4 + 3] * 7.31) % 1 >= 0.45), { vertexShader: STICK_VERT, fragmentShader: STICK_FRAG, ...glow }, 1);
    const beams = new THREE.InstancedBufferGeometry();
    beams.index = q.index;
    beams.setAttribute("position", q.attributes.position);
    const bAt: number[] = [];
    const bTint: number[] = [];
    const inks = [new THREE.Color(1.0, 0.24, 0.5), new THREE.Color(1.0, 0.62, 0.4), new THREE.Color(0.52, 0.32, 1.0), new THREE.Color(1.0, 0.86, 0.78)];
    for (const [z, y, n] of [[-19, 5.8, 8], [-33, 9.6, 10]] as const)
      for (let i = 0; i < n; i++) {
        const x = -27 + (54 * i) / (n - 1);
        const c = inks[(i + n) % inks.length];
        bAt.push(x, y, z, i * 1.37 + n);
        bTint.push(c.r, c.g, c.b, 26);
        lamps.push({ x, y, z, s: 2.2, c: c.clone().multiplyScalar(1.1), p: r() });
      }
    beams.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(bAt), 4));
    beams.setAttribute("aTint", new THREE.InstancedBufferAttribute(new Float32Array(bTint), 4));
    beams.instanceCount = bAt.length / 4;
    mesh(beams, { vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, side: THREE.DoubleSide, ...glow }, 2);
    trash.push(q);
  }
  if (lamps.length) mesh(glowGeometry(lamps), { vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG, ...glow }, 2);

  return {
    kind,
    group,
    set(show, time, fog) {
      group.visible = show > 0.002;
      shared.uShow.value = show;
      shared.uTime.value = time;
      shared.uFog.value.copy(fog);
    },
    dispose: () => trash.forEach((t) => t.dispose()),
  };
}

export { noiseTexture as worldNoise };
