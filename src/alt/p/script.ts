/**
 * Alternative P's script: the stops in order, how the scroll is shared out
 * between them, and the state the page and the 3D scene both read.
 *
 * The journey section's scroll runs 0..1. First the card (the opening), then
 * one stretch per stop, each in three parts:
 *
 *   travel  the line runs on through the dark toward the next set piece
 *   cut     it passes through the piece, which parts along the line
 *   hold    the statement and the panel are up; long panels page here
 *
 * Contact has no piece: the line closes into a ring.
 */

export type Kind = "arch" | "parcels" | "hand" | "mic" | "hoop" | "table" | "ring";

export interface Grade {
  /** Fog and sky. */
  fog: string;
  /** Shadows pushed toward, and highlights toward (added, small values). */
  shadows: [number, number, number];
  highlights: [number, number, number];
  /** The section's key light. */
  key: string;
  /** Sky/ground fill. */
  sky: string;
  ground: string;
}

export interface Stop {
  /** Also the anchor id, so links like #work land here. */
  id: string;
  label: string;
  kind: Kind;
  /** Share of the scroll, relative to the others. */
  weight: number;
  /** The cut's angle around the line, from vertical. */
  theta: number;
  grade: Grade;
}

const G = (
  fog: string,
  shadows: [number, number, number],
  highlights: [number, number, number],
  key: string,
  sky: string,
  ground: string
): Grade => ({ fog, shadows, highlights, key, sky, ground });

/** The card, before the first stop. */
export const OPENING_GRADE = G("#07060a", [0.0, 0.0, 0.01], [0.02, 0.0, 0.0], "#d8d2ff", "#3b3550", "#0b0a0c");

export const STOPS: Stop[] = [
  // Penn: crimson night with a navy cast.
  { id: "about", label: "Penn", kind: "arch", weight: 1.15, theta: 0.55, grade: G("#0c0408", [0.0, 0.0, 0.035], [0.06, 0.0, 0.0], "#ffd9d2", "#4a1f2c", "#06040a") },
  // Amazon: amber. All three summers, so the longest stop.
  { id: "work", label: "Amazon", kind: "parcels", weight: 2.4, theta: -0.75, grade: G("#100703", [0.01, 0.0, 0.0], [0.07, 0.03, -0.01], "#ffd2a0", "#4a2a12", "#0b0603") },
  // Voice of Calling: the reference's green.
  { id: "earlier", label: "Voice of Calling", kind: "hand", weight: 1.35, theta: 0.35, grade: G("#03100a", [0.0, 0.015, 0.005], [0.0, 0.06, 0.02], "#c8ffd8", "#1a4a2c", "#030a05") },
  // A cappella: deep red stage.
  { id: "acappella", label: "A cappella", kind: "mic", weight: 1, theta: -0.95, grade: G("#140204", [0.02, 0.0, 0.0], [0.08, 0.0, -0.01], "#ffc8c0", "#5a1414", "#0a0203") },
  // Basketball: a cold blue court at night.
  { id: "basketball", label: "Basketball", kind: "hoop", weight: 1, theta: 1.2, grade: G("#020a12", [0.0, 0.005, 0.03], [0.0, 0.02, 0.05], "#cfe6ff", "#173a5a", "#03060a") },
  // Poker in felt green.
  { id: "poker", label: "Poker", kind: "table", weight: 1.25, theta: -0.4, grade: G("#031009", [0.0, 0.015, 0.0], [0.02, 0.05, 0.0], "#ffe7c4", "#1d4a2a", "#030805") },
  // Contact: back to red, the line closing into a ring.
  { id: "contact", label: "Contact", kind: "ring", weight: 1.05, theta: 0, grade: G("#100204", [0.015, 0.0, 0.0], [0.07, 0.0, 0.0], "#ffd0d0", "#4a1218", "#080203") },
];

export const N = STOPS.length;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (x: number) => x * x * (3 - 2 * x);

/** The opening (the card) as a share of the scroll. */
export const OPENING = 0.055;
/** Each stretch's parts. */
export const PART = { travel: 0.36, cut: 0.56 } as const;

const WEIGHT = STOPS.reduce((a, s) => a + s.weight, 0);
const STARTS = STOPS.reduce<number[]>((acc, _s, i) => {
  acc.push(i === 0 ? OPENING : acc[i - 1] + ((1 - OPENING) * STOPS[i - 1].weight) / WEIGHT);
  return acc;
}, []);
/** The section's height, in screens, comes from this. */
export const TOTAL_WEIGHT = WEIGHT;

export const span = (i: number) => [STARTS[i], STARTS[i] + ((1 - OPENING) * STOPS[i].weight) / WEIGHT] as const;

export interface Where {
  /** The stop whose stretch this is; -1 during the opening. */
  i: number;
  phase: "opening" | "travel" | "cut" | "hold";
  /** 0..1 through the phase. */
  s: number;
  /** 0..1 through the stretch. */
  t: number;
}

export function where(p: number): Where {
  if (p < OPENING) return { i: -1, phase: "opening", s: p / OPENING, t: p / OPENING };
  let i = N - 1;
  while (i > 0 && p < STARTS[i]) i--;
  const [a, b] = span(i);
  const t = clamp01((p - a) / (b - a));
  if (t < PART.travel) return { i, phase: "travel", s: t / PART.travel, t };
  if (t < PART.cut) return { i, phase: "cut", s: (t - PART.travel) / (PART.cut - PART.travel), t };
  return { i, phase: "hold", s: (t - PART.cut) / (1 - PART.cut), t };
}

/** How visible stop k's statement and panel are. */
export function shown(k: number, p: number) {
  const [a, b] = span(k);
  const w = b - a;
  const inT = clamp01((p - (a + w * (PART.cut - 0.06))) / (w * 0.07));
  if (k === N - 1) return smooth(inT);
  const [c, d] = span(k + 1);
  const outT = clamp01((p - b) / ((d - c) * 0.12));
  return smooth(inT) * (1 - smooth(outT));
}

/** 0..1 through stop k's hold, for paging its panel. */
export function holdT(k: number, p: number) {
  const [a, b] = span(k);
  const w = b - a;
  return clamp01((p - (a + w * PART.cut)) / (w * (1 - PART.cut) * 0.94));
}

/** Where to scroll to show stop k, its panel up on the first page. */
export const holdAt = (k: number) => {
  const [a, b] = span(k);
  return a + (b - a) * (PART.cut + 0.04);
};

/** State shared by the page and the scene, outside React. */
export const pj = {
  p: 0,
  wake: null as null | (() => void),
  /** Pages per panel, measured by the panels. */
  pages: STOPS.map(() => 1),
  panels: [] as (HTMLElement | null)[],
  pageEls: STOPS.map(() => [] as (HTMLElement | null)[]),
  pageNums: [] as (HTMLElement | null)[],
  labels: [] as (HTMLElement | null)[],
  /** The statement shown (−1: the opening). */
  onStatement: null as null | ((i: number) => void),
  statement: -2,
  toc: [] as (HTMLElement | null)[],
  counter: null as HTMLElement | null,
  intro: null as HTMLElement | null,
  progress: null as HTMLElement | null,
};

export const loadScene = () => import("./three/PScene");
