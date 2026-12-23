/**
 * The anime layer for the chase: everything that makes a strike read as
 * a fight scene rather than a diagram. Cel fire for the slash arcs and the
 * final blast, a painted night sky with an ember horizon, radial focus lines,
 * outlined cel smoke, and the low-poly rocks that hang in the air and fly off
 * every impact.
 *
 * Every shader takes its "time" from the scroll position, never the clock, so
 * a still page draws nothing and scrolling back plays it all in reverse.
 */
import * as THREE from "three";
import { INK } from "./palette";

// ── shared GLSL ────────────────────────────────────────────────────────────
const NOISE = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0; float a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}`;

/**
 * The four inks of blue fire, hottest first, as HDR colours: white-hot core,
 * cyan, electric blue, and a deep indigo rim. The bloom pass picks up
 * anything over its threshold, so the core and cyan glow and the rim stays a
 * hard line.
 */
const INKS = `
uniform vec3 uInk0;
uniform vec3 uInk1;
uniform vec3 uInk2;
uniform vec3 uInk3;
vec3 fireInk(float d) {
  // d: 0 at the hottest edge, 1 at the coolest. The inks follow the sword (see palette.ts).
  if (d < 0.2) return uInk0;
  if (d < 0.42) return uInk1;
  if (d < 0.7) return uInk2;
  return uInk3;
}`;
export { NOISE, INKS };

// ── the slash arc ──────────────────────────────────────────────────────────
export const ARC_VERT = `
attribute float aAng;
attribute float aRad;
varying float vAng;
varying float vRad;
void main() {
  vAng = aAng;
  vRad = aRad;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

/**
 * A crescent of cel fire swept by the blade. Hard bands (white core on the
 * outer edge, then yellow, orange and a red rim), all wobbled by noise; flame
 * licks tear off the inner edge, and as it dies it burns away in patches.
 */
export const ARC_FRAG = `
uniform float uHead;
uniform float uTail;
uniform float uFade;
uniform float uTime;
varying float vAng;
varying float vRad;
${NOISE}
${INKS}
void main() {
  if (vAng > uHead || vAng < uTail) discard;
  float t = (vAng - uTail) / max(0.0001, uHead - uTail);
  // Thick near the blade, a thread at the tail.
  float w = mix(0.08, 1.0, pow(max(t, 0.0), 0.6));
  float n = fbm(vec2(vAng * 7.0 - uTime * 3.0, vRad * 2.5 + uTime * 1.3));
  float lick = fbm(vec2(vAng * 22.0 + uTime * 5.0, vRad * 4.0));
  float d = (1.0 - vRad) / w + (n - 0.5) * 0.55;
  // Flame licks: a ragged inner edge.
  float edge = 1.0 + (lick - 0.45) * 1.1;
  if (d > edge) discard;
  // Burn away from the tail as it dies.
  float burn = fbm(vec2(vAng * 5.0, vRad * 6.0) + 3.0);
  if (burn < (1.0 - uFade) * 1.15 - t * 0.25) discard;
  vec3 col = fireInk(clamp(d / edge, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}`;

export function arcMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: ARC_VERT,
    fragmentShader: ARC_FRAG,
    uniforms: { uHead: { value: 0 }, uTail: { value: 0 }, uFade: { value: 1 }, uTime: { value: 0 }, ...INK },
    side: THREE.DoubleSide,
    depthWrite: false,
    transparent: true,
  });
}

// ── the slash streak ───────────────────────────────────────────────────────
/**
 * The cut itself, in fire: a long blade of flame laid along the cut line and
 * far past both edges of the card. White-hot down the middle, banded out to a
 * red rim, tapered to points, ragged with flame, burning away as it dies.
 * vAng runs 0..1 along it (the direction of the blade), vRad 0..1 across.
 */
