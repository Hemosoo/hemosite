/**
 * Outdoors: cut-paper leaves on every tree, fallen ones on the walk that a hand can sweep about, the clock on the
 * college front keeping the visitor's time, and the tram on its loop.
 */
import * as THREE from "three";
import { ease } from "../../stage/shot";
import { sky } from "../model";
import { eyeAt, newEye } from "../route";
import { film } from "../script";
import { add, at, box, dice, Line, many, plain, stuff, tweak } from "./parts";
import type { Beat, Kit, Life } from "./index";

const LEAF: [number, number, number][] = [[0.105, 0.135, 0.04], [0.33, 0.17, 0.035], [0.27, 0.075, 0.03]];

export function crumbs(k: Kit): Life {
  const root = new THREE.Group(), r = dice(3), sets = ["campus", "ground", "tower"] as const;
  // a leaf cut from paper: a diamond, creased down the middle, its tip bent over
  const g = new THREE.BufferGeometry(), F = [[0, 0, -1], [-0.55, 0.16, -0.05], [0, -0.05, 0.05], [0.55, 0.16, -0.05], [0, -0.34, 1]];
  g.setAttribute("position", new THREE.Float32BufferAttribute([[0, 1, 2], [0, 2, 3], [1, 4, 2], [2, 4, 3]].flat().flatMap((i) => F[i]), 3));
  g.computeVertexNormals();
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), n = new THREE.Vector3(), v = new THREE.Vector3(), s = new THREE.Vector3(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), e = new THREE.Euler(), c = new THREE.Color();
  // where the camera goes, out of doors
  const eye = newEye(), walk: THREE.Vector3[] = [];
  for (const [a, b] of [[0, 8.4], [41.6, 43.6]]) for (let t = a; t <= b; t += 0.4) walk.push(eyeAt(t, eye).pos.clone());
  const beds: { o: THREE.InstancedMesh; n: number }[] = [];
  for (const set of sets) {
    // scatter over the sponge the trees are cut from, by area, each chip lit as the spot it sits on
    const tris: { m: THREE.Mesh; i: number; kind: number; upto: number; near: number }[] = [];
    let area = 0;
    k.model.sets[set].root.traverse((x) => {
      const m = x as THREE.Mesh, name = m.isMesh ? (m.material as THREE.Material).name : "", kind = ["sponge", "spongeo", "rust"].indexOf(name);
      if (kind < 0) return;
      const pos = m.geometry.attributes.position, idx = m.geometry.index!;
      for (let i = 0; i < idx.count; i += 3) {
        A.fromBufferAttribute(pos, idx.getX(i)).applyMatrix4(m.matrixWorld);
        B.fromBufferAttribute(pos, idx.getX(i + 1)).applyMatrix4(m.matrixWorld);
        C.fromBufferAttribute(pos, idx.getX(i + 2)).applyMatrix4(m.matrixWorld);
        // thick where the route passes close by, thin where it doesn't
        let d = 1e9;
        for (const w of walk) d = Math.min(d, w.distanceTo(A));
        const near = Math.max(0.05, Math.min(1, Math.pow(6.5 / Math.max(d, 1), 1.6)));
        area += 0.5 * B.sub(A).cross(C.sub(A)).length() * near;
        tris.push({ m, i, kind, upto: area, near });
      }
    });
    const N = Math.min(Math.round(area * (k.small ? 26 : 80)), k.small ? 15000 : 52000);
    if (!tris.length || !N) continue;
    const geo = g.clone(), uv = new Float32Array(N * 2);
    const m = tweak(k.model.onto(set, { color: [1, 1, 1], rough: 0.95, two: true }), "crumb", { uWind: sky.uTime }, {
      head: "uniform float uWind;",
      vertex: `#ifdef USE_INSTANCING
 vec3 c0 = instanceMatrix[3].xyz; float gust = .5 + .5 * sin(uWind * .37 - c0.x * .06);
 transformed += vec3(sin(uWind * 1.7 + c0.x * .8 + c0.y), .4 * sin(uWind * 2.3 + c0.z), cos(uWind * 1.3 + c0.z * .7)) * (.05 + .16 * gust);
#endif`,
    });
    const o = many(root, geo, m, N, true);
    for (let i = 0; i < N; i++) {
      // out of order, so any first part of them is an even thinning
      const w = r() * area;
      let lo = 0, hi = tris.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (tris[mid].upto < w) lo = mid + 1;
        else hi = mid;
      }
      const { m: src, i: t, kind, near } = tris[lo], idx = src.geometry.index!, pos = src.geometry.attributes.position, u1 = src.geometry.attributes.uv1;
      let a = r(), b = r();
      if (a + b > 1) [a, b] = [1 - a, 1 - b];
      const [i0, i1, i2] = [0, 1, 2].map((j) => idx.getX(t + j)), d = 1 - a - b;
      A.fromBufferAttribute(pos, i0).applyMatrix4(src.matrixWorld);
      B.fromBufferAttribute(pos, i1).applyMatrix4(src.matrixWorld);
      C.fromBufferAttribute(pos, i2).applyMatrix4(src.matrixWorld);
      uv[i * 2] = u1.getX(i0) * d + u1.getX(i1) * a + u1.getX(i2) * b;
      uv[i * 2 + 1] = u1.getY(i0) * d + u1.getY(i1) * a + u1.getY(i2) * b;
      v.copy(A).multiplyScalar(d).addScaledVector(B, a).addScaledVector(C, b);
      n.copy(B).sub(A).cross(s.copy(C).sub(A)).normalize();
      const z = (0.125 + r() * 0.1) * (1 + 2 * Math.pow(1 - near, 2));
      v.addScaledVector(n, z * (0.05 + r() * 0.9));
      o.setMatrixAt(i, M.compose(v, q.setFromUnitVectors(UP, n).multiply(q2.setFromEuler(e.set((r() - 0.5) * 1.7, r() * 6.28, (r() - 0.5) * 1.7, "YXZ"))), s.set(z * (0.8 + r() * 0.5), z, z * (0.8 + r() * 0.5))));
      // a tree is mostly one colour, with a few turned
      const [x, y, zz] = LEAF[r() < 0.12 ? Math.floor(r() * 3) : kind], l = 0.55 + Math.pow(r(), 1.5) * 1.5;
      o.setColorAt(i, c.setRGB(x * l * 1.4, y * l * 1.4 * (0.94 + r() * 0.12), zz * l * 1.4));
    }
    geo.setAttribute("uv1", new THREE.InstancedBufferAttribute(uv, 2));
    beds.push({ o, n: N });
  }
  return {
    root, on: [-9, 99], everywhere: true, update() {},
    detail(f) {
      for (const b of beds) b.o.count = Math.ceil(b.n * f);
    },
  };
}

