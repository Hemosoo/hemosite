/**
 * The swordsman. Rigid carved pieces, posed from the outside in: say where the
 * feet are, where the hips are and what the hands are holding, and the limbs
 * are solved to fit. The sword leads and the body follows it, so any kata
 * written for the blade gives him a pose.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { Pose } from "./kata";

const UA = 0.272, FA = 0.246, TH = 0.425, SH = 0.425;
export const ANKLE = 0.085;
export interface Foot {
  p: THREE.Vector3;
  yaw: number;
  /** Heel up, radians. */
  pitch: number;
}
export interface Stance {
  /** Middle of the hips, world. */
  hips: THREE.Vector3;
  yaw: number;
  /** Forward tilt and sideways tilt of the hips. */
  tilt: number;
  roll: number;
  /** Waist: bend, turn, side. */
  bend: number;
  turn: number;
  side: number;
  /** Head, relative to the chest: down, turn. */
  nod: number;
  look: number;
  l: Foot;
  r: Foot;
  /** Wrists, world; null lets the arm hang and swing by the amount given. */
  hl: THREE.Matrix4 | null;
  hr: THREE.Matrix4 | null;
  swing: number;
}
const foot = (): Foot => ({ p: new THREE.Vector3(), yaw: 0, pitch: 0 });
export const newStance = (): Stance => ({ hips: new THREE.Vector3(0, 0.9, 0), yaw: 0, tilt: 0, roll: 0, bend: 0, turn: 0, side: 0, nod: 0, look: 0, l: foot(), r: foot(), hl: null, hr: null, swing: 0 });

export const CLOTHS = ["skin", "hair", "cloth", "trouser", "sash", "wrap", "boot", "scarf"] as const;
export type Skin = Record<(typeof CLOTHS)[number], THREE.Material>;
/** Paint, what's under it, and the second colour the brush laid (piping, lashes, soles). */
export const DYES: Record<keyof Skin, { paint: string; under: string; ink: string; rough: number; kind: 0 | 1 | 2 }> = {
  skin: { paint: "#c99866", under: "#dcab77", ink: "#17110d", rough: 0.5, kind: 0 },
  hair: { paint: "#15120f", under: "#7a5230", ink: "#15120f", rough: 0.42, kind: 0 },
  cloth: { paint: "#1c2e55", under: "#3c5688", ink: "#0d1428", rough: 0.9, kind: 1 },
  trouser: { paint: "#23242a", under: "#4b4c54", ink: "#23242a", rough: 0.95, kind: 2 },
  sash: { paint: "#8d2115", under: "#b8462f", ink: "#8d2115", rough: 0.88, kind: 2 },
  wrap: { paint: "#cfc2a6", under: "#e6dcc4", ink: "#cfc2a6", rough: 0.95, kind: 2 },
  boot: { paint: "#26272c", under: "#5a5b62", ink: "#d9cfb8", rough: 0.8, kind: 2 },
  scarf: { paint: "#b32a17", under: "#d2543a", ink: "#b32a17", rough: 0.9, kind: 2 },
};
/**
 * What he's made of. Wood is cut with a gouge: shallow scallops, each with its
 * own tilt, the paint gone from the ridges between them. Cloth has its thread,
 * and the jacket is quilted with rows of white running stitch.
 */
