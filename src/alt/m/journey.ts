/**
 * The journey's script: the checkpoints in order, and how the scroll is
 * divided between them. Shared by the page (panels, the index) and the 3D
 * scene, so both always agree on where the story is.
 *
 * The section's scroll runs 0..1. A short opening (the trading card hangs in
 * the night; the sword is drawn past it and the camera follows), then one
 * stretch per checkpoint, each in three parts:
 *
 *   travel  the sword flies the trail to the next object, the camera behind it
 *   strike  the approach, the wind-up, the dash through, the impact, the split
 *   hold    the aftermath, while the checkpoint's panel is up
 *
 * Travel and strike are the same length at every stop; the hold grows with
 * how much the panel has to say, because a panel never scrolls: long ones
 * are shown a page at a time, and the hold is where the pages turn.
 *
 * The last checkpoint (Contact) has no object: the trail comes to rest.
 */

export type Kind = "arch" | "boxes" | "tower" | "mic" | "hoop" | "hand" | "end";

/** Whose colours the sword's fire takes as it closes on a checkpoint (see three/palette.ts). */
export type Fire = "blue" | "penn" | "amazon" | "poker" | "stage" | "court" | "teal";

export interface Checkpoint {
  /** Also the panel's id, so links like #work land here. */
  id: string;
  /** Other in-page links that should land here (the nav's #projects). */
  alias?: string;
  /** In the index. */
  label: string;
  /** What stands on the path to be cut. */
  kind: Kind;
  fire: Fire;
  /** The cut's angle around the path, from vertical, in radians. */
  theta: number;
  /** How long the panel stays up, in units of an ordinary panel's hold. */
  hold: number;
}

export const CHECKPOINTS: Checkpoint[] = [
  { id: "about", label: "Penn", kind: "arch", fire: "penn", theta: 0.62, hold: 1.4 },
  // All three summers: one stop, the longest hold, so each summer gets its own page.
  { id: "work", label: "Amazon", kind: "boxes", fire: "amazon", theta: -0.7, hold: 3.6 },
  { id: "earlier", label: "Voice of Calling", kind: "hand", fire: "teal", theta: 0.3, hold: 1.7 },
  { id: "acapella", label: "A cappella", kind: "mic", fire: "stage", theta: -0.95, hold: 1 },
  { id: "dunk", label: "Basketball", kind: "hoop", fire: "court", theta: 1.15, hold: 1 },
  { id: "poker", alias: "projects", label: "Poker", kind: "tower", fire: "poker", theta: 1.4, hold: 1.7 },
  { id: "contact", label: "Contact", kind: "end", fire: "blue", theta: 0, hold: 1 },
];

export const N = CHECKPOINTS.length;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** The opening, before the first checkpoint's stretch. */
export const INTRO = 0.055;

/** An ordinary stretch, in units: travel ends at 0.38, the strike at 0.72, the hold fills the rest. */
const TRAVEL = 0.38;
const STRIKE = 0.72;
const HOLD = 0.28;

/** Checkpoint k's stretch length, in units of an ordinary stretch. */
const weightOf = (k: number) => STRIKE + HOLD * CHECKPOINTS[k].hold;

const WEIGHT = CHECKPOINTS.reduce((a, _c, k) => a + weightOf(k), 0);
/** Where each stop's stretch starts, as scroll progress. */
const STARTS = CHECKPOINTS.reduce<number[]>((acc, _c, i) => {
  acc.push(i === 0 ? INTRO : acc[i - 1] + ((1 - INTRO) * weightOf(i - 1)) / WEIGHT);
  return acc;
}, []);
/** The whole journey in units of an ordinary stop: the section's height is set from it. */
export const TOTAL_WEIGHT = WEIGHT;

export const span = (i: number) => [STARTS[i], STARTS[i] + ((1 - INTRO) * weightOf(i)) / WEIGHT] as const;

/** Where checkpoint k's travel and strike end, as fractions of its own stretch. */
export const partsOf = (k: number) => {
  const w = weightOf(k);
  return { travel: TRAVEL / w, strike: STRIKE / w };
};

export interface Where {
  /** The checkpoint whose stretch this is (-1 during the opening). */
  i: number;
  /** 0..1 through that stretch. */
  t: number;
  phase: "intro" | "travel" | "strike" | "hold";
  /** 0..1 through the current phase. */
  s: number;
}

export function where(p: number): Where {
  if (p < INTRO) return { i: -1, t: p / INTRO, phase: "intro", s: p / INTRO };
  let i = N - 1;
  while (i > 0 && p < STARTS[i]) i--;
  const [a, b] = span(i);
  const t = clamp01((p - a) / (b - a));
  const P = partsOf(i);
  if (t < P.travel) return { i, t, phase: "travel", s: t / P.travel };
  if (t < P.strike) return { i, t, phase: "strike", s: (t - P.travel) / (P.strike - P.travel) };
  return { i, t, phase: "hold", s: (t - P.strike) / (1 - P.strike) };
}

const smooth = (x: number) => x * x * (3 - 2 * x);

/** Scroll progress at `units` into checkpoint k's stretch. */
const at = (k: number, units: number) => {
  const [a, b] = span(k);
  return a + ((b - a) * units) / weightOf(k);
};

/** How visible checkpoint k's panel is at scroll p: up after its cut, gone early in the next flight. */
export function panelOpacity(k: number, p: number) {
  const inA = at(k, STRIKE - 0.08);
  const inT = clamp01((p - inA) / (at(k, STRIKE + 0.02) - inA));
  if (k === N - 1) return smooth(inT);
  const b = span(k)[1];
  const outT = clamp01((p - b) / (at(k + 1, 0.16) - b));
  return smooth(inT) * (1 - smooth(outT));
}

/** How far through checkpoint k's hold the scroll is (0 as its panel arrives, 1 at the stretch's end). */
export function holdProgress(k: number, p: number) {
  const a = at(k, STRIKE - 0.06);
  const b = at(k, weightOf(k) - 0.03);
  return clamp01((p - a) / (b - a));
}

/** Which page of an n-page panel is showing at scroll p. */
export const pageAt = (k: number, p: number, n: number) => Math.min(n - 1, Math.floor(holdProgress(k, p) * n));

/** Where to scroll to show checkpoint k with its panel up (on page `page` of `n`). */
export const holdAt = (k: number, page = 0, n = 1) => {
  if (k === N - 1) return at(k, weightOf(k) * 0.95);
  const a = at(k, STRIKE - 0.06);
  const b = at(k, weightOf(k) - 0.03);
  // Into the page's slice, past the panel's fade-in on the first.
  return a + (b - a) * Math.min(0.98, (page + (page === 0 ? 0.45 : 0.3)) / n);
};

/** State shared with the scene, outside React. */
export const jr = {
  /** Scroll progress through the journey section. */
  p: 0,
  /** Set by the scene: redraw on demand. */
  wake: null as null | (() => void),
  /** While something covers the scene (the poker table), it needn't keep drawing. */
  paused: false,
  /** Overlays the scene drives in sync with its own (smoothed) clock. */
  bars: [] as (HTMLElement | null)[],
  invert: null as HTMLElement | null,
  flash: null as HTMLElement | null,
  panels: [] as (HTMLElement | null)[],
  rail: null as HTMLElement | null,
  dots: [] as (HTMLElement | null)[],
  intro: null as HTMLElement | null,
};

export const loadJourney = () => import("./three/JourneyScene");
