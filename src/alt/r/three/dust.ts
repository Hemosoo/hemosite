/**
 * The embers titles are made of: a few thousand glowing points whose places
 * the scene works out every frame (see the Director). They burn off one
 * stop's letters, are carried along behind the sword, and gather into the
 * next stop's letters, which form where they land.
 */
import * as THREE from "three";

export function makeDust(count: number, map: THREE.Texture) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const alpha = new Float32Array(count);
  const size = new Float32Array(count);
  for (let i = 0; i < count; i++) size[i] = 0.025 + 0.045 * Math.pow(((Math.sin(i * 91.7) * 43758.5453) % 1 + 1) % 1, 2);
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute("aColor", new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute("aAlpha", new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map }, uScale: { value: 900 } },
    vertexShader: /* glsl */ `
      attribute vec3 aColor; attribute float aAlpha; attribute float aSize;
      uniform float uScale; varying vec3 vC; varying float vA;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = min(18.0, aSize * uScale / max(0.2, -mv.z));
        vC = aColor;
        // Never a blur across the lens: embers fade as they near the camera.
        vA = aAlpha * smoothstep(1.2, 3.2, -mv.z);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; varying vec3 vC; varying float vA;
      void main(){
        if (vA <= 0.001) discard;
        float a = texture2D(uMap, gl_PointCoord).a * vA;
        gl_FragColor = vec4(vC * a, a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const points = new THREE.Points(g, mat);
  points.frustumCulled = false;
  points.renderOrder = 8;
  return {
    points,
    pos,
    col,
    alpha,
    count,
    setScale(h: number, fovDeg: number) {
      mat.uniforms.uScale.value = (h * 0.5) / Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2);
    },
    commit() {
      (g.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (g.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
      (g.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
    },
    dispose() {
      g.dispose();
      mat.dispose();
    },
  };
}
