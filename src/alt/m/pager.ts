/**
 * A panel never scrolls. Whatever doesn't fit is shown a page at a time, and
 * the scroll turns the pages (see journey.ts pageAt).
 *
 * A panel's body is a column of blocks (.m-pg): a photo, a paragraph, one
 * bullet, a section label. To paginate, everything is laid out in full once
 * (.is-measure), each block's height read, and the blocks packed in order
 * into pages that fit the panel's room, which is set in CSS (the .m-probe's
 * height: the most a panel may be). A block marked data-break starts a new
 * page (each Amazon summer gets its own). When a section runs onto another
 * page its label (.m-sec) comes with it, so a continued page still says what
 * it's about.
 *
 * Off-page blocks are hidden visually but stay in the document, so a screen
 * reader reads the whole panel in order.
 */

const GAP = 10;

export function paginate(panel: HTMLElement) {
  const body = panel.querySelector<HTMLElement>(".m-panel-body");
  const probe = panel.querySelector<HTMLElement>(".m-probe");
  const head = panel.querySelector<HTMLElement>(".m-panel-head");
  const steps = panel.querySelector<HTMLElement>(".m-steps");
  if (!body || !probe || !head) return;
  panel.classList.add("is-measure");
  const cs = getComputedStyle(panel);
  const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  const room = probe.offsetHeight - pad - head.offsetHeight - 14 - (steps ? 18 : 0);
  const nodes = Array.from(body.querySelectorAll<HTMLElement>(":scope > .m-pg"));
  const heights = nodes.map((n) => n.offsetHeight);
  panel.classList.remove("is-measure");

  let page = 0;
  let used = 0;
  let label: { el: HTMLElement; h: number; pages: Set<number> } | null = null;
  const pagesOf = new Map<HTMLElement, Set<number>>();
  nodes.forEach((n, i) => {
    const h = heights[i];
    const isLabel = n.classList.contains("m-sec");
    if (n.dataset.break !== undefined && used > 0) {
      page++;
      used = 0;
    }
    if (used > 0 && used + GAP + h > room) {
      page++;
      used = 0;
      // A section carried onto a new page brings its label along.
      if (!isLabel && label) {
        label.pages.add(page);
        used = label.h;
      }
    }
    if (isLabel) {
      label = { el: n, h, pages: new Set([page]) };
      pagesOf.set(n, label.pages);
    } else {
      pagesOf.set(n, new Set([page]));
    }
    used += (used > 0 ? GAP : 0) + h;
  });
  const total = page + 1;
  nodes.forEach((n) => (n.dataset.pages = Array.from(pagesOf.get(n) ?? [0]).join(",")));
  panel.dataset.pages = String(total);
  if (steps) {
    steps.hidden = total < 2;
    steps.replaceChildren(
      ...Array.from({ length: total }, () => {
        const d = document.createElement("i");
        return d;
      })
    );
  }
  panel.dataset.cur = "";
  showPage(panel, 0);
}

/** Show page `i` of a paginated panel (does nothing if it's already showing). */
export function showPage(panel: HTMLElement, i: number) {
  const cur = String(i);
  if (panel.dataset.cur === cur) return;
  panel.dataset.cur = cur;
  panel.querySelectorAll<HTMLElement>(".m-panel-body > .m-pg").forEach((n) => {
    const on = (n.dataset.pages ?? "0").split(",").includes(cur);
    n.classList.toggle("is-on", on);
  });
  panel.querySelectorAll<HTMLElement>(".m-steps > i").forEach((d, k) => d.classList.toggle("is-now", k === i));
}

/** Which page a focused element is on (for keyboard focus into a page that isn't up). */
export function pageOf(el: Element | null): number {
  const blk = el?.closest?.<HTMLElement>(".m-pg");
  if (!blk) return 0;
  return Number((blk.dataset.pages ?? "0").split(",")[0]) || 0;
}
