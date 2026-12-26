/**
 * Contact: fourteen blocks and a back wall, all painted with broken strokes.
 * From one brass ring in the floor, and only from there, the strokes line up
 * into an address. The paint is laid the way a painter would lay it standing
 * on that ring: projected from the eye, and stopping at the first thing it
 * meets. Lean with the pointer and it comes apart.
 *
 * The sword gets there first. Three strokes and every block in the room is in
 * pieces, hanging where they were thrown; then, slowly, it's put away, and on
 * the click of the guard they all go home and the address reads. After that
 * it stays in its scabbard: a stroke of yours is a draw, a cut and a click.
 */
import * as THREE from "three";
import { letter } from "../../stage/lettering";
import { loadPlace } from "../../stage/place";
import { look } from "../../stage/post";
import { free, kata, type Pose } from "../../blade/kata";
import { plain } from "../../blade/slice";
import { ease, mmToFov, newShot, path, span, type Shot } from "../../stage/shot";
import { at } from "../../stage/screens";
import type { Ctx, LoadPlace } from "../../stage/types";
import { PERSON } from "../../content/profile";
import { film, STOPS } from "../script";
import { Cuts } from "../cuts";
import { also } from "../gold";
import { holdAt, impact, jolt, openers, raised, strike, yours } from "../moves";
import { drawn, IAI, type Act } from "../rig";
import type { Strip } from "../strip";
import { motor, STAND, sun } from "./parts";
import { IN, page } from "../wall";

const AIM: [number, number, number] = [0, 2, 2.3];

