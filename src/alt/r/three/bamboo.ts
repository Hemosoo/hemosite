/**
 * A moonlit bamboo grove the sword flies through: thousands of instanced
 * stalks with leaf sprigs, all bending in one travelling wind (computed from
 * world position, so a gust rolls across the grove and the leaves move with
 * their stalk). Clearings open around each set piece so the camera can work.
 *
 * Some stalks stand right on the sword's line. As the blade passes, each is
 * severed at the height of the cut: the stump keeps a hot ring in the stop's
 * colour for a while, and the top, crown and all, topples away.
 *
 * Also here: leaves drifting down through the air around the camera.
 */
import * as THREE from "three";
import { GROUND_Y, PATH, rng } from "./world";
import { injectCompile, uvGrid } from "./compile";

const UP = new THREE.Vector3(0, 1, 0);

/** The wind, shared by stalks, crowns and toppling tops. */
const WIND_VERT = /* glsl */ `
  vec4 wPos = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
  float hgt = clamp((wPos.y - ${GROUND_Y.toFixed(2)}) / 14.0, 0.0, 1.0);
  vec2 base = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
  float ph = dot(base, vec2(0.11, 0.07));
  float gust = 0.6 + 0.4 * sin(uWindT * 0.23 + base.y * 0.02);
  vec2 sway = vec2(sin(uWindT * 0.8 + ph) + 0.35 * sin(uWindT * 2.1 + ph * 1.9),
                   0.55 * cos(uWindT * 0.63 + ph * 1.3)) * 0.38 * gust * hgt * hgt;
  wPos.xz += sway;
  // A song: rings of sound rolling out from the stage push the stalks back.
  if (uRing.w > 0.001) {
    vec2 rd = base - uRing.xy;
    float rr = length(rd);
    float wave = sin(rr * 0.85 - uRing.z * 3.2) * exp(-rr * 0.07) * smoothstep(1.5, 4.0, rr);
    wPos.xz += (rd / max(rr, 0.001)) * wave * uRing.w * hgt * 0.55;
  }
  vec4 mvPosition = viewMatrix * wPos;
  gl_Position = projectionMatrix * mvPosition;
`;

/**
 * The wind, and (near the Projects station) the render pipeline's stages:
 * the grove there is drawn as wireframe until the sword's front passes
 * (see compile.ts). `grid` is the mesh's own segment grid, for the wires.
 */
/** The stage's sound rings (x, z, phase, strength), shared by every stalk. */
export const RING = { value: new THREE.Vector4(0, 0, 0, 0) };

function windy(mat: THREE.MeshStandardMaterial, uTime: { value: number }, grid: [number, number], key: string) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uWindT = uTime;
    sh.uniforms.uRing = RING;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uWindT;\nuniform vec4 uRing;")
      .replace("#include <project_vertex>", WIND_VERT);
    injectCompile(sh, { worldPos: "wPos.xyz", line: uvGrid(grid[0], grid[1]) });
  };
  mat.customProgramCacheKey = () => `bamboo-wind-compile-${key}`;
}

/** The shadow a windy mesh casts, bending with it (and cut out like its leaves). */
function windyDepth(uTime: { value: number }, map: THREE.Texture | null, alphaTest: number, key: string) {
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest, side: map ? THREE.DoubleSide : THREE.FrontSide });
  d.onBeforeCompile = (sh) => {
    sh.uniforms.uWindT = uTime;
    sh.uniforms.uRing = RING;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uWindT;\nuniform vec4 uRing;")
      .replace("#include <project_vertex>", WIND_VERT);
  };
  d.customProgramCacheKey = () => `bamboo-wind-depth-${key}`;
  return d;
}

/** A stalk of unit height and radius: base at 0, swollen nodes, 7 segments. */
function stalkGeometry(lite: boolean) {
  const g = new THREE.CylinderGeometry(1, 1, 1, lite ? 6 : 8, lite ? 10 : 16, true);
  g.translate(0, 0.5, 0);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const f = (y * 7) % 1;
    const node = Math.max(0, 1 - Math.min(f, 1 - f) / 0.05);
    const taper = 1 - 0.35 * y;
    const s = taper * (1 + 0.16 * node);
    p.setX(i, p.getX(i) * s);
    p.setZ(i, p.getZ(i) * s);
  }
  g.computeVertexNormals();
  return g;
}

function stalkTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 512;
  const x = c.getContext("2d")!;
  const r = rng(5);
  const gr = x.createLinearGradient(0, 0, 64, 0);
  gr.addColorStop(0, "#0f1a10");
  gr.addColorStop(0.45, "#33503a");
  gr.addColorStop(0.6, "#4d6e52");
  gr.addColorStop(1, "#0c160d");
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 512);
  for (let i = 0; i < 120; i++) {
    x.fillStyle = `rgba(20,40,15,${0.08 + r() * 0.12})`;
    x.fillRect(r() * 64, r() * 512, 1, 8 + r() * 40);
  }
  // Nodes, matching the geometry's seven.
  for (let k = 1; k < 7; k++) {
    const y = 512 - (k / 7) * 512;
    x.fillStyle = "rgba(240,235,200,0.55)";
    x.fillRect(0, y - 3, 64, 2);
    x.fillStyle = "rgba(10,20,8,0.7)";
    x.fillRect(0, y - 1, 64, 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A sprig: a few lance-shaped leaves fanned from one stem. */
function leafTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 96;
  const x = c.getContext("2d")!;
  const leaf = (ang: number, len: number, w: number, shade: string) => {
    x.save();
    x.translate(12, 48);
    x.rotate(ang);
    x.fillStyle = shade;
    x.beginPath();
    x.moveTo(0, 0);
    x.quadraticCurveTo(len * 0.45, -w, len, 0);
    x.quadraticCurveTo(len * 0.45, w, 0, 0);
    x.fill();
    x.strokeStyle = "rgba(255,255,230,0.25)";
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(len * 0.95, 0);
    x.stroke();
    x.restore();
  };
  leaf(-0.32, 230, 13, "#3d5f3c");
  leaf(0.02, 240, 14, "#4f7448");
  leaf(0.3, 210, 12, "#2f4d30");
  leaf(0.55, 170, 10, "#466a44");
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface Clearing {
  at: THREE.Vector3;
  r: number;
}

export interface CutStalk {
  /** Where on the path the blade passes it, and its height. */
  u: number;
  base: THREE.Vector3;
  cutY: number;
  height: number;
  /** Which way it falls (horizontal, unit). */
  fall: THREE.Vector3;
  colour: THREE.Color;
}

export function makeGrove(opts: {
  lite: boolean;
  clearings: Clearing[];
  /** Thinned out here, so what stands beyond can be seen. */
  open?: (x: number, z: number, roll: number) => boolean;
  /** The path runs from here (skip the stretch in front of the card). */
  fromU: number;
  /** Stalks the sword severs: where along the path, and which side they fall. */
  cuts: { u: number; side: number; colour: THREE.Color }[];
}) {
  const { lite, clearings, cuts } = opts;
  const group = new THREE.Group();
  const uTime = { value: 0 };
  const r = rng(91);

  const stalkGeo = stalkGeometry(lite);
  const stalkTex = stalkTexture();
  const stalkMat = new THREE.MeshStandardMaterial({ map: stalkTex, roughness: 0.45, metalness: 0.05 });
  windy(stalkMat, uTime, [lite ? 6 : 8, lite ? 10 : 16], lite ? "stalk-l" : "stalk");
  const leafGeo = new THREE.PlaneGeometry(1, 0.38);
  leafGeo.translate(0.5, 0, 0);
  const leafTex = leafTexture();
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.6, metalness: 0 });
  windy(leafMat, uTime, [7, 2], "leaf");
  const stalkDepth = windyDepth(uTime, null, 0, lite ? "stalk-l" : "stalk");
  const leafDepth = windyDepth(uTime, leafTex, 0.45, "leaf");

  // ── where stalks stand ──────────────────────────────────────────────────
  const P = new THREE.Vector3();
  const T = new THREE.Vector3();
  const L = new THREE.Vector3();
  type St = { x: number; z: number; h: number; rad: number; tint: number; u: number };
  const stalks: St[] = [];
  const steps = Math.round((1 - opts.fromU) * (lite ? 330 : 520));
  const clear = (x: number, z: number) => {
    for (const c of clearings) {
      const dx = x - c.at.x;
      const dz = z - c.at.z;
      if (dx * dx + dz * dz < c.r * c.r) return false;
    }
    return true;
  };
  for (let s = 0; s <= steps; s++) {
    const u = opts.fromU + ((1 - opts.fromU) * s) / steps;
    PATH.getPointAt(u, P);
    PATH.getTangentAt(u, T);
    L.crossVectors(T, UP).normalize();
    for (const side of [1, -1]) {
      const rows = lite ? 2 : 3;
      for (let k = 0; k < rows; k++) {
        if (r() > 0.92) continue;
        const d = 2.7 + Math.pow(r(), 1.3) * 15;
        const x = P.x + L.x * side * d + (r() - 0.5) * 0.9;
        const z = P.z + L.z * side * d + (r() - 0.5) * 0.9;
        if (!clear(x, z) || opts.open?.(x, z, r())) continue;
        stalks.push({ x, z, h: 9 + r() * 7, rad: 0.055 + r() * 0.05, tint: r(), u });
      }
    }
  }

  // Chunks along the path so each can be culled.
  const CH = 9;
  const chunks: St[][] = Array.from({ length: CH }, () => []);
  stalks.forEach((st) => chunks[Math.min(CH - 1, Math.floor(((st.u - opts.fromU) / (1 - opts.fromU)) * CH))].push(st));
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const col = new THREE.Color();
  const LEAVES = lite ? 4 : 7;
  const meshes: THREE.InstancedMesh[] = [];
  chunks.forEach((list) => {
    if (!list.length) return;
    const sm = new THREE.InstancedMesh(stalkGeo, stalkMat, list.length);
    const lm = new THREE.InstancedMesh(leafGeo, leafMat, list.length * LEAVES);
    let li = 0;
    list.forEach((st, i) => {
      // A lean, as bamboo grows.
      e.set((r() - 0.5) * 0.08, 0, (r() - 0.5) * 0.08);
      q.setFromEuler(e);
      pos.set(st.x, GROUND_Y - 0.2, st.z);
      scl.set(st.rad, st.h, st.rad);
      m.compose(pos, q, scl);
      sm.setMatrixAt(i, m);
      col.setHSL(0.3 + st.tint * 0.08, 0.18 + st.tint * 0.14, 0.34 + st.tint * 0.2);
      sm.setColorAt(i, col);
      for (let k = 0; k < LEAVES; k++) {
        const hy = 0.5 + r() * 0.48;
        const yaw = r() * Math.PI * 2;
        const a = 0.15 + r() * 0.45;
        pos.set(st.x + Math.cos(yaw) * a * 0.3, GROUND_Y + st.h * hy, st.z + Math.sin(yaw) * a * 0.3);
        e.set(0, yaw, -(0.25 + r() * 0.65), "YXZ");
        q.setFromEuler(e);
        const s = 0.9 + r() * 1.1;
        scl.set(s, s, s);
        m.compose(pos, q, scl);
        lm.setMatrixAt(li, m);
        col.setHSL(0.27 + r() * 0.08, 0.22 + r() * 0.18, 0.26 + r() * 0.18);
        lm.setColorAt(li, col);
        li++;
      }
    });
    sm.instanceMatrix.needsUpdate = true;
    lm.instanceMatrix.needsUpdate = true;
    sm.computeBoundingSphere();
    lm.computeBoundingSphere();
    // The grove throws its shadows too: stripes of stalks and dappled leaves on the floor.
    sm.castShadow = lm.castShadow = true;
    sm.receiveShadow = lm.receiveShadow = true;
    sm.customDepthMaterial = stalkDepth;
    lm.customDepthMaterial = leafDepth;
    group.add(sm, lm);
    meshes.push(sm, lm);
  });

  // ── stalks on the line, which the blade severs ─────────────────────────
  const cutList: CutStalk[] = cuts.map((c) => {
    PATH.getPointAt(c.u, P);
    PATH.getTangentAt(c.u, T);
    L.crossVectors(T, UP).normalize();
    const base = new THREE.Vector3(P.x + L.x * (r() - 0.5) * 0.22, GROUND_Y - 0.2, P.z + L.z * (r() - 0.5) * 0.22);
    const fall = L.clone().multiplyScalar(c.side).addScaledVector(T, 0.35).setY(0).normalize();
    return { u: c.u, base, cutY: P.y + (r() - 0.5) * 0.2, height: 10 + r() * 3, fall, colour: c.colour };
  });
  const nc = cutList.length;
  const stumps = new THREE.InstancedMesh(stalkGeo, stalkMat, Math.max(1, nc));
  const tops = new THREE.InstancedMesh(stalkGeo, stalkMat, Math.max(1, nc));
  const topLeaves = new THREE.InstancedMesh(leafGeo, leafMat, Math.max(1, nc * LEAVES));
  const rings = new THREE.InstancedMesh(
    new THREE.CircleGeometry(1, 20),
    new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    Math.max(1, nc)
  );
  const leafLocal: THREE.Matrix4[] = [];
  cutList.forEach((c, i) => {
    const rad = 0.075;
    const stump = c.cutY - c.base.y;
    m.compose(c.base, q.identity(), scl.set(rad, stump, rad));
    stumps.setMatrixAt(i, m);
    col.setHSL(0.3, 0.25, 0.38);
    stumps.setColorAt(i, col);
    tops.setColorAt(i, col);
    // Crown leaves, in the top's own frame (origin at the cut).
    const topLen = c.height - stump;
    for (let k = 0; k < LEAVES; k++) {
      const hy = 0.45 + r() * 0.5;
      const yaw = r() * Math.PI * 2;
      e.set(0, yaw, -(0.25 + r() * 0.65), "YXZ");
      const lmx = new THREE.Matrix4().compose(
        new THREE.Vector3(Math.cos(yaw) * 0.08, topLen * hy, Math.sin(yaw) * 0.08),
        new THREE.Quaternion().setFromEuler(e),
        new THREE.Vector3().setScalar(1 + r())
      );
      leafLocal.push(lmx);
      col.setHSL(0.28 + r() * 0.06, 0.28, 0.34);
      topLeaves.setColorAt(i * LEAVES + k, col);
    }
    rings.setColorAt(i, c.colour.clone().multiplyScalar(2.5));
  });
  [stumps, tops, topLeaves, rings].forEach((x) => {
    x.instanceMatrix.needsUpdate = true;
    x.frustumCulled = false;
  });
  [stumps, tops, topLeaves].forEach((x) => {
    x.castShadow = x.receiveShadow = true;
  });
  stumps.customDepthMaterial = tops.customDepthMaterial = stalkDepth;
  topLeaves.customDepthMaterial = leafDepth;
  group.add(stumps, tops, topLeaves, rings);

  const topM = new THREE.Matrix4();
  const tmp = new THREE.Matrix4();
  const axis = new THREE.Vector3();
  const pivot = new THREE.Vector3();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);

  /** Place the severed tops for the sword at path position u. */
  function setCuts(u: number, du: (w: number) => number) {
    cutList.forEach((c, i) => {
      const topLen = c.height - (c.cutY - c.base.y);
      const t = (u - c.u) / du(5.5);
      const fall = t <= 0 ? 0 : Math.min(1, t);
      const ang = 1.5 * fall * fall;
      axis.crossVectors(UP, c.fall).normalize();
      q.setFromAxisAngle(axis, ang);
      // The top slides off the cut and down as it goes over.
      pivot.set(c.base.x, c.cutY, c.base.z)
        .addScaledVector(c.fall, 0.45 * fall)
        .addScaledVector(UP, -(c.cutY - GROUND_Y - 0.15) * Math.max(0, fall - 0.55) / 0.45 * 0.9);
      topM.compose(pivot, q, scl.set(0.07, topLen, 0.07));
      tops.setMatrixAt(i, topM);
      tmp.compose(pivot, q, scl.set(1, 1, 1));
      for (let k = 0; k < LEAVES; k++) {
        topLeaves.setMatrixAt(i * LEAVES + k, m.multiplyMatrices(tmp, leafLocal[i * LEAVES + k]));
      }
      // The hot ring on the stump.
      const hot = t <= 0 ? 0 : Math.max(0, 1 - (u - c.u) / du(14));
      if (hot <= 0) rings.setMatrixAt(i, hidden);
      else {
        e.set(-Math.PI / 2, 0, 0);
        m.compose(pos.set(c.base.x, c.cutY + 0.01, c.base.z), q.setFromEuler(e), scl.setScalar(0.085 * (0.6 + 0.4 * hot)));
        rings.setMatrixAt(i, m);
      }
    });
    tops.instanceMatrix.needsUpdate = true;
    topLeaves.instanceMatrix.needsUpdate = true;
    rings.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    count: stalks.length,
    set(time: number) {
      uTime.value = time;
    },
    /** The stage's song: rings rolling out from (x, z), at this strength. */
    setRing(x: number, z: number, phase: number, amt: number) {
      RING.value.set(x, z, phase, amt);
    },
    setCuts,
    dispose() {
      meshes.forEach((x) => x.dispose());
      [stumps, tops, topLeaves, rings].forEach((x) => x.dispose());
      stalkGeo.dispose();
      leafGeo.dispose();
      stalkTex.dispose();
      leafTex.dispose();
      stalkMat.dispose();
      leafMat.dispose();
      stalkDepth.dispose();
      leafDepth.dispose();
      (rings.material as THREE.Material).dispose();
      rings.geometry.dispose();
    },
  };
}

