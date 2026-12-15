import { CHECKPOINTS, INTRO, jr, N, pageAt, panelOpacity, where } from "./journey";
import { showPage } from "./pager";

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/**
 * The overlays a given scroll position implies, without the scene: the
 * opening's card overlay, the panels (and which page each shows) and the
 * index. The scene calls the same thing with its smoothed clock.
 */
export function paint(p: number) {
  const w = where(p);
  if (jr.intro) {
    const o = 1 - smooth(p / (INTRO * 0.45));
    jr.intro.style.opacity = o.toFixed(3);
    jr.intro.style.visibility = o > 0.01 ? "visible" : "hidden";
    jr.intro.style.transform = `translateY(${((1 - o) * -14).toFixed(1)}px)`;
  }
  jr.panels.forEach((el, k) => {
    if (!el) return;
    const o = panelOpacity(k, p);
    el.style.opacity = o.toFixed(3);
    el.style.setProperty("--o", o.toFixed(3));
    el.style.pointerEvents = o > 0.5 ? "auto" : "none";
    el.classList.toggle("is-up", o > 0.5);
    const n = Number(el.dataset.pages || 1);
    if (n > 1) showPage(el, pageAt(k, p, n));
  });
  const cur = Math.max(0, w.i);
  jr.dots.forEach((el, k) => {
    if (!el) return;
    el.classList.toggle("is-now", k === cur && w.i >= 0);
    el.classList.toggle("is-past", k < cur);
    if (k === cur && w.i >= 0) el.setAttribute("aria-current", "step");
    else el.removeAttribute("aria-current");
  });
  if (jr.rail) {
    jr.rail.style.setProperty("--prog", p.toFixed(4));
    jr.rail.style.opacity = String(Math.min(1, Math.max(0, (p - INTRO * 0.4) / (INTRO * 0.5))));
    const now = jr.rail.querySelector<HTMLElement>(".m-rail-now");
    if (now) now.textContent = w.i >= 0 ? `${String(cur + 1).padStart(2, "0")} / ${String(N).padStart(2, "0")} · ${CHECKPOINTS[cur].label}` : "";
  }
}
