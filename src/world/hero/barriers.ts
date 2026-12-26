/**
 * What stands in the way. Each thing is really cut, by the plane the blade
 * was in, and falls the way it would; walk back and it closes up again.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Chips, Sparks } from "../../blade/bits";
import { Cleave } from "../../blade/cleave";
import { plain as flat } from "../../blade/slice";
import type { Kit } from "../life";
import { at, box, plain, stuff } from "../life/parts";
import { film } from "../script";
import { CUT, HIT, OPEN, P3 } from "./score";

/** Seconds since a strike. It keeps real time while you walk on, and unwinds with you when you walk back. */
export class Since {
  c = 0;
  private was = -99;
  t0: number;
  constructor(t0: number) {
    this.t0 = t0;
  }
  step(t: number, dt: number) {
    const d = t - this.t0;
    if (d <= 0) this.c = 0;
    else if (t < this.was - 1e-5) this.c *= Math.min(1, d / Math.max(1e-4, this.was - this.t0));
    else this.c = this.was <= this.t0 ? d : Math.max(this.c + dt, d);
    this.was = t;
    return this.c;
  }
}
export interface Barrier {
  root: THREE.Object3D;
  on: [number, number];
  update(t: number, dt: number, time: number): void;
}
const V = (p: readonly number[]) => new THREE.Vector3(p[0], p[1], p[2]);
const floor = (z: number) => new THREE.Plane(new THREE.Vector3(0, 1, 0), -z);
/** Fresh steel: white, orange, then only bright. */
const hotC = (c: number, m: THREE.MeshStandardMaterial) => m.emissive.setRGB(9 * Math.exp(-c * 1.6), 3.2 * Math.exp(-c * 2.3), 0.9 * Math.exp(-c * 3.4));
const gust = (p: THREE.Vector3, k: number, r: number) => film.gusts.push({ p, k, r });
/** Fires once each time the clock runs forward over a moment. */
const crossing = (t0: number, f: () => void) => {
  let was = 99;
  return (t: number) => {
    if (was < t0 && t >= t0 && t - was < 0.6) f();
    was = t;
  };
};

