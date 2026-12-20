/**
 * Projects: the site, compiling. Around the Projects station the world is
 * drawn as raw construction until the sword reaches it: a rendering front
 * travels with the blade, and behind it the world passes through the render
 * pipeline's stages, each a band a little behind the last:
 *
 *   ahead of the front   wireframe: luminous lines on a near-black ground
 *   just behind it       flat albedo: the surface colour, unlit
 *   further behind       normals: the surface's facing, as colour
 *   then                 the final, lit and graded frame
 *
 * One set of uniforms drives every material that takes part (the bamboo,
 * its leaves, the ground), injected after the material's own shading, so the
 * final band is exactly the frame the rest of the site draws.
 */
import * as THREE from "three";

export const COMPILE = {
  /** Where the front is, as distance along the path's direction from the station (world units). */
  uCmpFront: { value: -999 },
  /** The station, and the path's direction there (unit). */
  uCmpS: { value: new THREE.Vector3() },
  uCmpT: { value: new THREE.Vector3(0, 0, -1) },
  /** 0: nothing changes anywhere (every other chapter). */
  uCmpOn: { value: 0 },
  uCmpTime: { value: 0 },
};

const PARS = /* glsl */ `
uniform float uCmpFront;
uniform vec3 uCmpS;
uniform vec3 uCmpT;
uniform float uCmpOn;
uniform float uCmpTime;
varying vec3 vCW;
`;

/**
 * The staging, appended after the material's own output. `lineExpr` gives
 * the wireframe's coverage (0..1) for this material: its mesh's own grid
 * through its UVs, or a world grid on the ground.
 */
const stageFrag = (lineExpr: string) => /* glsl */ `
if (uCmpOn > 0.5) {
  vec3 rel = vCW - uCmpS;
  float along = dot(rel, uCmpT);
  float lat = length(rel - uCmpT * along);
  float zone = smoothstep(-27.0, -19.0, along) * (1.0 - smoothstep(10.0, 18.0, along)) * (1.0 - smoothstep(20.0, 30.0, lat));
  if (zone > 0.001) {
    float b = uCmpFront - along;
    float line = clamp(${lineExpr}, 0.0, 1.0);
    // A slow scan up the wires, so the raw world reads as live, not dead.
    float scan = 0.65 + 0.35 * sin(vCW.y * 1.7 - uCmpTime * 2.4 + along * 0.15);
    vec3 wire = vec3(0.012, 0.022, 0.04) + vec3(0.22, 0.78, 1.0) * line * 1.35 * scan;
    // Unlit colour would glare against the moonlit grove: held down to its level.
    vec3 albedo = diffuseColor.rgb * 0.42;
    // The normals, half desaturated toward the chapter's cyan, so the pass reads without shouting.
    vec3 nrm = normalize(normal) * 0.5 + 0.5;
    nrm = mix(nrm, vec3(0.3, 0.72, 1.0) * dot(nrm, vec3(0.333)), 0.5);
    vec3 fin = gl_FragColor.rgb;
    float s1 = smoothstep(0.0, 0.4, b);
    float s2 = smoothstep(2.6, 3.1, b);
    float s3 = smoothstep(5.6, 6.4, b);
    vec3 c = mix(wire, albedo, s1);
    c = mix(c, nrm * 0.42 + albedo * 0.12, s2);
    #ifdef USE_FOG
      float cf = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
      c = mix(c, fogColor, cf * 0.75);
    #endif
    c = mix(c, fin, s3);
    // The front itself: a thin sheet of light, the edge where the world renders.
    float front = exp(-abs(b) * 5.0) * (1.0 - s3 * 0.6);
    c += vec3(0.5, 0.88, 1.0) * front * (1.2 + 1.6 * line);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, c, zone);
  }
}
`;

/**
 * Add the staging to a material's shader. `worldPos` is a GLSL expression
 * for the vertex's world position available just after project_vertex (the
 * bamboo's wind already computes it; the ground uses its model matrix).
 */
export function injectCompile(sh: THREE.WebGLProgramParametersWithUniforms, opts: { worldPos: string; line: string; vertexAt?: string }) {
  Object.assign(sh.uniforms, COMPILE);
  sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vCW;`);
  const at = opts.vertexAt ?? "#include <fog_vertex>";
  sh.vertexShader = sh.vertexShader.replace(at, `${at}\nvCW = ${opts.worldPos};`);
  sh.fragmentShader = sh.fragmentShader
    .replace("#include <common>", `#include <common>\n${PARS}`)
    .replace("#include <dithering_fragment>", `#include <dithering_fragment>\n${stageFrag(opts.line)}`);
}

/** Wireframe coverage from a mesh's UV grid (its segments), anti-aliased. */
export const uvGrid = (sx: number, sy: number) =>
  `(1.0 - min(abs(fract(vMapUv.x * ${sx.toFixed(1)} - 0.5) - 0.5) / max(fwidth(vMapUv.x * ${sx.toFixed(1)}), 1e-4), abs(fract(vMapUv.y * ${sy.toFixed(1)} - 0.5) - 0.5) / max(fwidth(vMapUv.y * ${sy.toFixed(1)}), 1e-4)) * 0.8)`;

/** Wireframe coverage from a world grid on the ground: fine lines, with every fifth stronger. */
export const worldGrid = `(max(1.0 - min(abs(fract(vCW.x - 0.5) - 0.5) / max(fwidth(vCW.x), 1e-4), abs(fract(vCW.z - 0.5) - 0.5) / max(fwidth(vCW.z), 1e-4)), 0.0) * 0.55 + max(1.0 - min(abs(fract(vCW.x * 0.2 - 0.5) - 0.5) / max(fwidth(vCW.x * 0.2), 1e-4), abs(fract(vCW.z * 0.2 - 0.5) - 0.5) / max(fwidth(vCW.z * 0.2), 1e-4)), 0.0))`;