/** Fallen leaves: they lie in drifts along the kerbs until something moves the air. */
export function fallen(k: Kit): Life {
  const root = new THREE.Group(), N = k.small ? 150 : 320, r = dice(21), G = 0.075;
  const g = new THREE.PlaneGeometry(0.17, 0.11, 2, 1), gp = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < gp.count; i++) gp.setZ(i, Math.abs(gp.getX(i)) * 0.42);
  g.computeVertexNormals();
  const o = many(root, g, plain(k, "campus", [1, 1, 1], 0.95, { two: true }), N, false), c = new THREE.Color();
  const P = new Float32Array(N * 3), V = new Float32Array(N * 3), A = new Float32Array(N * 3), S = new Float32Array(N), W = new Float32Array(N);
  // drifts, each blown against something: kerb, bench, pier, step
  const drift = [[-50.6, -21.9, 2.6, 0.35], [-45.2, -21.8, 2.4, 0.3], [-44.6, -21.3, 1.2, 0.4], [-40.6, -21.7, 1.6, 0.5], [-47.2, -28.0, 2.8, 0.35], [-36.8, -28.3, 2.2, 0.4], [-30.4, -21.8, 2.6, 0.35], [-27, -28, 2.4, 0.4], [-26.2, -23.0, 0.5, 1.1]];
  const bell = () => (r() + r() + r()) / 1.5 - 1;
  for (let i = 0; i < N; i++) {
    const d = drift[Math.floor(Math.pow(r(), 1.3) * drift.length)], loose = r() < 0.2;
    at([loose ? -53 + r() * 27 : d[0] + bell() * d[2], loose ? -27.8 + r() * 5.6 : d[1] + bell() * d[3], G + r() * 0.05]).toArray(P, i * 3);
    A.set([-Math.PI / 2 + (r() - 0.5) * 0.7, (r() - 0.5) * 0.7, r() * 6.28], i * 3);
    S[i] = 0.7 + r() * 0.75;
    const [a, b, e] = LEAF[r() < 0.12 ? 0 : r() < 0.6 ? 1 : 2], l = 0.8 + r() * 0.7;
    o.setColorAt(i, c.setRGB(a * l, b * l, e * l));
  }
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), hit = new THREE.Vector3(), was = new THREE.Vector3(), flow = new THREE.Vector3(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -G);
  let first = true, clicks = -1;
  return {
    root, on: [-9, 9.2],
    update(b: Beat) {
      const on = b.has && b.ray.ray.intersectPlane(ground, hit) && hit.distanceTo(b.cam.position) < 24;
      if (on && !first) flow.copy(hit).sub(was).divideScalar(Math.max(b.dt, 1e-3)).clampLength(0, 14);
      else flow.set(0, 0, 0);
      if (on) was.copy(hit);
      first = !on;
      const puff = clicks >= 0 && b.clicks !== clicks;
      clicks = b.clicks;
      // a strike clears the ground round it
      for (const g of film.gusts.splice(0))
        for (let i = 0; i < N; i++) {
          const j = i * 3, dx = P[j] - g.p.x, dz = P[j + 2] - g.p.z, d = Math.hypot(dx, dz) + 0.1, f = Math.exp(-((d / g.r) ** 2)) * g.k;
          V[j] += (dx / d) * f * (0.6 + r() * 0.8);
          V[j + 2] += (dz / d) * f * (0.6 + r() * 0.8);
          V[j + 1] += f * (0.35 + r() * 0.7);
        }
      // the wind comes down the walk every so often
      const front = ((b.time * 5.5) % 62) - 56, still = 1 - Math.exp(-2.4 * b.dt);
      for (let i = 0; i < N; i++) {
        const j = i * 3, x = P[j], y = P[j + 1], z = P[j + 2];
        let up = 0;
        if (on) {
          const dx = x - hit.x, dz = z - hit.z, d2 = dx * dx + dz * dz, f = Math.exp(-d2 / 1.5) * Math.exp(-(y - G) * 0.9);
          if (f > 0.02) {
            const sp = Math.min(9, Math.hypot(flow.x, flow.z));
            V[j] += flow.x * f * 3.2 * b.dt;
            V[j + 2] += flow.z * f * 3.2 * b.dt;
            up = f * sp * 2.6;
            if (puff) {
              const d = Math.sqrt(d2) + 0.2;
              V[j] += (dx / d) * f * 4;
              V[j + 2] += (dz / d) * f * 4;
              V[j + 1] += f * (2.4 + (i % 7) * 0.3);
            }
          }
        }
        const w = Math.exp(-((x - front) ** 2) / 5) * (0.35 + 0.65 * Math.abs(Math.sin(i * 7.7)));
        if (w > 0.03) {
          V[j] += w * 4.4 * b.dt;
          V[j + 2] += w * Math.sin(b.time * 3 + i) * 1.4 * b.dt;
          up += w * 6.5 * (i % 3 ? 0.4 : 1.35);
        }
        const air = y > G + 0.012;
        V[j + 1] += (up - (air ? 3.1 : 0)) * b.dt;
        if (air) {
          W[i] += b.dt * (2 + Math.hypot(V[j], V[j + 2]));
          V[j] += Math.sin(W[i] * 2.2 + i) * 1.1 * b.dt;
          V[j + 2] += Math.cos(W[i] * 1.8 + i) * 1.1 * b.dt;
          A[j] += b.dt * (V[j + 2] * 2 + Math.sin(W[i]) * 3);
          A[j + 1] += b.dt * V[j] * 2;
          A[j + 2] += b.dt * 1.4;
        }
        const drag = air ? 1 - still * 0.62 : 1 - still * 2.6 * Math.min(1, b.dt * 60);
        V[j] *= Math.max(0, drag);
        V[j + 2] *= Math.max(0, drag);
        V[j + 1] *= 1 - still * 0.9;
        P[j] += V[j] * b.dt;
        P[j + 1] += V[j + 1] * b.dt;
        P[j + 2] += V[j + 2] * b.dt;
        if (P[j + 1] < G + (i % 5) * 0.006) {
          P[j + 1] = G + (i % 5) * 0.006;
          V[j + 1] = Math.max(0, V[j + 1]);
          // lies down flat again
          const f = Math.min(1, b.dt * 6), flat = Math.round((A[j] + Math.PI / 2) / Math.PI) * Math.PI - Math.PI / 2;
          A[j] += (flat + ((i % 9) - 4) * 0.06 - A[j]) * f;
          A[j + 1] += (((i % 7) - 3) * 0.07 - A[j + 1]) * f;
        }
        o.setMatrixAt(i, M.compose(v.fromArray(P, j), q.setFromEuler(e.set(A[j], A[j + 1], A[j + 2], "YXZ")), s.setScalar(S[i])));
      }
      o.instanceMatrix.needsUpdate = true;
    },
  };
}

