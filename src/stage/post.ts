/**
 * The lens and the print. The scene is drawn in linear HDR with real edge
 * smoothing, focused with a gathered depth of field when a shot asks for it,
 * given a little halation from its brightest parts, then printed: AgX tone
 * curve, a grade per place, fine grain. No chromatic aberration, no glow on
 * anything that isn't a light.
 */
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { InkPass, inkOn, type InkState } from "../blade/ink";

export interface Look {
  exposure: number;
  contrast: number;
  saturation: number;
  /** Added to the shadows and highlights, small. */
  shadows: [number, number, number];
  highlights: [number, number, number];
  bloom: number;
  vignette: number;
  /** Ambient occlusion from depth, for scenes with moving parts (0 is off). */
  ao?: number;
  /** Its reach, metres. */
  aoR?: number;
}
export const look = (o: Partial<Look> = {}): Look => ({ exposure: 1, contrast: 1.12, saturation: 1.05, shadows: [0, 0, 0], highlights: [0, 0, 0], bloom: 0.05, vignette: 0.22, ...o });

const VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";
const sh = (frag: string, uniforms: Record<string, THREE.IUniform>, defines: Record<string, number> = {}) =>
  new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false }));

const DOF = /* glsl */ `
varying vec2 vUv; uniform sampler2D tC, tD; uniform vec2 px; uniform float near, far, focus, ap, maxR, keep;
float z(vec2 u){ float d = texture2D(tD, u).x; return near * far / (far - d * (far - near)); }
float coc(float d){ return clamp(abs(ap * (d - focus) / max(d, .05)), 0., 1.) * maxR * smoothstep(keep * .92, keep, d + 1e-4); }
void main(){
  float d0 = z(vUv), c0 = coc(d0); vec4 col = texture2D(tC, vUv); float w = 1.; vec3 s = min(col.rgb, vec3(24.));
  float a = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831;
  for (int i = 1; i <= TAPS; i++) {
    float r = sqrt(float(i) / float(TAPS)) * maxR; a += 2.3999632; vec2 u = vUv + vec2(cos(a), sin(a)) * r * px;
    float d = z(u), c = coc(d); if (d > d0) c = min(c, c0 * 1.6);
    float m = smoothstep(r - 1.2, r + 1.2, c); s += mix(s / w, min(texture2D(tC, u).rgb, vec3(24.)), m); w += 1.;
  }
  gl_FragColor = vec4(s / w, 1.);
}`;
/** Obscurance from the depth buffer: the soft dark where moving things meet. */
const AO = /* glsl */ `
varying vec2 vUv; uniform sampler2D tD; uniform vec2 px; uniform vec4 proj; uniform float near, far, rad;
float z(vec2 u){ float d = texture2D(tD, u).x; return near * far / (far - d * (far - near)); }
vec3 at(vec2 u){ float d = z(u); return vec3((u * 2. - 1.) * proj.xy * d, -d); }
void main(){
  vec3 p = at(vUv); if (-p.z > 60.) { gl_FragColor = vec4(1., 60., 0., 1.); return; }
  vec3 r = at(vUv + vec2(px.x, 0.)) - p, l = p - at(vUv - vec2(px.x, 0.)), u = at(vUv + vec2(0., px.y)) - p, d = p - at(vUv - vec2(0., px.y));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
  float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831, o = 0., R = min(.12, rad / (-p.z * proj.y * 2.));
  for (int i = 0; i < 14; i++) { float k = (float(i) + .5) / 14.; a += 2.3999632; vec2 q = vUv + vec2(cos(a) * proj.y / proj.x, sin(a)) * R * k; vec3 v = at(q) - p; float dd = dot(v, v), f = max(0., 1. - dd / (rad * rad)); o += f * f * max(0., dot(v, n) - .008 - .002 * -p.z) / sqrt(dd + 1e-4); }
  gl_FragColor = vec4(max(0., 1. - o * 2.2 / 14.), -p.z, 0., 1.); }`;
