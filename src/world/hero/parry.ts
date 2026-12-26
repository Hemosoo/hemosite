/**
 * The visitor's own cut. Drag across the picture anywhere he's standing and
 * something is thrown up at him: he draws, and takes it along that line. It's
 * divided by the plane the drag made, so no two come apart alike.
 */
import * as THREE from "three";
import { Wave } from "../../blade/bits";
import { copyPose, free, kata, newPose, swing, type Kata, type Pose, type V3 } from "../../blade/kata";
import { drawnFrom, type Body } from "../../blade/man";
import { plain as flat } from "../../blade/slice";
import { Toss, type Tossed } from "../../blade/toss";
import type { Kit } from "../life";
import { page, plain, stuff } from "../life/parts";
import type { SetName } from "../model";

const IMPACT = 0.36, END = 1.75;
/** Something from each place, solid all through. */
function props(k: Kit): { to: number; o: Tossed }[] {
  const solid = (g: THREE.BufferGeometry) => {
    const f = flat(g);
    f.clearGroups();
    return f;
  };
  const M = (s: SetName, c: [number, number, number], r = 0.8) => plain(k, s, c, r), canvas = (w: number, h: number, f: (x: CanvasRenderingContext2D) => void) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    f(c.getContext("2d")!);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const house = new THREE.Shape();
  house.moveTo(-0.17, -0.17).lineTo(0.17, -0.17).lineTo(0.17, 0.08).lineTo(0, 0.24).lineTo(-0.17, 0.08).closePath();
  const parcel = M("works", [1, 1, 1], 0.9), roll = M("works", [1, 1, 1], 0.88), ball = M("gym", [1, 1, 1], 0.7), chip = M("den", [1.9, 1.9, 1.9], 0.45);
  parcel.map = canvas(256, 256, (x) => {
    x.fillStyle = "#b08a5a";
    x.fillRect(0, 0, 256, 256);
    x.fillStyle = "#a3301c";
    x.fillRect(108, 0, 40, 256);
  });
  roll.map = page(5);
  ball.map = canvas(512, 256, (x) => {
    x.fillStyle = "#b4541f";
    x.fillRect(0, 0, 512, 256);
    x.strokeStyle = "#17110d";
    x.lineWidth = 7;
    for (const u of [0, 128, 256, 384, 512]) x.strokeRect(u, -9, 0.01, 300);
    x.strokeRect(-9, 128, 600, 0.01);
  });
  chip.map = canvas(512, 64, (x) => {
    x.fillStyle = "#8d1f14";
    x.fillRect(0, 0, 512, 64);
    x.fillStyle = "#e8dcc0";
    for (let i = 0; i < 8; i++) x.fillRect(i * 64, 0, 28, 64);
  });
  const line = M("theatre", [0.05, 0.05, 0.06], 0.25);
  return [
    // the title: an offcut of the block he came out of
    { to: 2.5, o: { g: solid(new THREE.BoxGeometry(0.34, 0.42, 0.3)), mats: [stuff(k, "campus", "bass"), stuff(k, "campus", "bass", { color: [1.15, 0.92, 0.62] })] } },
    // Penn: a course reader
    { to: 10, o: { g: solid(new THREE.BoxGeometry(0.34, 0.46, 0.085)), mats: [M("campus", [0.05, 0.075, 0.17], 0.7), M("campus", [0.78, 0.72, 0.58], 0.95)], face: new THREE.Euler(0.2, 0.4, 0.3) } },
    { to: 18, o: { g: solid(new THREE.BoxGeometry(0.44, 0.3, 0.32)), mats: [parcel, M("works", [0.5, 0.38, 0.24], 0.95)] } },
    // 2025: a drum of line
    { to: 22.5, o: { g: solid(new THREE.CylinderGeometry(0.2, 0.2, 0.26, 40).rotateZ(1.2)), mats: [M("works", [0.55, 0.045, 0.02], 0.6), M("works", [0.42, 0.22, 0.1], 0.6)] } },
    { to: 29, o: { g: solid(new THREE.CylinderGeometry(0.15, 0.15, 0.62, 40).rotateZ(1.3)), mats: [roll, M("works", [0.82, 0.78, 0.68], 0.95)] } },
    // the bench: a house that didn't make it onto the map
    { to: 42, o: { g: solid(new THREE.ExtrudeGeometry(house, { depth: 0.3, bevelEnabled: false }).translate(0, 0, -0.15)), mats: [stuff(k, "studio", "bass"), stuff(k, "studio", "bass", { color: [1.15, 0.92, 0.62] })] } },
    // PennSori: a record
    { to: 50, o: { g: solid(new THREE.CylinderGeometry(0.26, 0.26, 0.022, 64).rotateX(1.35)), mats: [line, M("theatre", [0.5, 0.03, 0.02], 0.4)], face: new THREE.Euler(0.1, 0.3, 0) } },
    { to: 58, o: { g: solid(new THREE.SphereGeometry(0.1195, 40, 26)), mats: [ball, M("gym", [0.03, 0.022, 0.02], 0.8)] } },
    { to: 99, o: { g: solid(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 48).rotateX(1.2)), mats: [chip, M("den", [0.82, 0.76, 0.62], 0.6)] } },
  ];
}
export class Parry {
  toss = new Toss();
  private set: { to: number; o: Tossed }[];
  private t = -1;
  private k: Kata | null = null;
  private base = newPose();
  private twist = 0;
  private far = 1;
  private o = new THREE.Vector3();
  private f = new THREE.Vector3(0, 0, 1);
  private n = new THREE.Vector3(0, 1, 0);
  private wave = new Wave();
  root = new THREE.Group();
  private drawn = false;
  constructor(k: Kit) {
    this.set = props(k);
    this.root.add(this.toss.group, this.wave.mesh);
  }
  get on() {
    return this.t >= 0;
  }
  /** Seconds either side of the edge arriving. */
  get since() {
    return this.t < 0 ? -9 : this.t - IMPACT;
  }
  /** Asked for, from here: where he is on the route, and the drag, right and up. */
  ask(t: number, dx: number, dy: number, body: Body, cam: THREE.PerspectiveCamera, now: Pose, drawn: boolean) {
    if (this.t >= 0) return;
    const P = body.man.bones.pelvis.matrix.elements, q = cam.quaternion, at = new THREE.Vector3(P[12], P[13], P[14]), D = new THREE.Vector3(dx, dy, 0).normalize().applyQuaternion(q);
    const eye = cam.position.clone().sub(at), far = eye.length(), side = at.clone().project(cam).x > 0 ? -1 : 1;
    eye.setY(0).normalize();
    // he turns to meet it out where we can see it: towards us, and towards the middle of the picture
    const T = eye.clone().multiplyScalar(0.5).addScaledVector(new THREE.Vector3(eye.z, 0, -eye.x), side * 0.87).normalize(), off = Math.atan2(T.x, T.z) - body.yaw;
    this.twist = Math.atan2(Math.sin(off), Math.cos(off));
    const from = D.clone().negate();
    // a stroke straight along his line of sight is brought round to the side
    from.addScaledVector(T, -from.dot(T) * 0.9);
    if (from.lengthSq() < 0.04) from.set(0, 1, 0);
    from.normalize().addScaledVector(T, -0.2);
    // from a long way off it had better be something big
    const k = THREE.MathUtils.clamp(far / 6.5, 1, 2.3), y0 = body.feet, c = new THREE.Vector3(P[12], y0 + 1.2, P[14]);
    const s = swing({ t: [0.2, 0.74], c: c.toArray() as V3, from: from.toArray() as V3, through: T.toArray() as V3, r: 0.5, hit: (IMPACT - 0.2) / 0.54, past: 0.75, lag: 0.8 });
    copyPose(this.base, now);
    this.drawn = drawn;
    const { base } = this, out = (u: number, o: Pose) => (drawn ? void copyPose(o, base) : void drawnFrom(base, 1.02 * u, o));
    this.k = kata([free([0, 0.1], (u, o) => out(u * u, o)), s, free([1.2, 1.24], (_u, o) => out(1, o)), free([1.3, 1.62], (u, o) => out(1 - u * u * (3 - 2 * u), o))]);
    this.t = 0;
    this.o.copy(c).setY(y0 + 1.22);
    this.f.copy(T);
    this.n.copy(s.n);
    this.far = k;
    const p = this.set.find((x) => t < x.to)!.o;
    this.toss.throw(p, cam, this.o.clone().addScaledVector(T, 0.62 + 0.42 * k), s.n, IMPACT, k);
  }
  /** Time passes; and which way he's turned. Before he's stood up. */
  tick(dt: number, body: Body) {
    if (this.t >= 0) {
      const d = this.t - IMPACT;
      // held a moment as it goes through
      this.t += dt * (d > 0 && d < 0.05 ? 0.22 : 1);
      if (this.t > END) this.t = -1;
    }
    this.toss.update(dt);
    const t = this.t, S = THREE.MathUtils.smoothstep, d = t - IMPACT;
    body.spin = t < 0 ? 0 : this.twist * S(t, 0, 0.2) * (1 - S(t, 1.35, END));
    body.hop = t < 0 ? 0 : 0.07 * Math.sin(Math.PI * Math.min(1, t / 0.2)) + (t > 1.35 ? 0.05 * Math.sin(Math.PI * ((t - 1.35) / (END - 1.35))) : 0);
    this.wave.set(this.o, this.f, this.n, 0.9 + (this.far * 9) * (1 - Math.exp(-Math.max(0, d) * 3.4)), d > 0 ? Math.exp(-d * 5.5) : 0, 0.16 * this.far, 1.05);
  }
  /** Set himself for it, over whatever he was doing. */
  sway(body: Body) {
    if (this.t < 0) return;
    const t = this.t, S = THREE.MathUtils.smoothstep, up = S(t, 0, 0.16) * (1 - S(t, 1.15, 1.6)), go = S(t, 0.26, 0.42);
    body.ease({ low: 0.1 * up, bend: 0.1 * up, turn: up * (0.5 - 0.95 * go) });
    body.grip(t < 0.24 ? "draw" : t < 1.25 ? (this.drawn ? "both" : "right") : this.drawn ? "both" : "draw");
  }
  /** And the sword: `P` is where it would have been. */
  lay(P: Pose) {
    if (this.t < 0) return false;
    copyPose(this.base, P);
    this.k!.at(this.t, P);
    return true;
  }
  /** Where the sword was a moment ago. */
  at(ago: number, o: Pose) {
    if (this.t < 0 || this.t - ago < 0.1 || this.t > 1.15) return false;
    this.k!.at(this.t - ago, o);
    return true;
  }
  clear() {
    this.t = -1;
    this.toss.clear();
  }
}
