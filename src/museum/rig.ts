/**
 * The sword, with five silks at its ring.
 *
 * It falls into the first room out of the sky. From then on it's in your
 * hand: it follows the pointer while a room rests, and does its own work
 * while you travel. A press cuts along the slant it's held at; a drag cuts
 * the way you drag.
 */
import * as THREE from "three";
import { Marks } from "../blade/bits";
import { aim, copyPose, newPose, swing, type Pose } from "../blade/kata";
import { LENGTH, loadDragon, type Dragon } from "../blade/dragon";
import { Silks, type Lead } from "../blade/silks";
import { Aura, SOOT, SUMI, Trail } from "../blade/trail";
import type { InkState } from "../blade/ink";
import { damp } from "../stage/shot";
import type { Ctx, PlaceScene } from "../stage/types";
import type { Invite } from "./invite";
import { film, type Hold } from "./script";

export interface Stroke {
  /** The plane of the cut: through the eye and the line drawn. */
  plane: THREE.Plane;
  /** The way the edge went. */
  along: THREE.Vector3;
  ray: THREE.Ray;
  u: number;
  c: Ctx;
}
export interface Act {
  /** The sword, in the room's metres; `s` is its size. */
  pose(u: number, out: Pose): void;
  /** 1 while it's yours. */
  loose(u: number): number;
  /** Where it waits when there's no pointer, −1..1 across the frame. */
  home: [number, number] | ((u: number) => [number, number]);
  /** A path its silks are led along, while there is one. */
  lead?(u: number): Lead | null;
  /** The visitor's stroke, as it lands. */
  cut?(s: Stroke): void;
  /** The scabbard, when there is one to be seen. */
  saya?(u: number, out: Pose): boolean;
  aura?(u: number): number;
  wake?(u: number): number;
  glint?(u: number): number;
  ink?(u: number, s: InkState): void;
  /** Where the clock all but stops for a blow. */
  holds?: Hold[];
  /** Where the strip that asks for a stroke hangs, at each resting point. */
  invites?: Invite[];
  update?(u: number, c: Ctx, rig: Rig): void;
  hide?(u: number): boolean;
  solid?: THREE.Object3D[];
  /** It's worn in its scabbard, at the hip: a press draws, cuts and puts it away. Returns where the scabbard is, in the eye's space. */
  iai?(out: Pose): void;
}
/** The quick draw: out, across, back to the mouth of the scabbard, in, and home with a click. */
export const IAI = { out: 0.11, back: 1.12, slide: 1.62, click: 1.84 };
const A = newPose(), B = newPose(), S0 = newPose(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), q1 = new THREE.Quaternion();
const HOLD = 0.46, HAND = 1.25, STROKE = 0.58, MEET = 0.46, TILT = 0.5;

