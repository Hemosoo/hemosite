/**
 * The world the sword flies through: one long night over wet, reflective
 * ground, with mist lying on it, distant ridges for depth, a shaft of light
 * standing over every stop, and embers in each stop's colour.
 *
 * The path is not drawn: it is only where the sword goes. Everything here is
 * built once; the scene moves uniforms and a few matrices per frame.
 */
import * as THREE from "three";
import { injectCompile, worldGrid } from "./compile";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const GROUND_Y = -4.4;

/** Where each stop's set piece stands, in order. The last is where the sword plants itself. */
export const STATIONS = [
  V(2, -2.5, -30), // Penn
  V(-3, -2.1, -66), // Amazon
  V(1, -2.9, -104), // Projects
  V(-2, -3.0, -138), // PennSori
  V(2.4, -2.7, -172), // Dunking
  V(-1, -3.3, -206), // Poker
  V(0, GROUND_Y, -246), // Contact
];

/** The sword starts at the card's right edge. */
export const CARD = { w: 2.25, h: 3.15 };
const START = V(CARD.w / 2 + 0.25, 0, 0.1);

function controlPoints() {
  const S = STATIONS;
  return [
    START,
    V(1.9, -0.6, -6),
    V(2.7, -1.6, -14),
    V(2.6, -2.3, -22),
    S[0],
    V(1.2, -2.4, -39),
    V(-1.5, -2.2, -49),
    V(-3.1, -2.1, -58),
    S[1],
    V(-2.5, -2.3, -75),
    V(-0.6, -2.6, -85),
    V(1.0, -2.8, -95),
    S[2],
    V(0.6, -3.0, -115),
    V(-1.2, -3.1, -127),
    S[3],
    V(-1.4, -3.0, -151),
    V(0.8, -2.8, -162),
    S[4],
    V(2.2, -2.9, -185),
    V(0.5, -3.2, -196),
    S[5],
    V(-1.4, -3.0, -219),
    V(-0.6, -1.4, -231),
    // Up, over, and down: the sword plants itself point first.
    V(0, 0.6, -240),
    V(0, -0.8, -245.5),
    V(0, GROUND_Y - 0.25, -246),
  ];
}

export const PATH = new THREE.CatmullRomCurve3(controlPoints(), false, "centripetal", 0.5);
PATH.arcLengthDivisions = 6000;
export const LENGTH = PATH.getLength();

function nearestU(p: THREE.Vector3, from = 0, to = 1) {
  let best = from;
  let bd = Infinity;
  const v = new THREE.Vector3();
  for (let k = 0; k <= 6000; k++) {
    const u = from + ((to - from) * k) / 6000;
    const d = PATH.getPointAt(u, v).distanceToSquared(p);
    if (d < bd) {
      bd = d;
      best = u;
    }
  }
  return best;
}

/** Each station's position along the path; for Contact, where the sword sets off on its last climb. */
export const LAST = STATIONS.length - 1;
export const STATION_U = STATIONS.map((s, i) => (i === LAST ? nearestU(V(-0.6, -1.4, -231), 0.85, 1) : nearestU(s, i === 0 ? 0 : 0.05, 1)));

export function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** A soft round glow, for embers and the sword's glint. */
export function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.22, "rgba(255,255,255,0.6)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Soft, tiling cloud noise, for mist and the ground's sheen. */
function cloudTexture(size: number, seed: number, soft = 1) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const x = c.getContext("2d")!;
  x.clearRect(0, 0, size, size);
  const r = rng(seed);
  for (let i = 0; i < 140; i++) {
    const cx = r() * size;
    const cy = r() * size;
    const rad = (0.06 + r() * 0.22) * size * soft;
    for (const [ox, oy] of [
      [0, 0],
      [size, 0],
      [-size, 0],
      [0, size],
      [0, -size],
    ]) {
      const g = x.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, rad);
      g.addColorStop(0, `rgba(255,255,255,${0.06 + r() * 0.08})`);
      g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, size, size);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ── ground: wet stone, catching every light ────────────────────────────────
