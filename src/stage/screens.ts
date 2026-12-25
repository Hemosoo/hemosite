/** Small moving things more than one place uses. */
import * as THREE from "three";

export const quad = () => new THREE.PlaneGeometry(1, 1);
/** Vertex colour carried by exported parts: name it once. */
export const NOISE = /* glsl */ `
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }`;
export function shader(frag: string, uniforms: Record<string, THREE.IUniform>, o: { vert?: string; add?: boolean; two?: boolean } = {}) {
  return new THREE.ShaderMaterial({
    uniforms, side: o.two ? THREE.DoubleSide : THREE.FrontSide,
    ...(o.add ? { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } : {}),
    vertexShader: o.vert ?? "varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: frag,
  });
}
/** From modelling space (z up) to the scene. */
export const at = (p: readonly number[], o = new THREE.Vector3()) => o.set(p[0], p[2], -p[1]);
