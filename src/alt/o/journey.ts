/**
 * The poker journey's script: the checkpoints in order and how the scroll
 * is divided between them. Shared by the page (panels, the index) and the
 * scene, so both always agree on where the story is.
 *
 * The section's scroll runs 0..1. An opening (the card, then the fold into
 * the plane), then one equal stretch per checkpoint, each in three parts:
 *
 *   travel  the plane flies its gold trail toward the next set piece
 *   arrive  slow motion past the set piece, which reacts as the plane comes
 *   hold    the camera settles on it while the checkpoint's panel is up
 *
 * The last checkpoint (Contact) is the final table: the plane lands on it.
 */

export type Piece = "penn" | "amazon" | "poker" | "offclock" | "earlier" | "site" | "end";

export interface Checkpoint {
  /** Also the panel's id, so links like #work land here. */
  id: string;
  /** In the index. */
  label: string;
  piece: Piece;
}

export const CHECKPOINTS: Checkpoint[] = [
  { id: "about", label: "Penn", piece: "penn" },
  { id: "work", label: "Amazon", piece: "amazon" },
  { id: "poker", label: "Poker", piece: "poker" },
  { id: "offclock", label: "Off the clock", piece: "offclock" },
  { id: "earlier", label: "Earlier", piece: "earlier" },
  { id: "projects", label: "This site", piece: "site" },
  { id: "contact", label: "Contact", piece: "end" },
];

export const N = CHECKPOINTS.length;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);

/** The opening: the card as the first screen, then the fold. */
export const INTRO = 0.07;
/** Each stretch's parts, as fractions of the stretch. */
export const PART = { travel: 0.4, arrive: 0.66 } as const;

export const span = (i: number) => {
  const w = (1 - INTRO) / N;
  return [INTRO + i * w, INTRO + (i + 1) * w] as const;
};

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
  const w = (1 - INTRO) / N;
  const i = Math.min(N - 1, Math.floor((p - INTRO) / w));
  const t = clamp01((p - INTRO - i * w) / w);
  if (t < PART.travel) return { i, t, phase: "travel", s: t / PART.travel };
  if (t < PART.arrive) return { i, t, phase: "arrive", s: (t - PART.travel) / (PART.arrive - PART.travel) };
  return { i, t, phase: "hold", s: (t - PART.arrive) / (1 - PART.arrive) };
}

/** How visible checkpoint k's panel is at scroll p: up as the set piece settles, gone early in the next flight. */
export function panelOpacity(k: number, p: number) {
  const [a, b] = span(k);
  const w = b - a;
  const inT = clamp01((p - (a + w * 0.6)) / (w * 0.1));
  if (k === N - 1) return smooth(inT);
  const outT = clamp01((p - b) / (w * 0.14));
  return smooth(inT) * (1 - smooth(outT));
}

/** Where to scroll to show checkpoint k with its panel up. */
export const holdAt = (k: number) => {
  const [a, b] = span(k);
  return a + (b - a) * (k === N - 1 ? 0.96 : 0.84);
};

/** State shared with the scene, outside React. */
export const jr = {
  /** Scroll progress through the journey section. */
  p: 0,
  /** Set by the scene: redraw on demand. */
  wake: null as null | (() => void),
  panels: [] as (HTMLElement | null)[],
  rail: null as HTMLElement | null,
  dots: [] as (HTMLElement | null)[],
  /** The set piece's caption in the film (year chips, the hand's name). */
  captions: [] as (HTMLElement | null)[],
};

export const loadJourney = () => import("./three/PokerJourney");
