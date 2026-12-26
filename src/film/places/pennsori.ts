/**
 * PennSori: the walk from the fly rail to the microphone, with the house in
 * front of you. The hall's own light is baked; the follow spot is live, run by
 * somebody at the back who tracks your pointer a little late, as they do.
 * Press, and the house lights come up.
 */
import * as THREE from "three";
import { loadPlace } from "../../stage/place";
import { look } from "../../stage/post";
import { damp, path, setups } from "../../stage/shot";
import type { Ctx, LoadPlace } from "../../stage/types";
import { STOPS } from "../script";

export const load: LoadPlace = async (gl) => {
  const place = await loadPlace({ name: "pennsori", mirrored: { boards: 0.55 }, macro: { boards: 0.5, plas: 0.25, brickb: 0.3 }, keys: [[-9, -5, 1.8, 0.6], [0.3, -17.4, 6.7, 1.2], [-9.2, 6.4, 6.4, 0.6], [9, -5, 1.8, 0.4]] }, gl);
  const scene = new THREE.Scene();
  scene.add(place.group);
  place.u.uLive.value = 1;
  for (const m of place.baked) {
    m.receiveShadow = true;
    let o: THREE.Object3D | null = m;
    while (o && o.name !== "lm_mic") o = o.parent;
    m.castShadow = !!o;
  }
  const from = new THREE.Vector3(0.3, 6.72, 17.6);
  const spot = new THREE.SpotLight("#ffd4a4", 5200, 60, 0.052, 0.22, 2);
  spot.position.copy(from);
  spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048);
  spot.shadow.camera.near = 14;
  spot.shadow.camera.far = 32;
  spot.shadow.bias = -0.0002;
  spot.shadow.radius = 5;
  scene.add(spot, spot.target);

  // the beam, seen in the haze: thin, and only where you look along it
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 0.09, 1, 48, 24, true).translate(0, 0.5, 0),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
      uniforms: { uTime: place.u.uTime, k: { value: 0.03 }, uEnd: { value: 99 }, uA: { value: from }, uD: { value: new THREE.Vector3() } },
      vertexShader: "varying vec3 w; varying float y; void main(){ y = position.y; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
      // how much of the cone the eye looks through, from the exact distance to its axis
      fragmentShader: `varying vec3 w; varying float y; uniform float uTime, k, uEnd; uniform vec3 uA, uD;
float h(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){ vec3 v = normalize(w - cameraPosition), c = cross(v, uD); float cl = length(c); vec3 o = cameraPosition - uA; float d = abs(dot(o, c)) / max(cl, 1e-3);
  float t = (dot(v, uD) * dot(o, uD) - dot(o, v)) / max(cl * cl, 1e-3); vec3 q = cameraPosition + v * max(t, 0.); float s = dot(q - uA, uD), r = .09 + max(s, 0.) * .052;
  float a = exp(-pow(d / (r * .72), 2.) * 1.6) * r / max(cl, .16) * step(0., t) * smoothstep(0., 2., s); a *= .7 + .6 * n(q * .8 + vec3(uTime * .07, uTime * .02, 0.)); a /= .06 + s * s * .012; a *= smoothstep(uEnd, uEnd - .35, s); a += .9 * exp(-abs(s - uEnd + .1) * 9.) * step(s, uEnd) * exp(-pow(d / r, 2.) * 2.) * step(uEnd, 40.) * .4;
  gl_FragColor = vec4(vec3(1., .78, .52) * a * k, 1.); }`,
    })
  );
  beam.frustumCulled = false;
  beam.renderOrder = 5;
  scene.add(beam);
  // a little dust, only inside the beam near the microphone
  const N = 70, dust = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3).map(() => Math.random()), 3)),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: place.u.uTime, uA: { value: from }, uD: (beam.material as THREE.ShaderMaterial).uniforms.uD, uPx: { value: 1 } },
      vertexShader: `uniform float uTime, uPx; uniform vec3 uA, uD; varying float vB; void main(){ vec3 p = position; vec3 q = vec3((fract(p.x + uTime * .006 * (.5 + p.y)) - .5) * 3.2, fract(p.y - uTime * .008 * (.4 + p.z)) * 2.6 + .1, 1.4 - fract(p.z + uTime * .004) * 3.6 );
  float s = dot(q - uA, uD); float d = length(q - uA - uD * s); vB = 1. - smoothstep(.6, 1., d / (s * .052)); vec4 e = viewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * e; gl_PointSize = clamp(uPx * .0022 / -e.z, 1., 4.); vB *= smoothstep(.25, .9, -e.z) * (.4 + .6 * sin(uTime * (1. + p.x) + p.y * 40.)); }`,
      fragmentShader: "varying float vB; void main(){ vec2 p = gl_PointCoord - .5; gl_FragColor = vec4(vec3(1., .8, .55) * max(vB, 0.) * .5 * smoothstep(.5, .1, length(p)), 1.); }",
    })
  );
  dust.frustumCulled = false;
  scene.add(dust);

  const end = STOPS[3].end, rest = STOPS[3].rests[0];
  const shot = setups(
    [0, path([
      { t: 0, pos: [-8.05, 5.6, 1.55], at: [-9.2, 2.4, 1.2], mm: 30, ap: 0.4, focus: 2.6 },
      { t: 2.2, pos: [-7.5, 4.5, 1.58], at: [-7.0, 1.2, 1.35], mm: 29, ap: 0.3, focus: 3.4 },
      { t: 4.4, pos: [-4.4, 3.7, 1.6], at: [0.0, 0.6, 1.35], mm: 29, ap: 0.2 },
      { t: rest, pos: [-1.05, 2.95, 1.42], at: [0.78, -4, 1.5], mm: 27, ap: 0.32, focus: 2.0, rest: true },
      { t: 7.7, pos: [-1.0, 3.2, 1.1], at: [0.6, -4, 1.5], mm: 26, ap: 0.2, focus: 2.4 },
    ])],
    // upstage, on the boards, the whole beam coming at you
    [7.6, path([
      { t: 7.6, pos: [-1.5, 4.7, 0.42], at: [0.28, -3, 2.1], mm: 24, ap: 0.06, focus: 4.4 },
      { t: end, pos: [-1.3, 4.4, 0.42], at: [0.28, -3, 2.1], mm: 24, ap: 0.06, focus: 4.2, rest: true },
    ])],
  );
  const aim = new THREE.Vector3(0, 0.75, -1.2), want = new THREE.Vector3(), floor = new THREE.Plane(new THREE.Vector3(0, 0, 1), 1.15), up = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3();
  let seen = -1, house = 1, to = 1;
  /** Where along its length the beam stops, and how much light is left in the hall. */
  const lights = { end: 99, k: 1 };
  return {
    scene,
    place,
    look: look({ exposure: 2.1, contrast: 1.14, saturation: 0.98, shadows: [-0.002, 0.0, 0.006], highlights: [0.006, 0.002, -0.004], bloom: 0.075, vignette: 0.3 }),
    sway: 0.09,
    mirror: { y: 0, hide: [beam, dust] },
    rim: [1.9, 1.35, 0.85, 0, 0.35, 1],
    bits: { lights, from, aim },
    shot,
    update(c: Ctx) {
      if (seen < 0) seen = c.clicks;
      if (c.clicks !== seen) {
        seen = c.clicks;
        to = to > 1.5 ? 1 : 2.6;
      }
      house = damp(house, c.u > rest + 0.6 ? 1 : to, 0.9, c.dt);
      place.u.uLight.value = house * lights.k;
      spot.intensity = lights.end < 90 ? 0 : 5200;
      (beam.material as THREE.ShaderMaterial).uniforms.uEnd.value = lights.end;
      // the operator: finds you, overshoots a little, never quite still
      want.set(0, 0.75, -1.2);
      if (c.has && Math.abs(c.u - rest) < 1 && c.ray.ray.intersectPlane(floor, D)) want.set(THREE.MathUtils.clamp(D.x, -4.5, 4.5) * 0.8, 0.75, THREE.MathUtils.clamp(-1.2 + (D.y - 1.4) * -0.9, -3.2, -0.2));
      want.x += Math.sin(c.time * 0.53) * 0.05 + Math.sin(c.time * 1.31) * 0.02;
      want.y += Math.sin(c.time * 0.71 + 1) * 0.03;
      aim.x = damp(aim.x, want.x, 2.1, c.dt);
      aim.y = damp(aim.y, want.y, 2.1, c.dt);
      aim.z = damp(aim.z, want.z, 1.7, c.dt);
      spot.target.position.copy(aim);
      D.copy(aim).sub(from);
      const L = D.length() + 4;
      D.normalize();
      (beam.material as THREE.ShaderMaterial).uniforms.uD.value.copy(D);
      beam.position.copy(from);
      beam.quaternion.setFromUnitVectors(up, D);
      beam.scale.set(L * 0.075, L, L * 0.075);
      (dust.material as THREE.ShaderMaterial).uniforms.uPx.value = place.u.uRes.value.y;
    },
  };
};
