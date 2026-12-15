/**
 * The world the line runs through: the path itself, the neon line drawn
 * along it, floating rock in the first stretch, grassy ground from Voice of
 * Calling to the poker table, dust everywhere, and a horizon behind the ring.
 *
 * Everything is built once; the scene only moves uniforms and a few matrices
 * per frame.
 */
import * as THREE from "three";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const GROUND_Y = -4.4;

/** Where each stop's set piece stands, in order. The last is the ring's centre. */
export const STATIONS = [
  V(2, 0.4, -30), // Penn
  V(-3, 1.4, -66), // Amazon
  V(1, -2.9, -104), // Voice of Calling
  V(-2, -3.0, -138), // A cappella
  V(2.4, -2.7, -172), // Basketball
  V(-1, -3.3, -206), // Poker
  V(0, 0.6, -246), // Contact: the ring
];
export const RING_R = 3.4;

/** The line starts at the card's right edge. */
export const CARD = { w: 2.25, h: 3.15 };
const START = V(CARD.w / 2 + 0.02, 0, 0);

function controlPoints() {
  const S = STATIONS;
  const c = S[6];
  const ring: THREE.Vector3[] = [];
  // Enter at the bottom and go once round, finishing just in front of where it began.
  for (let k = 0; k <= 8; k++) {
    const a = -Math.PI / 2 + (k / 8) * Math.PI * 2;
    ring.push(V(c.x + Math.cos(a) * RING_R, c.y + Math.sin(a) * RING_R, c.z + 0.02 * k));
  }
  return [
    START,
    V(1.8, 0.25, -5),
    V(2.9, 0.7, -13),
    V(2.6, 0.55, -22),
    S[0],
    V(1.2, 0.6, -39),
    V(-1.5, 1.2, -49),
    V(-3.2, 1.6, -58),
    S[1],
    V(-2.5, 1.0, -75),
    V(-0.6, -0.7, -85),
    V(1.1, -2.2, -95),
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
    V(-0.4, -1.6, -234),
    ...ring,
  ];
}

export const PATH = new THREE.CatmullRomCurve3(controlPoints(), false, "centripetal", 0.5);
PATH.arcLengthDivisions = 6000;
export const LENGTH = PATH.getLength();

/** Arc-length position (0..1) nearest to a point. */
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

/** Each station's position along the line; for the ring, where the line enters it. */
export const STATION_U = STATIONS.map((s, i) =>
  i === 6 ? nearestU(V(s.x, s.y - RING_R, s.z), 0.85, 1) : nearestU(s, i === 0 ? 0 : 0.05, i === 5 ? 0.95 : 1)
);

// ── the line ────────────────────────────────────────────────────────────────
const LINE_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const LINE_FRAG = /* glsl */ `
varying vec2 vUv;
uniform float uHead;
uniform float uTime;
uniform float uLen;
uniform vec3 uColor;
uniform float uHalo;
void main() {
  float d = (uHead - vUv.x) * uLen;
  if (d < 0.0) discard;
  float flow = 0.5 + 0.5 * sin(vUv.x * uLen * 0.8 - uTime * 2.6);
  float pulse = smoothstep(0.92, 1.0, sin(vUv.x * uLen * 0.12 - uTime * 1.1));
  float tip = exp(-d * 0.7);
  if (uHalo > 0.5) {
    float a = (0.12 + 0.06 * flow + 0.2 * pulse + 0.35 * tip) * smoothstep(0.0, 0.4, d + 0.4);
    gl_FragColor = vec4(uColor * a, a);
    return;
  }
  vec3 c = uColor * (1.6 + 0.5 * flow + 1.4 * pulse) + vec3(1.0, 0.85, 0.75) * tip * 4.0;
  gl_FragColor = vec4(c, 1.0);
}`;

export function makeLine(color: THREE.Color, lite: boolean) {
  const segs = lite ? 2400 : 4200;
  const core = new THREE.TubeGeometry(PATH, segs, 0.028, 8, false);
  const halo = new THREE.TubeGeometry(PATH, Math.round(segs / 2), 0.14, 8, false);
  const uniforms = () => ({
    uHead: { value: 0 },
    uTime: { value: 0 },
    uLen: { value: LENGTH },
    uColor: { value: color.clone() },
    uHalo: { value: 0 },
  });
  const coreMat = new THREE.ShaderMaterial({ vertexShader: LINE_VERT, fragmentShader: LINE_FRAG, uniforms: uniforms(), toneMapped: false });
  const haloU = uniforms();
  haloU.uHalo.value = 1;
  const haloMat = new THREE.ShaderMaterial({
    vertexShader: LINE_VERT,
    fragmentShader: LINE_FRAG,
    uniforms: haloU,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(core, coreMat), new THREE.Mesh(halo, haloMat));
  return {
    group,
    set(head: number, time: number) {
      coreMat.uniforms.uHead.value = head;
      haloMat.uniforms.uHead.value = head;
      coreMat.uniforms.uTime.value = time;
      haloMat.uniforms.uTime.value = time;
    },
    dispose() {
      core.dispose();
      halo.dispose();
      coreMat.dispose();
      haloMat.dispose();
    },
  };
}

/** A soft round glow, for the line's head and the dust. */
export function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.55)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ── seeded random ──────────────────────────────────────────────────────────
export function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const _t = new THREE.Vector3();
const _n = new THREE.Vector3();
const _b = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
/** A point off the path at u, at distance r and angle a around it. */
function offPath(u: number, r: number, a: number, out: THREE.Vector3) {
  PATH.getPointAt(u, out);
  PATH.getTangentAt(u, _t);
  _n.crossVectors(_t, UP).normalize();
  _b.crossVectors(_n, _t).normalize();
  return out.addScaledVector(_n, Math.cos(a) * r).addScaledVector(_b, Math.sin(a) * r);
}

