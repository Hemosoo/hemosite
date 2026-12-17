/**
 * Amazon, between its summers: two sword routines, each different and the
 * second bigger, that cut through the parcel stack.
 *
 *   2026 → 2025: a dash through the stack, three quick slashes that each
 *   cut a parcel in half, a spin over the top, and a flick that rolls the
 *   year over.
 *   2025 → 2024: a spiral round the stack, four cuts at four angles, then a
 *   rise and an overhead cleave through the top crate as 2024 locks in.
 *
 * Every cut parcel is a real two-piece split (clipped copies with glowing
 * insides, as the strikes use): its halves part along the cut, tumble and
 * fall, spilling a few small boxes, then burn away as the parcel drops back
 * onto the stack, so the hold reads whole again. Everything is a pure
 * function of the step's progress t (0..1), so it rewinds exactly.
 *
 * The cuts are laid out in the hold camera's frame (forward F, right R, up U),
 * each blade pointing into the scene and sweeping across the screen, so every
 * split line faces the lens and the halves part visibly.
 */
import * as THREE from "three";
import { makeSplit, sparks, type Split } from "./pieces";
import { AMZ_STEP_DUR } from "../script";

export interface Slash {
  /** Which parcel of the stack (its index among the piece's children). */
  kid: number;
  /** When it cuts through, in the step's 0..1. */
  t: number;
  /** The sweep's direction on screen (radians from screen-right, counter-clockwise). */
  theta: number;
  /** A lean of the blade out of the view direction, for variety. */
  tilt: number;
  /** The step's headline cut: the anime beat lands on it. */
  key?: boolean;
}

export interface Routine {
  slashes: Slash[];
  /** End-over-end spins: windows in 0..1. */
  spins: [number, number][];
  /** The wrist flick that rolls the year over. */
  flick: number;
  /** The year's roll, and the panel's cross-fade with it. */
  year: [number, number];
  /** The cut parcels drop back onto the stack in this window. */
  restack: [number, number];
  /** Seconds the step plays for (the navigation reads this). */
  dur: number;
  /** Swings round behind the stack between cuts. */
  orbit: boolean;
}

export const ROUTINES: Routine[] = [
  {
    slashes: [
      { kid: 3, t: 0.22, theta: -0.55, tilt: 0.22 },
      { kid: 5, t: 0.31, theta: 2.55, tilt: -0.2 },
      { kid: 7, t: 0.42, theta: -0.12, tilt: 0.12, key: true },
    ],
    spins: [[0.47, 0.6]],
    flick: 0.7,
    year: [0.64, 0.82],
    restack: [0.62, 0.92],
    dur: AMZ_STEP_DUR[0],
    orbit: false,
  },
  {
    slashes: [
      { kid: 1, t: 0.13, theta: 0.45, tilt: 0.3 },
      { kid: 4, t: 0.2, theta: -2.45, tilt: -0.26 },
      { kid: 2, t: 0.27, theta: 1.15, tilt: 0.16 },
      { kid: 8, t: 0.34, theta: -0.95, tilt: -0.3 },
      { kid: 9, t: 0.6, theta: -Math.PI / 2, tilt: 0, key: true },
    ],
    spins: [[0.39, 0.5]],
    flick: 0.72,
    year: [0.66, 0.86],
    restack: [0.68, 0.95],
    dur: AMZ_STEP_DUR[1],
    orbit: true,
  },
];

