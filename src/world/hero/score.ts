/**
 * What he does, all the way along the route. Places are in the model's own
 * metres, z up; a strike is written from where he stands: x to his left, y
 * up, z ahead of him. Everything is a function of the route clock, so the
 * whole performance runs backwards when you walk back.
 */
import * as THREE from "three";
import { aim, free, swing, type Pose, type SwingDef, type V3 } from "../../blade/kata";
import { drawnFrom, type Body, type BodyKey } from "../../blade/man";
import type { SetName } from "../model";

export const P3 = (x: number, y: number, z: number): V3 => [x, z, -y];
/** The way he faces, from a direction on the plan. */
export const face = (dx: number, dy: number) => Math.atan2(dx, -dy);
const k = (t: number, p: V3, yaw: number, o: Partial<BodyKey> = {}): BodyKey => ({ t, p: P3(...p), yaw, ...o });

/** When an edge meets its mark; how long the clock is held for it; and how hard the picture prints. */
export interface Hit {
  t: number;
  /** Slowest speed of the clock, and the seconds either side it takes hold. */
  slow: number;
  w: [number, number];
  print: number;
}
export const HIT = { block: -3.84, gate: 1.5, shutter: 11.42, shutter2: 11.62, card: 15.05, line: 19.75, web: 24.07, dive: 40.36, curtain: 48.2, dunk: 56.5, deck: 61.0, rope: 68.32, town: 77.7, plant: 79.5 };
export const HITS: Hit[] = [
  { t: HIT.block, slow: 0.22, w: [0.12, 0.5], print: 1 },
  { t: HIT.gate, slow: 0.2, w: [0.16, 0.42], print: 1 },
  { t: HIT.shutter, slow: 0.3, w: [0.12, 0.1], print: 0.8 },
  { t: HIT.shutter2, slow: 0.16, w: [0.1, 0.3], print: 1 },
  { t: HIT.card, slow: 0.2, w: [0.14, 0.36], print: 1 },
  { t: HIT.line, slow: 0.2, w: [0.14, 0.36], print: 1 },
  { t: HIT.web, slow: 0.24, w: [0.5, 0.3], print: 0.9 },
  { t: HIT.dive, slow: 0.22, w: [0.5, 0.34], print: 1 },
  { t: HIT.curtain, slow: 0.2, w: [0.3, 0.5], print: 1 },
  { t: HIT.dunk, slow: 0.26, w: [0.3, 0.34], print: 0.85 },
  { t: HIT.deck, slow: 0.22, w: [0.2, 0.4], print: 1 },
  { t: HIT.rope, slow: 0.25, w: [0.12, 0.3], print: 0.9 },
  { t: HIT.town, slow: 0.13, w: [0.4, 0.7], print: 1 },
  { t: HIT.plant, slow: 0.55, w: [0.05, 0.24], print: 0 },
];
const smooth = (x: number) => ((x = Math.max(0, Math.min(1, x))), x * x * (3 - 2 * x));
/** How fast the route's clock runs here, walking forwards. */
export const slowAt = (t: number) => HITS.reduce((v, h) => {
  const d = t - h.t, q = d < 0 ? smooth(1 + d / h.w[0]) : 1 - smooth((d - h.w[1] * 0.35) / (h.w[1] * 0.65));
  return Math.min(v, 1 - (1 - h.slow) * q);
}, 1);

