/**
 * The tabletop, loaded. One .glb holds the whole model in nine sets, and each
 * set carries two lightmaps that are added together: what the sky and the
 * sun's bounce give it (tinted through the day), and what its own lamps give
 * it (raised as they come on). The sun itself is live, with real shadows, so
 * it can move. Everything is then seen through the workshop's air.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { loadTexture, tiled, type Manifest, type MatDef } from "../stage/place";

export type SetName = "ground" | "campus" | "city" | "tower" | "works" | "studio" | "theatre" | "gym" | "den";
export const SETS: SetName[] = ["ground", "campus", "city", "tower", "works", "studio", "theatre", "gym", "den"];
const BASE = `${import.meta.env.BASE_URL}stage/`;

export interface SetUniforms {
  /** Its lamps, 0 (off) to 1. */
  uLamp: { value: number };
  /** How much of the day reaches its lightmap. */
  uDayK: { value: number };
  uEnv: { value: number };
  uProbe: { value: THREE.Vector3 };
  uMirrorK: { value: number };
}
/** One of these for the whole world: the hour, the air and the pass being drawn. */
export const sky = {
  uDay: { value: new THREE.Vector3(1, 1, 1) },
  /** 1 where the live sun is allowed in. */
  uLive: { value: 1 },
  /** Metres of this level per metre of the level being drawn. */
  uScale: { value: 1 },
  uGain: { value: 1 },
  uAir: { value: new THREE.Vector3() },
  uAirK: { value: 0.004 },
  uGlow: { value: new THREE.Vector3() },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uTime: { value: 0 },
  uMirror: { value: null as THREE.Texture | null },
  uRes: { value: new THREE.Vector2(1, 1) },
  /** Somebody standing here: six balls that stand in for him, and the light he's in the way of (w: how sharp). */
  uBody: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) },
  uBodyK: { value: 0 },
  uBodyL: { value: new THREE.Vector4(0, 9, 0, 0.5) },
  /** A cut through everything: the plane, and which side of it is being drawn (0: no cut). */
  uCutP: { value: new THREE.Vector4(0, 1, 0, 0) },
  uCutS: { value: 0 },
  uCutK: { value: 0 },
  /** How far along the line the stroke has got: from where, and the radius. The line glows behind it by uCutK. */
  uSeam: { value: new THREE.Vector4() },
};
export type Sky = typeof sky;

/** Goes first in a fragment shader that knows vWP: throws away the half that isn't being drawn, and lights the edge that is. */
export const CUT = /* glsl */ `
uniform vec4 uCutP, uSeam; uniform float uCutS, uCutK;
float cutD(vec3 p){ return dot(vec4(p, 1.), uCutP); }`;
/** Where he keeps the light off things. */
const BODY = /* glsl */ `
uniform vec4 uBody[6]; uniform float uBodyK; uniform vec4 uBodyL;
float bodyShade(vec3 p, vec3 n){
  if (uBodyK <= 0. || distance(p, uBody[0].xyz) > 5.) return 1.;
  float a = 1., k = 1.; vec3 L = uBodyL.xyz - p; float dl = length(L); L /= dl;
  for (int i = 0; i < 6; i++) { vec3 d = uBody[i].xyz - p; float r = uBody[i].w, l = length(d); a *= 1. - .9 * clamp(dot(n, d) / l * .75 + .25, 0., 1.) * min(1., r * r / (l * l));
    float s = dot(d, L); if (s > 0. && s < dl) { float h = length(d - L * s), w = r + s * .05 / uBodyL.w; k = min(k, smoothstep(r * .5 - s * .02, w * 1.25, h)); } }
  return mix(1., a * mix(1., k, uBodyL.w * smoothstep(5., 2.4, distance(p, uBody[0].xyz))), uBodyK);
}`;
const NOISE = /* glsl */ `
float hash3(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
export const AIR = /* glsl */ `
uniform vec3 uAir, uGlow, uSunDir; uniform float uAirK, uScale, uGain;
vec3 air(vec3 c, vec3 toEye){ float d = length(toEye), h = 1. - exp(-pow(d * uScale * uAirK, 1.25));
  float s = pow(max(0., dot(-toEye / max(d, 1e-4), uSunDir)), 7.); return mix(c * uGain, uAir + uGlow * s, h * .92); }`;

interface Opts {
  set: SetUniforms;
  baked: boolean;
  day: THREE.Texture | null;
  dayR: number;
  lamp: THREE.Texture | null;
  lampR: number;
  sat: number;
  macro: number;
  packed: boolean;
  glow: boolean;
  window: boolean;
  water: boolean;
  mirror: boolean;
}
function patch(m: THREE.MeshStandardMaterial, o: Opts) {
  const own = { ...sky, ...o.set, uDayMap: { value: o.day }, uLampMap: { value: o.lamp }, uDayR: { value: o.dayR }, uLampR: { value: o.lampR }, uSat: { value: o.sat }, uMacro: { value: o.macro } };
  const key = `w${[o.baked, !!o.day, !!m.normalMap, !!m.map, !!o.macro, o.packed, o.glow, o.window, o.water, o.mirror].map(Number).join("")}`;
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vWP, vWN; ${o.baked ? "attribute vec2 uv1; varying vec2 vLm;" : ""}`)
      .replace("#include <fog_vertex>", `#include <fog_vertex>
 { vec4 wp = vec4(transformed, 1.); vec3 wn = objectNormal;
 #ifdef USE_INSTANCING
 wp = instanceMatrix * wp; wn = mat3(instanceMatrix) * wn;
 #endif
 vWP = (modelMatrix * wp).xyz; vWN = normalize(mat3(modelMatrix) * wn); } ${o.baked ? "vLm = uv1;" : ""}`);
    let f = s.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vWP, vWN; ${o.baked ? "varying vec2 vLm;" : ""}
