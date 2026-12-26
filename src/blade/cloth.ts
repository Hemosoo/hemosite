/**
 * The two things on him that aren't posed: the long end of the scarf and the
 * skirts of the jacket. Both are sheets of points on strings, thrown about by
 * how he moves and by the wind, and kept out of his legs.
 *
 * Simulated in his own metres, so the same cloth hangs right on a man the
 * size of a thumb and on one the size of a tower.
 */
import * as THREE from "three";

export interface Limb {
  a: THREE.Vector3;
  b: THREE.Vector3;
  r: number;
}
export interface SheetDef {
  /** Points across, and along. */
  w: number;
  h: number;
  /** Spacing along; across is taken from the pins. */
  step: number;
  /** Metres each row widens by. */
  flare?: number;
  heavy?: number;
  /** Share of the wind it catches. */
  air?: number;
  /** Real width, for the weave; rows across only as wide as the pins if absent. */
  span: number;
}
const d = new THREE.Vector3(), e = new THREE.Vector3(), n = new THREE.Vector3();
export class Sheet {
  mesh: THREE.Mesh;
  /** World positions the first row is held at. */
  pins: THREE.Vector3[];
  /** Which way each pin's cloth leaves it. */
  fall: THREE.Vector3[];
  private p: Float32Array;
  private q: Float32Array;
  private pos: THREE.BufferAttribute;
  private links: [number, number, number, number][] = [];
  private o: SheetDef;
  private first = true;
  private rest = 0;
  constructor(o: SheetDef, mat: THREE.Material) {
    this.o = o;
    const { w, h } = o, N = w * h, g = new THREE.BufferGeometry(), uv = new Float32Array(N * 2), ix: number[] = [];
    this.p = new Float32Array(N * 3);
    this.q = new Float32Array(N * 3);
    this.pins = Array.from({ length: w }, () => new THREE.Vector3());
    this.fall = Array.from({ length: w }, () => new THREE.Vector3(0, -1, 0));
    const dx = o.span / (w - 1), at = (i: number, j: number) => j * w + i;
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const wide = dx + ((o.flare ?? 0) * j) / (w - 1);
        uv.set([i * wide, j * o.step], at(i, j) * 2);
        if (i < w - 1) this.links.push([at(i, j), at(i + 1, j), wide, 1]);
        if (j < h - 1) this.links.push([at(i, j), at(i, j + 1), o.step, 1]);
        if (i < w - 1 && j < h - 1) {
          const c = Math.hypot(wide, o.step);
          this.links.push([at(i, j), at(i + 1, j + 1), c, 0.35], [at(i + 1, j), at(i, j + 1), c, 0.35]);
          ix.push(at(i, j), at(i, j + 1), at(i + 1, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1));
        }
        // stiff enough not to crumple
        if (j < h - 2) this.links.push([at(i, j), at(i, j + 2), o.step * 2, 0.12]);
      }
    g.setAttribute("position", (this.pos = new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage)));
    g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("cuv", new THREE.BufferAttribute(uv, 2));
    g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  /** Forget how it was moving; hang from the pins as they are now. */
  drop() {
    this.first = true;
  }
  /** `shift`: how far his own origin has moved since last time, taken out so the cloth feels it. */
  update(dt: number, time: number, shift: THREE.Vector3, wind: THREE.Vector3, limbs: Limb[], floor = -99) {
    const { p, q, o, pins, fall } = this, { w, h } = o, N = w * h;
    if (this.first) {
      this.first = false;
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          d.copy(pins[i]).addScaledVector(fall[i], j * o.step);
          d.toArray(p, (j * w + i) * 3);
          d.toArray(q, (j * w + i) * 3);
        }
    } else
      for (let i = 0; i < N; i++)
        for (let k = 0; k < 3; k++) {
          const s = shift.getComponent(k);
          p[i * 3 + k] -= s;
          q[i * 3 + k] -= s;
        }
    this.rest = Math.min(0.05, this.rest + Math.min(0.05, dt));
    const S = 1 / 90;
    while (this.rest >= S) {
      this.rest -= S;
      const drag = 0.985 - 0.006 * (o.air ?? 1);
      for (let i = w; i < N; i++) {
        const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], j = (i / w) | 0;
        // gusts travel along it
        const gu = 0.55 + 0.45 * Math.sin(time * 3.1 - j * 0.5 + x * 2) + 0.5 * Math.sin(time * 7.3 - j * 0.9 + z * 3 + (i % w)), a = (o.air ?? 1) * gu * S * S;
        p[i * 3] += (x - q[i * 3]) * drag + wind.x * a;
        p[i * 3 + 1] += (y - q[i * 3 + 1]) * drag + wind.y * a - 9.8 * (o.heavy ?? 1) * S * S;
        p[i * 3 + 2] += (z - q[i * 3 + 2]) * drag + wind.z * a;
        q[i * 3] = x;
        q[i * 3 + 1] = y;
        q[i * 3 + 2] = z;
      }
      for (let i = 0; i < w; i++) {
        pins[i].toArray(p, i * 3);
        // the second row leaves the way it's told
        d.copy(pins[i]).addScaledVector(fall[i], o.step);
        for (let k = 0; k < 3; k++) p[(w + i) * 3 + k] += (d.getComponent(k) - p[(w + i) * 3 + k]) * 0.25;
      }
      for (let it = 0; it < 4; it++) {
        for (const [a, b, l, k] of this.links) {
          const dx = p[b * 3] - p[a * 3], dy = p[b * 3 + 1] - p[a * 3 + 1], dz = p[b * 3 + 2] - p[a * 3 + 2], L = Math.hypot(dx, dy, dz) || 1e-6, f = ((L - l) / L) * k, fa = a < w ? 0 : b < w ? 1 : 0.5, fb = b < w ? 0 : 1 - fa;
          p[a * 3] += dx * f * fa;
          p[a * 3 + 1] += dy * f * fa;
          p[a * 3 + 2] += dz * f * fa;
          p[b * 3] -= dx * f * fb;
          p[b * 3 + 1] -= dy * f * fb;
          p[b * 3 + 2] -= dz * f * fb;
        }
        for (let i = w; i < N; i++) {
          d.fromArray(p, i * 3);
          for (const c of limbs) {
            e.copy(c.b).sub(c.a);
            const t = THREE.MathUtils.clamp(n.copy(d).sub(c.a).dot(e) / e.lengthSq(), 0, 1);
            n.copy(d).sub(c.a).addScaledVector(e, -t);
            const L = n.length();
            if (L < c.r) d.addScaledVector(n, (c.r - L) / (L || 1));
          }
          if (d.y < floor) d.y = floor;
          d.toArray(p, i * 3);
        }
      }
    }
    // ── the face it shows ──
    const P = this.pos.array as Float32Array, G = this.mesh.geometry.attributes.normal as THREE.BufferAttribute;
    P.set(p);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const a = (j * w + Math.min(w - 1, i + 1)) * 3, b = (j * w + Math.max(0, i - 1)) * 3, c = (Math.min(h - 1, j + 1) * w + i) * 3, f = (Math.max(0, j - 1) * w + i) * 3;
        d.set(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]);
        e.set(p[c] - p[f], p[c + 1] - p[f + 1], p[c + 2] - p[f + 2]);
        n.crossVectors(e, d).normalize();
        G.setXYZ(j * w + i, n.x, n.y, n.z);
      }
    this.pos.needsUpdate = G.needsUpdate = true;
  }
  /** Where its last row is. */
  end(i: number, out: THREE.Vector3) {
    return out.fromArray(this.p, (this.o.w * (this.o.h - 1) + i) * 3);
  }
}