// ── where he is ──────────────────────────────────────────────────────────
const E = face(1, 0), N = Math.PI, W = face(-1, 0), S0 = 0;
/** Where the block stood, and the way it faced. */
const B0: V3 = [-53.2, -26.35, 0.04], T0: V3 = [-53.3, -27.1, 0.04], FRONT = face(-0.91, -0.42);
/** At the edge of the roof, facing whoever is at the bench. */
export const ROOF: V3 = [6.9, -11.3, 46], LOOK = face(1, 0.6);
/** On the bench he leaves the ground at one size and lands at another; see `stature`. */
export const LEAP: [number, number] = [39.25, 41.35];
/** The top of it, and which way he's facing then: out over the roofs. */
const TOP = 40.3, OVER = face(-1, -0.22);
export const KEYS: BodyKey[] = [
  // out of the block
  k(-99, [...B0], FRONT, { hands: "none", low: 1, step: 0.35, bend: 0.75, nod: 0.5 }),
  k(-3.5, [...B0], FRONT, { hands: "none", low: 1, step: 0.35, bend: 0.75, nod: 0.5 }),
  k(-2.85, [...B0], FRONT, { hands: "none", low: 0.12, step: 0.3, bend: -0.16, nod: -0.2 }),
  k(-2.36, [...B0], FRONT, { hands: "right", low: 0.1, step: 0.4, bend: -0.12, nod: -0.3, turn: -0.15 }),
  k(-1.95, [...B0], FRONT, { hands: "right", low: 0.45, step: 0.8, bend: 0.1, turn: 0.25, nod: 0 }),
  k(-1.5, [...B0], FRONT, { hands: "right", low: 0.3, step: 0.6, bend: 0.04, turn: 0.1, nod: 0.02 }),
  k(-1.0, [...B0], FRONT, { hands: "draw", low: 0.12, step: 0.4, bend: 0.08, turn: 0.05, nod: 0.3 }),
  k(-0.62, [...B0], FRONT, { hands: "draw", low: 0.06, step: 0.2, bend: 0.06, nod: 0.34 }),
  k(-0.36, [...B0], FRONT, { hands: "left", step: 0.15, bend: 0.02, nod: 0.1 }),
  // the gate
  k(0, [...T0], face(1, 0.75), { hands: "left", step: 0.16, turn: -0.1, look: 0.35, nod: -0.1 }),
  k(0.3, [...T0], face(1, 0.75), { hands: "left", step: 0.16, turn: -0.1, look: 0.35, nod: -0.1 }),
  k(0.95, [-53.1, -26.15, 0.04], face(1, 0.2), { hands: "draw", low: 0.62, step: -0.7, turn: 0.42, bend: 0.26, nod: -0.12, look: -0.2 }),
  k(1.34, [-53.1, -26.15, 0.04], face(1, 0.18), { hands: "draw", low: 0.74, step: -0.75, turn: 0.55, bend: 0.32, nod: -0.16, look: -0.3 }),
  k(1.56, [-52.8, -26.1, 0.04], face(1, 0.12), { hands: "right", low: 0.5, step: -0.95, turn: -0.35, bend: 0.02, nod: -0.08 }),
  k(2.15, [-52.75, -26.1, 0.04], face(1, 0.12), { hands: "right", low: 0.42, step: -0.95, turn: -0.62, bend: -0.04, nod: -0.05, walk: true }),
  k(3.95, [-43.0, -21.9, 0.04], face(0.8, 0.6), { hands: "none", low: 0.6, step: 0.4, bend: 0.3 }),
  k(4.4, [-39.9, -20.35, 0.9], face(1, 0.2), { hands: "none", low: 0.5, step: 0.3, bend: 0.2 }),
  k(4.8, [-39.8, -20.3, 0.9], face(-0.75, -1), { hands: "left", step: 0.14, turn: -0.1, look: -0.35, nod: -0.04 }),
  k(5.3, [-39.8, -20.3, 0.9], face(-0.75, -1), { hands: "left", step: 0.14, turn: -0.1, look: -0.35, nod: -0.04 }),
  k(5.75, [-38.6, -22.2, 0.04], face(1, -0.25), { hands: "none", low: 0.6, step: 0.4, bend: 0.3, walk: true }),
  // down the grate and along the steam tunnel
  k(7.9, [-25.5, -23.7, 0.04], face(1, 0.1), { hands: "none", low: 0.5, step: 0.4, bend: 0.3 }),
  k(8.45, [-24.0, -22.3, -5.4], N, { hands: "left", low: 0.95, step: 0.5, bend: 0.45, nod: -0.3, air: 0 }),
  k(8.8, [-24.0, -22.2, -5.4], N, { hands: "none", low: 0.4, step: 0.3, bend: 0.3, walk: true }),
  k(10.95, [-24.0, -2.4, -5.4], N, { hands: "draw", low: 0.5, step: -0.7, turn: 0.35, bend: 0.25 }),
  k(11.3, [-24.0, -1.8, -5.4], N, { hands: "both", low: 0.45, step: -0.7, turn: -0.35, bend: 0.0 }),
  k(11.44, [-24.0, -1.45, -5.4], N, { hands: "both", low: 0.7, step: -0.9, turn: 0.2, bend: 0.25 }),
  k(11.54, [-24.0, -1.35, -5.4], N, { hands: "both", low: 0.7, step: -0.9, turn: 0.35, bend: 0.1 }),
  k(11.66, [-24.0, -1.2, -5.4], N, { hands: "both", low: 0.65, step: -1, turn: -0.35, bend: 0.12 }),
  k(11.86, [-24.0, -1.1, -5.4], N, { hands: "right", low: 0.55, step: -0.9, turn: -0.5, bend: 0.1, walk: true }),
  k(12.5, [-24.0, 9.9, -5.4], N, { hands: "none", low: 0.85, step: 0.3, bend: 0.4 }),
  k(13.25, [-24.6, 12.6, 0.6], face(-1, 0.4), { hands: "none", low: 0.8, step: 0.6, bend: 0.4 }),
  // 2026: what doesn't fit
  k(14.35, [-24.8, 12.7, 0.6], W, { hands: "both", low: 0.25, step: 0.55, bend: 0, turn: 0 }),
  k(14.85, [-24.8, 12.7, 0.6], W, { hands: "both", low: 0.15, step: 0.5, bend: -0.08, turn: -0.1, nod: 0.05 }),
  k(15.1, [-25.1, 12.7, 0.6], W, { hands: "both", low: 0.72, step: 0.95, bend: 0.3, turn: 0.05, nod: -0.2 }),
  k(15.75, [-25.1, 12.7, 0.6], W, { hands: "both", low: 0.62, step: 0.95, bend: 0.2, turn: 0, nod: -0.15 }),
  k(16.35, [-25.1, 12.7, 0.6], W, { hands: "both", low: 0.62, step: 0.95, bend: 0.2, turn: 0, nod: -0.15 }),
  k(16.95, [-25.3, 11.4, 0.6], face(-1, -0.4), { hands: "none", low: 0.1, step: 0.2, walk: true }),
  k(17.7, [-27.4, 8.5, 0.6], face(-0.7, -1), { hands: "none", low: 0.7, step: 0.4, bend: 0.4 }),
  // up the front of the building
  k(18.3, [-31.0, 7.0, 4.2], face(-0.8, 0.6), { hands: "none", low: 0.2, step: 0.6, bend: 0.1, air: 0.4 }),
  k(18.85, [-32.3, 8.9, 5.9], face(-0.5, 1), { hands: "left", low: 0.85, step: 0.6, bend: 0.4 }),
  // 2025: the line
  k(19.32, [-33.1, 9.85, 6.68], face(-0.25, 1), { hands: "draw", low: 0.6, step: -0.6, turn: 0.6, bend: 0.2 }),
  k(19.55, [-33.1, 9.85, 6.68], face(-0.25, 1), { hands: "draw", low: 0.7, step: -0.7, turn: 0.7, bend: 0.24 }),
  k(19.82, [-33.1, 9.98, 6.68], face(-0.25, 1), { hands: "right", low: 0.6, step: -1, turn: -0.4, bend: 0.1 }),
  k(20.3, [-33.1, 9.98, 6.68], face(-0.25, 1), { hands: "right", low: 0.5, step: -0.95, turn: -0.75, bend: 0.06, look: 0.4 }),
  k(20.9, [-33.1, 9.98, 6.68], face(-0.25, 1), { hands: "right", low: 0.5, step: -0.95, turn: -0.75, bend: 0.06, look: 0.4 }),
  k(21.35, [-32.2, 8.7, 5.9], face(1, -0.4), { hands: "none", low: 0.2, step: 0.3, walk: true }),
  k(21.95, [-29.9, 8.5, 5.9], face(0.6, -1), { hands: "none", low: 0.8, step: 0.4, bend: 0.4 }),
  k(22.55, [-27.6, 7.0, 9.4], face(1, 0.7), { hands: "none", low: 0.2, step: 0.6, bend: 0.1, air: 0.4 }),
  k(23.1, [-25.2, 10.2, 11.2], face(0.4, 1), { hands: "none", low: 0.85, step: 0.6, bend: 0.4 }),
  // 2024: the web
  k(23.45, [-25.0, 11.6, 11.2], face(0, 1), { hands: "both", low: 0.35, step: 0.6, bend: 0.05, turn: -0.3 }),
  k(23.7, [-25.0, 11.75, 11.2], face(0, 1), { hands: "both", low: 0.55, step: 0.8, turn: 0.4, bend: 0.1 }),
  k(23.95, [-25.0, 11.85, 11.2], face(0, 1), { hands: "both", low: 0.5, step: 0.8, turn: -0.4, bend: 0.1 }),
  k(24.2, [-25.0, 11.9, 11.2], face(0, 1), { hands: "right", low: 0.6, step: -0.95, turn: -0.5, bend: 0.1 }),
  k(24.7, [-25.0, 11.9, 11.2], face(0.3, -1), { hands: "right", low: 0.1, step: 0.2, turn: 0, look: 0.3 }),
  k(25.35, [-25.0, 11.9, 11.2], face(0.3, -1), { hands: "right", low: 0.1, step: 0.2, turn: 0, look: 0.3, walk: true }),
  // the belt, down to the workshop
  k(26.2, [-20.6, 12.6, 11.2], face(1, 0.6), { hands: "none", low: 0.5, step: 0.4 }),
  k(26.6, [-19.4, 14, 12.12], E, { hands: "none", low: 0.55, step: 0.7, bend: 0.15 }),
  k(27.3, [-16.8, 14, 12.12], E, { hands: "none", low: 0.6, step: 0.8, bend: 0.2, turn: -0.5, look: -0.2 }),
  k(29.7, [-3.0, 14, 5.2], E, { hands: "none", low: 0.7, step: 0.8, bend: 0.3, turn: -0.4 }),
  k(30.5, [-2.7, 13.6, 0.03], face(1, 0.2), { hands: "left", low: 0.95, step: 0.6, bend: 0.5 }),
  k(31.0, [-2.6, 13.6, 0.03], face(1, 0.2), { hands: "none", low: 0.2, step: 0.3, walk: true }),
  // Projects: at the bench, like anyone who made it
  k(32.4, [-0.45, 14.35, 0.03], face(1, 0.7), { hands: "none", step: 0.1, bend: 0.1, nod: 0.15 }),
  k(33.0, [-0.45, 14.4, 0.03], face(1, 0.5), { hands: "left", step: 0.16, bend: 0.16, nod: 0.2, look: 0.1, turn: 0.1 }),
  k(35.0, [-0.45, 14.4, 0.03], face(1, 0.5), { hands: "left", step: 0.16, bend: 0.16, nod: 0.2, look: 0.1, turn: 0.1, walk: true }),
  k(36.35, [5.2, 14.25, 0.03], face(1, 0.6), { hands: "none", low: 0.4, step: 0.4, bend: 0.25 }),
  k(36.62, [6.15, 15.2, 0.03], face(-0.3, 1), { hands: "none", low: 0.7, step: 0.3, bend: 0.4 }),
  k(37.0, [5.5, 15.5, 1.0], N, { hands: "none", low: 0.6, step: 0.3, bend: 0.3 }),
  k(37.4, [5.5, 15.6, 1.0], N, { hands: "none", low: 0.05, step: 0.1, walk: true }),
  k(38.7, [5.5, 17.4, 1.0], N, { hands: "left", low: 0.1, step: 0.1, nod: 0.3 }),
  k(LEAP[0] - 0.02, [5.5, 17.5, 1.0], face(-0.7, 1), { hands: "left", low: 0.95, step: 0.4, bend: 0.5, nod: -0.2 }),
  // in the air he's his own middle; `stature` carries him
  k(LEAP[0], [0, 0, 0], face(-0.7, 1), { hands: "left", low: 0.95, step: 0.4, bend: 0.5, nod: -0.2 }),
  k(39.62, [0, 0, 0], face(-1, 0.4), { hands: "draw", low: 0.25, step: 0.75, bend: -0.1, turn: 0.3 }),
  k(40.0, [0, 0, 0], OVER, { hands: "both", low: 0.75, step: 1, bend: -0.34, nod: 0.25 }),
  k(40.24, [0, 0, 0], OVER, { hands: "both", low: 0.85, step: 1.05, bend: -0.42, nod: 0.3 }),
  k(40.42, [0, 0, 0], OVER, { hands: "both", low: 0.7, step: 0.95, bend: 0.5, nod: 0.2 }),
  k(40.8, [0, 0, 0], OVER, { hands: "both", low: 0.8, step: 0.95, bend: 0.6, nod: 0.1 }),
  k(LEAP[1] - 0.01, [0, 0, 0], face(0, -1), { hands: "right", low: 1, step: 0.9, bend: 0.5, nod: -0.2 }),
  k(LEAP[1], [31, 42, 0], face(0, -1), { hands: "right", low: 1, step: 0.9, bend: 0.5, nod: -0.2 }),
  k(41.7, [31, 42, 0], face(0, -1), { hands: "none", low: 0.6, step: 0.6, bend: 0.3, walk: true }),
  // PennSori: down the aisle and up to the microphone
  k(45.7, [31, 17.7, 0.19], S0, { hands: "none", low: 0.7, step: 0.4, bend: 0.3 }),
  k(46.15, [30.6, 14.6, 1.12], S0, { hands: "none", low: 0.7, step: 0.4, bend: 0.3, walk: true }),
  k(46.75, [30.35, 10.6, 1.12], S0, { hands: "none", step: 0.1 }),
  k(47.0, [30.2, 10.45, 1.12], face(-0.1, 1), { hands: "none", step: 0.12, bend: -0.03, nod: -0.06 }),
  k(47.45, [30.2, 10.45, 1.12], face(-0.1, 1), { hands: "none", step: 0.12, bend: -0.03, nod: -0.06 }),
  k(47.85, [30.6, 9.0, 1.12], face(0.1, -1), { hands: "draw", low: 0.6, step: -0.6, turn: 0.5, bend: 0.2 }),
  k(48.05, [30.7, 8.6, 1.12], S0, { hands: "draw", low: 0.7, step: -0.7, turn: 0.6, bend: 0.25 }),
  k(48.3, [30.8, 8.3, 1.12], S0, { hands: "right", low: 0.55, step: -1, turn: -0.4, bend: 0.05 }),
  k(48.9, [30.8, 8.2, 1.12], S0, { hands: "right", low: 0.45, step: -0.9, turn: -0.7, bend: 0.0, walk: true }),
  // Dunking
  k(52.6, [31.4, -13.2, 1.12], S0, { hands: "none", step: 0.1 }),
  k(53.4, [30.6, -15.6, 1.12], face(0.6, 1), { hands: "none", low: 0.12, step: 0.2, look: 0.1 }),
  k(55.1, [30.6, -15.6, 1.12], face(0.6, 1), { hands: "none", low: 0.12, step: 0.2, look: 0.1, walk: true }),
  k(55.95, [31.05, -18.1, 1.12], S0, { hands: "none", low: 0.95, step: 0.6, bend: 0.4, nod: -0.4 }),
  k(56.36, [31.12, -19.75, 1.12], S0, { hands: "none", low: 0, step: 0.7, bend: -0.22, nod: -0.3, turn: 0.5, air: 1.62 }),
  k(56.52, [31.14, -19.98, 1.12], S0, { hands: "none", low: 0, step: 0.5, bend: 0.16, nod: 0.1, turn: -0.2, air: 1.5 }),
  k(56.95, [31.1, -20.02, 1.12], S0, { hands: "none", low: 0.05, step: 0.3, bend: 0.1, nod: 0.3, turn: -0.1, air: 1.28 }),
  k(57.3, [31, -20.42, 1.12], S0, { hands: "none", low: 0.2, step: 0.1, air: 0 }),
  k(58.3, [31, -20.42, -4.82], S0, { hands: "none", low: 1, step: 0.4, bend: 0.5, nod: -0.2 }),
  // Poker
  k(59.2, [31, -20.42, -4.82], face(-1, -0.3), { hands: "none", low: 0.6, step: 0.3, bend: 0.3 }),
  k(59.9, [29.1, -21.9, -5.58], face(1, 0.4), { hands: "none", low: 0.7, step: 0.3, bend: 0.3 }),
  k(60.5, [28.9, -21.75, -5.58], face(1, 0.45), { hands: "draw", low: 0.35, step: -0.45, turn: 0.45, bend: 0.12 }),
  k(60.85, [28.9, -21.75, -5.58], face(1, 0.45), { hands: "draw", low: 0.45, step: -0.5, turn: 0.55, bend: 0.16 }),
  k(61.1, [28.95, -21.7, -5.58], face(1, 0.45), { hands: "right", low: 0.35, step: -0.7, turn: -0.4, bend: 0.04 }),
  k(61.75, [28.95, -21.7, -5.58], face(1, 0.45), { hands: "left", low: 0.02, step: 0.12, turn: 0, look: 0 }),
  k(62.6, [28.95, -21.7, -5.58], face(1, 0.45), { hands: "left", low: 0.02, step: 0.12, walk: true }),
  // the passage, and the lift
  k(63.6, [26.6, -17.3, -5.6], face(-1, 0), { hands: "none", walk: true }),
  k(66.4, [10.4, -16.0, -5.55], face(-0.2, 1), { hands: "none" }),
  k(67.2, [10.45, -13.95, -5.55], face(-0.4, -1), { hands: "left", step: 0.1, look: 0.2 }),
  k(68.0, [10.45, -13.95, -5.55], face(0.35, -1), { hands: "draw", low: 0.3, step: 0.25, turn: 0.4, nod: -0.05 }),
  k(68.4, [10.45, -13.95, -5.55], face(0.35, -1), { hands: "right", low: 0.35, step: 0.3, turn: -0.4, nod: 0.05 }),
  k(68.62, [10.45, -13.95, -5.55], face(0.1, -1), { hands: "right", low: 0.75, step: 0.35, turn: -0.4, nod: -0.5 }),
  k(69.4, [10.45, -13.95, -5.55], face(-0.5, -1), { hands: "left", low: 0.05, step: 0.1, nod: -0.2, look: 0.2 }),
  k(73.3, [10.45, -13.95, -5.55], face(-1, -0.2), { hands: "left", low: 0.05, step: 0.1, nod: -0.1 }),
  k(73.79, [10.45, -13.95, -5.55], face(-1, -0.2), { hands: "left", low: 0.1, step: 0.1 }),
  k(73.8, [10.45, -13.95, 46], face(-1, -0.2), { hands: "left", low: 0.1, step: 0.1, walk: true }),
  // the roof
  k(75.0, [5.4, -13.6, 46], face(0.4, 1), { hands: "none", walk: true }),
  k(75.8, [...ROOF], LOOK, { hands: "none", step: 0.14 }),
  k(76.2, [...ROOF], LOOK, { hands: "left", step: 0.14, turn: -0.08, nod: -0.02 }),
  k(77.0, [...ROOF], LOOK, { hands: "left", step: 0.14, turn: -0.08, nod: -0.02 }),
  k(77.42, [...ROOF], LOOK, { hands: "draw", low: 0.5, step: -0.24, turn: 0.6, bend: 0.2, nod: -0.05, look: -0.4 }),
  k(77.6, [...ROOF], LOOK, { hands: "draw", low: 0.6, step: -0.26, turn: 0.66, bend: 0.24, nod: -0.08, look: -0.4 }),
  k(77.78, [...ROOF], LOOK, { hands: "right", low: 0.55, step: -0.28, turn: -0.4, bend: 0.12 }),
  k(78.5, [...ROOF], LOOK, { hands: "right", low: 0.42, step: -0.28, turn: -0.75, bend: 0.04, look: 0.4 }),
  k(79.1, [...ROOF], LOOK, { hands: "both", low: 0.02, step: 0.12, bend: -0.06, nod: 0.05 }),
  k(79.34, [...ROOF], LOOK, { hands: "both", low: 0.0, step: 0.12, bend: -0.08, nod: 0.05 }),
  k(79.52, [...ROOF], LOOK, { hands: "both", low: 0.3, step: 0.14, bend: 0.24, nod: 0.3 }),
  k(80.6, [...ROOF], LOOK, { hands: "both", low: 0.04, step: 0.1, bend: 0.1, nod: 0.16 }),
  k(99, [...ROOF], LOOK, { hands: "both", low: 0.04, step: 0.1, bend: 0.1, nod: 0.16 }),
];
/** The aisle climbs in steps; everywhere else the keys say how high the floor is. */
export const ground = (x: number, z: number, y: number) => {
  const n = -z;
  if (Math.abs(x - 31) > 1.4 || y < -1 || y > 3 || n < 16.3 || n > 36.2) return y;
  return n < 16.6 ? 0 : n < 30.1 ? 0.19 * Math.floor((n - 16.6) / 1.36) : n < 31.1 ? 1.9 : Math.max(0, 1.07 + (33 - n) * 0.165);
};

