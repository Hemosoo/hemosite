/**
 * The frame, cut into drawings. For the length of one strike the picture
 * divides along the line of the blade into two or three panels, each its own
 * camera on the same moment, some inked and some not; then the gutters close
 * and it is one picture again. Every panel is the real scene, drawn live.
 */
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import type { InkState } from "../blade/ink";
import type { Shot } from "../stage/shot";

export interface Strip {
  /** 0: one picture .. 1: gutters at full width. */
  k: number;
  /** Cuts across the page, one after another: from, to, in shares of the page (x right, y up). What lies left of the first is a panel; the next divides the rest. */
  cuts: [number, number, number, number][];
  /** One camera to each panel. `fov` is the panel's own height. */
  shots: Shot[];
  /** How much of each is a drawing, 0..1. */
  inked: number[];
}
interface Region {
  rect: [number, number, number, number];
}
/** Which part of the page each panel needs. */
function regions(cuts: Strip["cuts"]): Region[] {
  let rest = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const out: Region[] = [], box = (p: number[][]): Region => ({ rect: [Math.min(...p.map((v) => v[0])), Math.min(...p.map((v) => v[1])), Math.max(...p.map((v) => v[0])), Math.max(...p.map((v) => v[1]))] });
  for (const [ax, ay, bx, by] of cuts) {
    const side = (p: number[]) => (bx - ax) * (p[1] - ay) - (by - ay) * (p[0] - ax);
    const clip = (s: number) => {
      const q: number[][] = [];
      rest.forEach((p, i) => {
        const e = rest[(i + 1) % rest.length], a = side(p), b = side(e);
        if (a * s >= 0) q.push(p);
        if (a * b < 0) q.push([p[0] + ((e[0] - p[0]) * a) / (a - b), p[1] + ((e[1] - p[1]) * a) / (a - b)]);
      });
      return q;
    };
    out.push(box(clip(1)));
    rest = clip(-1);
  }
  return [...out, box(rest)];
}
const COMP = /* glsl */ `
varying vec2 vUv; uniform sampler2D t0, t1, t2, d0, d1, d2; uniform vec4 r0, r1, r2, c0, c1; uniform float n;
float side(vec4 c, vec2 p){ return (c.z - c.x) * (p.y - c.y) - (c.w - c.y) * (p.x - c.x); }
void main(){ vec2 p = vUv; int k = side(c0, p) >= 0. ? 0 : (n < 2.5 || side(c1, p) >= 0.) ? 1 : 2; vec4 r = k == 0 ? r0 : k == 1 ? r1 : r2; vec2 q = (p - r.xy) / (r.zw - r.xy);
  gl_FragColor = k == 0 ? texture2D(t0, q) : k == 1 ? texture2D(t1, q) : texture2D(t2, q); gl_FragDepth = k == 0 ? texture2D(d0, q).x : k == 1 ? texture2D(d1, q).x : texture2D(d2, q).x; }`;
export class StripPass {
  private rt: THREE.WebGLRenderTarget[] = [];
  private cam = new THREE.PerspectiveCamera(40, 1, 0.05, 900);
  private msaa: number;
  private q = new FullScreenQuad(new THREE.ShaderMaterial({
    fragmentShader: COMP, vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }", depthFunc: THREE.AlwaysDepth, toneMapped: false,
    uniforms: Object.fromEntries([...["t0", "t1", "t2", "d0", "d1", "d2", "n"].map((k) => [k, { value: null as unknown }]), ...["r0", "r1", "r2", "c0", "c1"].map((k) => [k, { value: new THREE.Vector4() }])]),
  }));
  constructor(msaa: number) {
    this.msaa = msaa;
  }
  render(gl: THREE.WebGLRenderer, scene: THREE.Scene, s: Strip, w: number, h: number, into: THREE.WebGLRenderTarget, each: (cam: THREE.PerspectiveCamera) => void) {
    const R = regions(s.cuts), u = (this.q.material as THREE.ShaderMaterial).uniforms, cam = this.cam;
    u.n.value = R.length;
    R.forEach(({ rect: r }, i) => {
      const W = Math.max(8, Math.ceil((r[2] - r[0]) * w)), H = Math.max(8, Math.ceil((r[3] - r[1]) * h));
      let t = this.rt[i];
      if (!t) {
        t = this.rt[i] = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: this.msaa, depthBuffer: true });
        t.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
      } else if (t.width !== W || t.height !== H) t.setSize(W, H);
      const sh = s.shots[i];
      cam.fov = sh.fov;
      cam.aspect = W / H;
      cam.position.copy(sh.pos);
      cam.up.set(Math.sin(sh.roll), Math.cos(sh.roll), 0);
      cam.lookAt(sh.at);
      cam.near = 0.03;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      each(cam);
      gl.setRenderTarget(t);
      gl.clear();
      gl.render(scene, cam);
      u[`t${i}`].value = t.texture;
      u[`d${i}`].value = t.depthTexture;
      (u[`r${i}`].value as THREE.Vector4).set(...r);
    });
    s.cuts.forEach((c, i) => (u[`c${i}`].value as THREE.Vector4).set(...c));
    gl.setRenderTarget(into);
    gl.clear();
    this.q.render(gl);
  }
  dispose() {
    this.rt.forEach((t) => t.dispose());
    this.q.dispose();
    (this.q.material as THREE.Material).dispose();
  }
}
export function inkStrip(i: InkState, s: Strip | null) {
  i.gutter = s ? s.k : 0;
  if (!s) return;
  i.panels = s.shots.length;
  i.cut0.set(...s.cuts[0]);
  if (s.cuts[1]) i.cut1.set(...s.cuts[1]);
  i.inked.set(s.inked[0] ?? 0, s.inked[1] ?? 0, s.inked[2] ?? 0);
}
