/**
 * Alternative R's script: seven stops (Penn, Amazon, Projects, PennSori,
 * Dunking, Poker, Contact), each with its own combination of slashes, and the checkpoints the
 * visitor steps between (see nav.ts): the journey no longer scrubs with the
 * scroll; each step plays its whole sequence and then rests.
 *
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
import { R_PROJECTS } from "./projects";

export type Kind = "arch" | "parcels" | "forge" | "hand" | "mic" | "hoop" | "table" | "plant";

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
  /** The URL fragment for this stop's checkpoints (#penn, #amazon-2024…). */
  slug: string;
  /**
   * The slashes, in order: each one's roll about the line of flight, added to
   * theta. One to three; the set piece (and its name) is split by every one.
   * Contact has none: the sword plants itself.
   */
  slashes: number[];
  /** The sword's light at this stop: its trail, the cut's glow, the embers. Two tones. */
  sword: [string, string];
  /** Also the anchor id, so links like #work land here. */
  id: string;
  label: string;
  kind: Kind;
  /** Share of the scroll, relative to the others. */
  weight: number;
  /**
   * Its sub-checkpoints in the hold, if more than one panel page: Amazon's
   * summers, each project. Each gets its own hash (#amazon-2026,
   * #projects-hemosoo). Absent: one checkpoint, hashed by the slug alone.
   */
  pages?: readonly string[];
  /** The side the hold camera stands on (+1 / −1), fixed per stop. */
  side: 1 | -1;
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
  // Penn: crimson and navy. Two crossing cuts.
  { id: "about", slug: "penn", label: "Penn", kind: "arch", side: 1, weight: 1.15, theta: 0.55, slashes: [0, 1.35], sword: ["#d4142a", "#3d6bff"], grade: G("#08070f", [0.0, 0.0, 0.05], [0.07, 0.0, 0.0], "#ffd8d0", "#1d2550", "#0a0508") },
  // Amazon: squid ink and orange. All three summers, and three rapid cuts.
  { id: "work", slug: "amazon", label: "Amazon", kind: "parcels", side: -1, pages: ["2026", "2025", "2024"], weight: 1.6, theta: -0.75, slashes: [-0.15, 0.95, -1.3], sword: ["#ff9900", "#ffcf70"], grade: G("#0a0d12", [0.0, 0.01, 0.03], [0.08, 0.04, -0.01], "#ffd7a0", "#232f3e", "#07080a") },
  // Projects: the site, compiling. Deep blue-black and cyan line-light, with a
  // warm accent when the render completes. Three cuts, one per locked layer.
  { id: "projects", slug: "projects", label: "Projects", kind: "forge", side: 1, pages: R_PROJECTS.map((x) => x.slug), weight: 1.25, theta: 0.35, slashes: [0.2, -1.1, 1.2], sword: ["#46d6ff", "#e6fbff"], grade: G("#04070e", [0.0, 0.012, 0.05], [0.0, 0.035, 0.07], "#d4ecff", "#0d2036", "#03050a") },
  // PennSori: a stage, plum shadows and amber light. One long cut.
  { id: "pennsori", slug: "pennsori", label: "PennSori", kind: "mic", side: 1, weight: 1, theta: -0.95, slashes: [0], sword: ["#ff7aa8", "#ffd2a1"], grade: G("#0f0710", [0.02, 0.0, 0.03], [0.07, 0.035, 0.01], "#ffe1c4", "#3a1e3d", "#0a050a") },
  // Dunking: a court at night, and the ball's orange. Two cuts.
  { id: "dunking", slug: "dunking", label: "Dunking", kind: "hoop", side: -1, weight: 1, theta: 1.2, slashes: [0.25, -1.05], sword: ["#ff5a1f", "#ffb36b"], grade: G("#060a14", [0.0, 0.01, 0.04], [0.08, 0.03, -0.01], "#d8e6ff", "#14284a", "#05070c") },
  // Poker: felt green and chip gold. Three cuts.
  { id: "poker", slug: "poker", label: "Poker", kind: "table", side: 1, weight: 1.15, theta: -0.4, slashes: [0.1, 1.25, -0.95], sword: ["#e8c26a", "#3fd08a"], grade: G("#04100a", [0.0, 0.025, 0.01], [0.06, 0.045, 0.0], "#ffe4b8", "#173a24", "#030806") },
  // Contact: the site's gold, the sword at rest.
  { id: "contact", slug: "contact", label: "Contact", kind: "plant", side: -1, weight: 1.05, theta: 0, slashes: [], sword: ["#d6b477", "#fff1d0"], grade: G("#0c0b09", [0.005, 0.003, 0.0], [0.05, 0.04, 0.015], "#ffe8c4", "#3a3326", "#090807") },
];

export const N = STOPS.length;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (x: number) => x * x * (3 - 2 * x);

/** The opening (the card) as a share of the scroll. */
export const OPENING = 0.085;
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

/** The slashes a stop actually gets: phones and small machines get at most two. */
export const slashesOf = (k: number, lite: boolean) => (lite ? STOPS[k].slashes.slice(0, 2) : STOPS[k].slashes);