const DOWN = /* glsl */ `
varying vec2 vUv; uniform sampler2D tC; uniform vec2 px; uniform float cut;
void main(){ vec3 s = vec3(0.); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { float w = (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.) / 16.; vec3 c = texture2D(tC, vUv + vec2(float(x), float(y)) * px).rgb;
  c = min(c, vec3(30.)); if (!(c.r + c.g + c.b >= 0.)) c = vec3(0.); float l = max(c.r, max(c.g, c.b)); if (cut > 0.) c *= max(0., l - cut) / max(l, 1e-4); s += c * w; } gl_FragColor = vec4(s, 1.); }`;
const UP = /* glsl */ `
varying vec2 vUv; uniform sampler2D tC, tB; uniform vec2 px;
void main(){ vec3 s = vec3(0.); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { float w = (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.) / 16.; s += texture2D(tC, vUv + vec2(float(x), float(y)) * px).rgb * w; }
  gl_FragColor = vec4(texture2D(tB, vUv).rgb + s, 1.); }`;
const PRINT = /* glsl */ `
varying vec2 vUv; uniform sampler2D tC, tB; uniform float exposure, contrast, saturation, bloom, vignette, time, fade, aspect; uniform vec3 shadows, highlights, fadeTo;
vec3 agx(vec3 c){
  const mat3 I = mat3(.856627153315983, .137318972929847, .11189821299995, .0951212405381588, .761241990602591, .0767994186031903, .0482516061458583, .101439036467562, .811302368396859);
  const mat3 O = mat3(1.1271005818144368, -.1413297634984383, -.14132976349843826, -.11060664309660323, 1.157823702216272, -.11060664309660294, -.016493938717834573, -.016493938717834257, 1.2519364065950405);
  c = I * max(c, vec3(1e-10)); c = clamp((log2(c) + 12.47393) / (4.026069 + 12.47393), 0., 1.);
  vec3 x2 = c * c, x4 = x2 * x2; c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + .4298 * x2 + .1191 * c - .00232;
  c = pow(max(c, vec3(0.)), vec3(contrast)) * (1. + .0 * contrast); float l = dot(c, vec3(.2126, .7152, .0722)); c = l + (c - l) * saturation;
  return pow(max(O * c, vec3(0.)), vec3(2.2));
}
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
void main(){
  vec3 c = texture2D(tC, vUv).rgb; if (!(c.r + c.g + c.b >= 0.)) c = vec3(0.);
  c += texture2D(tB, vUv).rgb * bloom;
  vec2 q = (vUv - .5) * vec2(min(aspect, 1.6) / 1.6, 1.); c *= 1. - vignette * smoothstep(.12, .62, dot(q, q) * 2.);
  c = agx(c * exposure * fade);
  float l = dot(c, vec3(.2126, .7152, .0722)); c += shadows * (1. - smoothstep(0., .35, l)) * smoothstep(0., .02, fade) + highlights * smoothstep(.25, 1., l);
  c = mix(fadeTo, c, smoothstep(0., .12, fade));
  c = clamp(c, 0., 1.); vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-6)), vec3(1. / 2.4)) - .055, step(.0031308, c));
  s += (h(gl_FragCoord.xy) + h(gl_FragCoord.yx + 3.1) - 1.) * (.012 + .02 * (1. - smoothstep(0., .6, l)) * l * 4.);
  gl_FragColor = vec4(s, 1.);
}`;

const LAY = /* glsl */ `
varying vec2 vUv; uniform sampler2D tC, tA, tD; uniform vec2 px; uniform float k, near, far;
void main(){ vec4 c = texture2D(tC, vUv); float d = texture2D(tD, vUv).x; float z = near * far / (far - d * (far - near)); float s = 0., w = 0.;
  for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) { vec2 a = texture2D(tA, vUv + vec2(float(x), float(y)) * px).xy; float q = exp(-abs(a.y - z) * 14. / (1. + z * .3)) + 1e-4; s += a.x * q; w += q; }
  float o = mix(1., s / w, k); vec3 lum = clamp(c.rgb, 0., 1.); // pale things keep more of their light: bounce fills their corners
  gl_FragColor = vec4(c.rgb * mix(vec3(o), vec3(1.), lum * .3 * (1. - o)), 1.); }`;

