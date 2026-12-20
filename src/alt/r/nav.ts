/**
 * The checkpoints. The journey doesn't scrub with the scroll: the visitor
 * steps between resting points (the card, each stop, Amazon's three summers,
 * contact), and any scroll intent plays the whole stretch between two of them
 * to the end: flight, tricks, build-up, slashes and panel, or, between
 * Amazon's summers, a short animation of its own. At rest the scene idles.
 * Every step is an animation; nothing pages.
 *
 * The scene is still a function of one progress value (pj.p); this drives it
 * through a time map, so each phase plays at its own pace however long its
 * share of p is: the opening ~2.4s, a flight ~1.7s (Penn's 1.15s), a strike longer the more
 * slashes it has, the panel ~0.7s, Amazon's summers 2.0s and 2.3s.
 *
 * Input: one wheel gesture (a burst of wheel events with no pause longer than
 * ~240ms, so a trackpad's inertia counts once), a swipe, or a key is one step.
 * During a step, a fresh gesture after the first second fast-forwards the rest
 * (~0.4s) and queues one more step; earlier ones are ignored. Each arrival
 * writes its name to the URL (#penn, #amazon-2026…) for deep links and back.
 */
import { AMZ, AMZ_STEP_DUR, holdPoints, N, OPENING, PART, pageHash, pj, span, STOPS } from "./script";

export interface Checkpoint {
  p: number;
  hash: string;
  /** Stop, or −1 for the card. */
  k: number;
  /** Which of the stop's checkpoints (Amazon: its summer). */
  page: number;
}

/** p at hold position h of stop k. */
const holdP = (k: number, h: number) => {
  const [a, b] = span(k);
  const w = b - a;
  return a + w * PART.cut + h * w * (1 - PART.cut);
};

/** Every resting point, in order: the card, then each stop (Amazon three times). */
export function checkpoints(): Checkpoint[] {
  const out: Checkpoint[] = [{ p: 0, hash: "", k: -1, page: 0 }];
  STOPS.forEach((_st, k) => {
    holdPoints(k).forEach((h, i) => out.push({ p: holdP(k, h), hash: pageHash(k, i), k, page: i }));
  });
  return out;
}

/** How long each phase plays, in seconds. */
function phaseTimes(k: number) {
  const m = STOPS[k].slashes.length;
  return {
    // Penn comes straight off the opening: a shorter flight and a tighter
    // strike, so the first real content lands about five seconds in.
    travel: k === 0 ? 1.15 : 1.7,
    cut: m === 0 ? 2.4 : k === 0 ? 0.95 + 0.38 * m : 1.15 + 0.5 * m,
    /** From the cut to the first checkpoint: the panel arrives, the name re-forms. */
    arrive: k === 0 ? 0.55 : 0.7,
    /** Between Amazon's summers: each its own sword routine, the second the bigger. */
    between: k === AMZ ? [...AMZ_STEP_DUR] : [2.4],
    leave: 0.55,
  };
}

/** p → seconds from the start, as a piecewise-linear map, and back. */
function timeMap() {
  // The opening, retimed by beat rather than sped up evenly: the sword's
  // arrival (to 0.2 of the opening), the three cuts (to 0.56), the burn into
  // embers (to 0.84), then the turn into the chase.
  const ps: number[] = [0, OPENING * 0.2, OPENING * 0.56, OPENING * 0.84, OPENING];
  const ts: number[] = [0, 0.45, 1.6, 2.15, 2.4];
  const push = (p: number, dt: number) => {
    ps.push(p);
    ts.push(ts[ts.length - 1] + dt);
  };
  for (let k = 0; k < N; k++) {
    const [a, b] = span(k);
    const w = b - a;
    const T = phaseTimes(k);
    push(a + w * PART.travel, T.travel);
    push(a + w * PART.cut, T.cut);
    const H = holdPoints(k);
    push(holdP(k, H[0]), T.arrive);
    for (let i = 1; i < H.length; i++) push(holdP(k, H[i]), T.between[i - 1] ?? 2);
    push(b, T.leave);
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

let _map: ReturnType<typeof timeMap> | null = null;
/**
 * Seconds from the start at progress p, on the nominal timeline: what the
 * scene uses to run things in real seconds (debris falling under gravity)
 * while staying a pure function of p.
 */
export function secondsAt(p: number) {
  _map ??= timeMap();
  return _map.tOf(p);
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

export function createNav(hooks: { onArrive(cp: Checkpoint, i: number, n: number): void; onMove?(moving: boolean): void }): Nav {
  const cps = checkpoints();
  const map = timeMap();
  const fromHash = () => {
    const h = decodeURIComponent(location.hash.replace(/^#/, ""));
    if (!h) return 0;
    const i = cps.findIndex((c) => c.hash === h);
    if (i >= 0) return i;
    // An old in-page anchor (#work, #contact…), or an old #amazon-2024 style page: that stop's first checkpoint.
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
    if (pj.locked || pj.paused) return;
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
    if (pj.locked || pj.paused) return;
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
    if (pj.locked || pj.paused || e.metaKey || e.ctrlKey || e.altKey) return;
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

  return {
    goTo: (i, o) => {
      pj.lastInput = performance.now();
      goTo(i, o);
    },
    step: (d) => intent(d),
    stopIndex: (k) => Math.max(0, cps.findIndex((c) => c.k === k)),
    dispose() {
      cancelAnimationFrame(raf);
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
