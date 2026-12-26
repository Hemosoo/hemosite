/**
 * Surfaces lit by light baked in Cycles.
 *
 * A baked surface takes its diffuse light from a lightmap (the full bounce
 * solution, in linear HDR, stored as sRGB × a range) and only its reflections
 * from the scene: a probe rendered inside the same room, corrected for the
 * room's walls, or a live mirror of the scene for polished floors. Two things
 * a lightmap can't hold are put back here: fine relief (the light's direction
 * against the normal map, relative to the flat surface) and occlusion of the
 * reflections (dark corners don't shine).
 */
import * as THREE from "three";

/** What a whole place shares: where its light comes from, its probe, its mirror. */
export interface PlaceUniforms {
  /** Up to four lights (world position, weight), only for relief. */
  uKeys: { value: THREE.Vector4[] };
  uProbe: { value: THREE.Vector3 };
  uBoxMin: { value: THREE.Vector3 };
  uBoxMax: { value: THREE.Vector3 };
  /** 1: reflections are corrected for the room's box. */
  uBoxed: { value: number };
  uMirror: { value: THREE.Texture | null };
  uRes: { value: THREE.Vector2 };
  /** The place's lightmap, dimmed or raised as a whole (lights coming up). */
  uLight: { value: number };
  /** A second lightmap's share (another time of day, a spotlight alone…). */
  uMix: { value: number };
  uTime: { value: number };
  /** How much of the scene's live lights a baked surface takes (for lights left out of the bake). */
  uLive: { value: number };
  /** Lettering painted on the walls: a mask, and the matrix from the world to it (projective allowed). */
  uPaint: { value: THREE.Texture | null };
  uPaintM: { value: THREE.Matrix4 };
  uPaintC: { value: THREE.Color };
  uPaintK: { value: number };
  /** What the eye point can see, so paint only lands where a painter standing there would put it. */
  uPaintD: { value: THREE.Texture | null };
  /** Somebody's shadow: his outline seen from a lamp, that view, how dark, and how far off he stands. */
  uSil: { value: THREE.Texture | null };
  uSilM: { value: THREE.Matrix4 };
  uSilK: { value: number };
  uSilD: { value: number };
  /** Standing water where the action needs it: x, z, radius, how much. */
  uPool: { value: THREE.Vector4 };
}
export const placeUniforms = (): PlaceUniforms => ({
  uKeys: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 100, 0, 0)) },
  uProbe: { value: new THREE.Vector3() },
  uBoxMin: { value: new THREE.Vector3(-1, -1, -1) },
  uBoxMax: { value: new THREE.Vector3(1, 1, 1) },
  uBoxed: { value: 0 },
  uMirror: { value: null },
  uRes: { value: new THREE.Vector2(1, 1) },
  uLight: { value: 1 },
  uMix: { value: 0 },
  uTime: { value: 0 },
  uLive: { value: 0 },
  uPaint: { value: null },
  uPaintM: { value: new THREE.Matrix4() },
  uPaintC: { value: new THREE.Color(0.012, 0.012, 0.014) },
  uPaintK: { value: 0.93 },
  uPaintD: { value: null },
  uSil: { value: null },
  uSilM: { value: new THREE.Matrix4() },
  uSilK: { value: 0 },
  uSilD: { value: 0 },
  uPool: { value: new THREE.Vector4(0, 0, 1, 0) },
});

/**
 * One stage of the picture on its own, for taking a frame apart: `?pass=0..6`
 * (wires, colour, bounced light, sun, contact, finished, mask). The plates in
 * the Projects room were captured this way; see art/README.md.
 */
export const only = { pass: null as number | null };
const PASS = ["vec3(1.)", "diffuseColor.rgb", "PASS_LIT", "reflectedLight.directDiffuse / max(diffuseColor.rgb, vec3(.02)) * .62", "vec3(.8)", "", "vec3(6.)"];

export interface SurfaceOpts {
  place: PlaceUniforms;
  baked: boolean;
  /** Mean of the lightmap, for occluding reflections. */
  mean?: number;
  lmRange?: number;
  /** A second lightmap over the same layout. */
  lm2?: THREE.Texture | null;
  lm2Range?: number;
  /** Reads the live mirror instead of the probe (0..1). */
  mirror?: number;
  /** Takes the place's painted lettering. */
  paint?: boolean;
  /** Fine courses cut into it, [length, height] in metres: a model's brickwork. */
  scored?: [number, number];
  /** …and only where the eye point sees it. */
  sighted?: boolean;
  /** Broad, uneven staining, so tiling never shows. */
  macro?: number;
  /** Standing water in the low spots (0..1), for paving after rain. */
  wet?: number;
  /** The texture's own colour, kept (1) or taken out (0) before tinting. */
  sat?: number;
  /** Roughness comes in the normal map's blue. */
  packed?: boolean;
}