/**
 * The floor's chapter marks: a basketball court painted near Dunking
 * (uCourt: centre x/z, the court's facing, how strongly it shows) and the
 * cracks that open from where the sword plants at the finale (uCrack:
 * centre x/z, how far they have run, how hot they glow).
 */
export const GROUND_FX = {
  uCourt: { value: new THREE.Vector4(0, 0, 0, 0) },
  uCrack: { value: new THREE.Vector4(0, 0, 0, 0) },
};
const GROUND_PARS = /* glsl */ `
uniform vec4 uCourt;
uniform vec4 uCrack;
float gPaint = 0.0;
float gCrack = 0.0;
float gSdBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
vec2 gHash2(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
float gVoronoiEdge(vec2 x){
  vec2 n = floor(x); vec2 f = fract(x);
  float d1 = 8.0; float d2 = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j));
    vec2 o = gHash2(n + g);
    float d = length(g + o - f);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
  }
  return d2 - d1;
}
`;
const COURT_FRAG = /* glsl */ `
{
  // The court.
  if (uCourt.w > 0.001) {
    vec2 d = vCW.xz - uCourt.xy;
    float ca = cos(uCourt.z); float sa = sin(uCourt.z);
    vec2 p = vec2(ca * d.x - sa * d.y, sa * d.x + ca * d.y);
    if (length(p) < 11.0) {
      float w = 0.045;
      float fw = max(fwidth(p.x), fwidth(p.y)) * 1.2;
      float dl = 1e3;
      dl = min(dl, abs(gSdBox(p - vec2(0.0, 1.7), vec2(2.45, 2.9))));
      dl = min(dl, abs(length(p - vec2(0.0, 4.6)) - 1.8));
      dl = min(dl, p.y > 0.0 ? abs(length(p) - 1.25) : 1e3);
      dl = min(dl, p.y > 0.9 ? abs(length(p) - 6.75) : 1e3);
      dl = min(dl, (p.y < 0.9 && p.y > -1.2) ? abs(abs(p.x) - 6.6) : 1e3);
      dl = min(dl, abs(p.x) < 7.5 ? abs(p.y + 1.2) : 1e3);
      float wear = 0.7 + 0.3 * fract(sin(dot(floor(vCW.xz * 6.0), vec2(12.9898, 78.233))) * 43758.5453);
      float cov = (1.0 - smoothstep(w, w + fw, dl)) * wear * uCourt.w * smoothstep(10.5, 7.5, length(p));
      gPaint = cov;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.57, 0.48), cov);
    }
  }
  // The cracks, from where the sword stands: long fissures running out from
  // the blade, forking as they go, finer and fainter the farther they reach.
  if (uCrack.z > 0.001) {
    vec2 d = vCW.xz - uCrack.xy;
    float r = length(d);
    if (r < uCrack.z + 0.6 && r > 0.02) {
      float ang = atan(d.y, d.x);
      // Polar cells stretched along the radius: their edges are mostly spokes.
      vec2 q = vec2(ang * 3.0, log(r + 0.25) * 0.75);
      float e1 = gVoronoiEdge(q * vec2(1.0, 1.0) + 0.5);
      float e2 = gVoronoiEdge(q * vec2(2.3, 2.6) + 3.1);
      float width = mix(0.09, 0.02, clamp(r / 4.5, 0.0, 1.0));
      float c1 = 1.0 - smoothstep(0.0, width, e1);
      float c2 = (1.0 - smoothstep(0.0, width * 0.6, e2)) * smoothstep(0.6, 2.0, r) * 0.6;
      // The crushed ring right at the blade.
      float crush = smoothstep(0.55, 0.1, r) * (0.5 + 0.5 * gHash2(floor(vCW.xz * 14.0)).x);
      float front = smoothstep(uCrack.z + 0.4, uCrack.z - 0.4, r);
      gCrack = clamp(max(max(c1, c2), crush) * front * smoothstep(uCrack.z + 0.6, uCrack.z * 0.3, r), 0.0, 1.0);
      diffuseColor.rgb *= 1.0 - 0.8 * gCrack;
    }
  }
}
`;
const CRACK_FRAG = /* glsl */ `
totalEmissiveRadiance += vec3(1.0, 0.6, 0.22) * gCrack * uCrack.w * 3.0;
`;

