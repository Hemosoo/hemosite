/**
 * The sword: a dragon light sword, straight and single-edged, with a dragon
 * in its ring pommel and crow's feathers on its grip. The model carries only
 * shapes; what they are made of is here. Scales, barbs and the grain of the
 * steel are drawn in the shader, so they hold however close the camera comes.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

export const LENGTH = 0.735;
/** From the guard back to the far side of the ring, where the silks are tied. */
export const GRIP = 0.266;
const SHEATH = ["saya", "mounts", "throat"];

export interface Dragon {
  /** Origin at the guard; blade +X, edge -Y. */
  group: THREE.Group;
  sword: THREE.Group;
  saya: THREE.Group;
  parts: Record<string, THREE.Mesh>;
  u: SwordU;
  setEnv(t: THREE.Texture | null, k?: number, fill?: number): void;
  dispose(): void;
}
export interface SwordU {
  uTime: { value: number };
  uGlint: { value: number };
  uHeat: { value: number };
  uHeatC: { value: THREE.Color };
  /** Its size, for detail that has to know how big a pixel is on it. */
  uS: { value: number };
  /** Light of its own to be seen by, where the room keeps none. */
  uFill: { value: number };
}
const N3 = /* glsl */ `
float kh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float kn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(kh(i), kh(i + vec2(1, 0)), f.x), mix(kh(i + vec2(0, 1)), kh(i + vec2(1, 1)), f.x), f.y); }
// relief: h is its height, k how deep, in the sword's own metres; gone before it can shimmer
vec3 bumped(vec3 n, float h, float k, float fine, vec3 vp){ vec3 sx = dFdx(vp), sy = dFdy(vp), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1); k *= uS * (1. - smoothstep(fine * .35, fine, length(sx) / uS)); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * n - k * g); }
`;
type Kind = "blade" | "gold" | "ring" | "feather" | "jewel" | "lacquer" | "dark";
const COLOUR: Record<Kind, string> = {
  blade: /* glsl */ `
 float X = vK.x, H = vK.y, grain = kn(vec2(X * 9. + kn(vec2(X * 5., H * 2.)) * 1.5, H * 22.)) * .6 + kn(vec2(X * 26., H * 60.)) * .4;
 float edge = 1. - smoothstep(.295, .305, H), back = smoothstep(.955, .975, H);
 diffuseColor.rgb = mix(mix(vec3(.60, .62, .655), vec3(.68, .70, .73), grain), vec3(.87, .88, .90), edge) * mix(1., .72, back);`,
  gold: /* glsl */ `
 float hB = kn(vO.xz * 2100. + vO.y * 900.) * .6 + kn(vO.xy * 5200.) * .4; diffuseColor.rgb = mix(vec3(.10, .040, .010), diffuseColor.rgb, smoothstep(.22, .78, vAo)) * (.92 + .14 * hB);`,
  ring: /* glsl */ `
 vec2 sc = vec2(vK.x * 52., vK.y * 12.); float row = floor(sc.x), f = sc.x - row, g = fract(sc.y + .5 * mod(row, 2.)) - .5; float rim = 1. - pow(abs(g) * 2., 2.2) * .75; float hB = f < rim ? f / rim : (f - rim) / max(.05, 2. - rim);
 float far = smoothstep(.25, .8, fwidth(sc.x)); hB = mix(hB, .5, far); diffuseColor.rgb = mix(vec3(.13, .050, .012), diffuseColor.rgb, smoothstep(.0, .45, hB) * smoothstep(.15, .6, vAo));`,
  feather: /* glsl */ `
 float ac = vK.x * 2. - 1., al = vK.y, sh = 1. - smoothstep(.05, .10, abs(ac)); float barb = (al - .9 * abs(ac)) * 15.; float far = smoothstep(.2, .7, fwidth(barb)); float hB = mix(sin(barb * 6.283) * .5 + .5, .5, far) * (1. - sh) + sh * 1.6;
 diffuseColor.rgb = mix(vec3(.0045, .005, .0075), vec3(.012, .013, .02), vK1.x * .6 + .4 * hB) * mix(.4, 1., vAo) + sh * vec3(.012);`,
  jewel: "float hB = 0.;",
  lacquer: "float hB = 0.; diffuseColor.rgb *= mix(.4, 1., vAo);",
  dark: "float hB = 0.;",
};
/** How deep each one's relief is, and the pixel size at which it's dropped, in metres on the sword. */
const RELIEF: Partial<Record<Kind, [string, string]>> = { gold: [".000035", ".0006"], ring: [".00095", ".0022"], feather: [".00011", ".0012"] };

