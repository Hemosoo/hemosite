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
import { buildHall } from "./worldHall";
import { BLUE, BUILT_VERT, CLOCK, COMMON, DOOR, GLOW_FRAG, GLOW_VERT, glowGeometry, GLOWS, type Light, Mason, MIST_FRAG, RED, type Site, STONE, UV_VERT, WALL } from "./worldKit";
import { buildCards, buildCourt, buildDepot, buildHeights, SKIES_B } from "./worldPlaces";

export type WorldKind = "campus" | "city" | "hall" | "depot" | "court" | "cards" | "heights";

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
    vec3 col = mix(vec3(0.17, 0.095, 0.075), vec3(0.052, 0.062, 0.105), smoothstep(-0.01, 0.13, y));
    col = mix(col, vec3(0.012, 0.018, 0.045), smoothstep(0.1, 0.46, y));
    col += vec3(0.30, 0.125, 0.045) * exp(-pow2((a + 0.34) / 0.3)) * exp(-max(y, 0.0) * 13.0);
    float c = cloud(vec2(a * 0.42 + uTime * 0.0012, y * 2.9 + a * 0.2));
    float bank = smoothstep(0.46, 0.7, c) * smoothstep(0.02, 0.12, y);
    col = mix(col, vec3(0.040, 0.042, 0.062) + vec3(0.11, 0.045, 0.02) * exp(-max(y, 0.0) * 9.0), bank * 0.75);
    col += stars(vec2(a, y)) * smoothstep(0.24, 0.5, y) * (1.0 - bank) * 0.45;`,
  // Behind the code city: a cold glow off the streets, rain of light above.
  city: /* glsl */ `
    vec3 col = mix(vec3(0.050, 0.078, 0.098), vec3(0.013, 0.027, 0.050), smoothstep(-0.01, 0.17, y));
    col = mix(col, vec3(0.004, 0.009, 0.022), smoothstep(0.14, 0.5, y));
    col += vec3(0.13, 0.115, 0.085) * exp(-pow2((a + 0.2) / 0.3)) * exp(-max(y, 0.0) * 11.0);
    float c = cloud(vec2(a * 0.5 - uTime * 0.0016, y * 2.6));
    col += vec3(0.030, 0.038, 0.044) * smoothstep(0.42, 0.75, c) * (1.0 - smoothstep(0.2, 0.55, y));`,
  ...SKIES_B,
  // The hall: no sky at all, just haze that the lights have got into.
  hall: /* glsl */ `
    float c = cloud(vec2(a * 0.8 + uTime * 0.006, y * 1.6 - uTime * 0.003));
    vec3 col = mix(vec3(0.05, 0.014, 0.027), vec3(0.010, 0.004, 0.010), smoothstep(0.0, 0.34, y)) * (0.5 + c);
    col += vec3(0.20, 0.095, 0.085) * exp(-pow2((a - 0.11) / 0.3)) * exp(-pow2((y - 0.12) / 0.13)) * (0.3 + c);`,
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
  if (kind == 4.0) base = vec3(0.34, 0.03, 0.045);
  if (kind == 5.0) base = vec3(0.04, 0.07, 0.24);
  vec3 col = base * (vec3(0.20, 0.215, 0.27) + vec3(0.86, 0.92, 1.08) * cool + vec3(0.36, 0.19, 0.12) * rose);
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
    // Lit a few rooms together, whole stretches dark, no two lamps alike.
    float wing = h2(vec2(floor((id.x + id.y * 2.0) / 3.0), id.y + floor(vI.y * 17.0)));
    float lit = step(0.5, wing) * step(0.3, who) * (0.3 + 0.95 * pow(h1(who * 9.0), 1.6));
    lit += step(0.965, who) * 0.35;
    lit *= 1.0 - 0.12 * sin(uTime * (0.1 + 0.2 * who) + who * 30.0) * step(0.8, who);
    vec3 glass = mix(vec3(0.02, 0.03, 0.07), mix(vec3(1.05, 0.52, 0.20), vec3(0.95, 0.74, 0.46), h1(who * 5.0)) * lit, step(0.05, lit));
    glass *= mix(0.55, 1.1, smoothstep(1.4, -1.0, q.y));
    col = mix(col, base * 1.7 * (0.35 + cool), frame * 0.7);
    col = mix(col, mix(glass, col * 0.35, bars * 0.85), inside);
    // What spills out onto the stone under each sill.
    col += vec3(0.20, 0.10, 0.04) * lit * exp(-max(d, 0.0) * 2.4) * (1.0 - inside) * 0.55;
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
    col = mix(vec3(1.0, 0.78, 0.5), vec3(0.06, 0.03, 0.02), max(max(tick, hands), smoothstep(0.92, 0.95, r)));
  }
  if (kind == 6.0) {
    vec2 q = vec2(vF.x - vF.z * 0.5, vF.y);
    float w = vF.z * 0.5;
    float a = length(vec2(abs(q.x) + w * 0.6, max(q.y - vF.w * 0.5, 0.0))) - w * 1.6;
    if (a > 0.0) discard;
    col = vec3(0.85, 0.46, 0.18) * mix(0.95, 0.3, clamp(q.y / vF.w, 0.0, 1.0)) * (1.0 - 0.7 * smoothstep(-0.32, -0.18, a));
  }
  // Air: rose dusk between here and there, thickest along the ground.
  float air = 1.0 - exp(-max(vD - 22.0, 0.0) * 0.0165);
  float low = exp(-max(vP.y, 0.0) * 0.42) * (0.55 + 0.6 * texture2D(uNoise, vec2(vP.x * 0.02 + uTime * 0.003, vP.y * 0.08)).r);
  col = mix(col, vec3(0.072, 0.070, 0.092), clamp(air + low * 0.75, 0.0, 0.94));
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
  float again = step(0.88, s1);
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
  vec3 line = mix(vec3(0.16, 0.46, 0.60), vec3(0.42, 0.66, 0.74), s1);
  vec3 col = line * (edge * 0.6 + mesh * 0.2 * (1.0 - solid)) * (vI.x > 0.5 ? 0.35 : 1.0);
  float see = max(edge, mesh * 0.6);
  if (solid < 0.5 && see < 0.06) discard;
  vec3 n = normalize(vN);
  float face = 0.6 + 0.4 * max(dot(n, normalize(vec3(-0.5, 0.2, 0.8))), 0.0);
  if (solid > 0.5) {
    vec3 glass = mix(vec3(0.010, 0.014, 0.020), vec3(0.022, 0.033, 0.045), vI.z) * face * (0.6 + 0.7 * s2);
    col = glass + line * edge * (vI.x > 0.5 ? 0.05 : 0.04 + 0.4 * again);
    if (vI.x < 0.5) {
      // Each floor is a line: an indent, then words of different lengths.
      float rowH = 0.62;
      float row = floor(vF.y / rowH);
      float block = floor(row / 7.0);
      // Some floors have gone home; some buildings nearly all have.
      float skip = step(0.74 - 0.45 * s2, h2(vec2(floor(row / 2.0), seed))) + step(0.8, h2(vec2(row, seed + 1.0)));
      skip = min(skip, 1.0);
      float indent = floor(h2(vec2(row, seed + 2.0)) * 4.0) * 0.55 * step(1.0, mod(row, 7.0));
      float x = vF.x - 0.4 - indent;
      float len = (vF.z - 0.8) * (0.3 + 0.7 * h2(vec2(row, seed + 4.0))) - indent;
      float word = floor(x / 0.95);
      float wl = 0.3 + 0.55 * h2(vec2(word, row + seed * 31.0));
      float wx = fract(x / 0.95) * 0.95;
      float on = step(0.0, x) * step(x, len) * step(wx, wl) * (1.0 - skip);
      float bar = smoothstep(0.16, 0.12, abs(fract(vF.y / rowH) - 0.5) * rowH);
      float pick = h2(vec2(word + 11.0, row + seed));
      vec3 ink = pick < 0.62 ? vec3(0.74, 0.66, 0.50) : pick < 0.88 ? vec3(0.50, 0.68, 0.74) : vec3(0.88, 0.50, 0.24);
      // The line being typed: a bright cursor runs along a few of them.
      float typing = step(0.975, h2(vec2(row, floor(uTime * 0.25) + seed)));
      float cur = fract(uTime * 0.25) * len;
      on *= mix(1.0, step(x, cur), typing);
      col += ink * on * bar * face * (0.16 + 0.95 * pow(h2(vec2(block + pick * 3.0, seed + 9.0)), 2.0) + 0.35 * typing);
    }
  }
  // Where it is being drawn right now.
  col += vec3(0.45, 0.8, 0.9) * again * (exp(-abs(vI.z - fill) * 85.0) * step(fill, 1.0) + exp(-abs(vI.z - wire) * 85.0) * step(wire, 1.0) * see);
  float air = 1.0 - exp(-max(vD - 24.0, 0.0) * 0.017);
  float low = exp(-max(vP.y, 0.0) * 0.36);
  col = mix(col, vec3(0.028, 0.044, 0.058), clamp(air * 0.8 + low * 0.5, 0.0, 0.9));
  gl_FragColor = vec4(mix(uFog, col, min(1.0, uShow * 1.5)), 1.0);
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
    const a = -1.0 + (i / 33) * 2.0 + (r() - 0.5) * 0.09;
    if (Math.abs(a + 0.15) < 0.09) continue;
    const R = 44 + r() * 32;
    block(Math.sin(a) * R, -Math.cos(a) * R, 4 + r() * 3, 4 + r() * 3, 11 + r() * 20, -a);
  }
  return b.build();
}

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
  vec3 tint = h1(lane + 2.0) < 0.75 ? vec3(0.8, 0.78, 0.7) : vec3(0.9, 0.24, 0.12);
  float edge = smoothstep(40.0, 24.0, abs(vU.x)) * smoothstep(0.0, 9.0, vU.y);
  gl_FragColor = vec4((vec3(0.05, 0.10, 0.12) * grid * 0.35 + tint * pulse * 0.4 * step(0.7, h1(lane + 5.0))) * edge * uShow, 1.0);
}`;

