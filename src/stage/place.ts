/**
 * A place: one modelled, light-baked scene. Its files are written by art/
 * (Blender): a .glb of bare geometry, a .json saying what each material is,
 * one lightmap per set, and a probe of the room for reflections. Textures are
 * shared between places and shrunk on small screens.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { patchSurface, placeUniforms, type PlaceUniforms } from "./surface";

export interface MatDef {
  color: [number, number, number];
  rough?: number;
  metal?: number;
  nor?: number;
  tex?: string;
  dim?: [number, number];
  rot?: boolean;
  rtex?: boolean;
  ntex?: boolean;
  emit?: [number, number, number];
  alpha?: number;
  two?: boolean;
  cut?: boolean;
  coat?: number;
  sat?: number;
}
export interface Manifest {
  /** Where each moving part hinges, in three's axes. */
  pivots?: Record<string, number[]>;
  lm: Record<string, number>;
  mats: Record<string, MatDef>;
  probe: [number, number, number];
  [k: string]: unknown;
}
export interface PlaceSpec {
  name: string;
  /** Materials that read the live mirror, and how much. */
  mirrored?: Record<string, number>;
  /** Broad staining per material (default 0.35 on textured ones). */
  macro?: Record<string, number>;
  /** Materials that take painted lettering. */
  paint?: string[];
  sighted?: boolean;
  /** Materials scored with brick courses. */
  scored?: Record<string, [number, number]>;
  /** Rain left standing, per material. */
  wet?: Record<string, number>;
  /** Room walls, in metres, for box-corrected reflections. */
  box?: [THREE.Vector3Tuple, THREE.Vector3Tuple];
  keys?: [number, number, number, number][];
  envK?: number;
  /** Extra files next to the place, by name. */
  bins?: string[];
  /** A second lightmap per set, e.g. {main: "spot"} → name_main_spot.webp. */
  lm2?: string;
}

const BASE = `${import.meta.env.BASE_URL}stage/`;
const texCache = new Map<string, Promise<THREE.Texture>>();
/** Largest texture edge; set once from the tier before anything loads. */
export const quality = { maxTex: 1024, aniso: 8 };

async function bitmap(url: string, max: number, flip: boolean) {
  const b = await (await fetch(url)).blob();
  let im = await createImageBitmap(b, { imageOrientation: flip ? "flipY" : "none", premultiplyAlpha: "none", colorSpaceConversion: "none" });
  if (im.width > max) {
    const w = max, h = Math.round((im.height * max) / im.width);
    const o = im;
    im = await createImageBitmap(o, { resizeWidth: w, resizeHeight: h, resizeQuality: "high", premultiplyAlpha: "none" });
    o.close();
  }
  return im;
}
export function loadTexture(file: string, srgb: boolean, opts: { max?: number; repeat?: boolean; flip?: boolean } = {}) {
  const k = `${file}:${srgb}`;
  let p = texCache.get(k);
  if (!p) {
    p = bitmap(BASE + file, opts.max ?? quality.maxTex, !!opts.flip).then((im) => {
      const t = new THREE.Texture(im);
      t.flipY = false;
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = t.wrapT = opts.repeat === false ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
      t.anisotropy = quality.aniso;
      t.needsUpdate = true;
      return t;
    });
    texCache.set(k, p);
  }
  return p;
}
/** The same picture, tiled at its own size. */
function tiled(t: THREE.Texture, d: MatDef) {
  const c = t.clone();
  const [w, h] = d.dim ?? [1, 1];
  c.matrixAutoUpdate = false;
  // geometry is unwrapped in metres; glTF turns v over
  if (d.rot) c.matrix.set(0, -1 / w, 1 / w, 1 / h, 0, 0, 0, 0, 1);
  else c.matrix.set(1 / w, 0, 0, 0, 1 / h, 0, 0, 0, 1);
  c.needsUpdate = true;
  return c;
}

export interface Place {
  name: string;
  group: THREE.Group;
  /** The baked meshes, one per set. */
  baked: THREE.Mesh[];
  mats: Record<string, THREE.MeshStandardMaterial>;
  /** Moving parts, by name. */
  parts: Record<string, THREE.Object3D>;
  u: PlaceUniforms;
  env: THREE.Texture;
  info: Manifest;
  bins: Record<string, ArrayBuffer>;
  /** A material for something moving in this place: lit by its probe and the live lights. */
  live(def: Partial<MatDef> & { physical?: THREE.MeshPhysicalMaterialParameters }): THREE.MeshStandardMaterial;
  dispose(): void;
}

