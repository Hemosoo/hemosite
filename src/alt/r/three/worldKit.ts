/**
 * What the worlds beyond the bamboo are built from: the noise their skies and
 * mists read, a mason for flat-faced buildings, soft lights, banks of mist and
 * beams. See worlds.ts for how a world is framed and brought up.
 */
import * as THREE from "three";
import { rng } from "./world";

export const COMMON = /* glsl */ `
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
export function worldNoise() {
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

// ── building things ────────────────────────────────────────────────────────
/** What a face is: a wall with windows, plain stone, a roof, a lit clock, cloth. */
export const WALL = 0;
export const STONE = 1;
export const ROOF = 2;
export const CLOCK = 3;
export const RED = 4;
export const BLUE = 5;
export const DOOR = 6;

/** Collects flat faces into one mesh: a place is one draw call. */
export class Mason {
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

export const BUILT_VERT = /* glsl */ `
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

// ── things that glow, in one kind of quad ──────────────────────────────────
/** Soft round lights that face the lens: lamps, windows' halos, spot heads. */
export const GLOW_VERT = /* glsl */ `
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
export const GLOW_FRAG = /* glsl */ `
uniform float uShow;
varying vec2 vQ;
varying vec3 vC;
void main() {
  float d = length(vQ);
  if (d > 1.0) discard;
  float a = pow(1.0 - d, 2.6) * 0.55 + smoothstep(0.13, 0.07, d) * 1.6;
  gl_FragColor = vec4(vC * a * uShow, 1.0);
}`;
export type Light = { x: number; y: number; z: number; s: number; c: THREE.Color; p: number };
export function glowGeometry(list: Light[]) {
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
export const MIST_FRAG = /* glsl */ `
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
export const UV_VERT = "varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";

/** A beam from the rig: a long soft wedge, sweeping. */
export const BEAM_VERT = /* glsl */ `
attribute vec4 aAt; // the lamp; a, its phase
attribute vec4 aTint; // colour; a, its reach
uniform float uTime;
uniform float uSweep;
varying vec2 vQ;
varying vec3 vC;
void main() {
  float t = position.y + 0.5;
  float ph = aAt.w;
  float pan = sin(uTime * 0.42 + ph * 1.9) * 0.55 * uSweep + sin(ph * 5.0) * 0.18;
  vec3 dir = normalize(vec3(sin(pan), -0.42 - 0.24 * sin(uTime * 0.31 * uSweep + ph), 0.55 + 0.3 * cos(ph * 3.0)));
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
export const BEAM_FRAG = /* glsl */ `
varying vec2 vQ;
varying vec3 vC;
${COMMON}
void main() {
  float x = 1.0 - abs(vQ.x);
  float dust = 0.6 + 0.8 * cloud(vec2(vQ.x * 0.12 + uTime * 0.01, vQ.y * 0.5 - uTime * 0.02));
  float a = x * x * (1.0 - vQ.y) * (1.0 - vQ.y) * smoothstep(0.0, 0.015, vQ.y) * dust;
  gl_FragColor = vec4(vC * a * 0.62 * uShow, 1.0);
}`;

/** Beams from lamps at `at` (x, y, z, phase each), in `tint` (colour, reach each). */
export function beamGeometry(at: number[], tint: number[]) {
  const q = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = q.index;
  g.setAttribute("position", q.attributes.position);
  g.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
  g.setAttribute("aTint", new THREE.InstancedBufferAttribute(new Float32Array(tint), 4));
  g.instanceCount = at.length / 4;
  return g;
}

/** What a place is given to build itself with. */
export interface Site {
  /** Adds a mesh to the place, wired to the world's clock, haze and noise. */
  mesh(g: THREE.BufferGeometry, m: THREE.ShaderMaterialParameters, order?: number, uniforms?: Record<string, { value: unknown }>): THREE.Mesh;
  mist(z: number, y: number, w: number, h: number, tint: string, seed: number): void;
  lamps: Light[];
  r: () => number;
  lite: boolean;
}
/** Additive, for light. */
export const GLOWS = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const;
