/**
 * What the pieces do. Falls are worked out once, when a place loads, and kept
 * as a track of poses; the film's clock then plays them at any speed, holds
 * them in mid-air, or runs them backwards until the thing is whole again.
 */
import * as THREE from "three";

export interface Body {
  /** Points on its surface, about its own origin. */
  hull: THREE.Vector3[];
  p: THREE.Vector3;
  q?: THREE.Quaternion;
  v?: THREE.Vector3;
  w?: THREE.Vector3;
  /** Seconds before it lets go. */
  wait?: number;
}
export interface Track {
  n: number;
  hz: number;
  data: Float32Array;
  at(t: number, o: { position: THREE.Vector3; quaternion: THREE.Quaternion }): void;
}
/** A piece's own origin at its middle, and a few dozen of its outermost points. */
export function hullOf(g: THREE.BufferGeometry, max = 26) {
  g.computeBoundingBox();
  const c = g.boundingBox!.getCenter(new THREE.Vector3()), pos = g.attributes.position, out: THREE.Vector3[] = [], v = new THREE.Vector3();
  for (let i = 0; i < max; i++) {
    const y = 1 - (2 * (i + 0.5)) / max, r = Math.sqrt(1 - y * y), a = i * 2.39996, d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    let best = -1e9;
    const far = new THREE.Vector3();
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k).sub(c);
      const s = v.dot(d);
      if (s > best) {
        best = s;
        far.copy(v);
      }
    }
    if (!out.some((o) => o.distanceToSquared(far) < 1e-8)) out.push(far);
  }
  return { centre: c, hull: out };
}
export function simulate(bodies: Body[], o: { seconds: number; planes: THREE.Plane[]; g?: number; bounce?: number; rub?: number; hz?: number }): Track[] {
  const hz = o.hz ?? 60, sub = 6, dt = 1 / (hz * sub), G = o.g ?? 9.8, e = o.bounce ?? 0.18, mu = o.rub ?? 0.5, n = Math.ceil(o.seconds * hz) + 1;
  const r = new THREE.Vector3(), vp = new THREE.Vector3(), t = new THREE.Vector3(), J = new THREE.Vector3(), rel = new THREE.Vector3(), dq = new THREE.Quaternion(), iq = new THREE.Quaternion();
  return bodies.map((b) => {
    const p = b.p.clone(), q = (b.q ?? new THREE.Quaternion()).clone(), v = (b.v ?? new THREE.Vector3()).clone(), w = (b.w ?? new THREE.Vector3()).clone();
    const box = new THREE.Box3().setFromPoints(b.hull), s = box.getSize(new THREE.Vector3());
    // unit mass; the inertia of its box
    const I = new THREE.Vector3((s.y * s.y + s.z * s.z) / 12, (s.x * s.x + s.z * s.z) / 12, (s.x * s.x + s.y * s.y) / 12).addScalar(1e-5);
    const inv = (x: THREE.Vector3) => (x.applyQuaternion(iq.copy(q).invert()), x.set(x.x / I.x, x.y / I.y, x.z / I.z), x.applyQuaternion(q));
    const data = new Float32Array(n * 7);
    let still = 0;
    for (let f = 0; f < n; f++) {
      data.set([p.x, p.y, p.z, q.x, q.y, q.z, q.w], f * 7);
      if (f / hz < (b.wait ?? 0) || still > 24) continue;
      for (let k = 0; k < sub; k++) {
        v.y -= G * dt;
        for (const pl of o.planes)
          for (let it = 0; it < 2; it++)
            for (const h of b.hull) {
              r.copy(h).applyQuaternion(q);
              const d = pl.distanceToPoint(rel.copy(p).add(r));
              if (d >= 0) continue;
              vp.copy(w).cross(r).add(v);
              const vn = vp.dot(pl.normal);
              if (vn < 0) {
                const rn = t.copy(r).cross(pl.normal), k1 = 1 + J.copy(r).multiplyScalar(0).add(inv(rn.clone()).cross(r)).dot(pl.normal);
                const j = (-(1 + (vn < -0.35 ? e : 0)) * vn) / k1;
                v.addScaledVector(pl.normal, j);
                w.add(inv(rn.clone()).multiplyScalar(j));
                // friction, along what's left of the slide
                vp.copy(w).cross(r).add(v);
                t.copy(vp).addScaledVector(pl.normal, -vp.dot(pl.normal));
                const ts = t.length();
                if (ts > 1e-5) {
                  t.multiplyScalar(1 / ts);
                  const rt = r.clone().cross(t), k2 = 1 + inv(rt.clone()).cross(r).dot(t), jf = -Math.min(ts / k2, mu * j);
                  v.addScaledVector(t, jf);
                  w.add(inv(rt.clone()).multiplyScalar(jf));
                }
              }
              p.addScaledVector(pl.normal, -d * 0.35);
            }
        v.multiplyScalar(1 - 0.02 * dt);
        w.multiplyScalar(1 - 0.35 * dt).clampLength(0, 26);
        p.addScaledVector(v, dt);
        const a = w.length() * dt;
        if (a > 1e-7) q.premultiply(dq.setFromAxisAngle(t.copy(w).normalize(), a)).normalize();
      }
      still = v.lengthSq() < 0.004 && w.lengthSq() < 0.02 ? still + 1 : 0;
    }
    const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
    return {
      n, hz, data,
      at(time, out) {
        const x = Math.min(n - 1, Math.max(0, time * hz)), i = Math.min(n - 2, Math.floor(x)), k = x - i, a = i * 7, c = a + 7;
        out.position.set(data[a] + (data[c] - data[a]) * k, data[a + 1] + (data[c + 1] - data[a + 1]) * k, data[a + 2] + (data[c + 2] - data[a + 2]) * k);
        out.quaternion.slerpQuaternions(qa.set(data[a + 3], data[a + 4], data[a + 5], data[a + 6]), qb.set(data[c + 3], data[c + 4], data[c + 5], data[c + 6]), k);
      },
    };
  });
}
