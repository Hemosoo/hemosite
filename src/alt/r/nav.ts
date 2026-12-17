/**
 * The checkpoints. The journey no longer scrubs with the scroll: the visitor
 * steps between resting points (the card, each stop's panel pages, contact),
 * and any scroll intent plays the whole stretch between two of them, flight,
 * tricks, build-up, slashes and panel, to the end. At rest the scene idles.
 *
 * The scene is still a function of one progress value (pj.p); this drives it
 * through a time map, so each phase plays at its own pace however long its
 * share of p is: the opening ~4.4s, a flight ~1.7s, a strike longer the more
 * slashes it has, a panel page ~1s.
 *
 * Input: one wheel gesture (a burst of wheel events with no pause longer than
 * ~240ms, so a trackpad's inertia counts once), a swipe, or a key is one step.
 * During a step, a fresh gesture after the first second fast-forwards the rest
 * (~0.4s) and queues one more step; earlier ones are ignored. Each arrival
 * writes its name to the URL (#penn, #amazon-2024…) for deep links and back.
 */
import { N, OPENING, PART, pj, span, STOPS } from "./script";
import type { PanelDef } from "./content";

export interface Checkpoint {
  p: number;
  hash: string;
  /** Stop, or −1 for the card. */
  k: number;
  page: number;
}

const HOLD_FRAC = 0.94;

/** Every resting point, in order. */
export function checkpoints(defs: PanelDef[]): Checkpoint[] {
  const out: Checkpoint[] = [{ p: 0, hash: "", k: -1, page: 0 }];
  STOPS.forEach((st, k) => {
    const n = Math.max(1, pj.pages[k] || 1);
    const groups = pj.pageBlocks[k] ?? [];
    const [a, b] = span(k);
    const w = b - a;
    const breaks = defs[k]?.breaks;
    const used = new Map<string, number>();
    for (let i = 0; i < n; i++) {
      const h = (i + 0.5) / n;
      const p = a + w * PART.cut + h * w * (1 - PART.cut) * HOLD_FRAC;
      let name = st.slug;
      if (breaks) {
        const first = groups[i]?.[0] ?? 0;
        let label = "";
        Object.keys(breaks)
          .map(Number)
          .sort((x, y) => x - y)
          .forEach((bi) => {
            if (bi <= first) label = breaks[bi];
          });
        if (label) name += `-${label}`;
      }
      const c = (used.get(name) ?? 0) + 1;
      used.set(name, c);
      out.push({ p, hash: c > 1 ? `${name}-${c}` : name, k, page: i });
    }
  });
  return out;
}

/** How long each phase plays, in seconds. */
function phaseTimes(k: number) {
  const m = STOPS[k].slashes.length;
  return {
    travel: k === 0 ? 1.9 : 1.7,
    cut: m === 0 ? 2.4 : 1.15 + 0.5 * m,
    hold: 1.0 * Math.max(1, pj.pages[k] || 1),
  };
}

/** p → seconds from the start, as a piecewise-linear map, and back. */
function timeMap() {
  const ps: number[] = [0, OPENING];
  const ts: number[] = [0, 4.4];
  for (let k = 0; k < N; k++) {
    const [a, b] = span(k);
    const w = b - a;
    const T = phaseTimes(k);
    const t0 = ts[ts.length - 1];
    ps.push(a + w * PART.travel, a + w * PART.cut, b);
    ts.push(t0 + T.travel, t0 + T.travel + T.cut, t0 + T.travel + T.cut + T.hold);
  }
  const lerp = (xs: number[], ys: number[], x: number) => {
    if (x <= xs[0]) return ys[0];
    for (let i = 1; i < xs.length; i++) {
      if (x <= xs[i]) {
        const f = (x - xs[i - 1]) / Math.max(1e-9, xs[i] - xs[i - 1]);
        return ys[i - 1] + (ys[i] - ys[i - 1]) * f;
      }
    }
    return ys[ys.length - 1];
  };
  return { tOf: (p: number) => lerp(ps, ts, p), pOf: (t: number) => lerp(ts, ps, t) };
}

