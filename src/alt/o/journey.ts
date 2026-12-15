/**
 * The poker journey's script: the checkpoints in order and how the scroll
 * is divided between them. Shared by the page (panels, the index) and the
 * scene, so both always agree on where the story is.
 *
 * The section's scroll runs 0..1. An opening (the card, then the fold into
 * the plane), then one stretch per checkpoint, each in three parts:
 *
 *   travel  the plane flies its gold trail toward the next set piece
 *   arrive  slow motion past the set piece, which reacts as the plane comes
 *   hold    the camera settles on it while the checkpoint's panel is up
 *
 * Travel and arrive are the same length everywhere; a checkpoint with more
 * to say gets a longer hold (its weight), which its panel pages through, so
 * no panel ever has to scroll inside itself. The last checkpoint (Contact)
 * is the final table: the plane lands on it.
 */

export type Piece = "penn" | "amazon" | "earlier" | "acapella" | "hoop" | "poker" | "end";

export interface Checkpoint {
  /** Also the panel's id, so links like #work land here. */
  id: string;
  /** Other in-page links that should land here. */
  alias?: string[];
  /** In the index. */
  label: string;
  piece: Piece;
  /** How long the stop is, in base stretches: more to read, a longer hold. */
  weight: number;
}

export const CHECKPOINTS: Checkpoint[] = [
  { id: "about", label: "Penn", piece: "penn", weight: 1.5 },
  { id: "work", label: "Amazon", piece: "amazon", weight: 2.7 },
  { id: "earlier", label: "Voice of Calling", piece: "earlier", weight: 1.7 },
  { id: "acapella", label: "A cappella", piece: "acapella", weight: 1 },
  { id: "basketball", label: "Basketball", piece: "hoop", weight: 1 },
  { id: "poker", alias: ["projects"], label: "Poker", piece: "poker", weight: 1.5 },
  { id: "contact", label: "Contact", piece: "end", weight: 1 },
];

export const N = CHECKPOINTS.length;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);
const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));

/** The opening: the card as the first screen, then the fold. */
export const INTRO = 0.055;
/** Where travel and arrive end, in base stretches (the hold runs to the stretch's weight). */
const TRAVEL = 0.4;
const ARRIVE = 0.66;

/** The stops' weights together: the journey's length, in base stretches. */
export const TOTAL = CHECKPOINTS.reduce((s, c) => s + c.weight, 0);
const STARTS = CHECKPOINTS.map((_, i) => CHECKPOINTS.slice(0, i).reduce((s, c) => s + c.weight, 0));

/** Checkpoint i's stretch of the scroll. */
export const span = (i: number) => {
  const u = (1 - INTRO) / TOTAL;
  return [INTRO + STARTS[i] * u, INTRO + (STARTS[i] + CHECKPOINTS[i].weight) * u] as const;
};

/** Where in a stretch its parts end, as fractions of that stretch. */
export const parts = (i: number) => ({ travel: TRAVEL / CHECKPOINTS[i].weight, arrive: ARRIVE / CHECKPOINTS[i].weight });

export interface Where {
  /** The checkpoint whose stretch this is (-1 during the opening). */
  i: number;
  /** 0..1 through that stretch. */
  t: number;
  phase: "intro" | "travel" | "arrive" | "hold";
  /** 0..1 through the current phase. */
  s: number;
}

export function where(p: number): Where {
  if (p < INTRO) return { i: -1, t: p / INTRO, phase: "intro", s: p / INTRO };
  let i = N - 1;
  for (let k = 0; k < N; k++) {
    if (p < span(k)[1]) {
      i = k;
      break;
    }
  }
  const [a, b] = span(i);
  const t = clamp01((p - a) / (b - a));
  const P = parts(i);
  if (t < P.travel) return { i, t, phase: "travel", s: t / P.travel };
  if (t < P.arrive) return { i, t, phase: "arrive", s: (t - P.travel) / (P.arrive - P.travel) };
  return { i, t, phase: "hold", s: (t - P.arrive) / (1 - P.arrive) };
}

/** When in its stretch a panel comes up: just before the arrival settles. */
const panelIn = (i: number) => parts(i).arrive - 0.06 / CHECKPOINTS[i].weight;

/** How visible checkpoint k's panel is at scroll p: up as the set piece settles, gone early in the next flight. */
export function panelOpacity(k: number, p: number) {
  const [a, b] = span(k);
  const w = b - a;
  const inT = seg(p, a + w * panelIn(k), a + w * (panelIn(k) + 0.09 / CHECKPOINTS[k].weight));
  if (k === N - 1) return smooth(inT);
  const next = span(k + 1);
  const outT = seg(p, next[0], next[0] + (next[1] - next[0]) * (0.14 / CHECKPOINTS[k + 1].weight));
  return smooth(inT) * (1 - smooth(outT));
}

/**
 * How far through checkpoint k's panel the reading is, 0..1: the panel's
 * pages (and Amazon's three summers, one at a time) divide this.
 */
export function holdQ(k: number, p: number) {
  const [a, b] = span(k);
  const w = b - a;
  return seg(p, a + w * (panelIn(k) + 0.05 / CHECKPOINTS[k].weight), a + w * (1 - 0.04 / CHECKPOINTS[k].weight));
}

/** Where to scroll to show checkpoint k at reading position q (0..1). */
export const holdAt = (k: number, q = 0.02) => {
  const [a, b] = span(k);
  const w = b - a;
  const q0 = panelIn(k) + 0.05 / CHECKPOINTS[k].weight;
  const q1 = 1 - 0.04 / CHECKPOINTS[k].weight;
  return a + w * (q0 + (q1 - q0) * q);
};

/** State shared with the scene, outside React. */
export const jr = {
  /** Scroll progress through the journey section. */
  p: 0,
  /** Set by the scene: redraw on demand. */
  wake: null as null | (() => void),
  /** Whether the journey is on screen (and the tab visible): the world keeps living only then. */
  live: false,
  /** Called when `live` changes, so the scene can start or stop its idle loop. */
  onLive: null as null | (() => void),
  panels: [] as (HTMLElement | null)[],
  rail: null as HTMLElement | null,
  dots: [] as (HTMLElement | null)[],
  /** The set pieces' captions in the film (the summers' chips, the hand's name). */
  captions: [] as (HTMLElement | null)[],
};

export const loadJourney = () => import("./three/PokerJourney");