export function makeGround(lite: boolean) {
  const group = new THREE.Group();
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const x = c.getContext("2d")!;
  x.fillStyle = "#808080";
  x.fillRect(0, 0, 512, 512);
  const r = rng(5);
  for (let i = 0; i < 9000; i++) {
    const v = 90 + r() * 90;
    x.fillStyle = `rgba(${v},${v},${v},${0.15 + r() * 0.3})`;
    x.fillRect(r() * 512, r() * 512, 1 + r() * 4, 1 + r() * 4);
  }
  // Puddles: smooth patches.
  for (let i = 0; i < 26; i++) {
    const g = x.createRadialGradient(r() * 512, r() * 512, 0, r() * 512, r() * 512, 20 + r() * 70);
    g.addColorStop(0, "rgba(20,20,20,0.9)");
    g.addColorStop(1, "rgba(20,20,20,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 512, 512);
  }
  const rough = new THREE.CanvasTexture(c);
  rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
  rough.repeat.set(26, 60);
  const mat = new THREE.MeshStandardMaterial({
    color: "#121212",
    roughness: 0.55,
    roughnessMap: rough,
    metalness: 0.2,
    envMapIntensity: 1.4,
  });
  // Near the Projects station the floor is a blueprint grid until the
  // sword's render front passes (compile.ts). Near Dunking a court is painted
  // on it; at the finale it cracks open from where the sword is planted.
  mat.onBeforeCompile = (sh) => {
    injectCompile(sh, { worldPos: "(modelMatrix * vec4(transformed, 1.0)).xyz", line: worldGrid });
    Object.assign(sh.uniforms, GROUND_FX);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${GROUND_PARS}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${COURT_FRAG}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.32, gPaint);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${CRACK_FRAG}`);
  };
  mat.customProgramCacheKey = () => "ground-compile-fx";
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 300, lite ? 1 : 2, lite ? 1 : 2), mat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, GROUND_Y, -130);
  ground.receiveShadow = true;
  group.add(ground);
  return {
    group,
    dispose() {
      ground.geometry.dispose();
      mat.dispose();
      rough.dispose();
    },
  };
}

// ── mist lying on the ground, in drifting layers ───────────────────────────
export function makeMist(lite: boolean) {
  const group = new THREE.Group();
  const tex = cloudTexture(512, 19, 1.4);
  const layers = lite ? 3 : 5;
  const mats: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < layers; i++) {
    const t = tex.clone();
    t.needsUpdate = true;
    t.repeat.set(3 + i, 6 + i);
    const m = new THREE.MeshBasicMaterial({
      map: t,
      color: new THREE.Color("#ffffff"),
      transparent: true,
      opacity: 0.13 - i * 0.018,
      depthWrite: false,
      fog: true,
    });
    mats.push(m);
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(150, 300), m);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(0, GROUND_Y + 0.25 + i * 0.42, -130);
    group.add(plane);
  }
  return {
    group,
    set(time: number, colour: THREE.Color) {
      mats.forEach((m, i) => {
        m.map!.offset.set(time * (0.004 + i * 0.0015), time * (0.002 + i * 0.001));
        m.color.copy(colour);
      });
    },
    dispose() {
      group.children.forEach((c) => (c as THREE.Mesh).geometry.dispose());
      mats.forEach((m) => (m.map?.dispose(), m.dispose()));
      tex.dispose();
    },
  };
}

// ── distant ridges, for depth as the camera travels ────────────────────────
export function makeRidges() {
  const group = new THREE.Group();
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const x = c.getContext("2d")!;
  const r = rng(61);
  x.fillStyle = "#000";
  x.beginPath();
  x.moveTo(0, 256);
  let h = 140;
  for (let px = 0; px <= 1024; px += 16) {
    h = Math.max(40, Math.min(220, h + (r() - 0.5) * 34));
    x.lineTo(px, 256 - h);
  }
  x.lineTo(1024, 256);
  x.closePath();
  x.fill();
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: "#050505", transparent: true, alphaTest: 0.5, fog: true, side: THREE.DoubleSide });
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(90, 22), mat);
    m.position.set(side * (38 + r() * 18), GROUND_Y + 8, -20 - i * 26);
    m.rotation.y = (side * Math.PI) / 2 + (r() - 0.5) * 0.4;
    group.add(m);
  }
  return { group, dispose: () => (group.children.forEach((m) => (m as THREE.Mesh).geometry.dispose()), mat.dispose(), tex.dispose()) };
}

// ── a shaft of light over every stop ───────────────────────────────────────
const SHAFT_FRAG = /* glsl */ `
varying vec2 vUv;
uniform float uTime;
uniform vec3 uColor;
uniform float uStrength;
float h(float n) { return fract(sin(n) * 43758.5453); }
void main() {
  float x = vUv.x * 24.0;
  float streak = 0.55 + 0.45 * sin(x + sin(x * 0.37 + uTime * 0.2) * 3.0 + uTime * 0.15);
  float fall = smoothstep(0.0, 0.25, vUv.y) * (0.35 + 0.65 * vUv.y);
  float a = uStrength * fall * streak * 0.16;
  gl_FragColor = vec4(uColor * a, a);
}`;

export function makeShafts(colours: THREE.Color[]) {
  const group = new THREE.Group();
  const mats: THREE.ShaderMaterial[] = [];
  STATIONS.forEach((s, i) => {
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uColor: { value: colours[i].clone() }, uStrength: { value: 1 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: SHAFT_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    mats.push(m);
    const H = 13;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.6, i === STATIONS.length - 1 ? 2.2 : 3.2, H, 48, 1, true), m);
    shaft.position.set(s.x + 0.8, GROUND_Y + H / 2, s.z - 0.6);
    shaft.rotation.z = 0.06;
    group.add(shaft);
  });
  return {
    group,
    set(time: number, strength: (i: number) => number) {
      mats.forEach((m, i) => {
        m.uniforms.uTime.value = time;
        m.uniforms.uStrength.value = strength(i);
      });
    },
    dispose() {
      group.children.forEach((c) => (c as THREE.Mesh).geometry.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

// ── embers: rising, in each stop's colour ──────────────────────────────────
const EMBER_VERT = /* glsl */ `
attribute float aSeed;
attribute vec3 aColor;
uniform float uTime;
uniform float uSize;
varying vec3 vColor;
varying float vA;
void main() {
  vec3 p = position;
  float rise = mod(uTime * (0.12 + aSeed * 0.25) + aSeed * 7.0, 5.0);
  p.y += rise;
  p.x += sin(uTime * 0.4 + aSeed * 20.0) * 0.4;
  p.z += cos(uTime * 0.33 + aSeed * 13.0) * 0.4;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (0.35 + aSeed) * (10.0 / -mv.z);
  vA = smoothstep(0.0, 0.6, rise) * (1.0 - smoothstep(3.6, 5.0, rise)) * (0.5 + 0.5 * sin(uTime * 2.0 + aSeed * 40.0));
  vColor = aColor;
}`;
const EMBER_FRAG = /* glsl */ `
uniform sampler2D uMap;
varying vec3 vColor;
varying float vA;
void main() {
  float a = texture2D(uMap, gl_PointCoord).a * vA;
  gl_FragColor = vec4(vColor * 1.5 * a, a);
}`;

export function makeEmbers(lite: boolean, map: THREE.Texture, colourAt: (u: number, out: THREE.Color) => THREE.Color) {
  const count = lite ? 900 : 2600;
  const r = rng(91);
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  const p = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const u = r();
    PATH.getPointAt(u, p);
    const rad = 0.5 + Math.pow(r(), 0.8) * 9;
    const a = r() * Math.PI * 2;
    p.x += Math.cos(a) * rad;
    p.z += Math.sin(a) * rad * 0.6;
    p.y = GROUND_Y + r() * 1.2;
    pos.set([p.x, p.y, p.z], i * 3);
    colourAt(u, c);
    col.set([c.r, c.g, c.b], i * 3);
    seed[i] = r();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    vertexShader: EMBER_VERT,
    fragmentShader: EMBER_FRAG,
    uniforms: { uTime: { value: 0 }, uSize: { value: lite ? 5 : 6 }, uMap: { value: map } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const points = new THREE.Points(g, mat);
  points.frustumCulled = false;
  return { points, mat, dispose: () => (g.dispose(), mat.dispose()) };
}

/** Motes hanging in the air near the camera's path, for depth of field to work on. */
export function makeMotes(lite: boolean, map: THREE.Texture) {
  const count = lite ? 500 : 1500;
  const r = rng(13);
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  const col = new Float32Array(count * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    PATH.getPointAt(r(), p);
    p.x += (r() - 0.5) * 7;
    p.y += (r() - 0.5) * 4;
    p.z += (r() - 0.5) * 6;
    pos.set([p.x, p.y, p.z], i * 3);
    col.set([0.55, 0.52, 0.48], i * 3);
    seed[i] = r();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute float aSeed; attribute vec3 aColor; uniform float uTime; uniform float uSize; varying vec3 vColor; varying float vA;
      void main(){
        vec3 p = position;
        p.x += sin(uTime * 0.17 + aSeed * 9.0) * 0.25;
        p.y += sin(uTime * 0.13 + aSeed * 5.0) * 0.2;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * (0.3 + aSeed) * (10.0 / -mv.z);
        vA = 0.35 + 0.35 * sin(uTime * 0.6 + aSeed * 30.0);
        vColor = aColor;
      }`,
    fragmentShader: EMBER_FRAG,
    uniforms: { uTime: { value: 0 }, uSize: { value: lite ? 5 : 7 }, uMap: { value: map } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const points = new THREE.Points(g, mat);
  points.frustumCulled = false;
  return { points, mat, dispose: () => (g.dispose(), mat.dispose()) };
}

// ── the landing: the card as an object in the grove ─────────────────────────
/**
 * What makes the opening card read as a thing in the grove rather than a
 * picture pasted over it: a soft halo of moonlight round its edge (a designed
 * glow, under the bloom threshold, instead of bloom washing the print), a
 * foil sheen that sweeps it now and then (the cue that it can be acted on), a
 * soft shadow pooled on the forest floor behind it, moonlight shafts through
 * the stalks beyond, and a few bamboo leaves out of focus right by the lens.
 */
const LAND_VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }";
const ROUND_RECT = /* glsl */ `
float sdRR(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }`;
const HALO_FRAG = /* glsl */ `
varying vec2 vUv;
uniform vec2 uSize;
uniform vec2 uCard;
uniform vec3 uColor;
uniform float uAmt;
${ROUND_RECT}
void main() {
  vec2 p = (vUv - 0.5) * uSize;
  float d = sdRR(p, uCard * 0.5, 0.13);
  if (d < 0.0) discard;
  float a = uAmt * (exp(-d * 9.0) * 0.4 + exp(-d * 2.6) * 0.15);
  gl_FragColor = vec4(uColor * a, a);
}`;
const SHEEN_FRAG = /* glsl */ `
varying vec2 vUv;
uniform vec2 uCard;
uniform float uPhase;
uniform float uAmt;
${ROUND_RECT}
void main() {
  vec2 p = (vUv - 0.5) * uCard;
  if (sdRR(p, uCard * 0.5, 0.13) > 0.0) discard;
  // A diagonal band of light, foil-like, sweeping corner to corner.
  float x = vUv.x * 0.62 + vUv.y * 0.48;
  float b = mix(-0.35, 1.45, uPhase);
  // Squares written out: pow() of a negative base is undefined in GLSL and
  // comes out NaN on Apple GPUs, which bloom then spreads over the frame.
  float u0 = (x - b) / 0.07; float u1 = (x - b + 0.12) / 0.03;
  float band = exp(-u0 * u0) + 0.35 * exp(-u1 * u1);
  float a = band * uAmt * 0.2;
  gl_FragColor = vec4(vec3(1.0, 0.96, 0.88) * a, a);
}`;
const POOL_FRAG = /* glsl */ `
varying vec2 vUv;
uniform float uAmt;
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  float a = uAmt * smoothstep(1.0, 0.0, r) * (0.55 + 0.45 * smoothstep(0.7, 0.0, r));
  gl_FragColor = vec4(0.0, 0.0, 0.0, a * 0.86);
}`;

function leafTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 80;
  const x = c.getContext("2d")!;
  x.translate(8, 40);
  x.beginPath();
  x.moveTo(0, 0);
  x.bezierCurveTo(60, -30, 170, -26, 240, 0);
  x.bezierCurveTo(170, 24, 60, 30, 0, 0);
  x.closePath();
  const g = x.createLinearGradient(0, -30, 0, 30);
  g.addColorStop(0, "#2c4a2a");
  g.addColorStop(0.5, "#1a2e19");
  g.addColorStop(1, "#0d180d");
  x.fillStyle = g;
  x.fill();
  x.strokeStyle = "rgba(120,160,110,0.35)";
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(4, 0);
  x.lineTo(232, 0);
  x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface LandingState {
  /** The card's floating transform (its cuts excluded). */
  card: THREE.Matrix4;
  time: number;
  cam: THREE.PerspectiveCamera;
  /** Distance from the lens to the card. */
  dist: number;
  halo: number;
  sheen: number;
  pool: number;
  shafts: number;
  leaves: number;
}

export function makeLanding(lite: boolean) {
  const group = new THREE.Group();
  const add = (m: THREE.Mesh, order: number) => {
    m.frustumCulled = false;
    m.renderOrder = order;
    group.add(m);
    return m;
  };
  const haloSize = new THREE.Vector2(CARD.w + 1.6, CARD.h + 1.6);
  const haloMat = new THREE.ShaderMaterial({
    uniforms: { uSize: { value: haloSize }, uCard: { value: new THREE.Vector2(CARD.w, CARD.h) }, uColor: { value: new THREE.Color(0.86, 0.9, 1.0) }, uAmt: { value: 0 } },
    vertexShader: LAND_VERT,
    fragmentShader: HALO_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const halo = add(new THREE.Mesh(new THREE.PlaneGeometry(haloSize.x, haloSize.y), haloMat), 1);
  const sheenMat = new THREE.ShaderMaterial({
    uniforms: { uCard: { value: new THREE.Vector2(CARD.w, CARD.h) }, uPhase: { value: 0 }, uAmt: { value: 0 } },
    vertexShader: LAND_VERT,
    fragmentShader: SHEEN_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const sheen = add(new THREE.Mesh(new THREE.PlaneGeometry(CARD.w, CARD.h), sheenMat), 3);
  const poolMat = new THREE.ShaderMaterial({ uniforms: { uAmt: { value: 0 } }, vertexShader: LAND_VERT, fragmentShader: POOL_FRAG, transparent: true, depthWrite: false });
  const pool = add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), poolMat), 0);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0.35, GROUND_Y + 0.03, -4.6);
  pool.scale.set(5.2, 3.4, 1);
  // Moonlight through the stalks beyond the card.
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0.62, 0.72, 1.0) }, uStrength: { value: 0 } },
    vertexShader: LAND_VERT,
    fragmentShader: SHAFT_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const shaftGeo = new THREE.CylinderGeometry(0.45, 2.4, 15, 40, 1, true);
  const shaftAt: [number, number, number, number][] = [
    [-3.6, -9.5, 0.22, 1],
    [1.4, -13, 0.16, 0.8],
    [5.2, -16, 0.26, 0.65],
  ];
  const shafts = shaftAt.map(([sx, sz, rz]) => {
    const m = add(new THREE.Mesh(shaftGeo, shaftMat), 0);
    m.position.set(sx, GROUND_Y + 7.5, sz);
    m.rotation.z = rz;
    return m;
  });
  // Leaves out of focus right by the lens: placed in the camera's own frame.
  const leafTex = leafTexture();
  const leafGeo = new THREE.PlaneGeometry(1, 0.3125);
  const leafSpec: [number, number, number, number, number][] = lite
    ? [
        [-0.95, 0.82, 0.32, 1.6, 0.4],
        [0.92, -0.78, 0.38, 1.9, -0.5],
        [0.85, 0.9, 0.42, 1.4, 2.6],
      ]
    : [
        [-0.96, 0.84, 0.3, 1.7, 0.4],
        [-0.82, -0.9, 0.36, 2.0, -0.35],
        [0.94, -0.8, 0.33, 2.2, -0.6],
        [0.9, 0.92, 0.4, 1.5, 2.7],
        [-0.99, 0.15, 0.26, 1.3, 0.9],
        [0.99, 0.28, 0.45, 1.2, 2.2],
      ];
  const leafMats: THREE.MeshBasicMaterial[] = [];
  const leaves = leafSpec.map(([nx, ny, depth, size, rot], i) => {
    const mat = new THREE.MeshBasicMaterial({ map: leafTex, transparent: true, depthWrite: false, fog: false, opacity: 0, color: new THREE.Color(0.75, 0.85, 0.75) });
    leafMats.push(mat);
    const m = new THREE.Mesh(leafGeo, mat);
    m.frustumCulled = false;
    m.renderOrder = 8;
    m.userData = { nx, ny, depth, size, rot, ph: i * 1.7 };
    group.add(m);
    return m;
  });
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const r = new THREE.Vector3();
  const u = new THREE.Vector3();
  const f = new THREE.Vector3();
  const e = new THREE.Euler();
  const q2 = new THREE.Quaternion();
  const back = new THREE.Matrix4().makeTranslation(0, 0, -0.025);
  const front = new THREE.Matrix4().makeTranslation(0, 0, 0.006);
  return {
    group,
    set(st: LandingState) {
      halo.matrixAutoUpdate = false;
      sheen.matrixAutoUpdate = false;
      halo.matrix.copy(st.card).multiply(back);
      sheen.matrix.copy(st.card).multiply(front);
      halo.visible = st.halo > 0.001;
      sheen.visible = st.sheen > 0.001;
      haloMat.uniforms.uAmt.value = st.halo;
      sheenMat.uniforms.uAmt.value = st.sheen;
      // A sweep every five and a half seconds, the band crossing in about one.
      const cyc = (st.time % 5.5) / 1.1;
      sheenMat.uniforms.uPhase.value = Math.min(1, cyc);
      if (cyc > 1) sheen.visible = false;
      pool.visible = st.pool > 0.001;
      poolMat.uniforms.uAmt.value = st.pool;
      shaftMat.uniforms.uTime.value = st.time;
      shaftMat.uniforms.uStrength.value = st.shafts * 1.6;
      shafts.forEach((m) => (m.visible = st.shafts > 0.001));
      // Leaves by the lens.
      const cam = st.cam;
      cam.getWorldQuaternion(q);
      r.set(1, 0, 0).applyQuaternion(q);
      u.set(0, 1, 0).applyQuaternion(q);
      f.set(0, 0, -1).applyQuaternion(q);
      const tanH = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
      leaves.forEach((m, i) => {
        const d = m.userData as { nx: number; ny: number; depth: number; size: number; rot: number; ph: number };
        const D = st.dist * d.depth;
        const hh = D * tanH;
        const ww = hh * cam.aspect;
        const sway = Math.sin(st.time * 0.6 + d.ph);
        v.copy(cam.position)
          .addScaledVector(f, D)
          .addScaledVector(r, d.nx * ww + sway * 0.04 * ww)
          .addScaledVector(u, d.ny * hh + Math.cos(st.time * 0.45 + d.ph) * 0.03 * hh);
        m.position.copy(v);
        m.quaternion.copy(q);
        e.set(0.3 * sway, 0.5 * Math.sin(st.time * 0.3 + d.ph), d.rot + 0.12 * sway);
        m.quaternion.multiply(q2.setFromEuler(e));
        m.scale.setScalar(d.size * hh * 0.55);
        leafMats[i].opacity = st.leaves * 0.92;
        m.visible = st.leaves > 0.001;
      });
    },
    dispose() {
      [halo, sheen, pool].forEach((m) => m.geometry.dispose());
      [haloMat, sheenMat, poolMat, shaftMat].forEach((m) => m.dispose());
      shaftGeo.dispose();
      leafGeo.dispose();
      leafTex.dispose();
      leafMats.forEach((m) => m.dispose());
    },
  };
}