export const CARVE = /* glsl */ `
float wh(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 wh3(vec3 p){ return vec3(wh(p), wh(p + 17.3), wh(p + 41.7)); }
float wn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(wh(i), wh(i + vec3(1,0,0)), f.x), mix(wh(i + vec3(0,1,0)), wh(i + vec3(1,1,0)), f.x), f.y), mix(mix(wh(i + vec3(0,0,1)), wh(i + vec3(1,0,1)), f.x), mix(wh(i + vec3(0,1,1)), wh(i + vec3(1,1,1)), f.x), f.y), f.z); }
// nearest gouge mark: where its middle is, and how near the ridge we are
vec4 gouge(vec3 p){ vec3 i = floor(p), f = fract(p), m = vec3(0.); float a = 9., b = 9.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 g = vec3(x, y, z), r = g + wh3(i + g) - f; float d = dot(r, r); if (d < a) { b = a; a = d; m = r; } else b = min(b, d); } return vec4(m, sqrt(b) - sqrt(a)); }
float stitch(vec2 p, float n){ // rows of running stitch, every other row half a step on, crossed by a second set
  vec2 q = p * n; float row = floor(q.y), s = fract(q.x + .5 * mod(row, 2.)); vec2 d = vec2(max(0., abs(s - .5) - .24), abs(fract(q.y) - .5)); float a = 1. - smoothstep(.05, .09, length(d));
  q = q.yx; row = floor(q.y); s = fract(q.x + .5 * mod(row, 2.)); d = vec2(max(0., abs(s - .5) - .24), abs(fract(q.y) - .5)); return max(a, 1. - smoothstep(.05, .09, length(d))); }
`;
export function carve(m: THREE.MeshStandardMaterial, k: keyof Skin, uv = false) {
  const d = DYES[k], u = { uPaint: { value: new THREE.Color(d.paint) }, uUnder: { value: new THREE.Color(d.under) }, uInk2: { value: new THREE.Color(d.ink) } };
  const was = m.onBeforeCompile, key = m.customProgramCacheKey?.() ?? "";
  m.roughness = d.rough;
  m.metalness = 0;
  m.customProgramCacheKey = () => `${key}|carve${d.kind}${uv ? 1 : 0}${k === "hair" ? "h" : ""}`;
  m.onBeforeCompile = (s, gl) => {
    was?.call(m, s, gl);
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${uv ? "attribute vec2 cuv; varying vec2 vCuv;" : "attribute vec3 aoe; varying vec3 vAoe;"} varying vec3 vO;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n ${uv ? "vCuv = cuv;" : "vAoe = aoe;"} vO = position;`);
    const wood = /* glsl */ `
 vec4 gg = gouge(vO * ${k === "hair" ? "vec3(150., 26., 150.)" : "vec3(64., 34., 64.)"} + wn(vO * 60.) * .5); float ridge = 1. - smoothstep(.0, .16, gg.w); float fine = wn(vec3(vO.x * 520., vO.y * 16., vO.z * 520.)), ring = abs(fract(wn(vec3(vO.x * 30., vO.y * 3., vO.z * 30.)) * 8.) - .5) * 2.;
 float bare = smoothstep(.40, .78, vAoe.y + (wn(vO * vec3(90., 34., 90.)) - .5) * .34 + ridge * .06); vec3 cw = uPaint * (.86 + .16 * fine + .08 * ring); cw = mix(cw, uUnder * (.72 + .3 * ring + .2 * fine), bare); cw *= 1. + ridge * .05;
 cw = mix(cw, uInk2, vAoe.z); diffuseColor.rgb = cw * mix(.30, 1., vAoe.x); vec3 gTilt = gg.xyz * ${k === "hair" ? ".55" : ".30"};`;
    const cloth = /* glsl */ `
 vec2 cu = ${uv ? "vCuv" : "vec2(atan(vO.x, vO.z) * .125, vO.y)"}; float ao = ${uv ? "1." : "vAoe.x"}, pipe = ${uv ? "0." : "vAoe.z"}; vec2 th = cu * 620.; float px = fwidth(th.x) + fwidth(th.y); float wv = mix(.5, sin(th.x * 3.14159) * sin(th.y * 3.14159 + 3.14159 * floor(th.x)) * .5 + .5, 1. - smoothstep(.4, 1.4, px));
 float slub = wn(vec3(cu * vec2(40., 420.), 1.)) * .5 + wn(vec3(cu * vec2(420., 40.), 4.)) * .5, fade = wn(vec3(cu * 9., 2.)); vec3 cw = uPaint * (.72 + .30 * slub + .34 * wv * .6); cw = mix(cw, uUnder, smoothstep(.55, .95, fade) * .30 ${uv ? "" : "+ smoothstep(.55, .9, vAoe.y) * .35"});
 ${d.kind === 1 ? "float st = stitch(cu, 58.) * (1. - pipe) * (1. - .6 * smoothstep(.25, .9, fwidth(cu.x * 58.) + fwidth(cu.y * 58.))); cw = mix(cw, vec3(.60, .60, .58), st * .3 * (1. - smoothstep(1.5, 2.3, length(fwidth(cu)) / max(1e-6, length(fwidth(vO))))));" : ""} cw = mix(cw, uInk2 * (.8 + .3 * slub), pipe); if (!gl_FrontFacing) cw = vec3(.44, .050, .024) * (.7 + .4 * slub); diffuseColor.rgb = cw * mix(.34, 1., ao); vec3 gTilt = vec3(0.);`;
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${uv ? "varying vec2 vCuv;" : "varying vec3 vAoe;"} varying vec3 vO; uniform vec3 uPaint, uUnder, uInk2;\n${CARVE}`)
      .replace("vec4 diffuseColor = vec4( diffuse, opacity );", `vec4 diffuseColor = vec4( diffuse, opacity );\n${d.kind === 0 ? wood : cloth}`)
      .replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>
 ${d.kind === 0 ? "{ float nr = 1. - smoothstep(.3, 1.2, length(fwidth(vO)) * 64.); vec3 tw = (normalMatrixO * gTilt); tw -= normal * dot(tw, normal); normal = normalize(normal + tw * nr); nonPerturbedNormal = normal; }" : ""}`);
    if (d.kind === 0) {
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying mat3 normalMatrixO;").replace("#include <begin_vertex>", "#include <begin_vertex>\n normalMatrixO = normalMatrix;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying mat3 normalMatrixO;");
    }
  };
  return m;
}
export const plainSkin = (): Skin => Object.fromEntries(CLOTHS.map((k) => [k, carve(new THREE.MeshStandardMaterial(), k)])) as unknown as Skin;

let file: Promise<THREE.Group> | null = null;
type Bone = "head" | "chest" | "pelvis" | "ul" | "ur" | "fl" | "fr" | "hl" | "hr" | "tl" | "tr" | "sl" | "sr" | "ol" | "or";
const Y = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler();
const bx = new THREE.Vector3(), by = new THREE.Vector3(), bz = new THREE.Vector3(), m4 = new THREE.Matrix4();

export class Man {
  group = new THREE.Group();
  bones = {} as Record<Bone, THREE.Group>;
  meshes: THREE.Mesh[] = [];
  /** World points other things hang from. */
  neck = new THREE.Vector3();
  hip = new THREE.Vector3();
  height = 1.74;
  static async load(skin: Skin) {
    file ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${import.meta.env.BASE_URL}blade/figure.glb`).then((g) => g.scene);
    const src = await file;
    src.updateMatrixWorld(true);
    const geo: Record<string, THREE.BufferGeometry> = {};
    src.traverse((o) => {
      const me = o as THREE.Mesh;
      if (!me.isMesh) return;
      const n = me.name && !/^mesh/i.test(me.name) ? me.name : me.parent!.name, g0 = me.geometry, p = g0.attributes.position, q = g0.attributes.normal, c = g0.attributes.color;
      const P = new Float32Array(p.count * 3), N = new Float32Array(p.count * 3), K = new Float32Array(p.count * 3), v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(me.matrixWorld);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(me.matrixWorld).toArray(P, i * 3);
        v.fromBufferAttribute(q, i).applyMatrix3(nm).normalize().toArray(N, i * 3);
        K.set(c ? [c.getX(i), c.getY(i), c.getZ(i)] : [1, 0, 0], i * 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(P, 3));
      g.setAttribute("normal", new THREE.BufferAttribute(N, 3));
      g.setAttribute("aoe", new THREE.BufferAttribute(K, 3));
      g.setIndex(g0.index!.clone());
      geo[n.replace(/\.\d+$/, "")] = g;
    });
    return new Man(geo, skin);
  }
  private constructor(geo: Record<string, THREE.BufferGeometry>, skin: Skin) {
    const add = (b: Bone, pieces: [string, keyof Skin][], flip = false) => {
      const h = new THREE.Group();
      h.matrixAutoUpdate = false;
      for (const [n, s] of pieces) {
        const m = new THREE.Mesh(geo[n], skin[s]);
        if (flip) m.scale.x = -1;
        m.castShadow = m.receiveShadow = true;
        h.add(m);
        this.meshes.push(m);
      }
      this.bones[b] = h;
      this.group.add(h);
    };
    add("pelvis", [["pelvis", "trouser"], ["sash", "sash"]]);
    add("chest", [["chest", "cloth"], ["muffler", "scarf"]]);
    add("head", [["head", "skin"], ["hair", "hair"], ["locks", "hair"]]);
    for (const s of ["l", "r"] as const) {
      add(`u${s}`, [["upper", "cloth"]], s === "r");
      add(`f${s}`, [["fore", "cloth"], ["wrist", "wrap"]], s === "r");
      add(`h${s}`, [["hand", "skin"]], s === "r");
      add(`t${s}`, [["thigh", "trouser"]], s === "r");
      add(`s${s}`, [["shin", "trouser"], ["shinwrap", "wrap"]], s === "r");
      add(`o${s}`, [["foot", "boot"]], s === "r");
    }
  }
  /** A bone from a down to b, its front turned towards `front`. */
  private bone(b: Bone, a: THREE.Vector3, to: THREE.Vector3, front: THREE.Vector3) {
    by.copy(a).sub(to).normalize();
    bx.crossVectors(by, front).normalize();
    bz.crossVectors(bx, by);
    this.bones[b].matrix.makeBasis(bx, by, bz).setPosition(a);
  }
  /** Two bones reaching from a to c, the joint pushed towards `hint`. Returns the joint. */
  private reach(a: THREE.Vector3, c: THREE.Vector3, l1: number, l2: number, hint: THREE.Vector3) {
    const d = c.clone().sub(a), L = Math.min(d.length(), (l1 + l2) * 0.9995);
    d.normalize();
    c.copy(a).addScaledVector(d, L);
    const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const up = hint.clone().addScaledVector(d, -hint.dot(d)).normalize();
    return a.clone().addScaledVector(d, x).addScaledVector(up, h);
  }
  pose(s: Stance) {
    const B = this.bones, P = B.pelvis.matrix;
    Q.setFromEuler(E.set(s.tilt, s.yaw, s.roll, "YXZ"));
    P.compose(s.hips, Q, bx.set(1, 1, 1));
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(Q), left = new THREE.Vector3(1, 0, 0).applyQuaternion(Q);
    this.hip.set(0.13, 0.1, 0.02).applyMatrix4(P);
    // ── legs ──
    for (const k of ["l", "r"] as const) {
      const sg = k === "l" ? 1 : -1, f = s[k], hip = new THREE.Vector3(sg * 0.088, -0.03, 0).applyMatrix4(P);
      const toe = new THREE.Vector3(Math.sin(f.yaw), 0, Math.cos(f.yaw)), ank = f.p.clone();
      const knee = this.reach(hip, ank, TH, SH, toe.clone().multiplyScalar(0.8).addScaledVector(fwd, 0.5).addScaledVector(left, sg * 0.18));
      const fr = toe.clone().add(fwd);
      this.bone(`t${k}`, hip, knee, fr);
      this.bone(`s${k}`, knee, ank, toe);
      Q2.setFromEuler(E.set(f.pitch, f.yaw, 0, "YXZ"));
      B[`o${k}`].matrix.compose(ank, Q2, bx.set(1, 1, 1));
    }
    // ── trunk ──
    const waist = new THREE.Vector3(0, 0.115, 0).applyMatrix4(P), Qc = Q.clone().multiply(Q2.setFromEuler(E.set(s.bend, s.turn, s.side, "YXZ")));
    const C = B.chest.matrix.compose(waist, Qc, bx.set(1, 1, 1)), nk = new THREE.Vector3(0, 0.362, 0.006).applyMatrix4(C);
    this.neck.copy(nk);
    B.head.matrix.compose(nk, Q2.setFromEuler(E.set(s.nod, s.look, 0, "YXZ")).premultiply(Qc), bx.set(1, 1, 1));
    // ── arms ──
    const cf = new THREE.Vector3(0, 0, 1).applyQuaternion(Qc), cl = new THREE.Vector3(1, 0, 0).applyQuaternion(Qc);
    for (const k of ["l", "r"] as const) {
      const sg = k === "l" ? 1 : -1, sh = new THREE.Vector3(sg * 0.186, 0.305, -0.008).applyMatrix4(C), h = k === "l" ? s.hl : s.hr;
      if (h) {
        const w = new THREE.Vector3().setFromMatrixPosition(h), hint = cl.clone().multiplyScalar(sg * 0.75).addScaledVector(Y, -0.9).addScaledVector(cf, -0.25);
        const el = this.reach(sh, w, UA, FA, hint), fr = new THREE.Vector3(0, 0, 1).transformDirection(h);
        this.bone(`u${k}`, sh, el, cf);
        this.bone(`f${k}`, el, w, fr);
        B[`h${k}`].matrix.copy(h).setPosition(w);
      } else {
        const sw = s.swing * sg, up = new THREE.Vector3(sg * 0.14, -1, sw * 0.62).applyQuaternion(Qc).normalize(), el = sh.clone().addScaledVector(up, UA);
        const lo = new THREE.Vector3(sg * 0.05, -1, sw * 0.62 + 0.24 + Math.max(0, sw) * 0.35).applyQuaternion(Qc).normalize(), w = el.clone().addScaledVector(lo, FA);
        this.bone(`u${k}`, sh, el, cf);
        this.bone(`f${k}`, el, w, cf);
        const side = cl.clone().multiplyScalar(-sg);
        by.copy(lo).negate();
        bx.copy(cf).multiplyScalar(1).addScaledVector(by, -cf.dot(by)).normalize();
        // palms to the thighs
        bz.crossVectors(bx, by);
        if (bz.dot(side) < 0) {
          bx.negate();
          bz.negate();
        }
        if (k === "r") {
          bx.negate();
          bz.crossVectors(bx, by).negate();
        }
        B[`h${k}`].matrix.makeBasis(k === "r" ? bx.negate() : bx, by, bz).setPosition(w);
      }
    }
    for (const b of Object.values(B)) b.matrixWorldNeedsUpdate = true;
  }
  dispose() {
    this.meshes.forEach((m) => m.geometry.dispose());
  }
}
const GX = new THREE.Vector3(), GE = new THREE.Vector3(), GW = new THREE.Vector3(), GP = new THREE.Vector3();
/** Where a wrist must be to hold the grip `at` metres behind the guard. */
export function holding(pose: Pose, at: number, hand: "l" | "r", from: THREE.Vector3, out: THREE.Matrix4, scale = 1) {
  GX.set(1, 0, 0).applyQuaternion(pose.q);
  GE.set(0, -1, 0).applyQuaternion(pose.q);
  GP.copy(pose.p).addScaledVector(GX, -at * scale);
  // knuckles forward along the edge, wrist back towards the shoulder
  GW.copy(GP).sub(from).normalize();
  GW.addScaledVector(GX, -GW.dot(GX)).normalize().multiplyScalar(0.8).addScaledVector(GE, 0.75).normalize();
  const sg = hand === "l" ? 1 : -1;
  bx.copy(GX).multiplyScalar(sg);
  by.copy(GW).negate();
  bz.crossVectors(bx, by).normalize();
  by.crossVectors(bz, bx).normalize();
  out.makeBasis(bx, by, bz);
  // the hollow of the fist
  GP.sub(bx.set(0, -0.062, 0.008).applyMatrix4(m4.copy(out)));
  return out.setPosition(GP);
}

