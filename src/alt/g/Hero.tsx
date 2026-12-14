/**
 * The hero: the name, as wide as the window, with the portrait standing in
 * front of it, head over the bottom of the letters. Under the pointer the
 * page peels back to the stage (see trail.ts).
 *
 * The name is fitted to the window's width by measuring it, and the portrait
 * is sized so the top of his head lands a little over halfway down the
 * letters, at any window shape.
 */
import { useEffect, useLayoutEffect, useRef } from "react";
import { INTRO } from "../../content/copy";
import { PERSON } from "../../content/profile";
import { startTrail } from "./trail";
import { reducedMotion, theme } from "./store";

const asset = (p: string) => `${import.meta.env.BASE_URL}${p}`;
export const PORTRAIT_CUT = asset("g/portrait-cut.webp");
export const STAGE = asset("g/stage.jpg");

/** Where the top of the head is in the cut-out, as a fraction of its height. */
const HEAD_TOP = 0.25;
/** How far down the letters the head starts. */
const OVERLAP = 0.56;

const LINES = ["HEMO", "SOO"];

export default function Hero({ entered }: { entered: boolean }) {
  const hero = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const name = useRef<HTMLHeadingElement>(null);
  const figure = useRef<HTMLDivElement>(null);
  const trail = useRef<HTMLCanvasElement>(null);

  // Fit the name, then size the portrait under it.
  useLayoutEffect(() => {
    const h = stage.current;
    const n = name.current;
    const f = figure.current;
    if (!h || !n || !f) return;
    const fit = () => {
      const stacked = window.innerWidth < 640;
      hero.current!.dataset.stacked = stacked ? "1" : "";
      n.style.fontSize = "100px";
      const lines = Array.from(n.querySelectorAll<HTMLElement>(".g-name-line"));
      const widths = lines.map((l) => l.scrollWidth);
      const widest = Math.max(1, stacked ? Math.max(...widths) : widths.reduce((a, b) => a + b, 0));
      const room = h.clientWidth - (stacked ? 32 : 48);
      const size = Math.floor((100 * room) / widest);
      n.style.fontSize = `${size}px`;
      const hr = h.getBoundingClientRect();
      const lr = lines[lines.length - 1].getBoundingClientRect();
      // The caps sit in the lower ~72% of the line box; aim into them.
      const capTop = lr.top + lr.height * 0.14 - hr.top;
      const capH = lr.height * 0.72;
      const headAt = capTop + capH * OVERLAP;
      const height = (h.clientHeight - headAt) / (1 - HEAD_TOP);
      f.style.height = `${Math.round(height)}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(h);
    document.fonts?.ready.then(fit);
    return () => ro.disconnect();
  }, []);

  // The trail, once the page has arrived.
  useEffect(() => {
    if (!entered || reducedMotion()) return;
    const c = trail.current;
    const h = hero.current;
    const f = figure.current;
    if (!c || !h || !f) return;
    const fill: [number, number, number] =
      theme() === "dark" ? [8, 8, 8] : [10, 10, 10];
    const t = startTrail(c, h, f, STAGE, fill);
    let timer = 0;
    // Without a pointer there's nothing to follow: draw one stroke to show it's there.
    if (window.matchMedia("(hover: none)").matches)
      timer = window.setTimeout(() => t.sweep(), 1500);
    return () => {
      clearTimeout(timer);
      t.dispose();
    };
  }, [entered]);

  const starts = LINES.map((_, i) => LINES.slice(0, i).join("").length);
  return (
    <header ref={hero} className={`g-hero${entered ? " is-in" : ""}`}>
      <div ref={stage} className="g-stage">
        <nav className="g-nav" aria-label="Sections">
          <a className="g-mark" href="#top">
            Hemosoo Woo
          </a>
          <span className="g-nav-links">
            <a href="#about">About</a>
            <a href="#work">Work</a>
            <a href="#projects">Projects</a>
            <a href="#contact">Contact</a>
          </span>
          <a className="g-btn" href={`mailto:${PERSON.email}`}>
            Email me
          </a>
        </nav>

        <h1 ref={name} className="g-name" aria-label={PERSON.name}>
          {LINES.map((line, li) => (
            <span className="g-name-line" aria-hidden key={line}>
              {line.split("").map((ch, ci) => (
                <span
                  className="g-ch"
                  key={ci}
                  style={{
                    transitionDelay: `${80 + (starts[li] + ci) * 45}ms`,
                  }}
                >
                  <span>{ch}</span>
                </span>
              ))}
            </span>
          ))}
        </h1>

        <div ref={figure} className="g-figure">
          <img
            src={PORTRAIT_CUT}
            alt=""
            width={750}
            height={1000}
            decoding="async"
            fetchPriority="high"
          />
        </div>

        <canvas ref={trail} className="g-trail" aria-hidden />
      </div>

      <div className="g-hero-foot">
        <p className="g-intro">{INTRO}</p>
        <p className="g-hero-links">
          <a href={PERSON.links.resume} target="_blank" rel="noreferrer">
            Résumé
          </a>
          <a href={PERSON.links.github} target="_blank" rel="noreferrer">
            GitHub
          </a>
          <a href={PERSON.links.linkedin} target="_blank" rel="noreferrer">
            LinkedIn
          </a>
        </p>
      </div>
    </header>
  );
}
