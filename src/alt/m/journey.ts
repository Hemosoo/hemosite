/**
 * The journey's script: the checkpoints in order, and how the scroll is
 * divided between them. Shared by the page (panels, the index) and the 3D
 * scene, so both always agree on where the story is.
 *
 * The section's scroll runs 0..1. A short opening (night falls, the sword
 * takes off), then one equal stretch per checkpoint, each in three parts:
 *
 *   travel  the sword flies the trail to the next object, the camera behind it
 *   strike  the approach, the wind-up, the dash through, the impact, the split
 *   hold    the aftermath, while the checkpoint's panel is up
 *
 * The last checkpoint (Contact) has no object: the trail comes to rest.
 */

export type Kind = "arch" | "boxes" | "tower" | "stage" | "hand" | "card" | "end";

/** Whose colours the sword's fire takes as it closes on a checkpoint (see three/palette.ts). */
export type Fire = "blue" | "penn" | "amazon" | "poker" | "stage" | "teal" | "gold";

export interface Checkpoint {
  /** Also the panel's id, so links like #work land here. */
  id: string;
  /** In the index. */
  label: string;
  /** What stands on the path to be cut. */
  kind: Kind;
  fire: Fire;
  /** The cut's angle around the path, from vertical, in radians. */
  theta: number;
  /** How much of the scroll this stop gets, relative to the others. */
  weight: number;
}

export const CHECKPOINTS: Checkpoint[] = [
  { id: "about", label: "Penn", kind: "arch", fire: "penn", theta: 0.62, weight: 1 },
  { id: "earlier", label: "Earlier · AtaxiaV", kind: "hand", fire: "teal", theta: 0.3, weight: 1 },
  // All three summers: one stop, and the longest, so its three cards have time.
  { id: "work", label: "Amazon", kind: "boxes", fire: "amazon", theta: -0.7, weight: 1.75 },
  { id: "poker", label: "Poker", kind: "tower", fire: "poker", theta: 1.4, weight: 1 },
  { id: "offclock", label: "Off the clock", kind: "stage", fire: "stage", theta: -0.95, weight: 1 },
  { id: "projects", label: "This site", kind: "card", fire: "gold", theta: -1.25, weight: 1 },
  { id: "contact", label: "Contact", kind: "end", fire: "blue", theta: 0, weight: 1 },
];

export const N = CHECKPOINTS.length;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** The opening, before the first checkpoint's stretch. */
export const INTRO = 0.04;
/** Each stretch's parts, as fractions of the stretch. */
export const PART = { travel: 0.38, strike: 0.72 } as const;

const WEIGHT = CHECKPOINTS.reduce((a, c) => a + c.weight, 0);
/** Where each stop's stretch starts, as scroll progress. */
const STARTS = CHECKPOINTS.reduce<number[]>((acc, _c, i) => {
  acc.push(i === 0 ? INTRO : acc[i - 1] + ((1 - INTRO) * CHECKPOINTS[i - 1].weight) / WEIGHT);
  return acc;
}, []);
/** The whole journey in units of an ordinary stop: the section's height is set from it. */
export const TOTAL_WEIGHT = WEIGHT;

export const span = (i: number) => [STARTS[i], STARTS[i] + ((1 - INTRO) * CHECKPOINTS[i].weight) / WEIGHT] as const;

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
  if (t < PART.travel) return { i, t, phase: "travel", s: t / PART.travel };
  if (t < PART.strike) return { i, t, phase: "strike", s: (t - PART.travel) / (PART.strike - PART.travel) };
  return { i, t, phase: "hold", s: (t - PART.strike) / (1 - PART.strike) };
}

const smooth = (x: number) => x * x * (3 - 2 * x);

/** How visible checkpoint k's panel is at scroll p: up after its cut, gone early in the next flight. */
export function panelOpacity(k: number, p: number) {
  const [a, b] = span(k);
  const w = b - a;
  const inT = clamp01((p - (a + w * 0.64)) / (w * 0.1));
  if (k === N - 1) return smooth(inT);
  // The fade-out runs into the next stretch, scaled to that one's length.
  const [c, d] = span(k + 1);
  const outT = clamp01((p - b) / ((d - c) * 0.16));
  return smooth(inT) * (1 - smooth(outT));
}

/** How far through checkpoint k's hold the scroll is (0 at the cut's panel arriving, 1 at the stretch's end). */
export function holdProgress(k: number, p: number) {
  const [a, b] = span(k);
  const w = b - a;
  return clamp01((p - (a + w * 0.66)) / (w * 0.3));
}

/** Where to scroll to show checkpoint k with its panel up. */
export const holdAt = (k: number) => {
  const [a, b] = span(k);
  return a + (b - a) * (k === N - 1 ? 0.95 : 0.84);
};

/** State shared with the scene, outside React. */
export const jr = {
  /** Scroll progress through the journey section. */
  p: 0,
  /** Set by the scene: redraw on demand. */
  wake: null as null | (() => void),
  /** Overlays the scene drives in sync with its own (smoothed) clock. */
  bars: [] as (HTMLElement | null)[],
  invert: null as HTMLElement | null,
  flash: null as HTMLElement | null,
  panels: [] as (HTMLElement | null)[],
  rail: null as HTMLElement | null,
  dots: [] as (HTMLElement | null)[],
};

export const loadJourney = () => import("./three/JourneyScene");