uniform vec3 uDay, uProbe; uniform float uLive, uLamp, uDayK, uEnv, uDayR, uLampR, uSat, uMacro, uMirrorK, uTime; uniform sampler2D uDayMap, uLampMap, uMirror; uniform vec2 uRes;
${NOISE}${AIR}${CUT}${o.baked ? BODY : ""}`)
      .replace("void main() {", "void main() {\n if (uCutS != 0. && cutD(vWP) * uCutS < 0.) discard;");
    f = f.replace("#include <map_fragment>", `
#ifdef USE_MAP
 { vec4 tx = texture2D(map, vMapUv); tx.rgb = mix(vec3(dot(tx.rgb, vec3(.2126, .7152, .0722))), tx.rgb, uSat); diffuseColor *= tx; }
#endif
 ${o.macro ? "float mac = vnoise(vWP * .7) * .5 + vnoise(vWP * 3.1 + 7.) * .3 + vnoise(vWP * 12.) * .2; diffuseColor.rgb *= 1. + (mac - .5) * uMacro;" : ""}`);
    if (o.packed)
      f = f
        .replace("#include <roughnessmap_fragment>", `float roughnessFactor = roughness * texture2D(normalMap, vNormalMapUv).b;${o.macro ? " roughnessFactor = clamp(roughnessFactor * (1. + (mac - .5) * .5), .04, 1.);" : ""}`)
        .replace("#include <normal_fragment_maps>", "vec3 mapN; mapN.xy = (texture2D(normalMap, vNormalMapUv).xy * 2. - 1.); mapN.z = sqrt(max(0., 1. - dot(mapN.xy, mapN.xy))); mapN.xy *= normalScale; normal = normalize(tbn * mapN);");
    if (o.water)
      f = f.replace("#include <normal_fragment_maps>", `{ vec2 q = vWP.xz; float t = uTime; vec2 e = vec2(.06, 0.);
 #define WV(p) (vnoise(vec3((p) * vec2(.5, 1.1) + vec2(t * .22, 0.), t * .25)) + .45 * vnoise(vec3((p) * vec2(1.7, 3.1) - vec2(t * .3, 0.), t * .4)))
 float w0 = WV(q); vec3 wn = normalize(vec3(w0 - WV(q + e.xy), .9, w0 - WV(q + e.yx))); normal = normalize((viewMatrix * vec4(wn, 0.)).xyz); }`);
    if (o.glow)
      f = f.replace("#include <emissivemap_fragment>", o.window
        ? `{ float id = hash3(floor(vWP * vec3(.62, .33, .62) + .5)); float on = smoothstep(id * .8, id * .8 + .2, uLamp); on *= mix(.55, 1.15, fract(id * 7.3)) * (1. - .85 * step(.965, fract(id * 31. + floor(uTime * .05 + id * 9.) * .37))); totalEmissiveRadiance *= on; }`
        : "totalEmissiveRadiance *= uLamp;");
    const refl = `vec3 V = geometryViewDir, R = reflect(-V, geometryNormal); R = normalize(mix(R, geometryNormal, pow(material.roughness, 4.)));
   vec3 env = textureCubeUV(envMap, inverseTransformDirection(R, viewMatrix), material.roughness).rgb * envMapIntensity;`;
    if (o.baked)
      f = f
        .replace("#include <lights_fragment_begin>", "#include <lights_fragment_begin>\n reflectedLight.directDiffuse *= uLive; reflectedLight.directSpecular *= uLive;")
        .replace("#include <lights_fragment_maps>", `
 vec3 lmD = ${o.day ? "texture2D(uDayMap, vLm).rgb * uDayR * uDay * uDayK" : "vec3(0.)"}, lmN = texture2D(uLampMap, vLm).rgb * uLampR * uLamp;
 float relief = 1.;
 #ifdef USE_NORMALMAP
 { vec3 n0 = normalize(vWN) * (gl_FrontFacing ? 1. : -1.), n1 = inverseTransformDirection(normal, viewMatrix); vec3 l1 = normalize(vec3(.35, 1., .3)), l2 = normalize(uProbe - vWP);
   relief = clamp((.22 + .6 * max(dot(n1, l1), 0.) + .7 * max(dot(n1, l2), 0.)) / (.22 + .6 * max(dot(n0, l1), 0.) + .7 * max(dot(n0, l2), 0.)), .4, 1.8); }
 #endif
 vec3 lmL = (lmD + lmN) * bodyShade(vWP, normalize(vWN) * (gl_FrontFacing ? 1. : -1.)); irradiance += lmL * relief * PI;
 { ${refl}
   float occ = clamp(dot(lmL, vec3(.3333)) * 2.6, 0., 1.2) * uEnv; env *= occ;
   ${o.mirror ? `if (uMirrorK > 0.) { vec2 sp = gl_FragCoord.xy / uRes; sp.x = 1. - sp.x; vec3 nw = inverseTransformDirection(geometryNormal, viewMatrix); sp += nw.xz * .035; float lod = clamp(material.roughness * 7., 0., 5.); vec2 e = exp2(lod) * 1.1 / uRes; vec3 mr = textureLod(uMirror, sp + e * vec2(.6, .2), lod).rgb + textureLod(uMirror, sp + e * vec2(-.2, .7), lod).rgb + textureLod(uMirror, sp + e * vec2(-.6, -.3), lod).rgb + textureLod(uMirror, sp + e * vec2(.25, -.65), lod).rgb; env = mix(env, mr * .25, uMirrorK); }` : ""}
   radiance += env; }`);
    else
      // moving things: the room's probe stands in for its lightmap
      f = f
        .replace("#include <lights_fragment_begin>", "#include <lights_fragment_begin>\n reflectedLight.directDiffuse *= uLive; reflectedLight.directSpecular *= uLive;")
        .replace("#include <lights_fragment_maps>", `{ vec3 nW = inverseTransformDirection(normal, viewMatrix); iblIrradiance += PI * textureCubeUV(envMap, nW, 1.).rgb * envMapIntensity * uEnv; ${refl} radiance += env * uEnv; }`);
    f = f.replace("#include <fog_fragment>", "if (uCutK > .002) { float sd = abs(cutD(vWP)); if (distance(vWP, uSeam.xyz) < uSeam.w) gl_FragColor.rgb += (vec3(2.6, 3.3, 4.8) * (1. - smoothstep(0., max(.09, fwidth(sd) * 1.6), sd)) + vec3(.06, .2, .9) * exp(-sd * 2.6)) * uCutK * (1. - .92 * pow(abs(dot(normalize(vWN), uCutP.xyz)), 6.)); }\n gl_FragColor.rgb = air(gl_FragColor.rgb, vViewPosition);");
    s.fragmentShader = f;
  };
  return m;
}

export interface Model {
  group: THREE.Group;
  sets: Record<SetName, { root: THREE.Object3D; u: SetUniforms; env: THREE.Texture }>;
  parts: Record<string, THREE.Object3D>;
  info: Manifest & { desks: [number, number][]; rolls: [number, number, number][]; track: [number, number][] };
  /** A material for something small that sits on a set and takes its light from the baked map there (give it `uv1`). */
  onto(set: SetName, d: Partial<MatDef>): THREE.MeshStandardMaterial;
  /** A material for something that moves, lit by a set's probe, lamps and the sun. */
  live(set: SetName, d: Partial<MatDef>, o?: { window?: boolean }): THREE.MeshStandardMaterial;
  /** A material for somebody who walks from set to set: give it their own uniforms, and change its envMap as they go. */
  actor(u: SetUniforms): THREE.MeshStandardMaterial;
  tex(name: string): Promise<THREE.Texture>;
  dispose(): void;
}

export async function loadModel(gl: THREE.WebGLRenderer, o: { lamp: number; day: number }, progress: (f: number) => void): Promise<Model> {
  const info = (await fetch(`${BASE}world.json`).then((r) => r.json())) as Model["info"];
  let done = 0;
  const names = [...new Set(Object.values(info.mats).flatMap((m) => (m.tex ? [m.tex] : [])))];
  const withN = new Set(Object.values(info.mats).flatMap((m) => (m.tex && (m.ntex || m.rtex) ? [m.tex] : [])));
  const total = SETS.length * 3 + names.length + withN.size + 5;
  const step = <T,>(p: Promise<T>, w = 1) => p.then((x) => ((done += w), progress(Math.min(1, done / total)), x));
  const lm2 = info.lm2 as Record<string, number>, probes = info.probes as Record<string, number[]>;
  const map = (file: string, max: number) => step(loadTexture(file, true, { max, repeat: false }));
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [glb, days, lamps, envs, tc, tn] = await Promise.all([
    step(loader.loadAsync(`${BASE}world.glb`), 5),
    Promise.all(SETS.map((s) => (info.lm[s] ? map(`world_${s}.webp`, o.day) : null))),
    Promise.all(SETS.map((s) => map(`world_${s}_l.webp`, o.lamp))),
    Promise.all(SETS.map((s) => step(new HDRLoader().loadAsync(`${BASE}world_${s}_env.hdr`)))),
    Promise.all(names.map((n) => step(loadTexture(`tex/${n}_c.webp`, true)))),
    Promise.all([...withN].map((n) => step(loadTexture(`tex/${n}_n.webp`, false)))),
  ]);
  const colour = new Map(names.map((n, i) => [n, tc[i]])), normal = new Map([...withN].map((n, i) => [n, tn[i]]));
  const pm = new THREE.PMREMGenerator(gl);
  const sets = {} as Model["sets"];
  SETS.forEach((s, i) => {
    const h = envs[i];
    h.mapping = THREE.EquirectangularReflectionMapping;
    const p = probes[s];
    sets[s] = {
      root: null as unknown as THREE.Object3D,
      env: pm.fromEquirectangular(h).texture,
      u: { uLamp: { value: 1 }, uDayK: { value: 1 }, uEnv: { value: 1 }, uProbe: { value: new THREE.Vector3(p[0], p[2], -p[1]) }, uMirrorK: { value: 0 } },
    };
    h.dispose();
  });
  pm.dispose();

  const made: THREE.Material[] = [];
  const make = (d: MatDef, name: string, i: number, baked: boolean, win = false) => {
    const s = SETS[i], P: THREE.MeshStandardMaterialParameters = {
      color: new THREE.Color().setRGB(...d.color), roughness: d.rough ?? 1, metalness: d.metal ?? 0, envMap: sets[s].env, side: d.two ? THREE.DoubleSide : THREE.FrontSide,
    };
    if (d.tex) {
      P.map = tiled(colour.get(d.tex)!, d);
      const t = normal.get(d.tex);
      if (t) {
        P.normalMap = tiled(t, d);
        P.normalScale = new THREE.Vector2(d.nor ?? 1, -(d.nor ?? 1));
      }
    }
    if (d.emit) P.emissive = new THREE.Color().setRGB(...d.emit);
    if (d.alpha !== undefined && d.alpha < 1) Object.assign(P, { transparent: true, opacity: d.alpha, depthWrite: false });
    // window glass only reflects; lamps near a pane shouldn't turn it to fog
    if (name === "glass") (P.color as THREE.Color).multiplyScalar(0.05);
    const m = new THREE.MeshStandardMaterial(P);
    m.name = name;
    made.push(m);
    return patch(m, {
      set: sets[s].u, baked, day: baked ? days[i] : null, dayR: info.lm[s] || 1, lamp: baked ? lamps[i] : null, lampR: lm2[s] ?? 1, sat: d.sat ?? 1,
      macro: d.tex && baked ? 0.28 : 0, packed: !!P.normalMap, glow: !!d.emit, window: win, water: name === "water", mirror: baked && (s === "gym" || s === "theatre") && (name === "board" || name === "navy" || name === "white"),
    });
  };
  const cache = new Map<string, THREE.Material>(), group = new THREE.Group(), parts: Model["parts"] = {};
  const root = glb.scene;
  root.updateMatrixWorld(true);
  root.traverse((x) => {
    const me = x as THREE.Mesh;
    if (!me.isMesh) return;
    let h: THREE.Object3D | null = x, i = -1;
    while (h && h !== root && i < 0) {
      i = SETS.findIndex((s) => h!.name === `lm_${s}`);
      if (i < 0) h = h.parent;
    }
    const n = (me.material as THREE.Material).name.replace(/^x_/, ""), baked = i >= 0, k = `${n}:${i}`;
    if (!cache.has(k)) cache.set(k, make(info.mats[n], n, baked ? i : n.startsWith("ball") ? SETS.indexOf("gym") : 0, baked, n === "lit" && (i === 1 || i === 2 || i === 3)));
    me.material = cache.get(k)!;
    me.receiveShadow = true;
    if (baked) me.castShadow = !["ground", "den"].includes(SETS[i]) && !(me.material as THREE.Material).transparent;
  });
  for (const c of [...root.children]) {
    const i = SETS.findIndex((s) => c.name === `lm_${s}`);
    if (i >= 0) sets[SETS[i]].root = c;
    else {
      settle(c);
      parts[c.name] = c;
    }
    group.add(c);
  }
  return {
    group, sets, parts, info,
    live: (s, d, q) => make({ color: [1, 1, 1], ...d } as MatDef, "live", SETS.indexOf(s), false, !!q?.window),
    onto: (s, d) => make({ color: [1, 1, 1], ...d } as MatDef, "onto", SETS.indexOf(s), true),
    actor: (u) => {
      const m = new THREE.MeshStandardMaterial({ envMap: sets.ground.env });
      made.push(m);
      return patch(m, { set: u, baked: false, day: null, dayR: 1, lamp: null, lampR: 1, sat: 1, macro: 0, packed: false, glow: false, window: false, water: false, mirror: false });
    },
    tex: (n) => loadTexture(`tex/${n}_c.webp`, true, { max: 2048 }),
    dispose() {
      group.traverse((x) => (x as THREE.Mesh).geometry?.dispose());
      made.forEach((m) => m.dispose());
      SETS.forEach((s) => sets[s].env.dispose());
    },
  };
}
/** Compression re-centres a moving part and hides the offset in its nodes; put it back in the geometry. */
function settle(part: THREE.Object3D) {
  part.updateMatrixWorld(true);
  const v = new THREE.Vector3(), done = new Set<unknown>();
  part.traverse((x) => {
    const g = (x as THREE.Mesh).geometry, a = g?.attributes.position;
    if (!a || done.has(a)) return;
    const to = new THREE.BufferAttribute(new Float32Array(a.count * 3), 3);
    for (let i = 0; i < a.count; i++) to.setXYZ(i, ...v.fromBufferAttribute(a, i).applyMatrix4(x.matrixWorld).toArray());
    done.add(to);
    g.setAttribute("position", to);
    g.computeBoundingSphere();
    g.computeBoundingBox();
  });
  part.traverse((x) => (x.position.set(0, 0, 0), x.quaternion.identity(), x.scale.set(1, 1, 1), x.updateMatrix()));
}