export const STREAK_FRAG = `
uniform float uHead;
uniform float uFade;
uniform float uTime;
varying float vAng;
varying float vRad;
${NOISE}
${INKS}
void main() {
  if (vAng > uHead) discard;
  // Tapered to a point at both ends, fullest just behind the head.
  float body = smoothstep(0.0, 0.35, vAng) * smoothstep(uHead, uHead - 0.12, vAng);
  float w = 0.06 + 0.94 * body;
  float n = fbm(vec2(vAng * 9.0 - uTime * 3.5, vRad * 3.0 + uTime));
  float lick = fbm(vec2(vAng * 30.0 + uTime * 6.0, vRad * 5.0));
  float d = abs(vRad - 0.5) * 2.0 / w + (n - 0.5) * 0.5;
  float edge = 1.0 + (lick - 0.45) * 1.2;
  if (d > edge) discard;
  float burn = fbm(vec2(vAng * 6.0, vRad * 4.0) + 7.0);
  if (burn < (1.0 - uFade) * 1.15) discard;
  gl_FragColor = vec4(fireInk(clamp(d / edge, 0.0, 1.0)), 1.0);
}`;

export function streakMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: ARC_VERT,
    fragmentShader: STREAK_FRAG,
    uniforms: { uHead: { value: 0 }, uFade: { value: 1 }, uTime: { value: 0 }, ...INK },
    side: THREE.DoubleSide,
    depthWrite: false,
    transparent: true,
  });
}

