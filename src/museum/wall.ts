/**
 * The way from room to room. Every room ends at a blank white wall and the
 * next begins at the same one: a page. A stroke of ink lands on it, and the
 * page comes apart along the stroke. Each room is cut open differently.
 */
import * as THREE from "three";
import { clamp01, ease } from "../stage/shot";

export type Kind = "blank" | "slope" | "blinds" | "moon" | "gash" | "cross" | "burst" | "name";
type Line = [number, number, number, number];
/** The strokes, in metres on the page: from, to; y is height. */
const LINES: Record<Exclude<Kind, "moon">, Line[]> = {
  blank: [],
  slope: [[-1.5, 2.3, 1.45, 0.86]],
  blinds: [[1.5, 2.06, -1.5, 1.94], [-1.5, 1.56, 1.5, 1.47], [1.5, 1.08, -1.5, 1.0]],
  gash: [[0.86, 2.72, -0.72, 0.2], [0.42, 2.9, 0.9, 0.1]],
  cross: [[-1.35, 2.42, 1.35, 0.62], [1.35, 2.5, -1.35, 0.55]],
  burst: [[-1.5, 1.05, 1.5, 1.98], [1.1, 2.75, -0.95, 0.2], [-1.5, 2.12, 1.5, 1.12], [-0.5, 2.85, 0.42, 0.1]],
  name: [[1.55, 0.86, -1.5, -0.62], [-1.5, 0.52, 1.6, -0.5], [0.52, 1.5, -0.24, -1.5]],
};
export interface Page {
  group: THREE.Group;
  /** Seconds since the first stroke; far below zero is a plain wall. */
  at(t: number): void;
  /** How brightly it's lit, 0..1. */
  dim(k: number): void;
  /** Where the k-th stroke runs, in the room, and when it lands. */
  strokes: { a: THREE.Vector3; b: THREE.Vector3; t: number }[];
}
/** The first stroke lands this long after a room begins. */
export const IN = 0.16;
const GAP = 0.13, WET = 0.1, OPEN = 0.17;
interface Bit {
  m: THREE.Mesh;
  c: THREE.Vector2;
  s: number[];
  box: THREE.Box2;
}
export function page(scene: THREE.Scene, p: [number, number, number], exposure: number, kind: Kind, o: { w?: number; h?: number; text?: THREE.Texture; quick?: number[]; wet?: number[] } = {}): Page {
  const w = o.w ?? 3.8, h = o.h ?? 3.2, y0 = kind === "name" ? -h / 2 : 0, L = kind === "moon" ? [] : LINES[kind], T = L.map((_, i) => o.quick?.[i] ?? i * GAP), g = new THREE.Group();
  g.name = "page";
  g.position.set(p[0], p[2] + (kind === "name" ? h / 2 : 0), -p[1]);
  if (kind === "name") g.position.y = p[2];
  const u = {
    k: { value: 0.98 / exposure }, n: { value: L.length }, moon: { value: kind === "moon" ? 1 : 0 }, sz: { value: new THREE.Vector2(w, h) }, name: { value: o.text ?? null }, hasName: { value: o.text ? 1 : 0 },
    ln: { value: Array.from({ length: 4 }, (_, i) => new THREE.Vector4(...(L[i] ?? [0, 0, 1, 0]))) }, go: { value: [0, 0, 0, 0] }, thin: { value: kind === "name" ? 1 : 0 },
  };
  const NOISE = `float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float s(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }`;
  const face = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.DoubleSide,
    vertexShader: "varying vec3 q, nn; void main(){ q = position; nn = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: /* glsl */ `varying vec3 q, nn; uniform float k, n, moon, hasName, thin; uniform float go[4]; uniform vec4 ln[4]; uniform vec2 sz; uniform sampler2D name; ${NOISE}
// one loaded brush: it lands wet, runs dry, and leaves the hairs' own tracks
float brush(vec2 p, vec4 l, float g, float id){ if (g <= 0.) return 0.; vec2 a = l.xy, d = l.zw - l.xy; float L = length(d); d /= L; vec2 r = p - a; float x = dot(r, d), y = dot(r, vec2(-d.y, d.x)) + .02 * sin(x * 2.3 + id * 4.) ; float t = x / L; if (t < -.04 || t > g + .02) return spl(p, a, d, L, g, id);
  float w = (.07 + .05 * sin(t * 3. + id * 2.) + .015 * sin(x * 5. + id)) * smoothstep(-.02, .05, t) * (1. - smoothstep(.72, 1.02, t) * .72); float dry = smoothstep(.25, 1., t);
  float hair = s(vec2(y * 230., x * 2.2 + id * 7.)) * .55 + s(vec2(y * 900., x * 5.)) * .45; float e = abs(y) / max(w, 1e-3); float edge = 1. - smoothstep(.86 - .24 * dry * hair, 1.02, e + (s(vec2(x * 3.1, id * 5. + sign(y) * 2.)) - .5) * .34 + (s(vec2(x * 13., id + sign(y))) - .5) * .09 + (s(vec2(x * 90., id + sign(y))) - .5) * .03); float tip = 1. - smoothstep(g - .05 - .05 * hair, g, t);
  float v = edge * tip * smoothstep(dry * 1.02 - .28, dry * 1.02 + .02, hair + .28 * (1. - dry)); return max(v, spl(p, a, d, L, g, id)); }
void main(){ vec2 p = q.xy; float b = s(p * vec2(9., 2.2)) * .5 + s(p * vec2(38., 5.)) * .3 + s(p * vec2(160., 14.)) * .2;
  float H = p.y / 2.6; vec3 c = mix(vec3(.80, .785, .755), vec3(.95, .94, .915), .35 + .65 * b) * (.84 + .13 * mix(H, .55, thin));
  float ink = 0.; for (int i = 0; i < 4; i++) if (float(i) < n) ink = max(ink, brush(p, ln[i], go[i], float(i)));
  if (moon > .5) { vec2 r = p - vec2(0., 1.5); float a = fract(atan(r.x, -r.y) / 6.28318 + .5 + .06), R = length(r); float t = a, g = go[0]; float w = .07 * (1. - .5 * t); float hair = s(vec2(R * 230., a * 9.)) * .55 + s(vec2(R * 900., a * 20.)) * .45; float dry = smoothstep(.3, 1., t); float y = abs(R - 1.12) / w; float v = (1. - smoothstep(.8 - .2 * dry * hair, 1.02, y)) * (1. - smoothstep(g - .04, g, t)) * smoothstep(dry - .28, dry + .02, hair + .28 * (1. - dry)); ink = max(ink, v * step(.001, g)); }
  if (hasName > .5) ink = max(ink, texture2D(name, p / sz + .5).r);
  c = mix(c, vec3(.014, .012, .012) * (1. + .6 * b), clamp(ink, 0., 1.)); gl_FragColor = vec4(c * k, 1.); }`.replace("float brush(", `float spl(vec2 p, vec2 a, vec2 d, float L, float g, float id){ float v = 0.; for (int i = 0; i < 9; i++) { float f = float(i) + id * 13.; float t = h(vec2(f, 1.)); if (t > g) continue; float o = (h(vec2(f, 2.)) - .5); o = sign(o) * (.09 + .30 * o * o * 4. * h(vec2(f, 5.))); vec2 c = a + d * L * t + vec2(-d.y, d.x) * o; vec2 r = p - c; float R = .004 + .017 * pow(h(vec2(f, 3.)), 3.); r = vec2(dot(r, d) * .62, dot(r, vec2(-d.y, d.x))); v = max(v, 1. - smoothstep(R * .8, R, length(r) + (s(p * 90.) - .5) * R * .5)); } return v; }\nfloat brush(`),
  });
  const rim = new THREE.ShaderMaterial({
    uniforms: { k: u.k }, side: THREE.DoubleSide,
    vertexShader: "varying vec3 q, w, nn; void main(){ q = position; vec4 v = modelMatrix * vec4(position, 1.); w = v.xyz; nn = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * v; }",
    // leaf on the cut edge
    fragmentShader: `varying vec3 q, w, nn; uniform float k; ${NOISE} void main(){ vec3 V = normalize(cameraPosition - w), R = reflect(-V, normalize(nn)); float sky = smoothstep(-.35, .95, R.y + .4 * R.x); float f = s(q.xy * 24. + q.z * 60.) * .5 + s(q.xy * 90.) * .3; vec3 c = mix(vec3(.30, .115, .018), vec3(1.5, .92, .34), sky * .85 + .25 * f); gl_FragColor = vec4(c * k, 1.); }`,
  });
  // ── cut it up ──
  let polys: { p: THREE.Vector2[]; s: number[] }[] = [{ p: [new THREE.Vector2(-w / 2, y0), new THREE.Vector2(w / 2, y0), new THREE.Vector2(w / 2, y0 + h), new THREE.Vector2(-w / 2, y0 + h)], s: [] }];
  for (const [ax, ay, bx, by] of L) {
    const d = new THREE.Vector2(bx - ax, by - ay).normalize(), n = new THREE.Vector2(-d.y, d.x), at = new THREE.Vector2(ax, ay);
    if (n.y < 0) n.negate();
    polys = polys.flatMap(({ p, s }) => {
      const D = p.map((v) => v.clone().sub(at).dot(n));
      return [1, -1].flatMap((sg) => {
        const q: THREE.Vector2[] = [];
        p.forEach((v, i) => {
          const j = (i + 1) % p.length;
          if (D[i] * sg >= 0) q.push(v);
          if (D[i] * D[j] < 0) q.push(v.clone().lerp(p[j], D[i] / (D[i] - D[j])));
        });
        return q.length > 2 && Math.abs(THREE.ShapeUtils.area(q)) > 1e-4 ? [{ p: q, s: [...s, sg] }] : [];
      });
    });
  }
  const thick = kind === "name" ? 0.004 : 0.06, bits: Bit[] = [], put = (sh: THREE.Shape, s: number[], c: THREE.Vector2, box: THREE.Box2) => {
    const e = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false, curveSegments: 60 }).translate(0, 0, -thick / 2), m = new THREE.Mesh(e, [face, rim]);
    m.matrixAutoUpdate = false;
    m.frustumCulled = false;
    m.castShadow = kind !== "name";
    g.add(m);
    bits.push({ m, c, s, box });
  };
  if (kind === "moon") {
    const hole = new THREE.Path().absarc(0, 1.5, 1.12, 0, Math.PI * 2, true), rect = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(w / 2, h), new THREE.Vector2(-w / 2, h)]);
    rect.holes.push(hole);
    put(rect, [1], new THREE.Vector2(0, 1.5), new THREE.Box2(new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, h)));
    put(new THREE.Shape().absarc(0, 1.5, 1.12, 0, Math.PI * 2, false) as THREE.Shape, [-1], new THREE.Vector2(0, 1.5), new THREE.Box2(new THREE.Vector2(-1.12, 0.38), new THREE.Vector2(1.12, 2.62)));
  } else
    for (const { p: q, s } of polys) {
      const c = q.reduce((a, v) => a.add(v), new THREE.Vector2()).divideScalar(q.length);
      put(new THREE.Shape(q), s, c, new THREE.Box2().setFromPoints(q));
    }
  scene.add(g);
  const last = kind === "moon" ? 0.12 : T[T.length - 1] ?? 0, A = new THREE.Matrix4(), B = new THREE.Matrix4(), R = new THREE.Euler();
  /** Turn by R about a point of the page, then move. */
  const set = (m: THREE.Mesh, x: number, y: number, z: number, rx: number, ry: number, rz: number, px: number, py: number) => {
    m.matrix.makeTranslation(px + x, py + y, z).multiply(A.makeRotationFromEuler(R.set(rx, ry, rz))).multiply(B.makeTranslation(-px, -py, 0));
    m.matrixWorldNeedsUpdate = true;
  };
  // a slab going over: slow, then all at once, then a small bounce on the floor
  const topple = (t: number) => {
    const a = 0.05 * (Math.cosh(4.9 * Math.max(0, t)) - 1), e = Math.PI / 2 - 0.035;
    if (a < e) return a;
    const over = t - Math.acosh(e / 0.05 + 1) / 4.9;
    return e - 0.05 * Math.abs(Math.sin(over * 11)) * Math.exp(-over * 6);
  };
  const strokes = (kind === "moon" ? [[-0.8, 2.6, 0.8, 0.5]] : L).map((l, i) => ({ a: new THREE.Vector3(l[0], l[1], 0.03).add(g.position), b: new THREE.Vector3(l[2], l[3], 0.03).add(g.position), t: T[i] ?? 0 }));
  return {
    group: g, strokes,
    dim: (k) => void (u.k.value = (0.98 / exposure) * k),
    at(t) {
      if (kind === "moon") u.go.value[0] = clamp01(t / 0.2) * 1.03;
      else T.forEach((x, i) => (u.go.value[i] = clamp01((t - x) / (o.wet?.[i] ?? WET)) * 1.03));
      const d = t - last - OPEN;
      g.visible = kind === "blank" || d < (kind === "moon" ? 9 : 2.4);
      if (!g.visible) return;
      bits.forEach((b, i) => {
        const { m, c, s } = b, q = Math.max(0, d), f = q * q;
        // the first thing that happens is that the cut shows
        const crack = 0.012 * ease((t - last - 0.04) / 0.06);
        switch (kind) {
          case "slope": {
            const dx = 0.905, dy = -0.425;
            if (s[0] > 0) {
              // the upper half slides down the cut, and off the end of it
              const run = 0.5 * 9 * f * (1 - 0.25 * Math.exp(-q * 6)), tip = Math.max(0, run - 1.1);
              set(m, dx * run + crack * 0.4, dy * run * 0.92 + crack - tip * 0.25, 0.02 + q * 0.12, 0, q * 0.05, -tip * 0.3, c.x, c.y);
            } else set(m, 0, 0, -0.02, -topple(d - 0.1), 0, 0, 0, 0.0);
            break;
          }
          case "blinds": {
            const row = s.filter((x) => x < 0).length, way = row % 2 ? -1 : 1, e = Math.max(0, d - row * 0.07), run = 0.5 * 11 * e * e;
            if (row === 3) set(m, 0, -crack, -0.01, -topple(d - 0.18), 0, 0, 0, 0);
            else if (row === 0) set(m, 0, crack * 2 + Math.min(1.4, run * 0.5), 0, 0, 0, 0, 0, 0);
            else set(m, way * run, crack * (1.5 - row), 0, 0, 0, 0, 0, 0);
            break;
          }
          case "gash": {
            // three standing slivers, each going its own way
            const side = c.x < -0.25 ? -1 : c.x > 0.72 ? 1 : 0, run = 0.5 * 8.5 * f;
            if (side) set(m, side * run + side * crack, 0, 0, 0, side * Math.min(0.5, run * 0.4), 0, side * 1.9, 0);
            else if (c.y > 1.2) set(m, 0, -crack, -0.02, -topple(d - 0.06), 0, 0, c.x, 0);
            else set(m, 0, 0, -0.03, -topple(d - 0.02), 0, 0, 0, 0);
            break;
          }
          case "cross": {
            const a = s[0], e = s[1], run = 0.5 * 8 * f;
            if (a > 0 && e > 0) set(m, 0, crack + Math.min(1.9, run * 0.62), 0, 0, 0, 0, c.x, c.y);
            else if (a < 0 && e < 0) set(m, 0, -crack, -0.02, -topple(d - 0.05), 0, 0, 0, 0);
            else set(m, (c.x > 0 ? 1 : -1) * (run + crack), 0, 0, 0, 0, 0, c.x, c.y);
            break;
          }
          case "moon": {
            // the disc rolls aside; the wall it came from stays, and you go through the hole
            if (s[0] > 0) set(m, 0, 0, 0, 0, 0, 0, 0, 0);
            else {
              const run = 0.5 * 5.5 * f;
              set(m, run, 0, -0.09 * ease(q / 0.12), 0, 0, -run / 1.12, 0, 1.5);
            }
            break;
          }
          default: {
            // thrown: each its own way, and paper is lighter than stone
            const paper = kind === "name", r = (n: number) => ((Math.sin(i * 91.7 + n * 47.3) * 43758.5) % 1 + 1) % 1 - 0.5, e = Math.max(0, d - (paper ? 0.05 * i : 0.02 * i)), ff = e * e, side = Math.sign(c.x || 0.1);
            const out = paper ? 1 : 1.5;
            set(m, side * crack + (c.x * out * 1.1 + r(1) * 0.5) * e, crack * (c.y - y0 - h / 2) + (paper ? 0.25 + r(2) * 0.6 : 0.9 + r(2)) * e - (paper ? 2.5 : 4.9) * ff, (paper ? 0.35 + r(5) * 0.5 : -1.7 + r(5)) * e, (paper ? -1.3 : -1.2) * e * (1 + r(3)), r(4) * 2.6 * e, (r(6) * 2.2 - side * 0.5) * e, c.x, c.y);
          }
        }
      });
    },
  };
}
