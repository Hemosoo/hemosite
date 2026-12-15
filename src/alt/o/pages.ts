/**
 * Dealing a panel's blocks into pages that fit, and showing one page.
 *
 * A panel's height is capped (by CSS, per screen size) and it never scrolls.
 * measure() lays every block out, finds how much room the body has under the
 * header, and deals the blocks into pages in order, starting a new page when
 * the next block wouldn't fit or starts a new group. show() picks the page
 * for a reading position: the groups share the reading equally, and a
 * group's pages share its part. Off-page blocks are visually hidden, not
 * removed, so assistive tech still reads every word.
 */

export interface Pages {
  /** Page index per block. */
  of: number[];
  /** Per group: its first page and how many pages it has. */
  groups: { first: number; count: number }[];
  n: number;
  /** The page on show. */
  now: number;
}

const store = new WeakMap<HTMLElement, Pages>();

const blocks = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLElement>(".o-blk"));

export function measure(el: HTMLElement) {
  el.classList.add("is-measuring");
  const cs = getComputedStyle(el);
  // The cap is set while measuring too (the measuring class lifts only the clipping).
  const cap = parseFloat(cs.maxHeight) || window.innerHeight * 0.6;
  const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  const head = el.querySelector<HTMLElement>(".m-panel-head")?.getBoundingClientRect().height ?? 0;
  const pager = 14;
  const room = cap - pad - head - pager - 6;
  const bs = blocks(el);
  const of: number[] = [];
  const groups: { first: number; count: number }[] = [];
  let page = -1;
  let used = Infinity;
  let group = -1;
  bs.forEach((b) => {
    const g = Number(b.dataset.group || 0);
    const h = b.getBoundingClientRect().height + parseFloat(getComputedStyle(b).marginTop || "0");
    if (g !== group || used + h > room) {
      page++;
      used = 0;
      if (g !== group) {
        groups[g] = { first: page, count: 0 };
        group = g;
      }
      groups[g].count++;
    }
    used += h;
    of.push(page);
  });
  el.classList.remove("is-measuring");
  const prev = store.get(el);
  const pages: Pages = { of, groups: groups.filter(Boolean), n: page + 1, now: -1 };
  store.set(el, pages);
  show(el, prev ? Math.min(prev.now, pages.n - 1) : 0, true);
  return pages;
}

/** Which page a reading position (0..1) falls on. */
export function pageAt(el: HTMLElement, q: number) {
  const P = store.get(el);
  if (!P) return 0;
  const G = P.groups.length;
  const g = Math.min(G - 1, Math.floor(q * G));
  const local = q * G - g;
  const { first, count } = P.groups[g];
  return first + Math.min(count - 1, Math.floor(local * count));
}

/** The reading position at the middle of a page: where to scroll to show it. */
export function qOfPage(el: HTMLElement, page: number) {
  const P = store.get(el);
  if (!P) return 0;
  const G = P.groups.length;
  const g = P.groups.findIndex((x) => page >= x.first && page < x.first + x.count);
  const { first, count } = P.groups[Math.max(0, g)];
  return (Math.max(0, g) + (page - first + 0.5) / count) / G;
}

export const pageOfBlock = (el: HTMLElement, block: HTMLElement) => {
  const P = store.get(el);
  const i = blocks(el).indexOf(block);
  return P && i >= 0 ? P.of[i] : 0;
};

export function show(el: HTMLElement, page: number, force = false) {
  const P = store.get(el);
  if (!P || (!force && P.now === page)) return;
  const turned = P.now >= 0 && P.now !== page;
  P.now = page;
  blocks(el).forEach((b, i) => b.classList.toggle("is-off", P.of[i] !== page));
  const pager = el.querySelector<HTMLElement>(".o-pager");
  if (pager) {
    if (pager.childElementCount !== (P.n > 1 ? P.n : 0)) {
      pager.innerHTML = P.n > 1 ? "<i></i>".repeat(P.n) : "";
    }
    Array.from(pager.children).forEach((d, i) => d.classList.toggle("is-on", i === page));
  }
  if (turned) {
    el.classList.remove("is-turn");
    void el.offsetWidth;
    el.classList.add("is-turn");
  }
}

/** Every panel's every page fits: no panel scrolls (used by the checks). */
export function overflowReport(panels: (HTMLElement | null)[]) {
  const bad: string[] = [];
  panels.forEach((el) => {
    if (!el) return;
    const P = store.get(el);
    const n = P?.n ?? 1;
    const was = P?.now ?? 0;
    for (let p = 0; p < n; p++) {
      show(el, p, true);
      if (el.scrollHeight > el.clientHeight + 1) bad.push(`${el.id} page ${p + 1}/${n}: ${el.scrollHeight} > ${el.clientHeight}`);
    }
    show(el, was, true);
  });
  return bad;
}
