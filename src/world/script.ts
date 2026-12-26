/**
 * One route, in seconds at walking pace. The scroll moves along it in both
 * directions; the resting points are where it likes to settle. Unlike a set
 * of scenes there are no cuts: every second between two stops is a place too.
 */
import type { Vector3 } from "three";

export interface Stop {
  id: string;
  slug: string;
  label: string;
  rests: number[];
  pages?: string[];
}
export const STOPS: Stop[] = [
  { id: "about", slug: "penn", label: "Penn", rests: [5] },
  { id: "work", slug: "amazon", label: "Amazon", rests: [16, 20.5, 25], pages: ["2026", "2025", "2024"] },
  { id: "projects", slug: "projects", label: "Projects", rests: [34.5] },
  { id: "pennsori", slug: "pennsori", label: "PennSori", rests: [47] },
  { id: "dunking", slug: "dunking", label: "Dunking", rests: [54.5] },
  { id: "poker", slug: "poker", label: "Poker", rests: [62] },
  { id: "contact", slug: "contact", label: "Contact", rests: [85] },
];
export const N = STOPS.length;
export const LENGTH = 85;
/** The opening comes before the title, once. */
export const OPENING = -7;
export interface Checkpoint {
  t: number;
  hash: string;
  /** Stop, or −1 for the opening title. */
  k: number;
  page: number;
}
export const CHECKPOINTS: Checkpoint[] = [
  { t: 0, hash: "", k: -1, page: 0 },
  ...STOPS.flatMap((s, k) => s.rests.map((r, i) => ({ t: r, hash: s.pages ? `${s.slug}-${s.pages[i]}` : s.slug, k, page: i }))),
];
/** The rest nearest to a moment. */
export const nearest = (t: number) => CHECKPOINTS.reduce((b, c, i) => (Math.abs(c.t - t) < Math.abs(CHECKPOINTS[b].t - t) ? i : b), 0);

/** What the page and the picture share, outside React. */
export const film = {
  t: 0,
  /** Seconds of route per second, signed. */
  v: 0,
  moving: false,
  locked: true,
  paused: false,
  /** 0..1, a dip to dark while jumping far. */
  dip: 0,
  seated: false,
  /** A shot has gone in, and down. */
  made: false,
  /** The lines have been cut, and every desk knows it. */
  rung: false,
  /** A ball put down through the ring by hand: counts up. */
  dunk: 0,
  mouse: { x: 0, y: 0, has: false, touch: false, down: 0 },
  words: [] as (HTMLElement | null)[],
  /** The dot on the section drawing. */
  dot: null as SVGElement | null,
  place: (() => {}) as (t: number) => void,
  /** The label that follows the pointer over the model on the bench. */
  tip: null as HTMLElement | null,
  over: -1,
  ready: (() => false) as (k: number) => boolean,
  /** Air thrown about by a strike: where, how hard, how far. Whatever blows about takes it from here. */
  /** Strokes drawn across the picture, in screen units −1..1, waiting to be answered. */
  cuts: [] as { x0: number; y0: number; x1: number; y1: number }[],
  gusts: [] as { p: Vector3; k: number; r: number }[],
  /** Until the first frame has been drawn. */
  first: true,
};
