/** What every room does the same way: the sun, moving pieces, small motions. */
import * as THREE from "three";
import { at } from "../../stage/screens";
import type { Place } from "../../stage/place";

/** The day's one sun, live: its bounce is already in the lightmap. */
export function sun(scene: THREE.Scene, place: Place, k: number, color: string, about: [number, number, number], size: [number, number], map = 2048) {
  const dir = at(place.info.sun as number[]).normalize(), c = at(about);
  const l = new THREE.DirectionalLight(color, k);
  l.target.position.copy(c);
  l.position.copy(c).addScaledVector(dir, 16);
  l.castShadow = true;
  l.shadow.mapSize.set(map, map);
  const s = l.shadow.camera;
  s.left = -size[0];
  s.right = size[0];
  s.top = size[1];
  s.bottom = -size[1];
  s.near = 0.5;
  s.far = 34;
  l.shadow.bias = -0.0003;
  l.shadow.normalBias = 0.02;
  l.shadow.radius = 2.4;
  scene.add(l, l.target);
  place.u.uLive.value = 1;
  place.group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
  });
  return l;
}
/** A spring in one number. */
export class Spring {
  x = 0;
  v = 0;
  to(target: number, k: number, d: number, dt: number) {
    const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += ((target - this.x) * k - this.v * d) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}
/** Slow in, slow out, and dead still at both ends: a motor's profile. */
export const motor = (x: number) => ((x = Math.min(1, Math.max(0, x))), x * x * x * (x * (6 * x - 15) + 10));
export const lerp = THREE.MathUtils.lerp;
export const firstMesh = (o: THREE.Object3D) => {
  let m: THREE.Mesh | null = null;
  o.traverse((x) => {
    if (!m && (x as THREE.Mesh).isMesh) m = x as THREE.Mesh;
  });
  return m! as THREE.Mesh;
};
/** Was `t` passed going forward since last frame? */
export const passed = (prev: number, now: number, t: number) => prev < t && now >= t && now - prev < 0.6;

/**
 * The way from room to room: two tall white leaves that part. The room before
 * ends with the camera facing them shut, the next begins the same distance
 * from its own pair, so the cut between two rooms falls on one plain wall.
 */
const LEAF = 0.55;
export function leaves(scene: THREE.Scene, p: [number, number, number], exposure: number) {
  const mat = (meet: number) => new THREE.ShaderMaterial({
    uniforms: { k: { value: 0.62 / exposure }, meet: { value: meet } },
    vertexShader: "varying vec3 v, n, q; void main(){ q = position; v = (modelMatrix * vec4(position, 1.)).xyz; n = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * vec4(v, 1.); }",
    // brushed limewash, with a pull routed into each meeting edge
    fragmentShader: `varying vec3 v, n, q; uniform float k, meet; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float s(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
void main(){ vec2 p = v.xy; float brush = s(p * vec2(9., 2.2)) * .5 + s(p * vec2(38., 5.)) * .3 + s(p * vec2(160., 14.)) * .2;
  vec3 c = mix(vec3(.80, .785, .755), vec3(.95, .94, .915), .35 + .65 * brush) * (.84 + .13 * v.y / 2.6) * (abs(n.z) > .5 ? 1. : .5);
  if (abs(n.z) > .5) { float e = .95 - abs(q.x), inner = q.x * meet > 0. ? e : 9.; vec2 d = abs(vec2(inner - .085, v.y - 1.25)) - vec2(.011, .42); float r = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - .006; float a = fwidth(r) + .0004; float in_ = 1. - smoothstep(-a, a, r); c *= mix(1., .42 + .3 * smoothstep(.07, .1, inner), in_); c *= 1. - .22 * exp(-inner * 26.); }
  gl_FragColor = vec4(c * k, 1.); }`,
  });
  const w = 1.9, h = 3.2, g = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.07), mat(1)), b = new THREE.Mesh(a.geometry, mat(-1));
  g.add(a, b);
  g.position.set(p[0], h / 2, -p[1]);
  scene.add(g);
  return (open: number) => {
    open = Math.min(1, Math.max(0, open));
    const o = motor(open) * 1.75;
    a.position.x = -w / 2 - 0.0015 - o;
    b.position.x = w / 2 + 0.0015 + o;
    g.visible = open < 1;
  };
}
/** Where to stand for the cut: this far from the leaves, eye at 1.5 m, 24 mm. */
export const STAND = LEAF;
