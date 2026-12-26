/**
 * The first five seconds. Black; a guard, a scabbard's mouth. A thumb takes
 * up the slack. Then what gets cut is the black.
 */
import * as THREE from "three";
import { free, kata, newPose, type Pose } from "../blade/kata";
import { drawnFrom } from "../blade/man";
import { look } from "../stage/post";
import { clamp01, ease, path, setups, span, type Shot } from "../stage/shot";
import { placeUniforms } from "../stage/surface";
import type { PlaceScene } from "../stage/types";
import { lensCut, lensHold, pulse, shake } from "./acts/kit";
import type { Act } from "./rig";
import { OPENING } from "./script";

export const SPLIT = -1.62;
const CLICK = -3.5, DRAW = -2.72;

export class Opening {
  scene = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(40, 1, 0.02, 60);
  p: PlaceScene;
  private halves: THREE.Mesh[];
  private lights: THREE.DirectionalLight[];
  private env: THREE.Texture;
  private rt: THREE.WebGLRenderTarget;
  constructor(gl: THREE.WebGLRenderer) {
    // a black room with three soft boxes in it
    const room = new THREE.Scene(), box = (w: number, h: number, p: THREE.Vector3Tuple, k: number, c = "#ffffff") => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(...p);
      m.lookAt(0, 0, 0);
      room.add(m);
    };
    box(5, 0.5, [0.5, 4, 1.6], 9, "#fff2e2");
    box(0.35, 4.4, [-4, 0.6, 2.4], 7, "#cfe0ff");
    box(1.2, 0.25, [3.4, -1.4, -3], 3, "#8fb0ff");
    // what the flat of the blade sees
    box(4.2, 0.5, [2.4, -3.0, -0.5], 10, "#dfe9ff");
    box(2.8, 1.3, [1.2, -3.7, -1.2], 4.5, "#e6eeff");
    box(3.0, 0.16, [0.4, -3.4, 0.9], 6, "#ffe9cf");
    const pm = new THREE.PMREMGenerator(gl);
    this.rt = pm.fromScene(room, 0.02);
    this.env = this.rt.texture;
    pm.dispose();
    const key = new THREE.DirectionalLight("#fff0dc", 0), rim = new THREE.DirectionalLight("#9dbdff", 0);
    key.position.set(0.3, 1.4, 1);
    rim.position.set(-0.7, 0.5, -1.2);
    this.lights = [key, rim];
    this.scene.add(key, rim);
    this.halves = [1, -1].map((s) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(40, 20).translate(0, 10, 0), new THREE.ShaderMaterial({
        uniforms: { k: { value: 0 } },
        vertexShader: "varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        // black, with a tooth to it, and the light it was holding back along the lip
        fragmentShader: `varying vec2 v; uniform float k; float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main(){ float d = v.y; vec3 c = vec3(.0022, .0025, .0036) * (.7 + .6 * h(floor(v * 90.))); c += vec3(1.1, 1.8, 3.8) * (exp(-d * 95.) * 2.2 + exp(-d * 9.) * .07) * k; gl_FragColor = vec4(c, 1.); }`,
      }));
      m.scale.y = s;
      (m.material as THREE.ShaderMaterial).side = THREE.DoubleSide;
      m.renderOrder = -5;
      m.frustumCulled = false;
      this.scene.add(m);
      return m;
    });
    const S: Pose = newPose();
    const shot = setups(
      [-99, path([
        { t: OPENING, pos: [-0.17, -0.235, 0.085], at: [0.012, 0, 0.004], mm: 46, ap: 0.5, focus: 0.29 },
        { t: DRAW, pos: [-0.115, -0.235, 0.075], at: [0.022, 0, 0.004], mm: 46, ap: 0.5, focus: 0.28, rest: true },
        { t: DRAW + 0.3, pos: [-0.14, -0.27, 0.08], at: [-0.05, 0, 0.01], mm: 38, ap: 0.4, focus: 0.29 },
      ])],
      [DRAW + 0.24, path([
        { t: DRAW + 0.24, pos: [0, -3, 1], at: [0, 0, 1], mm: 30 },
        { t: 0, pos: [0, -3, 1], at: [0, 0, 1], mm: 30, rest: true },
      ])],
    );
    const k = kata([
      free([-99, CLICK], (_u, o) => void drawnFrom(S, 0, o)),
      free([CLICK, CLICK + 0.07], (u, o) => void drawnFrom(S, 0.022 * u, o)),
      free([DRAW, DRAW + 0.24], (u, o) => void drawnFrom(S, 0.022 + 1.1 * u * u * u, o)),
      lensHold(shot, [DRAW + 0.25, -2.1], [0.34, 0.12, -1.25], [0.62, 0.78, 0.05], [-0.8, 0.5, 0]),
      lensCut(shot, { t: [-1.98, -1.28], c: [0.42, -0.46, -0.86], from: [0.7, 1, 0.1], through: [-0.8, 0.5, -0.1], r: 0.42, hit: 0.52, past: 1.1, lag: 0.8 }),
    ]);
    const act: Act = {
      home: [0.5, 0],
      pose: (u, o) => void k.at(u, o),
      loose: () => 0,
      man: (u) => (u < DRAW + 0.24 ? { see: "glass", saya: S } : null),
      scab: () => 1,
      aura: (u) => 0.9 * ease(span(u, -2.3, -1.9)),
      wake: () => 0,
      hide: (u) => u < DRAW,
      glint: (u) => (u > CLICK && u < DRAW ? (u - CLICK) * 0.05 : u > -2.2 && u < -1.6 ? (u + 2.2) * 1.6 : -9),
    };
    this.p = {
      scene: this.scene, place: { env: this.env, u: placeUniforms(), baked: [] } as unknown as PlaceScene["place"], act, shot, steel: 1.25,
      look: look({ exposure: 1.35, contrast: 1.16, saturation: 1, shadows: [0, 0, 0.004], highlights: [0.003, 0.002, 0], bloom: 0.08, vignette: 0.34 }),
      update: () => {},
    };
  }
  /** Place the camera and the two halves of the dark; returns the shot. */
  set(u: number, aspect: number, sh: Shot) {
    const { cam } = this;
    this.p.shot(u, sh);
    cam.fov = (2 * Math.atan(Math.tan((sh.fov * Math.PI) / 360) * (aspect < 1.5 ? Math.pow(1.5 / aspect, 0.62) : 1)) * 180) / Math.PI;
    cam.aspect = aspect;
    cam.position.copy(sh.pos);
    cam.lookAt(sh.at);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    const up = ease(span(u, OPENING + 0.15, OPENING + 1.1));
    this.lights[0].intensity = 4.2 * up;
    this.lights[1].intensity = 3.2 * up;
    this.p.steel = 1.25 * up;
    const d = u - SPLIT, a = 0.44, g = 0.004 * clamp01(d / 0.05) + 3.4 * Math.pow(clamp01((d - 0.34) / (-SPLIT - 0.3)), 2.3), nx = -Math.sin(a), ny = Math.cos(a);
    this.halves.forEach((m, i) => {
      const s = i ? -1 : 1;
      m.visible = d >= 0;
      m.position.set(nx * g * s + Math.cos(a) * 0.35 * s * g, 1 + ny * g * s + Math.sin(a) * 0.35 * s * g, -1.4);
      m.rotation.z = a + s * 0.07 * g;
      (m.material as THREE.ShaderMaterial).uniforms.k.value = Math.exp(-d * 1.5);
    });
    return sh;
  }
  ink(u: number, s: Parameters<NonNullable<Act["ink"]>>[1]) {
    s.bars = 0.085 * (1 - ease(span(u, -0.8, -0.1)));
    s.smear = 0.05 * pulse(u, SPLIT, 0.1, 0.2);
    shake(s, u - SPLIT, 0.012);
    shake(s, u - CLICK, 0.0025);
  }
  dispose() {
    this.rt.dispose();
    this.halves.forEach((m) => (m.geometry.dispose(), (m.material as THREE.Material).dispose()));
  }
}