let gltf: GLTFLoader | null = null;
const json = (u: string) => fetch(BASE + u).then((r) => r.json());

export async function loadPlace(spec: PlaceSpec, gl: THREE.WebGLRenderer): Promise<Place> {
  gltf ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const n = spec.name;
  const info = (await json(`${n}.json`)) as Manifest;
  const sets = Object.keys(info.lm);
  const wantTex = [...new Set(Object.values(info.mats).flatMap((m) => (m.tex ? [`tex/${m.tex}_c.webp`] : [])))];
  const wantNor = [...new Set(Object.values(info.mats).flatMap((m) => (m.tex && (m.ntex || m.rtex) ? [`tex/${m.tex}_n.webp`] : [])))];
  const lmOpts = { max: 4096, repeat: false };
  const [glb, hdr, lms, lm2s, tc, tn, bins] = await Promise.all([
    gltf.loadAsync(`${BASE}${n}.glb`),
    new HDRLoader().loadAsync(`${BASE}${n}_env.hdr`),
    Promise.all(sets.map((s) => loadTexture(`${n}_${s}.webp`, true, lmOpts))),
    Promise.all(sets.map((s) => (spec.lm2 ? loadTexture(`${n}_${s}_${spec.lm2}.webp`, true, lmOpts) : null))),
    Promise.all(wantTex.map((f) => loadTexture(f, true))),
    Promise.all(wantNor.map((f) => loadTexture(f, false))),
    Promise.all((spec.bins ?? []).map((b) => fetch(`${BASE}${n}_${b}.bin`).then((r) => r.arrayBuffer()))),
  ]);
  const colour = new Map(wantTex.map((f, i) => [f, tc[i]]));
  const normal = new Map(wantNor.map((f, i) => [f, tn[i]]));
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(gl);
  const env = pm.fromEquirectangular(hdr).texture;
  hdr.dispose();
  pm.dispose();

  const u = placeUniforms();
  const yup = (p: readonly number[]) => new THREE.Vector3(p[0], p[2], -p[1]);
  u.uProbe.value.copy(yup(info.probe));
  if (spec.box) {
    u.uBoxed.value = 1;
    const a = yup(spec.box[0]), b = yup(spec.box[1]);
    u.uBoxMin.value.copy(a).min(b);
    u.uBoxMax.value.copy(a).max(b);
  }
  spec.keys?.forEach((k, i) => u.uKeys.value[i].set(k[0], k[2], -k[1], k[3]));

  const mats: Place["mats"] = {};
  const lm2r = (info.lm2 ?? {}) as Record<string, number>;
  const make = (d: MatDef, set: number, name: string, physical?: THREE.MeshPhysicalMaterialParameters) => {
    const P: THREE.MeshPhysicalMaterialParameters = {
      color: new THREE.Color().setRGB(...d.color),
      roughness: d.rough ?? 1,
      metalness: d.metal ?? 0,
      envMap: env,
      envMapIntensity: spec.envK ?? 1,
      side: d.two ? THREE.DoubleSide : THREE.FrontSide,
    };
    if (d.tex) {
      P.map = tiled(colour.get(`tex/${d.tex}_c.webp`)!, d);
      const t = normal.get(`tex/${d.tex}_n.webp`);
      if (t) {
        P.normalMap = tiled(t, d);
        P.normalScale = new THREE.Vector2(d.nor ?? 1, -(d.nor ?? 1));
      }
    }
    if (d.emit) P.emissive = new THREE.Color().setRGB(...d.emit);
    if (d.cut) P.alphaTest = 0.45;
    if (d.alpha !== undefined && d.alpha < 1) {
      P.transparent = true;
      P.opacity = d.alpha;
      P.depthWrite = false;
    }
    const baked = set >= 0;
    if (baked) {
      P.lightMap = lms[set];
      lms[set].channel = 1;
    }
    const m = physical ? new THREE.MeshPhysicalMaterial({ ...P, ...physical }) : new THREE.MeshStandardMaterial(P);
    m.name = name;
    return patchSurface(m, {
      place: u,
      baked,
      packed: !!P.normalMap,
      lmRange: baked ? info.lm[sets[set]] : 1,
      mean: baked ? info.lm[sets[set]] * 0.16 : 1,
      lm2: baked ? lm2s[set] : null,
      lm2Range: lm2r[sets[set]] ?? 1,
      mirror: spec.mirrored?.[name] ?? 0,
      wet: spec.wet?.[name] ?? 0,
      sat: d.sat ?? 1,
      paint: spec.paint?.includes(name),
      sighted: spec.sighted,
      scored: spec.scored?.[name],
      macro: spec.macro?.[name] ?? (d.tex && !d.cut ? 0.3 : 0),
    });
  };
  const group = new THREE.Group();
  const baked: THREE.Mesh[] = [];
  const parts: Place["parts"] = {};
  const root = glb.scene;
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const me = o as THREE.Mesh;
    if (!me.isMesh) return;
    let host: THREE.Object3D = o;
    let set = -1;
    while (host && host !== root) {
      set = sets.findIndex((s) => host.name === `lm_${s}`);
      if (set >= 0) break;
      host = host.parent!;
    }
    const mn = (me.material as THREE.Material).name.replace(/^x_/, "");
    const k = `${mn}:${set}`;
    mats[k] ??= make(info.mats[mn], set, mn);
    me.material = mats[k];
    if (set >= 0) {
      me.matrixAutoUpdate = false;
      baked.push(me);
    }
  });
  for (const c of [...root.children]) {
    if (!sets.some((s) => c.name === `lm_${s}`)) {
      if (info.pivots?.[c.name]) rehinge(c, info.pivots[c.name]);
      parts[c.name] = c;
    }
    group.add(c);
  }
  return {
    name: n,
    group,
    baked,
    mats,
    parts,
    u,
    env,
    info,
    bins: Object.fromEntries((spec.bins ?? []).map((b, i) => [b, bins[i]])),
    live: (d) => make({ color: [1, 1, 1], ...d } as MatDef, -1, "live", d.physical),
    dispose() {
      group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      Object.values(mats).forEach((m) => m.dispose());
      env.dispose();
    },
  };
}

