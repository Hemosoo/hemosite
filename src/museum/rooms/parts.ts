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

/** How far from the wall a room begins and ends, eye at 1.5 m, 24 mm: the page fills the frame. */
export const STAND = 1.25;
