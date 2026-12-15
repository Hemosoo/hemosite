/**
 * The journey's world: the path the sword flies, and the things that stand
 * on it to be cut.
 *
 * Every object is built twice, once per half, from the same parts. Each
 * half's materials clip it to its own side of the cut plane, and draw the
 * inside of the object, seen through the cut, in a molten blue that cools.
 * So the halves start out as one whole object, and the cut is a real one:
 * moving a half apart opens the object along the plane.
 */
import * as THREE from "three";
import { cardBack, cardFace, chip } from "../../g/three/textures";
import { CHECKPOINTS, N, type Kind } from "../journey";

// ── the path ───────────────────────────────────────────────────────────────
const pts: THREE.Vector3[] = [];
for (let k = 0; k < 24; k++) {
  pts.push(
    new THREE.Vector3(6 * Math.sin(k * 0.55) + 2.4 * Math.sin(k * 1.27), 1.3 * Math.sin(k * 0.45 + 1) + 0.4 * Math.sin(k * 1.9), -k * 8)
  );
}
export const PATH = new THREE.CatmullRomCurve3(pts, false, "centripetal");
export const LENGTH = PATH.getLength();

/** Where each checkpoint's object stands, as a fraction of the path. */
export const U = CHECKPOINTS.map((_, k) => 0.07 + (k * 0.9) / (N - 1));
/** The sword stops this far short of an object, and dashes this far past it (path fractions). */
export const GAP_IN = 3.8 / LENGTH;
export const GAP_OUT = 3.4 / LENGTH;
export const START_U = 0.01;

const UP = new THREE.Vector3(0, 1, 0);

/** The frame at a point of the path: tangent, up and right. */
export function frameAt(u: number, out: { p: THREE.Vector3; t: THREE.Vector3; up: THREE.Vector3; r: THREE.Vector3 }) {
  PATH.getPointAt(Math.min(1, Math.max(0, u)), out.p);
  PATH.getTangentAt(Math.min(1, Math.max(0, u)), out.t);
  out.up.copy(UP).addScaledVector(out.t, -UP.dot(out.t)).normalize();
  out.r.crossVectors(out.t, out.up).normalize();
  return out;
}
export const mkFrame = () => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), up: new THREE.Vector3(), r: new THREE.Vector3() });

/** Each checkpoint's cut: the plane holding the path and the blade, as a direction across the path (B) and the plane's normal (N). */
export interface CutFrame {
  o: THREE.Vector3;
  t: THREE.Vector3;
  up: THREE.Vector3;
  r: THREE.Vector3;
  b: THREE.Vector3;
  n: THREE.Vector3;
}
export const CUTFRAMES: CutFrame[] = CHECKPOINTS.map((c, k) => {
  const f = frameAt(U[k], mkFrame());
  const b = f.up.clone().multiplyScalar(Math.cos(c.theta)).addScaledVector(f.r, Math.sin(c.theta)).normalize();
  const n = new THREE.Vector3().crossVectors(f.t, b).normalize();
  return { o: f.p.clone(), t: f.t.clone(), up: f.up.clone(), r: f.r.clone(), b, n };
});

// ── the objects ────────────────────────────────────────────────────────────
type MatKey = string;

interface Part {
  geo: THREE.BufferGeometry;
  mat: MatKey | MatKey[];
  pos: [number, number, number];
  rot?: [number, number, number];
  /** Inked outline? Thin parts look better without. */
  ink?: boolean;
}

