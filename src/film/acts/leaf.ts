/** One leaf, as thick as a leaf: a closed solid, so that it can really be cut. */
import * as THREE from "three";

export function leafGeometry(size = 0.075) {
  const A = 180, R = 12, pos: number[] = [], uv: number[] = [], ix: number[] = [], th = 0.0003;
  // five lobes, toothed
  const r = (a: number) => {
    const c = Math.cos(a), lobes = 0.5 + 0.5 * Math.pow(Math.abs(Math.cos(a * 2.5)), 0.75), back = 1 - 0.55 * Math.max(0, -c) ** 1.5;
    return (0.42 + 0.58 * lobes * back) * (1 + 0.07 * Math.abs(((a * 13) / Math.PI) % 1)) * (0.78 + 0.22 * Math.abs(c));
  };
  const z = (x: number, y: number) => 0.32 * x * x - 0.10 * y * y + 0.05 * Math.sin(x * 5 + y * 3) - 0.16 * Math.abs(x) * Math.exp(-Math.abs(x) * 9) + 0.05 * y;
  for (const s of [1, -1])
    for (let j = 0; j <= R; j++)
      for (let i = 0; i < A; i++) {
        const a = (i / A) * Math.PI * 2, q = r(a) * (j / R), x = Math.sin(a) * q, y = Math.cos(a) * q;
        pos.push(x * size, y * size, z(x, y) * size + s * th * (j === R ? 0.4 : 1));
        uv.push(x, y);
      }
  const id = (s: number, j: number, i: number) => s * (R + 1) * A + j * A + (i % A);
  for (let s = 0; s < 2; s++)
    for (let j = 0; j < R; j++)
      for (let i = 0; i < A; i++) {
        const a = id(s, j, i), b = id(s, j, i + 1), c = id(s, j + 1, i), d = id(s, j + 1, i + 1);
        if (s) ix.push(a, d, c, ...(j ? [a, b, d] : []));
        else ix.push(a, c, d, ...(j ? [a, d, b] : []));
      }
  for (let i = 0; i < A; i++) ix.push(id(0, R, i), id(1, R, i), id(0, R, i + 1), id(0, R, i + 1), id(1, R, i), id(1, R, i + 1));
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
export const leafMaterial = () => new THREE.ShaderMaterial({
  uniforms: { uL: { value: new THREE.Vector3(-0.5, 0.45, -0.7).normalize() }, uHot: { value: 0 } },
  vertexShader: "varying vec2 v; varying vec3 vN, vW; void main(){ v = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
  fragmentShader: /* glsl */ `varying vec2 v; varying vec3 vN, vW; uniform vec3 uL; uniform float uHot;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){ float a = atan(v.x, v.y), r = length(v); 
  // five main veins from the stem, side veins off each
  float k = 1.2566, id = floor(a / k + .5), da = a - id * k; vec2 q = vec2(r * sin(da), r * cos(da)); float main_ = smoothstep(.016, .003, abs(q.x) - .010 * (1. - q.y)) ; float sd = abs(fract((q.y - abs(q.x) * 1.1) * 8.) - .5); float side = smoothstep(.07, .0, sd) * smoothstep(.34, .0, abs(q.x)) * .6; float net = smoothstep(.12, .02, abs(n(v * 26.) - .5)) * .22; float vein = max(main_, max(side, net));
  vec3 c = mix(vec3(.30, .030, .008), vec3(.40, .105, .012), n(v * 2.6 + 2.)); c = mix(c, vec3(.16, .10, .02), smoothstep(.5, .95, n(v * 3.7)) * .7); c *= .8 + .4 * n(v * 60.); vec3 N = normalize(vN) * (gl_FrontFacing ? 1. : -1.), V = normalize(cameraPosition - vW);
  float front = max(0., dot(N, uL)), thru = max(0., -dot(N, uL)); float spec = pow(max(0., dot(N, normalize(uL + V))), 30.) * .12;
  vec3 o = c * (front * .62 + .10) + c * c * vec3(5.0, 3.4, 1.4) * thru * (1. - .72 * vein) + spec; o = mix(o, o * .55 + vec3(.05, .03, .01), vein * .5 * (1. - thru)); gl_FragColor = vec4(o, 1.); }`,
});
