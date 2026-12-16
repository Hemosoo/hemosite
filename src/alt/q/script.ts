/**
 * Alternative Q's script (P's cinematic journey, with anime strikes): the stops in order, how the scroll is shared out
 * between them, and the state the page and the 3D scene both read.
 *
 * The journey section's scroll runs 0..1. First the card (the opening), then
 * one stretch per stop, each in three parts:
 *
 *   travel  the sword flies on through the haze toward the next set piece
 *   cut     the anime beat: the letterbox closes, hard cuts to the blade
 *           and the dash, an inverted frame and a flash, the piece parts in
 *           cel fire, and the title slams in; then it eases back into the film
 *   hold    the statement and the panel are up; long panels page here
 *
 * Contact has no piece: the sword comes down and plants itself in the ground.
 */

export type Kind = "arch" | "parcels" | "hand" | "mic" | "hoop" | "table" | "plant";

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
  /** The sword's light at this stop: its trail, the cut's glow, the embers. Two tones. */
  sword: [string, string];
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

/** The card, before the first stop: the site's own near-black and gold. */
export const OPENING_GRADE = G("#0b0a09", [0.0, 0.0, 0.005], [0.03, 0.022, 0.006], "#ffe9c8", "#3a332a", "#0a0908");
export const OPENING_SWORD: [string, string] = ["#d6b477", "#fff1d0"];

/** Each stop's grade and light come from its own colours. */
export const STOPS: Stop[] = [
  // Penn: crimson and navy.
  { id: "about", label: "Penn", kind: "arch", weight: 1.15, theta: 0.55, sword: ["#d4142a", "#3d6bff"], grade: G("#08070f", [0.0, 0.0, 0.05], [0.07, 0.0, 0.0], "#ffd8d0", "#1d2550", "#0a0508") },
  // Amazon: squid ink and orange. All three summers, so the longest stop.
  { id: "work", label: "Amazon", kind: "parcels", weight: 2.4, theta: -0.75, sword: ["#ff9900", "#ffcf70"], grade: G("#0a0d12", [0.0, 0.01, 0.03], [0.08, 0.04, -0.01], "#ffd7a0", "#232f3e", "#07080a") },
  // Voice of Calling: the sensor's teal.
  { id: "earlier", label: "Voice of Calling", kind: "hand", weight: 1.35, theta: 0.35, sword: ["#20e3c2", "#9dfff0"], grade: G("#04100f", [0.0, 0.02, 0.02], [0.0, 0.05, 0.05], "#c8fff4", "#0f3b38", "#030807") },
  // A cappella: a stage, plum shadows and amber light.
  { id: "acappella", label: "A cappella", kind: "mic", weight: 1, theta: -0.95, sword: ["#ff7aa8", "#ffd2a1"], grade: G("#0f0710", [0.02, 0.0, 0.03], [0.07, 0.035, 0.01], "#ffe1c4", "#3a1e3d", "#0a050a") },
  // Basketball: a court at night, and the ball's orange.
  { id: "basketball", label: "Basketball", kind: "hoop", weight: 1, theta: 1.2, sword: ["#ff5a1f", "#ffb36b"], grade: G("#060a14", [0.0, 0.01, 0.04], [0.08, 0.03, -0.01], "#d8e6ff", "#14284a", "#05070c") },
  // Poker: felt green and chip gold.
  { id: "poker", label: "Poker", kind: "table", weight: 1.25, theta: -0.4, sword: ["#e8c26a", "#3fd08a"], grade: G("#04100a", [0.0, 0.025, 0.01], [0.06, 0.045, 0.0], "#ffe4b8", "#173a24", "#030806") },
  // Contact: the site's gold, the sword at rest.
  { id: "contact", label: "Contact", kind: "plant", weight: 1.05, theta: 0, sword: ["#d6b477", "#fff1d0"], grade: G("#0c0b09", [0.005, 0.003, 0.0], [0.05, 0.04, 0.015], "#ffe8c4", "#3a3326", "#090807") },
];

export const N = STOPS.length;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (x: number) => x * x * (3 - 2 * x);

/** The opening (the card) as a share of the scroll. */
export const OPENING = 0.055;
/** Each stretch's parts. */
export const PART = { travel: 0.28, cut: 0.66 } as const;

/**
 * The strike's beats, as fractions of the cut phase. The impact (an inverted
 * frame, then a flash) gets a generous slice so it holds across a scroll tick
 * or two rather than flickering past.
 */
export const BEAT = {
  /** The film closes in: letterbox, grade, the camera tucking in. */
  approach: 0.16,
  /** Hard cut: close on the blade as its edge turns forward. */
  windup: 0.36,
  /** Hard cut: from the side, as it dashes through. */
  dash: 0.5,
  /** One inverted frame. */
  invert: 0.56,
  /** The flash. */
  flash: 0.64,
  /** Hard cut: the piece falls open in fire, smoke and debris; the title slams in. */
  after: 0.86,
} as const;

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
  /** The chapter strip's segments and their fills. */
  chapters: [] as (HTMLElement | null)[],
  fills: [] as (HTMLElement | null)[],
  /** The title card that lands with each cut. */
  title: null as HTMLElement | null,
  titleText: null as HTMLElement | null,
  titleIndex: null as HTMLElement | null,
  /** The opening's words, which leave as the sword sets off. */
  intro: null as HTMLElement | null,
  /** The strike's overlays: letterbox bars, the inverted frame, the flash. */
  bars: [] as (HTMLElement | null)[],
  invert: null as HTMLElement | null,
  flash: null as HTMLElement | null,
  lines: null as HTMLElement | null,
};

export const loadScene = () => import("./three/PScene");