// ── what the sword does ──────────────────────────────────────────────────
type Item = ReturnType<typeof free>;
const Y = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion();
/** Written from a spot on the floor, facing a way. */
export function from(p: V3, yaw: number, o: SwingDef): Item & { impact: number; plane: THREE.Plane } {
  const s = swing(o), O = new THREE.Vector3(...P3(...p)), q = new THREE.Quaternion().setFromAxisAngle(Y, yaw), m = new THREE.Matrix4().compose(O, q, new THREE.Vector3(1, 1, 1));
  return { ...s, plane: s.plane.clone().applyMatrix4(m), at: (t, out) => {
    s.at(t, out);
    out.p.applyQuaternion(q).add(O);
    out.q.premultiply(Q.copy(q));
  } };
}
/** In or out of the scabbard at his hip, wherever he's got to. */
export const sheath = (b: Body, t: [number, number], a: number, z: number, e = (x: number) => x * x * (3 - 2 * x)): Item => free(t, (u, out) => void drawnFrom(b.saya, a + (z - a) * e(u), out));
/** Held, or carried from one place to another: said from where he stands. */
const carry = (p: V3, yaw: number, t: [number, number], a: { p: V3; d: V3; e: V3 }, b = a, e = (x: number) => x): Item => {
  const O = new THREE.Vector3(...P3(...p)), q = new THREE.Quaternion().setFromAxisAngle(Y, yaw), A = new THREE.Vector3(...a.p).applyQuaternion(q).add(O), B = new THREE.Vector3(...b.p).applyQuaternion(q).add(O);
  const qa = aim(new THREE.Vector3(...a.d), new THREE.Vector3(...a.e), new THREE.Quaternion()).premultiply(q), qb = aim(new THREE.Vector3(...b.d), new THREE.Vector3(...b.e), new THREE.Quaternion()).premultiply(q);
  return free(t, (u, out) => {
    out.p.lerpVectors(A, B, e(u));
    out.q.slerpQuaternions(qa, qb, e(u));
    out.draw = 1;
  });
};
const quick = (x: number) => x * x, settle = (x: number) => 1 - (1 - x) ** 3;
export interface Move {
  on: [number, number];
  items: Item[];
}
export const CUT = {
  gate: from([-52.85, -26.12, 0.04], face(1, 0.12), { t: [1.4, 1.95], c: [-0.08, 1.12, 0.08], from: [0.72, -0.62, 0.2], through: [0.02, 0.16, 1], r: 0.52, hit: 0.18, past: 0.62, lag: 0.5 }),
  shutter: from([-24, -1.45, -5.4], N, { t: [11.3, 11.52], c: [0, 1.15, 0.05], from: [-0.45, 0.85, -0.3], through: [0.12, -0.02, 1], r: 0.46, hit: 0.55, past: 0.5, lag: 0.7 }),
  shutter2: from([-24, -1.28, -5.4], N, { t: [11.53, 11.86], c: [0, 1.15, 0.05], from: [0.45, 0.88, -0.25], through: [-0.12, -0.02, 1], r: 0.46, hit: 0.28, past: 0.55, lag: 0.6 }),
  card: from([-25.05, 12.7, 0.6], W, { t: [14.86, 15.4], c: [0, 1.16, 0.06], from: [-0.05, 0.92, -0.5], through: [0, -0.05, 1], r: 0.48, hit: 0.36, past: 0.42, lag: 0.95 }),
  line: from([-33.1, 9.95, 6.68], face(-0.25, 1), { t: [19.66, 20.1], c: [-0.04, 1.3, 0.06], from: [0.94, -0.12, -0.3], through: [0.05, 0.14, 1], r: 0.52, hit: 0.22, past: 0.75, lag: 0.7 }),
  web1: from([-25.0, 11.75, 11.2], N, { t: [23.52, 23.74], c: [0, 1.2, 0.05], from: [-0.7, 0.65, -0.2], through: [0.1, 0.1, 1], r: 0.46, hit: 0.5, past: 0.6, lag: 0.7 }),
  web2: from([-25.0, 11.8, 11.2], N, { t: [23.76, 23.96], c: [0, 1.1, 0.05], from: [0.92, -0.2, -0.1], through: [-0.05, 0.02, 1], r: 0.46, hit: 0.5, past: 0.6, lag: 0.6 }),
  web3: from([-25.0, 11.88, 11.2], N, { t: [23.98, 24.28], c: [0, 1.15, 0.05], from: [-0.55, -0.72, 0.2], through: [0.05, 0.2, 1], r: 0.48, hit: 0.32, past: 0.7, lag: 0.6 }),
  curtain: from([30.78, 8.35, 1.12], S0, { t: [48.06, 48.62], c: [-0.05, 1.25, 0.05], from: [0.9, -0.2, -0.35], through: [0.02, 0.28, 1], r: 0.54, hit: 0.24, past: 0.95, lag: 0.7 }),
  deck: from([28.93, -21.72, -5.58], face(1, 0.45), { t: [60.9, 61.32], c: [-0.05, 1.22, 0.05], from: [0.9, 0.1, -0.35], through: [0.02, 0.06, 1], r: 0.5, hit: 0.24, past: 0.7, lag: 0.7 }),
  dive: from([0, 0, 0], OVER, { t: [40.18, 40.78], c: [0, 1.22, 0.04], from: [0.06, 0.86, -0.5], through: [-0.02, -0.18, 1], r: 0.5, hit: 0.3, past: 0.5, lag: 0.75 }),
  town: from(ROOF, LOOK, { t: [77.56, 78.16], c: [-0.04, 1.02, 0.05], from: [0.94, 0.1, -0.3], through: [0.02, -0.04, 1], r: 0.54, hit: 0.235, past: 0.85, lag: 0.7 }),
  rope: from([10.45, -13.95, -5.55], face(0.35, -1), { t: [68.22, 68.56], c: [-0.05, 1.2, 0.04], from: [0.9, -0.3, -0.2], through: [0.02, 0.2, 1], r: 0.42, hit: 0.3, past: 0.6, lag: 0.6 }),
};
/** The opening: nobody holds the sword until there's somebody to hold it. */
const ghost: V3 = [B0[0] - 0.91 * 1.12, B0[1] - 0.42 * 1.12, 0.04], TO = face(0.91, 0.42);
const o1 = from(ghost, TO, { t: [-4.86, -4.52], c: [0, 1.25, 0], from: [-0.45, 0.85, -0.35], through: [0.16, 0.05, 1], r: 0.5, hit: 0.5, past: 0.6, lag: 0.7 });
const o2 = from(ghost, TO, { t: [-4.5, -4.22], c: [0, 1.15, 0], from: [-0.62, -0.6, 0.3], through: [0.04, 0.02, 1], r: 0.5, hit: 0.46, past: 0.7, lag: 0.6 });
const o3 = from(ghost, TO, { t: [-4.2, -3.98], c: [0, 0.78, 0], from: [0.92, 0.12, -0.2], through: [0, 0.03, 1], r: 0.5, hit: 0.46, past: 0.7, lag: 0.6 });
const o4 = from(ghost, TO, { t: [-3.96, -3.5], c: [0.06, 1.2, 0], from: [0.02, 0.9, -0.5], through: [-0.05, -0.05, 1], r: 0.5, hit: 0.26, past: 0.7, lag: 0.8 });
export const OPEN = { from: -7, spot: B0, yaw: FRONT, cuts: [o1, o2, o3, o4], burst: HIT.block + 0.02 };
const spin = (from: V3, to: V3, t: [number, number], arc: number, turns: number, end: { d: V3; e: V3 }) => {
  const a = new THREE.Vector3(...P3(...from)), b = new THREE.Vector3(...P3(...to)), q = aim(new THREE.Vector3(...P3(...end.d)), new THREE.Vector3(...P3(...end.e)), new THREE.Quaternion()), z = new THREE.Vector3(0, 0, 1), r = new THREE.Quaternion();
  return free(t, (u, out) => {
    out.p.lerpVectors(a, b, u);
    out.p.y += arc * 4 * u * (1 - u);
    out.q.copy(q).multiply(r.setFromAxisAngle(z, (1 - u) * turns * Math.PI * 2));
    out.draw = 1;
  });
};
const HAND: V3 = [B0[0] - 0.38, B0[1] - 0.34, 1.86];
export const moves = (b: Body): Move[] => [
  { on: [-5.7, -0.4], items: [
    spin([-61, -26.5, 4.6], [ghost[0], ghost[1] - 0.1, 1.95], [-5.7, -4.98], 0.4, -3, { d: [-0.6, 0.3, 0.7], e: [0.6, 0.2, 0.6] }), o1, o2, o3, o4,
    spin([ghost[0] + 0.1, ghost[1], 0.9], HAND, [-3.3, -2.36], 0.62, 2, { d: [-0.35, 0.25, 0.9], e: [-0.9, -0.4, 0] }),
    from([...B0], FRONT, { t: [-2.24, -1.72], c: [-0.12, 1.2, 0.05], from: [-0.3, 0.9, 0.1], through: [0.1, -0.05, 1], r: 0.52, hit: 0.42, past: 0.5, lag: 0.6 }),
    sheath(b, [-1.12, -0.72], 1.02, 0.09), sheath(b, [-0.5, -0.4], 0.09, 0, quick),
  ] },
  { on: [0.95, 3.5], items: [ // the gate
    sheath(b, [0.95, 1.1], 0, 0.05, settle), sheath(b, [1.26, 1.4], 0.05, 1.02, quick), CUT.gate,
    sheath(b, [2.75, 3.25], 1.02, 0.12), sheath(b, [3.38, 3.5], 0.12, 0, quick),
  ] },
  { on: [10.75, 13.0], items: [sheath(b, [10.75, 11.02], 0, 1.02, quick), CUT.shutter, CUT.shutter2, sheath(b, [12.35, 12.7], 1.02, 0.1), sheath(b, [12.8, 13.0], 0.1, 0)] },
  { on: [13.95, 17.2], items: [sheath(b, [13.95, 14.2], 0, 1.02, quick), CUT.card, sheath(b, [16.55, 16.95], 1.02, 0.1), sheath(b, [17.05, 17.2], 0.1, 0)] },
  { on: [19.2, 21.75], items: [sheath(b, [19.2, 19.34], 0, 0.05, settle), sheath(b, [19.56, 19.66], 0.05, 1.02, quick), CUT.line, sheath(b, [21.2, 21.55], 1.02, 0.1), sheath(b, [21.62, 21.75], 0.1, 0)] },
  { on: [23.2, 26.0], items: [sheath(b, [23.2, 23.42], 0, 1.02, quick), CUT.web1, CUT.web2, CUT.web3, sheath(b, [25.5, 25.85], 1.02, 0.1), sheath(b, [25.9, 26.0], 0.1, 0)] },
  { on: [39.4, 41.32], items: [sheath(b, [39.4, 39.7], 0, 1.02, quick), CUT.dive, sheath(b, [40.98, 41.32], 1.02, 0)] },
  { on: [47.6, 50.6], items: [sheath(b, [47.6, 47.75], 0, 0.05, settle), sheath(b, [47.95, 48.06], 0.05, 1.02, quick), CUT.curtain, sheath(b, [49.7, 50.2], 1.02, 0.1), sheath(b, [50.45, 50.6], 0.1, 0)] },
  { on: [60.5, 62.0], items: [sheath(b, [60.5, 60.65], 0, 0.05, settle), sheath(b, [60.8, 60.9], 0.05, 1.02, quick), CUT.deck, sheath(b, [61.45, 61.75], 1.02, 0.1), sheath(b, [61.88, 62.0], 0.1, 0)] },
  { on: [67.95, 69.6], items: [sheath(b, [67.95, 68.2], 0, 1.02, quick), CUT.rope, sheath(b, [68.9, 69.3], 1.02, 0.1), sheath(b, [69.5, 69.6], 0.1, 0)] },
  // the last one, and then he's done with it
  { on: [77.04, 999], items: [
    sheath(b, [77.04, 77.4], 0, 0.13), sheath(b, [77.42, 77.55], 0.13, 1.02, quick), CUT.town,
    carry(ROOF, LOOK, [79.02, 79.33], { p: [0, 1.3, 0.34], d: [0, -1, 0.05], e: [0, 0, 1] }, { p: [0, 1.42, 0.34], d: [0, -1, 0.03], e: [0, 0, 1] }, settle),
    carry(ROOF, LOOK, [79.38, HIT.plant], { p: [0, 1.4, 0.34], d: [0, -1, 0.03], e: [0, 0, 1] }, { p: [0, 0.685, 0.36], d: [0, -1, 0.02], e: [0, 0, 1] }, quick),
  ] },
];
export type { Pose };
/** The lift's floor. */
export const RIDE = -5.55;
/** Off the edge of the bench and down into the street: where he is in the model's metres, and how many times too big. */
export function stature(t: number, p: THREE.Vector3) {
  const S = THREE.MathUtils.smoothstep, a = [(5.5 - 3) * 24 - 3, (17.5 - 17) * 24, (1.0 - 1.336) * 24], q = [61, 45, 7], b = [31, 42, 0];
  // up and over the corner of the town, as big as he ever was; and once the edge has gone through he drops, and is the right size when he lands
  const u = Math.min(1, (t - LEAP[0]) / (TOP - LEAP[0])), w = Math.max(0, (t - TOP) / (LEAP[1] - TOP)), e = u * (2 - u), f = w ** 1.6;
  p.set(a[0] + (q[0] - a[0]) * e + (b[0] - q[0]) * f, a[2] + (q[2] - a[2]) * Math.sin((u * Math.PI) / 2) + (b[2] - q[2]) * f, -(a[1] + (q[1] - a[1]) * e + (b[1] - q[1]) * f));
  return Math.exp(Math.log(24) * (1 - S(w, 0.06, 0.97) ** 0.75));
}

