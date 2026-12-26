/**
 * Something thrown into the visitor's stroke. It comes up from below the
 * frame, turning, and meets the blade where the pointer is; the plane of that
 * stroke is what divides it, so no two are cut alike. Time nearly stops while
 * the halves part, then lets them fall.
 */
import * as THREE from "three";
import { slice } from "./slice";

export interface Tossed {
  /** A closed solid, a hand's breadth or so across. */
  g: THREE.BufferGeometry;
  /** Its skin, and what it's made of inside. */
  mats: THREE.Material[];
  /** How it's turned to the eye when the blade arrives. */
  face?: THREE.Euler;
  spin?: number;
}
const LIFE = 2.6, SLOW = 0.75;
const X = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler();
interface One {
  root: THREE.Group;
  halves: THREE.Mesh[];
  t: number;
  hit: number;
  at: THREE.Vector3;
  from: THREE.Vector3;
  q: THREE.Quaternion;
  axis: THREE.Vector3;
  spin: number;
  n: THREE.Vector3;
  up: THREE.Vector3;
  s: number;
}
export class Toss {
  group = new THREE.Group();
  private live: One[] = [];
  private seed = 1;
  private rnd() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }
  /** Meet the blade at `at` after `hit` seconds; `n` is the normal of the stroke; both in the world. */
  throw(o: Tossed, cam: THREE.Camera, at: THREE.Vector3, n: THREE.Vector3, hit: number, size = 1) {
    if (this.live.length > 3) this.drop(this.live[0]);
    const cq = cam.getWorldQuaternion(new THREE.Quaternion()), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cq), right = new THREE.Vector3(1, 0, 0).applyQuaternion(cq);
    const f = o.face ?? new THREE.Euler(0.5, 0.6, 0.2), r = () => this.rnd() - 0.5;
    const q = cq.clone().multiply(Q.setFromEuler(E.set(f.x + r() * 0.5, f.y + r() * 0.6, f.z + r() * 0.8)));
    const local = n.clone().applyQuaternion(q.clone().invert()).normalize(), c = r() * 0.012;
    const h = slice(size === 1 ? o.g : o.g.clone().scale(size, size, size), new THREE.Plane(local, c)), root = new THREE.Group();
    const halves = [h.over, h.under].map((g) => {
      const m = new THREE.Mesh(g ?? new THREE.BufferGeometry(), o.mats);
      m.renderOrder = 1;
      root.add(m);
      return m;
    });
    this.group.add(root);
    const side = this.rnd() < 0.5 ? -1 : 1;
    this.live.push({
      root, halves, t: 0, hit, at: at.clone(), from: at.clone().addScaledVector(up, -0.95 * size).addScaledVector(right, side * 0.42 * size), q,
      axis: new THREE.Vector3(1, side * 0.6, 0.35 * side).normalize(), spin: (o.spin ?? 7) * -side, n: local, up, s: size,
    });
    this.update(0);
  }
  private drop(o: One) {
    o.root.removeFromParent();
    o.halves.forEach((m) => m.geometry.dispose());
    this.live.splice(this.live.indexOf(o), 1);
  }
  update(dt: number) {
    for (const o of [...this.live]) {
      o.t += dt;
      if (o.t > o.hit + LIFE) {
        this.drop(o);
        continue;
      }
      const k = Math.min(1, o.t / o.hit), d = o.t - o.hit;
      // slow at the top of its throw
      const e = 1 - (1 - k) ** 2;
      o.root.position.lerpVectors(o.from, o.at, e);
      o.root.quaternion.copy(o.q).multiply(Q.setFromAxisAngle(o.axis, (e - 1) * o.spin * 0.6));
      if (d <= 0) continue;
      const w = d < SLOW ? d * 0.22 : SLOW * 0.22 + (d - SLOW) * (0.22 + 0.95 * Math.min(1, (d - SLOW) / 0.35));
      const down = o.up.clone().negate().applyQuaternion(Q.copy(o.root.quaternion).invert());
      o.halves.forEach((m, i) => {
        const s = i ? -1 : 1;
        m.position.copy(o.n).multiplyScalar(o.s * s * (0.045 * (1 - Math.exp(-d * 34)) + 0.5 * w)).addScaledVector(down, o.s * (4.4 * w * w * (i ? 1.08 : 0.94) - 0.1 * w));
        X.crossVectors(o.n, down).normalize();
        m.quaternion.setFromAxisAngle(X, s * 3.4 * w);
      });
    }
  }
  get busy() {
    return this.live.length > 0;
  }
  clear() {
    while (this.live.length) this.drop(this.live[0]);
  }
}
