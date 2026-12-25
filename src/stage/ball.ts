/**
 * A basketball, a rim and a knotted net, simulated.
 *
 * The ball is a sphere with real numbers (0.62 kg, 0.1195 m) stepped at 240 Hz
 * against the ring, the glass, the floor and the walls. The net is twelve
 * loops of cord in a diamond mesh, held by distance constraints; the ball
 * pushes the knots aside and the knots slow the ball.
 */
import * as THREE from "three";

export const R = 0.1195;
const G = 9.81, RIM_R = 0.2376, TUBE = 0.009, RIM_Y = 3.05, H = 1 / 240, DRAG = 0.012;
const COLS = 12, ROWS = 7;

export interface Bounds {
  /** The glass's face, on z (the ball comes from +z). */
  glass: number;
  /** Half-extent in x, and z limits, of the room. */
  x: [number, number];
  z: [number, number];
  /** Radius of an opening in the floor right under the ring: a ball can go down it. */
  hole?: number;
}
export interface Ball {
  mesh: THREE.Object3D;
  p: THREE.Vector3;
  v: THREE.Vector3;
  w: THREE.Vector3;
  live: boolean;
  age: number;
  /** Went down through the ring. */
  made: boolean;
}

/** How fast to throw from `from` at `loft` degrees to come down on `to`, with the air's drag. */
export function aim(from: THREE.Vector3, to: THREE.Vector3, loft: number, out = new THREE.Vector3()) {
  const dx = to.x - from.x, dz = to.z - from.z, d = Math.hypot(dx, dz), dy = to.y - from.y;
  // steep enough to come down into the ring
  const th = Math.max((loft * Math.PI) / 180, Math.atan2(dy, d) + 0.32), c = Math.cos(th), s = Math.sin(th);
  let lo = 2, hi = 24;
  for (let k = 0; k < 22; k++) {
    const v = (lo + hi) / 2;
    let x = 0, y = 0, vx = v * c, vy = v * s;
    while (vy > 0 || y > dy) {
      vy -= G * H;
      const q = 1 - DRAG * Math.hypot(vx, vy) * H;
      vx *= q;
      vy *= q;
      x += vx * H;
      y += vy * H;
    }
    if (x < d) lo = v;
    else hi = v;
  }
  return out.set((dx / d) * lo * c, lo * s, (dz / d) * lo * c);
}
/** Where a throw goes, step by step, until it's below `floor`. */
export function flight(from: THREE.Vector3, v0: THREE.Vector3, floor = 2.6) {
  const p = from.clone(), v = v0.clone(), P: THREE.Vector3[] = [], V: THREE.Vector3[] = [];
  while (P.length < 900 && (v.y > 0 || p.y > floor)) {
    P.push(p.clone());
    V.push(v.clone());
    v.y -= G * H;
    v.multiplyScalar(1 - DRAG * v.length() * H);
    p.addScaledVector(v, H);
  }
  return { P, V };
}