const smooth = (x: number) => x * x * (3 - 2 * x);
/** Mostly linear, so a strike's beats keep their rhythm; soft at both ends. */
const ease = (t: number) => t + (smooth(t) - t) * 0.4;

export interface Nav {
  /** Go to checkpoint i (a step, or a jump). */
  goTo(i: number, opts?: { fromHistory?: boolean }): void;
  step(dir: number): void;
  /** The first checkpoint of stop k. */
  stopIndex(k: number): number;
  dispose(): void;
}

export function createNav(defs: () => PanelDef[], hooks: { onArrive(cp: Checkpoint, i: number, n: number): void; onMove?(moving: boolean): void }): Nav {
  let cps = checkpoints(defs());
  let map = timeMap();
  const fromHash = () => {
    const h = decodeURIComponent(location.hash.replace(/^#/, ""));
    if (!h) return 0;
    const i = cps.findIndex((c) => c.hash === h);
    if (i >= 0) return i;
    // An old in-page anchor (#work, #contact…): that stop's first page.
    const k = STOPS.findIndex((s) => s.id === h || s.slug === h);
    return k >= 0 ? cps.findIndex((c) => c.k === k) : 0;
  };
  let at = fromHash();
  let tween: null | { from: number; to: number; t0: number; dur: number; target: number; fromHistory: boolean } = null;
  let queued: number | null = null;
  let raf = 0;
  pj.driven = true;
  pj.p = cps[at].p;
  pj.arrivedAt = performance.now();
  hooks.onArrive(cps[at], at, cps.length);

  const tick = () => {
    raf = 0;
    if (!tween) return;
    const now = performance.now();
    const f = Math.min(1, (now - tween.t0) / (tween.dur * 1000));
    const t = tween.from + (tween.to - tween.from) * ease(f);
    pj.p = map.pOf(t);
    pj.wake?.();
    if (f < 1) {
      raf = requestAnimationFrame(tick);
      return;
    }
    const done = tween;
    tween = null;
    at = done.target;
    pj.p = cps[at].p;
    pj.moving = false;
    pj.arrivedAt = performance.now();
    hooks.onMove?.(false);
    if (!done.fromHistory) {
      const url = cps[at].hash ? `#${cps[at].hash}` : location.pathname + location.search;
      history.pushState(null, "", url);
    }
    hooks.onArrive(cps[at], at, cps.length);
    if (queued !== null) {
      const d = queued;
      queued = null;
      step(d);
    }
  };

  function goTo(i: number, opts: { fromHistory?: boolean; fast?: boolean } = {}) {
    i = Math.max(0, Math.min(cps.length - 1, i));
    const current = tween ? map.tOf(pj.p) : map.tOf(cps[at].p);
    if (!tween && i === at) return;
    const to = map.tOf(cps[i].p);
    const back = to < current;
    let dur = Math.abs(to - current) * (back ? 0.5 : 1);
    const base = tween ? tween.target : at;
    if (Math.abs(i - base) > 1) dur = Math.min(dur, 3.2);
    if (opts.fast) dur = Math.min(dur, 0.4);
    dur = Math.max(opts.fast ? 0.2 : 0.6, dur);
    tween = { from: current, to, t0: performance.now(), dur, target: i, fromHistory: !!opts.fromHistory };
    pj.moving = true;
    hooks.onMove?.(true);
    if (!raf) raf = requestAnimationFrame(tick);
  }

  function step(dir: number) {
    const base = tween ? tween.target : at;
    goTo(base + dir);
  }

  /** A fresh input: a step, or during one, a skip and one queued step. */
  const intent = (dir: number) => {
    if (pj.locked) return;
    pj.lastInput = performance.now();
    if (!tween) return step(dir);
    const elapsed = (performance.now() - tween.t0) / 1000;
    if (elapsed < 1) return;
    goTo(tween.target, { fast: true });
    if (queued === null) queued = dir;
  };

  // ── input ────────────────────────────────────────────────────────────────
  let lastWheel = 0;
  let acc = 0;
  let consumed = false;
  const onWheel = (e: WheelEvent) => {
    if (pj.locked) return;
    const now = performance.now();
    if (now - lastWheel > 240) {
      acc = 0;
      consumed = false;
    }
    lastWheel = now;
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
    acc += dy;
    if (!consumed && Math.abs(acc) > 28) {
      consumed = true;
      intent(acc > 0 ? 1 : -1);
    }
  };
  let ty = 0;
  let tx = 0;
  let tOn = false;
  const onTouchStart = (e: TouchEvent) => {
    tOn = true;
    ty = e.touches[0].clientY;
    tx = e.touches[0].clientX;
  };
  const onTouchEnd = (e: TouchEvent) => {
    if (!tOn) return;
    tOn = false;
    const t = e.changedTouches[0];
    const dy = ty - t.clientY;
    const dx = tx - t.clientX;
    if (Math.abs(dy) > 40 && Math.abs(dy) > Math.abs(dx)) intent(dy > 0 ? 1 : -1);
  };
  const onKey = (e: KeyboardEvent) => {
    if (pj.locked || e.metaKey || e.ctrlKey || e.altKey) return;
    const el = e.target as HTMLElement | null;
    const typing = !!el?.closest?.("input, textarea, select, [contenteditable]");
    if (typing) return;
    const onControl = !!el?.closest?.("button, a");
    let dir = 0;
    if (e.key === "ArrowDown" || e.key === "PageDown" || (e.key === " " && !onControl && !e.shiftKey)) dir = 1;
    else if (e.key === "ArrowUp" || e.key === "PageUp" || (e.key === " " && !onControl && e.shiftKey)) dir = -1;
    else if (e.key === "Home") {
      e.preventDefault();
      pj.lastInput = performance.now();
      return goTo(0);
    } else if (e.key === "End") {
      e.preventDefault();
      pj.lastInput = performance.now();
      return goTo(cps.length - 1);
    }
    if (!dir) return;
    e.preventDefault();
    intent(dir);
  };
  const onPop = () => goTo(fromHash(), { fromHistory: true });
  const onPointer = (e: PointerEvent) => {
    pj.mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    pj.mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    pj.mouse.has = true;
    pj.mouse.touch = e.pointerType === "touch";
  };
  window.addEventListener("wheel", onWheel, { passive: true });
  window.addEventListener("touchstart", onTouchStart, { passive: true });
  window.addEventListener("touchend", onTouchEnd, { passive: true });
  window.addEventListener("keydown", onKey);
  window.addEventListener("popstate", onPop);
  window.addEventListener("pointermove", onPointer, { passive: true });
  window.addEventListener("pointerdown", onPointer, { passive: true });

  // Pages are measured late (fonts, photos, resizes): recount, keeping our place.
  pj.onPages = () => {
    const hash = cps[at]?.hash;
    cps = checkpoints(defs());
    map = timeMap();
    const i = cps.findIndex((c) => c.hash === hash);
    at = i >= 0 ? i : Math.min(at, cps.length - 1);
    if (!tween) pj.p = cps[at].p;
    hooks.onArrive(cps[at], at, cps.length);
  };

  return {
    goTo: (i, o) => {
      pj.lastInput = performance.now();
      goTo(i, o);
    },
    step: (d) => intent(d),
    stopIndex: (k) => Math.max(0, cps.findIndex((c) => c.k === k)),
    dispose() {
      cancelAnimationFrame(raf);
      pj.onPages = null;
      pj.driven = false;
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerdown", onPointer);
    },
  };
}
