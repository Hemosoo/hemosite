/**
 * The katana: its fittings, each a separate part, and what they're made of.
 * The blade's temper line is drawn in the shader at full resolution however
 * close the camera comes: a frosted, wandering edge against mirror-polished
 * steel. The guard is pierced with the site's own chapters.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

/** Radius of the blade's curve: it leaves the scabbard along this arc. */
export const CURVE = 3.55;
export const LENGTH = 0.712;
export const GRIP = 0.264;
export const SAYA = ["saya", "koiguchi", "kojiri", "kurikata", "sageo", "sageo_b", "throat"];

export interface Finish {
  saya: string;
  cord: string;
  wrap: string;
  gold?: string;
  /** Scabbard gloss: 0 matt wood, 1 lacquer. */
  lacquer?: number;
}
export interface Katana {
  /** Origin at the guard; blade +X, edge -Y. */
  group: THREE.Group;
  sword: THREE.Group;
  saya: THREE.Group;
  parts: Record<string, THREE.Mesh>;
  mats: THREE.MeshStandardMaterial[];
  u: { uTime: { value: number }; uGlint: { value: number }; uHeat: { value: number }; uHeatC: { value: THREE.Color } };
  /** Slide the sword out of its scabbard: 0 seated .. 1 clear of it. The scabbard stays put. */
  draw(k: number): void;
  setEnv(t: THREE.Texture | null, k?: number): void;
  dispose(): void;
}
const N3 = /* glsl */ `
float kh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float kn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(kh(i), kh(i + vec2(1, 0)), f.x), mix(kh(i + vec2(0, 1)), kh(i + vec2(1, 1)), f.x), f.y); }
vec3 bumped(vec3 n, float h, float k, vec3 vp){ vec3 sx = dFdx(vp), sy = dFdy(vp), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1); k *= 1. - smoothstep(.0003, .0012, length(sx)); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * n - k * g); }
`;
type Kind = "blade" | "wrap" | "same" | "iron" | "gold" | "cord" | "lacquer" | "tang" | "plain";
function patch(m: THREE.MeshStandardMaterial, kind: Kind, u: Katana["u"]) {
  m.customProgramCacheKey = () => `katana-${kind}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vK; varying vec2 vK1; varying vec3 vO; varying float vAo;\n#if __VERSION__ >= 300\n#endif\nattribute vec2 kuv; attribute vec2 kuv1; attribute float ao;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n vK = kuv; vK1 = kuv1; vO = position; vAo = ao;");
    const col: Record<Kind, string> = {
      blade: /* glsl */ `
 float X = vK.x * 71.2, dE = vK1.x, wob = kn(vec2(X * .42, 1.)) * .55 + kn(vec2(X * 1.25, 7.)) * .3;
 // the temper line: slow swells carrying a run of rounded peaks, straight near the guard, turning back in the point
 float hy = mix(.42, .30 + wob * .62 + .17 * abs(sin(X * 1.32 + kn(vec2(X * .5, 3.)) * 4.)) + .05 * kn(vec2(X * 7., 5.)), smoothstep(.8, 4.5, X));
 hy = mix(hy, .52 + .06 * kn(vec2(X * 5., 2.)), smoothstep(-.02, .12, vK1.y));
 float ha = smoothstep(hy + .035, hy - .11, dE); float nioi = exp(-pow((dE - hy) / .045, 2.)) + .5 * exp(-pow((dE - hy + .1) / .1, 2.)) * kn(vec2(X * 16., dE * 24.));
 float hada = kn(vec2(X * .9 + kn(vec2(X * .6, dE * 3.)) * 2.2, dE * 13.)) * .6 + kn(vec2(X * 2.6, dE * 34. + kn(vec2(X, 2.)) * 3.)) * .4;
 float ridge = smoothstep(.700, .706, vK.y), back = smoothstep(.966, .969, vK.y);
 float yoko = smoothstep(.0, .012, vK1.y) * (1. - ridge);
 vec3 steel = mix(vec3(.50, .515, .54), vec3(.57, .585, .605), hada); steel = mix(steel, vec3(.80, .815, .83), ha * .85); steel += nioi * .16 * (1. - ridge);
 steel = mix(steel, vec3(.40, .415, .44), ridge * (1. - back)); diffuseColor.rgb = steel * mix(1., 1.06, yoko);`,
      wrap: /* glsl */ `
 float ch = abs(vK.y - .5) * 2.; float br = sin((vK.x * 26. + ch * 3.2) * 3.14159) * .5 + .5; br = mix(.5, br, 1. - smoothstep(.3, .9, fwidth(vK.x * 26.))); float ln = sin(vK.y * 3.14159 * 9.) * .5 + .5;
 float hB = br * .7 + ln * .3; diffuseColor.rgb *= (.55 + .6 * hB) * mix(.55, 1., vAo); `,
      same: /* glsl */ `
 vec2 sp = vec2(vK.x * 6.6, vK.y * 54.); sp.x += .5 * mod(floor(sp.y), 2.); vec2 ci = floor(sp), cf = fract(sp); float md = 9.; for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 o = vec2(a, b); vec2 r = o + .5 + vec2(abs(o.y) * .5 * (mod(floor(sp.y), 2.) > .5 ? 1. : -1.) * 0., 0.) + (vec2(kh(ci + o), kh(ci + o + 9.)) - .5) * .36 - cf; md = min(md, dot(r, r)); }
 float hB = sqrt(max(0., 1. - md / .19)); diffuseColor.rgb *= mix(.42, 1.08, smoothstep(.0, .7, hB)) * vAo;`,
      iron: /* glsl */ `
 float hB = kn(vO.yz * 2600.) * .5 + kn(vO.yz * 700.) * .9; float rub = smoothstep(.62, 1., vAo); diffuseColor.rgb *= mix(.55, 1.25, rub) * (.82 + .3 * hB);`,
      gold: /* glsl */ `
 float hB = kn(vec2(vO.x * 9000., (vO.z + vO.y) * 700.)) * .6; diffuseColor.rgb *= mix(.35, 1., vAo) * (.9 + .15 * hB);`,
      cord: /* glsl */ `
 float ch = abs(vK.y - .5) * 2.; float hB = sin((vK.x * 9. + ch * 1.6) * 3.14159) * .5 + .5; diffuseColor.rgb *= (.5 + .7 * hB) * mix(.4, 1., vAo);`,
      lacquer: /* glsl */ `
 float hB = 0.; diffuseColor.rgb *= mix(.4, 1., vAo);`,
      tang: /* glsl */ `
 float hB = kn(vO.xz * vec2(1900., 1400.)) * .7 + step(.5, fract((vO.x + vO.y * .7) * 620.)) * .25; diffuseColor.rgb *= .55 + .7 * kn(vO.xz * 240.) ;`,
      plain: "float hB = 0.; diffuseColor.rgb *= vAo;",
    };
    const bump: Partial<Record<Kind, string>> = { wrap: ".00022", same: ".00026", iron: ".00009", gold: ".00004", cord: ".0003", tang: ".00012" };
    let f = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec2 vK; varying vec2 vK1; varying vec3 vO; varying float vAo; uniform float uTime, uGlint, uHeat; uniform vec3 uHeatC;${N3}`)
      .replace("#include <map_fragment>", col[kind]);
    if (bump[kind]) f = f.replace("#include <normal_fragment_maps>", `normal = bumped(normal, hB, ${bump[kind]}, -vViewPosition);`);
    if (kind === "blade") {
      f = f.replace("#include <normal_fragment_maps>", `normal = bumped(normal, hada * (1. - ridge) + ha * kn(vec2(X * 30., dE * 60.)) * .6, .000016, -vViewPosition);`);
      f = f.replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(mix(.135, .34, ha), .075, ridge * (1. - back)) + hada * .03 * (1. - ha) + nioi * .06;");
      // the light that runs up a blade as it turns
      f = f.replace("#include <emissivemap_fragment>", `float gl = exp(-pow((vK.x - uGlint) / .035, 2.)) ; totalEmissiveRadiance += vec3(1., .98, .94) * gl * (.25 + 2.2 * nioi + 1.2 * ridge * (1. - back)) * step(-.2, uGlint) * step(uGlint, 1.2);
 totalEmissiveRadiance += uHeatC * uHeat * (.12 + 1.6 * exp(-dE * 2.4) + .9 * nioi);`);
    }
    s.fragmentShader = f;
  };
}
let file: Promise<THREE.Group> | null = null;
export async function loadKatana(fin: Finish): Promise<Katana> {
  file ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${import.meta.env.BASE_URL}blade/katana.glb`).then((g) => g.scene);
  const src = await file;
  src.updateMatrixWorld(true);
  const u: Katana["u"] = { uTime: { value: 0 }, uGlint: { value: -9 }, uHeat: { value: 0 }, uHeatC: { value: new THREE.Color(0.25, 0.55, 1.6) } };
  const gold = fin.gold ?? "#c79a4b";
  const std = (kind: Kind, p: THREE.MeshStandardMaterialParameters) => {
    const m = new THREE.MeshStandardMaterial(p);
    patch(m, kind, u);
    m.name = `katana-${kind}`;
    return m;
  };
  const M = {
    blade: std("blade", { metalness: 1, roughness: 0.15 }),
    tang: std("tang", { color: "#4a3a30", metalness: 0.7, roughness: 0.62 }),
    habaki: std("gold", { color: gold, metalness: 1, roughness: 0.27 }),
    seppa: std("gold", { color: "#b98a4e", metalness: 1, roughness: 0.34 }),
    tsuba: std("iron", { color: "#39332f", metalness: 0.82, roughness: 0.46 }),
    fuchi: std("iron", { color: "#26272b", metalness: 0.9, roughness: 0.32 }),
    kashira: std("iron", { color: "#26272b", metalness: 0.9, roughness: 0.32 }),
    menuki: std("gold", { color: "#dcae58", metalness: 1, roughness: 0.24, flatShading: true }),
    mekugi: std("plain", { color: "#8a6a3a", roughness: 0.6 }),
    same: std("same", { color: "#d9cfb8", roughness: 0.42 }),
    ito: std("wrap", { color: fin.wrap, roughness: 0.82 }),
    saya: std("lacquer", { color: fin.saya, roughness: 0.62 - 0.52 * (fin.lacquer ?? 1), metalness: 0 }),
    koiguchi: std("lacquer", { color: "#0d0b0a", roughness: 0.3 }),
    throat: std("plain", { color: "#050403", roughness: 1, side: THREE.DoubleSide }),
    kojiri: std("iron", { color: "#2a2623", metalness: 0.85, roughness: 0.4 }),
    kurikata: std("lacquer", { color: "#0d0b0a", roughness: 0.28 }),
    sageo: std("cord", { color: fin.cord, roughness: 0.9 }),
  } as Record<string, THREE.MeshStandardMaterial>;
  const parts: Katana["parts"] = {}, sword = new THREE.Group(), saya = new THREE.Group(), group = new THREE.Group();
  src.traverse((o) => {
    const me = o as THREE.Mesh;
    if (!me.isMesh) return;
    const name = me.name && !/^mesh/i.test(me.name) ? me.name : me.parent!.name, g0 = me.geometry, g = new THREE.BufferGeometry();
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
    const m = new THREE.Mesh(g, M[name] ?? M[name.replace(/_[ab]$/, "")] ?? M.kashira);
    m.name = name;
    m.castShadow = true;
    parts[name] = m;
    (SAYA.includes(name) ? saya : sword).add(m);
  });
  group.add(sword, saya);
  const mats = [...new Set(Object.values(M))];
  return {
    group, sword, saya, parts, mats, u,
    draw(k) {
      const a = (Math.max(0, k) * (LENGTH + 0.012)) / CURVE;
      // turn about the middle of the blade's curve, which lies above the guard
      sword.position.set(-Math.sin(a) * CURVE, CURVE - Math.cos(a) * CURVE, 0);
      sword.rotation.set(0, 0, -a);
    },
    setEnv(t, k = 1) {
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