/** Engraving on a stele's face: the label in cut, glowing letters. */
function engraving(text: string) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 1024;
  const x = c.getContext("2d")!;
  x.strokeStyle = "rgba(140,210,255,0.55)";
  x.lineWidth = 6;
  x.strokeRect(40, 40, 432, 944);
  x.lineWidth = 2;
  x.strokeRect(62, 62, 388, 900);
  const ctx = x as CanvasRenderingContext2D & { fontStretch?: string };
  if ("fontStretch" in ctx) ctx.fontStretch = "expanded";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillStyle = "#cfeeff";
  x.shadowColor = "rgba(90,190,255,0.9)";
  x.shadowBlur = 24;
  const size = text.length > 4 ? 96 : 132;
  x.font = `900 ${size}px "Archivo Variable", system-ui, sans-serif`;
  // Set vertically, a letter at a time, the way a stone marker is cut.
  const chars = text.split("");
  const step = Math.min(190, 760 / chars.length);
  chars.forEach((ch, i) => x.fillText(ch, 256, 512 + (i - (chars.length - 1) / 2) * step));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function parts(kind: Kind): Part[] {
  switch (kind) {
    case "stele":
      return [
        { geo: new THREE.BoxGeometry(1.5, 3.6, 0.62), mat: "stone", pos: [0, 0.1, 0], ink: true },
        { geo: new THREE.BoxGeometry(2.1, 0.5, 1.0), mat: "stone", pos: [0, -1.95, 0], ink: true },
        { geo: new THREE.BoxGeometry(1.75, 0.24, 0.8), mat: "stone", pos: [0, 2.0, 0], ink: true },
      ];
    case "tower": {
      const out: Part[] = [];
      const cw = 1.25 * 1.15;
      const ch = 1.75 * 1.15;
      const card = new THREE.BoxGeometry(cw, ch, 0.03);
      // A house of cards: two leaning pairs, a floor card, one pair on top.
      const lean = 0.36;
      for (const sx of [-0.62, 0.62]) {
        out.push({ geo: card, mat: "card", pos: [sx - 0.36, -0.95, 0], rot: [0, Math.PI / 2, lean], ink: true });
        out.push({ geo: card, mat: "card", pos: [sx + 0.36, -0.95, 0], rot: [0, Math.PI / 2, -lean], ink: true });
      }
      out.push({ geo: new THREE.BoxGeometry(2.6, 0.03, cw), mat: "card", pos: [0, -0.05, 0], ink: true });
      out.push({ geo: card, mat: "card", pos: [-0.36, 0.85, 0], rot: [0, Math.PI / 2, lean], ink: true });
      out.push({ geo: card, mat: "card", pos: [0.36, 0.85, 0], rot: [0, Math.PI / 2, -lean], ink: true });
      // Chip stacks around its foot.
      const chipGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.09, 36);
      const stacks: [number, number, number, MatKey][] = [
        [-1.55, 0.35, 9, "chipA"],
        [1.6, -0.2, 12, "chipB"],
        [1.05, 0.75, 6, "chipC"],
      ];
      for (const [x0, z0, n, m] of stacks)
        for (let i = 0; i < n; i++) out.push({ geo: chipGeo, mat: [m + "R", m, m], pos: [x0 + Math.sin(i * 2.3) * 0.02, -1.85 + i * 0.092, z0], rot: [0, i * 0.7, 0] });
      return out;
    }
    case "mic":
      return [
        { geo: new THREE.CylinderGeometry(0.75, 0.85, 0.12, 40), mat: "metal", pos: [0, -2.0, 0], ink: true },
        { geo: new THREE.CylinderGeometry(0.07, 0.07, 3.4, 16), mat: "metal", pos: [0, -0.3, 0] },
        { geo: new THREE.CylinderGeometry(0.17, 0.13, 0.85, 24), mat: "metal", pos: [0, 1.75, 0], rot: [0.25, 0, 0], ink: true },
        { geo: new THREE.SphereGeometry(0.33, 24, 16), mat: "grille", pos: [0, 2.32, 0.15], ink: true },
      ];
    case "card":
      return [{ geo: new THREE.BoxGeometry(2.5 * 1.25, 3.5 * 1.25, 0.06), mat: ["bigcard"], pos: [0, 0, 0], ink: true }];
    default:
      return [];
  }
}

export interface Half {
  group: THREE.Group;
  plane: THREE.Plane;
  base: THREE.Plane;
}

export interface Obj {
  root: THREE.Group;
  halves: [Half, Half];
  glow: { value: THREE.Color };
  /** The cut's directions in the object's own space: its normal, the blade's line, the path. */
  nLocal: THREE.Vector3;
  bLocal: THREE.Vector3;
  tLocal: THREE.Vector3;
  dispose(): void;
}

export interface Shared {
  ramp: THREE.Texture;
  engrave: Map<string, THREE.Texture>;
  face: THREE.Texture;
  back: THREE.Texture;
  chips: { rim: THREE.Texture; face: THREE.Texture }[];
}

export function shared(ramp: THREE.Texture, portrait: string): Shared {
  const engrave = new Map<string, THREE.Texture>();
  for (const c of CHECKPOINTS) if (c.engrave) engrave.set(c.engrave, engraving(c.engrave));
  return {
    ramp,
    engrave,
    face: cardFace(portrait),
    back: cardBack(),
    chips: [chip("#151515", "#efe9dc"), chip("#efe9dc", "#1a1a1a"), chip("#2a64c8", "#e8f2ff")],
  };
}

/** Molten blue on whatever of the inside shows through the cut. */
function withGlow<M extends THREE.Material>(m: M, glow: { value: THREE.Color }) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGlow = glow;
    sh.fragmentShader = sh.fragmentShader
      .replace("void main() {", "uniform vec3 uGlow;\nvoid main() {")
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n  if (!gl_FrontFacing) gl_FragColor = vec4(uGlow, 1.0);");
  };
  return m;
}