// ── how he's lit ─────────────────────────────────────────────────────────
type C3 = [number, number, number];
export interface Lamp {
  t: number;
  set: SetName;
  env: number;
  key: V3;
  keyC: C3;
  rim: V3;
  rimC: C3;
  /** How sharply he shades the floor from his key: 0 leaves it to the sun. */
  shade: number;
}
const l = (t: number, set: SetName, env: number, key: V3, keyC: C3, rim: V3, rimC: C3, shade = 0.6): Lamp => ({ t, set, env, key, keyC, rim, rimC, shade });
export const LAMPS: Lamp[] = [
  l(-9, "campus", 1.1, [-66, -44, 14], [0.5, 0.36, 0.26], [-30, -4, 16], [1.5, 0.95, 0.55], 0),
  l(5.4, "campus", 1.1, [-56, -40, 14], [0.7, 0.5, 0.34], [-38, -4, 16], [1.2, 0.9, 0.6], 0),
  l(8, "campus", 0.9, [-24, -30, 9], [0.6, 0.55, 0.5], [-24, -14, 6], [0.6, 0.5, 0.4], 0),
  l(9.2, "works", 0.5, [-23, -14, -3.1], [0.9, 0.5, 0.25], [-24.6, 4, -3], [1.6, 0.9, 0.45]),
  l(11.3, "works", 0.5, [-23.2, 6, -3], [0.7, 0.42, 0.22], [-24.6, 5, -3], [1.8, 1.0, 0.5]),
  l(12.2, "works", 0.6, [-23.4, 12, 3], [1.2, 1.05, 0.8], [-24, 14, 2], [2.2, 1.9, 1.5]),
  l(14.2, "works", 1.1, [-22, 7, 4.4], [1.0, 0.8, 0.56], [-31, 18, 4.6], [1.3, 1.0, 0.7]),
  l(18, "works", 1.1, [-24, 5, 8], [1.0, 0.86, 0.66], [-34, 18, 6], [1.2, 1.0, 0.75]),
  l(20.5, "works", 1.1, [-37, 7, 9.6], [0.95, 0.8, 0.6], [-26, 18, 9], [1.4, 1.1, 0.8]),
  l(25, "works", 1.1, [-19, 8, 15.4], [1.0, 0.8, 0.56], [-32, 18, 14.6], [1.3, 1.0, 0.7]),
  l(28.5, "works", 1.0, [-10, 9, 14], [0.9, 0.75, 0.55], [2, 20, 9], [1.2, 0.95, 0.7]),
  l(30.5, "studio", 1.2, [8, 9, 5.6], [0.8, 0.62, 0.42], [-1, 21, 4], [1.2, 0.9, 0.6]),
  l(39, "studio", 1.2, [9, 14, 5], [0.8, 0.6, 0.4], [0, 22, 4], [1.2, 0.9, 0.65]),
  l(40.3, "studio", 1.2, [96, 110, 30], [0.34, 0.3, 0.3], [-20, 120, 70], [2.6, 1.9, 1.2]),
  l(41.2, "city", 1.6, [36, 36, 6], [1.2, 0.85, 0.5], [31, 30, 6], [1.8, 1.1, 0.5]),
  l(44, "theatre", 1.0, [27, 27, 6], [0.9, 0.6, 0.36], [31, 8, 5], [1.2, 0.8, 0.5]),
  l(47, "theatre", 1.0, [26.5, 27, 9.1], [0.5, 0.36, 0.22], [35, 4, 6.4], [1.5, 0.9, 0.5], 0),
  l(51.5, "gym", 1.0, [37, -6, 8], [0.7, 0.66, 0.6], [26, -21, 7], [1.1, 1.1, 1.2]),
  l(57.4, "gym", 1.0, [35, -14, 7], [0.7, 0.66, 0.6], [31, -24, 6], [1.0, 1.0, 1.1]),
  l(58.6, "den", 1.1, [31, -20.4, -2.6], [1.5, 1.05, 0.6], [27, -24, -3], [1.0, 0.55, 0.3]),
  l(63, "den", 1.1, [31, -20.4, -2.6], [1.5, 1.05, 0.6], [24, -23, -3], [1.0, 0.55, 0.3]),
  l(64.4, "den", 0.8, [22, -17.4, -3.2], [1.0, 0.6, 0.32], [10, -16, -3.2], [1.3, 0.8, 0.45]),
  l(67, "den", 0.8, [9.7, -14.9, -3], [1.1, 0.75, 0.42], [11.4, -13, -3], [0.9, 0.6, 0.35]),
  l(69.5, "tower", 1.4, [8.4, -16, 12], [0.5, 0.42, 0.36], [16, -8, 8], [1.0, 0.75, 0.45], 0),
  l(74, "tower", 1.4, [0, -18, 48.4], [0.7, 0.46, 0.24], [16, 10, 52], [0.8, 0.95, 1.3], 0.3),
  l(90, "tower", 1.4, [0, -18, 48.4], [0.7, 0.46, 0.24], [16, 10, 52], [0.8, 0.95, 1.3], 0.3),
];
