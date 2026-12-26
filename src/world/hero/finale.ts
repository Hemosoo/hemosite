/**
 * The last cut. The town is a model on a bench, and whoever made it is
 * standing there; from the roof he sees himself. They draw together. One
 * plane goes through every building at once, and when the sword is set down
 * the top of the town slides off along it, and every room you've been in is
 * open to the light. Drag, and he'll cut it again, where you say.
 */
import * as THREE from "three";
import { Wave } from "../../blade/bits";
import type { Kit } from "../life";
import { plain, tweak } from "../life/parts";
import { AIR, CUT, SETS, sky } from "../model";
import { into } from "../route";
import { LENGTH } from "../script";
import { Since } from "./barriers";
import { HIT, P3, slowAt } from "./score";

/** Where the one at the bench stands, in the workshop's own metres. */
export const MAKER = new THREE.Vector3(...P3(5.55, 17.75, 1.0));
/** The town's edge, to know when the top has run out of table. */
const X = [-58, 52], Z = [-44, 44], PULL = 24, STICK = 0.24;
const clamp = THREE.MathUtils.clamp;

export class Finale {
  plane = new THREE.Plane();
  /** How the lid has moved. */
  lid = new THREE.Matrix4();
  /** The town is in two; and the upper part hasn't gone yet. */
  open = false;
  over = false;
  root = new THREE.Group();
  /** Backs of walls, filled in: what the town is made of. */
  section: THREE.ShaderMaterial;
  private wave = new Wave();
  private town = new Since(HIT.town);
  private plant = new Since(HIT.plant);
  private down = new THREE.Vector3();
  private pivot = new THREE.Vector3();
  private axis = new THREE.Vector3();
  private c1 = 1;
  private next: THREE.Plane | null = null;
  private th: number | null = null;
  private back = false;
  private reach = { value: 0 };
  private made = 0;
  /** How brightly the line across the town burns. */
  glow = 0;
  constructor(k: Kit) {
    // through the exchange at desk height, the theatre over the seats, the court at the knees
    this.set(new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(0.035, 1, 0.1).normalize(), new THREE.Vector3(0, 6.6, 0)));
    const o = this.wave.mesh.material as THREE.ShaderMaterial;
    o.depthTest = true;
    this.root.add(this.wave.mesh, ...this.path(k));
    this.section = new THREE.ShaderMaterial({
      side: THREE.BackSide, uniforms: { ...sky, uWarm: { value: 1 } },
      vertexShader: "varying vec3 vWP, vV; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vWP = w.xyz; vec4 v = viewMatrix * w; vV = -v.xyz; gl_Position = projectionMatrix * v; }",
      fragmentShader: `varying vec3 vWP, vV; uniform float uWarm; ${AIR}${CUT}
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){
  if (cutD(vWP) * uCutS < 0.) discard;
  // where the eye meets the cut itself: it's drawn on that
  vec3 d = vWP - cameraPosition; float s = -cutD(cameraPosition) / dot(d, uCutP.xyz); vec3 q = cameraPosition + d * clamp(s, 0., 1.);
  // limewood, sawn across: rings about a heart somewhere under the square, and pores
  vec2 g = q.xz * vec2(1., 1.06) + vec2(6., 3.); float w = n(q.xz * .09) * 5., r = length(g) + w; float ring = .5 + .5 * sin(r * 3.4 + 1.4 * n(q.xz * .5)); ring = pow(ring, 3.);
  vec3 c = mix(vec3(.62, .44, .26), vec3(.44, .27, .14), ring * .55 + .2 * n(q.xz * vec2(9., 7.))); c *= .82 + .3 * n(q.xz * 2.3);
  float lamp = 1. / (1. + pow(length(q.xz - vec2(6., -2.)) / 46., 2.));
  gl_FragColor = vec4(air(c * mix(vec3(.10, .12, .2), vec3(1.05, .74, .42), .35 + .65 * lamp) * .62 * uWarm, vV), 1.);
}`,
    });
    const cut = /^(lit|bulb|cool|glass|boardglass|pane|water|sponge|spongeo|rust|serp|flock|black|brass|steel|rimr|paper|card)$/;
    for (const s of SETS) k.model.sets[s].root.traverse((x) => {
      const m = x as THREE.Mesh;
      if (m.isMesh && !cut.test((m.material as THREE.Material).name)) m.layers.enable(3);
    });
  }
  /** A new plane, and everything that follows from it. */
  private set(p: THREE.Plane) {
    this.plane.copy(p);
    // through what's built, never through the ground it's built on
    const low = Math.min(...X.flatMap((x) => Z.map((z) => -(p.constant + p.normal.x * x + p.normal.z * z) / p.normal.y)));
    if (low < 0.4) this.plane.constant -= (0.4 - low) * p.normal.y;
    const n = this.plane.normal, h = new THREE.Vector3(n.x, 0, n.z).normalize(), slope = Math.hypot(n.x, n.z) / n.y;
    this.down.copy(h).setY(-slope).normalize();
    // from the middle, how far to the edge of the slab that way
    const far = Math.min(...[[h.x, X], [h.z, Z]].map(([d, e]) => (Math.abs(d as number) < 1e-3 ? 1e9 : ((d as number) > 0 ? (e as number[])[1] : (e as number[])[0]) / (d as number))));
    this.pivot.copy(h).multiplyScalar(far);
    this.plane.projectPoint(this.pivot, this.pivot);
    this.axis.set(h.z, 0, -h.x);
    this.c1 = Math.sqrt((2 * far) / PULL);
  }
  /** The red thread, on the floor he walked on. */
  private path(k: Kit) {
    const runs: [number, number, number][][] = [
      [[-60, -29, 0.3], [-53, -26.2, 0.3], [-43, -21.9, 0.3], [-39.9, -20.4, 1.12], [-38.6, -22.2, 0.3], [-25.5, -23.7, 0.3], [-24, -22.8, -5], [-24, -4, -5], [-24, 9.9, -5], [-24.6, 12.6, 0.8], [-27.4, 8.5, 0.8], [-31, 7.0, 4.2], [-33.1, 9.9, 6.86], [-31.6, 8.7, 6.1], [-29.9, 8.5, 6.1], [-27.6, 7, 9.4], [-25, 11.8, 11.4], [-20.6, 12.6, 11.4], [-16.8, 14, 12.3], [-5.6, 14, 5.4], [-1.5, 14, 2.2], [3.4, 13.4, 0.2], [5, 14.3, 0.2], [6.2, 15.4, 0.2], [5.7, 15.6, 1.2], [5.5, 17.5, 1.2]],
      [[31, 44.5, 0.3], [31, 36, 0.3], [31, 33, 1.3], [31, 30.6, 2.1], [31, 24, 1.3], [31, 17.7, 0.45], [30.6, 14.6, 1.3], [30.2, 10.5, 1.3], [30.8, 8.3, 1.3], [31.3, -2, 1.3], [31.4, -13.2, 1.3], [30.6, -15.6, 1.3], [31, -18.6, 1.3], [31, -20.4, 0.9], [31, -20.42, -4.6], [29, -21.8, -5.4], [26.6, -17.3, -5.4], [10.4, -16, -5.4], [10.45, -14, -5.3], [10.45, -14, 12]],
    ];
    const len = runs.map((r) => r.slice(1).reduce((s, p, i) => s + Math.hypot(...p.map((v, j) => v - r[i][j])), 0)), all = len[0] + len[1];
    return runs.map((r, i) => {
      const c = new THREE.CatmullRomCurve3(r.map((p) => new THREE.Vector3(...P3(...p))), false, "centripetal"), a = i ? len[0] / all : 0, b = len[i] / all;
      const m = tweak(plain(k, "campus", [0.5, 0.022, 0.01], 0.7, { emit: [0.2, 0.008, 0.003] }), `path${i}`, { uReach: this.reach }, {
        head: "varying float vS;", vertex: `vS = ${a.toFixed(4)} + ${b.toFixed(4)} * uv.x;`,
        fragment: (s) => s.replace("#include <common>", "#include <common>\nvarying float vS; uniform float uReach;").replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\n if (vS > uReach) discard;"),
      });
      const o = new THREE.Mesh(new THREE.TubeGeometry(c, Math.ceil(len[i] * 3), 0.1, 6), m);
      o.frustumCulled = false;
      o.castShadow = false;
      return o;
    });
  }
  /** Cut it again: a stroke across the picture, end to end. */
  again(a: THREE.Ray, b: THREE.Ray, eye: THREE.Vector3) {
    if (this.th !== null) return;
    const flat = new THREE.Plane(new THREE.Vector3(0, 1, 0), -5), p = new THREE.Vector3(), q = new THREE.Vector3();
    if (!a.intersectPlane(flat, p) || !b.intersectPlane(flat, q)) return;
    p.clampLength(0, 90);
    q.clampLength(0, 90);
    const d = q.clone().sub(p).setY(0);
    if (d.lengthSq() < 9) return;
    d.normalize();
    const mid = p.add(q).multiplyScalar(0.5), h = new THREE.Vector3(d.z, 0, -d.x), out = eye.clone().setY(0).normalize();
    // the top always comes away on your side of it, never on his
    if (h.dot(out) < 0) h.negate();
    h.addScaledVector(out, 0.35).normalize();
    if (h.x > 0.25) h.setX(0.25).normalize();
    // each time at another floor
    const z = [9.4, 5.6, 12.6, 7.4][this.made++ % 4];
    mid.set(clamp(mid.x, -40, 40), z, clamp(mid.z, -26, 26));
    this.next = new THREE.Plane().setFromNormalAndCoplanarPoint(h.multiplyScalar(0.11).setY(1).normalize(), mid);
    this.th = LENGTH;
    this.back = true;
  }
  /** The moment he's living in: the route's own, unless he's been asked to do it over. And which way it's going. */
  clock(t: number, dt: number): { t: number; v: number } | null {
    if (this.th === null) return null;
    if (t < LENGTH - 0.4) {
      this.th = null;
      return null;
    }
    if (this.back) {
      this.th -= dt * 8.5;
      if (this.th <= HIT.town - 0.42) {
        this.th = HIT.town - 0.42;
        this.back = false;
        if (this.next) this.set(this.next);
        this.next = null;
      }
      return { t: this.th, v: -1 };
    }
    this.th += dt * 1.25 * slowAt(this.th);
    if (this.th >= LENGTH) this.th = null;
    return { t: this.th ?? LENGTH, v: 1 };
  }
  update(t: number, dt: number) {
    const c = this.town.step(t, dt), p = this.plant.step(t, dt), u = p - STICK;
    // ── the stroke crossing the table ──
    const O = into(MAKER.clone()).setY(0), r = 20 + c * 460;
    this.plane.projectPoint(O, O);
    sky.uSeam.value.set(O.x, O.y, O.z, r);
    sky.uCutP.value.set(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant);
    this.glow = c <= 0 ? 0 : (0.25 + Math.exp(-c * 1.6)) * Math.exp(-Math.max(0, u) * 1.5);
    this.wave.set(O, new THREE.Vector3(-1, 0, 0.35), this.plane.normal, r, c > 0 ? Math.exp(-c * 5) : 0, 0.16, 1.0);
    // ── the top of the town ──
    this.open = u > 0;
    this.over = u > this.c1 + 1.7;
    this.lid.identity();
    if (u > 0 && !this.over) {
      const w = Math.max(0, u - this.c1), v = PULL * this.c1, s = w > 0 ? 0.5 * v * this.c1 + v * 0.8 * w : 0.5 * PULL * u * u;
      const M = new THREE.Matrix4();
      this.lid.makeTranslation(this.down.x * s, this.down.y * s, this.down.z * s);
      if (w > 0) {
        const tip = new THREE.Matrix4().makeTranslation(this.pivot).multiply(M.makeRotationAxis(this.axis, 0.85 * w * w)).multiply(new THREE.Matrix4().makeTranslation(this.pivot.clone().negate()));
        this.lid.premultiply(tip);
        const f = Math.max(0, w - 0.35);
        this.lid.premultiply(M.makeTranslation(0, -95 * f * f, 0));
      }
    }
    this.reach.value = clamp((t - 81.2) / 3.2, 0, 1);
    for (const o of this.root.children.slice(1)) o.visible = this.reach.value > 0;
  }
  dispose() {
    this.section.dispose();
  }
}