export function buildObject(k: number, sh: Shared): Obj | null {
  const c = CHECKPOINTS[k];
  const list = parts(c.kind);
  if (!list.length) return null;
  const cf = CUTFRAMES[k];
  const root = new THREE.Group();
  root.position.copy(cf.o);
  // Face the incoming sword: local +z points back along the path.
  root.lookAt(cf.o.clone().sub(cf.t));
  // The tower and the microphone are slight things; stand them taller.
  root.scale.setScalar(c.kind === "tower" ? 1.5 : c.kind === "mic" ? 1.4 : 1);
  root.updateMatrixWorld(true);
  // The cut plane in the object's own space.
  const inv = root.matrixWorld.clone().invert();
  const nLocal = cf.n.clone().transformDirection(inv);
  const glow = { value: new THREE.Color(0, 0, 0) };
  const disposables: { dispose(): void }[] = [];
  const geos = new Set<THREE.BufferGeometry>();

  const mkMats = (plane: THREE.Plane) => {
    const clip = [plane];
    const toon = (o: THREE.MeshToonMaterialParameters) => {
      const m = withGlow(new THREE.MeshToonMaterial({ gradientMap: sh.ramp, side: THREE.DoubleSide, clippingPlanes: clip, ...o }), glow);
      disposables.push(m);
      return m;
    };
    const mats: Record<string, THREE.Material> = {
      stone: toon({ color: "#232c48" }),
      card: toon({ color: "#efe9dc" }),
      metal: toon({ color: "#55607e" }),
      grille: toon({ color: "#a9b6d2" }),
      bigcard: toon({ map: sh.face, color: "#ffffff" }),
    };
    (["chipA", "chipB", "chipC"] as const).forEach((key, i) => {
      mats[key] = toon({ map: sh.chips[i].face });
      mats[key + "R"] = toon({ map: sh.chips[i].rim });
    });
    // The big card: its face in front, its back behind, cream edges.
    const edge = toon({ color: "#f3efe6" });
    const backM = toon({ map: sh.back });
    mats.bigcardArr = edge;
    mats.bigcardBack = backM;
    const ink = new THREE.MeshBasicMaterial({ color: "#04060d", side: THREE.BackSide, clippingPlanes: clip });
    disposables.push(ink);
    return { mats, ink };
  };

  const mkHalf = (sign: 1 | -1): Half => {
    const base = new THREE.Plane(nLocal.clone().multiplyScalar(sign), 0);
    const plane = base.clone();
    const { mats, ink } = mkMats(plane);
    const group = new THREE.Group();
    for (const pt of list) {
      geos.add(pt.geo);
      let mat: THREE.Material | THREE.Material[];
      if (Array.isArray(pt.mat)) {
        if (pt.mat[0] === "bigcard") mat = [mats.bigcardArr, mats.bigcardArr, mats.bigcardArr, mats.bigcardArr, mats.bigcard, mats.bigcardBack];
        else mat = pt.mat.map((m) => mats[m]);
      } else mat = mats[pt.mat];
      const mesh = new THREE.Mesh(pt.geo, mat);
      mesh.position.set(...pt.pos);
      if (pt.rot) mesh.rotation.set(...pt.rot);
      group.add(mesh);
      if (pt.ink) {
        const o = new THREE.Mesh(pt.geo, ink);
        o.position.copy(mesh.position);
        o.rotation.copy(mesh.rotation);
        o.scale.setScalar(1.045);
        group.add(o);
      }
    }
    // Engraved label on a stele's face, just proud of the stone.
    if (c.kind === "stele" && c.engrave) {
      const m = new THREE.MeshBasicMaterial({
        map: sh.engrave.get(c.engrave)!,
        transparent: true,
        color: new THREE.Color(1.7, 1.75, 1.8),
        clippingPlanes: [plane],
        depthWrite: false,
      });
      disposables.push(m);
      const g = new THREE.PlaneGeometry(1.32, 2.64);
      geos.add(g);
      const face = new THREE.Mesh(g, m);
      face.position.set(0, 0.1, 0.315);
      group.add(face);
    }
    root.add(group);
    return { group, plane, base };
  };

  const halves: [Half, Half] = [mkHalf(1), mkHalf(-1)];
  return {
    root,
    halves,
    glow,
    nLocal,
    bLocal: cf.b.clone().transformDirection(inv),
    tLocal: cf.t.clone().transformDirection(inv),
    dispose() {
      disposables.forEach((d) => d.dispose());
      geos.forEach((g) => g.dispose());
    },
  };
}

/** The halves' cut planes, after they've moved: each plane rides with its half. */
export function syncPlanes(o: Obj) {
  for (const h of o.halves) {
    h.group.updateMatrixWorld(true);
    h.plane.copy(h.base).applyMatrix4(h.group.matrixWorld);
  }
}
