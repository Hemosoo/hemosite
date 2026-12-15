/**
 * The journey's world: the path the sword flies, and the things that stand
 * on it to be cut, each one made for its checkpoint: a gate hung with Penn's
 * colours, a tower of parcels for Amazon, a hand-tracking sensor with a
 * hologram hand over it, a microphone on its stand, a hoop with a ball, a
 * house of cards for poker.
 *
 * Every object is built twice, once per half of the cut. Each part carries
 * its own clipping plane, so the halves start out as one whole object and
 * the cut is a real one; and because a part's plane rides with the part, a
 * part can also break away and tumble (parcels bursting, cards scattering,
 * the ball popping loose) while still showing exactly its own side of the
 * cut. Whatever of the inside shows through a cut glows, in the fire's
 * colour, and cools.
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
export const U = CHECKPOINTS.map((_, k) => 0.08 + (k * 0.88) / (N - 1));
/** The sword stops this far short of an object, and dashes this far past it (path fractions). */
export const GAP_IN = 3.8 / LENGTH;
export const GAP_OUT = 3.4 / LENGTH;
/** Where the sword is when the chase begins, just past the trading card. */
export const START_U = 0.035;
/** Where the trading card hangs, at the very start of the trail. */
export const CARD_U = 0.012;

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

// ── canvases ───────────────────────────────────────────────────────────────
const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
};
const tex = (c: HTMLCanvasElement, srgb = true) => {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};
const WIDE = '"Archivo Variable", system-ui, sans-serif';

/** A parcel's side: dark card stock, a band of orange tape, handling arrows. Its twin is the glow (only the orange). */
function parcel(glow: boolean) {
  const [c, x] = canvas(256, 256);
  x.fillStyle = glow ? "#000" : "#232f3e";
  x.fillRect(0, 0, 256, 256);
  if (!glow) {
    x.strokeStyle = "#344559";
    x.lineWidth = 6;
    x.strokeRect(5, 5, 246, 246);
    x.strokeStyle = "rgba(255,255,255,0.05)";
    x.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      x.beginPath();
      x.moveTo(20, 40 + i * 34);
      x.lineTo(90, 40 + i * 34);
      x.stroke();
    }
  }
  const orange = glow ? "#b36b00" : "#ff9900";
  x.fillStyle = orange;
  x.fillRect(110, 0, 36, 256);
  // Two up arrows: this side up.
  x.strokeStyle = orange;
  x.lineWidth = 7;
  x.lineCap = "round";
  for (const ax of [176, 210]) {
    x.beginPath();
    x.moveTo(ax, 224);
    x.lineTo(ax, 178);
    x.moveTo(ax - 12, 192);
    x.lineTo(ax, 178);
    x.lineTo(ax + 12, 192);
    x.stroke();
  }
  return tex(c, !glow);
}

/** A hanging banner in Penn's colours. */
function banner(field: string, band: string, text: string) {
  const [c, x] = canvas(256, 640);
  x.fillStyle = field;
  x.fillRect(0, 0, 256, 640);
  x.fillStyle = band;
  x.fillRect(0, 0, 256, 34);
  x.fillRect(0, 560, 256, 80);
  x.fillRect(18, 0, 12, 640);
  x.fillRect(226, 0, 12, 640);
  // Swallowtail notch at the foot.
  x.globalCompositeOperation = "destination-out";
  x.beginPath();
  x.moveTo(60, 640);
  x.lineTo(128, 586);
  x.lineTo(196, 640);
  x.fill();
  x.globalCompositeOperation = "source-over";
  x.fillStyle = "#f5f1e8";
  x.textAlign = "center";
  x.textBaseline = "middle";
  const ctx = x as CanvasRenderingContext2D & { fontStretch?: string };
  if ("fontStretch" in ctx) ctx.fontStretch = "expanded";
  x.font = `900 92px ${WIDE}`;
  const chars = text.split("");
  const step = Math.min(118, 440 / chars.length);
  chars.forEach((ch, i) => x.fillText(ch, 128, 300 + (i - (chars.length - 1) / 2) * step));
  return tex(c);
}