/** Half a cut's window, in the step's 0..1: the blade is in the parcel this long either side. */
const WIN = 0.032;
const MINIS_PER = 3;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const smooth = (x: number) => x * x * (3 - 2 * x);
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const outCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const hash = (x: number) => {
  const s = Math.sin(x * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

interface CutFx {
  slash: Slash;
  /** The parcel's centre at rest (world), and its rough size. */
  c: THREE.Vector3;
  r: number;
  /** The sweep, the blade's axis and the cut's normal (world, unit). */
  d: THREE.Vector3;
  a: THREE.Vector3;
  n: THREE.Vector3;
  split: Split;
  spark: ReturnType<typeof sparks>;
  /** The axis its halves tumble about. */
  axis: THREE.Vector3;
}

export interface AmazonSteps {
  root: THREE.Group;
  /** The sword: tip (world) and orientation for routine i at t; returns its weight (0 at the checkpoints). */
  sword(i: number, t: number, base: THREE.Vector3, offsetOf: (c: THREE.Vector3) => THREE.Vector3, tip: THREE.Vector3, q: THREE.Quaternion): { w: number; spin: number; flick: number };
  /** Parcels, halves, spill and sparks for routine i at t (i < 0: all at rest). */
  update(i: number, t: number, offsetOf: (c: THREE.Vector3) => THREE.Vector3, kidParts: (kid: number) => { o: THREE.Object3D; pos: THREE.Vector3 }[]): void;
  /** How hard the anime beat is at t (1 on the key cut, smaller on the others). */
  impact(i: number, t: number): number;
  /** The key cut's moment, for the camera and overlays. */
  keyT(i: number): number;
  /** Where the action is, for speed lines (the key parcel's centre). */
  keyPoint(i: number, offsetOf: (c: THREE.Vector3) => THREE.Vector3, out: THREE.Vector3): THREE.Vector3;
  /** Jolts: the camera's shake at t. */
  shake(i: number, t: number): number;
  dispose(): void;
}

/**
 * Built once the stack and the hold camera are known.
 * `frames[i]`: the hold camera's position and look for routine i.
 */
export function makeAmazonSteps(
  src: THREE.Group,
  kids: THREE.Object3D[],
  frames: { cam: THREE.Vector3; look: THREE.Vector3 }[],
  colour: THREE.Color,
  glow: THREE.Texture,
  material: THREE.Material
): AmazonSteps {
  const root = new THREE.Group();
  src.updateMatrixWorld(true);
  const tmpM = new THREE.Matrix4();
  const views = frames.map(({ cam, look }) => {
    const F = look.clone().sub(cam).normalize();
    const R = new THREE.Vector3().crossVectors(F, new THREE.Vector3(0, 1, 0)).normalize();
    const U = new THREE.Vector3().crossVectors(R, F).normalize();
    return { F, R, U };
  });
  const rims = colour.clone().lerp(new THREE.Color("#ffd9a0"), 0.25);

  const cuts: CutFx[][] = ROUTINES.map((rt, i) => {
    const { F, R, U } = views[i];
    return rt.slashes.map((sl) => {
      const kid = kids[sl.kid];
      const c = new THREE.Vector3();
      tmpM.multiplyMatrices(src.matrixWorld, kid.matrix);
      c.setFromMatrixPosition(tmpM);
      const mesh = kid as THREE.Mesh;
      mesh.geometry.computeBoundingSphere();
      const r = (mesh.geometry.boundingSphere?.radius ?? 0.5) * src.scale.x;
      const d = R.clone().multiplyScalar(Math.cos(sl.theta)).addScaledVector(U, Math.sin(sl.theta)).normalize();
      const perp = new THREE.Vector3().crossVectors(F, d).normalize();
      const a = F.clone().addScaledVector(perp, sl.tilt).normalize();
      const n = new THREE.Vector3().crossVectors(d, a).normalize();
      // The parcel alone, where it stands, cut by its own plane.
      const g = new THREE.Group();
      g.matrixAutoUpdate = false;
      g.matrix.copy(src.matrixWorld);
      const copy = kid.clone();
      g.add(copy);
      g.updateMatrixWorld(true);
      const split = makeSplit(g, [new THREE.Plane().setFromNormalAndCoplanarPoint(n, c)], rims);
      split.root.visible = false;
      root.add(split.root);
      const spark = sparks(c, rims.clone().lerp(new THREE.Color("#ffffff"), 0.35), glow, 90);
      root.add(spark.points);
      const axis = new THREE.Vector3().crossVectors(n, F);
      if (axis.lengthSq() < 1e-6) axis.copy(U);
      axis.normalize();
      return { slash: sl, c, r, d, a, n, split, spark, axis };
    });
  });

  // The small boxes a cut parcel spills.
  const maxCuts = Math.max(...ROUTINES.map((r) => r.slashes.length));
  const miniGeo = new THREE.BoxGeometry(1, 0.8, 1);
  const minis = new THREE.InstancedMesh(miniGeo, material, maxCuts * MINIS_PER);
  minis.frustumCulled = false;
  minis.count = maxCuts * MINIS_PER;
  // Instances start as identity matrices: full-size boxes at the world origin,
  // which is where the opening card stands. Until a routine first runs (update
  // is only called once Amazon is built), they must be nowhere.
  {
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let idx = 0; idx < minis.count; idx++) minis.setMatrixAt(idx, zero);
    minis.instanceMatrix.needsUpdate = true;
  }
  root.add(minis);

  // The sword's path: reused, rewritten each frame.
  const pts = Array.from({ length: 24 }, () => new THREE.Vector3());
  const curve = new THREE.CatmullRomCurve3([pts[0], pts[1]], false, "catmullrom", 0.5);
  const times: number[] = [];
  const kinds: number[] = [];
  const v = new THREE.Vector3();
  const w0 = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const X = new THREE.Vector3();
  const Y = new THREE.Vector3();
  const Z = new THREE.Vector3();
  const m3 = new THREE.Matrix4();
  const qa = new THREE.Quaternion();
  const qb = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);
  const cur = new THREE.Vector3();
  const disp = new THREE.Vector3();
  const rq = new THREE.Quaternion();
  const scl = new THREE.Vector3();
  const mA = new THREE.Matrix4();
  const mB = new THREE.Matrix4();
  const dummy = new THREE.Object3D();

  /** The parcel's centre now: at rest, moved with the main cut's piece it sits in. */
  const centre = (cf: CutFx, offsetOf: (c: THREE.Vector3) => THREE.Vector3, out: THREE.Vector3) => out.copy(cf.c).add(offsetOf(cf.c));

  const basis = (x: THREE.Vector3, yHint: THREE.Vector3, out: THREE.Quaternion) => {
    X.copy(x).normalize();
    Y.copy(yHint).addScaledVector(X, -yHint.dot(X));
    if (Y.lengthSq() < 1e-6) Y.copy(UP).addScaledVector(X, -UP.dot(X));
    Y.normalize();
    Z.crossVectors(X, Y).normalize();
    m3.makeBasis(X, Y, Z);
    return out.setFromRotationMatrix(m3);
  };

  return {
    root,
    sword(i, t, base, offsetOf, tip, q) {
      const rt = ROUTINES[i];
      const cs = cuts[i];
      const { F, R, U } = views[i];
      const w = smooth(seg(t, 0, 0.07)) * (1 - smooth(seg(t, 0.84, 0.97)));
      if (w <= 0) return { w: 0, spin: 0, flick: 0 };
      // The stack's middle and top, from the cut parcels.
      const mid = w0.set(0, 0, 0);
      let top = -Infinity;
      cs.forEach((cf) => {
        mid.add(centre(cf, offsetOf, cur));
        top = Math.max(top, cur.y + cf.r);
      });
      mid.multiplyScalar(1 / cs.length);
      // Key points: from its pose, through each cut (in one side, out the
      // other), swinging round between them; a spin over the top; a flick; home.
      times.length = 0;
      kinds.length = 0;
      let n = 0;
      const push = (tt: number, p: THREE.Vector3, kind: number) => {
        pts[n++].copy(p);
        times.push(tt);
        kinds.push(kind);
      };
      push(0, base, 0);
      push(0.08, v.copy(mid).addScaledVector(R, -2.2).addScaledVector(U, 1.2).addScaledVector(F, -1.2), 0);
      cs.forEach((cf, j) => {
        const c = centre(cf, offsetOf, cur);
        const L = Math.max(0.75, cf.r * 1.6);
        if (j > 0 && rt.orbit) {
          // Round behind the stack, alternating sides: a spiral.
          const side = j % 2 ? 1 : -1;
          const prev = times[times.length - 1];
          push((prev + cf.slash.t - WIN) / 2, v.copy(mid).addScaledVector(R, 1.7 * side).addScaledVector(F, 1.3).addScaledVector(UP, (c.y - mid.y) * 0.8 + 0.3), 0);
        }
        if (cf.slash.key && cf.slash.theta < -1.2) {
          // The cleave: up over the top first.
          const prev = times[times.length - 1];
          push((prev + cf.slash.t - WIN * 1.4) / 2, v.set(mid.x, top + 1.4, mid.z).addScaledVector(F, -0.4), 0);
        }
        const win = cf.slash.key ? WIN * 1.3 : WIN;
        push(cf.slash.t - win, v.copy(c).addScaledVector(cf.d, -L).addScaledVector(cf.a, 0.35), 1 + j);
        push(cf.slash.t + win, v.copy(c).addScaledVector(cf.d, L).addScaledVector(cf.a, 0.35), -1);
      });
      const [s0, s1] = rt.spins[0];
      push((s0 + s1) / 2, v.set(mid.x, top + 0.9, mid.z).addScaledVector(R, 1.1).addScaledVector(F, -0.3), 0);
      push(rt.flick, v.copy(mid).addScaledVector(U, 0.6).addScaledVector(R, -0.8).addScaledVector(F, -1.4), 0);
      push(0.9, base, 0);
      push(1, base, 0);
      curve.points = pts.slice(0, n);
      // Where along it: each stretch eased, the cuts straight through.
      let k = 0;
      while (k < n - 2 && t >= times[k + 1]) k++;
      const f0 = clamp01((t - times[k]) / Math.max(1e-6, times[k + 1] - times[k]));
      const cutting = kinds[k] > 0;
      const f = cutting ? f0 : inOut(f0);
      const u = (k + f) / (n - 1);
      curve.getPoint(u, v);
      curve.getTangent(u, tan);
      tip.lerp(v, w);
      // Its frame: along the flight, or, cutting, pointing in with the edge leading.
      basis(tan, UP, qa);
      let wc = 0;
      let cf: CutFx | null = null;
      for (const c2 of cs) {
        const win = c2.slash.key ? WIN * 1.3 : WIN;
        const dt = Math.abs(t - c2.slash.t);
        const near = 1 - smooth(clamp01((dt - win) / 0.05));
        if (near > wc) {
          wc = near;
          cf = c2;
        }
      }
      if (cf) {
        basis(cf.a, cf.d, qb);
        qa.slerp(qb, wc);
      }
      q.slerp(qa, w);
      let spin = 0;
      for (const [a0, b0] of rt.spins) spin += Math.PI * 2 * inOut(seg(t, a0, b0));
      const flick = -1.25 * Math.sin(Math.PI * seg(t, rt.flick - 0.05, rt.flick + 0.06));
      return { w, spin: spin * w, flick: flick * w };
    },
    update(i, t, offsetOf, kidParts) {
      // At rest unless this routine is playing.
      cuts.forEach((cs, ri) =>
        cs.forEach((cf) => {
          if (ri !== i) {
            cf.split.root.visible = false;
            cf.spark.set(0);
          }
        })
      );
      const touched = new Set<number>();
      if (i >= 0) {
        const rt = ROUTINES[i];
        const [ra, rb] = rt.restack;
        cuts[i].forEach((cf, j) => {
          const tc = cf.slash.t;
          const tau = (t - tc) * rt.dur;
          const live = t >= tc;
          const gone = smooth(seg(t, ra - 0.04, ra + 0.14));
          // The halves.
          cf.split.root.visible = live && gone < 0.999;
          if (cf.split.root.visible) {
            centre(cf, offsetOf, cur);
            const sep = 0.05 + 0.75 * outCubic(clamp01(tau / 0.5));
            const fall = Math.max(0, tau - 0.12);
            cf.split.regions.forEach((rg, r) => {
              const s = rg.signs[0];
              disp.copy(cf.n).multiplyScalar(s * sep).addScaledVector(UP, -1.7 * fall * fall).addScaledVector(cf.d, 0.25 * s * tau);
              rq.setFromAxisAngle(cf.axis, s * 1.9 * tau);
              scl.setScalar(Math.max(0.001, 1 - gone));
              mA.compose(disp.add(cur), rq, scl);
              mB.makeTranslation(-cf.c.x, -cf.c.y, -cf.c.z);
              mA.multiply(mB);
              cf.split.place(r, mA);
            });
            cf.split.glow(2.8 * Math.exp(-Math.max(0, tau) * 1.3) + 0.4);
          }
          cf.spark.set(live ? clamp01(tau / 0.8) : 0);
          // The parcel itself: gone while its halves fly, then dropped back on.
          const back = smooth(seg(t, ra + j * 0.025, rb));
          const hidden = live && back <= 0.001;
          const drop = 1 - back;
          for (const pt of kidParts(cf.slash.kid)) {
            pt.o.visible = !hidden;
            pt.o.position.copy(pt.pos);
            if (live && !hidden) pt.o.position.y += 4.6 * drop * drop;
          }
          touched.add(cf.slash.kid);
          // What it spills.
          for (let mI = 0; mI < MINIS_PER; mI++) {
            const idx = j * MINIS_PER + mI;
            const h1 = hash(idx * 3.1 + i * 7.7);
            const h2 = hash(idx * 5.3 + i * 1.9);
            const h3 = hash(idx * 9.7 + i * 4.4);
            if (!live || gone >= 0.999) {
              dummy.scale.setScalar(0);
            } else {
              const tt = Math.max(0, tau);
              dummy.position
                .copy(cur)
                .addScaledVector(cf.n, (h1 - 0.5) * 2.4 * tt)
                .addScaledVector(cf.d, (h2 - 0.5) * 2.0 * tt)
                .addScaledVector(UP, (1.4 + h3 * 1.4) * tt - 2.6 * tt * tt);
              dummy.rotation.set(h1 * 6 + tt * (3 + h2 * 4), h2 * 6 + tt * 2.5, h3 * 6 + tt * (2 + h1 * 3));
              dummy.scale.setScalar((0.16 + 0.12 * h3) * (1 - gone) * smooth(clamp01(tt / 0.12)));
            }
            dummy.updateMatrix();
            minis.setMatrixAt(idx, dummy.matrix);
          }
        });
        for (let idx = cuts[i].length * MINIS_PER; idx < minis.count; idx++) {
          dummy.scale.setScalar(0);
          dummy.updateMatrix();
          minis.setMatrixAt(idx, dummy.matrix);
        }
      } else {
        for (let idx = 0; idx < minis.count; idx++) {
          dummy.scale.setScalar(0);
          dummy.updateMatrix();
          minis.setMatrixAt(idx, dummy.matrix);
        }
      }
      minis.instanceMatrix.needsUpdate = true;
      // Every other cut parcel stands where it rests.
      cuts.forEach((cs) =>
        cs.forEach((cf) => {
          if (touched.has(cf.slash.kid)) return;
          for (const pt of kidParts(cf.slash.kid)) {
            pt.o.visible = true;
            pt.o.position.copy(pt.pos);
          }
        })
      );
    },
    impact(i, t) {
      let m = 0;
      for (const sl of ROUTINES[i].slashes) {
        const dt = t - sl.t;
        m = Math.max(m, (sl.key ? 1 : 0.35) * Math.exp(-Math.pow(dt / (sl.key ? 0.035 : 0.02), 2)));
      }
      return m;
    },
    keyT(i) {
      return ROUTINES[i].slashes.find((s) => s.key)?.t ?? 0.5;
    },
    keyPoint(i, offsetOf, out) {
      const cf = cuts[i].find((c) => c.slash.key) ?? cuts[i][0];
      return centre(cf, offsetOf, out);
    },
    shake(i, t) {
      let sh = 0;
      for (const sl of ROUTINES[i].slashes) {
        if (t < sl.t) continue;
        sh = Math.max(sh, (sl.key ? 0.2 : 0.09) * (1 - seg(t, sl.t, sl.t + (sl.key ? 0.07 : 0.04))));
      }
      return sh;
    },
    dispose() {
      miniGeo.dispose();
      minis.dispose();
      cuts.flat().forEach((cf) => {
        cf.split.root.traverse((o) => {
          const mm = (o as THREE.Mesh).material;
          if (mm) (Array.isArray(mm) ? mm : [mm]).forEach((x) => x.dispose());
        });
        (cf.spark.points.material as THREE.Material).dispose();
        cf.spark.points.geometry.dispose();
      });
    },
  };
}
