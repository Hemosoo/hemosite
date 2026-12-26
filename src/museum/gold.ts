/**
 * Gold. The one rule of this museum: what the blade opens, it gilds. A cut
 * face is laid with leaf, in overlapping squares, burnished unevenly; and
 * where a cut has closed again it stays as a raised gold line, the way broken
 * lacquer and pots are mended.
 */
import * as THREE from "three";
import type { Place } from "../stage/place";

type Patched = THREE.MeshStandardMaterial;
/** Add to a material that is already patched. */
export function also(m: Patched, key: string, f: (s: Parameters<NonNullable<THREE.Material["onBeforeCompile"]>>[0]) => void) {
  const was = m.onBeforeCompile, k0 = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    was.call(m, s, r);
    f(s);
  };
  m.customProgramCacheKey = () => `${k0}${key}`;
  return m;
}
/** Leaf on a cut face. The caps' uv is metres across the cut. */
export function leafGold(place: Place): Patched {
  const m = place.live({ color: [0.76, 0.35, 0.055], rough: 0.3, metal: 1 }) as Patched;
  m.emissive = new THREE.Color(0.06, 0.022, 0.002);
  return also(m, "leaf", (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vG;").replace("#include <begin_vertex>", "#include <begin_vertex>\n vG = uv;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vG; float gRough = 0.; vec2 gTilt = vec2(0.);")
      .replace("#include <color_fragment>", /* glsl */ `#include <color_fragment>
 { vec2 q = vG / .109; q.x += .37 * floor(q.y); vec2 c = floor(q), f = fract(q); float id = hash3(vec3(c, 3.)); vec2 w = fwidth(q);
   // each square overlaps the last: a slightly doubled edge, never quite straight
   float wob = (vnoise(vec3(q * 5., 2.)) - .5) * .05; float e = min(f.x + wob, f.y - wob); float lap = (1. - smoothstep(.03, .035 + w.x, e)); float far = 1. - smoothstep(.2, .7, max(w.x, w.y));
   float crease = vnoise(vec3(vG * 90., id * 9.)), cloud = vnoise(vec3(vG * 14., 7.)); float bare = smoothstep(.80, .84, vnoise(vec3(vG * 46., 1.)) * .7 + crease * .3) * far;
   diffuseColor.rgb *= mix(1., .84 + .26 * id, far) * (.86 + .22 * cloud) * mix(1., 1.12, lap * far); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34, .065, .022), bare * .85);
   gRough = (cloud - .5) * .24 + (id - .5) * .14 * far + bare * .3; gTilt = (vec2(id, hash3(vec3(c, 8.))) - .5) * .05 * far + (vec2(crease, vnoise(vec3(vG * 90., 40.))) - .5) * .10 * far; }`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(roughness + gRough, .1, .8);")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n normal = normalize(normal + vec3(gTilt, 0.));");
  });
}
export interface SeamU {
  uR: { value: number };
}
/** A mended line. Its geometry carries which way is out; `uR` is how full it is, 0..1. */
export function seamGold(place: Place): { m: Patched; u: SeamU } {
  const u: SeamU = { uR: { value: 0 } };
  const m = place.live({ color: [0.84, 0.4, 0.06], rough: 0.24, metal: 1 }) as Patched;
  m.emissive = new THREE.Color(0.1, 0.045, 0.008);
  also(m, "seam", (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aOut; uniform float uR;").replace("#include <begin_vertex>", "vec3 transformed = position + aOut * uR;");
  });
  return { m, u };
}
/** A round-backed line of gold along the outline of a cut: `edges` are pairs of points, n the cut's normal. */
export function seamGeometry(edges: Float32Array, n: THREE.Vector3, r: number, step: number) {
  const P: number[] = [], N: number[] = [], O: number[] = [], I: number[] = [], a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), o = new THREE.Vector3(), p = new THREE.Vector3(), v = new THREE.Vector3();
  const h = (x: number) => ((Math.sin(x) * 43758.5453) % 1 + 1) % 1;
  // it pools and thins as it runs
  const flow = (q: THREE.Vector3) => 0.62 + 0.5 * Math.sin(q.x * 9.1 / step * 0.02 + q.y * 7.7 + q.z * 8.3) ** 2 + 0.34 * h(Math.round(q.x / step) * 12.9 + Math.round(q.y / step) * 78.2 + Math.round(q.z / step) * 37.7);
  for (let i = 0; i < edges.length; i += 6) {
    a.fromArray(edges, i);
    b.fromArray(edges, i + 3);
    const L = d.subVectors(b, a).length();
    if (L < 1e-6) continue;
    d.divideScalar(L);
    o.crossVectors(d, n).normalize();
    const k = Math.min(24, Math.max(1, Math.ceil(L / step))), base = P.length / 3;
    for (let j = 0; j <= k; j++) {
      p.copy(a).addScaledVector(d, (L * j) / k);
      const R = r * flow(p);
      for (let c = 0; c < 6; c++) {
        const t = (c / 6) * Math.PI * 2;
        v.copy(o).multiplyScalar(Math.cos(t)).addScaledVector(n, Math.sin(t));
        P.push(p.x, p.y, p.z);
        N.push(v.x, v.y, v.z);
        O.push(v.x * R, v.y * R, v.z * R);
        if (j < k) {
          const q = base + j * 6, e = (c + 1) % 6;
          I.push(q + c, q + 6 + c, q + e, q + e, q + 6 + c, q + 6 + e);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute("aOut", new THREE.Float32BufferAttribute(O, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
  g.setIndex(I);
  g.computeBoundingSphere();
  return g;
}
