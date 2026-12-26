/**
 * The page behind the picture. For a few frames at a time the film becomes a
 * drawing: two flat tones, contour lines from the scene's own depth, dots in
 * the mid-greys, speed lines laid by hand towards the point of the blade.
 * Anything blazing blue (or red) keeps its colour. Off, it costs nothing.
 */
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

export interface InkState {
  /** 0 film .. 1 drawing. */
  page: number;
  /** 1: white on black. */
  invert: number;
  /** Speed lines, 0..1; radial about c, or straight along dir when `straight` is 1. */
  lines: number;
  straight: number;
  c: THREE.Vector2;
  dir: THREE.Vector2;
  /** Zoom smear about c. */
  smear: number;
  /** Letterbox, share of the height each. */
  bars: number;
  /** A held shake, already in uv. */
  shake: THREE.Vector2;
  /** Paper and ink. */
  paper: THREE.Color;
  ink: THREE.Color;
  /** Which hue survives: 0 red .. 1. */
  hue: number;
  seed: number;
  /** Panels: how wide the gutters are, how many, the cuts between them (x0 y0 x1 y1), and which are drawn. */
  gutter: number;
  panels: number;
  cut0: THREE.Vector4;
  cut1: THREE.Vector4;
  inked: THREE.Vector3;
}
export const newInk = (): InkState => ({ page: 0, invert: 0, lines: 0, straight: 0, c: new THREE.Vector2(0.5, 0.5), dir: new THREE.Vector2(1, 0), smear: 0, bars: 0, shake: new THREE.Vector2(), paper: new THREE.Color("#f3efe6"), ink: new THREE.Color("#0b0d14"), hue: 0.6, seed: 0, gutter: 0, panels: 1, cut0: new THREE.Vector4(), cut1: new THREE.Vector4(), inked: new THREE.Vector3() });
export const inkOn = (s: InkState) => s.page > 0.002 || s.lines > 0.002 || s.smear > 0.0005 || s.bars > 0.0005 || s.gutter > 0.0005 || s.shake.lengthSq() > 1e-9;

