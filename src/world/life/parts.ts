/** Small tools the living parts share. Lengths are metres; model space is z up. */
import * as THREE from "three";
import type { MatDef } from "../../stage/place";
import { at } from "../../stage/screens";
import type { SetName } from "../model";
import type { Kit } from "./index";

export { at };
/** A box named by its size in model space: x, y, z. */
export const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, z, y);
/** One of the model's own materials, for a part that moves. */
export const stuff = (k: Kit, set: SetName, name: string, o: Partial<MatDef> = {}) => k.model.live(set, { ...k.model.info.mats[name], ...o });
export const plain = (k: Kit, set: SetName, color: [number, number, number], rough = 0.8, o: Partial<MatDef> = {}) => k.model.live(set, { color, rough, ...o });
export function add(parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, p?: readonly number[], shadow = true) {
  const o = new THREE.Mesh(g, m);
  if (p) at(p, o.position);
  o.castShadow = o.receiveShadow = shadow;
  parent.add(o);
  return o;
}
export function many(parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, n: number, shadow = false) {
  const o = new THREE.InstancedMesh(g, m, n);
  o.frustumCulled = false;
  o.castShadow = shadow;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
interface Tweak {
  /** Declarations; then code run on `objectNormal`, and on `transformed`. */
  head?: string;
  normal?: string;
  vertex?: string;
  fragment?: (s: string) => string;
}
/** Bend a material's vertices, keeping everything else it does. */
export function tweak(m: THREE.MeshStandardMaterial, key: string, uniforms: Record<string, THREE.IUniform>, t: Tweak) {
  const was = m.onBeforeCompile, k = m.customProgramCacheKey();
  m.customProgramCacheKey = () => k + key;
  m.onBeforeCompile = (s, r) => {
    was.call(m, s, r);
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\n${t.head ?? ""}`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n${t.normal ?? ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${t.vertex ?? ""}`);
    if (t.fragment) s.fragmentShader = t.fragment(s.fragmentShader);
  };
  return m;
}
/** Repeatable chance. */
export function dice(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** A weight on a spring: for things that overshoot and settle. */
export class Spring {
  x = 0;
  v = 0;
  step(to: number, k: number, c: number, dt: number) {
    for (let i = 0; i < 2; i++) {
      this.v += ((to - this.x) * k - this.v * c) * (dt / 2);
      this.x += this.v * (dt / 2);
    }
    return this.x;
  }
}
/** A line walked by distance. */
export class Line {
  readonly p: THREE.Vector3[];
  readonly d: number[] = [0];
  constructor(p: readonly (readonly number[])[], closed = false) {
    this.p = p.map((q) => at([q[0], q[1], q[2] ?? 0]));
    if (closed) this.p.push(this.p[0].clone());
    for (let i = 1; i < this.p.length; i++) this.d.push(this.d[i - 1] + this.p[i].distanceTo(this.p[i - 1]));
  }
  get length() {
    return this.d[this.d.length - 1];
  }
  at(s: number, o: THREE.Vector3) {
    let i = 1;
    while (i < this.d.length - 1 && s > this.d[i]) i++;
    return o.lerpVectors(this.p[i - 1], this.p[i], Math.max(0, Math.min(1, (s - this.d[i - 1]) / (this.d[i] - this.d[i - 1] || 1))));
  }
}
/** Printed matter with the words left out: a page of ruled greeking. */
export function page(seed = 5, w = 512, h = 768) {
  const c = document.createElement("canvas"), g = c.getContext("2d")!, r = dice(seed);
  c.width = w;
  c.height = h;
  g.fillStyle = "#e9e1cd";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#2a2621";
  const m = w * 0.08, col = (w - 2 * m - w * 0.05) / 2;
  g.fillRect(m, h * 0.05, (w - 2 * m) * 0.82, h * 0.045);
  g.fillRect(m, h * 0.112, (w - 2 * m) * 0.55, h * 0.045);
  g.fillStyle = "#b23a22";
  g.fillRect(m, h * 0.19, w - 2 * m, h * 0.006);
  for (let k = 0; k < 2; k++) {
    const x = m + k * (col + w * 0.05);
    let y = h * 0.225;
    while (y < h * 0.94) {
      if (r() < 0.09 && y < h * 0.76) {
        g.fillStyle = r() < 0.5 ? "#8b8475" : "#4b5a50";
        g.fillRect(x, y, col, h * 0.13);
        y += h * 0.15;
        continue;
      }
      const lines = 3 + Math.floor(r() * 5);
      g.fillStyle = "#57503f";
      for (let i = 0; i < lines && y < h * 0.94; i++, y += h * 0.0165) g.fillRect(x, y, col * (i === lines - 1 ? 0.3 + r() * 0.5 : 0.94 + r() * 0.06), h * 0.0062);
      y += h * 0.014;
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
