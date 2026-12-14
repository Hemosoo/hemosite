/**
 * Alternative K, "Spotlight": the first screen is the stage before the show.
 * The house is dark; a follow-spot strikes, finds him singing, and from then
 * on goes where the pointer goes (see spot.ts). The words are a programme,
 * printed on paper and set down on the stage: the name, one line, a running
 * order of where he's been, and the links.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { INTRO, AMAZON, EARLIER } from "../../content/copy";
import { PERSON } from "../../content/profile";
import { startSpot, type Spot, type StageLayout } from "./spot";

export const STAGE_PHOTO = `${import.meta.env.BASE_URL}about/acapella.jpg`;
/** The photograph's size, and where he is in it. */
const NATURAL: [number, number] = [1000, 668];
const HIM = { x: 540, y: 285, r: 178 };

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The running order: only what the résumé says. */
const ORDER = [
  { what: "Computer science", where: "Penn", when: "" },
  { what: "Master's in CIS", where: "Penn", when: "" },
  { what: AMAZON.role, where: AMAZON.employer, when: "2024–26" },
  { what: EARLIER.role, where: EARLIER.employer, when: "2022–23" },
];

export default function HeroK({ entered }: { entered: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const bill = useRef<HTMLElement>(null);
  const spot = useRef<Spot | null>(null);
  const layout = useRef<StageLayout>({ rect: [0, 0, 1, 1], him: { x: 0, y: 0, r: 100 }, natural: NATURAL }).current;
  const [gl, setGl] = useState(true);
  const fallback = useRef<HTMLImageElement>(null);

  // Where the photograph sits: covering the stage, kept on him, and moved
  // right on a narrower screen so the programme doesn't stand on him.
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const place = () => {
      const W = el.clientWidth;
      const H = el.clientHeight;
      const [iw, ih] = NATURAL;
      const s = Math.max(W / iw, H / ih);
      const dw = iw * s;
      const dh = ih * s;
      const fx = W < 640 ? 0.5 : W < 1024 ? 0.66 : 0.6;
      const fy = W < 640 ? 0.42 : 0.45;
      const x0 = Math.min(0, Math.max(W - dw, fx * W - HIM.x * s));
      const y0 = Math.min(0, Math.max(H - dh, fy * H - HIM.y * s));
      layout.rect = [x0, y0, x0 + dw, y0 + dh];
      layout.him = { x: x0 + HIM.x * s, y: y0 + HIM.y * s, r: Math.max(110, HIM.r * s) };
      const f = fallback.current;
      if (f) {
        f.style.left = `${x0}px`;
        f.style.top = `${y0}px`;
        f.style.width = `${dw}px`;
        f.style.height = `${dh}px`;
        const h = layout.him;
        el.style.setProperty("--hx", `${h.x}px`);
        el.style.setProperty("--hy", `${h.y}px`);
        el.style.setProperty("--hr", `${h.r}px`);
      }
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    return () => ro.disconnect();
  }, [layout, gl]);

  // The programme catches the light when the spot passes over it.
  const onMove = useRef((x: number, y: number, r: number) => {
    const b = bill.current;
    const s = stage.current;
    if (!b || !s) return;
    const br = b.getBoundingClientRect();
    const sr = s.getBoundingClientRect();
    const cx = br.left + br.width / 2 - sr.left;
    const cy = br.top + br.height / 2 - sr.top;
    const d = Math.hypot(cx - x, cy - y) - Math.max(br.width, br.height) * 0.45;
    const lit = Math.max(0, Math.min(1, 1 - d / (r * 1.1)));
    b.style.setProperty("--lit", lit.toFixed(3));
  }).current;

  useEffect(() => {
    const c = canvas.current;
    const s = stage.current;
    if (!c || !s) return;
    const sp = startSpot(c, s, STAGE_PHOTO, layout, { still: still(), onMove });
    if (!sp) {
      setGl(false);
      return;
    }
    spot.current = sp;
    return () => {
      sp.dispose();
      spot.current = null;
    };
  }, [layout, onMove]);

  useEffect(() => {
    if (entered) spot.current?.strike();
  }, [entered]);

  // The house lights come up as the page moves on.
  useEffect(() => {
    const on = () => {
      const v = Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * 0.9)));
      spot.current?.house(v * 0.55);
    };
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header className={`k-hero${entered ? " is-in" : ""}`}>
      <div ref={stage} className={`k-stage${gl ? "" : " is-flat"}`}>
        {gl ? (
          <canvas ref={canvas} className="k-gl" aria-hidden />
        ) : (
          <div className="k-flat" aria-hidden>
            <img ref={fallback} src={STAGE_PHOTO} alt="" />
          </div>
        )}
        <span className="k-vignette" aria-hidden />

        <nav className="k-nav" aria-label="Sections">
          <a className="k-mark" href="#top">
            Hemosoo Woo
          </a>
          <span className="k-nav-links">
            <a href="#about">About</a>
            <a href="#work">Work</a>
            <a href="#projects">Projects</a>
            <a href="#contact">Contact</a>
          </span>
          <a className="k-btn" href={`mailto:${PERSON.email}`}>
            Email me
          </a>
        </nav>
      </div>

      <article ref={bill} className="k-bill" aria-labelledby="k-name">
        <h1 id="k-name" className="k-name">
          Hemosoo Woo
        </h1>
        <p className="k-role">{INTRO}</p>
        <p className="k-orn" aria-hidden>
          <span>♠</span>
        </p>
        <ol className="k-order">
          {ORDER.map((o) => (
            <li key={o.what}>
              <span className="k-what">{o.what}</span>
              <span className="k-dots" aria-hidden />
              <span className="k-where">
                {o.where}
                {o.when && <span className="k-when">{o.when}</span>}
              </span>
            </li>
          ))}
        </ol>
        <p className="k-links">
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
      </article>
    </header>
  );
}