/** A microphone's grille: bright wire mesh. */
function grille() {
  const [c, x] = canvas(256, 128);
  x.fillStyle = "#d9dee8";
  x.fillRect(0, 0, 256, 128);
  x.strokeStyle = "#5f6676";
  x.lineWidth = 2;
  for (let i = -128; i < 256 + 128; i += 9) {
    x.beginPath();
    x.moveTo(i, 0);
    x.lineTo(i + 128, 128);
    x.moveTo(i, 128);
    x.lineTo(i + 128, 0);
    x.stroke();
  }
  return tex(c);
}

/** A basketball: pebbled orange, black seams. Wrapped on a sphere (u around, v down). */
function ball() {
  const [c, x] = canvas(512, 256);
  x.fillStyle = "#d8661c";
  x.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 2600; i++) {
    x.fillStyle = Math.random() < 0.5 ? "rgba(0,0,0,0.08)" : "rgba(255,200,150,0.07)";
    x.fillRect(Math.random() * 512, Math.random() * 256, 2, 2);
  }
  x.strokeStyle = "#1a0f08";
  x.lineWidth = 6;
  x.beginPath();
  x.moveTo(0, 128);
  x.lineTo(512, 128);
  for (const sx of [128, 384]) {
    x.moveTo(sx, 0);
    x.lineTo(sx, 256);
  }
  x.stroke();
  // The two curved seams.
  for (const sx of [0, 256]) {
    x.beginPath();
    for (let y = 0; y <= 256; y += 4) {
      const xx = sx + 128 + Math.sin((y / 256) * Math.PI) * 70 * (sx ? -1 : 1);
      if (y === 0) x.moveTo(xx, y);
      else x.lineTo(xx, y);
    }
    x.stroke();
  }
  return tex(c);
}

/** A backboard: white glass with a shooter's square. */
function board() {
  const [c, x] = canvas(384, 256);
  x.fillStyle = "#eef2f6";
  x.fillRect(0, 0, 384, 256);
  x.strokeStyle = "#e2541b";
  x.lineWidth = 12;
  x.strokeRect(8, 8, 368, 240);
  x.lineWidth = 9;
  x.strokeRect(132, 120, 120, 96);
  return tex(c);
}

/** A net: a white diamond mesh with clear holes. */
function net() {
  const [c, x] = canvas(256, 128);
  x.strokeStyle = "#ffffff";
  x.lineWidth = 5;
  for (let i = -128; i < 256 + 128; i += 32) {
    x.beginPath();
    x.moveTo(i, 0);
    x.lineTo(i + 128, 128);
    x.moveTo(i, 128);
    x.lineTo(i + 128, 0);
    x.stroke();
  }
  x.fillStyle = "#ffffff";
  x.fillRect(0, 0, 256, 6);
  return tex(c);
}

// ── the objects ────────────────────────────────────────────────────────────
interface Part {
  geo: THREE.BufferGeometry;
  mat: string | string[];
  pos: [number, number, number];
  rot?: [number, number, number];
  /** Inked outline? Thin parts look better without. */
  ink?: boolean;
  /** How far it breaks away and tumbles after the cut (0: stays with its half). */
  fly?: number;
  /** Its own small motion while the scroll rests (see JourneyScene). */
  idle?: Idle;
}

/** The idle motions a part can have. */
export type Idle = "ripple" | "bob" | "breathe" | "hover" | "swing" | "bounce";

/** The object-local "up" for parts that fall. */
const DOWN = new THREE.Vector3(0, -1, 0);