/** Halves of another place, laid over this one at their own exposure. */
const MIX = /* glsl */ `
varying vec2 vUv; uniform sampler2D tC, tO; uniform float k; uniform vec3 g;
void main(){ vec4 c = texture2D(tC, vUv), o = texture2D(tO, vUv); float a = clamp(o.a, 0., 1.);
  // what's beyond the cut sits in the shade of what's in front of it
  float sh = clamp(textureLod(tO, vUv, 5.).a * 1.1, 0., 1.); gl_FragColor = vec4(mix(c.rgb * (1. - .55 * sh), min(o.rgb, vec3(60.)) * k * g, a), 1.); }`;

export class Film {
  scene: THREE.WebGLRenderTarget;
  /** The second stage, for a place that is coming apart; made when first needed. */
  over: THREE.WebGLRenderTarget | null = null;
  private msaa: number;
  private mixT: THREE.WebGLRenderTarget | null = null;
  private mix = sh(MIX, { tC: { value: null }, tO: { value: null }, k: { value: 1 }, g: { value: new THREE.Vector3(1, 1, 1) } });
  private page: THREE.WebGLRenderTarget | null = null;
  private ink = new InkPass();
  private dofT: THREE.WebGLRenderTarget;
  private mips: THREE.WebGLRenderTarget[] = [];
  private ups: THREE.WebGLRenderTarget[] = [];
  private dof;
  private down = sh(DOWN, { tC: { value: null }, px: { value: new THREE.Vector2() }, cut: { value: 0 } });
  private up = sh(UP, { tC: { value: null }, tB: { value: null }, px: { value: new THREE.Vector2() } });
  private print = sh(PRINT, {
    tC: { value: null }, tB: { value: null }, exposure: { value: 1 }, contrast: { value: 1 }, saturation: { value: 1 }, bloom: { value: 0 }, vignette: { value: 0 }, time: { value: 0 }, fade: { value: 1 },
    aspect: { value: 1.6 }, shadows: { value: new THREE.Vector3() }, highlights: { value: new THREE.Vector3() }, fadeTo: { value: new THREE.Vector3() },
  });
  private aoT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  private layT: THREE.WebGLRenderTarget;
  private ao = sh(AO, { tD: { value: null }, px: { value: new THREE.Vector2() }, proj: { value: new THREE.Vector4() }, near: { value: 0.1 }, far: { value: 100 }, rad: { value: 0.4 } });
  private lay = sh(LAY, { tC: { value: null }, tA: { value: null }, tD: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 }, near: { value: 0.1 }, far: { value: 100 } });
  w = 1;
  h = 1;
  taps: number;
  constructor(msaa: number, taps: number) {
    this.taps = taps;
    this.msaa = msaa;
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.scene = new THREE.WebGLRenderTarget(4, 4, { ...o, samples: msaa, depthBuffer: true });
    this.scene.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.dofT = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false });
    this.layT = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false });
    this.dof = sh(DOF, { tC: { value: null }, tD: { value: null }, px: { value: new THREE.Vector2() }, near: { value: 0.1 }, far: { value: 100 }, focus: { value: 5 }, ap: { value: 0 }, maxR: { value: 14 }, keep: { value: 0 } }, { TAPS: Math.max(1, taps) });
    for (let i = 0; i < 5; i++) {
      this.mips.push(new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false }));
      this.ups.push(new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false }));
    }
  }
  setSize(w: number, h: number) {
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    this.scene.setSize(w, h);
    this.dofT.setSize(w, h);
    this.layT.setSize(w, h);
    this.over?.setSize(w, h);
    this.mixT?.setSize(w, h);
    this.page?.setSize(w, h);
    this.aoT.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
    this.mips.forEach((m, i) => {
      const k = 2 ** (i + 1);
      m.setSize(Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k)));
      this.ups[i].setSize(m.width, m.height);
    });
  }
  /** Somewhere to draw the halves. */
  overTarget() {
    if (!this.over) {
      const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter };
      this.over = new THREE.WebGLRenderTarget(this.w, this.h, { ...o, samples: this.msaa, depthBuffer: true, generateMipmaps: true });
      this.mixT = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    }
    return this.over;
  }
  /** Prints the scene target to the screen. ap: aperture (0 is all in focus). */
  finish(gl: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera, L: Look, o: { focus: number; ap: number; keep?: number; fade: number; fadeTo?: THREE.Vector3Tuple; time: number; over?: { exposure: number }; ink?: InkState }) {
    let src = this.scene.texture;
    const { w, h } = this;
    if (L.ao) {
      const a = (this.ao.material as THREE.ShaderMaterial).uniforms, b = (this.lay.material as THREE.ShaderMaterial).uniforms, t = Math.tan((cam.fov * Math.PI) / 360);
      a.tD.value = b.tD.value = this.scene.depthTexture;
      a.px.value.set(1 / w, 1 / h);
      a.proj.value.set(t * cam.aspect, t, 0, 0);
      a.near.value = b.near.value = cam.near;
      a.far.value = b.far.value = cam.far;
      a.rad.value = L.aoR ?? 0.45;
      gl.setRenderTarget(this.aoT);
      this.ao.render(gl);
      b.tC.value = src;
      b.tA.value = this.aoT.texture;
      b.px.value.set(1 / this.aoT.width, 1 / this.aoT.height);
      b.k.value = L.ao;
      gl.setRenderTarget(this.layT);
      this.lay.render(gl);
      src = this.layT.texture;
    }
    if (o.ap > 0.001 && this.taps > 0) {
      const u = (this.dof.material as THREE.ShaderMaterial).uniforms;
      u.tC.value = src;
      u.tD.value = this.scene.depthTexture;
      u.px.value.set(1 / w, 1 / h);
      u.near.value = cam.near;
      u.far.value = cam.far;
      u.focus.value = o.focus;
      u.ap.value = o.ap;
      u.keep.value = o.keep ?? 0;
      u.maxR.value = h * 0.017;
      gl.setRenderTarget(this.dofT);
      this.dof.render(gl);
      src = this.dofT.texture;
    }
    if (o.over && this.over && this.mixT) {
      const u = (this.mix.material as THREE.ShaderMaterial).uniforms;
      u.tC.value = src;
      u.tO.value = this.over.texture;
      u.k.value = o.over.exposure / L.exposure;
      gl.setRenderTarget(this.mixT);
      this.mix.render(gl);
      src = this.mixT.texture;
    }
    const du = (this.down.material as THREE.ShaderMaterial).uniforms;
    let t = src, tw = w, th = h;
    this.mips.forEach((m, i) => {
      du.tC.value = t;
      du.px.value.set(1 / tw, 1 / th);
      du.cut.value = i ? 0 : 0.9;
      gl.setRenderTarget(m);
      this.down.render(gl);
      t = m.texture;
      tw = m.width;
      th = m.height;
    });
    const uu = (this.up.material as THREE.ShaderMaterial).uniforms;
    for (let i = this.mips.length - 2; i >= 0; i--) {
      uu.tC.value = i === this.mips.length - 2 ? this.mips[i + 1].texture : this.ups[i + 1].texture;
      uu.tB.value = this.mips[i].texture;
      uu.px.value.set(1 / this.mips[i + 1].width, 1 / this.mips[i + 1].height);
      gl.setRenderTarget(this.ups[i]);
      this.up.render(gl);
    }
    const p = (this.print.material as THREE.ShaderMaterial).uniforms;
    p.tC.value = src;
    p.tB.value = this.ups[0].texture;
    p.exposure.value = L.exposure;
    p.contrast.value = L.contrast;
    p.saturation.value = L.saturation;
    p.bloom.value = L.bloom;
    p.vignette.value = L.vignette;
    p.shadows.value.set(...L.shadows);
    p.highlights.value.set(...L.highlights);
    p.fade.value = o.fade;
    p.fadeTo.value.set(...(o.fadeTo ?? [0, 0, 0]));
    p.time.value = (o.time * 24) % 1000 | 0;
    p.aspect.value = w / h;
    const drawn = o.ink && inkOn(o.ink);
    if (drawn) this.page ??= new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    gl.setRenderTarget(drawn ? this.page : null);
    this.print.render(gl);
    if (drawn) {
      gl.setRenderTarget(null);
      this.ink.render(gl, this.page!.texture, this.scene.depthTexture, cam, w, h, o.ink!);
    }
  }
  dispose() {
    [this.scene, this.dofT, this.layT, this.aoT, this.over, this.mixT, this.page, ...this.mips, ...this.ups].forEach((t) => t?.dispose());
    this.ink.dispose();
    [this.mix, this.ao, this.lay, this.dof, this.down, this.up, this.print].forEach((q) => (q.dispose(), (q.material as THREE.Material).dispose()));
  }
}
