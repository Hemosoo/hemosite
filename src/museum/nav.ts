/**
 * Stepping. One wheel gesture (a burst with no pause over 240 ms, so a
 * trackpad's inertia counts once), swipe or key is one step, which plays the
 * take to the next resting point. During a step a fresh gesture hurries it
 * along and queues one more. A jump further than one step dips to black and
 * picks the take up shortly before where it's going. Every resting point has
 * its own address. Where a blow lands the clock all but stops, so the drawing
 * of it can be read; a take that is being hurried doesn't wait for that.
 */
import { CHECKPOINTS as CPS, film, OPENING, STOPS, where, type Checkpoint } from "./script";

export interface Nav {
  /** Play what comes before the title. */
  open(): void;
  goTo(i: number, o?: { fromHistory?: boolean }): void;
  step(d: number): void;
  stopIndex(k: number): number;
  dispose(): void;
}
const smooth = (x: number) => x * x * (3 - 2 * x);
const ease = (t: number) => t + (smooth(t) - t) * 0.35;
const LEAD = 2.6, SKIP = -2.05;
/** How fast the take runs at film time t. */
const pace = (t: number) => {
  const { k, u } = where(t), h = film.holds(k).find((h) => u >= h.a && u < h.b);
  return h ? Math.min(1, (h.b - h.a) / h.s) : 1;
};

