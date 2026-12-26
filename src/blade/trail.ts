/**
 * What the sword leaves in the air.
 *
 * Wake: a ribbon off the end of the grip, for travel. Arc: the surface the
 * blade itself sweeps through a cut, a brush stroke that starts wet and
 * bright and breaks into bristles. Both are rebuilt each frame from where the
 * sword was, so they follow slow motion and rewind with everything else.
 */
import * as THREE from "three";
import { GRIP, LENGTH, type Finish } from "./katana";
import { newPose, type Pose } from "./kata";

export interface Ink {
  core: [number, number, number];
  body: [number, number, number];
  tail: [number, number, number];
  /** 0: light, added to the picture. 1: ink, laid over it. */
  solid: number;
}
/** Black ink, still wet, with vermilion in it. */
export const SUMI: Ink = { core: [1.7, 0.2, 0.04], body: [0.3, 0.014, 0.003], tail: [0.005, 0.0045, 0.005], solid: 1 };
/** The same, burning off the blade: mostly black. */
export const SOOT: Ink = { core: [1.1, 0.075, 0.012], body: [0.2, 0.007, 0.0015], tail: [0.006, 0.005, 0.005], solid: 1 };
export const FLAME: Ink = { core: [2.3, 2.9, 3.9], body: [0.05, 0.26, 1.35], tail: [0.004, 0.012, 0.075], solid: 0.8 };
export type { Finish };
const FRAG = /* glsl */ `
varying float vA, vB, vS; uniform vec3 uCore, uBody, uTail; uniform float uSolid, uSeed, uK, uWake;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){
  float a = clamp(vA, 0., 1.), b = vB;
  float lo, hi, line;
  if (uWake > .5) { float w = pow(1. - a, 1.4); float d = abs(b - .5) * 2.; lo = d / max(w, .02); hi = 1.; line = 1. - smoothstep(.0, .5, lo); if (lo > 1.) discard; }
  else { lo = mix(.1, .985, pow(a, .62)); if (b < lo) discard; line = smoothstep(.965, .995, b) * (1. - a * .6) + (1. - smoothstep(.0, .035, a)) * .7 * smoothstep(.1, .5, b); }
  // bristles run with the stroke; the older it is, the drier
  float wet = 1. - smoothstep(.06, .9, a), fine = n(vec2(b * 210., a * 4. + uSeed)), wide = n(vec2(b * 38. + uSeed, a * 1.6 + uSeed)), br = wide * .62 + fine * .38;
  float ink = smoothstep(.0, .2, br + wet * .62 - .46); float edge = uWake > .5 ? 1. - smoothstep(.55, 1., lo) : smoothstep(lo, lo + .22, b);
  ink *= edge * vS * uK; if (ink < .003) discard;
  // most of the stroke is dark ink; the light is in its rim and in a few wet hairs
  float hair = smoothstep(.66, .9, br) * wet; vec3 c = mix(uTail, uBody, uWake > .5 ? .7 * wet : hair * .9 + .22 * wet * smoothstep(.5, 1., b));
  c = mix(c, uCore, clamp(line * (uWake > .5 ? wet * .8 : .25 + .75 * wet), 0., 1.));
  float al = ink * mix(.2, .92, uSolid); gl_FragColor = vec4(c * ink, al);
}`;
export class Trail {
  mesh: THREE.Mesh;
  /** How far back it reaches, seconds. */
  span = 0.2;
  k = 1;
  private pos: THREE.BufferAttribute;
  private spd: THREE.BufferAttribute;
  private n: number;
  private wake: boolean;
  private u;
  private P = newPose();
  private X = new THREE.Vector3();
  private Y = new THREE.Vector3();
  private T = new THREE.Vector3();
  constructor(o: { wake?: boolean; ink?: Ink; n?: number } = {}) {
    const n = (this.n = o.n ?? (o.wake ? 56 : 120)), g = new THREE.BufferGeometry(), ix: number[] = [], ink = o.ink ?? FLAME;
    this.wake = !!o.wake;
    const ab = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      ab.set([i / (n - 1), 0, i / (n - 1), 1], i * 4);
      if (i < n - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    g.setAttribute("position", (this.pos = new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage)));
    g.setAttribute("aS", (this.spd = new THREE.BufferAttribute(new Float32Array(n * 2), 1).setUsage(THREE.DynamicDrawUsage)));
    g.setAttribute("aAB", new THREE.BufferAttribute(ab, 2));
    g.setIndex(ix);
    this.u = { uCore: { value: new THREE.Vector3(...ink.core) }, uBody: { value: new THREE.Vector3(...ink.body) }, uTail: { value: new THREE.Vector3(...ink.tail) }, uSolid: { value: ink.solid }, uSeed: { value: 3.7 }, uK: { value: 1 }, uWake: { value: o.wake ? 1 : 0 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, fragmentShader: FRAG, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      vertexShader: "attribute vec2 aAB; attribute float aS; varying float vA, vB, vS; void main(){ vA = aAB.x; vB = aAB.y; vS = aS; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }
  /** `was(ago)` fills in where the sword was; false once there's nothing further back. */
  update(was: (ago: number, out: Pose) => boolean | void, cam: THREE.Camera, size = 1) {
    const { n, P, X, Y, T } = this, prev = new THREE.Vector3(), dt = this.span / (n - 1);
    let any = false, live = 1;
    this.u.uK.value = this.k;
    if (this.k < 0.004) return void (this.mesh.visible = false);
    for (let i = 0; i < n; i++) {
      if (was(i * dt, P) === false) live = 0;
      const scale = size * P.s;
      X.set(1, 0, 0).applyQuaternion(P.q);
      Y.set(0, 1, 0).applyQuaternion(P.q);
      if (this.wake) {
        const end = T.copy(P.p).addScaledVector(X, -GRIP * scale);
        const v = i ? prev.distanceTo(end) / dt : 0;
        const side = X.crossVectors(Y.copy(cam.position).sub(end), i ? prev.clone().sub(end) : X).normalize().multiplyScalar(0.02 * scale);
        this.pos.setXYZ(i * 2, end.x - side.x, end.y - side.y, end.z - side.z);
        this.pos.setXYZ(i * 2 + 1, end.x + side.x, end.y + side.y, end.z + side.z);
        const s = live * THREE.MathUtils.smoothstep(v, 0.08, 0.9);
        this.spd.setX(i * 2, s);
        this.spd.setX(i * 2 + 1, s);
        any ||= s > 0;
        prev.copy(end);
        if (i === 1) {
          // the first pair takes its direction from the second
          this.spd.setX(0, s);
          this.spd.setX(1, s);
        }
      } else {
        const L = LENGTH * scale, rise = (LENGTH * LENGTH * scale) / 7.1;
        this.pos.setXYZ(i * 2, P.p.x + X.x * L * 0.06, P.p.y + X.y * L * 0.06, P.p.z + X.z * L * 0.06);
        const tx = P.p.x + X.x * L + Y.x * rise, ty = P.p.y + X.y * L + Y.y * rise, tz = P.p.z + X.z * L + Y.z * rise;
        this.pos.setXYZ(i * 2 + 1, tx, ty, tz);
        T.set(tx, ty, tz);
        const v = i ? prev.distanceTo(T) / dt / scale : 0, s = live * THREE.MathUtils.smoothstep(v, 3.5, 13);
        this.spd.setX(i * 2, s);
        this.spd.setX(i * 2 + 1, s);
        if (i === 1) {
          this.spd.setX(0, s);
          this.spd.setX(1, s);
        }
        any ||= s > 0;
        prev.copy(T);
      }
    }
    this.pos.needsUpdate = this.spd.needsUpdate = true;
    this.mesh.visible = any;
  }
  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
/**
 * The air round a blade that means it: tongues of cel-shaded flame, three
 * flat tones and a dark rim, streaming off the steel upward and away from
 * wherever it's going.
 */
export class Aura {
  mesh: THREE.Mesh;
  private u;
  private X = new THREE.Vector3();
  private S = new THREE.Vector3();
  private V = new THREE.Vector3();
  private F = new THREE.Vector3();
  constructor(ink: Ink = FLAME) {
    this.u = { uTime: { value: 0 }, uK: { value: 0 }, uUp: { value: new THREE.Vector2(0, 1) }, uHead: { value: 1 }, uCore: { value: new THREE.Vector3(...ink.core) }, uBody: { value: new THREE.Vector3(...ink.body) }, uTail: { value: new THREE.Vector3(...ink.tail) }, uSolid: { value: ink.solid } };
    const g = new THREE.PlaneGeometry(1, 1, 24, 1);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...this.u, uA: { value: new THREE.Vector3() }, uX: { value: new THREE.Vector3() }, uN: { value: new THREE.Vector3() }, uL: { value: new THREE.Vector2() } },
      side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      vertexShader: "uniform vec3 uA, uX, uN; uniform vec2 uL; varying vec2 vP; varying float vT; void main(){ vT = position.x + .5; float x = mix(-.28, 1.22, vT); float y = position.y * 2.; vP = vec2(x * uL.x, y * uL.y); gl_Position = projectionMatrix * viewMatrix * vec4(uA + uX * vP.x + uN * vP.y, 1.); }",
      fragmentShader: /* glsl */ `
varying vec2 vP; varying float vT; uniform float uTime, uK, uSolid, uHead; uniform vec2 uUp, uL; uniform vec3 uCore, uBody, uTail;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec2 p = vP / uL.x; float Lb = 1.; float cx = clamp(p.x, .02, Lb); vec2 d = p - vec2(cx, cx * cx * .1); float r = length(d);
  float lift = dot(normalize(d + 1e-4), normalize(uUp + 1e-4)) * .5 + .5; vec2 up = normalize(uUp + 1e-4), sd = vec2(-up.y, up.x); vec2 q = vec2(dot(p, sd) * 21., dot(p, up) * 6.5 - uTime * 4.4); q.x += (n(q * .6 + 9.) - .5) * 1.6;
  float t = n(q) * .62 + n(q * 2.1 + 3.) * .3 + n(q * 4.3) * .08; float reach = uK * (.02 + .17 * lift * lift * (.45 + .95 * n(vec2(p.x * 9. - uTime * 1.6, 2.))));
  float f = 1. - r / max(reach, 1e-3) + (t - .5) * 1.5 * smoothstep(0., .5, r / max(reach, 1e-3)); f *= smoothstep(-.02, .1, p.x) ;
  float o = smoothstep(.0, .025, f); if (o < .01) discard; vec3 c = uTail * .25; c = mix(c, uBody * .32, step(.10, f)); c = mix(c, uBody * .95, step(.38, f)); c = mix(c, uBody * 1.3 + uCore * .2, step(.68, f)); c = mix(c, uCore * .8, step(.9, f));
  float a = o * mix(.35, .95, uSolid) * min(1., uK * 3.); gl_FragColor = vec4(c * o * min(1., uK * 2.5), a); }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }
  update(P: Pose, vel: THREE.Vector3, k: number, time: number, cam: THREE.Camera, scale = 1) {
    this.mesh.visible = k > 0.01;
    if (!this.mesh.visible) return;
    const m = (this.mesh.material as THREE.ShaderMaterial).uniforms, { X, S, V, F } = this, L = LENGTH * scale;
    X.set(1, 0, 0).applyQuaternion(P.q);
    V.copy(cam.position).sub(P.p).normalize();
    S.crossVectors(V, X).normalize();
    // the blade's own curve, as seen: which side of the sheet its back is on
    const back = F.set(0, 1, 0).applyQuaternion(P.q).dot(S);
    if (back < 0) S.negate();
    m.uA.value.copy(P.p);
    m.uX.value.copy(X);
    m.uN.value.copy(S);
    m.uL.value.set(L, L * 0.34);
    m.uK.value = k;
    m.uTime.value = time;
    F.set(0, 1, 0).addScaledVector(vel, -0.22);
    m.uUp.value.set(F.dot(X), F.dot(S)).clampLength(0, 1.6);
  }
  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