/** The rose over the college door is a clock, and it's right. */
export function clock(k: Kit): Life {
  const root = new THREE.Group(), black = stuff(k, "campus", "black"), hub = at([-37, -17.1, 17.3]);
  const hand = (l: number, w: number, d: number) => {
    const g = new THREE.Group(), m = add(g, box(w, 0.03, l), black);
    m.position.y = l / 2 - 0.13;
    g.position.copy(hub);
    g.position.z += d;
    root.add(g);
    return g;
  };
  const h = hand(0.62, 0.1, 0), m = hand(0.92, 0.065, 0.04), s = hand(0.96, 0.022, 0.07);
  const cap = add(root, new THREE.CylinderGeometry(0.08, 0.08, 0.14, 16).rotateX(Math.PI / 2), stuff(k, "campus", "brass"));
  cap.position.copy(hub);
  return {
    root, on: [-9, 8.8],
    update() {
      const n = new Date(), sec = n.getSeconds() + ease(Math.max(0, n.getMilliseconds() - 820) / 180), min = n.getMinutes() + n.getSeconds() / 60;
      s.rotation.z = (-sec / 60) * 2 * Math.PI;
      m.rotation.z = (-min / 60) * 2 * Math.PI;
      h.rotation.z = (-(n.getHours() % 12) / 12 - min / 720) * 2 * Math.PI;
    },
  };
}

