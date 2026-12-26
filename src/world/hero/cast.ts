/**
 * The one who walks ahead of you: a carved puppet with a live scarf, and a
 * sword. He's lit the way a print is: a key light that falls in two flat
 * steps, and a rim that draws his outline out of the dark.
 */
import * as THREE from "three";
import { Dress } from "../../blade/dress";
import { loadKatana, type Katana } from "../../blade/katana";
import { carve, CLOTHS, Man, type Skin } from "../../blade/man";
import type { Model, SetName, SetUniforms } from "../model";

/** His own lights. Points in the model's space. */
export interface Lit {
  uKey: { value: THREE.Vector3 };
  uKeyC: { value: THREE.Vector3 };
  uRim: { value: THREE.Vector3 };
  uRimC: { value: THREE.Vector3 };
  /** How much of them this pass gets. */
  uHush: { value: number };
}
const KEY = /* glsl */ `
{ vec3 nH = inverseTransformDirection(normal, viewMatrix), vH = normalize(cameraPosition - vHP), l1 = normalize(uKey - vHP), l2 = normalize(uRim - vHP); float a1 = dot(nH, l1), e1 = fwidth(a1) + .02;
  float st = smoothstep(.04 - e1, .04 + e1 + .05, a1) * .42 + smoothstep(.46 - e1, .46 + e1 + .05, a1) * .58; st = mix(st, max(a1, 0.), .3);
  float rm = pow(1. - max(dot(nH, vH), 0.), 2.6); rm = smoothstep(.22, .42, rm * (.35 + .65 * smoothstep(-.35, .55, dot(nH, l2))));
  reflectedLight.directDiffuse += diffuseColor.rgb * (1. - metalness * .7) * uKeyC * st * uHush; reflectedLight.directDiffuse += (diffuseColor.rgb * .8 + .035) * uRimC * rm * uHush;
  vec3 hv = normalize(l1 + vH); reflectedLight.directSpecular += uKeyC * pow(max(dot(nH, hv), 0.), mix(90., 12., clamp(material.roughness, 0., 1.))) * mix(.5, .035, clamp(material.roughness, 0., 1.)) * (1. + metalness * 5.) * uHush; }
`;
export function lit(m: THREE.MeshStandardMaterial, u: Lit) {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey?.() ?? "";
  m.customProgramCacheKey = () => `${key}|lit`;
  m.onBeforeCompile = (s, gl) => {
    was?.call(m, s, gl);
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vHP;").replace("#include <begin_vertex>", "#include <begin_vertex>\n vHP = (modelMatrix * vec4(transformed, 1.)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vHP; uniform vec3 uKey, uKeyC, uRim, uRimC; uniform float uHush;").replace("#include <lights_fragment_end>", `${KEY}\n#include <lights_fragment_end>`);
  };
  return m;
}
export interface Cast {
  /** Everything of his. Its own metres are the model's unless he's being drawn at another size. */
  root: THREE.Group;
  man: Man;
  dress: Dress;
  sword: Katana;
  lit: Lit;
  u: SetUniforms;
  /** Take the light of a place. */
  into(s: SetName, k: number): void;
  dispose(): void;
}
export async function cast(model: Model): Promise<Cast> {
  const u: SetUniforms = { uLamp: { value: 1 }, uDayK: { value: 1 }, uEnv: { value: 1 }, uProbe: { value: new THREE.Vector3() }, uMirrorK: { value: 0 } };
  const L: Lit = { uKey: { value: new THREE.Vector3(0, 50, 0) }, uKeyC: { value: new THREE.Vector3() }, uRim: { value: new THREE.Vector3(0, 50, 0) }, uRimC: { value: new THREE.Vector3() }, uHush: { value: 1 } };
  const mats: THREE.MeshStandardMaterial[] = [], stuff = () => {
    const m = lit(model.actor(u), L);
    mats.push(m);
    return m;
  };
  const skin = Object.fromEntries(CLOTHS.map((k) => [k, carve(stuff(), k)])) as unknown as Skin;
  const [man, sword] = await Promise.all([Man.load(skin), loadKatana({ saya: "#0b0c12", cord: "#8d2115", wrap: "#14151b", gold: "#b98a45" })]);
  sword.mats.forEach((m) => lit(m, L));
  const dress = new Dress(stuff), root = new THREE.Group();
  root.add(man.group, sword.group, ...dress.meshes);
  dress.meshes.forEach((m) => ((m.castShadow = m.receiveShadow = true), (m.frustumCulled = false)));
  let env: SetName | null = null;
  return {
    root, man, dress, sword, lit: L, u,
    into(s, k) {
      if (env !== s) {
        env = s;
        mats.forEach((m) => (m.envMap = model.sets[s].env));
        u.uProbe.value.copy(model.sets[s].u.uProbe.value);
      }
      sword.setEnv(model.sets[s].env, k * 1.25);
      u.uEnv.value = k;
    },
    dispose() {
      man.dispose();
      sword.dispose();
      dress.meshes.forEach((m) => (m.geometry.dispose(), (m.material as THREE.Material).dispose()));
    },
  };
}