/** The iron gate at the head of the walk. */
export function gate(k: Kit): Barrier {
  const root = new THREE.Group(), iron = stuff(k, "campus", "black"), hot = plain(k, "campus", [0.5, 0.5, 0.52], 0.35, { metal: 0.9, emit: [1, 1, 1] }), X = -52;
  const top = (y: number) => 2.85 + 1.0 * Math.sqrt(Math.max(0, 1 - (y / 2.72) ** 2));
  const leaves = [1, -1].map((s) => {
    const G: THREE.BufferGeometry[] = [], put = (g: THREE.BufferGeometry, x: number, y: number, z: number) => G.push(flat(g, new THREE.Matrix4().setPosition(x, z, -y)));
    const bar = (y: number, z0: number, z1: number, w = 0.026) => put(box(w, w, z1 - z0), 0, y, (z0 + z1) / 2);
    bar(s * 2.66, 0.05, 3.1, 0.06);
    bar(s * 0.03, 0.05, top(0) - 0.12, 0.05);
    for (const z of [0.22, 1.12, 2.5]) put(box(0.03, 2.62, 0.055), 0, s * 1.345, z);
    for (let i = 1; i < 19; i++) {
      const y = s * (0.03 + i * 0.1385), h = top(y);
      bar(y, 0.22, h);
      put(new THREE.ConeGeometry(0.034, 0.17, 4, 1), 0, y, h + 0.085);
      put(new THREE.OctahedronGeometry(0.03, 0), 0, y, h);
      if (i % 2) put(new THREE.TorusGeometry(0.062, 0.011, 5, 12).rotateY(Math.PI / 2), 0, s * (0.03 + (i + 0.5) * 0.1385), 1.24);
      else put(new THREE.TorusGeometry(0.062, 0.011, 5, 12).rotateY(Math.PI / 2), 0, s * (0.03 + (i + 0.5) * 0.1385), 2.38);
    }
    const g = mergeGeometries(G.map((q) => { const o = q.index ? q.toNonIndexed() : q; o.deleteAttribute("uv"); return o; }))!, O = at([X, -25, 0.04]);
    const idx = new Uint32Array(g.attributes.position.count).map((_, i) => i);
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const c = new Cleave(g, [iron, hot], { planes: [CUT.gate.plane.clone()], at: O, floors: [floor(0.05)], seconds: 3, bounce: 0.2, rub: 0.55, push: (p) => {
      const up = CUT.gate.plane.distanceToPoint(p) * Math.sign(CUT.gate.plane.normal.y) > 0;
      return up ? { v: new THREE.Vector3(2.6 + s * 0.3, 0.7, -s * 0.5), w: new THREE.Vector3(0.25 * s, s * 0.5, -1.15), wait: 0.03 + (s > 0 ? 0.05 : 0) } : {};
    } });
    c.meshes.forEach((m) => (m.castShadow = m.receiveShadow = true));
    // what's left on the hinges is knocked open
    const sill = new THREE.Group(), hinge = at([X, -25 + s * 2.7, 0]);
    sill.position.copy(hinge);
    const rest = c.meshes.filter((_, i) => {
      const p = c.meshes[i].position;
      return CUT.gate.plane.distanceToPoint(p) * Math.sign(CUT.gate.plane.normal.y) <= 0;
    });
    root.add(c.group);
    return { c, s, rest, hinge, home: rest.map((m) => m.position.clone()) };
  });
  const sparks = new Sparks(110, 6, [7, 4.4, 2], 5, { from: at([X, -27.6, 1.0]), to: at([X, -22.4, 2.6]), dur: 0.09 }, new THREE.Vector3(1.2, 0.6, 0));
  root.add(sparks.mesh);
  const s0 = new Since(HIT.gate), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), hit = crossing(HIT.gate, () => gust(at([X + 1, -25.4, 0.5]), 7, 5));
  return {
    root, on: [-9, 9.6],
    update(t, dt) {
      const c = s0.step(t, dt);
      hit(t);
      for (const l of leaves) {
        l.c.at(c);
        const a = l.s * -1.45 * (1 - Math.exp(-Math.max(0, c - 0.12) * 2.6)) * (1 + 0.05 * Math.sin(c * 5) * Math.exp(-c));
        q.setFromAxisAngle(up, a);
        l.rest.forEach((m, i) => {
          m.position.copy(l.home[i]).sub(l.hinge).applyQuaternion(q).add(l.hinge);
          m.quaternion.copy(q);
        });
      }
      hotC(c <= 0 ? 9 : c, hot);
      sparks.at(c > 0 ? c : -1);
    },
  };
}

