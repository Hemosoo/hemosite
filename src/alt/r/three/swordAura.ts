/**
 * The sword's aura: its spirit showing. Flames in the stop's two colours lick
 * off the blade (and, fainter, the grip), rising the way fire does whichever
 * way the sword is turned, and thin arcs of lightning jump along the steel.
 *
 * Both are drawn in a sheet that runs the length of the sword and always
 * turns its face to the lens, so the aura is an outline from every angle. It
 * is a child of the sword's group: it shares its pose and its scale.
 */
import * as THREE from "three";
import { NOISE } from "./fx";
import { BLADE_START, curveAt, POMMEL, TIP } from "./katana";

const f = (x: number) => x.toFixed(4);

/** Sword space: x along the sword, y out from it (toward uSide), to a point facing the lens. */
const SHEET = /* glsl */ `
uniform vec3 uCam;
uniform vec3 uUp;
float centre(float x) {
  float s = clamp((x - ${f(BLADE_START)}) / ${f(TIP - BLADE_START)}, 0.0, 1.0);
  return ${f(curveAt(1))} * s * s;
}
vec3 sideDir() {
  // Across the sword as the lens sees it. Looking straight down its length, any side will do.
  vec3 c = cross(vec3(1.0, 0.0, 0.0), uCam - vec3(${f(TIP / 2)}, 0.0, 0.0));
  float l = length(c);
  return l > 1e-3 ? c / l : vec3(0.0, 1.0, 0.0);
}
vec3 onSheet(vec2 p, vec3 side) {
  return vec3(p.x, centre(p.x), 0.0) + side * p.y;
}`;

/** Half the flame sheet's width, and how far it runs past each end. */
const HALF = 0.62;
const PAD = 0.5;

const FLAME_VERT = /* glsl */ `
${SHEET}
varying vec2 vP;
varying vec2 vUp;
void main() {
  vP = position.xy;
  vec3 side = sideDir();
  vUp = vec2(uUp.x, dot(uUp, side));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(onSheet(position.xy, side), 1.0);
}`;

