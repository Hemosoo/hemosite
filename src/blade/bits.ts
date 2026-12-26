/**
 * What a strike throws off: a wave that carries the cut away from the blade,
 * splinters that fall and lie where they land, and the mark left on a wall.
 * All of it is drawn from the time since the strike, so it can wait in mid-air.
 */
import * as THREE from "three";
import { FLAME, type Ink } from "./trail";

const N2 = /* glsl */ `
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }`;
const PRE = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor } as const;

/** The cut itself, flying: a crescent of ink with a lit rim, in the plane of the strike. */
export class Wave {
  mesh: THREE.Mesh;
  private u;
  constructor(ink: Ink = FLAME) {
    this.u = { uR: { value: 1 }, uK: { value: 0 }, uW: { value: 0.3 }, uSeed: { value: 1 }, uSpan: { value: 1.2 }, uCore: { value: new THREE.Vector3(...ink.core) }, uBody: { value: new THREE.Vector3(...ink.body) }, uTail: { value: new THREE.Vector3(...ink.tail) } };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 90, 1), new THREE.ShaderMaterial({
      ...PRE, side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: "uniform float uR, uW, uSpan; varying vec2 vP; void main(){ float a = position.x * 2. * uSpan; float t = position.y + .5; float taper = cos(position.x * 3.14159); float r = uR * (1. - uW * (1. - t) * taper); vP = vec2(position.x * 2., t); gl_Position = projectionMatrix * modelViewMatrix * vec4(sin(a) * r, cos(a) * r, 0., 1.); }",
      fragmentShader: `varying vec2 vP; uniform float uK, uSeed; uniform vec3 uCore, uBody, uTail; ${N2}
void main(){ float e = 1. - abs(vP.x), t = vP.y; float br = n(vec2(t * 60. + uSeed, vP.x * 5.)) * .6 + n(vec2(t * 190., vP.x * 9. + uSeed)) * .4; float ink = smoothstep(.0, .2, br + t * .75 * smoothstep(0., .4, e) - .5); float rim = smoothstep(.93, .985, t) * smoothstep(0., .2, e);
  vec3 c = mix(uTail, uBody, smoothstep(.55, .95, br) * .9 + .25 * t); c = mix(c, uCore * 1.3, rim); ink = max(ink, rim) * smoothstep(0., .06, e) * uK; gl_FragColor = vec4(c * ink, ink * .9); }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    this.mesh.visible = false;
  }
  /** From `o`, travelling along f in the plane with normal n, r metres out. */
  set(o: THREE.Vector3, f: THREE.Vector3, n: THREE.Vector3, r: number, k: number, wide = 0.3, span = 1.15) {
    this.mesh.visible = k > 0.003;
    if (!this.mesh.visible) return;
    const y = f.clone().addScaledVector(n, -f.dot(n)).normalize(), x = new THREE.Vector3().crossVectors(y, n);
    this.mesh.matrixAutoUpdate = false;
    this.mesh.matrix.makeBasis(x, y, n).setPosition(o);
    this.mesh.matrixWorldNeedsUpdate = true;
    this.u.uR.value = r;
    this.u.uK.value = k;
    this.u.uW.value = wide;
    this.u.uSpan.value = span;
  }
}

export interface ChipDef {
  n: number;
  /** Fill in where one starts and how it leaves. */
  each(i: number, r: () => number, p: THREE.Vector3, v: THREE.Vector3): void;
  size: [number, number];
  colours: [string, string];
  floor?: number;
  /** Long and thin (splinters), or blocky. */
  long?: number;
  g?: number;
  ambient?: number;
  drag?: number;
}
/** Solid bits, thrown once. `t` is seconds since the strike; below zero nothing shows. */
export class Chips {
  mesh: THREE.Mesh;
  u = { uT: { value: -1 }, uFloor: { value: 0 }, uG: { value: 9.8 }, uL: { value: new THREE.Vector3(0.3, 1, 0.5).normalize() }, uLc: { value: new THREE.Color(1, 0.95, 0.9) }, uAm: { value: 0.25 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uD: { value: 0.6 } };
  constructor(d: ChipDef, seed = 5) {
    let s = seed;
    const r = () => ((s = (s * 16807) % 2147483647), s / 2147483647);
    const g = new THREE.InstancedBufferGeometry(), o = new THREE.OctahedronGeometry(1, 0), P = new Float32Array(d.n * 3), V = new Float32Array(d.n * 3), R = new Float32Array(d.n * 4), S = new Float32Array(d.n * 3), p = new THREE.Vector3(), v = new THREE.Vector3();
    g.setAttribute("position", o.attributes.position);
    for (let i = 0; i < d.n; i++) {
      d.each(i, r, p, v);
      p.toArray(P, i * 3);
      v.toArray(V, i * 3);
      R.set([r() * 2 - 1, r() * 2 - 1, r() * 2 - 1, r()], i * 4);
      const z = d.size[0] + (d.size[1] - d.size[0]) * Math.pow(r(), 2.4), l = d.long ?? 1.4;
      S.set([z * (0.5 + r() * 0.5), z * l * (0.7 + r() * 0.6), z * (0.3 + r() * 0.5)], i * 3);
    }
    g.setAttribute("aP", new THREE.InstancedBufferAttribute(P, 3));
    g.setAttribute("aV", new THREE.InstancedBufferAttribute(V, 3));
    g.setAttribute("aR", new THREE.InstancedBufferAttribute(R, 4));
    g.setAttribute("aS", new THREE.InstancedBufferAttribute(S, 3));
    g.instanceCount = d.n;
    this.u.uFloor.value = d.floor ?? 0;
    this.u.uG.value = d.g ?? 9.8;
    this.u.uAm.value = d.ambient ?? 0.25;
    this.u.uD.value = d.drag ?? 0.6;
    this.u.uA.value.set(d.colours[0]);
    this.u.uB.value.set(d.colours[1]);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: /* glsl */ `attribute vec3 aP, aV, aS; attribute vec4 aR; uniform float uT, uFloor, uG, uD; varying vec3 vW; varying float vR;
vec3 turn(vec3 p, vec3 a, float t){ a = normalize(a + 1e-3); float c = cos(t), s = sin(t); return p * c + cross(a, p) * s + a * dot(a, p) * (1. - c); }
void main(){ float t = max(uT, 0.); float d = (1. - exp(-uD * t)) / uD; float vy = aV.y, y0 = aP.y - uFloor - aS.z * .5; float th = (vy + sqrt(max(0., vy * vy + 2. * uG * max(y0, 0.)))) / uG;
  float te = min(t, th), de = (1. - exp(-uD * te)) / uD; vec3 q = aP + vec3(aV.x * de, vy * te - .5 * uG * te * te, aV.z * de); float after = max(0., t - th);
  float vb = (uG * th - vy) * .24, tb = 2. * vb / uG, a = min(after, tb); q.y += vb * a - .5 * uG * a * a; q.xz += aV.xz * exp(-uD * th) * .35 * (1. - exp(-3.5 * after)) / 3.5; 
  float spin = (te + a * .6) * (5. + 16. * aR.w); vec3 v = turn(position * aS, aR.xyz, spin); if (after > tb) v = mix(v, turn(position * aS, aR.xyz, spin) * vec3(1., .5, 1.), .8);
  vec4 w = modelMatrix * vec4(q + v * step(0., uT), 1.); vW = w.xyz; vR = aR.w; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: "varying vec3 vW; varying float vR; uniform vec3 uL, uLc, uA, uB; uniform float uAm; void main(){ vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); float d = max(0., dot(n, uL)); gl_FragColor = vec4(mix(uA, uB, vR) * uLc * (uAm + d), 1.); }",
    }));
    this.mesh.frustumCulled = false;
  }
  at(t: number) {
    this.u.uT.value = t;
    this.mesh.visible = t >= 0;
  }
}
/** Hot metal: short straight streaks along their own flight, from a point or off the length of a cut. */
export class Sparks {
  mesh: THREE.Mesh;
  u = { uT: { value: -1 }, uDur: { value: 0 }, uC: { value: new THREE.Vector3(6, 3.4, 1.4) }, uO: { value: new THREE.Vector3() }, uE: { value: new THREE.Vector3() }, uW: { value: 0.0042 } };
  private life: number;
  constructor(n = 60, speed = 5, colour: [number, number, number] = [5, 7, 12], seed = 9, run?: { from: THREE.Vector3; to: THREE.Vector3; dur: number }, push = new THREE.Vector3()) {
    let s = seed;
    const r = () => ((s = (s * 16807) % 2147483647), s / 2147483647), g = new THREE.InstancedBufferGeometry(), V = new Float32Array(n * 4), S = new Float32Array(n), q = new THREE.PlaneGeometry(1, 1);
    g.setAttribute("position", q.attributes.position);
    g.setIndex(q.index);
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283, y = r() * 1.4 - 0.4, k = speed * (0.25 + 0.75 * r() * r());
      V.set([Math.cos(a) * k + push.x, y * k + push.y, Math.sin(a) * k + push.z, 0.18 + 0.4 * r()], i * 4);
      S[i] = (i + r()) / n;
    }
    g.setAttribute("aV", new THREE.InstancedBufferAttribute(V, 4));
    g.setAttribute("aS", new THREE.InstancedBufferAttribute(S, 1));
    g.instanceCount = n;
    this.u.uC.value.set(...colour);
    if (run) {
      this.u.uO.value.copy(run.from);
      this.u.uE.value.copy(run.to).sub(run.from);
      this.u.uDur.value = run.dur;
    }
    this.life = 0.8 + (run?.dur ?? 0);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      ...PRE, uniforms: this.u,
      vertexShader: `attribute vec4 aV; attribute float aS; uniform float uT, uDur, uW; uniform vec3 uO, uE; varying float vK; varying vec2 vP; void main(){ float t0 = uT - aS * uDur, t = max(t0, 0.); float d = (1. - exp(-3. * t)) / 3.; vec3 p = uO + uE * aS + aV.xyz * d - vec3(0., 4. * t * t, 0.), v = aV.xyz * exp(-3. * t) - vec3(0., 8. * t, 0.); vK = max(0., 1. - t / aV.w) * step(0., t0); vP = position.xy;
  vec4 e = viewMatrix * vec4(p, 1.), f = viewMatrix * vec4(p - v * .022, 1.); vec2 dir = normalize(e.xy - f.xy + 1e-5), sd = vec2(-dir.y, dir.x); vec4 q = mix(f, e, position.y + .5); q.xy += sd * position.x * uW * (1. - e.z * .12); gl_Position = projectionMatrix * q; if (vK <= 0.) gl_Position = vec4(2., 2., 2., 1.); }`,
      fragmentShader: "varying float vK; varying vec2 vP; uniform vec3 uC; void main(){ float a = vK * smoothstep(.5, .1, abs(vP.x)) * (vP.y + .5); if (a < .01) discard; gl_FragColor = vec4(uC * a, 0.); }",
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }
  at(t: number, o?: THREE.Vector3) {
    this.u.uT.value = t;
    this.mesh.visible = t >= 0 && t < this.life;
    if (o) this.u.uO.value.copy(o);
  }
}
/** Marks the pointer's strikes leave: a cut that glows, cools, and stays a while. */
export class Marks {
  group = new THREE.Group();
  private pool: { m: THREE.Mesh; t: number; sp: Sparks }[] = [];
  private next = 0;
  constructor(n = 5, tint: [number, number, number] = [1.6, 2.6, 5], spark: [number, number, number] = [4, 5.4, 9]) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
        ...PRE, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { t: { value: 9 }, c: { value: new THREE.Vector3(...tint) }, s: { value: i * 3.1 } },
        vertexShader: "varying vec2 v; void main(){ v = position.xy * 2.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader: `varying vec2 v; uniform float t, s; uniform vec3 c; ${N2}
void main(){ float run = smoothstep(0., .07, t), x = v.x; if ((x + 1.) * .5 > run) discard; float taper = pow(max(0., 1. - x * x), .7), w = .10 * taper * (.75 + .5 * n(vec2(x * 9. + s, 1.))); float d = abs(v.y + .02 * sin(x * 4. + s)); float cut = 1. - smoothstep(w * .75, w, d), lip = smoothstep(w * 2.2, w, d) * (1. - cut);
  float hot = exp(-t * 2.2), old = 1. - smoothstep(7., 10., t); float glow = exp(-d * d * 60. / max(taper, .05)) * exp(-t * 3.4) * taper; vec3 col = c * (cut * hot * 1.6 + glow * .5) + vec3(.004) * cut; float a = max(cut * (1. - hot * .8), lip * .35 * (1. - hot)) * old; gl_FragColor = vec4(col * old, a); }`,
      }));
      m.visible = false;
      m.renderOrder = 4;
      const sp = new Sparks(46, 4, spark, 9 + i * 7);
      sp.at(-1);
      this.pool.push({ m, t: 99, sp });
      this.group.add(m, sp.mesh);
    }
  }
  hit(p: THREE.Vector3, n: THREE.Vector3, along: THREE.Vector3, size: number) {
    const k = this.pool[this.next++ % this.pool.length], x = along.clone().addScaledVector(n, -along.dot(n)).normalize(), y = new THREE.Vector3().crossVectors(n, x);
    k.t = 0;
    k.m.matrixAutoUpdate = false;
    k.m.matrix.makeBasis(x.multiplyScalar(size), y.multiplyScalar(size * 0.12), n).setPosition(p.clone().addScaledVector(n, 0.004 + size * 0.002));
    k.m.matrixWorldNeedsUpdate = true;
    k.sp.u.uO.value.copy(p).addScaledVector(n, 0.03);
  }
  update(dt: number) {
    for (const k of this.pool) {
      k.t += dt;
      k.m.visible = k.t < 10;
      (k.m.material as THREE.ShaderMaterial).uniforms.t.value = k.t;
      k.sp.at(k.t < 0.9 ? k.t : -1);
    }
  }
  clear() {
    this.pool.forEach((k) => ((k.t = 99), (k.m.visible = false)));
  }
}
