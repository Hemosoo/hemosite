/**
 * Cutting the exhibits. Any solid mesh handed to a `Cuts` can be divided by a
 * plane, for real, as many times as somebody likes: each cut splits whatever
 * pieces the last ones left. The halves part, hold, and close; the cut stays
 * as a gold line for a while, and then the thing is whole.
 *
 * A piece's place is the sum of the cuts it's on one side or the other of, so
 * any number of them can be open at once and each closes on its own time.
 */
import * as THREE from "three";
import { plain, slice } from "../blade/slice";
import type { Place } from "../stage/place";
import { ease } from "../stage/shot";
import { leafGold, seamGeometry, seamGold, type SeamU } from "./gold";
import { motor } from "./rooms/parts";

export interface Cut {
  /** Where it went, in the room. */
  plane: THREE.Plane;
  /** What the upper side does when it's fully open, metres; the other side does `under` times the opposite. */
  D: THREE.Vector3;
  under: number;
  /** 0 shut .. 1 open, and how much of its gold line shows. */
  open: number;
  seam: number;
  /** Seconds since it was made; the room runs a fixed one itself. */
  t: number;
  fixed: boolean;
  line: THREE.Material;
  u: SeamU;
}
interface Src {
  /** What the room moves; the skin and all the pieces hang from it. */
  host: THREE.Mesh;
  mesh: THREE.Mesh;
  g: THREE.BufferGeometry;
  mats: THREE.Material[];
}
interface Piece {
  src: Src;
  g: THREE.BufferGeometry;
  mesh: THREE.Mesh;
  side: Map<Cut, number>;
  base: boolean;
  /** Divided already, and its place taken by its halves: 1 by a visitor, for now; 2 by the room, for good. */
  gone: 0 | 1 | 2;
}
export interface CutOpts {
  gap?: number;
  slip?: number;
  /** Radius of the mended line, metres. */
  line?: number;
  /** Seconds a visitor's cut stays open, and how long it takes to close. */
  hold?: number;
  shut?: number;
}
const LIFE = { line: 14, end: 16 };
const v = new THREE.Vector3(), M = new THREE.Matrix4(), M3 = new THREE.Matrix3(), L = new THREE.Plane(), S = new THREE.Vector3(), NONE = new THREE.BufferGeometry();
NONE.setAttribute("position", new THREE.BufferAttribute(new Float32Array(0), 3));
NONE.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0);
NONE.boundingBox = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3());