/** A hand flat on something round: `out` points from its middle to the palm, `ahead` the way the fingers go. */
export function palm(ball: THREE.Vector3, out: THREE.Vector3, ahead: THREE.Vector3, r: number, m: THREE.Matrix4) {
  bz.copy(out).normalize().negate();
  by.copy(ahead).addScaledVector(bz, -ahead.dot(bz)).normalize().negate();
  bx.crossVectors(by, bz);
  GP.copy(ball).addScaledVector(bz, -(r + 0.026)).addScaledVector(by, 0.085);
  return m.makeBasis(bx, by, bz).setPosition(GP);
}

// ── choreography for the body ──────────────────────────────────────────────
export interface BodyKey {
  t: number;
  /** Where he stands, world. */
  p: [number, number, number];
  yaw: number;
  /** 0 standing .. 1 as low as he goes. */
  low?: number;
  /** Distance between the feet, front to back; negative leads with the right. */
  step?: number;
  bend?: number;
  turn?: number;
  side?: number;
  nod?: number;
  look?: number;
  /** Who is holding what. */
  hands?: "both" | "right" | "draw" | "none" | "left";
  /** Walks (or runs) from here to the next key rather than shifting his weight. */
  walk?: boolean;
  /** Metres off the ground. */
  air?: number;
}
const lerp = THREE.MathUtils.lerp, ease3 = (x: number) => x * x * (3 - 2 * x);
/** The scabbard's own place at the hip, as a pose. */
export function atHip(m: Man, out: Pose) {
  const P = m.bones.pelvis.matrix;
  const d = GX.set(0.24, -0.34, -1).transformDirection(P), e = GE.set(0.1, 1, -0.3).transformDirection(P);
  out.p.set(0.168, 0.118, 0.165).applyMatrix4(P);
  bz.crossVectors(e, d).normalize();
  by.crossVectors(bz, d);
  out.q.setFromRotationMatrix(m4.makeBasis(d, by, bz));
  return out;
}
const ax = new THREE.Vector3(), RZ = new THREE.Quaternion(), Z1 = new THREE.Vector3(0, 0, 1);
/** The sword k of the way out of a scabbard at pose s, along the blade's own curve. */
export function drawnFrom(s: Pose, k: number, out: Pose, length = 0.724, curve = 3.55) {
  const a = (k * length) / curve;
  out.p.copy(ax.set(-Math.sin(a) * curve, curve - Math.cos(a) * curve, 0).applyQuaternion(s.q)).add(s.p);
  out.q.copy(s.q).multiply(RZ.setFromAxisAngle(Z1, -a));
  return out;
}
export class Body {
  private S = newStance();
  private wl = new THREE.Matrix4();
  private wr = new THREE.Matrix4();
  private c = new THREE.Vector3();
  saya: Pose = { p: new THREE.Vector3(), q: new THREE.Quaternion(), draw: 0 };
  man: Man;
  keys: BodyKey[];
  ground: (x: number, z: number, y: number) => number;
  constructor(man: Man, keys: BodyKey[], ground: (x: number, z: number, y: number) => number = (_x, _z, y) => y) {
    this.man = man;
    this.keys = keys;
    this.ground = ground;
  }
  private hands: BodyKey["hands"] = "none";
  /** Which way he faces, the height of the floor under him, and how fast he's going. */
  yaw = 0;
  feet = 0;
  speed = 0;
  /** Turned aside from where the keys have him facing, and the foot he turns on lifted. */
  spin = 0;
  hop = 0;
  at(t: number, sword: Pose | null, time = 0) {
    this.stand(t, time);
    if (sword) this.hold(sword);
  }
  /** Pose him at time t, hands free; `saya` is then where the scabbard sits. */
  stand(t: number, time = 0) {
    const { keys, S } = this;
    let i = 0;
    while (i < keys.length - 1 && t >= keys[i + 1].t) i++;
    const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)], u = b === a ? 0 : THREE.MathUtils.clamp((t - a.t) / (b.t - a.t), 0, 1), k = ease3(u);
    const L = Math.hypot(b.p[0] - a.p[0], b.p[2] - a.p[2]), walk = !!a.walk && L > 0.3;
    let dy = b.yaw - a.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const mix = (n: "low" | "step" | "bend" | "turn" | "side" | "nod" | "look" | "air") => lerp(a[n] ?? 0, b[n] ?? 0, k);
    const low = mix("low"), step = mix("step"), breath = Math.sin(time * 1.7) * 0.004;
    const kp = walk ? (u < 0.12 ? (u * u) / 0.24 : u > 0.88 ? 1 - ((1 - u) * (1 - u)) / 0.24 : u - 0.06) / 0.88 : k;
    const x = lerp(a.p[0], b.p[0], kp), z = lerp(a.p[2], b.p[2], kp), y0 = lerp(a.p[1], b.p[1], kp), air = mix("air") + (walk ? 0 : 0);
    const head = walk ? Math.atan2(b.p[0] - a.p[0], b.p[2] - a.p[2]) : 0;
    const yaw = walk ? head + (Math.atan2(Math.sin(a.yaw - head), Math.cos(a.yaw - head)) * (1 - ease3(Math.min(1, u * 5)))) + Math.atan2(Math.sin(b.yaw - head), Math.cos(b.yaw - head)) * ease3(Math.max(0, u * 5 - 4)) : a.yaw + dy * k + this.spin;
    S.yaw = yaw;
    const fx = Math.sin(yaw), fz = Math.cos(yaw), lx = Math.cos(yaw), lz = -Math.sin(yaw);
    const stand = (f: Foot, sg: number, w: number) => {
      const wide = 0.095 + 0.05 * low + 0.04 * Math.min(1, Math.abs(step)), fr = sg * step * 0.5;
      const px = x + lx * sg * wide + fx * fr, pz = z + lz * sg * wide + fz * fr;
      f.p.set(lerp(f.p.x, px, w), lerp(f.p.y, this.ground(px, pz, y0) + ANKLE, w), lerp(f.p.z, pz, w));
      const back = fr < -0.12;
      f.yaw = yaw + (back ? sg * 0.75 : sg * 0.12);
      f.pitch = lerp(f.pitch, back ? Math.min(0.5, low * 0.45 * Math.abs(step)) : 0, w);
      f.p.y += w * Math.sin(f.pitch) * 0.1;
    };
    let speed = 0;
    if (walk) {
      const v = L / (b.t - a.t), run = THREE.MathUtils.smoothstep(v, 2.2, 4.2), n = Math.max(2, Math.round(L / lerp(0.7, 1.35, run))), d = L / n, s = kp * L, dx = (b.p[0] - a.p[0]) / L, dz = (b.p[2] - a.p[2]) / L;
      speed = v;
      for (const [f, sg, par] of [[S.l, 1, 0], [S.r, -1, 1]] as const) {
        // plants for this foot: every other multiple of the stride, starting and ending level
        const plants = [0];
        for (let j = 1; j <= n; j++) if (j % 2 === par) plants.push(j * d);
        if (plants[plants.length - 1] < L - 1e-3) plants.push(L);
        let j = 0;
        const lift = lerp(0.72, 0.42, run) * d, land = lerp(0.42, 0.28, run) * d;
        while (j < plants.length - 1 && s > plants[j + 1] - land) j++;
        const p0 = plants[j], p1 = plants[Math.min(j + 1, plants.length - 1)], off = Math.min(p0 + lift, p1 - land - 0.05), q = p1 > p0 ? THREE.MathUtils.clamp((s - off) / Math.max(1e-3, p1 - land - off), 0, 1) : 0;
        const e = q < 1e-4 ? 0 : ease3(q), at = lerp(p0, p1, e), px = a.p[0] + dx * at + lx * sg * 0.085, pz = a.p[2] + dz * at + lz * sg * 0.085;
        const gy = this.ground(px, pz, lerp(a.p[1], b.p[1], at / L)), up = Math.sin(Math.PI * Math.min(1, q * 1.02)) * lerp(0.1, 0.24, run);
        const toe = THREE.MathUtils.clamp((s - off + 0.3 * d) / (0.3 * d), 0, 1) * (q <= 0 ? 1 : 0);
        f.p.set(px, gy + ANKLE + Math.max(0, up) + 0.07 * toe * (p1 > p0 ? 1 : 0), pz);
        f.yaw = yaw + sg * 0.08;
        f.pitch = (p1 > p0 ? 0.55 * toe : 0) + (q > 0 ? lerp(0.75, -0.32, q) * Math.sin(Math.PI * Math.min(1, 0.35 + q * 0.65)) : 0);
      }
      S.hips.set(x, y0 + 0.895 - 0.10 * run + 0.022 * Math.cos((2 * Math.PI * s) / d) - low * 0.2, z);
      const g = (this.ground(x, z, y0) + y0) / 2;
      S.hips.y += g - y0;
      S.swing = Math.sin((Math.PI * s) / d) * lerp(0.42, 1.1, run) * (u < 0.1 ? u * 10 : u > 0.9 ? (1 - u) * 10 : 1);
      S.tilt = lerp(0.03, 0.3, run);
      S.roll = 0.02 * Math.sin((Math.PI * s) / d);
    } else {
      S.l.pitch = S.r.pitch = 0;
      stand(S.l, 1, 1);
      stand(S.r, -1, 1);
      // a shift of weight lifts whichever foot has furthest to go
      if (L > 0.12 && u > 0 && u < 1) (step >= 0 ? S.r : S.l).p.y += Math.sin(Math.PI * u) * 0.05;
      S.r.p.y += this.hop;
      S.hips.set(x + fx * step * 0.04, y0 + 0.9 - low * 0.27 - Math.abs(step) * 0.07 + breath * 0.5 + air, z + fz * step * 0.04);
      if (air > 0) {
        S.l.p.y += air * 0.85;
        S.r.p.y += air * 1.12;
        S.r.pitch += Math.min(0.9, air);
      }
      S.swing = lerp(S.swing, 0, 0.2);
      S.tilt = low * 0.12;
      S.roll = 0;
    }
    S.bend = mix("bend") + breath * 2 + Math.min(0.12, speed * 0.02);
    S.turn = mix("turn") - S.swing * 0.12;
    S.side = mix("side");
    S.nod = mix("nod");
    S.look = mix("look") + S.swing * 0.1;
    this.hands = (u < 0.5 ? a : b).hands ?? "none";
    this.yaw = yaw;
    this.feet = y0;
    this.speed = speed;
    S.hl = S.hr = null;
    this.man.pose(S);
    atHip(this.man, this.saya);
  }
  /** Turn his head a little further. */
  glance(look: number, nod: number) {
    this.S.look = THREE.MathUtils.clamp(this.S.look + look, -1.1, 1.1);
    this.S.nod += nod;
    this.man.pose(this.S);
  }
  grip(h: BodyKey["hands"]) {
    this.hands = h;
  }
  /** Or on something else. */
  reach(r: THREE.Matrix4 | null, l: THREE.Matrix4 | null = null) {
    if (r) this.S.hr = r;
    if (l) this.S.hl = l;
    this.man.pose(this.S);
  }
  /** Shift his weight a little: for standing about. */
  ease(o: { bend?: number; turn?: number; side?: number; low?: number }) {
    this.S.bend += o.bend ?? 0;
    this.S.turn += o.turn ?? 0;
    this.S.side += o.side ?? 0;
    this.S.hips.y -= o.low ?? 0;
    this.man.pose(this.S);
    atHip(this.man, this.saya);
  }
  /** Then put his hands on the sword. */
  hold(sword: Pose) {
    const { S, hands } = this;
    if (hands !== "none") {
      const C = this.c.setFromMatrixPosition(this.man.bones.chest.matrix).add(ax.set(0, 0.26, 0));
      if (hands !== "left") S.hr = holding(sword, 0.056, "r", C, this.wr);
      if (hands === "both") S.hl = holding(sword, 0.196, "l", C, this.wl);
      if (hands === "draw" || hands === "left") S.hl = holding(this.saya, -0.045, "l", C, this.wl);
      this.man.pose(S);
    }
  }
}