/** Each place's size, and how far back it stands. */
const PLACED: Record<Exclude<WorldKind, "hall">, [number, number]> = {
  campus: [0.6, -15],
  city: [0.55, -12],
  depot: [0.6, -12],
  court: [0.5, -14],
  cards: [1, 0],
  heights: [1, 0],
};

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
    const [size, back] = PLACED[kind];
    place.scale.setScalar(size);
    place.position.z = back;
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
  const glow = GLOWS;
  const r = rng(kind.length * 977);
  // Drawn after everything solid, so only the sky that shows is painted.
  mesh(skyGeometry(), { vertexShader: SKY_VERT, fragmentShader: skyFrag(kind), side: THREE.DoubleSide, depthWrite: false }, 5);

  const mist = (z: number, y: number, w: number, h: number, tint: string, seed: number) => {
    const g = new THREE.PlaneGeometry(w, h);
    g.translate(0, y + h / 2, z);
    mesh(g, { vertexShader: UV_VERT, fragmentShader: MIST_FRAG, transparent: true, depthWrite: false }, 1, { uTint: { value: new THREE.Color(tint) }, uSeed: { value: seed } });
  };
  const lamps: Light[] = [];
  const site: Site = { mesh, mist, lamps, r, lite };

  if (kind === "campus") {
    mesh(buildCampus(), { vertexShader: BUILT_VERT, fragmentShader: CAMPUS_FRAG });
    // Lamps up the walk to the tower, and along the front of the halls.
    const warm = new THREE.Color(1.05, 0.6, 0.28);
    const posts = new Mason();
    const lamp = (x: number, z: number, h: number) => {
      posts.place(x, z);
      posts.box(0, 0, 0.13, 0.13, 0, h, STONE, 1);
      posts.box(0, 0, 0.44, 0.44, h, 0.12, STONE, 1);
      lamps.push({ x, y: h + 0.35, z, s: 1.5, c: warm, p: r() });
    };
    for (const [x, z] of [[-6.6, -14.5], [-3.4, -20], [-10.2, -23.5], [-6.3, -28.5], [-24, -25.5], [11.5, -28], [19, -27]]) lamp(x, z, 3.3);
    mesh(posts.build(), { vertexShader: BUILT_VERT, fragmentShader: CAMPUS_FRAG });
    mist(-27, -0.4, 110, 5.5, "#2a2a38", 0.2);
    mist(-49, -0.4, 150, 12, "#34303c", 0.6);
  } else if (kind === "city") {
    mesh(buildCity(), { vertexShader: BUILT_VERT, fragmentShader: CITY_FRAG });
    const street = new THREE.PlaneGeometry(80, 78, 1, 1);
    const uv = street.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - 0.5) * 80, uv.getY(i) * 78);
    street.rotateX(-Math.PI / 2);
    street.translate(-9, 0.06, -10 - 39);
    mesh(street, { vertexShader: UV_VERT, fragmentShader: STREET_FRAG, ...glow }, 1);
    mist(-31, -0.3, 120, 6, "#16262e", 0.4);
    mist(-56, -0.3, 160, 13, "#1b2f38", 0.8);
  } else if (kind === "depot") buildDepot(site);
  else if (kind === "court") buildCourt(site);
  else if (kind === "cards") buildCards(site);
  else if (kind === "heights") buildHeights(site);
  else buildHall(site);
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