export function createNav(h: { onArrive(c: Checkpoint, i: number): void; onLeave(from: number, to: number): void }): Nav {
  const fromHash = () => {
    const x = decodeURIComponent(location.hash.replace(/^#/, ""));
    if (!x) return 0;
    const i = CPS.findIndex((c) => c.hash === x);
    if (i >= 0) return i;
    const k = STOPS.findIndex((s) => s.id === x || s.slug === x);
    return k >= 0 ? CPS.findIndex((c) => c.k === k) : 0;
  };
  let at = fromHash();
  let tw: null | { from: number; to: number; t0: number; /** Played so far, ms. */ el: number; dur: number; target: number; hist: boolean; dip: number; jumped: boolean; fast?: boolean } = null;
  let queued = 0;
  let raf = 0;
  // ?shot holds the film still for pictures of it; ?shot=open keeps the opening too
  const q = new URLSearchParams(location.search), still = q.has("shot") ? q.get("shot") || "1" : "";
  let last = 0;
  film.t = at || matchMedia("(prefers-reduced-motion: reduce)").matches || (still && still !== "open") ? CPS[at].t : OPENING;
  film.arrivedAt = performance.now();
  film.want(Math.max(0, CPS[at].k));
  h.onArrive(CPS[at], at);

  const tick = (now: number) => {
    raf = 0;
    if (!tw) return;
    const dt = Math.min(100, now - (last || now)), gone = Math.max(0, now - (last || tw.t0));
    last = now;
    if (tw.dip > 0 && !tw.jumped) {
      film.dip = Math.min(1, film.dip + dt / 320);
      const k = Math.max(0, CPS[tw.target].k);
      if (film.dip >= 1 && film.ready(k)) {
        tw.jumped = true;
        film.t = tw.from;
        tw.t0 = now;
      }
      raf = requestAnimationFrame(tick);
      return;
    }
    film.dip = Math.max(0, film.dip - dt / 420);
    // the first frames are the dearest: the opening counts only the time it was seen
    const { from, to, fast } = tw, D = tw.dur * 1000, el0 = tw.el, real = from < 0 ? Math.min(60, gone) : gone;
    const at_ = (el: number) => from + (to - from) * (from < 0 ? el / D : ease(Math.min(1, el / D)));
    // in small steps, so a slow machine doesn't stride over a blow
    for (let left = real; left > 0 && tw.el < D; left -= 4) tw.el += Math.min(left, 4) * (fast ? 1 : pace(at_(tw.el)));
    film.rate = real > 0 ? Math.min(1, (tw.el - el0) / real) : 1;
    const f = Math.min(1, tw.el / D);
    film.t = at_(f * D);
    if (f < 1 || film.dip > 0) {
      raf = requestAnimationFrame(tick);
      return;
    }
    const d = tw;
    tw = null;
    last = 0;
    film.rate = 1;
    at = d.target;
    film.t = CPS[at].t;
    film.moving = false;
    film.arrivedAt = now;
    if (!d.hist) history.pushState(null, "", CPS[at].hash ? `#${CPS[at].hash}` : location.pathname + location.search);
    h.onArrive(CPS[at], at);
    if (queued) {
      const q = queued;
      queued = 0;
      step(q);
    }
  };
  function goTo(i: number, o: { fromHistory?: boolean; fast?: boolean } = {}) {
    if (i === 0 && skip()) return;
    i = Math.max(0, Math.min(CPS.length - 1, i));
    if (!tw && i === at) return;
    const base = tw ? tw.target : at;
    const to = CPS[i].t;
    const jump = Math.abs(i - base) > 1;
    const from = jump ? Math.max(0, to - (i === 0 ? 0 : CPS[i].lead ?? LEAD)) : film.t;
    let dur = Math.abs(to - from) * (to < from ? 0.55 : 1);
    if (o.fast) dur = Math.min(dur, 0.5);
    film.want(Math.max(0, CPS[i].k));
    h.onLeave(base, i);
    tw = { from, to, fast: o.fast, el: 0, t0: performance.now(), dur: Math.max(jump && i === 0 ? 0.01 : 0.5, dur), target: i, hist: !!o.fromHistory, dip: jump ? 1 : 0, jumped: false };
    film.moving = true;
    film.rate = 1;
    last = 0;
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function step(d: number) {
    goTo((tw ? tw.target : at) + d);
  }
  const play = (from: number) => {
    film.t = from;
    tw = { from, to: 0, el: 0, t0: performance.now(), dur: -from, target: 0, hist: true, dip: 0, jumped: false };
    film.moving = true;
    last = 0;
    raf ||= requestAnimationFrame(tick);
  };
  const open = () => {
    if (film.t < 0 && !tw && !still) play(film.t);
  };
  // anything pressed during the opening brings the cut forward
  const skip = () => {
    if (!tw || film.t >= 0) return false;
    if (film.t < SKIP) play(SKIP);
    return true;
  };
  const intent = (d: number) => {
    if (film.locked || film.paused || skip()) return;
    if (!tw) return step(d);
    if (performance.now() - tw.t0 < 900 || (tw.dip && !tw.jumped)) return;
    goTo(tw.target, { fast: true });
    queued ||= d;
  };

  let lw = 0, acc = 0, used = false;
  const wheel = (e: WheelEvent) => {
    if (film.locked || film.paused) return;
    film.touchedAt = performance.now();
    // by when it happened, not when a busy page got round to it
    const now = e.timeStamp;
    if (now - lw > 240) {
      acc = 0;
      used = false;
    }
    lw = now;
    acc += e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
    if (!used && Math.abs(acc) > 28) {
      used = true;
      intent(acc > 0 ? 1 : -1);
    }
  };
  /** The sword: `angle` is the way the edge goes on the screen, or null for the way it's held. */
  const cut = (x: number, y: number, angle: number | null) => {
    if (film.locked || skip()) return;
    film.mouse.x = (x / innerWidth) * 2 - 1;
    film.mouse.y = 1 - (y / innerHeight) * 2;
    film.mouse.has = true;
    film.mouse.cut = angle;
    film.mouse.down++;
  };
  const onPage = (t: EventTarget | null) => !!(t as Element | null)?.closest?.("a, button, input, .m-plan, .f-poker, .qv");
  // the painted address is a link when pressed, and a thing to cut when dragged across
  const paint = (t: EventTarget | null) => !!(t as Element | null)?.closest?.(".m-painted");
  let slashed = -1;
  const spare = (e: MouseEvent) => {
    if (performance.now() - slashed < 500 && paint(e.target)) e.preventDefault();
  };
  let tx = 0, ty = 0, tl = false;
  const ts = (e: TouchEvent) => ((tx = e.touches[0].clientX), (ty = e.touches[0].clientY), (tl = onPage(e.target) && !paint(e.target)));
  const te = (e: TouchEvent) => {
    const { clientX: x, clientY: y } = e.changedTouches[0], dy = ty - y, dx = tx - x;
    // up and down turns the page; across, or a tap, cuts
    if (Math.abs(dy) > 40 && Math.abs(dy) > Math.abs(dx)) intent(dy > 0 ? 1 : -1);
    else if (!tl && Math.hypot(dx, dy) > 34) cut((x + tx) / 2, (y + ty) / 2, Math.atan2(dy, -dx));
    else if (!tl && !paint(e.target) && Math.hypot(dx, dy) < 12) cut(x, y, null);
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
    film.touchedAt = performance.now();
    e.preventDefault();
    intent(d);
  };
  const pop = () => goTo(fromHash(), { fromHistory: true });
  const point = (e: PointerEvent) => {
    film.mouse.x = (e.clientX / innerWidth) * 2 - 1;
    film.mouse.y = 1 - (e.clientY / innerHeight) * 2;
    film.mouse.has = true;
    film.touchedAt = performance.now();
    film.mouse.touch = e.pointerType === "touch";
  };
  // a drag cuts along itself as soon as its direction is clear, and goes on cutting; a press cuts when it's let go
  let held: null | { x: number; y: number; t: number; cut: boolean } = null;
  const down = (e: PointerEvent) => {
    point(e);
    held = e.pointerType !== "touch" && e.button === 0 && (!onPage(e.target) || paint(e.target)) ? { x: e.clientX, y: e.clientY, t: 0, cut: false } : null;
  };
  const drag = (e: PointerEvent) => {
    point(e);
    if (!held) return;
    const dx = e.clientX - held.x, dy = held.y - e.clientY, now = performance.now();
    if (Math.hypot(dx, dy) < Math.min(90, innerHeight * 0.1) || now - held.t < 430) return;
    cut(e.clientX, e.clientY, Math.atan2(dy, dx));
    held = { x: e.clientX, y: e.clientY, t: now, cut: true };
    slashed = now;
  };
  const up = (e: PointerEvent) => {
    if (held?.cut) slashed = performance.now();
    else if (held && !paint(e.target)) cut(e.clientX, e.clientY, null);
    held = null;
  };
  addEventListener("wheel", wheel, { passive: true });
  addEventListener("touchstart", ts, { passive: true });
  addEventListener("touchend", te, { passive: true });
  addEventListener("keydown", key);
  addEventListener("popstate", pop);
  addEventListener("pointermove", drag, { passive: true });
  addEventListener("pointerup", up, { passive: true });
  addEventListener("click", spare, true);
  addEventListener("pointerdown", down, { passive: true });
  return {
    open,
    goTo,
    step: intent,
    stopIndex: (k) => CPS.findIndex((c) => c.k === k),
    dispose() {
      cancelAnimationFrame(raf);
      removeEventListener("wheel", wheel);
      removeEventListener("touchstart", ts);
      removeEventListener("touchend", te);
      removeEventListener("keydown", key);
      removeEventListener("popstate", pop);
      removeEventListener("pointermove", drag);
      removeEventListener("pointerup", up);
      removeEventListener("click", spare, true);
      removeEventListener("pointerdown", down);
    },
  };
}