/** Leaves drifting down through the air, in a box that travels with the camera. */
export function makeLeafFall(lite: boolean) {
  const n = lite ? 160 : 380;
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 0.28);
  geo.index = quad.index;
  geo.setAttribute("position", quad.attributes.position);
  geo.setAttribute("uv", quad.attributes.uv);
  const seed = new Float32Array(n * 4);
  const r = rng(33);
  for (let i = 0; i < n * 4; i++) seed[i] = r();
  geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4));
  geo.instanceCount = n;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCenter: { value: new THREE.Vector3() },
      uTint: { value: new THREE.Color("#6f8f55") },
      uFog: { value: new THREE.Color("#000000") },
      uAvoid: { value: new THREE.Vector4(0, 0, 0, 0) },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed; uniform float uTime; uniform vec3 uCenter; uniform vec4 uAvoid; varying vec2 vUv; varying float vD; varying float vShade;
      void main(){
        vUv = uv;
        vec3 box = vec3(16.0, 9.0, 22.0);
        vec3 p = (aSeed.xyz - 0.5) * box;
        p += vec3(sin(uTime * (0.3 + aSeed.w) + aSeed.x * 9.0) * 1.4 + uTime * 0.25, -uTime * (0.35 + 0.4 * aSeed.y), -uTime * 0.6);
        p = mod(p + box * 0.5, box) - box * 0.5;
        vec3 w = uCenter + p;
        // On the landing no leaf drifts across the portrait: any that would
        // cross the card's rectangle, as the lens sees it, slips to its side.
        if (uAvoid.w > 0.001) {
          float camZ = cameraPosition.z;
          float depth = max(camZ - w.z, 0.3);
          float k = depth / max(camZ - uAvoid.z, 0.3);
          vec2 half_ = vec2(1.45, 1.95) * k;
          vec2 d = w.xy - uAvoid.xy;
          if (abs(d.x) < half_.x && abs(d.y) < half_.y && w.z > uAvoid.z - 0.4) {
            float sx = d.x >= 0.0 ? 1.0 : -1.0;
            w.x = mix(w.x, uAvoid.x + sx * (half_.x + abs(d.x) * 0.25), uAvoid.w);
          }
        }
        // Flutter: each leaf spins on two axes as it falls.
        float a = uTime * (1.5 + aSeed.z * 2.0) + aSeed.w * 6.28;
        float b = uTime * (0.9 + aSeed.x) + aSeed.y * 6.28;
        vec3 q = vec3(position.x * cos(a), position.y, position.x * sin(a));
        q = vec3(q.x, q.y * cos(b) - q.z * sin(b), q.y * sin(b) + q.z * cos(b));
        q *= 0.22 + 0.2 * aSeed.z;
        vec4 mv = viewMatrix * vec4(w + q, 1.0);
        vD = -mv.z;
        vShade = 0.6 + 0.4 * sin(a);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTint; uniform vec3 uFog; varying vec2 vUv; varying float vD; varying float vShade;
      void main(){
        // A lance-shaped leaf.
        float x = vUv.x; float y = abs(vUv.y - 0.5) * 2.0;
        float w = sin(3.14159 * pow(max(x, 0.0), 0.7));
        if (y > w) discard;
        vec3 c = uTint * vShade;
        float f = 1.0 - exp(-vD * 0.05);
        gl_FragColor = vec4(mix(c, uFog, f), 1.0);
      }`,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return {
    mesh,
    /** Keep clear of the card at `at` (world), by this much (0 off, 1 on). */
    avoid(at: THREE.Vector3, amt: number) {
      (mat.uniforms.uAvoid.value as THREE.Vector4).set(at.x, at.y, at.z, amt);
    },
    set(time: number, center: THREE.Vector3, fog: THREE.Color, tint: THREE.Color) {
      mat.uniforms.uTime.value = time;
      (mat.uniforms.uCenter.value as THREE.Vector3).copy(center);
      (mat.uniforms.uFog.value as THREE.Color).copy(fog);
      (mat.uniforms.uTint.value as THREE.Color).copy(tint);
    },
    dispose() {
      geo.dispose();
      quad.dispose();
      mat.dispose();
    },
  };
}
