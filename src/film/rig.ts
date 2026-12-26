/**
 * The sword, and whoever is holding it.
 *
 * One katana is carried from place to place. While the film moves it follows
 * the kata written for that take; while the film rests it is yours, and hangs
 * by the pointer at a third of its size. The man who uses it can't be seen.
 * He has a shadow, and he shows in anything polished or wet.
 */
import * as THREE from "three";
import { Marks, Wave } from "../blade/bits";
import { copyPose, newPose, swing, type Pose } from "../blade/kata";
import { loadKatana, type Katana } from "../blade/katana";
import { inkSkin, Man } from "../blade/man";
import { Toss, type Tossed } from "../blade/toss";
import { Aura, Trail } from "../blade/trail";
import type { InkState } from "../blade/ink";
import type { WorldStrike } from "./cuts";
import { damp } from "../stage/shot";
import type { Ctx, PlaceScene } from "../stage/types";

export interface Lamp {
  /** Where the light stands, and where on him it points. */
  from: THREE.Vector3;
  at: THREE.Vector3;
  fov: number;
  k: number;
}
export interface Seen {
  /** Only in reflections; reflected and casting a shadow, though not there; or plainly. */
  see: "glass" | "dark" | "seen";
  lamp?: Lamp;
  /** The scabbard, at his hip. */
  saya?: Pose;
}
export interface Act {
  /** The sword, in the place's own metres. */
  pose(u: number, out: Pose): void;
  /** 1 while the sword is nobody's: at rest, by the pointer. */
  loose(u: number): number;
  /** Where it waits when there's no pointer, −1..1 across the frame. */
  home: [number, number] | ((u: number) => [number, number]);
  /** At this rest he keeps hold of it unless the pointer asks. */
  kept?(u: number, c: Ctx): boolean;
  /** A press that met nothing solid: the direction it went, and the slope of the cut. */
  open?(dir: THREE.Vector3, along: THREE.Vector3): void;
  man?(u: number, sword: Pose, time: number): Seen | null;
  /** 1 while the scabbard itself can be seen; otherwise it's as invisible as he is. */
  scab?(u: number): number;
  aura?(u: number): number;
  wake?(u: number): number;
  glint?(u: number): number;
  ink?(u: number, s: InkState): void;
  wave?(u: number, w: Wave): void;
  update?(u: number, c: Ctx): void;
  /** No light on the blade at all: sheathed, or somebody's secret. */
  hide?(u: number): boolean;
  /** What becomes of the place at the end: how it comes apart. */
  leave?: WorldStrike;
  /** What this place throws into the visitor's stroke. */
  toss?(u: number): Tossed;
  /** What the pointer's cuts land on. */
  solid?: THREE.Object3D[];
}
const A = newPose(), B = newPose(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion();
const HOLD = 0.46, HAND = 1.25, STROKE = 0.62, MEET = 0.45;

export class Rig {
  K!: Katana;
  man!: Man;
  arc = new Trail();
  wake = new Trail({ wake: true });
  aura = new Aura();
  wave = new Wave();
  marks = new Marks();
  toss = new Toss();
  /** Real time at which the visitor's last stroke lands. */
  lands = -9;
  threw = false;
  private due: (() => void) | null = null;
  group = new THREE.Group();
  /** Drawn only by the mirror. */
  ghost = new THREE.Group();
  cur = newPose();
  /** Metres from the eye inside which nothing goes soft: the sword, while it's in your hand. */
  keep = 0;
  ink = inkSkin();
  private sheath!: THREE.Object3D;
  private body = new THREE.MeshBasicMaterial({ color: "#fff" });
  private sil = new THREE.WebGLRenderTarget(1024, 1024, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  private silCam = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  private silScene = new THREE.Scene();
  private hist: { t: number; f: number; k: number; h: number; p: Pose }[] = [];
  private hold = 0;
  private strike = -9;
  private wish = -9;
  private flip = 1;
  private hand = { p: new THREE.Vector3(), v: new THREE.Vector3(), roll: 0 };
  private clicks = -1;
  private vel = new THREE.Vector3();
  private at: PlaceScene | null = null;
  static async load() {
    const r = new Rig();
    [r.K, r.man] = await Promise.all([loadKatana({ saya: "#07080c", cord: "#20335f", wrap: "#14151b" }), Man.load(r.ink.skin)]);
    r.group.add(r.K.group, r.arc.mesh, r.wake.mesh, r.aura.mesh, r.wave.mesh, r.marks.group, r.toss.group);
    r.sheath = r.K.saya.clone();
    r.ghost.add(r.man.group, r.sheath);
    r.group.add(r.ghost);
    r.ghost.visible = false;
    r.K.group.traverse((o) => (o.castShadow = true));
    r.wake.span = 0.42;
    r.arc.span = 0.17;
    return r;
  }
  /** Everything it might ever show, in a scene that is about to be compiled. */
  warm(scene: THREE.Scene) {
    this.old = [this.group.parent, this.ghost.visible];
    this.ghost.visible = true;
    scene.add(this.group);
  }
  cool() {
    this.ghost.visible = this.old[1];
    if (this.old[0]) this.old[0].add(this.group);
    else this.group.removeFromParent();
  }
  private old: [THREE.Object3D | null, boolean] = [null, false];
  enter(p: PlaceScene) {
    if (this.at === p) return;
    p.scene.add(this.group);
    this.K.setEnv(p.place.env, p.steel ?? 1.15);
    const r = p.rim ?? [0.5, 0.42, 0.36];
    this.ink.u.uRim.value.set(r[0], r[1], r[2]);
    if (r.length > 3) this.ink.u.uKey.value.set(r[3], r[4], r[5]).normalize();
    this.marks.clear();
    this.toss.clear();
    this.due = null;
    this.hist.length = 0;
    this.at = p;
  }
  /** Where the pointer would hold it: the tip is the pointer. */
  private byPointer(c: Ctx, act: Act, out: Pose) {
    const { hand } = this, cam = c.cam, D = HAND, h = Math.tan((cam.fov * Math.PI) / 360) * D, w = h * cam.aspect;
    const has = c.has || c.time - this.strike < 1.3, home = typeof act.home === "function" ? act.home(c.u) : act.home, mx = has ? c.px : home[0] + Math.sin(c.time * 0.37) * 0.02, my = has ? c.py : home[1] + Math.sin(c.time * 0.53) * 0.03;
    v1.set(mx * w, my * h, 0);
    // a sprung follow, so it leans into its turns
    const dt = Math.min(c.dt, 0.033);
    hand.v.addScaledVector(v2.copy(v1).sub(hand.p), 95 * dt).multiplyScalar(Math.exp(-13 * dt));
    hand.p.addScaledVector(hand.v, dt);
    hand.roll = damp(hand.roll, THREE.MathUtils.clamp(-hand.v.x * 0.5, -0.9, 0.9), 7, dt);
    const s = HOLD, dir = v2.set(-0.56 + hand.v.x * 0.22, 0.82 + hand.v.y * 0.16, -0.1).normalize();
    const lean = Math.atan2(dir.y, dir.x) + hand.roll * 0.6 + Math.sin(c.time * 0.9) * 0.035;
    out.q.setFromEuler(new THREE.Euler(0.25 * Math.sin(c.time * 0.6) + hand.roll * 0.8, -0.22, lean, "ZYX"));
    // tip on the pointer
    v1.set(1, 0.1, 0).applyQuaternion(out.q).multiplyScalar(0.712 * s);
    out.p.set(hand.p.x - v1.x, hand.p.y - v1.y, -D);
    // a press: one cut through where it points
    const ts = c.time - this.strike;
    if (ts < STROKE + 0.16) {
      this.stroke().at(Math.min(ts, STROKE), A);
      const k = THREE.MathUtils.smoothstep(ts, STROKE, STROKE + 0.16) + 1 - THREE.MathUtils.smoothstep(ts, 0, 0.09);
      out.p.lerp(A.p, 1 - k);
      out.q.slerp(A.q, 1 - k);
    }
    out.p.applyMatrix4(cam.matrixWorld);
    out.q.premultiply(q1.setFromRotationMatrix(cam.matrixWorld));
  }
  /** The visitor's own cut, in the eye's space: left to right, then right to left. */
  private stroke() {
    const f = this.flip, { p } = this.hand;
    return swing({ t: [0, STROKE], c: [p.x + 0.2 * f, p.y - 0.15, -HAND], from: [0.62 * f, 1, 0.12], through: [-0.9 * f, 0.42, -0.1], r: 0.05, past: 0.9, hit: MEET, lag: 0.5 });
  }
  frame(c: Ctx, act: Act, p: PlaceScene, filmT: number, start: number) {
    const u = c.u;
    this.enter(p);
    const free = act.loose(u) * (act.kept?.(u, c) ? 0 : 1);
    this.hold = c.moving ? damp(this.hold, free, 9, c.dt) : damp(this.hold, free, 5, c.dt);
    if (free < 0.01 && this.hold < 0.02) this.hold = 0;
    const h = this.hold * this.hold * (3 - 2 * this.hold);
    act.pose(u, this.cur);
    if (h > 0) {
      this.byPointer(c, act, B);
      this.cur.p.lerp(B.p, h);
      this.cur.q.slerp(B.q, h);
    } else {
      // so it's where the pointer is when it comes back
      this.hand.v.set(0, 0, 0);
    }
    const scale = 1 + (HOLD - 1) * h;
    this.keep = this.cur.p.distanceTo(c.cam.position) < 1.5 ? 1.8 : 0;
    // ── press ──
    if (this.clicks < 0) this.clicks = c.clicks;
    if (c.clicks !== this.clicks) {
      this.clicks = c.clicks;
      this.wish = c.time;
    }
    // it may have to come to hand first
    if (c.time - this.wish < 0.9) {
      if (!c.moving && h > 0.5 && c.time - this.strike > 0.45) {
        this.wish = -9;
        this.strike = c.time;
        this.flip = -this.flip;
        this.threw = false;
        this.lands = c.time + STROKE * MEET;
        const list = act.solid ?? p.place.baked, hit = c.ray.intersectObjects(list, false)[0], cq = q1.setFromRotationMatrix(c.cam.matrixWorld);
        const along = new THREE.Vector3(-0.93 * this.flip, -0.3, 0).applyQuaternion(cq), dir = c.ray.ray.direction.clone();
        const what = act.toss?.(u);
        if (what) {
          const { p: h } = this.hand, tan = Math.tan((c.cam.fov * Math.PI) / 360) * HAND;
          v1.set(c.px * tan * c.cam.aspect, c.py * tan, -HAND).lerp(h, 0.3).applyMatrix4(c.cam.matrixWorld);
          this.threw = true;
          this.toss.throw(what, c.cam, v1, this.stroke().n.clone().applyQuaternion(cq), STROKE * MEET);
        }
        this.due = () => {
          if (!hit) act.open?.(dir, along);
          if (!hit?.face) return;
          const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
          if (n.dot(dir) > 0) n.negate();
          this.marks.hit(hit.point, n, along, THREE.MathUtils.clamp(hit.distance * 0.34, 0.12, 6));
        };
      }
    }
    if (this.due && c.time >= this.lands) {
      this.due();
      this.due = null;
    }
    this.toss.update(c.dt);
    this.marks.update(c.dt);
    // ── the sword ──
    const g = this.K.group;
    this.K.sword.position.copy(this.cur.p);
    this.K.sword.quaternion.copy(this.cur.q);
    this.K.sword.scale.setScalar(scale);
    g.updateMatrixWorld();
    this.hist.unshift({ t: c.time, f: filmT, k: h, h: scale, p: copyPose(newPose(), this.cur) });
    if (this.hist.length > 90) this.hist.pop();
    const H = this.hist, prev = H[Math.min(H.length - 1, 2)];
    v1.copy(this.cur.p).sub(prev.p.p).divideScalar(Math.max(0.008, c.time - prev.t)).clampLength(0, 9);
    this.vel.lerp(v1, 1 - Math.exp(-14 * c.dt));
    // ── what it leaves behind: worked out from the film's own past, not from frames ──
    const was = (ago: number, o: Pose) => {
      let i = 0;
      const t = c.time - ago;
      while (i < H.length - 1 && H[i + 1].t > t) i++;
      const a = H[i], b = H[Math.min(i + 1, H.length - 1)], k = a.t > b.t ? THREE.MathUtils.clamp((a.t - t) / (a.t - b.t), 0, 1) : 0;
      if (a.k < 0.004 && b.k < 0.004) act.pose(Math.max(-9, a.f + (b.f - a.f) * k - start), o);
      else {
        o.p.lerpVectors(a.p.p, b.p.p, k);
        o.q.slerpQuaternions(a.p.q, b.p.q, k);
      }
      return t >= H[H.length - 1].t || H.length === 1;
    };
    this.arc.update(was, c.cam, scale);
    this.wake.k = damp(this.wake.k, Math.max(h * 0.9, act.wake?.(u) ?? 0.8), 8, c.dt);
    this.wake.update(was, c.cam, Math.max(0.55, scale));
    const heat = Math.max(h * (0.34 + 0.5 * Math.min(1, this.vel.length() * 0.35)), act.aura?.(u) ?? 0.25);
    this.aura.update(this.cur, this.vel, heat, c.time, c.cam, scale);
    this.K.u.uHeat.value = heat * 0.55;
    this.K.u.uGlint.value = act.glint?.(u) ?? (Math.floor(c.time / 4.6) % 2 ? ((c.time % 4.6) / 4.6) * 6 - 0.4 : -9);
    this.K.u.uTime.value = c.time;
    // ── him ──
    const m = act.man?.(u, this.cur, c.time) ?? null;
    this.man.group.visible = !!m;
    this.ghost.visible = m?.see === "seen" || m?.see === "dark";
    const none = m?.see === "dark";
    this.ink.m.colorWrite = this.ink.m.depthWrite = !none;
    this.man.meshes.forEach((x) => (x.castShadow = !!m));
    p.only = m && m.see !== "seen" ? [this.ghost] : [];
    const S = this.K.saya;
    S.visible = !!m?.saya && (act.scab?.(u) ?? 0) > 0.5;
    this.sheath.visible = !!m?.saya && !S.visible;
    if (m?.saya)
      for (const o of [S, this.sheath]) {
        o.position.copy(m.saya.p);
        o.quaternion.copy(m.saya.q);
      }
    const U = p.place.u;
    U.uSilK.value = 0;
    if (m?.lamp) this.cast(c.gl, m.lamp, U);
    for (const o of [this.arc, this.wake, this.aura]) if (act.hide?.(u)) o.mesh.visible = false;
    if (p.only.length) p.shy = none ? this.ink.m : undefined;
    if (act.wave) act.wave(u, this.wave);
    else this.wave.mesh.visible = false;
    act.update?.(u, c);
  }
  /** Draw his outline from the lamp's place; the walls darken where it falls. */
  private cast(gl: THREE.WebGLRenderer, l: Lamp, U: PlaceScene["place"]["u"]) {
    const cam = this.silCam, old = gl.getRenderTarget(), par = this.group.parent, vis = this.ghost.visible;
    cam.fov = l.fov;
    cam.position.copy(l.from);
    cam.lookAt(l.at);
    cam.near = 0.1;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    this.ghost.visible = true;
    this.silScene.add(this.ghost, this.K.group);
    this.silScene.overrideMaterial = this.body;
    gl.setRenderTarget(this.sil);
    gl.setClearColor(0, 1);
    gl.clear();
    gl.render(this.silScene, cam);
    gl.setRenderTarget(old);
    this.group.add(this.ghost, this.K.group);
    this.ghost.visible = vis;
    void par;
    U.uSil.value = this.sil.texture;
    U.uSilM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    U.uSilK.value = l.k;
    U.uSilD.value = l.from.distanceTo(l.at) + 0.35;
  }
  leave() {
    this.at = null;
  }
  dispose() {
    this.K.dispose();
    this.man.dispose();
    this.sil.dispose();
    this.arc.dispose();
    this.wake.dispose();
    this.aura.dispose();
  }
}