export class Hoop {
  balls: Ball[] = [];
  readonly group = new THREE.Group();
  /** Called with how hard: for sounds or a shake. */
  onHit: (kind: "rim" | "glass" | "floor" | "net", v: number) => void = () => {};
  private pos = new Float32Array(COLS * ROWS * 3);
  private old = new Float32Array(COLS * ROWS * 3);
  private rest = new Float32Array(COLS * ROWS * 3);
  private links: [number, number, number][] = [];
  private cords: THREE.InstancedMesh;
  private knots: THREE.InstancedMesh;
  private acc = 0;
  private shake = 0;
  private bounds: Bounds;
  private tmp = { a: new THREE.Vector3(), b: new THREE.Vector3(), n: new THREE.Vector3(), q: new THREE.Quaternion(), m: new THREE.Matrix4(), s: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), ax: new THREE.Vector3() };

  constructor(ball: THREE.Object3D, count: number, cord: THREE.Material, bounds: Bounds) {
    this.bounds = bounds;
    for (let i = 0; i < count; i++) {
      const mesh = ball.clone();
      mesh.visible = false;
      mesh.traverse((o) => void (o.castShadow = true));
      this.group.add(mesh);
      this.balls.push({ mesh, p: new THREE.Vector3(), v: new THREE.Vector3(), w: new THREE.Vector3(), live: false, age: 0, made: false });
    }
    const prof = [0.234, 0.212, 0.183, 0.16, 0.146, 0.14, 0.144], ys = [-0.018, -0.085, -0.155, -0.225, -0.292, -0.356, -0.415];
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const a = ((c + (r % 2) * 0.5) / COLS) * Math.PI * 2 + 0.13;
        this.rest.set([Math.cos(a) * prof[r], RIM_Y + ys[r], Math.sin(a) * prof[r]], (r * COLS + c) * 3);
      }
    this.pos.set(this.rest);
    this.old.set(this.rest);
    const link = (i: number, j: number, k = 1.03) => {
      const d = Math.hypot(this.rest[i * 3] - this.rest[j * 3], this.rest[i * 3 + 1] - this.rest[j * 3 + 1], this.rest[i * 3 + 2] - this.rest[j * 3 + 2]);
      this.links.push([i, j, d * k]);
    };
    for (let r = 0; r < ROWS - 1; r++)
      for (let c = 0; c < COLS; c++) {
        const o = r % 2 ? 1 : -1;
        link(r * COLS + c, (r + 1) * COLS + c);
        link(r * COLS + c, (r + 1) * COLS + ((c + o + COLS) % COLS));
      }
    this.cords = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0033, 0.0033, 1, 7, 1, true), cord, this.links.length);
    this.knots = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.0056, 1), cord, COLS * ROWS);
    for (const m of [this.cords, this.knots]) {
      m.frustumCulled = false;
      m.castShadow = true;
      this.group.add(m);
    }
    this.draw();
  }

  /** Lob a ball from `from` so it comes down on the ring; `miss` moves the aim. */
  shoot(from: THREE.Vector3, loft = 52, miss = 0, at?: THREE.Vector3) {
    const b = this.balls.find((x) => !x.live) ?? this.balls.reduce((x, y) => (x.age > y.age ? x : y));
    const t = this.tmp.a.set((Math.random() - 0.5) * 0.03 + miss * (Math.random() - 0.5) * 0.4, RIM_Y, miss * -0.16 + (Math.random() - 0.5) * 0.03);
    if (at) t.copy(at);
    const d = Math.hypot(t.x - from.x, t.z - from.z), ux = (t.x - from.x) / d, uz = (t.z - from.z) / d;
    aim(from, t, loft, b.v);
    b.p.copy(from);
    // backspin, about two turns a second
    b.w.set(-uz, 0, ux).multiplyScalar(-13);
    b.live = true;
    b.made = false;
    b.age = 0;
    b.mesh.visible = true;
    return b;
  }
  step(dt: number, wind = 0) {
    this.acc = Math.min(this.acc + dt, 0.08);
    while (this.acc >= H) {
      this.acc -= H;
      for (const b of this.balls) if (b.live) this.ball(b);
      this.net(wind);
    }
    for (const b of this.balls) {
      if (!b.live) continue;
      b.age += dt;
      b.mesh.position.copy(b.p);
      const w = b.w.length();
      if (w > 1e-3) b.mesh.quaternion.premultiply(this.tmp.q.setFromAxisAngle(this.tmp.ax.copy(b.w).divideScalar(w), w * dt));
      if (b.age > 14) {
        b.live = false;
        b.mesh.visible = false;
      }
    }
    this.shake *= Math.exp(-dt * 7);
    this.draw();
  }
  /** How far the ring is down from a hit, in metres (it's a breakaway). */
  get give() {
    return this.shake;
  }
  private bounce(b: Ball, n: THREE.Vector3, e: number, mu: number, kind: "rim" | "glass" | "floor") {
    const vn = b.v.dot(n);
    if (vn >= 0) return;
    // the surface's speed under the ball, and friction against it
    const t = this.tmp.b.copy(b.w).cross(this.tmp.s.copy(n).multiplyScalar(-R)).add(b.v);
    t.addScaledVector(n, -t.dot(n));
    b.v.addScaledVector(n, -(1 + e) * vn);
    const sl = t.length();
    if (sl > 1e-4) {
      const j = Math.min(mu * (1 + e) * -vn, sl * 0.29);
      t.multiplyScalar(-j / sl);
      b.v.add(t);
      b.w.add(this.tmp.s.copy(n).multiplyScalar(-1).cross(t).multiplyScalar(1.5 / R));
    }
    if (vn < -0.4) this.onHit(kind, -vn);
    if (kind !== "floor") this.shake += Math.min(0.012, -vn * 0.0022);
  }
  private ball(b: Ball) {
    const n = this.tmp.n, y0 = b.p.y;
    b.v.y -= G * H;
    b.v.multiplyScalar(1 - DRAG * b.v.length() * H);
    b.p.addScaledVector(b.v, H);
    // ring
    const r = Math.hypot(b.p.x, b.p.z);
    if (Math.abs(b.p.y - RIM_Y) < 0.2 && r > 1e-4) {
      n.set(b.p.x - (b.p.x / r) * RIM_R, b.p.y - RIM_Y, b.p.z - (b.p.z / r) * RIM_R);
      const d = n.length();
      if (d < R + TUBE) {
        n.divideScalar(d);
        b.p.addScaledVector(n, R + TUBE - d);
        this.bounce(b, n, 0.42, 0.4, "rim");
      }
    }
    if (y0 > RIM_Y && b.p.y <= RIM_Y && r < 0.13) b.made = true;
    // glass
    const g = this.bounds.glass;
    if (b.p.z < g + R && b.p.z > g - 0.05 && Math.abs(b.p.x) < 0.93 && b.p.y > 2.86 && b.p.y < 4.02) {
      b.p.z = g + R;
      this.bounce(b, n.set(0, 0, 1), 0.68, 0.3, "glass");
    }
    // room
    if (b.p.y < R && !(this.bounds.hole && (b.p.y < -0.05 || r < this.bounds.hole))) {
      b.p.y = R;
      if (Math.abs(b.v.y) < 0.28) {
        b.v.y = 0;
        b.v.x *= 1 - 0.25 * H;
        b.v.z *= 1 - 0.25 * H;
        b.w.set(b.v.z / R, 0, -b.v.x / R);
      } else this.bounce(b, n.set(0, 1, 0), 0.77, 0.5, "floor");
    }
    if (this.bounds.hole && b.p.y < -0.05) {
      // the shaft's own wall
      const m = this.bounds.hole - R;
      if (r > m) {
        n.set(-b.p.x / r, 0, -b.p.z / r);
        b.p.x *= m / r;
        b.p.z *= m / r;
        this.bounce(b, n, 0.5, 0.2, "floor");
      }
      if (b.p.y < -7) {
        b.live = false;
        b.mesh.visible = false;
      }
      return;
    }
    const { x, z } = this.bounds;
    const wall = (v: "x" | "z", at: number, s: number, e: number) => {
      if ((b.p[v] - at) * s > R) return;
      b.p[v] = at + s * R;
      n.set(0, 0, 0)[v] = s;
      this.bounce(b, n, e, 0.3, "floor");
    };
    wall("x", x[0], 1, 0.55);
    wall("x", x[1], -1, 0.55);
    wall("z", z[0], 1, 0.4);
  }
  private net(wind: number) {
    const { pos, old, rest } = this, n = COLS * ROWS;
    const k = 0.9965, g = G * H * H * 0.8;
    for (let i = COLS; i < n; i++) {
      const j = i * 3, x = pos[j], y = pos[j + 1], z = pos[j + 2];
      // the cord's own stiffness keeps the tube open
      pos[j] += (x - old[j]) * k + (rest[j] - x) * 0.0011 + wind * H * H;
      pos[j + 1] += (y - old[j + 1]) * k - g + (rest[j + 1] - y) * 0.0008;
      pos[j + 2] += (z - old[j + 2]) * k + (rest[j + 2] - z) * 0.0011;
      old[j] = x;
      old[j + 1] = y;
      old[j + 2] = z;
    }
    for (const b of this.balls) {
      if (!b.live || b.p.y > RIM_Y + R || b.p.y < RIM_Y - 0.62 || Math.hypot(b.p.x, b.p.z) > 0.45) continue;
      let px = 0, py = 0, pz = 0;
      for (let i = COLS; i < n; i++) {
        const j = i * 3, dx = pos[j] - b.p.x, dy = pos[j + 1] - b.p.y, dz = pos[j + 2] - b.p.z, d = Math.hypot(dx, dy, dz), m = R + 0.004;
        if (d < m && d > 1e-5) {
          const f = (m - d) / d;
          pos[j] += dx * f;
          pos[j + 1] += dy * f + b.v.y * H * 0.22;
          pos[j + 2] += dz * f;
          px -= dx * f;
          py += 1;
          pz -= dz * f;
        }
      }
      if (py) {
        b.v.x += px * 1.6 - b.v.x * 0.012 * Math.min(6, py);
        b.v.z += pz * 1.6 - b.v.z * 0.012 * Math.min(6, py);
        b.v.y *= 1 - 0.0016 * Math.min(12, py);
        if (py > 6) this.onHit("net", -b.v.y);
      }
    }
    for (let it = 0; it < 4; it++)
      for (const [a, b, L] of this.links) {
        const i = a * 3, j = b * 3, dx = pos[j] - pos[i], dy = pos[j + 1] - pos[i + 1], dz = pos[j + 2] - pos[i + 2], d = Math.hypot(dx, dy, dz);
        if (d <= L) continue;
        const f = (d - L) / d, pin = a < COLS;
        const ka = pin ? 0 : 0.5, kb = pin ? 1 : 0.5;
        pos[i] += dx * f * ka;
        pos[i + 1] += dy * f * ka;
        pos[i + 2] += dz * f * ka;
        pos[j] -= dx * f * kb;
        pos[j + 1] -= dy * f * kb;
        pos[j + 2] -= dz * f * kb;
      }
  }
  private draw() {
    const { a, b, q, m, s, up, n } = this.tmp, P = this.pos;
    this.links.forEach(([i, j], k) => {
      a.fromArray(P, i * 3);
      b.fromArray(P, j * 3);
      const L = n.copy(b).sub(a).length();
      q.setFromUnitVectors(up, n.divideScalar(L));
      this.cords.setMatrixAt(k, m.compose(a.add(b).multiplyScalar(0.5), q, s.set(1, L, 1)));
    });
    q.identity();
    for (let i = 0; i < COLS * ROWS; i++) this.knots.setMatrixAt(i, m.compose(a.fromArray(P, i * 3), q, s.set(1, 1, 1)));
    this.cords.instanceMatrix.needsUpdate = this.knots.instanceMatrix.needsUpdate = true;
  }
}
/** The soft dark under a ball: exact occlusion of a dome of light by a sphere, on the floor. */
export function contact(balls: Ball[], w: number, d: number, cx: number, cz: number, k = 0.85) {
  const u = { b: { value: balls.map(() => new THREE.Vector4(0, 9, 0, 0)) }, k: { value: k } };
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { ...u, o: { value: new THREE.Vector3(cx, 0.003, cz) } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: "varying vec3 w; uniform vec3 o; void main(){ w = position + o; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `varying vec3 w; uniform vec4 b[${balls.length}]; uniform float k; void main(){ float o = 1.; for (int i = 0; i < ${balls.length}; i++) { vec3 d = b[i].xyz - w; float r2 = dot(d, d); o *= 1. - b[i].w * ${(R * R).toFixed(5)} * max(d.y, 0.) / (r2 * sqrt(r2)) * 1.0 * ${(1).toFixed(1)}; } gl_FragColor = vec4(0., 0., 0., (1. - o) * k); }`,
    })
  );
  m.position.set(cx, 0.003, cz);
  m.renderOrder = 2;
  return { mesh: m, update: () => balls.forEach((x, i) => u.b.value[i].set(x.p.x, x.p.y, x.p.z, x.live && x.p.y > 0 ? 1 : 0)) };
}
