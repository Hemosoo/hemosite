/**
 * The film's running order, in seconds. Seven places in one timeline; the
 * visitor steps between its resting points and every step plays the take in
 * between. A place owns a stretch of the timeline and works from its own
 * clock (`u`, seconds since the cut into it).
 */
export interface Stop {
  id: string;
  slug: string;
  label: string;
  /** Resting points within the place, on its own clock; more than one for Amazon's summers. */
  rests: number[];
  pages?: string[];
  /** When the place is left, on its own clock. */
  end: number;
  lead?: number;
}
export const STOPS: Stop[] = [
  // rests[0] is Penn's own; the opening title rests at 0 of the same take.
  { id: "about", slug: "penn", label: "Penn", rests: [5.6], end: 9.3 },
  { id: "work", slug: "amazon", label: "Amazon", rests: [4.4, 8.6, 13], pages: ["2026", "2025", "2024"], end: 15.6 },
  { id: "projects", slug: "projects", label: "Projects", rests: [5.6], end: 8.4 },
  { id: "pennsori", slug: "pennsori", label: "PennSori", rests: [7], end: 9.4 },
  { id: "dunking", slug: "dunking", label: "Dunking", rests: [5.2], end: 8 },
  { id: "poker", slug: "poker", label: "Poker", rests: [5.4], end: 8 },
  { id: "contact", slug: "contact", label: "Contact", rests: [7.4], end: 7.4, lead: 5.7 },
];
/** The film starts before its title. */
export const OPENING = -4.7;
export const N = STOPS.length;
export const STARTS = STOPS.reduce<number[]>((a, _s, i) => [...a, i ? a[i - 1] + STOPS[i - 1].end : 0], []);
export const LENGTH = STARTS[N - 1] + STOPS[N - 1].end;

export interface Checkpoint {
  t: number;
  hash: string;
  /** Stop, or −1 for the opening title. */
  k: number;
  page: number;
  /** How much of the take to play when arriving from further off, seconds. */
  lead?: number;
}
export const CHECKPOINTS: Checkpoint[] = [
  { t: 0, hash: "", k: -1, page: 0 },
  ...STOPS.flatMap((s, k) => s.rests.map((r, i) => ({ t: STARTS[k] + r, hash: s.pages ? `${s.slug}-${s.pages[i]}` : s.slug, k, page: i, lead: s.lead }))),
];
export function where(t: number) {
  let k = N - 1;
  while (k > 0 && t < STARTS[k]) k--;
  return { k, u: t - STARTS[k] };
}

/** What the page and the stage share, outside React. */
export const film = {
  t: 0,
  moving: false,
  arrivedAt: 0,
  /** The loader or something over the stage: no stepping. */
  locked: true,
  /** Quick view covers everything: nothing is drawn. */
  paused: false,
  /** 0..1, a dip to black while jumping between places. */
  dip: 0,
  /** The poker game is open: the camera sits down at the table. */
  seated: false,
  mouse: { x: 0, y: 0, has: false, touch: false, down: 0, taps: 0 },
  /** Set by the stage: is place k ready to draw? */
  ready: (() => false) as (k: number) => boolean,
  want: (() => {}) as (k: number) => void,
  /** The words for each checkpoint, faded by the stage. */
  words: [] as (HTMLElement | null)[],
  marks: [] as (HTMLElement | null)[],
  /** Frames drawn; and, for pictures of it, a fixed step in place of the real one. */
  frames: 0,
  step: 0,
  wait: null as HTMLElement | null,
};
