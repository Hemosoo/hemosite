/**
 * Hey Day, with nobody in it: College Green in front of the gate, a class's
 * canes stood in it with their boaters on, and the rest of the hats thrown.
 */
import * as THREE from "three";
import type { Place } from "../../stage/place";
import { detail, small } from "../../stage/tier";
import { clamp01, ease, span } from "../../stage/shot";
import { also } from "../gold";
import { Spring } from "./parts";

type Patched = Parameters<typeof also>[0];
/** x, y, of the canes; the hat hangs off the crook. */
const CANES: [number, number][] = [[-3.7, -1.1], [-3.35, -0.78], [-1.75, -1.12], [-1.38, -0.86], [0.86, -1.12], [1.2, -0.8], [2.45, -1.0]];
/** Where each thrown hat is at the top of its flight: x, y, z, how it's tipped, size. The first two come down on the turrets. */
const HATS: number[][] = [
  [-1.62, -0.3, 5.92, 0.1, -0.24, 1.35], [1.62, -0.3, 5.9, -0.2, 0.2, 1.35], [-3.1, -0.42, 3.62, 0.35, 0.2, 1.2], [-2.5, -1.9, 3.35, 0.9, 0.5, 1.3], [-1.0, -2.3, 3.9, -0.7, 0.9, 1.3], [0.35, -1.9, 4.75, 1.2, -0.3, 1.3],
  [-3.6, -1.6, 4.5, -0.4, -0.9, 1.3], [1.25, -2.4, 3.15, 0.5, -1.1, 1.3], [-0.35, -2.7, 2.55, -1.1, 0.5, 1.3], [-2.2, -2.6, 2.3, 0.4, -0.6, 1.3], [2.3, -1.8, 4.6, 0.8, 0.7, 1.3],
];
const rnd = (n: number) => ((Math.sin(n * 127.1) * 43758.5453) % 1 + 1) % 1;

