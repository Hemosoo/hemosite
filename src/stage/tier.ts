/**
 * How finely the picture is drawn. Everyone starts at tier 0; only a machine
 * that measurably can't keep up is moved down, and resolution goes first.
 * Phones start with smaller textures. `?tier=0..3` pins one.
 */
export type Tier = 0 | 1 | 2 | 3;
export const TIERS: { dpr: number; msaa: number; taps: number; mirror: number; shadow: number; grass: number }[] = [
  { dpr: 1.75, msaa: 4, taps: 40, mirror: 0.6, shadow: 2048, grass: 1 },
  { dpr: 1.25, msaa: 4, taps: 26, mirror: 0.5, shadow: 1024, grass: 1 },
  { dpr: 1, msaa: 2, taps: 16, mirror: 0.4, shadow: 1024, grass: 0.6 },
  { dpr: 0.8, msaa: 0, taps: 0, mirror: 0.3, shadow: 512, grass: 0.36 },
];
/** For what is built once and thins itself as the tier moves: the share of its blades a lawn draws. */
export const detail = { grass: 1 };
const KEY = "hw-stage-tier";
const as = (x: string | null): Tier | null => (x && /^[0-3]$/.test(x) ? (Number(x) as Tier) : null);
export const pinned = () => as(new URLSearchParams(location.search).get("tier"));
export const small = () => Math.min(window.innerWidth, window.innerHeight) < 600;
export function firstTier(): Tier {
  const p = pinned();
  if (p !== null) return p;
  try {
    const s = as(sessionStorage.getItem(KEY));
    if (s !== null) return s;
  } catch {
    /* private mode */
  }
  return small() ? 1 : 0;
}
export const remember = (t: Tier) => {
  try {
    sessionStorage.setItem(KEY, String(t));
  } catch {
    /* private mode */
  }
};
/** Median frame time over 1.5s windows; under ~25 fps moves down. */
export function governor() {
  let last = 0, since = 0, times: number[] = [];
  return (now: number, active: boolean, tier: Tier): Tier => {
    if (!active || !since) {
      last = 0;
      times = [];
      since = now + 1200;
      return tier;
    }
    const dt = last ? now - last : 0;
    last = now;
    if (now < since || !dt) return tier;
    times.push(dt);
    if (now - since < 1500 || times.length < 6) return tier;
    const mid = times.sort((a, b) => a - b)[times.length >> 1];
    times = [];
    since = now;
    if (mid <= 40 || tier === 3) return tier;
    since = now + 1200;
    return Math.max(mid > 65 ? 2 : 1, tier + 1) as Tier;
  };
}