export class Cuts {
  cuts: Cut[] = [];
  private src: Src[] = [];
  private pieces: Piece[] = [];
  private gold: THREE.Material;
  private place: Place;
  private spare: { m: THREE.Material; u: SeamU }[] = [];
  /** Frames the room's own halves have been shown, so they're on the card before they're needed. */
  private shown = 0;
  private o: Required<CutOpts>;
  constructor(place: Place, meshes: THREE.Mesh[], o: CutOpts = {}) {
    this.place = place;
    this.o = { gap: 0.05, slip: 0.05, line: 0.006, hold: 3.3, shut: 1, ...o };
    this.gold = leafGold(place);
    for (const mesh of meshes) this.add(mesh);
  }
  add(host: THREE.Mesh) {
    const g = host.geometry, mat = Array.isArray(host.material) ? host.material[0] : host.material, mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = host.castShadow;
    mesh.receiveShadow = host.receiveShadow;
    mesh.renderOrder = host.renderOrder;
    host.add(mesh);
    host.geometry = NONE;
    const s: Src = { host, mesh, g, mats: [mat, this.gold] };
    this.src.push(s);
    this.pieces.push({ src: s, g, mesh, side: new Map(), base: true, gone: 0 });
  }
  /** Every material it could need, once, so the first cut doesn't stop to compile. */
  warm(scene: THREE.Scene) {
    const l = this.line(), g = seamGeometry(new Float32Array([0, 0, 0, 0, 0.01, 0]), new THREE.Vector3(1, 0, 0), 0.001, 0.1);
    this.spare.push(l);
    const a = new THREE.Mesh(g, l.m), b = new THREE.Mesh(new THREE.BoxGeometry(0.001, 0.001, 0.001), this.gold);
    a.receiveShadow = b.receiveShadow = true;
    a.position.y = b.position.y = -40;
    a.frustumCulled = b.frustumCulled = false;
    scene.add(a, b);
  }
  private line() {
    return this.spare.pop() ?? seamGold(this.place);
  }
  /** Divide everything by a plane in the world. `along` is the way the edge went. */
  cut(plane: THREE.Plane, along: THREE.Vector3, o: { fixed?: boolean; D?: THREE.Vector3; under?: number; level?: boolean; only?: (m: THREE.Mesh) => boolean } = {}): Cut | null {
    const n = plane.normal, up = Math.abs(n.y) > 0.42, sg = up && n.y < 0 ? -1 : 1;
    if (sg < 0) plane = plane.clone().negate();
    const { gap, slip } = this.o, { m, u } = this.line();
    // on a table things can only slide apart
    if (o.level) (o.D = new THREE.Vector3(plane.normal.x, 0, plane.normal.z).normalize().multiplyScalar(gap).addScaledVector(along, slip)).y = 0;
    const c: Cut = { plane: plane.clone(), D: o.D ?? new THREE.Vector3().copy(plane.normal).multiplyScalar(up ? gap * 1.7 : gap).addScaledVector(along, up ? slip * 1.5 : slip), under: o.under ?? (up && !o.level ? 0 : 1), open: 0, seam: 0, t: 0, fixed: !!o.fixed, line: m, u };
    let any = false;
    for (const p of [...this.pieces]) {
      if (p.gone) continue;
      if (o.only && !o.only(p.src.mesh)) continue;
      p.mesh.updateWorldMatrix(true, false);
      L.copy(plane).applyMatrix4(M.copy(p.mesh.matrixWorld).invert());
      const g = p.g;
      if (!g.boundingBox) g.computeBoundingBox();
      const b = g.boundingBox!;
      let lo = 1e9, hi = -1e9;
      for (let i = 0; i < 8; i++) {
        const d = L.distanceToPoint(v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z));
        lo = Math.min(lo, d);
        hi = Math.max(hi, d);
      }
      const eps = (hi - lo) * 0.004;
      if (lo > -eps || hi < eps) {
        p.side.set(c, lo > -eps ? 1 : -1);
        continue;
      }
      const k = S.setFromMatrixScale(p.mesh.matrixWorld).x, h = slice(p.g === p.src.g ? plain(p.g) : p.g, L);
      if (!h.over || !h.under) {
        p.side.set(c, h.over ? 1 : -1);
        continue;
      }
      any = true;
      const mk = (g: THREE.BufferGeometry, s: number) => {
        const q = new THREE.Mesh(g, p.src.mats);
        q.castShadow = p.src.mesh.castShadow;
        q.receiveShadow = true;
        q.renderOrder = p.src.mesh.renderOrder;
        p.src.host.add(q);
        const r: Piece = { src: p.src, g, mesh: q, side: new Map(p.side), base: c.fixed, gone: 0 };
        r.side.set(c, s);
        this.pieces.push(r);
        return r;
      };
      const over = mk(h.over, 1);
      mk(h.under, -1);
      const e = outline(h.over, L);
      if (e.length) {
        const line = new THREE.Mesh(seamGeometry(e, L.normal, this.o.line / k, 0.05 / k), m);
        line.receiveShadow = true;
        line.visible = false;
        line.userData.of = c;
        over.mesh.add(line);
      }
      // earlier lines stay on whichever half is over them; close enough, and they fade
      for (const x of [...p.mesh.children]) if (x.userData.of && !p.base) over.mesh.add(x);
      if (p.base && (!c.fixed || p.mesh === p.src.mesh)) {
        p.gone = c.fixed ? 2 : 1;
        p.mesh.visible = false;
      } else {
        p.mesh.removeFromParent();
        p.g.dispose();
        this.pieces.splice(this.pieces.indexOf(p), 1);
      }
    }
    if (!any) {
      this.spare.push({ m, u });
      this.pieces.forEach((p) => p.side.delete(c));
      return null;
    }
    this.cuts.push(c);
    // never more than a handful at once: the oldest shuts
    const free = this.cuts.filter((x) => !x.fixed);
    if (free.length > 4) free[0].t = Math.max(free[0].t, this.o.hold);
    this.set();
    return c;
  }
  /** How far the cuts have carried something that stands at p. */
  shift(p: THREE.Vector3, out: THREE.Vector3) {
    out.set(0, 0, 0);
    for (const c of this.cuts) if (c.open) out.addScaledVector(c.D, c.open * (c.plane.distanceToPoint(p) > 0 ? 1 : -c.under));
    return out;
  }
  update(dt: number) {
    let moving = false;
    const { hold, shut } = this.o;
    for (const c of this.cuts) {
      if (!c.fixed) {
        c.t += dt;
        const t = c.t;
        // the blade is through at once; the halves notice a moment later
        const go = 0.16 * (1 - Math.exp(-t / 0.018)) + 0.84 * motor((t - 0.34) / 0.8), back = motor((t - hold) / shut);
        c.open = go * (1 - back) + 0.012 * Math.sin(t * 2.1) * go * (1 - back);
        c.seam = ease((t - hold - shut * 0.86) / 0.35) * (1 - ease((t - LIFE.line) / (LIFE.end - LIFE.line)));
      }
      moving ||= c.open !== 0;
      c.u.uR.value = c.seam;
    }
    const free = this.cuts.filter((c) => !c.fixed);
    if (free.length && free.every((c) => c.t > LIFE.end)) this.whole();
    if (this.cuts.length) this.set();
    return moving;
  }
  /** Is any cut of the visitor's still open? */
  get busy() {
    return this.cuts.some((c) => !c.fixed && c.t < this.o.hold + this.o.shut);
  }
  private set() {
    let host: THREE.Mesh | null = null;
    // before the room's own cut lands the thing is in one piece: two halves pushed together let the gold through in hairlines
    const uncut = this.cuts.every((c) => c.fixed && !c.open && c.seam <= 0.01) && ++this.shown > 8;
    for (const p of this.pieces) {
      if (p.gone === 2) p.mesh.visible = uncut;
      if (p.gone) continue;
      if (p.base && p.mesh !== p.src.mesh) p.mesh.visible = !uncut;
      v.set(0, 0, 0);
      for (const [c, s] of p.side) if (c.open) v.addScaledVector(c.D, c.open * (s > 0 ? 1 : -c.under));
      if (v.lengthSq() > 0) {
        // whatever carries it may be turned: a cut opens in the room's directions
        if (host !== p.src.host) M3.setFromMatrix4(M.copy((host = p.src.host).matrixWorld).invert());
        v.applyMatrix3(M3);
      }
      p.mesh.position.copy(v);
      p.mesh.renderOrder = p.src.host.renderOrder;
      for (const x of p.mesh.children) if (x.userData.of) x.visible = (x.userData.of as Cut).seam > 0.01;
    }
  }
  /** Forget the visitor's cuts. */
  whole() {
    for (const p of [...this.pieces]) {
      if (p.base) {
        if (p.gone === 1) {
          p.gone = 0;
          p.mesh.visible = true;
        }
        for (const c of [...p.side.keys()]) if (!c.fixed) p.side.delete(c);
      } else {
        p.mesh.removeFromParent();
        p.g.dispose();
        for (const x of p.mesh.children) (x as THREE.Mesh).geometry.dispose();
        this.pieces.splice(this.pieces.indexOf(p), 1);
      }
    }
    for (const c of this.cuts) if (!c.fixed) this.spare.push({ m: c.line, u: c.u });
    this.cuts = this.cuts.filter((c) => c.fixed);
    this.set();
  }
}
/** The outline of the face just made: the edges only one of its triangles has. */
function outline(g: THREE.BufferGeometry, plane: THREE.Plane) {
  const gr = g.groups[1], ix = g.index!, P = g.attributes.position as THREE.BufferAttribute;
  if (!gr) return new Float32Array();
  if (!g.boundingSphere) g.computeBoundingSphere();
  const tol = g.boundingSphere!.radius * 2e-4, on = (i: number) => Math.abs(plane.distanceToPoint(v.fromBufferAttribute(P, i))) < tol;
  const seen = new Map<string, [number, number] | null>(), key = (i: number) => `${Math.round(P.getX(i) / tol)},${Math.round(P.getY(i) / tol)},${Math.round(P.getZ(i) / tol)}`;
  for (let t = gr.start; t < gr.start + gr.count; t += 3) {
    const f = [ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)];
    if (!f.every(on)) continue;
    for (let e = 0; e < 3; e++) {
      const a = f[e], b = f[(e + 1) % 3], ka = key(a), kb = key(b), k = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
      seen.set(k, seen.has(k) ? null : [a, b]);
    }
  }
  const out: number[] = [];
  for (const e of seen.values()) if (e) out.push(P.getX(e[0]), P.getY(e[0]), P.getZ(e[0]), P.getX(e[1]), P.getY(e[1]), P.getZ(e[1]));
  return new Float32Array(out);
}
