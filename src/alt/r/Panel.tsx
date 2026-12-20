/**
 * One stop's panel. It never scrolls and never pages: everything is on one
 * screen. When the screen is short it steps down through fit levels, each
 * dropping secondary lines (tools, captions, the last of a summer's points, a
 * smaller photo…) until the whole panel fits; it never invents or trims a
 * sentence. Amazon's three summers sit in the same place, the panel as tall
 * as the tallest, and the scene cross-fades them (pj.yearEls) as the year
 * rolls over between its checkpoints.
 */
import { useLayoutEffect, useRef } from "react";
import type { PanelDef } from "./content";
import { N, pj, STOPS } from "./script";

const pad = (n: number) => String(n).padStart(2, "0");
/** How many fit levels there are (see p.css: .f1 … .f7). */
const LEVELS = 7;

export default function Panel({ k, def }: { k: number; def: PanelDef }) {
  const box = useRef<HTMLElement>(null);
  // Amazon's summers, or any stop's pages (each project): one at a time, in the same place.
  const pages = def.years?.map((y) => ({ key: y.year, blocks: y.blocks })) ?? def.pages;
  const count = def.blocks.length + (pages?.length ?? 0);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const run = () => {
      // From roomiest to tightest; stop at the first that fits.
      for (let f = 0; f <= LEVELS; f++) {
        for (let i = 1; i <= LEVELS; i++) el.classList.toggle(`f${i}`, i <= f);
        if (el.scrollHeight <= el.clientHeight + 1) break;
      }
    };
    run();
    const ro = new ResizeObserver(run);
    ro.observe(el);
    window.addEventListener("resize", run);
    document.fonts?.ready.then(run);
    // Photos change a block's height once they load.
    el.querySelectorAll("img").forEach((img) => img.addEventListener("load", run, { once: true }));
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", run);
    };
  }, [k, count]);

  return (
    <article
      ref={(el) => {
        box.current = el;
        pj.panels[k] = el;
      }}
      id={STOPS[k].id}
      className={`p-panel is-${STOPS[k].id}`}
      data-kind={STOPS[k].kind}
      // Each chapter lends the panel its own light: the stop's two sword colours.
      style={{ ["--c" as string]: STOPS[k].sword[0], ["--c2" as string]: STOPS[k].sword[1] }}
      aria-labelledby={`h-${STOPS[k].id}`}
    >
      <div className="p-panel-inner">
        <header className="p-panel-head">
          <p className="p-index">
            {pad(k + 1)} <span>/ {pad(N)}</span>
          </p>
          <h2 id={`h-${STOPS[k].id}`} tabIndex={-1}>
            {def.title}
          </h2>
          {def.when && <p className="p-when">{def.when}</p>}
        </header>
        {pages ? (
          <div className="p-years">
            {pages.map((y, i) => (
              <section
                className="p-yr"
                key={y.key}
                aria-label={y.key}
                ref={(el) => {
                  if (def.years) pj.yearEls[i] = el;
                  else (pj.pageEls[k] ??= [])[i] = el;
                }}
                style={{ opacity: i === 0 ? 1 : 0, visibility: i === 0 ? "visible" : "hidden" }}
              >
                {y.blocks.map((b, j) => (
                  <div className="p-block" key={j}>
                    {b}
                  </div>
                ))}
              </section>
            ))}
          </div>
        ) : (
          def.blocks.map((b, i) => (
            <div className="p-block" key={i}>
              {b}
            </div>
          ))
        )}
      </div>
    </article>
  );
}