/** One tram, once round the town, waiting at the square and outside the theatre. */
export function tram(k: Kit): Life {
  const car = k.model.parts.tram, line = new Line(k.model.info.track, true), L = line.length, a = new THREE.Vector3(), b0 = new THREE.Vector3();
  car.traverse((x) => void (x.castShadow = true));
  const near = (x: number, y: number) => {
    let best = 0, d = 1e9;
    for (let i = 0; i < 400; i++) {
      const s = (i / 400) * L, e = line.at(s, a).distanceTo(at([x, y, 0], b0));
      if (e < d) [best, d] = [s, e];
    }
    return best;
  };
  const halts = [near(18.2, -14), near(18.2, 27), near(-13.5, 22), near(-13.5, -16)];
  let s = halts[0] - 26, v = 0, wait = 0, last = -1;
  return {
    root: new THREE.Group(), on: [-9, 99], everywhere: true,
    update({ dt }) {
      let ahead = 1e9, which = -1;
      halts.forEach((h, i) => {
        const d = (((h - s) % L) + L) % L;
        if (d < ahead && i !== last) [ahead, which] = [d, i];
      });
      wait -= dt;
      const top = wait > 0 ? 0 : Math.min(6.2, Math.sqrt(2 * 0.9 * Math.max(0, ahead)) + 0.08);
      v += Math.max(-1.6 * dt, Math.min(0.8 * dt, top - v));
      if (ahead < 0.1 && wait <= 0) {
        wait = 4.5;
        last = which;
        v = 0;
      }
      s = (s + Math.max(0, v) * dt) % L;
      line.at((s + 2.1) % L, a);
      line.at((((s - 2.1) % L) + L) % L, b0);
      car.position.lerpVectors(a, b0, 0.5);
      car.rotation.y = Math.atan2(-(a.z - b0.z), a.x - b0.x);
    },
  };
}

/** In the tunnel a small trolley carries one card along the cable tray, ahead of you, up into the works. */
export function trolley(k: Kit): Life {
  const root = new THREE.Group(), car = new THREE.Group(), brass = stuff(k, "works", "brass"), wheels: THREE.Mesh[] = [];
  add(car, box(0.36, 0.5, 0.05), brass, [0, 0, 0.09]);
  for (const x of [-0.14, 0.14]) for (const y of [-0.17, 0.17]) wheels.push(add(car, new THREE.CylinderGeometry(0.055, 0.055, 0.03, 16).rotateZ(Math.PI / 2), stuff(k, "works", "black"), [x, y, 0.055]));
  const card = add(car, box(0.3, 0.012, 0.36), stuff(k, "works", "paper"), [0, 0.02, 0.3]);
  card.rotation.x = -0.16;
  add(car, box(0.3, 0.016, 0.05), stuff(k, "works", "red"), [0, 0.012, 0.455]).rotation.x = -0.16;
  root.add(car);
  let y = -20, spin = 0;
  return {
    root, on: [8.9, 14.6],
    update({ t, dt, eye, time }) {
      const to = Math.min(12.2, Math.max(-20.5, -eye.pos.z + 2.7 + 0.35 * Math.sin(time * 0.9))), was = y;
      y = Math.abs(to - y) > 6 ? to : y + (to - y) * (1 - Math.exp(-5 * dt));
      spin += (y - was) / 0.055;
      wheels.forEach((w) => (w.rotation.x = -spin));
      // up the wall with the cables, through the floor
      const up = ease((t - 12.5) / 1.5);
      at([-22.86, y + up * 0.55, -3.6 + up * 6.4], car.position);
      car.position.y += Math.abs(Math.sin(y * 5)) * 0.004;
      car.rotation.x = up * 1.5;
    },
  };
}