/** The block he was cut from, with the print pasted on it. */
export async function block(k: Kit): Promise<Barrier> {
  const root = new THREE.Group(), W = 0.98, D = 0.86, H = 1.98, { spot, yaw } = OPEN;
  const load = (u: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = no; i.src = u; });
  const [print, oak] = await Promise.all([load(`${import.meta.env.BASE_URL}blade/print.webp`), k.model.tex("oak_veneer_01")]);
  const c = document.createElement("canvas"), g2 = c.getContext("2d")!;
  c.width = c.height = 2048;
  g2.fillStyle = "#c79d63";
  g2.fillRect(0, 0, 2048, 2048);
  g2.globalAlpha = 0.6;
  try { g2.drawImage(oak.image as CanvasImageSource, 0, 0, 2048, 2048); } catch { /* the flat colour will do */ }
  g2.globalAlpha = 1;
  // pasted a little crooked, on paper with its own margin
  g2.save();
  g2.translate(512, 1024);
  g2.rotate(-0.008);
  g2.fillStyle = "#e9dcbd";
  g2.fillRect(-478, -978, 956, 1950);
  g2.drawImage(print, -452, -950, 904, 1892);
  g2.restore();
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const skin = plain(k, "campus", [0.95, 0.95, 0.95], 0.78), heart = stuff(k, "campus", "bass", { color: [1.15, 0.92, 0.62] });
  skin.map = map;
  const g = flat(new THREE.BoxGeometry(W, H, D)), n = g.attributes.normal, uv = g.attributes.uv as THREE.BufferAttribute;
  g.clearGroups();
  for (let i = 0; i < uv.count; i++) uv.setXY(i, n.getZ(i) > 0.5 ? uv.getX(i) * 0.5 : 0.52 + uv.getX(i) * 0.46, uv.getY(i));
  g.translate(0, H / 2, 0);
  g.applyMatrix4(new THREE.Matrix4().makeRotationY(yaw));
  const O = V(P3(...spot)), planes = OPEN.cuts.map((s) => s.plane.clone()), r = (i: number) => ((Math.sin(i * 78.233) * 43758.5453) % 1 + 1) % 1, gatep = new THREE.Plane(new THREE.Vector3(-1, 0, 0), -52.15);
  const cl = new Cleave(g, [skin, heart], { planes, at: O, floors: [floor(0.045), gatep], seconds: 4, bounce: 0.22, rub: 0.6, push: (p, i) => {
    const d = p.clone().sub(O).setY(0), side = d.clone().normalize(), f = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), l = new THREE.Vector3(f.z, 0, -f.x), a = side.dot(l) + (r(i) - 0.5) * 0.7;
    return { v: l.multiplyScalar(Math.sign(a || 1) * (1.6 + r(i + 9) * 2.0)).addScaledVector(f, side.dot(f) * 1.0 - 0.5 + r(i + 3) * 0.8).add(new THREE.Vector3(0, 0.6 + p.y * 0.9 * r(i + 5), 0)), w: new THREE.Vector3(r(i + 1) - 0.5, r(i + 2) - 0.5, r(i + 4) - 0.5).multiplyScalar(5), wait: 0 };
  } });
  cl.meshes.forEach((m) => (m.castShadow = m.receiveShadow = true));
  const whole = new THREE.Mesh(g, skin);
  whole.position.copy(O);
  whole.castShadow = whole.receiveShadow = true;
  root.add(cl.group, whole);
  const chips = new Chips({ n: 90, size: [0.006, 0.03], long: 3.2, colours: ["#8a6235", "#d9b47c"], floor: 0.05, ambient: 0.5, drag: 1.1, each: (_i, q, p, v) => {
    p.set(O.x + (q() - 0.5) * W, 0.3 + q() * 1.6, O.z + (q() - 0.5) * D);
    v.set((q() - 0.5) * 5, 1 + q() * 3, (q() - 0.5) * 5);
  } });
  chips.u.uL.value.set(-0.6, 0.6, 0.7).normalize();
  root.add(chips.mesh);
  // each stroke opens its own line before anything moves
  const s0 = new Since(OPEN.burst), hit = crossing(OPEN.burst, () => gust(O.clone().setY(0.5), 5, 4)), nudge = new THREE.Vector3(), sides = cl.meshes.map((m) => planes.map((p) => Math.sign(p.distanceToPoint(m.position)))), home = cl.meshes.map((m) => m.position.clone());
  return {
    root, on: [-9, 6],
    update(t, dt) {
      const c = s0.step(t, dt);
      hit(t);
      whole.visible = t < OPEN.cuts[0].impact;
      cl.group.visible = !whole.visible;
      cl.at(c);
      if (c <= 0)
        cl.meshes.forEach((m, i) => {
          nudge.set(0, 0, 0);
          OPEN.cuts.forEach((s, j) => nudge.addScaledVector(planes[j].normal, sides[i][j] * 0.006 * Math.max(0, Math.min(1, (t - s.impact) * 12))));
          m.position.copy(home[i]).add(nudge);
        });
      chips.at(c > 0 ? c : -1);
    },
  };
}
