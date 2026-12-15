import { CHECKPOINTS, holdProgress, jr, N, panelOpacity, where } from "./journey";

/** On phones the Amazon cards are a swiped row: the scroll pages it along, once per card. */
let paged = -1;

/**
 * The overlays a given scroll position implies, without the scene: panels
 * and the index. The scene calls the same thing with its smoothed clock.
 */
export function paint(p: number) {
  const w = where(p);
  jr.panels.forEach((el, k) => {
    if (!el) return;
    const o = panelOpacity(k, p);
    el.style.opacity = o.toFixed(3);
    el.style.setProperty("--o", o.toFixed(3));
    el.style.pointerEvents = o > 0.5 ? "auto" : "none";
    el.classList.toggle("is-up", o > 0.5);
    if (CHECKPOINTS[k].id === "work") {
      const seq = holdProgress(k, p);
      el.style.setProperty("--seq", seq.toFixed(3));
      const row = el.querySelector<HTMLElement>(".m-amz");
      if (row && row.scrollWidth > row.clientWidth + 4 && o > 0.5) {
        const idx = Math.min(2, Math.floor(seq * 3.4));
        if (idx !== paged) {
          paged = idx;
          const card = row.children[idx] as HTMLElement | undefined;
          if (card) row.scrollTo({ left: card.offsetLeft - row.offsetLeft, behavior: "smooth" });
        }
      } else if (o <= 0.5) paged = -1;
    }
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
    jr.rail.style.opacity = String(Math.min(1, p / 0.03));
    const now = jr.rail.querySelector<HTMLElement>(".m-rail-now");
    if (now) now.textContent = w.i >= 0 ? `${String(cur + 1).padStart(2, "0")} / ${String(N).padStart(2, "0")} · ${CHECKPOINTS[cur].label}` : "";
  }
}
