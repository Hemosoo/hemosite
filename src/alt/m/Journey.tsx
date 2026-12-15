/**
 * The journey: one long section with a window-sized stage pinned in it. The
 * 3D scene (loaded on demand) runs the chase; over it sit the letterbox bars,
 * the impact frames, the checkpoint panels and the index.
 *
 * Every panel is always in the document, in order, so it reads as a page to
 * a screen reader and can be reached from the keyboard: focusing something in
 * a panel that isn't up scrolls the journey to it. Without WebGL, or with
 * reduced motion, the section is simply the panels, one after another.
 */
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { CHECKPOINTS, holdAt, jr, loadJourney, TOTAL_WEIGHT } from "./journey";
import { paint } from "./paint";
import Panel from "./Panels";
import { reducedMotion, theme, webglOK } from "../g/store";

const JourneyScene = lazy(loadJourney);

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

  /** Scroll so checkpoint k is up, its panel showing. */
  const go = (k: number) => {
    const el = section.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const top = r.top + window.scrollY;
    const run = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + holdAt(k) * run, behavior: reducedMotion() ? "auto" : "smooth" });
  };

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
      const k = CHECKPOINTS.findIndex((c) => `#${c.id}` === a.getAttribute("href"));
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
      onFocusHidden={(el) => {
        if (scene && Number(el.style.opacity || 0) < 0.5) go(k);
      }}
    />
  ));

  if (!scene) {
    return (
      <main className="m-journey is-still" aria-label="Checkpoints">
        <div className="m-still-list">{panels}</div>
      </main>
    );
  }

  return (
    <main ref={section} className="m-journey" style={{ ["--n" as string]: TOTAL_WEIGHT }} aria-label="Checkpoints">
      <div className="m-stage">
        <div className="m-canvas" aria-hidden>
          {near && (
            <Suspense fallback={null}>
              <JourneyScene theme={theme()} />
            </Suspense>
          )}
        </div>
        <div className="m-bar is-top" ref={(el) => void (jr.bars[0] = el)} aria-hidden />
        <div className="m-bar is-bot" ref={(el) => void (jr.bars[1] = el)} aria-hidden />
        <div className="m-invert" ref={(el) => void (jr.invert = el)} aria-hidden />
        <div className="m-flash" ref={(el) => void (jr.flash = el)} aria-hidden />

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
