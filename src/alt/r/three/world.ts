/**
 * The world the sword flies through: one long night over wet, reflective
 * ground, with mist lying on it, distant ridges for depth, a shaft of light
 * standing over every stop, and embers in each stop's colour.
 *
 * The path is not drawn: it is only where the sword goes. Everything here is
 * built once; the scene moves uniforms and a few matrices per frame.
 */
import * as THREE from "three";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const GROUND_Y = -4.4;

/** Where each stop's set piece stands, in order. The last is where the sword plants itself. */
export const STATIONS = [
  V(2, -2.5, -30), // Penn
  V(-3, -2.1, -66), // Amazon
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
  /** Where the old fourth stop stood: the path still runs through it. */
  const MID = V(1, -2.9, -104);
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
    MID,
    V(0.6, -3.0, -115),
    V(-1.2, -3.1, -127),
    S[2],
    V(-1.4, -3.0, -151),
    V(0.8, -2.8, -162),
    S[3],
    V(2.2, -2.9, -185),
    V(0.5, -3.2, -196),
    S[4],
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
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 300, lite ? 1 : 2, lite ? 1 : 2), mat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, GROUND_Y, -130);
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