function parts(kind: Kind): Part[] {
  switch (kind) {
    case "arch": {
      // A stone gate: two pillars on plinths, a lintel and cornice, Penn's banners hung between.
      const out: Part[] = [];
      for (const sx of [-1.4, 1.4]) {
        out.push({ geo: new THREE.BoxGeometry(0.62, 3.4, 0.62), mat: "stone", pos: [sx, -0.05, 0], ink: true, fly: 0.08 });
        out.push({ geo: new THREE.BoxGeometry(0.86, 0.36, 0.86), mat: "stoneDark", pos: [sx, -1.9, 0], ink: true, fly: 0.05 });
        out.push({ geo: new THREE.BoxGeometry(0.78, 0.2, 0.78), mat: "stoneDark", pos: [sx, 1.72, 0], ink: true, fly: 0.08 });
      }
      out.push({ geo: new THREE.BoxGeometry(3.7, 0.56, 0.82), mat: "stone", pos: [0, 2.08, 0], ink: true, fly: 0.12 });
      out.push({ geo: new THREE.BoxGeometry(4.0, 0.18, 0.96), mat: "stoneDark", pos: [0, 2.44, 0], ink: true, fly: 0.14 });
      out.push({ geo: new THREE.BoxGeometry(0.46, 0.66, 0.9), mat: "stoneDark", pos: [0, 2.06, 0], ink: true, fly: 0.2 });
      const flag = new THREE.PlaneGeometry(1.0, 2.5);
      out.push({ geo: flag, mat: "bannerRed", pos: [-0.56, 0.5, 0.02], fly: 0.6, idle: "ripple" });
      out.push({ geo: flag, mat: "bannerBlue", pos: [0.56, 0.5, 0.02], fly: 0.6, idle: "ripple" });
      return out;
    }
    case "boxes": {
      // A tower of parcels in dark card stock and orange tape.
      const b = (w: number, h: number, d: number, x: number, y: number, z: number, ry: number): Part => ({
        geo: new THREE.BoxGeometry(w, h, d),
        mat: "parcel",
        pos: [x, y, z],
        rot: [0, ry, 0],
        ink: true,
        fly: 1,
        idle: "bob",
      });
      return [
        b(1.5, 1.1, 1.2, -0.76, -1.55, 0, 0.04),
        b(1.32, 1.18, 1.1, 0.74, -1.51, 0.06, 0.12),
        b(1.46, 1.0, 1.14, 0.02, -0.45, 0, -0.16),
        b(1.02, 0.9, 0.92, -0.38, 0.5, 0.04, 0.22),
        b(0.84, 0.74, 0.8, 0.56, 0.42, -0.02, -0.12),
        b(0.94, 0.8, 0.86, 0.08, 1.31, 0, 0.32),
        b(0.62, 0.46, 0.6, 0.18, 1.94, 0.02, -0.26),
      ];
    }
    case "tower": {
      const out: Part[] = [];
      const cw = 1.25 * 1.15;
      const ch = 1.75 * 1.15;
      const card = new THREE.BoxGeometry(cw, ch, 0.03);
      // A house of cards: two leaning pairs, a floor card, one pair on top.
      const lean = 0.36;
      for (const sx of [-0.62, 0.62]) {
        out.push({ geo: card, mat: "card", pos: [sx - 0.36, -0.95, 0], rot: [0, Math.PI / 2, lean], ink: true, fly: 0.9, idle: "breathe" });
        out.push({ geo: card, mat: "card", pos: [sx + 0.36, -0.95, 0], rot: [0, Math.PI / 2, -lean], ink: true, fly: 0.9, idle: "breathe" });
      }
      out.push({ geo: new THREE.BoxGeometry(2.6, 0.03, cw), mat: "card", pos: [0, -0.05, 0], ink: true, fly: 0.7, idle: "breathe" });
      out.push({ geo: card, mat: "card", pos: [-0.36, 0.85, 0], rot: [0, Math.PI / 2, lean], ink: true, fly: 1.1, idle: "breathe" });
      out.push({ geo: card, mat: "card", pos: [0.36, 0.85, 0], rot: [0, Math.PI / 2, -lean], ink: true, fly: 1.1, idle: "breathe" });
      // Chip stacks around its foot: they spray.
      const chipGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.09, 36);
      const stacks: [number, number, number, string][] = [
        [-1.55, 0.35, 9, "chipA"],
        [1.6, -0.2, 12, "chipB"],
        [1.05, 0.75, 6, "chipC"],
      ];
      for (const [x0, z0, n, m] of stacks)
        for (let i = 0; i < n; i++)
          out.push({ geo: chipGeo, mat: [m + "R", m, m], pos: [x0 + Math.sin(i * 2.3) * 0.02, -1.85 + i * 0.092, z0], rot: [0, i * 0.7, 0], fly: 1.3 });
      return out;
    }
    case "mic": {
      // A vocal microphone on its stand, centred and big: the grille at the sword's height.
      const out: Part[] = [];
      out.push({ geo: new THREE.CylinderGeometry(0.62, 0.7, 0.1, 40), mat: "black", pos: [0, -2.0, 0], ink: true });
      out.push({ geo: new THREE.CylinderGeometry(0.045, 0.045, 1.66, 14), mat: "chrome", pos: [0, -1.15, 0] });
      out.push({ geo: new THREE.CylinderGeometry(0.085, 0.085, 0.22, 16), mat: "black", pos: [0, -0.3, 0] });
      // The microphone: a black handle, a gold band, a big silver grille, tilted toward you.
      const tilt = 0.42;
      const dz = Math.sin(tilt);
      const dy = Math.cos(tilt);
      const hy = -0.02;
      out.push({ geo: new THREE.CylinderGeometry(0.18, 0.115, 0.98, 28), mat: "black", pos: [0, hy, dz * 0.36], rot: [tilt, 0, 0], ink: true, fly: 0.3 });
      out.push({ geo: new THREE.TorusGeometry(0.24, 0.045, 10, 36), mat: "goldBand", pos: [0, hy + dy * 0.53, dz * 0.57], rot: [Math.PI / 2 + tilt, 0, 0], fly: 0.45 });
      out.push({ geo: new THREE.SphereGeometry(0.37, 32, 20), mat: "grille", pos: [0, hy + dy * 0.8, dz * 0.72], ink: true, fly: 0.6 });
      // Its cable, looping down the stand.
      const cable = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.42, -0.06),
        new THREE.Vector3(0.17, -0.8, -0.18),
        new THREE.Vector3(-0.11, -1.3, -0.15),
        new THREE.Vector3(0.15, -1.7, 0.1),
        new THREE.Vector3(0.55, -1.94, 0.35),
      ]);
      out.push({ geo: new THREE.TubeGeometry(cable, 60, 0.025, 6, false), mat: "black", pos: [0, 0, 0], idle: "swing" });
      return out;
    }
    case "hoop": {
      // A hoop on its pole: backboard, rim and net, and a ball bouncing in front of it.
      const out: Part[] = [];
      out.push({ geo: new THREE.CylinderGeometry(0.08, 0.1, 3.6, 14), mat: "pole", pos: [0.95, -0.25, -1.05], ink: true });
      out.push({ geo: new THREE.BoxGeometry(0.9, 0.08, 0.08), mat: "pole", pos: [0.5, 1.35, -0.92], ink: true, fly: 0.1 });
      out.push({ geo: new THREE.BoxGeometry(1.7, 1.12, 0.06), mat: ["boardEdge", "boardEdge", "boardEdge", "boardEdge", "board", "boardEdge"], pos: [0, 1.42, -0.8], ink: true, fly: 0.15 });
      out.push({ geo: new THREE.TorusGeometry(0.34, 0.034, 10, 40), mat: "rim", pos: [0, 0.98, -0.4], rot: [Math.PI / 2, 0, 0], fly: 0.25 });
      out.push({ geo: new THREE.CylinderGeometry(0.34, 0.21, 0.56, 24, 1, true), mat: "net", pos: [0, 0.69, -0.4], fly: 0.35, idle: "swing" });
      out.push({ geo: new THREE.SphereGeometry(0.36, 32, 20), mat: "ball", pos: [-0.35, -1.0, 0.45], rot: [0.4, 0.6, 0], ink: true, fly: 1.6, idle: "bounce" });
      return out;
    }
    case "hand": {
      // A hand-tracking sensor bar with a hologram hand held over it.
      const out: Part[] = [];
      out.push({ geo: new THREE.BoxGeometry(1.8, 0.2, 0.52), mat: "sensor", pos: [0, -1.8, 0], ink: true });
      for (const sx of [-0.5, 0, 0.5]) out.push({ geo: new THREE.SphereGeometry(0.055, 12, 8), mat: "sensorDot", pos: [sx, -1.69, 0.12] });
      // The field the sensor reads: a soft cone of light.
      out.push({ geo: new THREE.CylinderGeometry(1.25, 0.32, 2.9, 40, 1, true), mat: "holoCone", pos: [0, -0.3, 0], fly: 0.1 });
      out.push({ geo: new THREE.TorusGeometry(1.3, 0.012, 6, 80), mat: "holo", pos: [0, 1.15, 0], rot: [Math.PI / 2, 0, 0], fly: 0.3 });
      // The hand: palm, wrist, four fingers and a thumb, in jointed segments.
      out.push({ geo: new THREE.BoxGeometry(0.98, 1.04, 0.2), mat: "holo", pos: [0, 0.2, 0], fly: 0.35, idle: "hover" });
      out.push({ geo: new THREE.CylinderGeometry(0.3, 0.34, 0.5, 18), mat: "holo", pos: [0, -0.55, 0], fly: 0.3, idle: "hover" });
      const seg = (len: number) => new THREE.CylinderGeometry(0.07, 0.075, len, 12);
      const joint = new THREE.SphereGeometry(0.09, 12, 8);
      const fingers: [number, number, number[]][] = [
        [-0.36, 0.12, [0.4, 0.28, 0.22]],
        [-0.12, 0.04, [0.46, 0.32, 0.24]],
        [0.12, -0.03, [0.44, 0.3, 0.23]],
        [0.36, -0.12, [0.34, 0.24, 0.2]],
      ];
      for (const [fx, ang, lens] of fingers) {
        let x0 = fx;
        let y0 = 0.74;
        lens.forEach((len, j) => {
          const a = ang * (1 + j * 0.4);
          out.push({ geo: joint, mat: "holo", pos: [x0, y0, 0], fly: 0.6 + j * 0.25, idle: "hover" });
          const mx = x0 - Math.sin(a) * len * 0.5;
          const my = y0 + Math.cos(a) * len * 0.5;
          out.push({ geo: seg(len), mat: "holo", pos: [mx, my, 0], rot: [0, 0, a], fly: 0.6 + j * 0.25, idle: "hover" });
          x0 -= Math.sin(a) * len;
          y0 += Math.cos(a) * len;
        });
      }
      // Thumb, angled out.
      let tx = -0.5;
      let ty = 0.0;
      [0.36, 0.28].forEach((len, j) => {
        const a = 0.9 - j * 0.3;
        out.push({ geo: joint, mat: "holo", pos: [tx, ty, 0.04], fly: 0.7, idle: "hover" });
        out.push({ geo: seg(len), mat: "holo", pos: [tx - Math.sin(a) * len * 0.5, ty + Math.cos(a) * len * 0.5, 0.04], rot: [0, 0, a], fly: 0.7, idle: "hover" });
        tx -= Math.sin(a) * len;
        ty += Math.cos(a) * len;
      });
      return out;
    }
    default:
      return [];
  }
}

