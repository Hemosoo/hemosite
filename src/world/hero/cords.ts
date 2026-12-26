/**
 * Strings under tension, and what they do when they're cut. Each is let hang
 * until it's still, then parted where the blade crosses it; the recoil is
 * worked out once and kept, so it can be run at any speed, either way.
 */
import * as THREE from "three";

export interface CordDef {
  a: THREE.Vector3;
  b: THREE.Vector3;
  /** Longer than the gap by this fraction. */
  slack: number;
  r: number;
  colour: [number, number, number];
}
const N = 20, HZ = 60, SIDES = 6;
export class Cords {
  mesh: THREE.Mesh;
  private tracks: { d: Float32Array; cut: number; r: number; seed: number }[] = [];
  private frames: number;
  private P: Float32Array;
  private G: THREE.BufferGeometry;
  private p: THREE.Vector3[] = Array.from({ length: N + 1 }, () => new THREE.Vector3());
  constructor(defs: CordDef[], plane: THREE.Plane, m: THREE.MeshStandardMaterial, o: { seconds: number; floor: number }) {
    this.frames = Math.ceil(o.seconds * HZ) + 1;
    const v = new THREE.Vector3(), I: number[] = [], C: number[] = [];
    defs.forEach((c, n) => {
      const L = (c.a.distanceTo(c.b) * (1 + c.slack)) / N, now = Array.from({ length: N + 1 }, (_, i) => new THREE.Vector3().lerpVectors(c.a, c.b, i / N)), was = now.map((q) => q.clone());
      let cut = -1;
      const step = (dt: number, drag: number) => {
        now.forEach((q, i) => {
          if (i === 0 || i === N) return;
          v.copy(q).sub(was[i]).multiplyScalar(drag);
          was[i].copy(q);
          q.add(v);
          q.y -= 9.8 * dt * dt;
          if (q.y < o.floor + c.r) {
            q.y = o.floor + c.r;
            was[i].lerp(q, 0.4);
          }
        });
        for (let k = 0; k < 14; k++)
          for (let i = 0; i < N; i++) {
            if (i === cut) continue;
            const p = now[i], q = now[i + 1], d = v.copy(q).sub(p).length() || 1e-6;
            if (d < L && k < 13) continue;
            v.multiplyScalar(((d - L) / d) * 0.5);
            // the ends are tied, so the other side does all the moving
            if (i > 0) p.addScaledVector(v, i + 1 === N ? 2 : 1);
            if (i + 1 < N) q.addScaledVector(v, i === 0 ? -2 : -1);
          }
      };
      for (let i = 0; i < 500; i++) step(1 / 120, 0.96);
      now.forEach((q, i) => was[i].copy(q));
      // where the blade meets it
      let best = N >> 1;
      for (let i = 1; i < N - 1; i++) if (plane.distanceToPoint(now[i]) * plane.distanceToPoint(now[i + 1]) <= 0) best = i;
      const d = new Float32Array(this.frames * (N + 1) * 3);
      cut = best;
      // it was holding something back
      for (let i = 0; i <= N; i++) {
        if (i === 0 || i === N) continue;
        const near = Math.exp(-Math.abs(i - best) * 0.5) * 0.02, s = i <= best ? -1 : 1;
        v.copy(c.b).sub(c.a).normalize().multiplyScalar(near * s);
        was[i].sub(v);
        was[i].x += Math.sin(n * 7.1 + i) * near * 0.5;
        was[i].z += Math.cos(n * 3.7 + i) * near * 0.5;
      }
      for (let f = 0; f < this.frames; f++) {
        now.forEach((q, i) => q.toArray(d, (f * (N + 1) + i) * 3));
        step(1 / 120, 0.996);
        step(1 / 120, 0.996);
      }
      this.tracks.push({ d, cut: best, r: c.r, seed: n * 2.399 });
      const base = n * (N + 2) * SIDES;
      for (let i = 0; i < N + 1; i++) {
        if (i === best + 1) continue;
        for (let s = 0; s < SIDES; s++) {
          const a = base + i * SIDES + s, b = base + i * SIDES + ((s + 1) % SIDES);
          I.push(a, a + SIDES, b, b, a + SIDES, b + SIDES);
        }
      }
      for (let i = 0; i < (N + 2) * SIDES; i++) C.push(...c.colour);
    });
    this.G = new THREE.BufferGeometry();
    this.P = new Float32Array(defs.length * (N + 2) * SIDES * 3);
    this.G.setAttribute("position", new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage));
    this.G.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(this.P.length), 3).setUsage(THREE.DynamicDrawUsage));
    this.G.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
    this.G.setAttribute("uv", new THREE.BufferAttribute(new Float32Array((this.P.length / 3) * 2), 2));
    this.G.setIndex(I);
    m.vertexColors = true;
    this.mesh = new THREE.Mesh(this.G, m);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  /** Seconds since it parted, and real seconds for the draught it hangs in. */
  at(c: number, time: number) {
    const f = Math.min(this.frames - 1.001, Math.max(0, c) * HZ), i0 = Math.floor(f), k = f - i0, X = new THREE.Vector3(), Y = new THREE.Vector3(), T = new THREE.Vector3(), nn = this.G.attributes.normal as THREE.BufferAttribute, NN = nn.array as Float32Array;
    let w = 0;
    for (const t of this.tracks) {
      for (let i = 0; i <= N; i++) {
        const a = (i0 * (N + 1) + i) * 3, b = a + (N + 1) * 3, s = Math.sin((i / N) * Math.PI), sway = Math.sin(time * 0.9 + t.seed) * 0.018 * s;
        this.p[i].set(t.d[a] + (t.d[b] - t.d[a]) * k + sway, t.d[a + 1] + (t.d[b + 1] - t.d[a + 1]) * k, t.d[a + 2] + (t.d[b + 2] - t.d[a + 2]) * k + sway * 0.6);
      }
      // the parted end is drawn twice: once for each side
      const ring = (p: THREE.Vector3) => {
        X.set(1, 0, 0.13).cross(T).normalize();
        Y.crossVectors(T, X);
        for (let s = 0; s < SIDES; s++, w += 3) {
          const an = (s / SIDES) * Math.PI * 2, cx = Math.cos(an), cy = Math.sin(an);
          for (let j = 0; j < 3; j++) {
            const n = X.getComponent(j) * cx + Y.getComponent(j) * cy;
            NN[w + j] = n;
            this.P[w + j] = p.getComponent(j) + n * t.r;
          }
        }
      };
      for (let i = 0; i <= N; i++) {
        const lo = i > 0 && i !== t.cut + 1 ? i - 1 : i, hi = i < N && i !== t.cut ? i + 1 : i;
        T.copy(this.p[hi]).sub(this.p[lo]).normalize();
        ring(this.p[i]);
        if (i === t.cut) {
          // until it's cut the end reaches the next bit; after, it stops
          ring(c <= 0 ? this.p[i + 1] : this.p[i]);
        }
      }
    }
    this.G.attributes.position.needsUpdate = nn.needsUpdate = true;
  }
}
