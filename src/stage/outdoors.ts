/** Sky, leaves and grass: what moves outdoors, lit by the sky and the lamps near it. */
import * as THREE from "three";

export function skyDome(t: THREE.Texture, range: number) {
  t.mapping = THREE.EquirectangularReflectionMapping;
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(600, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { t: { value: t }, r: { value: range } },
      vertexShader: "varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); gl_Position = p.xyww; }",
      fragmentShader: "varying vec3 d; uniform sampler2D t; uniform float r; void main(){ vec3 n = normalize(d); vec2 u = vec2(atan(n.z, n.x) * .15915494 + .5, .5 - asin(clamp(n.y, -1., 1.)) * .31830989); gl_FragColor = vec4(textureLod(t, u, 0.).rgb * r, 1.); }",
    })
  );
  m.renderOrder = -10;
  m.frustumCulled = false;
  return m;
}
export interface Lit {
  lamps: THREE.Vector3[];
  sky: [number, number, number];
  lamp: [number, number, number];
}
const LIGHT = /* glsl */ `
uniform vec3 uLamps[8]; uniform vec3 uSky, uLampC; uniform int uN;
vec3 dusk(vec3 p, vec3 n){ vec3 c = uSky * (.55 + .45 * n.y); for (int i = 0; i < 8; i++) { if (i >= uN) break; vec3 d = uLamps[i] - p; float r = dot(d, d); c += uLampC * (.35 + .65 * max(0., dot(n, d) * inversesqrt(r))) / (1. + r * .55); } return c; }`;
const litUniforms = (o: Lit) => ({
  uLamps: { value: [...o.lamps, ...Array.from({ length: 8 }, () => new THREE.Vector3(0, -99, 0))].slice(0, 8) },
  uN: { value: Math.min(8, o.lamps.length) }, uSky: { value: new THREE.Vector3(...o.sky) }, uLampC: { value: new THREE.Vector3(...o.lamp) }, uTime: { value: 0 },
});
function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}
/** Leaves in loose bunches around modelled twig tips (centimetres, z up). */
export function dayFoliage(tips: Int16Array, o: Lit & { tints: string[]; size: number; n: number }) {
  const m0 = tips.length / 3, n = o.n, r = rng(17);
  const pts = new Int16Array(n * 3), bell = () => (r() + r() + r() - 1.5) * 0.9;
  for (let i = 0; i < n; i++) {
    const j = Math.floor(r() * m0) * 3;
    pts[i * 3] = tips[j] + bell() * 62;
    pts[i * 3 + 1] = tips[j + 1] + bell() * 62;
    pts[i * 3 + 2] = tips[j + 2] + bell() * 50 - 6;
  }
  const g = new THREE.InstancedBufferGeometry();
  // a leaf: folded along its rib, pointed at both ends
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0, 0, -0.42, 0.45, 0.12, 0, 0.5, 0, 0.42, 0.45, 0.12, 0, 1.15, -0.06]), 3));
  g.setIndex([0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4]);
  const pos = new Float32Array(n * 3), rot = new Float32Array(n * 4), col = new Float32Array(n * 3);
  const T = o.tints.map((c) => new THREE.Color(c)), q = new THREE.Quaternion(), e = new THREE.Euler();
  // how deep in the crown: from a coarse count of neighbours
  const cell = new Map<string, number>(), key = (i: number) => `${pts[i * 3] >> 7},${pts[i * 3 + 1] >> 7},${pts[i * 3 + 2] >> 7}`;
  for (let i = 0; i < n; i++) cell.set(key(i), (cell.get(key(i)) ?? 0) + 1);
  for (let i = 0; i < n; i++) {
    pos.set([pts[i * 3] / 100, pts[i * 3 + 2] / 100, -pts[i * 3 + 1] / 100], i * 3);
    q.setFromEuler(e.set(r() * 1.4 - 2.2, r() * 6.28, (r() - 0.5) * 1.2));
    rot.set([q.x, q.y, q.z, q.w], i * 4);
    const c = T[Math.min(T.length - 1, Math.floor(Math.pow(r(), 1.5) * T.length))], k = (0.7 + r() * 0.5) * (1.1 - Math.min(0.5, (cell.get(key(i)) ?? 0) / 260));
    col.set([c.r * k, c.g * k, c.b * k], i * 3);
  }
  g.setAttribute("iP", new THREE.InstancedBufferAttribute(pos, 3));
  g.setAttribute("iR", new THREE.InstancedBufferAttribute(rot, 4));
  g.setAttribute("iC", new THREE.InstancedBufferAttribute(col, 3));
  g.instanceCount = n;
  const u = { ...litUniforms(o), uS: { value: o.size } };
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: u,
    vertexShader: `attribute vec3 iP, iC; attribute vec4 iR; uniform float uTime, uS; varying vec3 vC, vW; varying float vH;
vec3 rt(vec3 v, vec4 q){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main(){ float g = sin(uTime * .5 + iP.x * .22 + iP.z * .17) * .5 + .5; float s = sin(uTime * (1.7 + fract(iP.x * 7.)) + iP.y * 3. + iP.x * 5.);
  vec3 p = position; p.z += s * .22 * (.3 + g) * p.y; p = rt(p * uS, iR); vec3 w = iP + p; float h = max(0., iP.y - 2.5) * .012; w.x += (sin(uTime * .6 + iP.y * .3) * .5 + g) * h * 1.2; w.z += cos(uTime * .47 + iP.x * .2) * h;
  vW = w; vC = iC; vH = p.y / uS; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: `varying vec3 vC, vW; varying float vH; ${LIGHT}
