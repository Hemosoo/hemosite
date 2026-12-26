/**
 * Cutting a whole place in two.
 *
 * Every material in the scene gets a twin that keeps only what lies on one
 * side of some planes. The place is then drawn once per half, each through a
 * camera carried the other way, so a half slides and falls as one body with
 * its light still on it. Where the cut opens a solid (a wall, a tree, the
 * ground), the first surface behind the plane is a back face; those pixels are
 * filled with the section itself, worked out where the eye's ray meets the
 * plane. White hot at first, then it cools to stone and hatching.
 *
 * The halves go to their own target with coverage in alpha, and are laid over
 * whatever lies beyond the cut.
 */
import * as THREE from "three";

const MAX = 3;
export interface CutUniforms {
  uCP: { value: THREE.Vector4[] };
  uHot: { value: THREE.Vector3 };
  uLineW: { value: number };
}
const VERT = "\n vCutD = vec3(dot(uCP[0], gl_Position), dot(uCP[1], gl_Position), dot(uCP[2], gl_Position));\n}";
const lastBrace = (s: string, add: string) => {
  const i = s.lastIndexOf("}");
  return s.slice(0, i) + add;
};
function inject(vs: string, fs: string) {
  const v = lastBrace(vs.replace(/void\s+main\s*\(/, "uniform vec4 uCP[3]; varying vec3 vCutD;\nvoid main("), VERT);
  let f = fs.replace(/void\s+main\s*\(\s*\)\s*\{/, "varying vec3 vCutD; uniform vec3 uHot; uniform float uLineW;\nvoid main(){ float cutD = min(vCutD.x, min(vCutD.y, vCutD.z)); float cutW = fwidth(cutD); if (cutD < 0.) discard;");
  // the line itself: a hair of light along the severed edge
  f = lastBrace(f, "\n gl_FragColor.rgb += uHot * exp(-cutD / (cutW * 1.6 + uLineW));\n}");
  return [v, f];
}
const own = (m: THREE.Material) => Object.prototype.hasOwnProperty.call(m, "onBeforeCompile");

export class WorldCut {
  u: CutUniforms = { uCP: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, 1)) }, uHot: { value: new THREE.Vector3() }, uLineW: { value: 0.004 } };
  private capU = { uPl: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, 1)) }, uGlow: { value: new THREE.Vector3() }, uCool: { value: 1 }, uLit: { value: 1 } };
  private pairs: [THREE.Mesh, THREE.Material | THREE.Material[], THREE.Material | THREE.Material[]][] = [];
  private caps = new THREE.Group();
  private twins: [THREE.Material, THREE.Material][] = [];
  private cams = [0, 1, 2, 3, 4, 5, 6, 7].map(() => new THREE.PerspectiveCamera());
  scene: THREE.Scene;
  constructor(scene: THREE.Scene, o: { skip?: (m: THREE.Mesh) => boolean; lit?: number } = {}) {
    this.scene = scene;
    this.capU.uLit.value = o.lit ?? 1;
    const seen = new Map<THREE.Material, THREE.Material>();
    const twin = (m: THREE.Material) => {
      let t = seen.get(m);
      if (!t) {
        t = this.twin(m);
        seen.set(m, t);
        this.twins.push([m, t]);
      }
      return t;
    };
    const capOf = new Map<string, THREE.Material>();
    scene.updateMatrixWorld(true);
    const list: THREE.Mesh[] = [];
    scene.traverse((x) => ((x as THREE.Mesh).isMesh || (x as THREE.Points).isPoints || (x as THREE.Line).isLine) && list.push(x as THREE.Mesh));
    for (const me of list) {
      if (o.skip?.(me)) continue;
      this.pairs.push([me, me.material, Array.isArray(me.material) ? me.material.map(twin) : twin(me.material)]);
      if (me.userData.hollow) continue;
      const m = me.material as THREE.MeshStandardMaterial;
      // solids get a section: opaque, one-sided, built-in materials
      const own = m.userData?.cap as string | undefined;
      if (!own && !(m.isMeshStandardMaterial && m.side === THREE.FrontSide && !m.transparent && !m.alphaTest) || (me as unknown as THREE.InstancedMesh).isInstancedMesh) continue;
      const col = own ? new THREE.Color(own) : m.color, k = col.getHexString();
      let c = capOf.get(k);
      if (!c) capOf.set(k, (c = this.capMat(col, own ? 0 : m.metalness)));
      const cm = new THREE.Mesh(me.geometry, c);
      cm.matrixAutoUpdate = false;
      cm.userData.of = me;
      cm.frustumCulled = me.frustumCulled;
      this.caps.add(cm);
    }
    this.caps.visible = false;
    scene.add(this.caps);
  }
  private twin(m: THREE.Material) {
    const u = this.u;
    if ((m as THREE.ShaderMaterial).isShaderMaterial) {
      const s = m as THREE.ShaderMaterial, [v, f] = inject(s.vertexShader, s.fragmentShader);
      const t = new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, defines: s.defines, side: s.side, transparent: s.transparent, depthWrite: s.depthWrite, depthTest: s.depthTest, blending: s.blending, blendSrc: s.blendSrc, blendDst: s.blendDst, blendSrcAlpha: s.blendSrcAlpha, blendDstAlpha: s.blendDstAlpha, fog: s.fog, lights: s.lights, toneMapped: s.toneMapped, polygonOffset: s.polygonOffset, polygonOffsetFactor: s.polygonOffsetFactor, polygonOffsetUnits: s.polygonOffsetUnits });
      t.uniforms = Object.assign(s.uniforms, u);
      return t;
    }
    const t = m.clone(), old = m.onBeforeCompile, had = own(m), k = m.customProgramCacheKey();
    t.userData = m.userData;
    t.onBeforeCompile = (s, r) => {
      if (had) old.call(m, s, r);
      Object.assign(s.uniforms, u);
      [s.vertexShader, s.fragmentShader] = inject(s.vertexShader, s.fragmentShader);
    };
    t.customProgramCacheKey = () => `${k}|cut`;
    return t;
  }
  private capMat(c: THREE.Color, metal: number) {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { ...this.capU, uCol: { value: c.clone().lerp(new THREE.Color(0.32, 0.29, 0.27), metal > 0.5 ? 0.1 : 0.35) } },
      vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: /* glsl */ `
varying vec3 vW; uniform vec4 uPl[3]; uniform vec3 uCol, uGlow; uniform float uCool, uLit;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec3 d = normalize(vW - cameraPosition); float t = -1.; vec3 N = vec3(0., 1., 0.);
  for (int i = 0; i < 3; i++) { float e = dot(uPl[i].xyz, cameraPosition) + uPl[i].w, g = dot(uPl[i].xyz, d); if (e < 0. && g > 1e-5) { float q = -e / g; if (q > t) { t = q; N = -uPl[i].xyz; } } }
  if (t < 0.) discard; vec3 P = cameraPosition + d * t; for (int i = 0; i < 3; i++) if (dot(uPl[i].xyz, P) + uPl[i].w < -1e-3 * (1. + t)) discard;
  vec3 U = normalize(abs(N.y) < .9 ? cross(N, vec3(0., 1., 0.)) : vec3(1., 0., 0.)), W = cross(U, N); vec2 q = vec2(dot(P, U), dot(P, W));
  float gr = n(q * 2.6) * .5 + n(q * 11.) * .3 + n(q * 47.) * .2; vec3 c = mix(vec3(.010, .012, .022), uCol * .10, .5) * (.25 + .8 * gr) * uLit;
  // hatched like a drawn section, on lines nothing else in the picture follows; the hatching holds the heat
  float w = q.x * 5. + q.y * 5. + n(q * .9) * .35, fw = fwidth(w), far = smoothstep(.9, .25, fw), ln = abs(fract(w) - .5) * 2., th = .84; ln = mix(1. - th, smoothstep(th - fw, th + fw, ln), far);
  c += mix(vec3(.07, .09, .17), uCol * .22, .35) * ln * (.3 + .7 * gr) * uLit;
  float em = (ln * (.35 + .9 * gr) + .10 * (1. - uCool)) * pow(1. - uCool, 1.6);
  gl_FragColor = vec4(c + uGlow * em, 1.); }`,
    });
  }
  /** Compile the twins with the rest of the scene. */
  async warm(gl: THREE.WebGLRenderer, cam: THREE.Camera) {
    this.swap(true);
    const p = gl.compileAsync(this.scene, cam);
    this.swap(false);
    await p;
  }
  private swap(on: boolean) {
    for (const [me, a, b] of this.pairs) me.material = on ? b : a;
    this.caps.visible = on;
  }
  /**
   * Draw the pieces. `planes` face the kept side of piece 0; each piece names
   * the side of every plane it lies on and where it has got to.
   */
  render(gl: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera, planes: THREE.Plane[], pieces: { side: number[]; m: THREE.Matrix4 }[], heat: { line: number; face: number; cool?: number; tint?: [number, number, number] }) {
    const tint = heat.tint ?? [0.5, 0.78, 1.6];
    for (const [a, b] of this.twins) {
      const x = a as THREE.MeshStandardMaterial, y = b as THREE.MeshStandardMaterial;
      if (x.isMeshStandardMaterial) {
        y.envMapIntensity = x.envMapIntensity;
        y.emissive.copy(x.emissive);
        y.color.copy(x.color);
      }
      y.opacity = x.opacity;
      y.visible = x.visible;
    }
    for (const c of this.caps.children) {
      c.matrix.copy((c.userData.of as THREE.Mesh).matrixWorld);
      c.visible = seen(c.userData.of as THREE.Object3D);
    }
    this.swap(true);
    const auto = gl.shadowMap.autoUpdate;
    gl.shadowMap.autoUpdate = false;
    this.u.uHot.value.set(...tint).multiplyScalar(heat.line);
    this.capU.uGlow.value.set(...tint).multiplyScalar(heat.face);
    this.capU.uCool.value = heat.cool ?? 0.5;
    pieces.forEach((pc, i) => {
      const c = this.cams[i];
      c.copy(cam, false);
      c.matrixAutoUpdate = false;
      c.matrix.copy(pc.m).invert().multiply(cam.matrixWorld);
      c.matrixWorld.copy(c.matrix);
      c.matrixWorldInverse.copy(c.matrixWorld).invert();
      c.matrixWorldAutoUpdate = false;
      const vp = new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), inv = vp.invert().transpose();
      for (let k = 0; k < MAX; k++) {
        const p = planes[k], v = this.u.uCP.value[k], w = this.capU.uPl.value[k];
        if (!p) {
          // a plane everything is far in front of
          w.set(0, 0, 0, 1);
          v.set(0, 0, 0, 1e5);
          continue;
        }
        const s = pc.side[k];
        w.set(p.normal.x * s, p.normal.y * s, p.normal.z * s, p.constant * s);
        v.copy(w).applyMatrix4(inv);
      }
      gl.render(this.scene, c);
    });
    gl.shadowMap.autoUpdate = auto;
    this.swap(false);
  }
  dispose() {
    this.twins.forEach(([, t]) => t.dispose());
    this.caps.children.forEach((c) => ((c as THREE.Mesh).material as THREE.Material).dispose());
    this.caps.removeFromParent();
  }
}
const seen = (o: THREE.Object3D | null): boolean => !o || (o.visible && seen(o.parent));

const R = new THREE.Matrix4(), T0 = new THREE.Matrix4(), T1 = new THREE.Matrix4(), S = new THREE.Matrix4();
/** A half that shears along the cut, then swings open about a hinge line. */
export function fall(slide: THREE.Vector3, hinge: THREE.Vector3, axis: THREE.Vector3, angle: number, out = new THREE.Matrix4()) {
  T0.makeTranslation(-hinge.x, -hinge.y, -hinge.z);
  T1.makeTranslation(hinge.x, hinge.y, hinge.z);
  R.makeRotationAxis(axis, angle);
  S.makeTranslation(slide.x, slide.y, slide.z);
  return out.copy(T1).multiply(R).multiply(T0).premultiply(S);
}