/** A flat ribbon, length x width, with aAng 0..1 along it and aRad 0..1 across. */
export function ribbonGeometry(length: number, width: number) {
  const NA = 80;
  const NR = 6;
  const pos: number[] = [];
  const ang: number[] = [];
  const rad: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= NA; i++) {
    for (let j = 0; j <= NR; j++) {
      pos.push(-length / 2 + (length * i) / NA, -width / 2 + (width * j) / NR, 0);
      ang.push(i / NA);
      rad.push(j / NR);
      if (i < NA && j < NR) {
        const a = i * (NR + 1) + j;
        idx.push(a, a + NR + 1, a + 1, a + 1, a + NR + 1, a + NR + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aAng", new THREE.Float32BufferAttribute(ang, 1));
  g.setAttribute("aRad", new THREE.Float32BufferAttribute(rad, 1));
  g.setIndex(idx);
  return g;
}

// ── the night sky ──────────────────────────────────────────────────────────
/**
 * Inside a sphere: deep night blue overhead, cel-banded clouds, and an ember
 * glow along the horizon where the fire lights the smoke. uNight mixes it in
 * from the paper page; uHeat brightens the horizon on every impact.
 */
const SKY_VERT = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const SKY_FRAG = `
uniform float uNight;
uniform float uTime;
uniform float uHeat;
uniform vec3 uPaper;
uniform vec3 uBand;
varying vec3 vDir;
${NOISE}
void main() {
  float y = vDir.y;
  vec3 top = vec3(0.003, 0.005, 0.022);
  vec3 mid = vec3(0.01, 0.022, 0.065);
  vec3 low = uBand;
  vec3 col = mix(mid, top, smoothstep(0.05, 0.75, y));
  // The ember horizon.
  float yb = (y + 0.2) / 0.15;
  float band = exp(-yb * yb);
  col = mix(col, low, band * (0.26 + 0.6 * uHeat));
  // Cel clouds: three flat tones, outlined where they step.
  // The clouds drift, slowly, whether or not the page is moving.
  vec2 uv = vec2(atan(vDir.z, vDir.x) * 1.6 + uTime * 0.012, y * 3.2);
  float c = fbm(uv * 1.4 + vec2(0.0, 2.0));
  float tone = step(0.52, c) * 0.5 + step(0.62, c) * 0.5;
  vec3 cloud = mix(vec3(0.025, 0.035, 0.08), vec3(0.06, 0.075, 0.14), tone);
  cloud = mix(cloud, uBand * 1.8, band * 0.6 * (0.5 + uHeat));
  float line = smoothstep(0.012, 0.0, abs(c - 0.52)) * 0.6;
  col = mix(col, cloud, step(0.52, c) * smoothstep(-0.35, 0.1, y) * (1.0 - smoothstep(0.55, 0.95, y)));
  col = mix(col, vec3(0.01, 0.01, 0.03), line * smoothstep(-0.3, 0.2, y));
  gl_FragColor = vec4(mix(uPaper, col, uNight), 1.0);
}`;

export function skyMaterial(paper: THREE.Color) {
  return new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    uniforms: {
      uNight: { value: 0 },
      uTime: { value: 0 },
      uHeat: { value: 0 },
      uPaper: { value: paper.clone() },
      uBand: { value: new THREE.Color(0.03, 0.14, 0.32) },
    },
    side: THREE.BackSide,
    depthWrite: false,
  });
}

// ── focus lines ────────────────────────────────────────────────────────────
/**
 * Radial anime speed lines, drawn on a quad held in front of the camera.
 * uFocus is where they converge (in screen UV); uSeed re-deals the lines, so
 * they flicker as the scroll moves.
 */
const LINES_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const LINES_FRAG = `
uniform vec2 uFocus;
uniform float uAmt;
uniform float uSeed;
uniform float uAspect;
uniform float uInner;
uniform vec3 uColor;
varying vec2 vUv;
float h1(float x) { return fract(sin(x * 91.17 + uSeed * 13.7) * 43758.5453); }
void main() {
  vec2 q = (vUv - uFocus) * vec2(uAspect, 1.0);
  float r = length(q);
  float a = (atan(q.y, q.x) + 3.14159265) / 6.2831853;
  float bins = 260.0;
  float id = floor(a * bins);
  float f = fract(a * bins);
  float on = step(0.66, h1(id));
  float width = 0.12 + 0.5 * h1(id + 7.0);
  float line = on * step(abs(f - 0.5), width * 0.5);
  float start = uInner + h1(id + 3.0) * 0.45;
  line *= smoothstep(start, start + 0.18, r);
  float alpha = line * uAmt;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(uColor, alpha);
}`;

export function linesMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: LINES_VERT,
    fragmentShader: LINES_FRAG,
    uniforms: {
      uFocus: { value: new THREE.Vector2(0.5, 0.5) },
      uAmt: { value: 0 },
      uSeed: { value: 0 },
      uAspect: { value: 1 },
      uInner: { value: 0.18 },
      uColor: { value: new THREE.Color(0.96, 0.93, 0.88) },
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
}

// ── the blast ──────────────────────────────────────────────────────────────
/**
 * The final strike's fireball: a sphere shaded in hard fire bands by how
 * squarely it faces the camera, broken up by noise, burning out at its rim.
 */
const BLAST_VERT = `
varying vec3 vN;
varying vec3 vV;
varying vec3 vP;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vP = position;
  vN = normalize(mat3(modelMatrix) * normal);
  vV = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const BLAST_FRAG = `
uniform float uTime;
uniform float uFade;
varying vec3 vN;
varying vec3 vV;
varying vec3 vP;
${NOISE}
${INKS}
void main() {
  float facing = abs(dot(normalize(vN), normalize(vV)));
  float n = fbm(vP.xy * 2.2 + vP.z * 1.3 + uTime * 2.0);
  float d = 1.0 - facing * facing + (n - 0.5) * 0.7;
  float burn = fbm(vP.yz * 3.0 - uTime);
  if (d > 0.95 || burn < (1.0 - uFade) * 1.1) discard;
  gl_FragColor = vec4(fireInk(clamp(d, 0.0, 1.0)), 1.0);
}`;

export function blastMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: BLAST_VERT,
    fragmentShader: BLAST_FRAG,
    uniforms: { uTime: { value: 0 }, uFade: { value: 1 }, ...INK },
    side: THREE.DoubleSide,
    depthWrite: false,
    transparent: true,
  });
}

// ── the shock ring ─────────────────────────────────────────────────────────
/** A flat ring thrown out by each impact: a white line inside an orange one. */
const RING_FRAG = `
uniform float uFade;
uniform float uTime;
uniform vec3 uInk0;
uniform vec3 uInk1;
varying vec2 vUv;
${NOISE}
void main() {
  vec2 q = vUv * 2.0 - 1.0;
  float r = length(q);
  float a = atan(q.y, q.x);
  float n = noise(vec2(a * 6.0, uTime * 4.0));
  float inner = 0.8 + n * 0.06;
  if (r > 1.0 || r < inner - (1.0 - uFade) * 0.0) discard;
  float k = (r - inner) / (1.0 - inner);
  if (k > uFade) discard;
  vec3 col = k < 0.35 ? uInk0 : uInk1;
  gl_FragColor = vec4(col, 1.0);
}`;

export function ringMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: LINES_VERT,
    fragmentShader: RING_FRAG,
    uniforms: { uFade: { value: 1 }, uTime: { value: 0 }, uInk0: INK.uInk0, uInk1: INK.uInk1 },
    side: THREE.DoubleSide,
    depthWrite: false,
    transparent: true,
  });
}

// ── cel smoke ──────────────────────────────────────────────────────────────
/**
 * One puff of anime smoke: a cluster of round lobes in two flat tones (lit
 * from the upper left, shadow to the lower right) under a dark ink outline.
 */
export function smokeTexture() {
  const S = 256;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const x = c.getContext("2d")!;
  const lobes: [number, number, number][] = [
    [128, 140, 70],
    [86, 150, 50],
    [172, 150, 52],
    [104, 102, 50],
    [156, 100, 46],
    [128, 82, 42],
    [66, 120, 34],
    [192, 118, 34],
  ];
  const shape = (grow: number) => {
    x.beginPath();
    for (const [cx, cy, r] of lobes) {
      x.moveTo(cx + r + grow, cy);
      x.arc(cx, cy, r + grow, 0, Math.PI * 2);
    }
  };
  // Ink outline: the shape grown, in dark.
  x.fillStyle = "#0b0f1e";
  shape(6);
  x.fill();
  // Shadow tone.
  x.fillStyle = "#3d4a68";
  shape(0);
  x.fill();
  // Lit tone, offset up and left, clipped to the shape.
  x.save();
  shape(0);
  x.clip();
  x.fillStyle = "#8a9cbd";
  x.beginPath();
  for (const [cx, cy, r] of lobes) {
    x.moveTo(cx - 10 + r * 0.82, cy - 12);
    x.arc(cx - 10, cy - 12, r * 0.82, 0, Math.PI * 2);
  }
  x.fill();
  x.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A soft dot, for embers. */
export function dotTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.7)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// ── rocks ──────────────────────────────────────────────────────────────────
/** A chunky low-poly rock: a dodecahedron with its corners pushed about. */
export function rockGeometry(seed: number) {
  const g = new THREE.DodecahedronGeometry(1, 0);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  let s = seed;
  const r = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  // Move shared corners together, so the faces stay closed.
  const moved = new Map<string, [number, number, number]>();
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    if (!moved.has(key)) {
      const k = 0.72 + r() * 0.5;
      moved.set(key, [pos.getX(i) * k, pos.getY(i) * k * (0.7 + r() * 0.4), pos.getZ(i) * k]);
    }
    const [mx, my, mz] = moved.get(key)!;
    pos.setXYZ(i, mx, my, mz);
  }
  g.computeVertexNormals();
  return g;
}

/** Three-step lighting ramp for toon materials. */
export function toonRamp() {
  const d = new Uint8Array([60, 60, 60, 255, 140, 140, 140, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}

// ── the sweep ──────────────────────────────────────────────────────────────
/**
 * The sheet the blade sweeps through as it dashes: blue cel fire, hottest at
 * the leading edge (where the blade is now), cooling and tearing behind it,
 * tapered at both of the blade's ends. vAng 0..1 along the dash, vRad 0..1
 * along the blade.
 */
export const SWEEP_FRAG = `
uniform float uHead;
uniform float uFade;
uniform float uTime;
varying float vAng;
varying float vRad;
${NOISE}
${INKS}
void main() {
  if (vAng > uHead) discard;
  float behind = (uHead - vAng) / max(0.0001, uHead);
  float taper = smoothstep(0.0, 0.18, vRad) * smoothstep(1.0, 0.82, vRad);
  float n = fbm(vec2(vAng * 6.0 - uTime * 4.0, vRad * 5.0 + uTime));
  float lick = fbm(vec2(vAng * 18.0 + uTime * 7.0, vRad * 9.0));
  float d = behind * 1.25 + (1.0 - taper) * 0.9 + (n - 0.5) * 0.45;
  float edge = 1.0 + (lick - 0.45) * 0.9;
  if (d > edge) discard;
  float burn = fbm(vec2(vAng * 5.0, vRad * 7.0) + 11.0);
  if (burn < (1.0 - uFade) * 1.15) discard;
  gl_FragColor = vec4(fireInk(clamp(d / edge, 0.0, 1.0)), 1.0);
}`;

export function sweepMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: ARC_VERT,
    fragmentShader: SWEEP_FRAG,
    uniforms: { uHead: { value: 0 }, uFade: { value: 1 }, uTime: { value: 0 }, ...INK },
    side: THREE.DoubleSide,
    depthWrite: false,
    transparent: true,
  });
}

// ── the trail ──────────────────────────────────────────────────────────────
/**
 * The line the sword leaves through the night: a tube along the whole path,
 * shown only up to where the sword is (uHead, as the tube's length 0..1).
 * A white-blue core, flickering with flowing noise, brightest near the head;
 * far behind it cools to a thin blue thread. uHalo draws the soft outer glow
 * on a second, fatter tube.
 */
const TRAIL_VERT = `
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal);
  vV = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const TRAIL_FRAG = `
uniform sampler2D uStrip;
uniform float uHead;
uniform float uTime;
uniform float uHalo;
uniform float uBoost;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
${NOISE}
void main() {
  float u = vUv.x;
  if (u > uHead) discard;
  float age = uHead - u;
  float facing = abs(dot(normalize(vN), normalize(vV)));
  float flow = noise(vec2(u * 900.0 - uTime * 30.0, vUv.y * 4.0));
  float near = exp(-age * 60.0);
  if (uHalo > 0.5) {
    float a = facing * facing * (0.16 + 0.5 * near) * (0.6 + 0.4 * flow);
    vec3 haloCol = texture2D(uStrip, vec2(u, 0.625)).rgb * 4.0 * 0.6;
    gl_FragColor = vec4(haloCol * a * (1.0 + uBoost), a);
    return;
  }
  // The colour the sword's fire had when it flew this stretch.
  vec3 hot = texture2D(uStrip, vec2(u, 0.125)).rgb * 4.0;
  vec3 body = mix(texture2D(uStrip, vec2(u, 0.375)).rgb, texture2D(uStrip, vec2(u, 0.625)).rgb, 0.55) * 4.0;
  vec3 core = mix(body, hot * 0.9, facing * facing * facing);
  core *= (0.55 + 0.45 * flow) * (0.55 + 1.6 * near) * (1.0 + uBoost);
  gl_FragColor = vec4(core, 1.0);
}`;

export function trailMaterial(halo: boolean, strip: THREE.Texture) {
  return new THREE.ShaderMaterial({
    vertexShader: TRAIL_VERT,
    fragmentShader: TRAIL_FRAG,
    uniforms: { uHead: { value: 0 }, uTime: { value: 0 }, uHalo: { value: halo ? 1 : 0 }, uBoost: { value: 0 }, uStrip: { value: strip } },
    transparent: halo,
    depthWrite: !halo,
    blending: halo ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}