/**
 * Compression re-centres and rescales each part, and keeps the difference in
 * its node, where the first `position.set` would lose it. Put it back in the
 * geometry, so a part is in metres about the point it really hinges on.
 */
function rehinge(part: THREE.Object3D, pivot: number[]) {
  part.updateMatrix();
  const fix = new THREE.Matrix4().makeTranslation(-pivot[0], -pivot[1], -pivot[2]).multiply(part.matrix), v = new THREE.Vector3();
  const seen = new Set<THREE.BufferAttribute | THREE.InterleavedBufferAttribute>();
  part.traverse((o) => {
    const g = (o as THREE.Mesh).geometry, from = g?.attributes.position;
    if (!from || seen.has(from)) return;
    const to = new THREE.BufferAttribute(new Float32Array(from.count * 3), 3);
    for (let i = 0; i < from.count; i++) to.setXYZ(i, ...v.fromBufferAttribute(from, i).applyMatrix4(fix).toArray());
    seen.add(to);
    g.setAttribute("position", to);
    g.computeBoundingBox();
    g.computeBoundingSphere();
  });
  part.position.fromArray(pivot);
  part.quaternion.identity();
  part.scale.set(1, 1, 1);
  part.updateMatrix();
}

/** Another place's geometry, light and colours, bare: for showing it as a model of itself. */
export async function loadModel(name: string) {
  gltf ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [info, glb] = await Promise.all([json(`${name}.json`) as Promise<Manifest>, gltf.loadAsync(`${BASE}${name}.glb`)]);
  const set = Object.keys(info.lm)[0];
  const lm = await loadTexture(`${name}_${set}.webp`, true, { max: 4096, repeat: false });
  const out: { mesh: THREE.Mesh; def: MatDef; mat: string; map: THREE.Texture | null }[] = [];
  glb.scene.updateMatrixWorld(true);
  const todo: Promise<void>[] = [];
  glb.scene.traverse((o) => {
    const me = o as THREE.Mesh;
    if (!me.isMesh) return;
    const mat = (me.material as THREE.Material).name.replace(/^x_/, ""), def = info.mats[mat];
    const row = { mesh: me, def, mat, map: null as THREE.Texture | null };
    out.push(row);
    if (def.tex) todo.push(loadTexture(`tex/${def.tex}_c.webp`, true).then((t) => void (row.map = tiled(t, def))));
  });
  await Promise.all(todo);
  return { info, lm, range: info.lm[set], parts: out };
}