const SCALE: Partial<Record<Kind, number>> = { arch: 1.15, boxes: 1.12, tower: 1.5, mic: 1.75, hoop: 1.5, hand: 1.35 };

export interface PartRig {
  /** Pivot at the part's rest position: tumbling is applied here. */
  pg: THREE.Group;
  /** Undoes the pivot's offset, so the part's own transform stays in object space. */
  inner: THREE.Group;
  plane: THREE.Plane;
  base: THREE.Plane;
  rest: THREE.Vector3;
  fly: number;
  dir: THREE.Vector3;
  spin: THREE.Vector3;
  idle?: Idle;
  /** A per-part phase, so idle motions don't move in lockstep. */
  phase: number;
}

export interface Half {
  group: THREE.Group;
  parts: PartRig[];
}

export interface Obj {
  root: THREE.Group;
  halves: [Half, Half];
  glow: { value: THREE.Color };
  /** Hologram materials, which flicker as they're cut (and their resting opacity). */
  holo: { m: THREE.Material & { opacity: number }; base: number }[];
  /** The cut's directions in the object's own space: its normal, the blade's line, the path. */
  nLocal: THREE.Vector3;
  bLocal: THREE.Vector3;
  tLocal: THREE.Vector3;
  down: THREE.Vector3;
  dispose(): void;
}