export const load: LoadPlace = async (gl) => {
  const place = await loadPlace({ name: "view", paint: ["paint"], sighted: true, macro: { paint: 0.1, floor: 0.2, cast: 0.2 }, keys: [[0, 0, 7, 1], [0, 6, 7, 1], [0, -8, 7, 0.5]] }, gl);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.72, 0.86, 1.08).multiplyScalar(2.2);
  scene.add(place.group);
  sun(scene, place, 11.9, "#ffe6c4", [0, -0.5, 2], [10.4, 9], 3072);
  const L = look({ exposure: 0.7, contrast: 1.07, saturation: 1.04, bloom: 0.025, vignette: 0.1, ao: 0.85, aoR: 0.5 });

  // the blocks, one by one, out of the room they were baked with; the paint stays where it was laid
  const blocks = apart(place.baked.filter((m) => (m.material as THREE.Material).name === "paint"));
  place.group.add(...blocks);
  also(place.mats[Object.keys(place.mats).find((k) => k.startsWith("paint:"))!] as THREE.MeshStandardMaterial, "rest", (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRest;").replace("#include <begin_vertex>", "#include <begin_vertex>\n vRest = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vRest;").replace("uPaintM * vec4(vWP, 1.)", "uPaintM * vec4(vRest, 1.)");
  });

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
  // ── three strokes, and a click ──
  const T = [3.5, 3.86, 4.16], CLICK = 5.62;
  const lines = ([[[-5.6, 1.6, 1.0], [5.8, 1.6, 3.0]], [[5.6, 1.6, 1.1], [-5.6, 1.6, 2.9]], [[-5.8, 1.6, 2.25], [5.8, 1.6, 1.75]]] as [number, number, number][][]).map((l) => l.map((p) => at(p)));
  const cuts = new Cuts(place, blocks, { gap: 0.24, slip: 0.36, line: 0.011, hold: IAI.click - 0.36, shut: 0.16 });
  const made = lines.map(([a, b], i) => {
    const way = b.clone().sub(a).normalize(), pl = new THREE.Plane().setFromCoplanarPoints(a, b, a.clone().add(new THREE.Vector3(0.04 * (i - 1), 0.05, -1)));
    if (pl.normal.y < 0) pl.negate();
    return cuts.cut(pl, way, { fixed: true, D: pl.normal.clone().multiplyScalar([0.42, 0.36, 0.3][i]).addScaledVector(way, [0.55, 0.5, -0.45][i]).add(new THREE.Vector3(0, 0, [0.22, -0.15, 0.1][i])), under: [0.12, 0.35, 0.5][i] })!;
  });
  cuts.warm(scene);
  /** Where the scabbard is worn, in the eye's space: low on the left, its mouth towards you. */
  const hip = (o: Pose) => {
    const slim = innerWidth / innerHeight < 0.9;
    o.p.set(slim ? -0.06 : 0.12, slim ? -0.4 : -0.33, -1.0);
    o.q.setFromEuler(new THREE.Euler(0.5, 0.34, Math.PI + 0.2, "ZYX")).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI));
    o.s = 0.6;
    o.draw = 0;
    return o;
  };
  const worn = (u: number, k: number, o: Pose) => {
    drawn(hip(H), k, o);
    shot(u, sh);
    M.lookAt(sh.pos, sh.at, UP);
    Q.setFromRotationMatrix(M);
    o.p.applyQuaternion(Q).add(sh.pos);
    o.q.premultiply(Q);
    return o;
  };
  const H = { p: new THREE.Vector3(), q: new THREE.Quaternion(), draw: 0, s: 1 }, sh = newShot(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const into = (u: number) => (u < CLICK - 0.5 ? 1 - 0.94 * motor((u - 4.72) / (CLICK - 0.5 - 4.72)) : 0.06 * (1 - ease(span(u, CLICK - 0.05, CLICK))));
  const move = kata([
    ...openers(enter, shot, IN),
    raised(shot, [T[0] - 0.8, T[0] - 0.4], true),
    strike(shot, T[0], lines[0][0], lines[0][1], { s: 3, near: 0.55, len: 0.4, past: 0.8 }),
    strike(shot, T[1], lines[1][0], lines[1][1], { s: 3, near: 0.55, len: 0.3, past: 0.8 }),
    strike(shot, T[2], lines[2][0], lines[2][1], { s: 3, near: 0.55, len: 0.3, past: 0.9 }),
    free([4.72, 9], (_x, o, u) => void worn(u, into(u), o)),
  ]);
  const act: Act = {
    pose: (u, o) => void move.at(u, o),
    saya: (u, o) => {
      if (u < 4.2) return false;
      worn(u, 0, o);
      // it's brought up from below
      o.p.y -= 0.6 * (1 - ease(span(u, 4.2, 4.7)));
      return true;
    },
    iai: (o) => void hip(o),
    loose: yours([[-1, 1.1], [T[0] - 0.75, 5.75]], 0.3),
    home: [0, 0],
    aura: (u) => (u > 5 ? 0 : 0.75),
    wake: (u) => (u > 4.6 ? 0 : 0.8),
    glint: (u) => (u > CLICK - 0.5 && u < CLICK + 0.4 ? (u - CLICK + 0.12) * 3 : -9),
    // two quick ones, the last with its three drawings, and the guard coming home
    holds: [holdAt(T[0], 0.07, 0.2), holdAt(T[1], 0.07, 0.2), holdAt(T[2], 0.04), { a: T[2] + 0.04, b: T[2] + 0.55, s: 0.7 }, holdAt(CLICK, 0.07, 0.2)],
    invites: [{ at: at([2.4, 1.5, 4.3]), tilt: -4 }],
    ink(u, s) {
      T.forEach((t, i) => {
        impact(s, u - t, { len: i === 2 ? 0.05 : 0.07, first: 0.03 });
        jolt(s, u - t, 0.008);
      });
      impact(s, u - CLICK, { len: 0.07, first: 0.05, lines: 0 });
      jolt(s, u - CLICK, 0.014);
    },
    cut: ({ plane, along }) => void cuts.cut(plane, along),
  };
  const s0 = newShot(), s1 = newShot(), s2 = newShot();
  const strip = (u: number): Strip | null => {
    const d = u - T[2];
    if (d < 0.04 || d > 0.6) return null;
    shot(u, s0);
    const near = (o: Shot, p: [number, number, number], a: [number, number, number], fov: number) => Object.assign(o, { pos: at(p), at: at(a), fov, roll: 0 });
    near(s1, [-3.6 + d * 0.4, -2.4, 1.0], [-1.0, 1.6, 2.5], 44);
    near(s2, [5.4 - d * 0.4, -3.6, 1.1], [2.2, 0.8, 2.4], 42);
    return { k: Math.min(ease(span(d, 0.04, 0.1)), 1 - ease(span(d, 0.5, 0.6))), cuts: [[0, 0.56, 1, 0.42], [0.55, 0, 0.42, 1]], shots: [s0, s1, s2], inked: [0, 1, d < 0.24 ? 1 : 0] };
  };
  // the ends of the painted words, for the link that lies over them
  const inv = cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(), corner = [[-1, 0.96], [1, -0.98]].map(([x, y]) => new THREE.Vector3(x, y, 0.5).applyMatrix4(inv).applyMatrix4(cam.matrixWorld)), p = new THREE.Vector3();
  return {
    scene, place, look: L, sway: 0.34, shot, act, strip,
    update(c: Ctx) {
      const u = c.u;
      enter.at(u - IN);
      const home = u < CLICK ? 0 : ease(span(u, CLICK, CLICK + 0.13));
      made.forEach((k, i) => {
        const d = u - T[i];
        k.open = d < 0 ? 0 : (0.14 * (1 - Math.exp(-d / 0.02)) + 0.86 * motor((d - 0.12) / 1.1) + 0.03 * Math.sin(u * 1.3 + i * 2) * ease(span(d, 0.5, 1.5))) * (1 - home);
        k.seam = ease(span(u, CLICK + 0.1, CLICK + 0.3));
      });
      place.group.updateMatrixWorld();
      cuts.update(c.dt);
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

/** Pull the free-standing blocks out of the baked room, each its own mesh in the room's own metres. */
const BLOCKS = [[-6.3, 5.6, 1.5, 0.5, 4.6], [-4.4, 1.2, 0.9, 0.9, 3.5], [-3.2, 6.6, 1.1, 0.4, 5.4], [-2.15, -1.6, 0.5, 0.5, 2.7], [-1.3, 3.4, 1.3, 0.45, 4.3], [0.2, 0.2, 0.6, 0.6, 3.1], [1.0, 6.0, 1.7, 0.5, 5.2], [2.15, -2.3, 0.42, 0.42, 2.45], [2.9, 2.6, 1.0, 0.5, 3.9], [4.5, 5.2, 1.2, 1.2, 4.7], [4.35, 0.3, 0.7, 0.7, 3.2], [6.6, 3.2, 1.6, 0.5, 4.4], [-6.0, -1.0, 0.7, 0.7, 2.9], [6.3, -1.6, 0.55, 0.55, 2.6]];
function apart(from: THREE.Mesh[]) {
  const out: THREE.Mesh[] = [], v = new THREE.Vector3();
  for (const m of from) {
    m.updateWorldMatrix(true, false);
    // packed positions become plain metres
    const g = plain(m.geometry), P = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < P.length / 3; i++) v.fromBufferAttribute(g.attributes.position as THREE.BufferAttribute, i).applyMatrix4(m.matrixWorld).toArray(P, i * 3);
    g.setAttribute("position", new THREE.BufferAttribute(P, 3));
    const ix = g.index ? Array.from(g.index.array) : Array.from({ length: P.length / 3 }, (_, i) => i), lists: number[][] = BLOCKS.map(() => []), rest: number[] = [];
    for (let t = 0; t < ix.length; t += 3) {
      const x = (P[ix[t] * 3] + P[ix[t + 1] * 3] + P[ix[t + 2] * 3]) / 3, y = -(P[ix[t] * 3 + 2] + P[ix[t + 1] * 3 + 2] + P[ix[t + 2] * 3 + 2]) / 3, z = (P[ix[t] * 3 + 1] + P[ix[t + 1] * 3 + 1] + P[ix[t + 2] * 3 + 1]) / 3;
      const k = BLOCKS.findIndex(([X, Y, w, d, h]) => Math.abs(x - X) < w / 2 + 0.01 && Math.abs(y - Y) < d / 2 + 0.01 && z > -0.02 && z < h + 0.01);
      (k < 0 ? rest : lists[k]).push(ix[t], ix[t + 1], ix[t + 2]);
    }
    g.setIndex(rest);
    m.geometry = g;
    m.matrixAutoUpdate = false;
    m.matrix.copy(m.parent!.matrixWorld).invert();
    m.matrixWorldNeedsUpdate = true;
    g.computeBoundingSphere();
    g.computeBoundingBox();
    for (const l of lists) {
      if (!l.length) continue;
      const b = new THREE.BufferGeometry(), map = new Map<number, number>(), ids: number[] = [], idx = l.map((i) => {
        if (!map.has(i)) map.set(i, ids.push(i) - 1);
        return map.get(i)!;
      });
      for (const [name, a] of Object.entries(g.attributes)) {
        const o = new Float32Array(ids.length * a.itemSize);
        ids.forEach((i, k) => { for (let c = 0; c < a.itemSize; c++) o[k * a.itemSize + c] = a.getComponent(i, c); });
        b.setAttribute(name, new THREE.BufferAttribute(o, a.itemSize));
      }
      b.setIndex(idx);
      const x = new THREE.Mesh(b, m.material);
      x.castShadow = x.receiveShadow = true;
      out.push(x);
    }
  }
  return out;
}
