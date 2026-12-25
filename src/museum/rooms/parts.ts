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
  const m = new THREE.ShaderMaterial({
    uniforms: { k: { value: 0.62 / exposure }, open: { value: 0 } },
    vertexShader: "varying vec3 v; varying vec3 n; void main(){ v = (modelMatrix * vec4(position, 1.)).xyz; n = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * vec4(v, 1.); }",
    fragmentShader: `varying vec3 v; varying vec3 n; uniform float k, open; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
void main(){ vec3 c = vec3(.93, .92, .9) * (.8 + .12 * v.y / 2.6) * (abs(n.z) > .5 ? 1. : .55); c *= .985 + .03 * h(floor(v.xy * 340.)); gl_FragColor = vec4(c * k, 1.); }`,
  });
  const w = 1.9, h = 3.2, g = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.07), m), b = new THREE.Mesh(a.geometry, m);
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
