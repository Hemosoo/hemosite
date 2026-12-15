/**
 * The sword's fire takes the colours of whatever it's about to cut, and
 * keeps them through the cut, then cools back to blue on the way to the next
 * stop. Each palette is four HDR inks, hottest first: a white-hot core, two
 * body colours, and a dark rim. Values over the bloom threshold glow.
 *
 * The colour is a function of where on the path the sword is, so the trail
 * it leaves keeps each stretch's colour: looking back down the path, you can
 * see where it was blue, where it went Amazon orange, where it went court red.
 */
import * as THREE from "three";
import { CHECKPOINTS, type Fire } from "../journey";
import { GAP_IN, GAP_OUT, U } from "./world";

type Ink4 = [number, number, number][];

export const PALETTES: Record<Fire, Ink4> = {
  // The default: white-hot core, cyan, electric blue, indigo rim.
  blue: [
    [2.7, 3.1, 3.4],
    [0.5, 2.25, 3.2],
    [0.12, 0.62, 2.7],
    [0.1, 0.05, 0.95],
  ],
  // Penn: red and blue in hard bands.
  penn: [
    [3.3, 3.0, 3.0],
    [3.0, 0.42, 0.4],
    [0.2, 0.42, 2.7],
    [0.05, 0.03, 0.55],
  ],
  // Amazon: white-hot, amber, orange, a deep ember rim.
  amazon: [
    [3.4, 3.0, 2.4],
    [3.3, 1.95, 0.45],
    [2.9, 0.85, 0.08],
    [0.85, 0.16, 0.02],
  ],
  // Poker: gold over felt green.
  poker: [
    [3.3, 3.1, 2.3],
    [3.0, 2.15, 0.55],
    [0.32, 1.9, 0.72],
    [0.02, 0.4, 0.16],
  ],
  // The stage: spotlight white, rose, violet.
  stage: [
    [3.3, 3.0, 3.3],
    [3.0, 0.95, 2.3],
    [1.15, 0.3, 2.7],
    [0.28, 0.02, 0.6],
  ],
  // Hand tracking: mint, teal, a deep teal rim.
  teal: [
    [2.8, 3.3, 3.2],
    [0.6, 3.0, 2.3],
    [0.08, 1.55, 1.45],
    [0.0, 0.32, 0.42],
  ],
  // Basketball: a hardwood-hot red-orange, deeper and redder than Amazon's amber.
  court: [
    [3.4, 2.85, 2.55],
    [3.2, 0.82, 0.32],
    [2.3, 0.2, 0.07],
    [0.6, 0.03, 0.02],
  ],
};

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** Path distance between stops. */
const STEP = U.length > 1 ? U[1] - U[0] : 0.1;

/** How much of checkpoint k's colour the fire has at path position u. */
export function weightAt(k: number, u: number) {
  if (CHECKPOINTS[k].fire === "blue") return 0;
  const inA = U[k] - GAP_IN - STEP * 0.42;
  const inB = U[k] - GAP_IN - STEP * 0.04;
  const outA = U[k] + GAP_OUT + STEP * 0.04;
  const outB = U[k] + GAP_OUT + STEP * 0.36;
  return smooth((u - inA) / (inB - inA)) * (1 - smooth((u - outA) / (outB - outA)));
}

/** The four inks at path position u, written into `out` (four colours). */
export function inksAt(u: number, out: THREE.Color[]) {
  const base = PALETTES.blue;
  let rest = 1;
  for (let i = 0; i < 4; i++) out[i].setRGB(0, 0, 0);
  CHECKPOINTS.forEach((c, k) => {
    const w = weightAt(k, u);
    if (w <= 0) return;
    rest -= w;
    const pal = PALETTES[c.fire];
    for (let i = 0; i < 4; i++) {
      out[i].r += pal[i][0] * w;
      out[i].g += pal[i][1] * w;
      out[i].b += pal[i][2] * w;
    }
  });
  rest = Math.max(0, rest);
  for (let i = 0; i < 4; i++) {
    out[i].r += base[i][0] * rest;
    out[i].g += base[i][1] * rest;
    out[i].b += base[i][2] * rest;
  }
  return out;
}

/** Which checkpoint's colours dominate at u (-1: plain blue). */
export function fireAt(u: number) {
  let best = -1;
  let bw = 0.5;
  CHECKPOINTS.forEach((_, k) => {
    const w = weightAt(k, u);
    if (w > bw) {
      bw = w;
      best = k;
    }
  });
  return best;
}

/** Shared by every fire shader: set once a frame from the sword's position. */
export const INK = {
  uInk0: { value: new THREE.Color() },
  uInk1: { value: new THREE.Color() },
  uInk2: { value: new THREE.Color() },
  uInk3: { value: new THREE.Color() },
};
inksAt(0, [INK.uInk0.value, INK.uInk1.value, INK.uInk2.value, INK.uInk3.value]);

/**
 * The inks along the whole path, as a strip the trail samples by path
 * position: 4 rows (one per ink), values stored over 4 so HDR fits a byte.
 */
export function inkStrip() {
  const W = 1024;
  const data = new Uint8Array(W * 4 * 4);
  const cols = [new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color()];
  for (let x = 0; x < W; x++) {
    inksAt(x / (W - 1), cols);
    for (let row = 0; row < 4; row++) {
      const i = (row * W + x) * 4;
      data[i] = Math.min(255, Math.round((cols[row].r / 4) * 255));
      data[i + 1] = Math.min(255, Math.round((cols[row].g / 4) * 255));
      data[i + 2] = Math.min(255, Math.round((cols[row].b / 4) * 255));
      data[i + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, W, 4, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
}
