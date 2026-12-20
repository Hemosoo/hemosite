/**
 * Q's fire: the anime strike's four inks, per stop. Each palette is four
 * HDR colours, hottest first: a white-hot core, two body colours, and a dark
 * rim. Values over the bloom threshold glow; the rim stays a hard line.
 *
 * The inks are shared uniforms (fx.ts spreads INK into every fire material),
 * so setting them once a frame recolours every slash, streak and ring.
 */
import * as THREE from "three";

type Ink4 = [number, number, number][];

/** In stop order: Penn, Amazon, Projects, PennSori, Dunking, Poker, Contact. */
export const PALETTES: Ink4[] = [
  // Penn: red and blue in hard bands.
  [
    [3.3, 3.0, 3.0],
    [3.0, 0.42, 0.4],
    [0.2, 0.42, 2.7],
    [0.05, 0.03, 0.55],
  ],
  // Amazon: white-hot, amber, orange, a deep ember rim.
  [
    [3.4, 3.0, 2.4],
    [3.3, 1.95, 0.45],
    [2.9, 0.85, 0.08],
    [0.85, 0.16, 0.02],
  ],
  // Projects: line-light. White-hot, cyan, electric blue, a deep indigo rim.
  [
    [3.0, 3.3, 3.4],
    [0.55, 2.7, 3.3],
    [0.12, 0.75, 3.0],
    [0.02, 0.06, 0.6],
  ],
  // A cappella: spotlight white, rose, violet.
  [
    [3.3, 3.0, 3.3],
    [3.0, 0.95, 2.3],
    [1.15, 0.3, 2.7],
    [0.28, 0.02, 0.6],
  ],
  // Basketball: a hardwood-hot red-orange, redder than Amazon's amber.
  [
    [3.4, 2.85, 2.55],
    [3.2, 0.82, 0.32],
    [2.3, 0.2, 0.07],
    [0.6, 0.03, 0.02],
  ],
  // Poker: gold over felt green.
  [
    [3.3, 3.1, 2.3],
    [3.0, 2.15, 0.55],
    [0.32, 1.9, 0.72],
    [0.02, 0.4, 0.16],
  ],
  // Contact: the site's gold, cooling to blue at the rim.
  [
    [3.3, 3.1, 2.6],
    [3.0, 2.1, 0.6],
    [0.3, 0.9, 2.6],
    [0.05, 0.1, 0.6],
  ],
];

export const INK = {
  uInk0: { value: new THREE.Color() },
  uInk1: { value: new THREE.Color() },
  uInk2: { value: new THREE.Color() },
  uInk3: { value: new THREE.Color() },
};

const SLOTS = [INK.uInk0, INK.uInk1, INK.uInk2, INK.uInk3];

/** Set the shared inks to stop k's palette. */
export function setInk(k: number) {
  const pal = PALETTES[Math.max(0, Math.min(PALETTES.length - 1, k))];
  SLOTS.forEach((u, i) => u.value.setRGB(pal[i][0], pal[i][1], pal[i][2]));
}

setInk(0);