const NOISE = /* glsl */ `
float hash3(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;

export function patchSurface(m: THREE.MeshStandardMaterial, o: SurfaceOpts) {
  const own = {
    uMean: { value: o.mean ?? 0.3 },
    uRange: { value: o.lmRange ?? 1 },
    uLm2: { value: o.lm2 ?? null },
    uRange2: { value: o.lm2Range ?? 1 },
    uMirrorK: { value: o.mirror ?? 0 },
    uMacro: { value: o.macro ?? 0 },
    uWet: { value: o.wet ?? 0 },
    uSat: { value: o.sat ?? 1 },
  };
  const key = `s${+o.baked}${+!!o.lm2}${+!!o.mirror}${+!!o.packed}${+!!m.normalMap}${+!!m.map}${+!!o.macro}${+!!o.wet}${+!!o.paint}${+!!o.sighted}${o.scored ? o.scored.join() : ""}`;
  m.customProgramCacheKey = () => key;
  m.userData.uniforms = own;
  if (only.pass === 0) m.wireframe = true;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own, o.place);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vWP; varying vec3 vWN;${o.scored ? " varying vec2 vScore;" : ""}`)
      .replace("#include <fog_vertex>", "#include <fog_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);" + (o.scored ? " vScore = uv;" : ""));
    let f = s.fragmentShader.replace(
      "#include <common>",
      `#include <common>
varying vec3 vWP; varying vec3 vWN;${o.scored ? " varying vec2 vScore;" : ""}
uniform vec4 uKeys[4]; uniform vec3 uProbe, uBoxMin, uBoxMax; uniform float uBoxed, uLight, uMix, uMean, uRange, uRange2, uMirrorK, uMacro, uWet, uLive, uSat;
uniform sampler2D uMirror, uPaint, uPaintD; uniform mat4 uPaintM; uniform vec3 uPaintC; uniform float uPaintK; uniform vec2 uRes; uniform sampler2D uLm2; uniform sampler2D uSil; uniform mat4 uSilM; uniform float uSilK, uSilD; uniform vec4 uPool;
${NOISE}
vec3 boxed(vec3 d, vec3 p){
  if (uBoxed < .5) return d;
  vec3 a = (uBoxMax - p) / d, b = (uBoxMin - p) / d, c = max(a, b);
  float t = min(min(c.x, c.y), c.z);
  return normalize(p + d * max(t, 0.) - uProbe);
}`
    );
    f = f.replace(
      "#include <map_fragment>",
      `#ifdef USE_MAP
 { vec4 tx = texture2D(map, vMapUv); tx.rgb = mix(vec3(dot(tx.rgb, vec3(.2126, .7152, .0722))), tx.rgb, uSat); diffuseColor *= tx; }
#endif
 // map done
 ${o.scored ? `{ vec2 sq = vScore / vec2(${o.scored[0].toFixed(4)}, ${o.scored[1].toFixed(4)}); sq.x += .5 * mod(floor(sq.y), 2.); vec2 sf = fract(sq), sw = fwidth(vScore / vec2(${o.scored[0].toFixed(4)}, ${o.scored[1].toFixed(4)})); float far = 1. - smoothstep(.25, .9, max(sw.x, sw.y)); vec2 sg = vec2(.0022) / vec2(${o.scored[0].toFixed(4)}, ${o.scored[1].toFixed(4)}); vec2 sl = smoothstep(sg - sw, sg + sw, min(sf, 1. - sf)); float cut = min(sl.x, sl.y); diffuseColor.rgb *= mix(1., mix(.5, .9 + .2 * hash3(vec3(floor(sq), 1.)), cut), far) * mix(.93, 1., far); }` : ""}
 ${o.paint ? `{ vec4 dq = uPaintM * vec4(vWP, 1.); vec3 du = dq.xyz / dq.w; if (dq.w > 0. && all(lessThan(abs(du - .5), vec3(.5)))) { float t = texture2D(uPaint, du.xy).r; ${o.sighted ? "t *= step(dq.w, texture2D(uPaintD, du.xy).r + .05);" : ""} diffuseColor.rgb = mix(diffuseColor.rgb, uPaintC * (.7 + .6 * diffuseColor.rgb), t * uPaintK); } }` : ""}`
    );
    if (o.macro)
      f = f.replace(
        " // map done",
        ` // map done
 float mac = vnoise(vWP * .7) * .55 + vnoise(vWP * 2.9 + 7.) * .3 + vnoise(vWP * 11.) * .15;
 diffuseColor.rgb *= 1. + (mac - .5) * uMacro;
 ${o.wet ? "float wet = smoothstep(.5, .66, vnoise(vWP * .55 + 3.) * .62 + vnoise(vWP * 1.9) * .28 + mac * .12) * uWet; wet = max(wet, uPool.w * smoothstep(1., .72, length((vWP.xz - uPool.xy) * vec2(1., .55)) / uPool.z + (vnoise(vWP * 1.3 + 7.) - .5) * .7)); float damp = uWet * .55; diffuseColor.rgb *= mix(1., .5, max(wet, damp));" : ""}`
      );
    if (o.packed)
      f = f
        .replace("#include <roughnessmap_fragment>", `float roughnessFactor = roughness * texture2D(normalMap, vNormalMapUv).b;${o.macro ? "\n roughnessFactor = clamp(roughnessFactor * (1. + (mac - .5) * .5), .04, 1.);" : ""}${o.wet ? "\n roughnessFactor = mix(roughnessFactor * (1. - .45 * damp), .035, wet);" : ""}`)
        .replace(
          "#include <normal_fragment_maps>",
          `vec3 mapN; mapN.xy = (texture2D(normalMap, vNormalMapUv).xy * 2. - 1.); mapN.z = sqrt(max(0., 1. - dot(mapN.xy, mapN.xy)));
 mapN.xy *= normalScale${o.wet ? " * (1. - wet * .94)" : ""}; normal = normalize(tbn * mapN);`
        );
    if (o.baked)
      f = f
        .replace(
          "#include <lights_fragment_begin>",
          `#include <lights_fragment_begin>
 reflectedLight.directDiffuse *= uLive;`
        )
        .replace(
          "#include <lights_fragment_maps>",
          `
 vec3 lmL = texture2D(lightMap, vLightMapUv).rgb * uRange * uLight;
 ${o.lm2 ? "lmL = mix(lmL, texture2D(uLm2, vLightMapUv).rgb * uRange2 * uLight, uMix);" : ""}
 if (uSilK > .001) { vec4 sq = uSilM * vec4(vWP, 1.); vec2 sv = sq.xy / sq.w * .5 + .5; float past = sq.w - uSilD;
   if (past > 0. && min(sv.x, sv.y) > 0. && max(sv.x, sv.y) < 1.) lmL *= 1. - uSilK * textureLod(uSil, sv, clamp(past * .2, 0., 3.4)).r * smoothstep(0., .4, past); }
 float relief = 1.;
 #ifdef USE_NORMALMAP
 { vec3 n0 = normalize(vWN) * (gl_FrontFacing ? 1. : -1.), n1 = inverseTransformDirection(normal, viewMatrix);
   float a = .12, b = .12;
   for (int i = 0; i < 4; i++) { vec3 d = uKeys[i].xyz - vWP; float r2 = dot(d, d); vec3 l = d * inversesqrt(max(r2, 1e-4)); float w = uKeys[i].w / (1. + r2 * .02);
     a += w * max(dot(n1, l), 0.); b += w * max(dot(n0, l), 0.); }
   relief = clamp(a / b, .35, 1.9); }
 #endif
 irradiance += lmL * relief * PI;
 float occ = clamp(dot(lmL, vec3(.3333)) / (uMean * max(uLight, .001)) * 1.4 + .06, 0., 1.15);
 { vec3 V = geometryViewDir, R = reflect(-V, geometryNormal);
   R = normalize(mix(R, geometryNormal, pow(material.roughness, 4.)));
   vec3 Rw = inverseTransformDirection(R, viewMatrix);
   vec3 env = textureCubeUV(envMap, boxed(Rw, vWP), material.roughness).rgb * envMapIntensity * occ;
   ${
     o.mirror
       ? `vec2 sp = gl_FragCoord.xy / uRes; sp.x = 1. - sp.x; vec3 nw = inverseTransformDirection(geometryNormal, viewMatrix);
   sp += nw.xz * .05; float lod = clamp(material.roughness * 7.5, 0., 5.5); vec2 e = exp2(lod) * 1.1 / uRes; vec3 mr = vec3(0.);
   mr += textureLod(uMirror, sp + e * vec2(.6, .2), lod).rgb; mr += textureLod(uMirror, sp + e * vec2(-.2, .7), lod).rgb;
   mr += textureLod(uMirror, sp + e * vec2(-.6, -.3), lod).rgb; mr += textureLod(uMirror, sp + e * vec2(.25, -.65), lod).rgb;
   env = mix(env, mr * .25, uMirrorK);`
       : ""
   }
   radiance += env; }
`
        );
    if (only.pass !== null && PASS[only.pass]) f = f.replace("#include <dithering_fragment>", `#include <dithering_fragment>\n gl_FragColor = vec4(${PASS[only.pass].replace("PASS_LIT", o.baked ? "lmL * .42" : "reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(.02)) * .42")}, 1.);`);
    s.fragmentShader = f;
  };
  return m;
}