const FLAME_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPower;
uniform vec3 uA;
uniform vec3 uB;
varying vec2 vP;
varying vec2 vUp;
${NOISE}
void main() {
  // Distance from the sword, tip and pommel included.
  float ax = clamp(vP.x, ${f(-POMMEL)}, ${f(TIP)});
  vec2 off = vP - vec2(ax, 0.0);
  float d = length(off);
  // Fire climbs: it reaches further on the side that is up.
  float climb = dot(off / max(d, 1e-3), vUp);
  float onBlade = mix(0.42, 1.0, smoothstep(${f(BLADE_START - 0.2)}, ${f(BLADE_START + 0.35)}, vP.x));
  float reach = (0.2 + 0.13 * climb) * onBlade * (0.75 + 0.35 * uPower);
  // Two scales of noise, both carried upward and a little toward the tip.
  vec2 flow = vUp * 0.9 + vec2(0.35, 0.0);
  float big = fbm((vP - flow * uTime * 0.7) * vec2(2.6, 3.4));
  float lick = fbm((vP - flow * uTime * 1.25) * vec2(7.0, 6.0) + 17.0);
  float h = d / max(reach, 1e-3) - (big - 0.47) * 2.4 - (lick - 0.47) * 1.5;
  // Drawn, not airbrushed: a soft body with a brighter, harder-edged inner flame.
  float body = 1.0 - smoothstep(0.25, 1.35, h);
  float inner = 1.0 - smoothstep(0.28, 0.5, h);
  float skin = exp(-d * d / 0.0022) * onBlade;
  float edge = 1.0 - smoothstep(${f(HALF * 0.62)}, ${f(HALF * 0.98)}, abs(vP.y));
  float ends = smoothstep(${f(-POMMEL - PAD)}, ${f(-POMMEL)}, vP.x) * (1.0 - smoothstep(${f(TIP + PAD * 0.6)}, ${f(TIP + PAD)}, vP.x));
  vec3 col = uB * body * body * 0.42 + uA * inner * 0.5 + mix(uA, vec3(1.0), 0.35) * skin * 0.7;
  gl_FragColor = vec4(col * edge * ends * uPower, 1.0);
}`;

const BOLTS = 9;
const SEGS = 18;

const BOLT_VERT = /* glsl */ `
${SHEET}
attribute vec3 aBolt; // which bolt, how far along it, which edge
uniform float uTime;
uniform float uPower;
varying float vLife;
varying float vEdge;
float h1(float n) { return fract(sin(n * 127.1 + 11.7) * 43758.5453); }
// Where the bolt is, t of the way along: off the steel, out, and (mostly) back to it.
vec2 path(float t, float seed) {
  float len = 0.45 + 0.75 * h1(seed + 1.0);
  float x0 = mix(${f(BLADE_START - 0.15)}, ${f(TIP - 0.35)}, h1(seed + 2.0));
  float sgn = h1(seed + 3.0) < 0.5 ? -1.0 : 1.0;
  float tall = 0.1 + 0.2 * h1(seed + 4.0);
  float out1 = h1(seed + 5.0) < 0.35 ? t * 1.3 : sin(3.14159 * t);
  float k = t * 8.0;
  float i = floor(k);
  float j = mix(h1(seed + 10.0 + i), h1(seed + 11.0 + i), k - i) - 0.5;
  float jx = mix(h1(seed + 30.0 + i), h1(seed + 31.0 + i), k - i) - 0.5;
  float free = smoothstep(0.0, 0.12, t);
  return vec2(min(x0 + len * t, ${f(TIP + 0.12)}) + jx * 0.09 * free, sgn * (tall * out1 + j * 0.17 * free));
}
void main() {
  // Each bolt strikes anew several times a second, on its own beat.
  float beat = uTime * (5.0 + 3.0 * h1(aBolt.x)) + aBolt.x * 0.37;
  float seed = mod(floor(beat), 512.0) * 7.0 + aBolt.x * 91.0;
  float live = step(h1(seed), 0.22 + 0.42 * uPower);
  vLife = live * (1.0 - smoothstep(0.35, 1.0, fract(beat)));
  vEdge = aBolt.z;
  vec2 p = path(aBolt.y, seed);
  vec2 q = path(aBolt.y + 0.03, seed);
  vec2 r = path(max(aBolt.y - 0.03, 0.0), seed);
  vec2 dir = normalize(q - r + vec2(1e-5, 0.0));
  float thick = 0.011 * (1.0 - 0.75 * aBolt.y) * (0.6 + 0.6 * h1(seed + 6.0)) * step(0.02, vLife);
  p += vec2(-dir.y, dir.x) * aBolt.z * thick;
  vec3 side = sideDir();
  vec3 at = onSheet(p, side);
  // A touch in front of the steel, so it crackles across the blade too.
  at += normalize(uCam - at) * 0.07;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
}`;

const BOLT_FRAG = /* glsl */ `
uniform vec3 uA;
uniform float uPower;
varying float vLife;
varying float vEdge;
void main() {
  if (vLife < 0.02) discard;
  float core = 1.0 - abs(vEdge);
  vec3 col = mix(uA, vec3(1.0), 0.25 + 0.6 * core);
  gl_FragColor = vec4(col * vLife * (1.1 + 1.3 * uPower), 1.0);
}`;

export function makeSwordAura() {
  const group = new THREE.Group();
  const shared = {
    uTime: { value: 0 },
    uPower: { value: 0 },
    uCam: { value: new THREE.Vector3(0, 0, 1) },
    uUp: { value: new THREE.Vector3(0, 1, 0) },
    uA: { value: new THREE.Color() },
    uB: { value: new THREE.Color() },
  };
  const opts = { uniforms: shared, transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false } as const;

  const len = TIP + POMMEL + PAD * 2;
  const sheetGeo = new THREE.PlaneGeometry(len, HALF * 2, 40, 2);
  sheetGeo.translate(len / 2 - POMMEL - PAD, 0, 0);
  const flameMat = new THREE.ShaderMaterial({ ...opts, vertexShader: FLAME_VERT, fragmentShader: FLAME_FRAG, depthWrite: false });
  const flame = new THREE.Mesh(sheetGeo, flameMat);

  const bolt: number[] = [];
  const idx: number[] = [];
  for (let b = 0; b < BOLTS; b++)
    for (let i = 0; i <= SEGS; i++) {
      const a = bolt.length / 3;
      bolt.push(b, i / SEGS, 1, b, i / SEGS, -1);
      if (i < SEGS) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  const boltGeo = new THREE.BufferGeometry();
  boltGeo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(bolt.length), 3));
  boltGeo.setAttribute("aBolt", new THREE.Float32BufferAttribute(bolt, 3));
  boltGeo.setIndex(idx);
  // Bolts write depth, so the lens blur keeps them as sharp as the blade.
  const boltMat = new THREE.ShaderMaterial({ ...opts, vertexShader: BOLT_VERT, fragmentShader: BOLT_FRAG, depthWrite: true });
  const bolts = new THREE.Mesh(boltGeo, boltMat);

  flame.frustumCulled = bolts.frustumCulled = false;
  flame.renderOrder = 6;
  bolts.renderOrder = 7;
  group.add(flame, bolts);
  const inv = new THREE.Matrix4();
  return {
    group,
    /** After the sword is posed. `power`: 0 out, about 0.7 at rest, 1 in flight, more on a strike. */
    update(time: number, camera: THREE.Camera, a: THREE.Color, b: THREE.Color, power: number) {
      group.visible = power > 0.01;
      if (!group.visible) return;
      group.updateWorldMatrix(true, false);
      inv.copy(group.matrixWorld).invert();
      shared.uCam.value.copy(camera.position).applyMatrix4(inv);
      shared.uUp.value.set(0, 1, 0).transformDirection(inv);
      shared.uTime.value = time;
      shared.uPower.value = power;
      shared.uA.value.copy(a);
      shared.uB.value.copy(b);
    },
    dispose() {
      sheetGeo.dispose();
      boltGeo.dispose();
      flameMat.dispose();
      boltMat.dispose();
    },
  };
}
