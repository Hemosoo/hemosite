/**
 * When the edge lands, the film becomes a woodblock print: a handful of flat
 * inks with the grain of the block in them, a black key line cut from the
 * scene's own depth and laid a hair out of register, the sky wiped darker
 * towards the top. A few drawings of it, then the ink soaks away again.
 */
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

export interface PrintState {
  /** 0 film .. 1 print. */
  k: number;
  /** The first drawing: only the key block, white out of black. */
  key: number;
  /** Speed lines cut towards c. */
  lines: number;
  c: THREE.Vector2;
  /** Bars top and bottom, share of the height. */
  bars: number;
  /** Zoom smear about c. */
  smear: number;
  shake: THREE.Vector2;
  seed: number;
}
export const newPrint = (): PrintState => ({ k: 0, key: 0, lines: 0, c: new THREE.Vector2(0.5, 0.5), bars: 0, smear: 0, shake: new THREE.Vector2(), seed: 1 });
export const printOn = (s: PrintState) => s.k > 0.002 || s.lines > 0.002 || s.bars > 0.0005 || s.smear > 0.0005 || s.shake.lengthSq() > 1e-9;

const FRAG = /* glsl */ `
varying vec2 vUv; uniform sampler2D tC, tD; uniform vec2 px, uC, uShake; uniform float near, far, asp, k, keyK, lines, bars, smear, seed;
float z(vec2 u){ float d = texture2D(tD, u).x; return near * far / (far - d * (far - near)); }
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h(vec2(i, seed)), h(vec2(i + 1., seed)), f); }
vec3 look(vec2 u){ if (smear < .0005) return texture2D(tC, u).rgb; vec3 s = vec3(0.); float j = h(gl_FragCoord.xy); for (int i = 0; i < 10; i++) s += texture2D(tC, u + (uC - u) * smear * (float(i) + j) / 10.).rgb; return s / 10.; }
// a block has no small tones: gather a few neighbours first
vec3 broad(vec2 u){ vec3 s = texture2D(tC, u).rgb * 2.; for (int i = 0; i < 8; i++) { float a = float(i) * .7854; s += texture2D(tC, u + vec2(cos(a), sin(a)) * px * (i % 2 == 0 ? 3.4 : 2.)).rgb; } return s / 10.; }
vec3 inks(vec3 c, float g){
  float l = dot(c, vec3(.299, .587, .114)), mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), sat = (mx - mn) / max(mx, .02), warm = c.r - c.b; l = pow(l, .82) + (g - .5) * .055;
  float red = smoothstep(.45, .62, sat) * step(c.g * 1.7, c.r) * step(c.b * 1.5, c.r), blue = smoothstep(.34, .5, sat) * step(c.r * 1.25, c.b), green = step(c.r * 1.03, c.g) * step(c.b, c.g);
  vec3 sumi = vec3(.082, .078, .094), ai = vec3(.105, .165, .285), ai2 = vec3(.27, .39, .50), ai3 = vec3(.58, .67, .67), paper = vec3(.94, .885, .77), ochre = vec3(.80, .60, .32), umber = vec3(.47, .30, .19), shu = vec3(.77, .20, .11), shu2 = vec3(.42, .085, .065), pine = vec3(.24, .33, .25), moss = vec3(.47, .53, .36);
  vec3 o = l < .17 ? sumi : l < .36 ? (warm > .06 ? umber * .78 : ai) : l < .56 ? (warm > .05 ? umber * 1.25 : ai2) : l < .75 ? (warm > .06 ? ochre : ai3) : paper;
  o = green > .5 && l > .17 && l < .62 && sat > .1 ? (l < .4 ? pine : moss) : o;
  o = mix(o, l > .27 ? shu : shu2, step(.5, red) * step(.09, l)); o = mix(o, l > .62 ? paper : l > .3 ? vec3(.10, .30, .60) : vec3(.075, .15, .40), step(.5, blue) * step(.12, l)); return o;
}
void main(){
  vec2 u = vUv + uShake; vec3 c = look(u), o = c;
  if (k > .002) {
    float wob = n(vec2(u.x * 5., u.y * 4.)), grain = n(vec2(u.x * asp * 7. + 2. * wob, u.y * 330. + 26. * wob)) * .6 + n(vec2(u.x * asp * 26., u.y * 900.)) * .4;
    vec3 f = inks(broad(u + px * vec2(1.6, -1.1)), grain);
    // wiped darker towards the top edge
    f = mix(f, f * vec3(.34, .42, .62), smoothstep(.70, 1.02, vUv.y + .05 * n(vec2(vUv.x * 3., seed))) * .8);
    f *= .93 + .12 * grain; f = mix(f, vec3(.94, .885, .77), smoothstep(.87, .99, grain) * .16);
    float w = 1.25 + .9 * n(u * vec2(asp, 1.) * 34.), d = z(u); vec2 a = vec2(px.x * w, 0.), b = vec2(0., px.y * w);
    float e = abs(z(u + a) + z(u - a) - 2. * d) + abs(z(u + b) + z(u - b) - 2. * d); float line = smoothstep(.010, .026, e / d) * smoothstep(420., 60., d);
    vec3 pr = mix(f, vec3(.07, .066, .08), line);
    // the key block alone: white line on black, and whatever is red or blazing
    vec3 cb = broad(u); float mx = max(cb.r, max(cb.g, cb.b)), mn = min(cb.r, min(cb.g, cb.b)), hot = step(.5, (mx - mn) / max(mx, .02)) * step(.34, mx) * max(step(cb.g * 1.7, cb.r), step(cb.r * 1.4, cb.b));
    vec3 kb = mix(vec3(.05, .048, .06), vec3(.94, .885, .77), max(line, step(.93, dot(cb, vec3(.333))))); kb = mix(kb, f, hot); pr = mix(pr, kb, keyK);
    // ink takes and leaves the paper in patches along the grain
    float m = smoothstep(0., .16, k * 1.16 - (.55 * n(vec2(u.x * asp * 5., u.y * 9.)) + .45 * grain)); o = mix(c, pr, m);
  }
  if (lines > .002) {
    vec2 p = (vUv - uC) * vec2(asp, 1.); float a = atan(p.y, p.x) * 14., r = length(p), w1 = n1(a * 3.1), w2 = n1(a * 9.7 + 31.), w = max(smoothstep(.62, .9, w1), smoothstep(.72, .95, w2) * .8), st = mix(.66, .3, w1) + .22 * h(vec2(floor(a * 3.1), seed + 4.));
    o = mix(o, mix(vec3(.07, .066, .08), vec3(.94, .885, .77), keyK), clamp(w * smoothstep(st, st + .42, r) * lines * 1.3, 0., 1.) * mix(.5, 1., k));
  }
  if (bars > .0005) { float b = min(vUv.y, 1. - vUv.y); o *= smoothstep(bars - px.y * .7, bars + px.y * .7, b); }
  gl_FragColor = vec4(o, 1.);
}`;
export class PrintPass {
  private q = new FullScreenQuad(new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false, fragmentShader: FRAG, vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
    uniforms: { ...Object.fromEntries(["tC", "tD", "near", "far", "asp", "k", "keyK", "lines", "bars", "smear", "seed"].map((n) => [n, { value: null as unknown }])), px: { value: new THREE.Vector2() }, uC: { value: new THREE.Vector2() }, uShake: { value: new THREE.Vector2() } } as Record<string, THREE.IUniform>,
  }));
  render(gl: THREE.WebGLRenderer, src: THREE.Texture, depth: THREE.Texture | null, cam: THREE.PerspectiveCamera, w: number, h: number, s: PrintState) {
    const u = (this.q.material as THREE.ShaderMaterial).uniforms;
    Object.entries({ tC: src, tD: depth, near: cam.near, far: cam.far, asp: w / h, k: s.k, keyK: s.key, lines: s.lines, bars: s.bars, smear: s.smear, seed: s.seed }).forEach(([n, v]) => (u[n].value = v));
    u.px.value.set(1 / w, 1 / h).multiplyScalar(Math.max(1, h / 900));
    u.uC.value.copy(s.c);
    u.uShake.value.copy(s.shake);
    this.q.render(gl);
  }
  dispose() {
    this.q.dispose();
    (this.q.material as THREE.Material).dispose();
  }
}
