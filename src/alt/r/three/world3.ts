/**
 * Phase 3: the light and the matter.
 *
 * - The night sky the steel, the felt and the lacquer reflect (a procedural
 *   environment for PMREM, instead of a generic room).
 * - The chapter's key light, which casts the shadows.
 * - Debris with weight: each cut region of a piece flies off the blade, falls,
 *   strikes the forest floor, bounces once or twice and settles, kicking up a
 *   puff of dust. A pure function of the time since the strike, so scrolling
 *   back plays it backwards exactly.
 * - The things only one chapter has: a volumetric stage light (PennSori, the
 *   poker lamp), a traced light arc of a shot (Dunking), a light route
 *   threading the bamboo (Amazon), fireflies and a proper moon (Contact).
 */
import * as THREE from "three";
import { GROUND_Y, PATH } from "./world";

const UP = new THREE.Vector3(0, 1, 0);

// ── the night sky, for reflections ─────────────────────────────────────────
/**
 * A dome: deep blue overhead fading to a warm, low horizon, a bright moon to
 * the upper left and two long soft panels to give the steel an edge to catch.
 */
export function nightEnvScene() {
  const scene = new THREE.Scene();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(10, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uMoon: { value: new THREE.Vector3(-0.42, 0.42, -1).normalize() } },
      vertexShader: "varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: /* glsl */ `
        uniform vec3 uMoon; varying vec3 vD;
        void main(){
          float h = vD.y;
          vec3 zen = vec3(0.035, 0.05, 0.11);
          vec3 hor = vec3(0.16, 0.13, 0.11);
          vec3 gnd = vec3(0.018, 0.016, 0.014);
          vec3 c = h > 0.0 ? mix(hor, zen, pow(max(h, 0.0), 0.55)) : mix(hor * 0.6, gnd, pow(max(-h, 0.0), 0.4));
          float m = max(dot(vD, uMoon), 0.0);
          c += vec3(0.75, 0.82, 1.0) * (pow(m, 900.0) * 30.0 + pow(m, 18.0) * 0.5);
          gl_FragColor = vec4(c, 1.0);
        }`,
    })
  );
  scene.add(sky);
  const panel = (w: number, h: number, c: THREE.Color, p: THREE.Vector3) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
    m.position.copy(p);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  panel(9, 1.2, new THREE.Color(0.9, 0.95, 1.1), new THREE.Vector3(-6, 5, 5));
  panel(1.2, 7, new THREE.Color(1.1, 0.85, 0.6), new THREE.Vector3(7, 1.5, -2));
  panel(6, 0.6, new THREE.Color(0.5, 0.6, 0.9), new THREE.Vector3(2, -1.5, 8));
  return {
    scene,
    dispose() {
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        }
      });
    },
  };
}

// ── the chapter's key: the light that casts the shadows ───────────────────
export function makeKey(lite: boolean) {
  const light = new THREE.DirectionalLight("#cfd8ff", 0);
  light.castShadow = true;
  const size = lite ? 1024 : 2048;
  light.shadow.mapSize.set(size, size);
  const cam = light.shadow.camera as THREE.OrthographicCamera;
  cam.near = 1;
  cam.far = 60;
  light.shadow.bias = -0.0004;
  light.shadow.normalBias = 0.03;
  light.shadow.radius = lite ? 3 : 5;
  // Rim: no shadow, from behind the subject, so silhouettes separate from the grove.
  const rim = new THREE.DirectionalLight("#ffffff", 0);
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const c = new THREE.Vector3();
  let half = 0;
  return {
    light,
    rim,
    /**
     * Aim at `at`, from direction `dir` (unit, toward the light), covering a
     * square `R` either side. The centre is snapped to the shadow map's texels
     * so the shadows hold still while the camera moves.
     */
    aim(at: THREE.Vector3, dir: THREE.Vector3, rimDir: THREE.Vector3, R: number) {
      if (Math.abs(R - half) > 1e-3) {
        half = R;
        cam.left = -R;
        cam.right = R;
        cam.top = R;
        cam.bottom = -R;
        cam.updateProjectionMatrix();
      }
      right.crossVectors(Math.abs(dir.y) > 0.98 ? _x : UP, dir).normalize();
      up.crossVectors(dir, right).normalize();
      const texel = (2 * R) / size;
      const a = Math.round(at.dot(right) / texel) * texel;
      const b = Math.round(at.dot(up) / texel) * texel;
      const d = at.dot(dir);
      c.copy(right).multiplyScalar(a).addScaledVector(up, b).addScaledVector(dir, d);
      light.target.position.copy(c);
      light.position.copy(c).addScaledVector(dir, 30);
      light.target.updateMatrixWorld();
      rim.target.position.copy(at);
      rim.position.copy(at).addScaledVector(rimDir, 20);
      rim.target.updateMatrixWorld();
    },
  };
}
const _x = new THREE.Vector3(1, 0, 0);

/**
 * Every solid mesh under `root` casts and receives shadows; cut copies clip
 * their shadows too (or a whole uncut piece's shadow would show under each
 * region). Glow, glass, light cones and titles are left out.
 */
export function enableShadows(root: THREE.Object3D, opts: { cast?: boolean; receive?: boolean } = {}) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!(m.isMesh || (o as THREE.InstancedMesh).isInstancedMesh)) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    const soft = mats.some((x) => (x as THREE.ShaderMaterial).isShaderMaterial || x.transparent || x.blending === THREE.AdditiveBlending || (x as THREE.MeshBasicMaterial).isMeshBasicMaterial);
    let inTitle = false;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p.name === "title" || p.name === "titleRoot") inTitle = true;
    if (soft || inTitle) {
      m.castShadow = false;
      m.receiveShadow = !soft && opts.receive !== false;
      return;
    }
    m.castShadow = opts.cast !== false;
    m.receiveShadow = opts.receive !== false;
    mats.forEach((x) => {
      if (x.clippingPlanes && x.clippingPlanes.length) x.clipShadows = true;
    });
  });
}

// ── debris with weight ─────────────────────────────────────────────────────
export interface DebrisBody {
  /** Its centre at rest, in the world. */
  c: THREE.Vector3;
  /** Points on its hull about the centre, for contact with the floor. */
  hull: THREE.Vector3[];
  /** Half its extent (for its contact shadow and how hard it lands). */
  ext: THREE.Vector3;
  v0: THREE.Vector3;
  axis: THREE.Vector3;
  spin: number;
  /** How much of a hard landing's speed comes back up. */
  bounce: number;
  /** Standing on the floor already when cut: it only shifts, it doesn't fly. */
  grounded: boolean;
  /** What it can come to rest on besides the floor: the tops of the parts left standing (x0, z0, x1, z1, top). */
  rests: number[][];
  /** Cached state, so playing forward continues rather than re-solving from zero. */
  st: { t: number; p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; w: number; contact: number; at: THREE.Vector3; hits: number; impact: number };
}

const DT = 1 / 120;
const G = 9.4;
const _q = new THREE.Quaternion();
const _c = new THREE.Vector3();

/** How far its lowest point is below what's under it (positive: it has hit). */
function sink(b: DebrisBody, q: THREE.Quaternion, p: THREE.Vector3, floor: number) {
  let worst = -Infinity;
  for (const k of b.hull) {
    _c.copy(k).applyQuaternion(q).add(b.c).add(p);
    let f = floor;
    for (const r of b.rests) if (_c.x > r[0] && _c.x < r[2] && _c.z > r[1] && _c.z < r[3] && _c.y > r[4] - 0.25) f = Math.max(f, r[4]);
    const d = f - _c.y;
    if (d > worst) worst = d;
  }
  return worst;
}

function reset(b: DebrisBody) {
  b.st.t = 0;
  b.st.p.set(0, 0, 0);
  b.st.v.copy(b.v0);
  b.st.q.identity();
  b.st.w = b.spin;
  b.st.contact = -1;
  b.st.hits = 0;
  b.st.impact = 0;
}

/**
 * Where the body is `tau` seconds after the strike: displacement of its
 * centre (out.p) and its rotation about that centre (out.q). Fixed-step, so
 * the same tau always gives the same answer, forward or back.
 */
export function debrisAt(b: DebrisBody, tau: number) {
  const s = b.st;
  if (tau < s.t - 1e-6) reset(b);
  if (tau <= 0) {
    reset(b);
    return s;
  }
  const floor = GROUND_Y + 0.004;
  while (s.t + DT <= tau) {
    s.t += DT;
    if (!b.grounded) s.v.y -= G * DT;
    // A little air drag, more on the spin.
    s.v.multiplyScalar(1 - 0.22 * DT);
    s.w *= 1 - 0.5 * DT;
    s.p.addScaledVector(s.v, DT);
    if (s.w !== 0) {
      _q.setFromAxisAngle(b.axis, s.w * DT);
      s.q.premultiply(_q);
    }
    if (b.grounded) {
      // It slides a hand's width on the cut and stops.
      s.v.multiplyScalar(1 - 5 * DT);
      continue;
    }
    const under = sink(b, s.q, s.p, floor);
    if (under > 0) {
      s.p.y += under;
      if (s.v.y < 0) {
        const hard = -s.v.y;
        if (s.contact < 0) {
          s.contact = s.t;
          s.at.copy(b.c).add(s.p).setY(floor);
          s.at.y = Math.max(floor, b.c.y + s.p.y - b.ext.y);
          s.impact = hard;
        }
        s.hits++;
        s.v.y = hard > 1.1 ? hard * b.bounce : 0;
        s.v.x *= 0.5;
        s.v.z *= 0.5;
        // The landing turns some of its fall into a tumble the other way.
        s.w = s.w * 0.4 + (hard > 1.1 ? (s.hits % 2 ? -1 : 1) * hard * 0.35 : 0);
      }
      // On the floor: friction, and the spin dies.
      if (s.v.y === 0) {
        s.v.x *= 1 - 7 * DT;
        s.v.z *= 1 - 7 * DT;
        s.w *= 1 - 9 * DT;
      }
    }
  }
  return s;
}

/** Directions to find a hull's support points along (cube faces, edges and corners). */
const DIRS: THREE.Vector3[] = [];
for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) DIRS.push(new THREE.Vector3(x, y, z).normalize());

/**
 * A body for each region of a cut piece, from where its geometry actually
 * lies. `power` scales how hard the blade throws it.
 */
export function makeDebris(
  src: THREE.Object3D,
  regionOf: (v: THREE.Vector3) => number,
  regions: { signs: number[] }[],
  normals: THREE.Vector3[],
  blade: THREE.Vector3,
  seed: number,
  power = 1
): DebrisBody[] {
  const n = regions.length;
  const lo = Array.from({ length: n }, () => new THREE.Vector3(Infinity, Infinity, Infinity));
  const hi = Array.from({ length: n }, () => new THREE.Vector3(-Infinity, -Infinity, -Infinity));
  const pts: THREE.Vector3[][] = Array.from({ length: n }, () => []);
  const v = new THREE.Vector3();
  src.updateMatrixWorld(true);
  src.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry) return;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p.name === "title" || p.name === "titleRoot") return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    if (mats.some((x) => (x as THREE.ShaderMaterial).isShaderMaterial || x.blending === THREE.AdditiveBlending)) return;
    const pos = m.geometry.attributes.position as THREE.BufferAttribute | undefined;
    if (!pos) return;
    const step = Math.max(1, Math.floor(pos.count / 600));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      const r = regionOf(v);
      if (r < 0 || r >= n) continue;
      lo[r].min(v);
      hi[r].max(v);
      pts[r].push(v.clone());
    }
  });
  const h = (x: number) => {
    const s = Math.sin(x * 127.1 + seed * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const bodies: DebrisBody[] = regions.map((rg, r) => {
    const ok = lo[r].x < Infinity;
    const c = ok ? lo[r].clone().add(hi[r]).multiplyScalar(0.5) : src.getWorldPosition(new THREE.Vector3());
    const ext = ok ? hi[r].clone().sub(lo[r]).multiplyScalar(0.5) : new THREE.Vector3(0.3, 0.3, 0.3);
    // Its hull: the farthest point along each of 26 directions.
    const hull: THREE.Vector3[] = [];
    if (pts[r].length) {
      for (const d of DIRS) {
        let best = -Infinity;
        let bp = pts[r][0];
        for (const p of pts[r]) {
          const x = (p.x - c.x) * d.x + (p.y - c.y) * d.y + (p.z - c.z) * d.z;
          if (x > best) {
            best = x;
            bp = p;
          }
        }
        hull.push(bp.clone().sub(c));
      }
    } else for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) hull.push(new THREE.Vector3(sx * ext.x, sy * ext.y, sz * ext.z));
    const grounded = ok && lo[r].y < GROUND_Y + 0.12;
    // Off the blade: apart along every cut, onward with the swing, up a little.
    // The bigger it is the less it's thrown.
    const heft = 1 / (1 + 0.22 * Math.max(ext.x, ext.y, ext.z));
    const v0 = new THREE.Vector3();
    rg.signs.forEach((s, j) => v0.addScaledVector(normals[j], s * (1.0 + h(r + j) * 0.8)));
    v0.addScaledVector(blade, 1.0 + h(r * 3.3) * 1.0);
    v0.addScaledVector(UP, 0.9 + h(r * 5.1) * 1.3);
    v0.multiplyScalar(power * heft);
    const axis = new THREE.Vector3().crossVectors(v0, UP);
    if (axis.lengthSq() < 1e-6) axis.set(1, 0, 0);
    axis.normalize().applyAxisAngle(UP, (h(r * 7.7) - 0.5) * 1.2).normalize();
    let spin = (h(r * 9.1) - 0.5) * 8 * heft * power;
    if (grounded) {
      // Rooted: a small shift along the cut, no flight, no spin.
      v0.y = 0;
      v0.multiplyScalar(0.22);
      spin = 0;
    }
    return {
      c,
      hull,
      ext,
      v0,
      axis,
      spin,
      bounce: 0.26,
      grounded,
      rests: [],
      st: { t: 0, p: new THREE.Vector3(), v: v0.clone(), q: new THREE.Quaternion(), w: spin, contact: -1, at: new THREE.Vector3(), hits: 0, impact: 0 },
    };
  });
  // A falling part can land on what's left standing (only on tops it starts above).
  bodies.forEach((b, r) => {
    if (b.grounded) return;
    const bottom = b.c.y - b.ext.y;
    bodies.forEach((o, i) => {
      if (i === r || !o.grounded || !o.hull.length || lo[i].x === Infinity) return;
      const top = hi[i].y;
      if (top < bottom + 0.05) b.rests.push([lo[i].x + 0.05, lo[i].z + 0.05, hi[i].x - 0.05, hi[i].z - 0.05, top]);
    });
  });
  return bodies;
}

/** A small hard body (a chip, a shard) thrown from `c` with `v0`. */
export function smallBody(c: THREE.Vector3, hull: THREE.Vector3[], v0: THREE.Vector3, axis: THREE.Vector3, spin: number, bounce: number): DebrisBody {
  const ext = new THREE.Vector3();
  hull.forEach((p) => ext.max(new THREE.Vector3(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z))));
  return {
    c: c.clone(),
    hull,
    ext,
    v0: v0.clone(),
    axis: axis.clone().normalize(),
    spin,
    bounce,
    grounded: false,
    rests: [],
    st: { t: 0, p: new THREE.Vector3(), v: v0.clone(), q: new THREE.Quaternion(), w: spin, contact: -1, at: new THREE.Vector3(), hits: 0, impact: 0 },
  };
}

// ── contact shadows: soft dark under whatever is near the floor ────────────
export function makeBlobs(max: number) {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  const op = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
  geo.setAttribute("aOp", op);
  const mat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute float aOp; varying vec2 vUv; varying float vOp;
      void main(){ vUv = uv; vOp = aOp; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying float vOp;
      void main(){ float r = length(vUv - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, r); a = a * a * vOp; gl_FragColor = vec4(0.0, 0.0, 0.0, a); }`,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const at = new THREE.Vector3();
  let n = 0;
  return {
    mesh,
    begin() {
      n = 0;
    },
    /** A soft shadow under (x, z), `w` by `d` wide, turned `yaw`, this dark. */
    add(x: number, z: number, w: number, d: number, yaw: number, a: number) {
      if (n >= max || a < 0.003) return;
      q.setFromAxisAngle(UP, yaw);
      m.compose(at.set(x, GROUND_Y + 0.012, z), q, sc.set(w, 1, d));
      mesh.setMatrixAt(n, m);
      op.setX(n, a);
      n++;
    },
    end() {
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true;
      op.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

// ── dust: a puff where each piece lands ────────────────────────────────────
export function makePuffs(max: number, map: THREE.Texture) {
  const per = 5;
  const n = max * per;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  const age = new Float32Array(n);
  const seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    seed[i] = (Math.sin(i * 91.7) * 43758.5453) % 1;
    age[i] = -1;
  }
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aAge", new THREE.BufferAttribute(age, 1));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map }, uColor: { value: new THREE.Color("#8a8070") }, uScale: { value: 400 } },
    vertexShader: /* glsl */ `
      attribute float aAge; attribute float aSeed; uniform float uScale; varying float vA;
      void main(){
        float a = aAge;
        vec3 p = position;
        float s = abs(aSeed);
        p.y += a * (0.35 + s * 0.3);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float grow = 0.35 + 1.6 * (1.0 - exp(-a * 2.6));
        gl_PointSize = a < 0.0 ? 0.0 : uScale * grow * (0.6 + s * 0.6) / -mv.z;
        vA = a < 0.0 ? 0.0 : exp(-a * 1.1) * smoothstep(0.0, 0.08, a) * 0.55;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform vec3 uColor; varying float vA;
      void main(){ float a = texture2D(uMap, gl_PointCoord).a * vA; gl_FragColor = vec4(uColor * a, a); }`,
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return {
    points,
    /** Body i landed at `at`, `a` seconds ago (a < 0: not yet). */
    set(i: number, at: THREE.Vector3, a: number) {
      for (let j = 0; j < per; j++) {
        const id = i * per + j;
        const ang = (j / per) * Math.PI * 2 + i;
        const rr = 0.15 + 0.25 * ((j * 0.37) % 1);
        pos[id * 3] = at.x + Math.cos(ang) * rr * (1 + Math.max(0, a));
        pos[id * 3 + 1] = at.y + 0.05;
        pos[id * 3 + 2] = at.z + Math.sin(ang) * rr * (1 + Math.max(0, a));
        age[id] = a;
      }
    },
    commit(colour: THREE.Color) {
      (mat.uniforms.uColor.value as THREE.Color).copy(colour);
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aAge.needsUpdate = true;
    },
    clear() {
      age.fill(-1);
      geo.attributes.aAge.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

// ── a beam of stage light you can see in the haze ──────────────────────────
/**
 * Layered cones, brightest down the middle and fading at the rim and toward
 * the floor, with slow dust drifting through: reads as a volume, not a shell.
 */
export function makeBeam(colour: THREE.Color, height: number, top: number, bottom: number) {
  const group = new THREE.Group();
  const uni = { uTime: { value: 0 }, uAmt: { value: 0 }, uColor: { value: colour.clone() } };
  const layers = [1, 0.72, 0.45];
  const mats: THREE.ShaderMaterial[] = [];
  layers.forEach((s, li) => {
    const geo = new THREE.CylinderGeometry(top * s, bottom * s, height, 64, 1, true);
    geo.translate(0, -height / 2, 0);
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...uni, uLayer: { value: li } },
      vertexShader: /* glsl */ `
        varying vec3 vN; varying vec3 vV; varying float vH; varying vec3 vW;
        void main(){
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          vV = normalize(cameraPosition - w.xyz);
          vH = uv.y;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform float uAmt; uniform vec3 uColor; uniform float uLayer;
        varying vec3 vN; varying vec3 vV; varying float vH; varying vec3 vW;
        float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        float noise(vec3 p){ vec3 i = floor(p); vec3 f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(mix(hash(i), hash(i+vec3(1,0,0)), f.x), mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
                     mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x), mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y), f.z); }
        void main(){
          float face = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
          float fall = pow(max(vH, 0.0), 0.7) * (0.35 + 0.65 * smoothstep(0.0, 0.2, vH));
          float dust = 0.65 + 0.7 * noise(vW * 1.8 + vec3(0.0, -uTime * 0.25, uTime * 0.1));
          float a = face * fall * dust * uAmt * (0.1 + 0.07 * uLayer);
          gl_FragColor = vec4(uColor * a, a);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    mats.push(mat);
    group.add(new THREE.Mesh(geo, mat));
  });
  // The pool it throws on the floor.
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(bottom * 1.05, 64),
    new THREE.ShaderMaterial({
      uniforms: uni,
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: /* glsl */ `
        uniform float uAmt; uniform vec3 uColor; varying vec2 vUv;
        void main(){ float r = length(vUv - 0.5) * 2.0; float a = smoothstep(1.0, 0.2, r) * 0.22 * uAmt; gl_FragColor = vec4(uColor * a, a); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = -height + 0.02;
  group.add(pool);
  return {
    group,
    set(time: number, amt: number) {
      uni.uTime.value = time;
      uni.uAmt.value = amt;
      group.visible = amt > 0.001;
    },
    dispose() {
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        }
      });
    },
  };
}

// ── a shot traced in light ─────────────────────────────────────────────────
export function makeShotArc(from: THREE.Vector3, to: THREE.Vector3, colour: THREE.Color) {
  const mid = from.clone().lerp(to, 0.5);
  mid.y = Math.max(from.y, to.y) + 2.6;
  const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
  const geo = new THREE.TubeGeometry(curve, 96, 0.022, 8, false);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uDraw: { value: 0 }, uTime: { value: 0 }, uAmt: { value: 1 }, uColor: { value: colour.clone().multiplyScalar(2.2) } },
    vertexShader: "varying float vU; void main(){ vU = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: /* glsl */ `
      uniform float uDraw; uniform float uTime; uniform float uAmt; uniform vec3 uColor; varying float vU;
      void main(){
        if (vU > uDraw) discard;
        float hd = (uDraw - vU) * 14.0;
        float head = exp(-hd * hd) * step(uDraw, 0.999);
        float pulse = 0.5 + 0.5 * sin(vU * 40.0 - uTime * 5.0);
        float a = ((0.25 + 0.25 * pulse) * smoothstep(0.0, 0.08, vU) + head * 1.2) * uAmt;
        gl_FragColor = vec4(uColor * a, a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return {
    mesh,
    set(draw: number, time: number, amt = 1) {
      mat.uniforms.uDraw.value = draw;
      mat.uniforms.uTime.value = time;
      mat.uniforms.uAmt.value = amt;
      mesh.visible = draw > 0.001 && amt > 0.001;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

// ── a route of light, threading the bamboo toward the stack ────────────────
export function makeRoute(u0: number, u1: number, colour: THREE.Color, steps = 260) {
  const P = new THREE.Vector3();
  const T = new THREE.Vector3();
  const L = new THREE.Vector3();
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const W = 0.09;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const u = u0 + (u1 - u0) * f;
    PATH.getPointAt(u, P);
    PATH.getTangentAt(u, T);
    L.crossVectors(T, UP).normalize();
    // Weaving a little, low over the floor, like a conveyor in the dark.
    const off = Math.sin(f * 18.0) * 0.9;
    const y = GROUND_Y + 0.03;
    pos.push(P.x + L.x * (off - W), y, P.z + L.z * (off - W), P.x + L.x * (off + W), y, P.z + L.z * (off + W));
    uvs.push(f, 0, f, 1);
    if (i < steps) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uAmt: { value: 0 }, uColor: { value: colour.clone().multiplyScalar(1.6) } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uAmt; uniform vec3 uColor; varying vec2 vUv;
      void main(){
        float edge = 1.0 - abs(vUv.y - 0.5) * 2.0;
        float dash = smoothstep(0.35, 0.5, fract(vUv.x * 120.0 - uTime * 1.6)) * smoothstep(0.95, 0.8, fract(vUv.x * 120.0 - uTime * 1.6));
        float a = (0.18 * edge + 0.55 * dash * edge) * uAmt * smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
        gl_FragColor = vec4(uColor * a, a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return {
    mesh,
    set(time: number, amt: number) {
      mat.uniforms.uTime.value = time;
      mat.uniforms.uAmt.value = amt;
      mesh.visible = amt > 0.001;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

// ── fireflies ──────────────────────────────────────────────────────────────
export function makeFireflies(at: THREE.Vector3, n: number, map: THREE.Texture) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  const seed = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const h = (x: number) => {
      const s = Math.sin(x * 12.9898 + i * 78.233) * 43758.5453;
      return s - Math.floor(s);
    };
    const a = h(1) * Math.PI * 2;
    const r = 1.2 + Math.sqrt(h(2)) * 7.5;
    pos[i * 3] = at.x + Math.cos(a) * r;
    pos[i * 3 + 1] = GROUND_Y + 0.3 + h(3) * 3.2;
    pos[i * 3 + 2] = at.z + Math.sin(a) * r;
    seed[i * 4] = h(4);
    seed[i * 4 + 1] = h(5);
    seed[i * 4 + 2] = h(6);
    seed[i * 4 + 3] = h(7);
  }
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uAmt: { value: 0 }, uMap: { value: map } },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed; uniform float uTime; uniform float uAmt; varying float vA;
      void main(){
        vec3 p = position;
        float t = uTime * (0.25 + aSeed.x * 0.3) + aSeed.y * 6.28;
        p += vec3(sin(t) * 0.6, sin(t * 1.3 + aSeed.z * 5.0) * 0.35, cos(t * 0.8) * 0.6);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float blink = pow(max(0.5 + 0.5 * sin(uTime * (1.2 + aSeed.w * 1.6) + aSeed.z * 9.0), 0.0), 6.0);
        vA = blink * uAmt;
        gl_PointSize = (18.0 + 20.0 * aSeed.w) * (0.4 + blink) / -mv.z * 10.0;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; varying float vA;
      void main(){ float a = texture2D(uMap, gl_PointCoord).a * vA; gl_FragColor = vec4(vec3(1.6, 1.45, 0.6) * a, a); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return {
    points,
    set(time: number, amt: number) {
      mat.uniforms.uTime.value = time;
      mat.uniforms.uAmt.value = amt;
      points.visible = amt > 0.001;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

// ── the moon ───────────────────────────────────────────────────────────────
/** A full moon: a disc with maria and limb darkening, soft at its edge. */
export function moonTexture() {
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const x = c.getContext("2d")!;
  const R = S * 0.46;
  const cx = S / 2;
  const g = x.createRadialGradient(cx - R * 0.15, cx - R * 0.15, R * 0.1, cx, cx, R);
  g.addColorStop(0, "#f4f1ea");
  g.addColorStop(0.75, "#dcd8cf");
  g.addColorStop(1, "#a9a59c");
  x.fillStyle = g;
  x.beginPath();
  x.arc(cx, cx, R, 0, Math.PI * 2);
  x.fill();
  x.save();
  x.beginPath();
  x.arc(cx, cx, R, 0, Math.PI * 2);
  x.clip();
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  // Maria: large, soft, darker seas.
  for (let i = 0; i < 9; i++) {
    const mx = cx + (rnd() - 0.5) * R * 1.3;
    const my = cx + (rnd() - 0.6) * R * 1.1;
    const mr = R * (0.18 + rnd() * 0.3);
    const mg = x.createRadialGradient(mx, my, 0, mx, my, mr);
    mg.addColorStop(0, "rgba(120,118,112,0.55)");
    mg.addColorStop(1, "rgba(120,118,112,0)");
    x.fillStyle = mg;
    x.fillRect(0, 0, S, S);
  }
  // Craters.
  for (let i = 0; i < 90; i++) {
    const r = 2 + Math.pow(rnd(), 3) * 22;
    const px = cx + (rnd() - 0.5) * 2 * R;
    const py = cx + (rnd() - 0.5) * 2 * R;
    x.fillStyle = `rgba(90,88,84,${0.12 + rnd() * 0.18})`;
    x.beginPath();
    x.arc(px, py, r, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = `rgba(255,255,250,${0.08 + rnd() * 0.1})`;
    x.beginPath();
    x.arc(px - r * 0.25, py - r * 0.25, r * 0.6, 0, Math.PI * 2);
    x.fill();
  }
  // Limb darkening.
  const lg = x.createRadialGradient(cx, cx, R * 0.6, cx, cx, R);
  lg.addColorStop(0, "rgba(0,0,0,0)");
  lg.addColorStop(1, "rgba(0,0,0,0.35)");
  x.fillStyle = lg;
  x.fillRect(0, 0, S, S);
  x.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * The moon as the finale frames it: a full disc with its seas, a wide cold
 * halo in the haze, and thin cloud drifting across its face. It sits at
 * infinity (it moves with the lens, never closer), in `dir`.
 */
export function makeMoon(glow: THREE.Texture, cloud: THREE.Texture) {
  const group = new THREE.Group();
  group.renderOrder = -2;
  const disc = moonTexture();
  const mk = (map: THREE.Texture, color: THREE.Color, additive: boolean, opacity = 1) => {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map, color, fog: false, depthWrite: false, transparent: true, toneMapped: false, opacity, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending })
    );
    sp.renderOrder = -2;
    group.add(sp);
    return sp;
  };
  const halo = mk(glow, new THREE.Color(0.05, 0.055, 0.075), true);
  const corona = mk(glow, new THREE.Color(0.2, 0.21, 0.24), true);
  // Bright enough to bloom a little at its rim, as a real moon does in haze.
  const face = mk(disc, new THREE.Color(1.25, 1.27, 1.32), false);
  const wisps = [0, 1, 2, 3].map((i) => {
    const w = mk(cloud, new THREE.Color(0.32, 0.36, 0.46), false, 0);
    w.renderOrder = -1;
    return { sp: w, ph: i * 1.7, y: (i - 1.5) * 0.28, len: 1.6 + (i % 2) * 0.9 };
  });
  const at = new THREE.Vector3();
  return {
    group,
    /** Place it for this camera, in direction `dir` (unit), `size` its disc's width at 70 units. */
    set(cam: THREE.Vector3, dir: THREE.Vector3, size: number, time: number, cloudAmt: number, amt = 1) {
      group.visible = amt > 0.002;
      if (!group.visible) return;
      halo.material.opacity = corona.material.opacity = face.material.opacity = amt;
      at.copy(cam).addScaledVector(dir, 70);
      halo.position.copy(at);
      halo.scale.setScalar(size * 6);
      corona.position.copy(at);
      corona.scale.setScalar(size * 1.7);
      face.position.copy(at);
      face.scale.setScalar(size);
      wisps.forEach((w, i) => {
        // Drifting slowly left to right across the face, thin and long.
        const x = (((time * 0.018 + w.ph * 0.37) % 1) - 0.5) * size * 4.2;
        w.sp.position.copy(at).add(_c.set(x, w.y * size, 0)).addScaledVector(dir, -0.5 - i * 0.1);
        w.sp.scale.set(size * w.len, size * 0.34, 1);
        const edge = 1 - Math.min(1, Math.abs(x) / (size * 2.1));
        w.sp.material.opacity = cloudAmt * 0.55 * edge * amt;
        w.sp.material.rotation = 0.06 * Math.sin(w.ph);
      });
    },
    dispose() {
      disc.dispose();
      group.children.forEach((o) => (o as THREE.Sprite).material.dispose());
    },
  };
}

/**
 * PennSori's song made visible: rings of light rolling out across the floor
 * from the stage, in time with the stalks they push (bamboo.ts uRing).
 */
export function makeSoundRings(n = 4) {
  const geo = new THREE.RingGeometry(0.96, 1, 160);
  geo.rotateX(-Math.PI / 2);
  const group = new THREE.Group();
  const mats: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    mats.push(m);
    group.add(new THREE.Mesh(geo, m));
  }
  return {
    group,
    /** Rings at (at), their phase as bamboo's uRing.z, this strength, tinted. */
    set(at: THREE.Vector3, phase: number, amt: number, colour: THREE.Color) {
      group.visible = amt > 0.001;
      if (!group.visible) return;
      group.position.set(at.x, GROUND_Y + 0.025, at.z);
      // The stalks' wave crests where rr*0.85 - phase*3.2 = pi/2 + 2pi*m.
      const wl = (2 * Math.PI) / 0.85;
      const base = ((phase * 3.2) / 0.85) % wl;
      group.children.forEach((o, i) => {
        const r = 1.5 + base + i * wl;
        o.scale.setScalar(r);
        const fade = Math.exp(-r * 0.12) * Math.min(1, (r - 1.5) / 1.5);
        mats[i].opacity = amt * fade * 0.55;
        mats[i].color.copy(colour);
      });
    },
    dispose() {
      geo.dispose();
      mats.forEach((m) => m.dispose());
    },
  };
}

/** Petals and notes, drifting up through the stage light. */
export function makeNotes(at: THREE.Vector3, n: number) {
  // An atlas of four: two notes, a petal, a soft mote.
  const S = 128;
  const c = document.createElement("canvas");
  c.width = c.height = S * 2;
  const x = c.getContext("2d")!;
  x.fillStyle = "#fff";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.font = `${S * 0.72}px serif`;
  x.fillText("\u266A", S * 0.5, S * 0.52);
  x.fillText("\u266B", S * 1.5, S * 0.52);
  x.save();
  x.translate(S * 0.5, S * 1.5);
  x.rotate(0.5);
  x.beginPath();
  x.ellipse(0, 0, S * 0.16, S * 0.3, 0, 0, Math.PI * 2);
  x.fill();
  x.restore();
  const g = x.createRadialGradient(S * 1.5, S * 1.5, 0, S * 1.5, S * 1.5, S * 0.4);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(S, S, S, S);
  const map = new THREE.CanvasTexture(c);
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  const seed = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const hh = (k: number) => {
      const s = Math.sin(k * 12.9898 + i * 78.233) * 43758.5453;
      return s - Math.floor(s);
    };
    const a = hh(1) * Math.PI * 2;
    const r = Math.sqrt(hh(2)) * 1.25;
    pos[i * 3] = at.x + Math.cos(a) * r;
    pos[i * 3 + 1] = GROUND_Y;
    pos[i * 3 + 2] = at.z + Math.sin(a) * r;
    seed.set([hh(3), hh(4), hh(5), hh(6)], i * 4);
  }
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uAmt: { value: 0 }, uMap: { value: map }, uA: { value: new THREE.Color("#ff7aa8") }, uB: { value: new THREE.Color("#ffd2a1") } },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed; uniform float uTime; uniform float uAmt; varying float vA; varying vec2 vCell; varying float vMix; varying float vRot;
      void main(){
        float life = fract(uTime * (0.05 + aSeed.x * 0.05) + aSeed.y);
        vec3 p = position;
        p.y += 0.3 + life * 3.2;
        p.x += sin(uTime * 0.7 + aSeed.z * 9.0) * 0.35 * life;
        p.z += cos(uTime * 0.6 + aSeed.w * 9.0) * 0.35 * life;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float kind = floor(aSeed.w * 4.0);
        vCell = vec2(mod(kind, 2.0), floor(kind / 2.0));
        vMix = aSeed.z;
        vRot = uTime * (aSeed.x - 0.5) * 2.0 + aSeed.y * 6.28;
        vA = uAmt * 0.85 * smoothstep(0.0, 0.15, life) * (1.0 - smoothstep(0.7, 1.0, life));
        gl_PointSize = (kind > 2.5 ? 9.0 : 15.0) * (0.7 + aSeed.x * 0.6) * 8.0 / -mv.z;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform vec3 uA; uniform vec3 uB; varying float vA; varying vec2 vCell; varying float vMix; varying float vRot;
      void main(){
        vec2 q = gl_PointCoord - 0.5;
        float cs = cos(vRot * 0.3); float sn = sin(vRot * 0.3);
        q = vec2(cs * q.x - sn * q.y, sn * q.x + cs * q.y) + 0.5;
        if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) discard;
        float a = texture2D(uMap, vec2((vCell.x + q.x) * 0.5, 1.0 - (vCell.y + q.y) * 0.5)).a * vA;
        gl_FragColor = vec4(mix(uA, uB, vMix) * 1.5 * a, a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return {
    points,
    set(time: number, amt: number) {
      mat.uniforms.uTime.value = time;
      mat.uniforms.uAmt.value = amt;
      points.visible = amt > 0.001;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      map.dispose();
    },
  };
}