export interface Shared {
  ramp: THREE.Texture;
  face: THREE.Texture;
  back: THREE.Texture;
  chips: { rim: THREE.Texture; face: THREE.Texture }[];
  parcel: THREE.Texture;
  parcelGlow: THREE.Texture;
  bannerRed: THREE.Texture;
  bannerBlue: THREE.Texture;
  grille: THREE.Texture;
  ball: THREE.Texture;
  board: THREE.Texture;
  net: THREE.Texture;
  dispose(): void;
}

export function shared(ramp: THREE.Texture, portrait: string): Shared {
  const s = {
    ramp,
    face: cardFace(portrait),
    back: cardBack(),
    chips: [chip("#151515", "#efe9dc"), chip("#efe9dc", "#1a1a1a"), chip("#1d6b45", "#f3e6c4")],
    parcel: parcel(false),
    parcelGlow: parcel(true),
    bannerRed: banner("#990000", "#011f5b", "PENN"),
    bannerBlue: banner("#011f5b", "#990000", "’27"),
    grille: grille(),
    ball: ball(),
    board: board(),
    net: net(),
  };
  return {
    ...s,
    dispose() {
      const all = [s.face, s.back, s.parcel, s.parcelGlow, s.bannerRed, s.bannerBlue, s.grille, s.ball, s.board, s.net];
      all.forEach((t) => t.dispose());
      s.chips.forEach((c) => {
        c.rim.dispose();
        c.face.dispose();
      });
    },
  };
}

