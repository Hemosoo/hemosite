/**
 * The visit's running order, in seconds. Seven places in one timeline; the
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
  /** On a phone, how far to slide the picture sideways at each rest, in widths, so the work itself stays in it. */
  aside?: number[];
  /** In a wide window, how far the exhibit moves aside for the photograph at each rest, in widths: up is left. */
  slide?: number[];
  /** When the place is left, on its own clock. */
  end: number;
  /** How much of the take to play when arriving from further off, seconds. */
  lead?: number;
}
export const STOPS: Stop[] = [
  // rests[0] is Penn's own; the opening title rests at 0 of the same take.
  { id: "about", slug: "penn", label: "Penn", rests: [5.6], aside: [-0.16], end: 10.4 },
  { id: "work", slug: "amazon", label: "Amazon", rests: [4.4, 8.6, 13], pages: ["2026", "2025", "2024"], aside: [0.2, 0, -0.3], slide: [0.03, 0, 0], end: 15.6 },
  { id: "projects", slug: "projects", label: "Projects", rests: [5.6], end: 9.6 },
  { id: "pennsori", slug: "pennsori", label: "PennSori", rests: [6], slide: [0.15], end: 9.4 },
  { id: "dunking", slug: "dunking", label: "Dunking", rests: [5.6], slide: [-0.07], end: 9 },
  { id: "poker", slug: "poker", label: "Poker", rests: [6.6], slide: [0.07], end: 9.6 },
  { id: "contact", slug: "contact", label: "Contact", rests: [6], end: 6 },
];
/** The visit starts before its title: a sheet of paper, a name, and a sword. */
export const OPENING = -4.6;
export const N = STOPS.length;
const nearRest = (xs: number[] | undefined, k: number, u: number) =>
  (xs ?? []).reduce((s, x, i) => {
    const d = Math.min(1, Math.abs(u - STOPS[k].rests[i]) / 2.1);
    return s + x * (1 - d * d * (3 - 2 * d));
  }, 0);
export const asideAt = (k: number, u: number) => nearRest(STOPS[k].aside, k, u);
export const slideAt = (k: number, u: number) => nearRest(STOPS[k].slide, k, u);
export const STARTS = STOPS.reduce<number[]>((a, _s, i) => [...a, i ? a[i - 1] + STOPS[i - 1].end : 0], []);
export const LENGTH = STARTS[N - 1] + STOPS[N - 1].end;

export interface Checkpoint {
  t: number;
  hash: string;
  /** Stop, or −1 for the opening title. */
  k: number;
  page: number;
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

/** A stretch of a take, on its place's own clock, that is held on the screen for longer than it lasts: `s` seconds. */
export interface Hold {
  a: number;
  b: number;
  s: number;
}

/** What the page and the stage share, outside React. */
export const film = {
  t: 0,
  moving: false,
  arrivedAt: 0,
  /** How fast things go: 1, or next to nothing while a blow is held. */
  rate: 1,
  /** Where place k holds its blows; set by the stage. */
  holds: (() => []) as (k: number) => Hold[],
  /** The loader or something over the stage: no stepping. */
  locked: true,
  /** Quick view covers everything: nothing is drawn. */
  paused: false,
  /** 0..1, a dip to black while jumping between places. */
  dip: 0,
  /** The poker game is open: the camera sits down at the table. */
  seated: false,
  mouse: { x: 0, y: 0, has: false, touch: false, down: 0, cut: null as number | null },
  /** Set by the stage: is place k ready to draw? */
  ready: (() => false) as (k: number) => boolean,
  want: (() => {}) as (k: number) => void,
  /** The words for each checkpoint, faded by the stage. */
  words: [] as (HTMLElement | null)[],
  /** A fixed eye, for captures. */
  eye: null as null | { pos: [number, number, number]; at: [number, number, number]; mm: number; hide: string[] },
  /** Told which room the camera is in, when that changes. */
  room: (() => {}) as (k: number) => void,
  wait: null as HTMLElement | null,
  /** Frames drawn; and, for pictures of it, a fixed step in place of the real one. */
  frames: 0,
  step: 0,
  /** The visitor's own strokes: how many have landed, and when the last did; and when they last did anything at all. */
  slashes: 0,
  slashedAt: -1e9,
  touchedAt: 0,
  /** The strip of paper that asks for one. */
  invite: null as HTMLElement | null,
  /** The dot on the floor plan: room, and where in it (metres). */
  dot: (() => {}) as (k: number, x: number, y: number, heading: number) => void,
  /** The painted address in the last room is also a link; the room keeps it over the paint. */
  painted: null as HTMLElement | null,
};
