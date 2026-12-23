/**
 * The light the blade leaves behind it: a sheet swept by the outer half of
 * the blade over the last few metres of flight, brightest at the edge and
 * fading with age, in the stop's two tones. Rebuilt each frame from the
 * sword's own pose along the path, so it is as reversible as the rest.
 */
import * as THREE from "three";

const VERT = /* glsl */ `
attribute float aAge;
attribute float aSide;
varying float vAge;
varying float vSide;
void main() {
  vAge = aAge;
  vSide = aSide;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const FRAG = /* glsl */ `
uniform vec3 uA;
uniform vec3 uB;
uniform float uOpacity;
varying float vAge;
varying float vSide;
void main() {
  float age = pow(clamp(1.0 - vAge, 0.0, 1.0), 1.7);
  float side = clamp(vSide, 0.0, 1.0);
  float edge = mix(0.12, 1.0, pow(side, 2.2));
  float a = age * edge * uOpacity;
  vec3 c = mix(uB, uA, side) * (1.0 + 0.8 * pow(side, 6.0) * age);
  gl_FragColor = vec4(c * a, a);
}`;

export function makeTrail(samples = 56) {
  const pos = new Float32Array(samples * 2 * 3);
  const age = new Float32Array(samples * 2);
  const side = new Float32Array(samples * 2);
  const idx: number[] = [];
  for (let i = 0; i < samples; i++) {
    age[i * 2] = age[i * 2 + 1] = i / (samples - 1);
    side[i * 2] = 1;
    side[i * 2 + 1] = 0;
    if (i < samples - 1) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aAge", new THREE.BufferAttribute(age, 1));
  g.setAttribute("aSide", new THREE.BufferAttribute(side, 1));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uOpacity: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  const attr = g.attributes.position as THREE.BufferAttribute;
  return {
    mesh,
    samples,
    /** Set sample i's edge (outer) and inner points. */
    set(i: number, edge: THREE.Vector3, inner: THREE.Vector3) {
      attr.setXYZ(i * 2, edge.x, edge.y, edge.z);
      attr.setXYZ(i * 2 + 1, inner.x, inner.y, inner.z);
    },
    commit(a: THREE.Color, b: THREE.Color, opacity: number) {
      attr.needsUpdate = true;
      mat.uniforms.uA.value.copy(a).multiplyScalar(1.5);
      mat.uniforms.uB.value.copy(b).multiplyScalar(0.9);
      mat.uniforms.uOpacity.value = opacity;
    },
    dispose: () => (g.dispose(), mat.dispose()),
  };
}
