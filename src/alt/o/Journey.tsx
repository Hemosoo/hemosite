/**
 * The poker journey: one long section with a window-sized stage pinned in
 * it. The 3D scene (loaded on demand) flies the plane; over it sit the
 * checkpoint panels, the set pieces' captions and the index.
 *
 * Every panel is always in the document, in order, so it reads as a page to
 * a screen reader and can be reached from the keyboard: focusing something in
 * a panel that isn't up scrolls the journey to it. Without WebGL, or with
 * reduced motion, the section is simply the panels, one after another.
 */
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { CHECKPOINTS, holdAt, jr, loadJourney, TOTAL } from "./journey";
import { measure, overflowReport, pageOfBlock, qOfPage } from "./pages";
import { paint } from "./paint";
import Panel from "./Panels";
import { reducedMotion, theme, webglOK } from "../g/store";
import { AMAZON, EARLIER } from "../../content/copy";

const JourneyScene = lazy(loadJourney);

/**
 * Small labels the scene pins to things in the film: the three chips that
 * leave the Amazon tower (their years), and the hand over the AtaxiaV card.
 */
// The chips leave the tower oldest first, left to right.
const CAPTIONS = [...AMAZON.work.slice().reverse().map((w) => `${w.year} · ${w.name}`), EARLIER.work.name];

export default function Journey({ onPoker }: { onPoker: () => void }) {
  const [scene] = useState(webglOK);
  const [near, setNear] = useState(false);
  const [copied, setCopied] = useState(false);
  const section = useRef<HTMLElement>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText("hemosoow@gmail.com");
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* the address is selectable text */
    }
  };

  /** Scroll so checkpoint k is up, its panel showing (at reading position q). */
  const go = (k: number, q?: number, instant = false) => {
    const el = section.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const top = r.top + window.scrollY;
    const run = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + holdAt(k, q) * run, behavior: instant || reducedMotion() ? "auto" : "smooth" });
  };

  // Deal every panel's blocks into pages that fit, now and whenever the window changes.
  useEffect(() => {
    if (!scene) return;
    const all = () => jr.panels.forEach((el) => el && measure(el));
    all();
    let t = 0;
    const later = () => {
      clearTimeout(t);
      t = window.setTimeout(all, 120);
    };
    window.addEventListener("resize", later);
    document.fonts?.ready.then(all);
    // Photos change block heights as they arrive.
    document.querySelectorAll<HTMLImageElement>(".o-panel img").forEach((img) => img.complete || img.addEventListener("load", later, { once: true }));
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__oOverflow = () => overflowReport(jr.panels);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", later);
    };
  }, [scene]);

  // The world keeps living only while it's on screen and the tab is visible.
  useEffect(() => {
    const el = section.current;
    if (!scene || !el) return;
    let seen = false;
    const set = () => {
      const live = seen && !document.hidden && !reducedMotion();
      if (live !== jr.live) {
        jr.live = live;
        jr.onLive?.();
      }
    };
    const io = new IntersectionObserver((es) => {
      seen = es.some((e) => e.isIntersecting);
      set();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", set);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", set);
      jr.live = false;
    };
  }, [scene]);

  useEffect(() => {
    const el = section.current;
    if (!scene || !el) return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setNear(true), { rootMargin: "100% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [scene]);

  // Scroll progress; and, until the scene is up, the panels from it directly.
  useEffect(() => {
    const el = section.current;
    if (!scene || !el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      const run = el.offsetHeight - window.innerHeight;
      jr.p = Math.min(1, Math.max(0, -r.top / Math.max(1, run)));
      if (jr.wake) jr.wake();
      else paint(jr.p);
      // Past the first screen, the idle loop may need to start.
      jr.onLive?.();
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [scene]);

  // Links into the page (the nav's #about, #work, #projects, #contact) go to their checkpoint.
  useEffect(() => {
    if (!scene) return;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href^='#']");
      if (!a) return;
      const href = a.getAttribute("href");
      const k = CHECKPOINTS.findIndex((c) => `#${c.id}` === href || c.alias?.some((x) => `#${x}` === href));
      if (k < 0) return;
      e.preventDefault();
      go(k);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  });

  const panels = CHECKPOINTS.map((c, k) => (
    <Panel
      key={c.id}
      k={k}
      onPoker={onPoker}
      copy={copy}
      copied={copied}
      setRef={(el) => {
        jr.panels[k] = el;
      }}
      onFocusIn={(panel, target) => {
        if (!scene) return;
        // Focus on something not on show: go to its checkpoint, and its page.
        const blk = target.closest<HTMLElement>(".o-blk");
        const hidden = Number(panel.style.opacity || 0) < 0.5 || blk?.classList.contains("is-off");
        if (!hidden) return;
        go(k, blk ? qOfPage(panel, pageOfBlock(panel, blk)) : undefined, true);
      }}
    />
  ));

  if (!scene) {
    return (
      <main className="m-journey o-journey is-still" aria-label="Checkpoints">
        <div className="m-still-list">{panels}</div>
      </main>
    );
  }

  return (
    <main ref={section} className="m-journey o-journey" style={{ ["--n" as string]: TOTAL }} aria-label="Checkpoints">
      <div className="m-stage">
        <div className="m-canvas" aria-hidden>
          {near && (
            <Suspense fallback={null}>
              <JourneyScene theme={theme()} />
            </Suspense>
          )}
        </div>
        <div className="o-captions" aria-hidden>
          {CAPTIONS.map((c, i) => (
            <div className="o-caption" key={i} ref={(el) => void (jr.captions[i] = el)}>
              <i />
              <span>{c}</span>
            </div>
          ))}
        </div>

        <nav className="m-rail" aria-label="Checkpoints" ref={(el) => void (jr.rail = el)}>
          <ol>
            {CHECKPOINTS.map((c, k) => (
              <li key={c.id}>
                <button type="button" ref={(el) => void (jr.dots[k] = el)} onClick={() => go(k)}>
                  <span className="m-rail-n">{String(k + 1).padStart(2, "0")}</span>
                  <span className="m-rail-l">{c.label}</span>
                </button>
              </li>
            ))}
          </ol>
          <span className="m-rail-now" aria-hidden />
        </nav>

        <div className="m-panels">{panels}</div>
      </div>
    </main>
  );
}
