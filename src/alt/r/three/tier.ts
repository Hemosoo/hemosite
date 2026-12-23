/**
 * How finely the scene is drawn. Everyone starts at tier 0, the full picture.
 * Only a machine that measurably can't keep up is moved down, and what goes
 * first is what shows least: resolution (the grain and glow hide it), then
 * edge smoothing, and the lens blur last of all. The set pieces, light,
 * shadows, bloom and motion are the same in every tier.
 *
 * `?tier=0` to `?tier=3` in the address pins one, for comparing.
 */
export type Tier = 0 | 1 | 2 | 3;

export const TIERS: { dpr: number; msaa: number; dof: boolean; shadowEvery: number }[] = [
  { dpr: 1.6, msaa: 4, dof: true, shadowEvery: 1 },
  { dpr: 1.25, msaa: 2, dof: true, shadowEvery: 1 },
  { dpr: 1, msaa: 0, dof: true, shadowEvery: 2 },
  // The last resort: edges show their steps here, but it moves.
  { dpr: 0.9, msaa: 0, dof: false, shadowEvery: 2 },
];

const KEY = "hw-p-tier";
const asTier = (x: string | null): Tier | null => (x && /^[0-3]$/.test(x) ? (Number(x) as Tier) : null);

/** The tier asked for in the address, if any: it's never adjusted. */
export const pinnedTier = () => asTier(new URLSearchParams(window.location.search).get("tier"));

/** Where to start: pinned, else what this tab settled on before, else full. */
export function firstTier(): Tier {
  const pin = pinnedTier();
  if (pin !== null) return pin;
  try {
    return asTier(sessionStorage.getItem(KEY)) ?? 0;
  } catch {
    return 0;
  }
}

export function rememberTier(t: Tier) {
  try {
    sessionStorage.setItem(KEY, String(t));
  } catch {
    /* private mode */
  }
}

/** Slower than this (25 fps) is struggling. Chrome's Energy Saver runs at 30, which is fine. */
const SLOW = 40;
/** Let a change settle (new buffers, a shader or two) before judging again. */
const SETTLE = 1200;
const WINDOW = 1500;

/**
 * Watches the time between frames and says when to move down, and to what.
 * Uses the median, so one long frame (a shader compiling) never counts.
 */
export function makeGovernor() {
  let last = 0;
  let since = 0;
  let times: number[] = [];
  const restart = (now: number) => {
    last = 0;
    times = [];
    since = now + SETTLE;
  };
  return {
    restart,
    /** Call every animation frame; `active`: the scene is drawing at full rate. */
    sample(now: number, active: boolean, tier: Tier): Tier {
      if (!active || !since) {
        restart(now);
        return tier;
      }
      const dt = last ? now - last : 0;
      last = now;
      if (now < since || !dt) return tier;
      times.push(dt);
      if (now - since < WINDOW || times.length < 6) return tier;
      const mid = times.sort((a, b) => a - b)[times.length >> 1];
      times = [];
      since = now;
      if (mid <= SLOW || tier === 3) return tier;
      restart(now);
      // Far off: straight to tier 2, which still looks close to full. Tier 3
      // only if that has been tried and wasn't enough.
      const want = mid > 65 ? 2 : 1;
      return Math.max(want, tier + 1) as Tier;
    },
  };
}