const FRAG = /* glsl */ `
varying vec2 vUv; uniform sampler2D tC, tD; uniform vec2 px, uC, uDir, uShake; uniform float near, far, asp, page, inv, lines, straight, smear, bars, hue, seed, tone; uniform vec3 paper, ink, inked; uniform vec4 cut0, cut1; uniform float gutter, panels;
float away(vec4 c, vec2 p){ vec2 a = c.xy * vec2(asp, 1.), d = (c.zw - c.xy) * vec2(asp, 1.); p = p * vec2(asp, 1.) - a; return (d.x * p.y - d.y * p.x) / length(d); }
float z(vec2 u){ float d = texture2D(tD, u).x; return near * far / (far - d * (far - near)); }
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h(vec2(i, seed)), h(vec2(i + 1., seed)), f); }
float L(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
vec3 look(vec2 u){ if (smear < .0005) return texture2D(tC, u).rgb; vec3 s = vec3(0.); float j = h(gl_FragCoord.xy); for (int i = 0; i < 10; i++) s += texture2D(tC, u + (uC - u) * smear * (float(i) + j) / 10.).rgb; return s / 10.; }
void main(){
  vec2 u = vUv + uShake; vec3 c = look(u); vec3 o = c; float pageK = page;
  float gw = 9.; if (gutter > .0005) { float a = away(cut0, vUv), b = away(cut1, vUv); gw = abs(a); int k = 0; if (a < 0.) { k = 1; if (panels > 2.5) { gw = min(gw, abs(b)); if (b < 0.) k = 2; } } pageK = k == 0 ? inked.x : k == 1 ? inked.y : inked.z; }
  if (pageK > .002) {
    float l = L(c), l1 = L(texture2D(tC, u + vec2(px.x * 1.5, 0.)).rgb), l2 = L(texture2D(tC, u + vec2(0., px.y * 1.5)).rgb), l3 = L(texture2D(tC, u - vec2(px.x * 1.5, 0.)).rgb), l4 = L(texture2D(tC, u - vec2(0., px.y * 1.5)).rgb);
    float d = z(u), e = abs(z(u + vec2(px.x * 1.5, 0.)) + z(u - vec2(px.x * 1.5, 0.)) - 2. * d) + abs(z(u + vec2(0., px.y * 1.5)) + z(u - vec2(0., px.y * 1.5)) - 2. * d);
    float edge = max(smoothstep(.012, .035, e / d), smoothstep(.09, .22, abs(l1 - l3) + abs(l2 - l4)));
    // dots at fifteen degrees, as printed
    vec2 q = mat2(.966, .259, -.259, .966) * gl_FragCoord.xy / tone; float dot_ = length(fract(q) - .5);
    float g = smoothstep(.10, .62, l), w = step(.5, g) ; float grey = smoothstep(.02, -.02, dot_ - (1. - g) * .62) ; float v = g < .16 ? 0. : g > .72 ? 1. : 1. - grey; v = min(v, 1. - edge); v = max(v, step(.86, l));
    v = mix(v, 1. - v, inv); vec3 pg = mix(ink, paper, v);
    float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)); vec3 k = c; float H = mx == mn ? 0. : mx == c.r ? mod((c.g - c.b) / (mx - mn), 6.) : mx == c.g ? (c.b - c.r) / (mx - mn) + 2. : (c.r - c.g) / (mx - mn) + 4.; H /= 6.;
    float dh = min(abs(H - hue), 1. - abs(H - hue)), keep = smoothstep(.1, .05, dh) * smoothstep(.45, .7, (mx - mn) / max(mx, 1e-3)) * smoothstep(.3, .5, mx); pg = mix(pg, k, keep);
    o = mix(c, pg, pageK);
  }
  if (lines > .002) {
    vec2 p = (vUv - uC) * vec2(asp, 1.); float a, r;
    if (straight > .5) { vec2 dn = normalize(uDir * vec2(asp, 1.)); a = dot(p, vec2(-dn.y, dn.x)) * 9.; r = abs(dot(p, vec2(-dn.y, dn.x))) * 1.5 + .1; float s = dot(p, dn); a += .02 * n1(s * 3.); }
    else { a = atan(p.y, p.x) * 14.; r = length(p); }
    float w1 = n1(a * 3.1), w2 = n1(a * 9.7 + 31.), w = max(smoothstep(.62, .9, w1), smoothstep(.72, .95, w2) * .8); float st = mix(.62, .26, w1) + .22 * h(vec2(floor(a * 3.1), seed + 4.));
    float s = w * smoothstep(st, st + .5, r) * lines; vec3 lc = mix(paper, ink, pageK > .5 ? 1. - inv : 0.); o = mix(o, lc, clamp(s * 1.3, 0., 1.) * (pageK > .5 ? 1. : .5));
  }
  if (bars > .0005) { float b = min(vUv.y, 1. - vUv.y); o *= smoothstep(bars - px.y * .7, bars + px.y * .7, b); }
  if (gutter > .0005) { float g = gutter * .0075, e = gw - g; o = mix(o, ink, 1. - smoothstep(.0022, .0022 + px.y, e)); o = mix(o, paper, 1. - smoothstep(0., px.y, e)); }
  gl_FragColor = vec4(o, 1.);
}`;
export class InkPass {
  private q = new FullScreenQuad(new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false, fragmentShader: FRAG,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
    uniforms: Object.fromEntries(["tC", "tD", "near", "far", "asp", "page", "inv", "lines", "straight", "smear", "bars", "hue", "seed", "tone", "gutter", "panels"].map((k) => [k, { value: 0 as unknown }]).concat([["px", { value: new THREE.Vector2() }], ["uC", { value: new THREE.Vector2() }], ["uDir", { value: new THREE.Vector2() }], ["uShake", { value: new THREE.Vector2() }], ["paper", { value: new THREE.Vector3() }], ["ink", { value: new THREE.Vector3() }], ["inked", { value: new THREE.Vector3() }], ["cut0", { value: new THREE.Vector4() }], ["cut1", { value: new THREE.Vector4() }]] as [string, { value: unknown }][])),
  }));
  render(gl: THREE.WebGLRenderer, src: THREE.Texture, depth: THREE.Texture | null, cam: THREE.PerspectiveCamera, w: number, h: number, s: InkState) {
    const u = (this.q.material as THREE.ShaderMaterial).uniforms;
    u.tC.value = src;
    u.tD.value = depth;
    u.near.value = cam.near;
    u.far.value = cam.far;
    u.asp.value = w / h;
    u.px.value.set(1 / w, 1 / h).multiplyScalar(Math.max(1, h / 900));
    u.tone.value = Math.max(3, h / 190);
    u.page.value = s.page;
    u.inv.value = s.invert;
    u.lines.value = s.lines;
    u.straight.value = s.straight;
    u.smear.value = s.smear;
    u.bars.value = s.bars;
    u.hue.value = s.hue;
    u.seed.value = s.seed;
    u.gutter.value = s.gutter;
    u.panels.value = s.panels;
    u.inked.value.copy(s.inked);
    u.cut0.value.copy(s.cut0);
    u.cut1.value.copy(s.cut1);
    u.uC.value.copy(s.c);
    u.uDir.value.copy(s.dir);
    u.uShake.value.copy(s.shake);
    u.paper.value.setFromColor(s.paper.clone().convertLinearToSRGB());
    u.ink.value.setFromColor(s.ink.clone().convertLinearToSRGB());
    this.q.render(gl);
  }
  dispose() {
    this.q.dispose();
    (this.q.material as THREE.Material).dispose();
  }
}
