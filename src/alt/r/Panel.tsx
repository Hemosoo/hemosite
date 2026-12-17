/**
 * One stop's panel. It never scrolls: its blocks are measured at the panel's
 * real width and grouped into pages that each fit its height, and the hold
 * of the stop pages through them, one checkpoint per page (nav.ts). Blocks
 * named in def.breaks always start a page (Amazon's summers). The scene shows the
 * current page (pj.pageEls) and the counter (pj.pageNums).
 *
 * Pages that aren't showing are hidden from focus and from screen readers;
 * the index jumps from stop to stop, and reduced motion gets the whole text
 * as a plain page.
 */
import { useLayoutEffect, useRef, useState } from "react";
import type { PanelDef } from "./content";
import { N, pj, STOPS } from "./script";

const pad = (n: number) => String(n).padStart(2, "0");

export default function Panel({ k, def }: { k: number; def: PanelDef }) {
  const box = useRef<HTMLElement>(null);
  const head = useRef<HTMLElement>(null);
  const measure = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<number[][]>(() => [def.blocks.map((_, i) => i)]);
  const count = def.blocks.length;

  useLayoutEffect(() => {
    const el = box.current;
    const m = measure.current;
    const h = head.current;
    if (!el || !m || !h) return;
    const run = () => {
      const cs = getComputedStyle(el);
      const max = parseFloat(cs.maxHeight) || window.innerHeight * 0.45;
      const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
      const room = Math.max(80, max - padY - h.offsetHeight - 26);
      const gap = 12;
      const kids = Array.from(m.children) as HTMLElement[];
      const groups: number[][] = [];
      let cur: number[] = [];
      let used = 0;
      const breaks = def.breaks ?? {};
      kids.forEach((kid, i) => {
        const hh = kid.offsetHeight + (cur.length ? gap : 0);
        if (cur.length && (used + hh > room || i in breaks)) {
          groups.push(cur);
          cur = [];
          used = 0;
        }
        cur.push(i);
        used += kid.offsetHeight + (cur.length > 1 ? gap : 0);
      });
      if (cur.length) groups.push(cur);
      pj.pages[k] = groups.length;
      pj.pageBlocks[k] = groups;
      pj.onPages?.();
      setPages((old) => (JSON.stringify(old) === JSON.stringify(groups) ? old : groups));
      pj.wake?.();
    };
    run();
    const ro = new ResizeObserver(run);
    ro.observe(el);
    document.fonts?.ready.then(run);
    // Photos change a block's height once they load.
    m.querySelectorAll("img").forEach((img) => img.addEventListener("load", run, { once: true }));
    return () => ro.disconnect();
    // def.breaks is fixed per stop; the count stands in for it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k, count]);

  return (
    <article
      ref={(el) => {
        box.current = el;
        pj.panels[k] = el;
      }}
      id={STOPS[k].id}
      className={`p-panel is-${STOPS[k].id}`}
      aria-labelledby={`h-${STOPS[k].id}`}
    >
      <div className="p-panel-inner">
        <header ref={head} className="p-panel-head">
          <p className="p-index">
            {pad(k + 1)} <span>/ {pad(N)}</span>
            <span className="p-pagenum" ref={(el) => void (pj.pageNums[k] = el)} />
          </p>
          <h2 id={`h-${STOPS[k].id}`} tabIndex={-1}>
            {def.title}
          </h2>
          {def.when && <p className="p-when">{def.when}</p>}
        </header>
        <div className="p-measure" ref={measure} aria-hidden inert>
          {def.blocks.map((b, i) => (
            <div className="p-block" key={i}>
              {b}
            </div>
          ))}
        </div>
        <div className="p-pages">
          {pages.map((g, pi) => (
            <div
              className="p-page"
              key={pi}
              ref={(el) => void (pj.pageEls[k][pi] = el)}
              style={{ opacity: pi === 0 ? 1 : 0, visibility: pi === 0 ? "visible" : "hidden" }}
            >
              {g.map((i) => (
                <div className="p-block" key={i}>
                  {def.blocks[i]}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}
