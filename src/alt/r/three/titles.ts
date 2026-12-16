/**
 * Each stop's name as an object in the scene: solid 3D letters in the site's
 * wide display face, woven through the set piece (some in front of it, some
 * behind), with an inked outline and a brush stroke of the stop's colour
 * hung behind them, the anime title card's highlight, now in depth.
 *
 * The letters are part of the piece, so the sword's cut splits them along
 * the same plane. They form out of embers as the sword arrives and burn away
 * into embers after the cut (see dissolve()), and their glyphs are sampled so
 * the embers know where each letter is.
 */
import * as THREE from "three";
import { layout } from "./letters";
import { rng } from "./world";

export interface TitleSpec {
  lines: string[];
  /** Cap height, world units. */
  cap: number;
  /** Height of the first line's centre, in the piece's frame. */
  y: number;
  /** Depth of each letter (toward the viewer is −z in the piece's frame). */
  z: (i: number, n: number) => number;
  /** A little turn per letter, so the word reads as a thing in space. */
  turn?: number;
}

export interface Title {
  root: THREE.Group;
  /** Particle targets on the glyph faces, in the piece's frame: xyz, then each point's place along the word (0..1). */
  local: Float32Array;
  order: Float32Array;
  /** The word's line, in the piece's frame, for the order letters form and burn in. */
  start: THREE.Vector3;
  end: THREE.Vector3;
}

function brushTexture(colour: THREE.Color) {
  const W = 1024;
  const H = 160;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d")!;
  const r = rng(17);
  const col = `rgb(${Math.round(colour.r * 255)},${Math.round(colour.g * 255)},${Math.round(colour.b * 255)})`;
  x.fillStyle = col;
  // A dry-brush stroke: a core, ragged bristle streaks, and torn ends.
  x.beginPath();
  x.moveTo(30, H * 0.5);
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    x.lineTo(30 + t * (W - 80), H * (0.22 + 0.05 * Math.sin(t * 9)) + r() * 8);
  }
  for (let i = 40; i >= 0; i--) {
    const t = i / 40;
    x.lineTo(30 + t * (W - 80) + r() * 10, H * (0.8 + 0.04 * Math.cos(t * 7)) - r() * 8);
  }
  x.closePath();
  x.fill();
  for (let i = 0; i < 70; i++) {
    const y = H * (0.18 + r() * 0.66);
    const x0 = W * (0.55 + r() * 0.35);
    x.globalAlpha = 0.5 + r() * 0.5;
    x.fillRect(x0, y, W - 30 - x0 - r() * 60, 1 + r() * 3);
  }
  x.globalAlpha = 1;
  x.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 260; i++) {
    x.beginPath();
    x.arc(r() * W, r() * H, 1 + r() * 4, 0, Math.PI * 2);
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * The letters. They face the piece's approach side (−z, where the sword and
 * the camera come from) and read left to right from there.
 */
export function makeTitle(spec: TitleSpec, colour: THREE.Color, samples: number, seed: number): Title {
  const root = new THREE.Group();
  root.name = "titleRoot";
  // Turned to face −z; its +x is then the reading direction as seen from −z.
  const row = new THREE.Group();
  row.rotation.y = Math.PI;
  root.add(row);

  const face = new THREE.MeshStandardMaterial({
    color: "#f3eee6",
    roughness: 0.32,
    metalness: 0.2,
    emissive: colour.clone().multiplyScalar(0.5),
    emissiveIntensity: 0.35,
    side: THREE.DoubleSide,
  });
  face.userData.noInner = true;
  const ink = new THREE.MeshBasicMaterial({ color: "#06050a", side: THREE.BackSide });
  ink.userData.noInner = true;

  const lines = spec.lines.map((t) => layout(t));
  const placed: { g: { pts: Float32Array }; obj: THREE.Object3D; line: number; idx: number }[] = [];
  let n = 0;
  lines.forEach((l) => (n += l.letters.length));
  let idx = 0;
  let maxW = 0;
  lines.forEach((l, li) => {
    maxW = Math.max(maxW, l.width * spec.cap);
    l.letters.forEach((L) => {
      if (!L.g) return;
      const holder = new THREE.Group();
      // The row is turned to face −z, so its +z is toward the viewer: depths flip sign.
      holder.position.set(L.x * spec.cap, spec.y - li * spec.cap * 1.22, -spec.z(idx, n));
      holder.rotation.y = (spec.turn ?? 0.1) * (idx % 2 === 0 ? 1 : -1);
      holder.scale.setScalar(spec.cap);
      const m = new THREE.Mesh(L.g.geo, face);
      m.name = "title";
      m.position.y = -0.5;
      const hull = new THREE.Mesh(L.g.geo, ink);
      hull.name = "title";
      hull.scale.set(1.05, 1.05, 1.18);
      hull.position.y = -0.5 * 1.05;
      holder.add(hull, m);
      row.add(holder);
      placed.push({ g: L.g, obj: holder, line: li, idx });
      idx++;
    });
  });

  // The brush stroke, hung behind the first line and tilted, a little wavy.
  const bw = maxW * 1.14;
  const bh = spec.cap * 0.95;
  const bg = new THREE.PlaneGeometry(bw, bh, 24, 1);
  const bp = bg.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bp.count; i++) {
    const xx = bp.getX(i) / bw;
    bp.setZ(i, Math.sin(xx * 5.5) * 0.12 * spec.cap);
    bp.setY(i, bp.getY(i) + Math.sin(xx * 3.1 + 1) * 0.06 * spec.cap);
  }
  bg.computeVertexNormals();
  const brush = new THREE.Mesh(
    bg,
    new THREE.MeshBasicMaterial({
      map: brushTexture(colour),
      color: new THREE.Color(1.25, 1.25, 1.25),
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    })
  );
  brush.name = "title";
  // Behind every letter, as the viewer sees it.
  let zBack = Infinity;
  placed.forEach((p) => (zBack = Math.min(zBack, p.obj.position.z)));
  brush.position.set(0, spec.y - spec.cap * 0.05, zBack - 0.32 * spec.cap);
  brush.rotation.z = -0.05;
  row.add(brush);

  // Particle targets, spread over the letters in proportion.
  root.updateMatrixWorld(true);
  const r = rng(seed);
  const local = new Float32Array(samples * 3);
  const order = new Float32Array(samples);
  const v = new THREE.Vector3();
  const startW = row.localToWorld(new THREE.Vector3(-maxW / 2, spec.y, 0));
  const endW = row.localToWorld(new THREE.Vector3(maxW / 2, spec.y, 0));
  for (let i = 0; i < samples; i++) {
    const p = placed[i % placed.length];
    const pts = p.g.pts;
    const j = Math.floor(r() * (pts.length / 2)) * 2;
    v.set(pts[j], pts[j + 1] - 0.5, (r() - 0.5) * 0.3);
    p.obj.localToWorld(v);
    local.set([v.x, v.y, v.z], i * 3);
    order[i] = (p.idx + r() * 0.9) / Math.max(1, n);
  }
  return { root, local, order, start: startW, end: endW };
}

