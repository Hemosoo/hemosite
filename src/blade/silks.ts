/**
 * Five silks tied through the ring of the sword: blue, red, white, black and
 * gold. Each is a line of points with weight and drag, blown about and pulled
 * along by the ring; the cloth itself is hung on that line in the shader,
 * gathered where it's tied and rippling more the further it gets.
 *
 * Everything is in proportion to the sword, so they behave the same whether
 * it's in your hand or filling a room. For the opening they can be led along
 * a path, and let go.
 */
import * as THREE from "three";
import { GRIP } from "./dragon";
import type { Pose } from "./kata";

export const SILKS = ["#164a8f", "#c4231f", "#efe6d6", "#15141a", "#e2a01c"];
const K = SILKS.length, N = 28, ALONG = 96, ACROSS = 10, H = 1 / 100;
/** Length and width of a silk, for a sword of size 1. */
const LONG = 0.74, WIDE = 0.07;

export interface Lead {
  /** 1: held to the path. 0: free. */
  k: number;
  /** Silk i, a share t of the way along it. */
  at(i: number, t: number, out: THREE.Vector3): void;
  /** Its width there, metres. */
  wide: number;
}
const SURF = /* glsl */ `
uniform sampler2D uLine; uniform float uW, uSwim, uTime2; attribute vec3 aAt; varying vec2 vS; varying vec3 vCol; uniform vec3 uCol[${K}];
vec4 line(float t, float row){ float x = t * ${(N - 1).toFixed(1)}; float i = floor(min(x, ${(N - 1.001).toFixed(3)})), f = x - i; int r = int(row);
  vec4 a = texelFetch(uLine, ivec2(int(max(i - 1., 0.)), r), 0), b = texelFetch(uLine, ivec2(int(i), r), 0), c = texelFetch(uLine, ivec2(int(i) + 1, r), 0), d = texelFetch(uLine, ivec2(int(min(i + 2., ${(N - 1).toFixed(1)})), r), 0);
  return .5 * (2. * b + (c - a) * f + (2. * a - 5. * b + 4. * c - d) * f * f + (3. * b - a - 3. * c + d) * f * f * f); }
vec3 silk(float u, float t, float id){ vec4 c = line(t, id * 2.); vec3 s = line(t, id * 2. + 1.).xyz, tan = normalize(line(min(1., t + .008), id * 2.).xyz - line(max(0., t - .008), id * 2.).xyz + 1e-6); s = normalize(s - tan * dot(s, tan) + 1e-6); vec3 q = cross(tan, s);
  float r = c.w / uW, d = r * .52, f = id * 2.4; float w = uW * min(1., pow(max(r, 0.) / 2.8, .75) + .035), amp = min(1., r / 2.7) * uSwim, T = uTime2;
  float pl = (sin(u * 7. + d * 1.1 + f) * .075 + sin(u * 3.1 - d * 2.3 + f * 1.7 + T * 1.3) * .115 + sin(d * 4.2 + u * 1.6 + f * 2.3 - T * 2.1) * .058 + sin(d * 9. + u * 4. + f * .7 - T * 3.) * .018) * amp + .17 * u * u * sin(d * .9 + f * 1.3) * amp + max(0., 1. - r / 2.) * .02 * sin(u * 12. + f);
  return c.xyz + s * (u * w * .5 * (1. - .10 * abs(sin(d * 1.7 + f)) * amp)) + q * pl * uW; }
`;
export class Silks {
  mesh: THREE.Mesh;
  private data = new Float32Array(N * K * 2 * 4);
  private tex = new THREE.DataTexture(this.data, N, K * 2, THREE.RGBAFormat, THREE.FloatType);
  private P = new Float32Array(N * K * 3);
  private O = new Float32Array(N * K * 3);
  private u = { uLine: { value: this.tex }, uW: { value: WIDE }, uSwim: { value: 0.6 }, uTime2: { value: 0 }, uCol: { value: SILKS.map((c) => new THREE.Color(c)) }, uFill: { value: 0 } };
  private set = false;
  private was = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 1 };
  private acc = 0;
  private mat: THREE.MeshStandardMaterial;
  constructor() {
    const n = (ALONG + 1) * (ACROSS + 1) * K, at = new Float32Array(n * 3), ix: number[] = [];
    let v = 0;
    for (let k = 0; k < K; k++)
      for (let i = 0; i <= ALONG; i++)
        for (let j = 0; j <= ACROSS; j++, v++) {
          // closer together where it's gathered
          at.set([(j / ACROSS) * 2 - 1, (i / ALONG) ** 1.25, k], v * 3);
          if (i < ALONG && j < ACROSS) ix.push(v, v + 1, v + ACROSS + 1, v + 1, v + ACROSS + 2, v + ACROSS + 1);
        }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    g.setAttribute("aAt", new THREE.BufferAttribute(at, 3));
    g.setIndex(ix);
    const m = (this.mat = new THREE.MeshStandardMaterial({ roughness: 0.36, side: THREE.DoubleSide })), depth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
    m.name = "silk";
    const place = "vec3 transformed = silk(aAt.x, aAt.y, aAt.z);";
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader
        .replace("#include <common>", `#include <common>\n${SURF}`)
        .replace("#include <beginnormal_vertex>", "vec3 s0 = silk(aAt.x, aAt.y, aAt.z), objectNormal = normalize(cross(silk(aAt.x + .04, aAt.y, aAt.z) - s0, silk(aAt.x, min(1., aAt.y + .006), aAt.z) - silk(aAt.x, aAt.y - .002, aAt.z)) + 1e-9); vCol = uCol[int(aAt.z)]; vS = vec2(aAt.x * .5, line(aAt.y, aAt.z * 2.).w / uW);")
        .replace("#include <begin_vertex>", "vec3 transformed = s0;");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vS; varying vec3 vCol; uniform float uFill; float weave;")
        // scales woven in: the same thread, turned, so they only show in the light
        .replace("#include <map_fragment>", /* glsl */ `
 { vec2 p = vS * 7.; float far = smoothstep(.22, .7, max(fwidth(p.x), fwidth(p.y))); weave = 0.; float row = floor(p.y);
   for (float k = -1.; k < 1.5; k++) for (float j = -1.; j < 1.5; j++) { float r = row + k; vec2 c = vec2(floor(p.x) + j + .5 * mod(r, 2.) + .25, r + .5); float d = length((p - c) * vec2(1., .8)) / .62; if (d < 1. && p.y < c.y + .02) weave = .55 + .45 * step(.28, abs(fract(d * 3.) - .5)); }
   weave = mix(weave, .62, far); diffuseColor.rgb = vCol * mix(1., .76, weave); diffuseColor.rgb += vec3(.03, .027, .036) * weave * step(vCol.r + vCol.g + vCol.b, .06); }`)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(.30, .56, weave);")
        // thin enough that light comes through from behind
        .replace("#include <lights_fragment_begin>", `#include <lights_fragment_begin>
#if ( NUM_DIR_LIGHTS + NUM_SPOT_LIGHTS + NUM_POINT_LIGHTS ) > 0
 reflectedLight.directDiffuse += max(0., -dot(geometryNormal, directLight.direction)) * directLight.color * diffuseColor.rgb * .17;
#endif`)
        .replace("#include <lights_fragment_maps>", "#include <lights_fragment_maps>\n irradiance += vec3(1., .95, .88) * uFill * (.5 + .7 * max(0., dot(geometryNormal, normalize(vec3(-.4, .6, .7)))));")
        .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n reflectedLight.directSpecular *= mix(vec3(.35), vCol * 1.2, .6); reflectedLight.indirectSpecular *= mix(vec3(.3), vCol, .7);")
        // and the raised threads catch it at the edges
        .replace("#include <opaque_fragment>", " { float rim = pow(1. - abs(dot(normalize(vViewPosition), normal)), 3.); outgoingLight += (vCol * .8 + .12) * rim * (reflectedLight.indirectDiffuse + reflectedLight.directDiffuse) * .7; }\n#include <opaque_fragment>");
    };
    depth.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${SURF}`).replace("#include <begin_vertex>", place);
    };
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.customDepthMaterial = depth;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }
  setEnv(t: THREE.Texture | null, k: number, fill: number) {
    if (!this.mat.envMap !== !t) this.mat.needsUpdate = true;
    this.mat.envMap = t;
    this.mat.envMapIntensity = k;
    this.u.uFill.value = fill;
  }
  /** A sudden wind, 0..1. */
  gust = 0;
  /** Somewhere else, all at once: they come along as they were. */
  carry() {
    this.jump = true;
  }
  private jump = false;
  private lead = 0;
  update(P: Pose, dt: number, time: number, cam: THREE.Camera, L: Lead | null) {
    const { P: X, O, data } = this, X1 = v1.set(1, 0, 0).applyQuaternion(P.q), s = P.s, ring = v2.copy(X1).multiplyScalar(-GRIP * s).add(P.p), back = v3.copy(X1).negate();
    const right = v4.setFromMatrixColumn(cam.matrixWorld, 0), up = v5.set(0, 1, 0), away = v6.setFromMatrixColumn(cam.matrixWorld, 2).negate();
    this.u.uTime2.value = time;
    const led = L ? L.k : 0;
    this.lead = led;
    if (!this.set || (this.jump && led <= 0)) {
      if (!this.set) {
        for (let k = 0; k < K; k++) for (let i = 0; i < N; i++) for (let a = 0; a < 3; a++) X[(k * N + i) * 3 + a] = O[(k * N + i) * 3 + a] = ring.getComponent(a) + (i / (N - 1)) * LONG * s * (right.getComponent(a) * 0.8 - up.getComponent(a) * (0.1 + k * 0.08));
      } else {
        // the same shape about the new ring
        const q = q1.copy(P.q).multiply(q2.copy(this.was.q).invert()), r = s / this.was.s;
        for (let i = 0; i < X.length; i += 3) {
          for (const A of [X, O]) t1.fromArray(A, i).sub(this.was.p).applyQuaternion(q).multiplyScalar(r).add(ring).toArray(A, i);
        }
      }
      this.set = true;
      this.jump = false;
    }

    this.acc = Math.min(this.acc + dt, 5 * H);
    const from = t2.copy(this.was.p), steps = Math.floor(this.acc / H);
    if (from.distanceTo(ring) > 6 * s) from.copy(ring);
    for (let n = 1; n <= steps; n++) {
      this.acc -= H;
      const a = t3.lerpVectors(from, ring, n / steps), T = time - (steps - n) * H;
      for (let k = 0; k < K; k++) this.step(k, a, back, right, up, away, s, T, L);
    }
    if (!steps) for (let k = 0; k < K; k++) ring.toArray(X, k * N * 3);
    this.was.p.copy(ring);
    this.was.q.copy(P.q);
    this.was.s = s;
    // ── the line, how far along it each point is, and which way its width lies ──
    const wide = (this.u.uW.value = WIDE * s + ((L?.wide ?? 0) - WIDE * s) * led);
    this.u.uSwim.value = 0.62 + 0.38 * led;
    for (let k = 0; k < K; k++) {
      let d = 0;
      const f = k * 2.4, side = t4;
      for (let i = 0; i < N; i++) {
        const j = (k * N + i) * 3, c = t1.fromArray(X, j), nx = t5.fromArray(X, i < N - 1 ? j + 3 : j), pv = t6.fromArray(X, i ? j - 3 : j), tan = nx.sub(pv).normalize();
        if (i) d += Math.hypot(X[j] - X[j - 3], X[j + 1] - X[j - 2], X[j + 2] - X[j - 1]);
        if (!i) side.crossVectors(away, tan);
        side.addScaledVector(tan, -side.dot(tan));
        if (side.lengthSq() < 1e-8) side.crossVectors(up, tan);
        side.normalize();
        const D = (d / wide) * 0.3, roll = (0.9 * Math.sin(D * 0.55 + f - time * 0.35) + 0.5 * Math.sin(D * 1.3 + f * 1.7 - time * 0.6)) * Math.min(1, D / 2), w = t6.crossVectors(tan, side), e = ((k * 2) * N + i) * 4, h = ((k * 2 + 1) * N + i) * 4, cr = Math.cos(roll), sr = Math.sin(roll);
        data[e] = c.x;
        data[e + 1] = c.y;
        data[e + 2] = c.z;
        data[e + 3] = d;
        data[h] = side.x * cr + w.x * sr;
        data[h + 1] = side.y * cr + w.y * sr;
        data[h + 2] = side.z * cr + w.z * sr;
      }
    }
    this.tex.needsUpdate = true;
  }
  private step(k: number, a: THREE.Vector3, back: THREE.Vector3, right: THREE.Vector3, up: THREE.Vector3, away: THREE.Vector3, s: number, T: number, L: Lead | null) {
    const { P: X, O } = this, led = this.lead, len = LONG * s * (1 + 0.08 * (((k * 2) % 5) - 2)), seg = len / (N - 1), j0 = k * N * 3, fan = k - 2, f = k * 2.4;
    a.toArray(X, j0);
    for (let i = 1; i < N; i++) {
      const j = j0 + i * 3, t = i / (N - 1);
      // a steady draught to one side, each silk a little lower than the last, and waves running down it
      const wx = 1.5 + 0.35 * Math.sin(T * 0.7 + f) + this.gust * 2.4, wy = -0.10 * (fan + 2) + 1.05 * Math.sin(t * 7.5 - T * 2.7 + f * 0.45) * (0.3 + t) + 0.16 * Math.sin(T * 1.1 + f * 2), wz = 0.12 * fan + 0.9 * Math.sin(t * 5.3 - T * 2.1 + f * 0.8) * (0.3 + t);
      for (let q = 0; q < 3; q++) {
        const x = X[j + q], v = (x - O[j + q]) / H, wind = (right.getComponent(q) * wx + up.getComponent(q) * wy + away.getComponent(q) * wz) * s;
        let acc = (wind - v) * 5.2 - up.getComponent(q) * 2.2 * s;
        // where it's tied it has to leave the way the ring faces
        if (i < 4) acc += back.getComponent(q) * 14 * s * (1 - i / 4);
        O[j + q] = x;
        X[j + q] = x + (v + acc * H) * H;
      }
      if (led > 0 && L) {
        L.at(k, t, g1);
        const w = 1 - Math.pow(1 - led, 0.5);
        for (let q = 0; q < 3; q++) {
          const to = g1.getComponent(q) + (right.getComponent(q) * Math.sin(t * 9 - T * 1.7 + f) + up.getComponent(q) * Math.sin(t * 6 - T * 1.2 + f * 1.3)) * 0.05 * s * Math.min(1, t * 4);
          X[j + q] += (to - X[j + q]) * w;
          O[j + q] += (to - O[j + q]) * w * 0.98;
        }
      }
    }
    if (led > 0.5) return;
    // silk doesn't stretch; let go of a longer path it draws in over a moment instead of snapping
    const give = 1 + led * 8;
    for (let it = 0; it < 5; it++)
      for (let i = 1; i < N; i++) {
        const j = j0 + i * 3, dx = X[j] - X[j - 3], dy = X[j + 1] - X[j - 2], dz = X[j + 2] - X[j - 1], d = Math.hypot(dx, dy, dz) || 1e-6, m = seg * give;
        if (d <= m) continue;
        const w = (d - m) / d, near = i === 1 ? 0 : 0.5, far = i === 1 ? 1 : 0.5;
        X[j - 3] += dx * w * near;
        X[j - 2] += dy * w * near;
        X[j - 1] += dz * w * near;
        X[j] -= dx * w * far;
        X[j + 1] -= dy * w * far;
        X[j + 2] -= dz * w * far;
      }
    // and never further from the ring than it's long
    for (let i = 1; i < N; i++) {
      const j = j0 + i * 3, dx = X[j] - X[j - 3], dy = X[j + 1] - X[j - 2], dz = X[j + 2] - X[j - 1], d = Math.hypot(dx, dy, dz) || 1e-6, m = seg * give * 1.12;
      if (d <= m) continue;
      const w = (d - m) / d;
      for (const [q, e] of [[0, dx], [1, dy], [2, dz]] as const) {
        X[j + q] -= e * w;
        O[j + q] -= e * w * 0.7;
      }
    }
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mat.dispose();
    (this.mesh.customDepthMaterial as THREE.Material).dispose();
    this.tex.dispose();
  }
}
const vec = () => new THREE.Vector3(), v1 = vec(), v2 = vec(), v3 = vec(), v4 = vec(), v5 = vec(), v6 = vec(), t1 = vec(), t2 = vec(), t3 = vec(), t4 = vec(), t5 = vec(), t6 = vec(), g1 = vec(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