void main(){ vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(n, cameraPosition - vW) < 0.) n = -n; vec3 a = dusk(vW, n), b = dusk(vW, -n); gl_FragColor = vec4(vC * a + vC * vC.ggg * 3.5 * b * vec3(1.2, 1., .4), 1.); }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return { mesh, update: (t: number) => void (u.uTime.value = t), dispose: () => (g.dispose(), m.dispose()) };
}
/** A lawn of single blades. */
export function grassField(o: Lit & { n: number; area: (r: () => number) => [number, number]; tint?: [number, number, number] }) {
  const r = rng(5), g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, -0.32, 0.55, 0, 0.32, 0.55, 0, 0, 1, 0]), 3));
  g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  const a = new Float32Array(o.n * 4), b = new Float32Array(o.n * 2);
  for (let i = 0; i < o.n; i++) {
    const [x, z] = o.area(r);
    a.set([x, z, r() * 6.28, 0.045 + r() * r() * 0.085], i * 4);
    b.set([r(), r()], i * 2);
  }
  g.setAttribute("iA", new THREE.InstancedBufferAttribute(a, 4));
  g.setAttribute("iB", new THREE.InstancedBufferAttribute(b, 2));
  g.instanceCount = o.n;
  const u = { ...litUniforms(o), uTint: { value: new THREE.Vector3(...(o.tint ?? [0.075, 0.115, 0.032])) } };
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: u,
    vertexShader: `attribute vec4 iA; attribute vec2 iB; uniform float uTime; varying vec3 vW, vN; varying float vH; varying vec2 vB;
void main(){ float c = cos(iA.z), s = sin(iA.z), h = iA.w; float d = distance(cameraPosition.xz, iA.xy); float wd = .007 * (1. + d * .06); float g = sin(uTime * .9 + iA.x * .6 + iA.y * .4) * .5 + .5;
  float bend = (.35 + iB.x * .5 + g * .22) * position.y * position.y; vec3 p = vec3(position.x * wd, position.y * h * (1. - bend * .25), bend * h); p = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
  vW = vec3(iA.x, 0., iA.y) + p; vN = normalize(vec3(s * .6, 1., c * .6)); vH = position.y; vB = iB; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
    fragmentShader: `varying vec3 vW, vN; varying float vH; varying vec2 vB; uniform vec3 uTint; ${LIGHT}
void main(){ vec3 c = mix(uTint, uTint * vec3(1.9, 1.35, .9), vB.y * vB.y) * (.35 + .95 * vH); gl_FragColor = vec4(c * dusk(vW, normalize(vN)) * 1.6, 1.); }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return { mesh, update: (t: number) => void (u.uTime.value = t), dispose: () => (g.dispose(), m.dispose()) };
}