/** Shared uniforms for one title's form/burn. */
export function titleUniforms(colour: THREE.Color) {
  return {
    uForm: { value: 0 },
    uDis: { value: 0 },
    uHot: { value: 0 },
    uTime: { value: 0 },
    uEdge: { value: colour.clone().multiplyScalar(3.2) },
    uStart: { value: new THREE.Vector3() },
    uDir: { value: new THREE.Vector3(1, 0, 0) },
    uLen: { value: 1 },
  };
}
export type TitleUniforms = ReturnType<typeof titleUniforms>;

const NOISE = /* glsl */ `
  uniform float uForm; uniform float uDis; uniform float uHot; uniform float uTime;
  uniform vec3 uEdge; uniform vec3 uStart; uniform vec3 uDir; uniform float uLen;
  varying vec3 vRW;
  float th(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
  float tn(vec3 p){ vec3 i=floor(p); vec3 f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(mix(th(i),th(i+vec3(1,0,0)),f.x),mix(th(i+vec3(0,1,0)),th(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(th(i+vec3(0,0,1)),th(i+vec3(1,0,1)),f.x),mix(th(i+vec3(0,1,1)),th(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float tEdge(){
    float d = clamp(dot(vRW - uStart, uDir) / uLen, 0.0, 1.0);
    float m = 0.62 * d + 0.38 * tn(vRW * 3.2 + vec3(0.0, uTime * 0.15, 0.0));
    float lo = uDis * 1.3 - 0.15;
    float hi = uForm * 1.3 - 0.15;
    if (m < lo || m > hi) discard;
    return min(m - lo, hi - m);
  }
`;

/**
 * Letters that form and burn: everything is drawn only between the burn and
 * the form thresholds, with a hot rim at both, and the inside of a cut letter
 * glows. Applied to the cut copies' materials (cloning doesn't carry it).
 */
export function dissolve(mat: THREE.Material, U: TitleUniforms) {
  const basic = (mat as THREE.MeshBasicMaterial).isMeshBasicMaterial;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRW;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvRW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\n${NOISE}`);
    if (basic) {
      sh.fragmentShader = sh.fragmentShader.replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nfloat tE = tEdge();");
      sh.fragmentShader = sh.fragmentShader.replace(
        "#include <opaque_fragment>",
        "outgoingLight = mix(outgoingLight, uEdge, 1.0 - smoothstep(0.0, 0.05, tE));\n#include <opaque_fragment>"
      );
    } else {
      sh.fragmentShader = sh.fragmentShader.replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nfloat tE = tEdge();");
      sh.fragmentShader = sh.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance += uEdge * (1.0 - smoothstep(0.0, 0.06, tE)) * 1.6;\nif (!gl_FrontFacing) totalEmissiveRadiance += uEdge * uHot * 0.45;"
      );
    }
  };
  mat.customProgramCacheKey = () => (basic ? "title-basic" : "title-std");
  mat.needsUpdate = true;
}