function lawn(place: Place) {
  const n = small() ? 26000 : 72000, A = new Float32Array(n * 4), B = new Float32Array(n * 4);
  let k = 0;
  for (let i = 0; k < n && i < n * 3; i++) {
    const x = -4.64 + rnd(i + 0.13) * 9.28, y = -1.44 + rnd(i * 1.7 + 5.1) * 3.28, ax = Math.abs(x);
    if ((ax < 4.32 && y > -0.21 && y < 0.4) || (ax < 1.95 && Math.abs(y) < 0.62) || ax < 0.55) continue;
    // nothing is seen behind the building
    if (y > 0.4 && rnd(i * 2.3) < 0.75) continue;
    A.set([x, -y, rnd(i * 3.1) * 6.283, (0.034 + rnd(i * 4.7) * 0.036) * (1 + 0.35 * Math.sin(x * 2.1) * Math.cos(y * 3.3))], k * 4);
    B.set([(rnd(i * 5.3) - 0.5) * 1.3, (rnd(i * 6.1) - 0.5) * 1.3, 0.0034 + rnd(i * 7.9) * 0.0026, rnd(i * 9.7)], k * 4);
    k++;
  }
  const g = new THREE.InstancedBufferGeometry(), T = [[-1, 0], [1, 0], [-0.8, 0.55], [0.8, 0.55], [0, 1]];
  g.setAttribute("position", new THREE.Float32BufferAttribute(T.flatMap(([a, b]) => [a, b, 0]), 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(T.flatMap(() => [0, 1, 0]), 3));
  g.setAttribute("aA", new THREE.InstancedBufferAttribute(A, 4));
  g.setAttribute("aB", new THREE.InstancedBufferAttribute(B, 4));
  g.setIndex([0, 1, 3, 0, 3, 2, 2, 3, 4]);
  g.instanceCount = k;
  const wide = { value: 1 };
  const m = place.live({ color: [1, 1, 1], rough: 0.55, two: true }) as Patched;
  also(m, "lawn", (s) => {
    s.uniforms.uWide = wide;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 aA, aB; varying vec3 vG; uniform float uTime, uWide;")
      .replace("#include <beginnormal_vertex>", "float gc = cos(aA.z), gs = sin(aA.z); vec3 objectNormal = normalize(vec3(-gs * .55, 1., gc * .55));")
      .replace("#include <begin_vertex>", /* glsl */ `float t = position.y, h = aA.w; vec2 wind = vec2(sin(aA.x * 1.9 + aA.y * .8 - uTime * 1.5) * .5 + sin(aA.x * 5.3 - uTime * 2.7 + aB.w * 3.) * .22 + .28, sin(aA.y * 2.7 - uTime * 1.1) * .3); vec2 lean = (aB.xy * .7 + wind * .75) * h * t * t;
 vec3 transformed = vec3(aA.x + gc * position.x * aB.z * uWide + lean.x, .192 + h * t * (1. - .25 * dot(lean, lean) / (h * h)), aA.y + gs * position.x * aB.z * uWide + lean.y); vG = mix(vec3(.040, .115, .010), vec3(.185, .32, .036), aB.w * .75 + .25 * t) * mix(.32, 1.15, t);`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vG;")
      .replace("#include <color_fragment>", "diffuseColor.rgb = vG;")
      .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;")
      .replace("#include <lights_fragment_begin>", "#include <lights_fragment_begin>\n#if NUM_DIR_LIGHTS > 0\n reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * .10;\n#endif");
  });
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  o.receiveShadow = true;
  o.name = "lawn";
  // fewer blades where the picture is drawn more coarsely, each a little wider, so the ground stays covered
  o.onBeforeRender = () => {
    const share = small() ? 1 : detail.grass;
    g.instanceCount = Math.round(k * share);
    wide.value = share ** -0.6;
  };
  return o;
}

export function heyday(scene: THREE.Scene, place: Place, HIT: number) {
  scene.add(lawn(place));
  const many = (part: THREE.Object3D, n: number) => {
    part.removeFromParent();
    const out: THREE.InstancedMesh[] = [];
    part.updateMatrixWorld(true);
    part.traverse((x) => {
      const me = x as THREE.Mesh;
      if (!me.isMesh) return;
      // the inside of a crown is seen as often as the outside
      (me.material as THREE.Material).side = THREE.DoubleSide;
      const i = new THREE.InstancedMesh(me.geometry, me.material, n);
      i.castShadow = i.receiveShadow = true;
      i.frustumCulled = false;
      scene.add(i);
      out.push(i);
    });
    return out;
  };
  const cane = many(place.parts.cane, CANES.length), hat = many(place.parts.hat, CANES.length + HATS.length);
  const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const compose = (x: number, y: number, z: number, rx: number, rz: number, spin: number, s: number, o: THREE.Matrix4) => o.compose(P.set(x, z, -y), Q.setFromEuler(E.set(rx, spin, -rz, "YXZ")), S.setScalar(s));
  const stands = CANES.map(([x, y], i) => {
    const m = new THREE.Matrix4(), h = 1 + (rnd(i * 3.3) - 0.4) * 0.14;
    compose(x, y, 0.17, (rnd(i + 0.7) - 0.5) * 0.24, (rnd(i + 1.9) - 0.5) * 0.24, (rnd(i * 2.9) - 0.5) * 2.4 + (i % 2 ? 0 : Math.PI), h, m);
    // the hat's on the crook, a little to one side
    const on = compose(0.055, 0, 0.92 + 0.052, (rnd(i * 5.1) - 0.5) * 0.5, (rnd(i * 6.7) - 0.5) * 0.5, 0, 1, new THREE.Matrix4());
    return { m, on };
  });
  const thrown = HATS.map(([x, y, z, rx, ry, s], i) => {
    // before that they were left about on the grass
    const gx = -4.2 + ((i * 0.618 + 0.21) % 1) * 8.4, side = Math.abs(gx) < 0.8 ? Math.sign(gx || 1) * 1.1 : gx;
    return { top: [x, y, z], tip: [rx, ry], s, from: [side, -1.32 + rnd(i * 3.7) * 0.5], late: 0.1 + rnd(i * 8.1) * 0.35, lands: i < 2, turn: rnd(i * 4.3) * 6.28, rate: (rnd(i * 6.9) < 0.5 ? -1 : 1) * (0.22 + rnd(i * 2.1) * 0.3), kick: new Spring(), whirl: 0 };
  });
  const n = new THREE.Vector3(), q = new THREE.Vector3();
  return {
    /** A stroke went by: the nearest ones feel it. */
    cut(plane: THREE.Plane) {
      n.copy(plane.normal);
      thrown.forEach((h) => {
        const d = plane.distanceToPoint(q.set(h.top[0], h.top[2], -h.top[1])), k = Math.exp(-Math.abs(d) * 1.6);
        h.kick.v += Math.sign(d || 1) * k * 3.2;
        h.whirl += h.rate * k * 30;
      });
    },
    update(u: number, time: number, dt: number) {
      stands.forEach(({ m, on }, i) => {
        const w = 0.012 * Math.sin(time * 0.9 + i * 1.7);
        M2.makeRotationZ(w).premultiply(M.makeTranslation(m.elements[12], m.elements[13], m.elements[14])).multiply(M.makeTranslation(-m.elements[12], -m.elements[13], -m.elements[14])).multiply(m);
        cane.forEach((c) => c.setMatrixAt(i, M2));
        M.multiplyMatrices(M2, on);
        hat.forEach((c) => c.setMatrixAt(i, M));
      });
      thrown.forEach((h, i) => {
        const [x, y, z] = h.top, d = u - HIT - h.late, up = clamp01(d / 1.35), rise = 1 - (1 - up) ** 2.4, go = ease(up), air = ease(span(d, 0.5, 1.6)) * (h.lands ? 0 : 1);
        h.kick.to(0, 7, 1.5, dt);
        h.whirl *= Math.exp(-dt * 0.8);
        h.turn += (h.rate * air + h.whirl) * dt;
        const lie = 1 - clamp01(d / 0.25), w = time * 0.42 + i * 2.1;
        // the ones that come down on a turret go over it first
        const over = h.lands ? Math.sin(Math.PI * up) * 0.7 : 0, gx = h.from[0], gy = h.from[1];
        compose(gx + (x - gx) * go + (Math.sin(w) * 0.07 + n.x * h.kick.x * 0.3) * air, gy + (y - gy) * go + (Math.cos(w * 0.8) * 0.05 - n.z * h.kick.x * 0.3) * air, 0.245 + (z - 0.245) * rise + over + (Math.sin(w * 1.3) * 0.09 + n.y * h.kick.x * 0.3) * air, h.tip[0] * (1 - lie) + (1 - go) * up * 5 * Math.sign(h.rate) + Math.sin(w) * 0.16 * air, h.tip[1] * (1 - lie) + Math.cos(w * 0.7) * 0.14 * air, h.turn, 1 + (h.s - 1) * go, M);
        hat.forEach((c) => c.setMatrixAt(CANES.length + i, M));
      });
      [...cane, ...hat].forEach((c) => (c.instanceMatrix.needsUpdate = true));
    },
  };
}