// ── rocks ──────────────────────────────────────────────────────────────────
function rockGeometry(seed: number) {
  const g = new THREE.IcosahedronGeometry(1, 3);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const r = rng(seed);
  const k = [r() * 6, r() * 6, r() * 6];
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n =
      0.75 +
      0.18 * Math.sin(v.x * 2.1 + k[0]) * Math.cos(v.y * 1.7 + k[1]) +
      0.12 * Math.sin(v.z * 3.3 + k[2] + v.x) +
      0.06 * Math.sin(v.y * 7.0 + v.z * 5.0);
    v.multiplyScalar(n);
    v.y *= 0.82;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export interface Rocks {
  meshes: THREE.InstancedMesh[];
  update(time: number): void;
  dispose(): void;
}

export function makeRocks(lite: boolean): Rocks {
  const count = lite ? 70 : 150;
  const r = rng(7);
  const mat = new THREE.MeshStandardMaterial({ color: "#3b3634", roughness: 0.93, metalness: 0, flatShading: true });
  const geos = [rockGeometry(3), rockGeometry(11), rockGeometry(29)];
  const per = Math.ceil(count / geos.length);
  const items: { mesh: number; i: number; pos: THREE.Vector3; s: number; rot: THREE.Euler; spin: THREE.Vector3 }[] = [];
  const meshes = geos.map((g) => new THREE.InstancedMesh(g, mat, per));
  const p = new THREE.Vector3();
  let placed = 0;
  let guard = 0;
  while (placed < per * geos.length && guard++ < 5000) {
    // Mostly the space stretch (Penn, Amazon), some round the ring.
    const u = r() < 0.82 ? 0.004 + r() * 0.36 : 0.86 + r() * 0.14;
    const near = r() < 0.18;
    const rad = near ? 1.4 + r() * 1.6 : 3 + r() * 11;
    offPath(u, rad, r() * Math.PI * 2, p);
    if (p.y < GROUND_Y + 1.2 && u > 0.3) continue;
    // Keep clear of the set pieces and the card.
    if (STATIONS.some((s, k) => s.distanceTo(p) < (k === 6 ? RING_R + 2 : 4.2)) || p.length() < 3.2) continue;
    const m = placed % geos.length;
    const i = Math.floor(placed / geos.length);
    const s = near ? 0.18 + r() * 0.35 : 0.3 + Math.pow(r(), 2) * 1.8;
    items.push({
      mesh: m,
      i,
      pos: p.clone(),
      s,
      rot: new THREE.Euler(r() * 6, r() * 6, r() * 6),
      spin: new THREE.Vector3((r() - 0.5) * 0.12, (r() - 0.5) * 0.12, (r() - 0.5) * 0.08),
    });
    placed++;
  }
  meshes.forEach((m) => {
    m.count = 0;
    m.castShadow = false;
    m.frustumCulled = false;
  });
  items.forEach((it) => (meshes[it.mesh].count = Math.max(meshes[it.mesh].count, it.i + 1)));
  const o = new THREE.Object3D();
  const update = (time: number) => {
    for (const it of items) {
      o.position.copy(it.pos);
      o.position.y += Math.sin(time * 0.25 + it.i) * 0.06;
      o.rotation.set(it.rot.x + it.spin.x * time, it.rot.y + it.spin.y * time, it.rot.z + it.spin.z * time);
      o.scale.setScalar(it.s);
      o.updateMatrix();
      meshes[it.mesh].setMatrixAt(it.i, o.matrix);
    }
    meshes.forEach((m) => (m.instanceMatrix.needsUpdate = true));
  };
  update(0);
  return {
    meshes,
    update,
    dispose() {
      geos.forEach((g) => g.dispose());
      mat.dispose();
    },
  };
}

// ── dust ───────────────────────────────────────────────────────────────────
const DUST_VERT = /* glsl */ `
attribute float aSeed;
uniform float uTime;
uniform float uSize;
varying float vA;
void main() {
  vec3 p = position;
  p.x += sin(uTime * 0.21 + aSeed * 6.0) * 0.35;
  p.y += sin(uTime * 0.17 + aSeed * 9.0) * 0.28 + uTime * 0.03 * (aSeed - 0.5);
  p.z += cos(uTime * 0.19 + aSeed * 4.0) * 0.3;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (0.4 + aSeed) * (12.0 / -mv.z);
  vA = (0.25 + 0.75 * fract(aSeed * 13.7)) * (0.6 + 0.4 * sin(uTime * 0.8 + aSeed * 30.0));
}`;
const DUST_FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uColor;
varying float vA;
void main() {
  float a = texture2D(uMap, gl_PointCoord).a * vA;
  gl_FragColor = vec4(uColor * a, a);
}`;

export function makeDust(lite: boolean, map: THREE.Texture) {
  const count = lite ? 1100 : 3000;
  const r = rng(91);
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  const p = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    offPath(r(), 0.4 + Math.pow(r(), 0.7) * 9, r() * Math.PI * 2, p);
    pos.set([p.x, p.y, p.z], i * 3);
    seed[i] = r();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    vertexShader: DUST_VERT,
    fragmentShader: DUST_FRAG,
    uniforms: { uTime: { value: 0 }, uSize: { value: lite ? 7 : 9 }, uMap: { value: map }, uColor: { value: new THREE.Color(1.3, 1.15, 1.05) } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const points = new THREE.Points(g, mat);
  points.frustumCulled = false;
  return { points, mat, dispose: () => (g.dispose(), mat.dispose()) };
}

// ── ground and grass ───────────────────────────────────────────────────────
export function makeGround(lite: boolean) {
  const group = new THREE.Group();
  const soilTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const x = c.getContext("2d")!;
    x.fillStyle = "#1a1714";
    x.fillRect(0, 0, 256, 256);
    const r = rng(5);
    for (let i = 0; i < 2200; i++) {
      const v = 18 + r() * 30;
      x.fillStyle = `rgba(${v},${v * 0.9},${v * 0.8},${0.25 + r() * 0.4})`;
      x.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1 + r() * 3);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(40, 70);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const soil = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 190),
    new THREE.MeshStandardMaterial({ color: "#2a2520", map: soilTex, roughness: 1, metalness: 0 })
  );
  soil.rotation.x = -Math.PI / 2;
  soil.position.set(0, GROUND_Y, -158);
  soil.receiveShadow = true;
  group.add(soil);

  // Blades: a tapered strip, bending with the wind.
  const blade = new THREE.BufferGeometry();
  const segs = 3;
  const verts: number[] = [];
  const cols: number[] = [];
  const idx: number[] = [];
  for (let k = 0; k <= segs; k++) {
    const y = k / segs;
    const w = 0.035 * (1 - y * 0.92);
    verts.push(-w, y, 0, w, y, 0);
    const c = 0.25 + 0.75 * y;
    cols.push(c, c, c, c, c, c);
    if (k < segs) {
      const a = k * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  blade.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  blade.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  blade.setIndex(idx);
  blade.computeVertexNormals();

  const time = { value: 0 };
  const mat = new THREE.MeshStandardMaterial({ color: "#3c5a32", vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float hh = position.y * position.y;
        vec3 wp = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);
        transformed.x += (sin(uTime * 1.3 + wp.x * 0.6 + wp.z * 0.35) * 0.09 + sin(uTime * 2.7 + wp.z) * 0.03) * hh;
        transformed.z += cos(uTime * 1.1 + wp.x * 0.4) * 0.05 * hh;`
      );
  };
  const count = lite ? 3200 : 11000;
  const grass = new THREE.InstancedMesh(blade, mat, count);
  const r = rng(17);
  const o = new THREE.Object3D();
  const p = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const u = 0.36 + r() * 0.52;
    PATH.getPointAt(u, p);
    const side = (r() - 0.5) * 2;
    o.position.set(p.x + side * (1 + r() * 9), GROUND_Y, p.z + (r() - 0.5) * 4);
    o.rotation.set(0, r() * Math.PI, (r() - 0.5) * 0.25);
    const h = 0.35 + Math.pow(r(), 1.5) * 0.9;
    o.scale.set(1 + r(), h, 1);
    o.updateMatrix();
    grass.setMatrixAt(i, o.matrix);
  }
  grass.frustumCulled = false;
  group.add(grass);
  return {
    group,
    time,
    dispose() {
      soil.geometry.dispose();
      (soil.material as THREE.Material).dispose();
      soilTex.dispose();
      blade.dispose();
      mat.dispose();
    },
  };
}

/** A wide glow behind the ring, where the line comes to rest. */
export function makeHorizon() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(256, 256, 0, 256, 256, 300);
  g.addColorStop(0, "rgba(255,60,50,0.9)");
  g.addColorStop(0.35, "rgba(160,20,20,0.35)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 45),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })
  );
  const s = STATIONS[6];
  m.position.set(s.x, s.y - 6, s.z - 30);
  return { mesh: m, dispose: () => (m.geometry.dispose(), (m.material as THREE.Material).dispose(), tex.dispose()) };
}