export class Rig {
  K!: Dragon;
  silks = new Silks();
  arc = new Trail({ ink: SUMI });
  wake = new Trail({ wake: true, ink: SUMI });
  aura = new Aura(SOOT);
  marks = new Marks(5, [2.6, 0.32, 0.08], [7, 3.2, 1.1]);
  /** Real time at which the visitor's last stroke lands. */
  lands = -9;
  group = new THREE.Group();
  cur = newPose();
  /** Metres from the eye inside which nothing goes soft. */
  keep = 0;
  /** Seconds since the last stroke landed on something. */
  hits = 0;
  private hist: { t: number; f: number; k: number; p: Pose }[] = [];
  private hold = 0;
  private strike = -9;
  private wish = -9;
  private angle = -0.45;
  private flip = 1;
  private due: (() => void) | null = null;
  private hand = { p: new THREE.Vector3(), v: new THREE.Vector3(), roll: 0 };
  private clicks = -1;
  /** The scabbard, while the sword is worn. */
  private worn = newPose();
  private vel = new THREE.Vector3();
  private at: PlaceScene | null = null;
  private constructor() {}
  static async load() {
    const r = new Rig();
    r.K = await loadDragon();
    r.group.add(r.K.group, r.silks.mesh, r.arc.mesh, r.wake.mesh, r.aura.mesh, r.marks.group);
    r.wake.span = 0.42;
    r.arc.span = 0.2;
    return r;
  }
  warm(scene: THREE.Scene) {
    this.old = this.group.parent;
    scene.add(this.group);
  }
  cool() {
    if (this.old) this.old.add(this.group);
    else this.group.removeFromParent();
  }
  private old: THREE.Object3D | null = null;
  enter(p: PlaceScene) {
    if (this.at === p) return;
    p.scene.add(this.group);
    this.K.setEnv(p.place.env, p.steel ?? 1.1, p.fill ?? 0);
    this.silks.setEnv(p.place.env, p.steel ?? 1.1, p.fill ?? 0);
    this.silks.carry();
    this.marks.clear();
    this.due = null;
    this.hist.length = 0;
    this.at = p;
  }
  /** Is it in the visitor's hand? */
  get held() {
    return this.hold > 0.6;
  }
  /** Seconds since the visitor's last stroke began. */
  since(time: number) {
    return time - this.strike;
  }
  private byPointer(c: Ctx, act: Act, out: Pose) {
    const { hand } = this, cam = c.cam, D = HAND, h = Math.tan((cam.fov * Math.PI) / 360) * D, w = h * cam.aspect;
    const has = c.has || c.time - this.strike < 1.3, home = typeof act.home === "function" ? act.home(c.u) : act.home, mx = has ? c.px : home[0] + Math.sin(c.time * 0.37) * 0.02, my = has ? c.py : home[1] + Math.sin(c.time * 0.53) * 0.03;
    v1.set(mx * w, my * h, 0);
    const dt = Math.min(c.dt, 0.033);
    hand.v.addScaledVector(v2.copy(v1).sub(hand.p), 95 * dt).multiplyScalar(Math.exp(-13 * dt));
    hand.p.addScaledVector(hand.v, dt);
    hand.roll = damp(hand.roll, THREE.MathUtils.clamp(-hand.v.x * 0.5, -0.9, 0.9), 7, dt);
    const dir = v2.set(-0.3 + hand.v.x * 0.24, 0.95 + hand.v.y * 0.14, -0.1).normalize();
    const lean = Math.atan2(dir.y, dir.x) + hand.roll * 0.6 + Math.sin(c.time * 0.9) * 0.035;
    out.q.setFromEuler(new THREE.Euler(0.25 * Math.sin(c.time * 0.6) + hand.roll * 0.8, -0.22, lean, "ZYX"));
    out.s = HOLD;
    out.draw = 1;
    // tip on the pointer
    v1.set(1, 0.015, 0).applyQuaternion(out.q).multiplyScalar(LENGTH * out.s);
    out.p.set(hand.p.x - v1.x, hand.p.y - v1.y, -D);
    const ts = c.time - this.strike;
    if (act.iai) {
      act.iai(S0);
      // it hangs from the hip: it lags a little behind where you look
      S0.p.x += hand.p.x * 0.05;
      S0.p.y += hand.p.y * 0.04 + Math.sin(c.time * 0.8) * 0.004;
      S0.q.multiply(q1.setFromAxisAngle(v2.set(0, 0, 1), hand.roll * 0.12 + Math.sin(c.time * 0.7) * 0.008));
      const e = THREE.MathUtils.smoothstep, k = ts < IAI.out ? e(ts, 0, IAI.out) : ts < IAI.back ? 1 : ts < IAI.slide ? 1 - 0.93 * e(ts, IAI.back, IAI.slide) : ts < IAI.click - 0.05 ? 0.07 : 0.07 * (1 - e(ts, IAI.click - 0.05, IAI.click));
      drawn(S0, k, out);
      const a = ts - IAI.out * 0.6;
      if (a > 0 && ts < IAI.back) {
        this.stroke().at(Math.min(a, STROKE), A);
        const w = e(a, 0, 0.09) * (1 - e(ts, STROKE + 0.08, IAI.back));
        out.p.lerp(A.p, w);
        out.q.slerp(A.q, w);
        out.s += (A.s - out.s) * w;
      }
      copyPose(this.worn, S0);
      this.worn.p.applyMatrix4(cam.matrixWorld);
      this.worn.q.premultiply(q1.setFromRotationMatrix(cam.matrixWorld));
    } else if (ts < STROKE + 0.2) {
      this.stroke().at(Math.min(ts, STROKE), A);
      const k = 1 - THREE.MathUtils.smoothstep(ts, STROKE - 0.06, STROKE + 0.2) - (1 - THREE.MathUtils.smoothstep(ts, 0, 0.1));
      out.p.lerp(A.p, k);
      out.q.slerp(A.q, k);
      out.s += (A.s - out.s) * k;
    }
    out.p.applyMatrix4(cam.matrixWorld);
    out.q.premultiply(q1.setFromRotationMatrix(cam.matrixWorld));
  }
  /** The visitor's cut, in the eye's space: edge first along the line, blade away from you, tilted enough to be seen. */
  private stroke() {
    const a = this.angle, A1 = new THREE.Vector3(Math.cos(a), Math.sin(a), 0), P = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0);
    if (P.y < 0) P.negate();
    const f = P.multiplyScalar(Math.sin(TILT)).add(v3.set(0, 0, -Math.cos(TILT))), { p } = this.hand, s = 0.86;
    const d = (x: number, y: number): [number, number, number] => [A1.x * x + f.x * y, A1.y * x + f.y * y, A1.z * x + f.z * y];
    return swing({ t: [0, STROKE], c: [p.x - f.x * 0.34, p.y - f.y * 0.34, -HAND - f.z * 0.34], from: d(-0.95, 0.42), through: d(0.12, 1), r: 0.1, past: 1.05, hit: MEET, lag: 0.55, s });
  }
  frame(c: Ctx, act: Act, p: PlaceScene, filmT: number, start: number) {
    const u = c.u;
    this.enter(p);
    const free = act.loose(u);
    this.hold = damp(this.hold, free, c.moving ? 9 : 5, c.dt);
    if (free < 0.01 && this.hold < 0.02) this.hold = 0;
    const h = this.hold * this.hold * (3 - 2 * this.hold);
    act.pose(u, this.cur);
    if (h > 0) {
      this.byPointer(c, act, B);
      this.cur.p.lerp(B.p, h);
      this.cur.q.slerp(B.q, h);
      this.cur.draw += (B.draw - this.cur.draw) * h;
      this.cur.s *= Math.pow(B.s / this.cur.s, h);
    } else this.hand.v.set(0, 0, 0);
    this.keep = this.cur.p.distanceTo(c.cam.position) < 1.5 ? 1.8 : 0;
    // ── press or drag ──
    if (this.clicks < 0) this.clicks = c.clicks;
    if (c.clicks !== this.clicks) {
      this.clicks = c.clicks;
      this.wish = c.time;
    }
    if (c.time - this.wish < 0.9 && !c.moving && h > 0.5 && c.time - this.strike > (act.iai ? IAI.click + 0.1 : 0.42)) {
      this.wish = -9;
      this.strike = c.time;
      this.flip = -this.flip;
      const drawn = film.mouse.cut;
      this.angle = drawn ?? (this.flip > 0 ? Math.PI + 0.42 : -0.52) + Math.sin(c.time * 7.3) * 0.16;
      this.lands = c.time + STROKE * MEET + (act.iai ? IAI.out * 0.6 : 0);
      const ray = c.ray.ray.clone(), along = new THREE.Vector3(Math.cos(this.angle), Math.sin(this.angle), 0).applyQuaternion(q1.setFromRotationMatrix(c.cam.matrixWorld)), n = new THREE.Vector3().crossVectors(ray.direction, along).normalize();
      const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, ray.origin), hit = act.solid === undefined || act.solid.length ? c.ray.intersectObjects(act.solid ?? p.place.baked, false)[0] : undefined;
      this.due = () => {
        this.hits = c.time;
        act.cut?.({ plane, along, ray, u, c });
        if (!hit?.face) return;
        const m = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
        if (m.dot(ray.direction) > 0) m.negate();
        this.marks.hit(hit.point, m, along, THREE.MathUtils.clamp(hit.distance * 0.3, 0.12, 3));
      };
    }
    if (this.due && c.time >= this.lands) {
      this.due();
      this.due = null;
      film.slashes++;
      film.slashedAt = performance.now();
    }
    this.marks.update(c.dt);
    const { K, cur } = this;
    K.sword.position.copy(cur.p);
    K.sword.quaternion.copy(cur.q);
    K.sword.scale.setScalar(cur.s);
    K.u.uS.value = cur.s;
    this.silks.update(cur, c.dt, c.time, c.cam, act.lead?.(u) ?? null);
    K.saya.visible = !!act.saya && act.saya(u, A);
    if (K.saya.visible && act.iai && h > 0) {
      A.p.lerp(this.worn.p, h);
      A.q.slerp(this.worn.q, h);
      A.s *= Math.pow(this.worn.s / A.s, h);
    }
    if (K.saya.visible) {
      K.saya.position.copy(A.p);
      K.saya.quaternion.copy(A.q);
      K.saya.scale.setScalar(A.s);
    }
    K.group.updateMatrixWorld();
    // ── what it leaves behind ──
    this.hist.unshift({ t: c.time, f: filmT, k: h, p: copyPose(newPose(), cur) });
    if (this.hist.length > 90) this.hist.pop();
    const H = this.hist, prev = H[Math.min(H.length - 1, 2)];
    v1.copy(cur.p).sub(prev.p.p).divideScalar(Math.max(0.008, c.time - prev.t)).clampLength(0, 9);
    this.vel.lerp(v1, 1 - Math.exp(-14 * c.dt));
    const was = (ago: number, o: Pose) => {
      let i = 0;
      const t = c.time - ago;
      while (i < H.length - 1 && H[i + 1].t > t) i++;
      const a = H[i], b = H[Math.min(i + 1, H.length - 1)], k = a.t > b.t ? THREE.MathUtils.clamp((a.t - t) / (a.t - b.t), 0, 1) : 0;
      if (a.k < 0.004 && b.k < 0.004) act.pose(a.f + (b.f - a.f) * k - start, o);
      else {
        o.p.lerpVectors(a.p.p, b.p.p, k);
        o.q.slerpQuaternions(a.p.q, b.p.q, k);
        o.s = a.p.s + (b.p.s - a.p.s) * k;
      }
      return t >= H[H.length - 1].t || H.length === 1;
    };
    this.arc.update(was, c.cam);
    this.wake.k = damp(this.wake.k, 0.5 * Math.max(h * 0.9, act.wake?.(u) ?? 0.8) * THREE.MathUtils.smoothstep(cur.draw, 0.2, 0.9), 8, c.dt);
    this.wake.update(was, c.cam, 1);
    const heat = Math.max(h * (0.2 + 0.55 * Math.min(1, this.vel.length() * 0.35)), (act.aura?.(u) ?? 0.2) * (1 - 0.5 * h)) * THREE.MathUtils.smoothstep(cur.draw, 0.2, 0.9);
    this.aura.update(cur, this.vel, heat, c.time, c.cam, cur.s);
    K.u.uHeat.value = heat * 0.22;
    K.u.uGlint.value = act.glint?.(u) ?? (Math.floor(c.time / 4.6) % 2 ? ((c.time % 4.6) / 4.6) * 6 - 0.4 : -9);
    K.u.uTime.value = c.time;
    const none = !!act.hide?.(u);
    K.sword.visible = this.silks.mesh.visible = !none;
    if (none) for (const o of [this.arc, this.wake, this.aura]) o.mesh.visible = false;
    act.update?.(u, c, this);
  }
  leave() {
    this.at = null;
  }
  dispose() {
    this.K.dispose();
    this.silks.dispose();
    this.arc.dispose();
    this.wake.dispose();
    this.aura.dispose();
  }
}
/** The sword a share k of the way out of a scabbard at S. */
export function drawn(S: Pose, k: number, out: Pose) {
  out.p.set(-k * (LENGTH + 0.012) * S.s, 0, 0).applyQuaternion(S.q).add(S.p);
  out.q.copy(S.q);
  out.s = S.s;
  out.draw = k;
  return out;
}
export { aim };