function patch(m: THREE.MeshStandardMaterial, kind: Kind, u: SwordU) {
  m.customProgramCacheKey = () => `dragon-${kind}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vK; varying vec2 vK1; varying vec3 vO; varying float vAo; attribute vec2 kuv; attribute vec2 kuv1; attribute float ao;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n vK = kuv; vK1 = kuv1; vO = position; vAo = ao;");
    const r = RELIEF[kind], metal = kind === "blade" || kind === "gold" || kind === "ring";
    let f = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec2 vK; varying vec2 vK1; varying vec3 vO; varying float vAo; uniform float uTime, uGlint, uHeat, uS, uFill; uniform vec3 uHeatC;${N3}`)
      .replace("#include <map_fragment>", COLOUR[kind]);
    if (r) f = f.replace("#include <normal_fragment_maps>", `normal = bumped(normal, hB, ${r[0]}, ${r[1]}, -vViewPosition);`);
    // whatever colour the room is, polished metal finds one plain white window in it
    f = f.replace(
      "#include <lights_fragment_maps>",
      `#include <lights_fragment_maps>
 { vec3 R = reflect(-geometryViewDir, geometryNormal); float card = smoothstep(.70, .985, dot(R, normalize(vec3(-.30, .30, .9)))), low = smoothstep(.86, .97, dot(R, normalize(vec3(.75, -.35, .55))));
   ${kind === "blade" ? "radiance = mix(vec3(dot(radiance, vec3(.3, .59, .11))), radiance, .3) * .9; radiance += vec3(1., .985, .96) * (card * (1.25 + .5 * grain) + low * .35) * (.55 + .45 * uFill);" : metal ? "radiance += vec3(1., .96, .9) * (card * 1.1 + low * .5) * (.5 + .5 * uFill) * vAo;" : "radiance += vec3(1.) * card * .5 * (.4 + .6 * uFill) * vAo;"}
   irradiance += vec3(1., .95, .88) * uFill * (.4 + .6 * max(0., dot(geometryNormal, normalize(vec3(-.4, .6, .7))))); }`
    );
    if (kind === "feather") f = f.replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n reflectedLight.indirectSpecular *= vec3(.62, .82, 1.35); reflectedLight.directSpecular *= vec3(.7, .85, 1.2);");
    if (kind === "blade") {
      f = f.replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(.12 + .10 * grain, .30, edge);");
      // the light that runs up a blade as it turns
      f = f.replace("#include <emissivemap_fragment>", `float gl = exp(-pow((X - uGlint) / .035, 2.)); totalEmissiveRadiance += vec3(1., .98, .94) * gl * (.4 + 1.6 * edge + .8 * back) * step(-.2, uGlint) * step(uGlint, 1.2);
 totalEmissiveRadiance += uHeatC * uHeat * (.05 + 1.3 * exp(-H * 7.));`);
    }
    s.fragmentShader = f;
  };
}
let file: Promise<THREE.Group> | null = null;
export async function loadDragon(): Promise<Dragon> {
  file ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${import.meta.env.BASE_URL}blade/dragon.glb`).then((g) => g.scene);
  const src = await file;
  src.updateMatrixWorld(true);
  const u: SwordU = { uTime: { value: 0 }, uGlint: { value: -9 }, uHeat: { value: 0 }, uHeatC: { value: new THREE.Color(1.3, 0.1, 0.015) }, uS: { value: 1 }, uFill: { value: 0 } };
  const std = (kind: Kind, p: THREE.MeshStandardMaterialParameters) => {
    const m = new THREE.MeshStandardMaterial(p);
    patch(m, kind, u);
    m.name = `dragon-${kind}`;
    return m;
  };
  const gold = std("gold", { color: new THREE.Color(0.88, 0.57, 0.19), metalness: 1, roughness: 0.27 }), dark = std("dark", { color: "#050505", roughness: 0.2, side: THREE.DoubleSide });
  const M: Record<string, THREE.MeshStandardMaterial> = {
    blade: std("blade", { metalness: 1, roughness: 0.15 }),
    inlay: gold, fit: gold, dragon: gold, mounts: gold,
    ring: std("ring", { color: new THREE.Color(0.88, 0.57, 0.19), metalness: 1, roughness: 0.3 }),
    feathers: std("feather", { roughness: 0.36, side: THREE.DoubleSide }),
    pearl: std("jewel", { color: new THREE.Color(0.62, 0.02, 0.014), roughness: 0.07, emissive: new THREE.Color(0.1, 0.004, 0.002) }),
    eyes: dark, throat: dark,
    saya: std("lacquer", { color: "#0b0a0b", roughness: 0.13 }),
  };
  const parts: Dragon["parts"] = {}, sword = new THREE.Group(), saya = new THREE.Group(), group = new THREE.Group();
  src.traverse((o) => {
    const me = o as THREE.Mesh;
    if (!me.isMesh) return;
    const name = M[me.name] ? me.name : me.parent!.name, g0 = me.geometry, g = new THREE.BufferGeometry();
    const pos = g0.attributes.position, nor = g0.attributes.normal, P = new Float32Array(pos.count * 3), Q = new Float32Array(pos.count * 3), v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(me.matrixWorld);
    const ao = new Float32Array(pos.count), k0 = new Float32Array(pos.count * 2), k1 = new Float32Array(pos.count * 2), c = g0.attributes.color, a = g0.attributes.uv, b = g0.attributes.uv1;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(me.matrixWorld).toArray(P, i * 3);
      v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize().toArray(Q, i * 3);
      ao[i] = c ? c.getX(i) : 1;
      // glTF turns v over; turn it back
      if (a) k0.set([a.getX(i), 1 - a.getY(i)], i * 2);
      if (b) k1.set([b.getX(i), 1 - b.getY(i)], i * 2);
    }
    g.setAttribute("position", new THREE.BufferAttribute(P, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(Q, 3));
    g.setAttribute("ao", new THREE.BufferAttribute(ao, 1));
    g.setAttribute("kuv", new THREE.BufferAttribute(k0, 2));
    g.setAttribute("kuv1", new THREE.BufferAttribute(k1, 2));
    g.setIndex(g0.index!.clone());
    const m = new THREE.Mesh(g, M[name] ?? gold);
    m.name = name;
    m.castShadow = name !== "inlay" && name !== "eyes";
    m.receiveShadow = true;
    parts[name] = m;
    (SHEATH.includes(name) ? saya : sword).add(m);
  });
  group.add(sword, saya);
  const mats = [...new Set(Object.values(M))];
  return {
    group, sword, saya, parts, u,
    setEnv(t, k = 1, fill = 0) {
      u.uFill.value = fill;
      for (const m of mats) {
        if (m.envMap !== t) {
          const first = !m.envMap !== !t;
          m.envMap = t;
          if (first) m.needsUpdate = true;
        }
        m.envMapIntensity = k;
      }
    },
    dispose() {
      Object.values(parts).forEach((p) => p.geometry.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
