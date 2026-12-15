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

export type Kind = "stele" | "tower" | "mic" | "card" | "end";

export interface Checkpoint {
  /** Also the panel's id, so links like #work land here. */
  id: string;
  /** In the index. */
  label: string;
  /** What stands on the path to be cut. */
  kind: Kind;
  /** Cut into a stele's face: a short true label (a year, a name). */
  engrave?: string;
  /** The cut's angle around the path, from vertical, in radians. */
  theta: number;
}

export const CHECKPOINTS: Checkpoint[] = [
  { id: "about", label: "Penn", kind: "stele", engrave: "PENN", theta: 0.62 },
  { id: "work", label: "Amazon · 2024", kind: "stele", engrave: "2024", theta: -0.7 },
  { id: "nhs", label: "Amazon · 2025", kind: "stele", engrave: "2025", theta: 1.05 },
  { id: "entryid", label: "Amazon · 2026", kind: "stele", engrave: "2026", theta: -0.42 },
  { id: "poker", label: "Poker", kind: "tower", theta: 1.4 },
  { id: "offclock", label: "Off the clock", kind: "mic", theta: -0.95 },
  { id: "earlier", label: "Earlier · AtaxiaV", kind: "stele", engrave: "2022", theta: 0.3 },
  { id: "projects", label: "This site", kind: "card", theta: -1.25 },
  { id: "contact", label: "Contact", kind: "end", theta: 0 },
];

export const N = CHECKPOINTS.length;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** The opening, before the first checkpoint's stretch. */
export const INTRO = 0.04;
/** Each stretch's parts, as fractions of the stretch. */
export const PART = { travel: 0.38, strike: 0.72 } as const;

export const span = (i: number) => {
  const w = (1 - INTRO) / N;
  return [INTRO + i * w, INTRO + (i + 1) * w] as const;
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
  const w = (1 - INTRO) / N;
  const i = Math.min(N - 1, Math.floor((p - INTRO) / w));
  const t = clamp01((p - INTRO - i * w) / w);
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
  const outT = clamp01((p - b) / (w * 0.16));
  return smooth(inT) * (1 - smooth(outT));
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
