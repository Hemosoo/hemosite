/**
 * Contact: fourteen blocks and a back wall, all painted with broken strokes.
 * From one brass ring in the floor, and only from there, the strokes line up
 * into an address. The paint is laid the way a painter would lay it standing
 * on that ring: projected from the eye, and stopping at the first thing it
 * meets. Lean with the pointer and it comes apart.
 */
import * as THREE from "three";
import { letter } from "../../stage/lettering";
import { loadPlace } from "../../stage/place";
import { look } from "../../stage/post";
import { mmToFov, path } from "../../stage/shot";
import { at } from "../../stage/screens";
import type { Ctx, LoadPlace } from "../../stage/types";
import { PERSON } from "../../content/profile";
import { film, STOPS } from "../script";
import { STAND, sun } from "./parts";
import { IN, page } from "../wall";

const AIM: [number, number, number] = [0, 2, 2.3];

export const load: LoadPlace = async (gl) => {
  const place = await loadPlace({ name: "view", paint: ["paint"], sighted: true, macro: { paint: 0.1, floor: 0.2, cast: 0.2 }, keys: [[0, 0, 7, 1], [0, 6, 7, 1], [0, -8, 7, 0.5]] }, gl);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.72, 0.86, 1.08).multiplyScalar(2.2);
  scene.add(place.group);
  sun(scene, place, 11.9, "#ffe6c4", [0, -0.5, 2], [10.4, 9], 3072);
  const L = look({ exposure: 0.7, contrast: 1.07, saturation: 1.04, bloom: 0.025, vignette: 0.1, ao: 0.85, aoR: 0.5 });

  // ── the painter's eye ──
  const [who, host] = PERSON.email.split("@"), tall = window.innerWidth / window.innerHeight < 0.9;
  const eye = at(place.info.eye as number[]), aimAt = at(AIM), W = 16, HH = 6.4;
  const mask = await letter([{ text: who, x: 0.08, y: 3.0, size: 3.4, weight: 700, track: -0.045 }, { text: `@${host}`, x: 0.0, y: 0.72, size: 3.02, weight: 700, track: -0.045 }], W, HH, 256);
  const cam = new THREE.PerspectiveCamera(40, W / HH, 0.5, 60);
  cam.position.copy(eye);
  cam.lookAt(aimAt);
  // how much of the resting frame the words fill
  const half = Math.tan((mmToFov(24) * Math.PI) / 360), wide = tall ? 0.47 : 0.8 * half * 1.72;
  cam.fov = (2 * Math.atan((wide / W) * HH) * 180) / Math.PI;
  cam.updateProjectionMatrix();
  // lifted a little above the middle, clear of the words on the page
  cam.projectionMatrix.elements[9] = tall ? 0.05 : -0.12;
  cam.updateMatrixWorld();
  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  place.u.uPaintM.value.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  place.u.uPaint.value = mask;
  place.u.uPaintC.value.setRGB(0.6, 0.052, 0.012);
  const dt = new THREE.WebGLRenderTarget(2048, 1024, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  scene.overrideMaterial = new THREE.ShaderMaterial({ vertexShader: "varying float z; void main(){ vec4 p = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); z = p.w; gl_Position = p; }", fragmentShader: "varying float z; void main(){ gl_FragColor = vec4(z); }" });
  const bg = scene.background, auto = gl.shadowMap.enabled;
  scene.background = null;
  gl.shadowMap.enabled = false;
  gl.setRenderTarget(dt);
  gl.setClearColor(0xffffff, 1);
  gl.clear();
  gl.render(scene, cam);
  gl.setRenderTarget(null);
  gl.setClearColor(0x000000, 1);
  gl.shadowMap.enabled = auto;
  scene.overrideMaterial = null;
  scene.background = bg;
  place.u.uPaintD.value = dt.texture;

  const enter = page(scene, [-6.8, -13.6, 0], L.exposure, "burst");
  const rest = STOPS[6].rests[0];
  const shot = path([
    { t: 0, pos: [-6.8, -13.6 - STAND, 1.5], at: [-6.8, -9, 1.5], mm: 24, ap: 0 },
    { t: 1.3, pos: [-6.8, -11.2, 1.5], at: [-4.5, -4, 1.8], mm: 24, ap: 0 },
    { t: 3.0, pos: [-6.4, -6.6, 1.55], at: [0.8, 0.4, 1.9], mm: 24, ap: 0.03 },
    { t: 4.6, pos: [-2.6, -8.3, 1.6], at: [-0.1, 1.6, 2.2], mm: 24, ap: 0.02 },
    { t: rest, pos: [0, -8.2, 1.62], at: AIM, mm: 24, ap: 0, rest: true },
  ]);
  // the ends of the painted words, for the link that lies over them
  const inv = cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(), corner = [[-1, 0.96], [1, -0.98]].map(([x, y]) => new THREE.Vector3(x, y, 0.5).applyMatrix4(inv).applyMatrix4(cam.matrixWorld)), p = new THREE.Vector3();
  return {
    scene, place, look: L, sway: 0.34, shot,
    update(c: Ctx) {
      enter.at(c.u - IN);
      const el = film.painted;
      if (el && c.u > rest - 1) {
        const [a, b] = corner.map((q) => p.copy(q).project(c.cam) && [p.x * 50 + 50, 50 - p.y * 50]);
        el.style.left = `${a[0]}%`;
        el.style.top = `${a[1]}%`;
        el.style.width = `${b[0] - a[0]}%`;
        el.style.height = `${b[1] - a[1]}%`;
      }
    },
    dispose: () => dt.dispose(),
  };
};