export interface Beats {
  approach: number;
  windup: number;
  /** The last slash's dash ends here. */
  dash: number;
  invert: number;
  flash: number;
  after: number;
  /** How many slashes. */
  m: number;
}
/**
 * A stop's beats, as fractions of its cut phase. One window per slash between
 * the windup and the last dash; the earlier slashes get small beats (a short
 * flash, a shake) and a whip back round for the next, the last the full
 * inverted frame and flash. No slashes: Contact's plunge, as before.
 */
export function beatsOf(m: number): Beats {
  if (m <= 0) return { ...BEAT, m: 0 };
  const approach = m === 1 ? 0.14 : 0.08;
  const windup = approach + 0.14;
  const dash = windup + (m === 1 ? 0.14 : 0.13 * m);
  return { approach, windup, dash, invert: dash + 0.05, flash: dash + 0.12, after: Math.min(0.9, dash + 0.3), m };
}
/** Slash j's window in the cut phase. */
export const slashWindow = (b: Beats, j: number) => {
  const w = (b.dash - b.windup) / Math.max(1, b.m);
  return [b.windup + j * w, b.windup + (j + 1) * w] as const;
};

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

/** Amazon: its stop index, and its three summers, newest first, each a checkpoint in the hold. */
export const AMZ = 1;
export const YEARS = ["2026", "2025", "2024"] as const;
/** Projects: its stop index. Its projects are its pages (see content.tsx). */
export const PROJ = STOPS.findIndex((s) => s.kind === "forge");
/** Where in a hold (0..1) its checkpoints sit: one for most stops, one per page for the rest. */
export const AMZ_H = [0.16, 0.52, 0.88] as const;
export const HOLD_H = 0.47;
/** Seconds each move between Amazon's summers plays (each its own sword routine; see three/amazonSteps). */
export const AMZ_STEP_DUR = [2.8, 3.1] as const;
/** Stop k's pages (sub-checkpoints): its own list, or one. */
export const pagesOf = (k: number): readonly string[] => STOPS[k].pages ?? [STOPS[k].slug];
const spread = (n: number): readonly number[] =>
  n <= 1 ? [HOLD_H] : n === 3 ? AMZ_H : Array.from({ length: n }, (_, i) => 0.16 + (0.72 * i) / (n - 1));
export const holdPoints = (k: number): readonly number[] => (k === AMZ ? AMZ_H : spread(pagesOf(k).length));
/** The hash of stop k's page i. */
export const pageHash = (k: number, i: number) => (STOPS[k].pages ? `${STOPS[k].slug}-${STOPS[k].pages![i]}` : STOPS[k].slug);
/** Which page of stop k shows at hold position h, and how far into the move to the next (0..1). */
export function pageAt(k: number, h: number) {
  const H = holdPoints(k);
  if (h <= H[0]) return { i: 0, t: 0 };
  for (let j = 0; j < H.length - 1; j++) if (h < H[j + 1]) return { i: j, t: (h - H[j]) / (H[j + 1] - H[j]) };
  return { i: H.length - 1, t: 0 };
}
/** How far through its hold stop k's name has re-formed (0 at the cut's end, 1 by its first checkpoint). */
export const fuseT = (k: number, h: number) => clamp01(h / (holdPoints(k)[0] * 0.92));
/**
 * Amazon's summer at hold position h: the summer showing (i) and how far
 * through the move to the next (t, 0..1). Between checkpoints a short
 * animation plays: the sword flicks a parcel open, the year rolls over.
 */
export const amazonAt = (h: number) => pageAt(AMZ, h);

/** Where to scroll to show stop k, its panel up. */
export const holdAt = (k: number) => {
  const [a, b] = span(k);
  return a + (b - a) * (PART.cut + 0.04);
};

/** State shared by the page and the scene, outside React. */
export const pj = {
  p: 0,
  /** Set while the checkpoints drive p (the scene follows it exactly, no easing). */
  driven: false,
  /** Navigation, for the scene: moving between checkpoints, when it last arrived or was asked to move. */
  moving: false,
  arrivedAt: 0,
  lastInput: 0,
  /** The pointer, in normalised device coordinates; has: it has moved at least once. */
  mouse: { x: 0, y: 0, has: false, touch: false },
  /** Amazon's three summers in its panel, newest first (the scene cross-fades them). */
  yearEls: [] as (HTMLElement | null)[],
  /** Any other stop's panel pages, by stop (Projects: one per project); cross-faded the same way. */
  pageEls: {} as Record<number, (HTMLElement | null)[]>,
  /** The current stop's two colours, for the cursor's aura. */
  ink: ["#d6b477", "#fff1d0"] as [string, string],
  /** No navigation while this is set (the loader, the poker table). */
  locked: true,
  /**
   * Set by the page while Quick View or the poker table covers the scene: no
   * rendering work at all (the idle clock stops) and no navigation.
   */
  paused: false,
  /** Reserved: rendering quality. The scene keeps full quality; nothing adapts it. */
  quality: "full" as "full" | "lite",
  /** The resting affordance: a cue, and the step counter. */
  cue: null as HTMLElement | null,
  counter: null as HTMLElement | null,
  wake: null as null | (() => void),
  panels: [] as (HTMLElement | null)[],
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
