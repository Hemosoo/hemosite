/**
 * Walking. The wheel (or a drag) moves you along the route itself, in both
 * directions. Let go between two stops and you keep walking to the next one at
 * an easy pace; arrive at a stop and it holds you until a fresh push. Keys,
 * links and the section drawing walk to a neighbouring stop, and anything
 * further is a dip to dark and the last few seconds of the way in.
 */
import { HIT, slowAt } from "./hero/score";
import { CHECKPOINTS as CPS, film, LENGTH, OPENING, STOPS, type Checkpoint } from "./script";

export interface Nav {
  goTo(i: number, o?: { fromHistory?: boolean }): void;
  step(d: number): void;
  stopIndex(k: number): number;
  /** Play the opening, if there's one to play. */
  open(): void;
  dispose(): void;
}
/** Route seconds per 100 px of wheel, and per real second when left alone. */
const PUSH = 0.62, PACE = 1.05, LEAD = 3.4;

export function createNav(h: { onArrive(c: Checkpoint, i: number): void; onLeave(from: number, to: number): void }): Nav {
  const fromHash = () => {
    const x = decodeURIComponent(location.hash.replace(/^#/, ""));
    const i = x ? CPS.findIndex((c) => c.hash === x) : 0;
    if (i >= 0) return i;
    const k = STOPS.findIndex((s) => s.id === x || s.slug === x);
    return k >= 0 ? CPS.findIndex((c) => c.k === k) : 0;
  };
  let at = fromHash(), target = at, raf = 0, last = 0;
  /** Where the pushes ask to be. */
  let goal = CPS[at].t, dir = 1, lastPush = -1e9, held = 0;
  let trip: null | { from: number; to: number; s: number; t0: number; dur: number; hist: boolean } = null;
  let jump: null | { to: number; from: number; hist: boolean; done: boolean } = null;
  // ?shot holds still for pictures; ?shot=open keeps the opening
  const shot = new URLSearchParams(location.search).get("shot");
  film.t = at || (shot !== null && shot !== "open") ? goal : OPENING;
  h.onArrive(CPS[at], at);

  const arrive = (i: number, hist = false) => {
    at = target = i;
    goal = film.t = CPS[i].t;
    film.moving = false;
    film.v = 0;
    held = performance.now();
    if (!hist) history.replaceState(null, "", CPS[i].hash ? `#${CPS[i].hash}` : location.pathname + location.search);
    h.onArrive(CPS[i], i);
  };
  const aim = (i: number) => {
    if (i !== target) h.onLeave(target, i);
    target = i;
  };
  const wake = () => {
    if (raf) return;
    last = 0;
    raf = requestAnimationFrame(tick);
  };
  /** Going forwards, a strike holds the clock back; going back it all just rewinds. */
  const brake = (d: number) => (d > 0 ? slowAt(film.t) : 1);
  function tick(now: number) {
    raf = 0;
    const dt = Math.min(0.12, (now - (last || now - 16)) / 1000);
    last = now;
    if (jump && !jump.done) {
      film.dip = Math.min(1, film.dip + dt / 0.34);
      if (film.dip >= 1) {
        jump.done = true;
        film.t = goal = jump.from;
        trip = { from: jump.from, to: CPS[jump.to].t, s: 0, t0: now, dur: Math.max(0.05, Math.abs(CPS[jump.to].t - jump.from) / PACE), hist: jump.hist };
      }
      raf = requestAnimationFrame(tick);
      return;
    }
    film.dip = Math.max(0, film.dip - dt / 0.45);
    if (trip) {
      const way = trip.to - trip.from, was = film.t;
      trip.s += (dt / trip.dur) * brake(way);
      const f = Math.min(1, trip.s), e = trip.from < 0 ? f : f + (f * f * (3 - 2 * f) - f) * 0.7;
      film.t = goal = trip.from + way * e;
      film.v = (film.t - was) / Math.max(dt, 1e-3);
      if (f >= 1) {
        const hist = trip.hist;
        trip = jump = null;
        arrive(target, hist);
        if (film.dip <= 0) return;
      }
      raf = requestAnimationFrame(tick);
      return;
    }
    if (film.moving) {
      // left alone, keep walking
      if (now - lastPush > 170) {
        const to = CPS[target].t, d = to - goal, near = Math.min(1, 0.22 + Math.abs(d) / 1.4);
        goal += Math.sign(d) * Math.min(Math.abs(d), PACE * near * dt);
      }
      const gap = goal - film.t, k = brake(gap), top = k < 1 ? 1.3 : 5.5, v = Math.max(-5.5, Math.min(top, gap * 5.2)) * k;
      film.t += v * dt;
      film.v = v;
      if (Math.abs(CPS[target].t - film.t) < 0.012 && Math.abs(goal - CPS[target].t) < 1e-3) arrive(target);
    }
    if (film.moving || film.dip > 0) raf = requestAnimationFrame(tick);
  }
  const play = (from: number) => {
    film.t = from;
    trip = { from, to: 0, s: 0, t0: performance.now(), dur: -from, hist: true };
    film.moving = true;
    wake();
  };
  // anything pressed during the opening brings the last cut forward
  const skip = () => {
    if (film.t >= 0) return false;
    if (film.t < HIT.block - 0.2) play(HIT.block - 0.2);
    return true;
  };
  /** A push along the route, in route seconds. */
  const push = (d: number) => {
    if (!film.locked && !film.paused && d && film.t < 0) return void skip();
    if (film.locked || film.paused || trip || jump || !d) return;
    const now = performance.now();
    if (!film.moving) {
      // a stop holds on for a moment, so one long flick can't run through it
      if (now - held < 260 || now - lastPush < 160) return void (lastPush = now, held = Math.max(held, now - 200));
      const n = at + Math.sign(d);
      if (n < 0 || n >= CPS.length) return;
      film.moving = true;
      dir = Math.sign(d);
      aim(n);
    } else if (Math.sign(d) !== dir) {
      // turned round: the stop behind is the one to head for
      dir = Math.sign(d);
      const lo = CPS.reduce((b, c, i) => (c.t <= film.t + 1e-6 ? i : b), 0);
      aim(dir < 0 ? lo : Math.min(CPS.length - 1, lo + 1));
    }
    lastPush = now;
    const to = CPS[target].t;
    goal += d;
    if ((goal - to) * dir > 0) goal = to;
    goal = Math.max(0, Math.min(LENGTH, Math.max(film.t - 1.5, Math.min(film.t + 1.5, goal))));
    wake();
  };
  function goTo(i: number, o: { fromHistory?: boolean } = {}) {
    i = Math.max(0, Math.min(CPS.length - 1, i));
    if (i === 0 && skip()) return;
    if (!film.moving && i === at && !jump) return;
    const from = film.t, to = CPS[i].t, far = Math.abs(i - (film.moving ? target : at)) > 1;
    aim(i);
    film.moving = true;
    dir = Math.sign(to - from) || 1;
    if (far) {
      trip = null;
      // walk in from a little way back, but never from inside another stop
      const lo = i ? CPS[i - 1].t + 0.9 : 0;
      jump = { to: i, from: i ? Math.max(lo, to - LEAD) : 0, hist: !!o.fromHistory, done: false };
    } else trip = { from, to, s: 0, t0: performance.now(), dur: Math.max(0.5, Math.abs(to - from) / (to < from ? 1.9 : 1.15)), hist: !!o.fromHistory };
    wake();
  }
  const step = (d: number) => {
    if (film.locked || film.paused || skip()) return;
    if (trip || jump) {
      if (trip && Math.sign(trip.to - trip.from) === d && target + d >= 0 && target + d < CPS.length && performance.now() - trip.t0 > 500) {
        // hurry: finish this leg fast
        const now = performance.now();
        trip = { ...trip, from: film.t, s: 0, t0: now, dur: Math.min(1.1, Math.abs(trip.to - film.t) / 4) };
      }
      return;
    }
    goTo((film.moving ? (d === dir ? target : target - dir) : at + d));
  };

  const wheel = (e: WheelEvent) => push(((e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY) / 100) * PUSH);
  // up and down is walking; across is a cut
  let tx = 0, ty = 0, axis = 0;
  const ts = (e: TouchEvent) => {
    tx = e.touches[0].clientX;
    ty = e.touches[0].clientY;
    axis = 0;
  };
  const tm = (e: TouchEvent) => {
    const y = e.touches[0].clientY, ax = Math.abs(e.touches[0].clientX - tx), ay = Math.abs(y - ty);
    if (!axis && Math.max(ax, ay) < 9) return;
    axis ||= ay >= ax ? 1 : 2;
    if (axis === 2) return;
    push(((ty - y) / 100) * PUSH * 1.7);
    ty = y;
  };
  const key = (e: KeyboardEvent) => {
    if (film.locked || film.paused || e.metaKey || e.ctrlKey || e.altKey) return;
    const el = e.target as HTMLElement | null;
    if (el?.closest?.("input, textarea, select, [contenteditable]")) return;
    const ctl = !!el?.closest?.("button, a");
    let d = 0;
    if (e.key === "ArrowDown" || e.key === "ArrowRight" || e.key === "PageDown" || (e.key === " " && !ctl && !e.shiftKey)) d = 1;
    else if (e.key === "ArrowUp" || e.key === "ArrowLeft" || e.key === "PageUp" || (e.key === " " && !ctl && e.shiftKey)) d = -1;
    else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      return goTo(e.key === "Home" ? 0 : CPS.length - 1);
    }
    if (!d) return;
    e.preventDefault();
    step(d);
  };
  const pop = () => goTo(fromHash(), { fromHistory: true });
  const point = (e: PointerEvent) => {
    film.mouse.x = (e.clientX / innerWidth) * 2 - 1;
    film.mouse.y = 1 - (e.clientY / innerHeight) * 2;
    film.mouse.has = true;
    film.mouse.touch = e.pointerType === "touch";
  };
  let dx = 0, dy = 0, held1 = false;
  const ctl = "a, button, input, .c-poker, .qv";
  const down = (e: PointerEvent) => {
    point(e);
    dx = e.clientX;
    dy = e.clientY;
    held1 = e.button === 0 && !(e.target as Element | null)?.closest?.(ctl);
    if (held1) document.documentElement.classList.add("is-held");
  };
  // a drag cuts along itself as soon as its direction is clear
  const drag = (e: PointerEvent) => {
    point(e);
    const d = Math.hypot(e.clientX - dx, e.clientY - dy), touch = e.pointerType !== "mouse";
    if (!held1 || film.locked || film.paused || film.seated || film.moving || d < (touch ? 46 : 64) || (touch && axis !== 2)) return;
    held1 = false;
    film.cuts.push({ x0: (dx / innerWidth) * 2 - 1, y0: 1 - (dy / innerHeight) * 2, x1: film.mouse.x, y1: film.mouse.y });
  };
  const off = () => {
    held1 = false;
    document.documentElement.classList.remove("is-held");
  };
  // a press is a press
  const up = (e: PointerEvent) => {
    off();
    if (Math.hypot(e.clientX - dx, e.clientY - dy) < 9 && !(e.target as Element | null)?.closest?.(ctl) && !film.locked && !skip()) film.mouse.down++;
  };
  addEventListener("wheel", wheel, { passive: true });
  addEventListener("touchstart", ts, { passive: true });
  addEventListener("touchmove", tm, { passive: true });
  addEventListener("keydown", key);
  addEventListener("popstate", pop);
  addEventListener("hashchange", pop);
  addEventListener("pointermove", drag, { passive: true });
  addEventListener("pointercancel", off);
  addEventListener("pointerdown", down, { passive: true });
  addEventListener("pointerup", up, { passive: true });
  return {
    goTo, step,
    open: () => void (film.t < 0 && !trip && shot === null && play(film.t)),
    stopIndex: (k) => CPS.findIndex((c) => c.k === k),
    dispose() {
      cancelAnimationFrame(raf);
      removeEventListener("wheel", wheel);
      removeEventListener("touchstart", ts);
      removeEventListener("touchmove", tm);
      removeEventListener("keydown", key);
      removeEventListener("popstate", pop);
      removeEventListener("hashchange", pop);
      removeEventListener("pointermove", drag);
      removeEventListener("pointercancel", off);
      off();
      removeEventListener("pointerdown", down);
      removeEventListener("pointerup", up);
    },
  };
}