/** The inside of whatever the cut opens glows in the fire's colour. */
function withGlow<M extends THREE.Material>(m: M, glow: { value: THREE.Color }) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGlow = glow;
    sh.fragmentShader = sh.fragmentShader
      .replace("void main() {", "uniform vec3 uGlow;\nvoid main() {")
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n  if (!gl_FrontFacing) gl_FragColor = vec4(uGlow, 1.0);");
  };
  return m;
}

const hash = (x: number) => {
  const s = Math.sin(x * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

export function buildObject(k: number, sh: Shared): Obj | null {
  const c = CHECKPOINTS[k];
  const list = parts(c.kind);
  if (!list.length) return null;
  const cf = CUTFRAMES[k];
  const root = new THREE.Group();
  root.position.copy(cf.o);
  // Face the incoming sword: local +z points back along the path.
  root.lookAt(cf.o.clone().sub(cf.t));
  root.scale.setScalar(SCALE[c.kind] ?? 1);
  root.updateMatrixWorld(true);
  // The cut plane in the object's own space.
  const inv = root.matrixWorld.clone().invert();
  const nLocal = cf.n.clone().transformDirection(inv);
  const down = DOWN.clone().transformDirection(inv);
  const glow = { value: new THREE.Color(0, 0, 0) };
  const disposables: { dispose(): void }[] = [];
  const geos = new Set<THREE.BufferGeometry>();
  const holo: Obj["holo"] = [];

  /** One material by name, clipped to one plane. */
  const make = (key: string, plane: THREE.Plane): THREE.Material => {
    const clip = [plane];
    const toon = (o: THREE.MeshToonMaterialParameters) => {
      const m = withGlow(new THREE.MeshToonMaterial({ gradientMap: sh.ramp, side: THREE.DoubleSide, clippingPlanes: clip, ...o }), glow);
      disposables.push(m);
      return m;
    };
    const basic = (o: THREE.MeshBasicMaterialParameters, flicker = 0) => {
      const m = new THREE.MeshBasicMaterial({ clippingPlanes: clip, ...o });
      disposables.push(m);
      if (flicker) holo.push({ m, base: flicker });
      return m;
    };
    switch (key) {
      case "stone":
        return toon({ color: "#5a5f7a" });
      case "stoneDark":
        return toon({ color: "#3a3f58" });
      case "bannerRed":
        return toon({ map: sh.bannerRed, emissiveMap: sh.bannerRed, emissive: "#ffffff", emissiveIntensity: 0.45, alphaTest: 0.5 });
      case "bannerBlue":
        return toon({ map: sh.bannerBlue, emissiveMap: sh.bannerBlue, emissive: "#ffffff", emissiveIntensity: 0.6, alphaTest: 0.5 });
      case "parcel":
        return toon({ map: sh.parcel, emissiveMap: sh.parcelGlow, emissive: "#ffffff", emissiveIntensity: 1.25 });
      case "card":
        return toon({ color: "#efe9dc" });
      case "black":
        return toon({ color: "#1c1f27" });
      case "chrome":
        return toon({ color: "#aab4c8" });
      case "goldBand":
        return toon({ color: "#e0b45c", emissive: "#5a3d10", emissiveIntensity: 0.6 });
      case "grille":
        return toon({ map: sh.grille, emissiveMap: sh.grille, emissive: "#ffffff", emissiveIntensity: 0.35 });
      case "pole":
        return toon({ color: "#262c3c" });
      case "board":
        return toon({ map: sh.board, emissiveMap: sh.board, emissive: "#ffffff", emissiveIntensity: 0.25 });
      case "boardEdge":
        return toon({ color: "#d9dee6" });
      case "rim":
        return toon({ color: "#e2541b", emissive: "#e2541b", emissiveIntensity: 0.35 });
      case "net":
        return toon({ map: sh.net, alphaTest: 0.4, emissive: "#ffffff", emissiveIntensity: 0.25, emissiveMap: sh.net });
      case "ball":
        return toon({ map: sh.ball, emissiveMap: sh.ball, emissive: "#ffffff", emissiveIntensity: 0.25 });
      case "sensor":
        return toon({ color: "#11161f" });
      case "sensorDot":
        return basic({ color: new THREE.Color(0.4, 2.6, 2.3) });
      case "holo":
        return basic({ color: new THREE.Color(0.18, 1.5, 1.35), transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false }, 0.62);
      case "holoCone":
        return basic(
          { color: new THREE.Color(0.06, 0.55, 0.52), transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide },
          0.32
        );
      case "bigcard":
        return toon({ map: sh.face, color: "#ffffff" });
      case "bigcardBack":
        return toon({ map: sh.back });
      case "bigcardEdge":
        return toon({ color: "#f3efe6" });
      default: {
        // Chips: chipA / chipA + R for the rim.
        const i = key.startsWith("chipA") ? 0 : key.startsWith("chipB") ? 1 : 2;
        return toon({ map: key.endsWith("R") ? sh.chips[i].rim : sh.chips[i].face });
      }
    }
  };

  const center = new THREE.Vector3(0, 0, 0);
  const mkHalf = (sign: 1 | -1): Half => {
    const group = new THREE.Group();
    const rigs: PartRig[] = [];
    list.forEach((pt, pi) => {
      geos.add(pt.geo);
      const base = new THREE.Plane(nLocal.clone().multiplyScalar(sign), 0);
      const plane = base.clone();
      let mat: THREE.Material | THREE.Material[];
      if (Array.isArray(pt.mat)) {
        if (pt.mat[0] === "bigcard") {
          const e = make("bigcardEdge", plane);
          mat = [e, e, e, e, make("bigcard", plane), make("bigcardBack", plane)];
        } else mat = pt.mat.map((m) => make(m, plane));
      } else mat = make(pt.mat, plane);
      const rest = new THREE.Vector3(...pt.pos);
      const pg = new THREE.Group();
      pg.position.copy(rest);
      const inner = new THREE.Group();
      inner.position.copy(rest).negate();
      pg.add(inner);
      const mesh = new THREE.Mesh(pt.geo, mat);
      mesh.position.copy(rest);
      if (pt.rot) mesh.rotation.set(...pt.rot);
      inner.add(mesh);
      if (pt.ink) {
        const ink = new THREE.MeshBasicMaterial({ color: "#04060d", side: THREE.BackSide, clippingPlanes: [plane] });
        disposables.push(ink);
        const o = new THREE.Mesh(pt.geo, ink);
        o.position.copy(mesh.position);
        o.rotation.copy(mesh.rotation);
        o.scale.setScalar(1.045);
        inner.add(o);
      }
      group.add(pg);
      // Away from the middle, off to this half's side of the cut, with a little chance in it.
      const dir = rest
        .clone()
        .sub(center)
        .setZ(rest.z * 0.3)
        .normalize()
        .multiplyScalar(0.7)
        .addScaledVector(nLocal, sign * 0.85)
        .add(new THREE.Vector3(hash(pi + 1.3) - 0.5, hash(pi + 2.9) * 0.6, hash(pi + 4.7) - 0.5).multiplyScalar(0.6))
        .normalize();
      const spin = new THREE.Vector3(hash(pi + 7.1) - 0.5, hash(pi + 8.3) - 0.5, hash(pi + 9.7) - 0.5).normalize();
      rigs.push({ pg, inner, plane, base, rest, fly: pt.fly ?? 0, dir, spin, idle: pt.idle, phase: hash(pi + 0.77) * 6.28 });
    });
    root.add(group);
    return { group, parts: rigs };
  };

  const halves: [Half, Half] = [mkHalf(1), mkHalf(-1)];
  return {
    root,
    halves,
    glow,
    holo,
    nLocal,
    bLocal: cf.b.clone().transformDirection(inv),
    tLocal: cf.t.clone().transformDirection(inv),
    down,
    dispose() {
      disposables.forEach((d) => d.dispose());
      geos.forEach((g) => g.dispose());
    },
  };
}

/** Each part's cut plane, after it has moved: the plane rides with the part. */
export function syncPlanes(o: Obj) {
  for (const h of o.halves) {
    h.group.updateMatrixWorld(true);
    for (const pr of h.parts) pr.plane.copy(pr.base).applyMatrix4(pr.inner.matrixWorld);
  }
}
