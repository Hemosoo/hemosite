/**
 * The picture you arrive at: a stage print two storeys tall, hung from the
 * beams. A sword comes through it from behind and draws a cut from one edge
 * to the other. Paper keeps a roll in it, so each half lifts away from the
 * new edge as the blade passes; the lower one is left hanging by a corner.
 *
 * Both halves are one drawing in the vertex shader: before the cut they meet
 * exactly, and there is no seam to see.
 */
import * as THREE from "three";
import { at } from "../stage/screens";
import { loadTexture, type Place } from "../stage/place";
import { also } from "./gold";

const W = 3.95, H = 5.53;
/** Lower left corner, in the room's metres. */
const CORNER = [-0.95 - W / 2, -4.3, 0.72] as const;
/** The cut, as heights at the left and right edges: under the face, down across the shirt. */
const Y0 = H * (1 - 236 / 630), Y1 = H * (1 - 468 / 630);
/** How long the blade takes to cross it. */
export const CROSS = 0.24;

const SHEET = /* glsl */ `
uniform float uT, uTop, uTime3, uGust; attribute vec2 aAt; varying vec2 vPic; varying float vEdge;
vec3 sheet(vec2 a){ float x = a.x * ${W.toFixed(3)}, cy = mix(${Y0.toFixed(4)}, ${Y1.toFixed(4)}, a.x), far = uTop > .5 ? ${H.toFixed(3)} : 0.; float y = mix(cy, far, pow(a.y, 1.7));
  vec2 A = vec2(0., ${Y0.toFixed(4)}), D = vec2(${W.toFixed(3)}, ${(Y1 - Y0).toFixed(4)}); float L = length(D); vec2 d = D / L, n = vec2(-d.y, d.x), p = vec2(x, y); float s = abs(dot(p - A, n)), al = dot(p - A, d) / L;
  // it opens where the blade has been
  float t = uT - clamp(al, 0., 1.) * ${CROSS.toFixed(3)}, k = t > 0. ? 1. - exp(-4.6 * t) * cos(8. * t) : 0.; k += t > 0. ? uGust * .35 * sin(uTime3 * 5. + al * 4. + uTop) + .05 * sin(uTime3 * .8 + al * 3. + uTop * 2.) : 0.;
  float R = mix(.46, .34, uTop) + .16 * sin(al * 5. + uTop), reach = k * mix(.30 + .55 * al, .22 + .25 * al, uTop), q = max(0., reach - s), g = q / R; float off = R * (1. - cos(g)), back = q - R * sin(g);
  float low = (${H.toFixed(3)} - y) / ${H.toFixed(3)}; float z = off * mix(1., .85, uTop) + .05 * sin(p.x * 1.6 + p.y * .7 + uTime3 * .55) * (.25 + low) + .02 * sin(p.y * 3.1 - uTime3 * .9) * low + uGust * .22 * low * sin(p.x * 1.4 - p.y * 1.1 + uTime3 * 4.);
  return vec3(p - n * (uTop > .5 ? -1. : 1.) * back, z); }
`;
export interface Print {
  group: THREE.Group;
  /** The ends of the cut, and any point along it, in the room. */
  a: THREE.Vector3;
  b: THREE.Vector3;
  /** `t`: seconds since the blade came through; below zero it's whole. `up`: how far it's been hoisted out of the way. */
  at(t: number, up: number, gust: number, time: number): void;
}
export async function print(place: Place): Promise<Print> {
  const pic = await loadTexture("print.webp", true, { max: 2150, repeat: false }), group = new THREE.Group(), shared = { uT: { value: -9 }, uTime3: { value: 0 }, uGust: { value: 0 }, uPic: { value: pic }, uLit: { value: 0.62 } };
  group.position.copy(at(CORNER as unknown as [number, number, number]));
  const half = (top: number) => {
    const NX = 72, NV = 52, P = new Float32Array((NX + 1) * (NV + 1) * 2), ix: number[] = [];
    for (let j = 0, v = 0; j <= NV; j++)
      for (let i = 0; i <= NX; i++, v++) {
        P.set([i / NX, j / NV], v * 2);
        if (i < NX && j < NV) {
          const q = [v, v + 1, v + NX + 2, v + NX + 1];
          ix.push(...(top ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]]));
        }
      }
    const g = new THREE.BufferGeometry(), n = P.length / 2, N = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) N[i * 3 + 2] = 1;
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(N, 3));
    g.setAttribute("aAt", new THREE.BufferAttribute(P, 2));
    g.setIndex(ix);
    const own = { ...shared, uTop: { value: top } }, m = place.live({ color: [1, 1, 1], rough: 0.6, two: true });
    also(m as Parameters<typeof also>[0], "print", (s) => {
      Object.assign(s.uniforms, own);
      s.vertexShader = s.vertexShader
        .replace("#include <common>", `#include <common>\n${SHEET}`)
        .replace("#include <beginnormal_vertex>", `vec3 s0 = sheet(aAt), objectNormal = normalize(cross(sheet(aAt + vec2(.004, 0.)) - s0, sheet(aAt + vec2(0., aAt.y > .99 ? -.004 : .004)) - s0) + 1e-9); if (aAt.y > .99) objectNormal = -objectNormal; ${top ? "" : "objectNormal = -objectNormal;"} vPic = vec2(aAt.x, mix(mix(${(Y0 / H).toFixed(5)}, ${(Y1 / H).toFixed(5)}, aAt.x), uTop, pow(aAt.y, 1.7))); vEdge = aAt.y;`)
        .replace("#include <begin_vertex>", "vec3 transformed = s0;");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vPic; varying float vEdge; uniform sampler2D uPic; uniform float uLit, uT;")
        .replace("#include <color_fragment>", "#include <color_fragment>\n vec3 ink = texture2D(uPic, vec2(vPic.x, 1. - vPic.y)).rgb; float torn = uT > 0. ? 1. - smoothstep(.022, .034, vEdge) : 0.; diffuseColor.rgb = gl_FrontFacing ? mix(ink, vec3(.86, .83, .77), torn) : vec3(.80, .77, .71);")
        .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n reflectedLight.directSpecular *= .12; reflectedLight.indirectSpecular *= .2;")
        // stage light stays in the picture whatever the room does
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += gl_FrontFacing ? ink * uLit : vec3(.05);");
    });
    const o = new THREE.Mesh(g, m), depth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
    depth.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, own);
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${SHEET}`).replace("#include <begin_vertex>", "vec3 transformed = sheet(aAt);");
    };
    o.customDepthMaterial = depth;
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
    o.matrixAutoUpdate = false;
    group.add(o);
    return o;
  };
  half(1);
  const low = half(0), black = place.live({ color: [0.012, 0.012, 0.014], rough: 0.5 }), steel = place.live({ color: [0.4, 0.4, 0.42], rough: 0.35, metal: 1 }), bar = new THREE.Mesh(new THREE.BoxGeometry(W + 0.16, 0.07, 0.05).translate(W / 2, H + 0.02, 0), black);
  bar.castShadow = true;
  group.add(bar);
  for (const s of [-1, 1]) group.add(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 14, 6).translate(W / 2 + s * 1.6, H + 7, 0), steel));
  const base = group.position.clone(), M = new THREE.Matrix4(), R = new THREE.Matrix4(), E = new THREE.Euler();
  const edge = (x: number) => new THREE.Vector3(x * W, Y0 + (Y1 - Y0) * x, 0).add(base);
  return {
    group, a: edge(0), b: edge(1),
    at(t, up, gust, time) {
      shared.uT.value = t;
      shared.uTime3.value = time;
      shared.uGust.value = gust;
      group.visible = up < 9;
      group.position.copy(base).setY(base.y + up);
      group.rotation.z = up ? Math.sin(up * 0.9) * 0.02 : 0;
      // let go along its top, it swings down from the one corner that still has hold
      const d = t - CROSS * 0.85, k = d > 0 ? 1 - Math.exp(-1.9 * d) * Math.cos(4.4 * d) : 0, z = -((10.5 * Math.PI) / 180) * k + (d > 0 ? 0.008 * Math.sin(time * 0.7) + gust * 0.05 * Math.sin(time * 4) : 0), x = -((3 * Math.PI) / 180) * k + (d > 0 ? 0.012 * Math.sin(time * 0.9 + 1) : 0);
      low.matrix.makeTranslation(-0.05 * k, Y0 - 0.1 * k, 0.04 * k).multiply(R.makeRotationFromEuler(E.set(x, 0, z, "ZXY"))).multiply(M.makeTranslation(0, -Y0, 0));
      low.matrixWorldNeedsUpdate = true;
    },
  };
}
