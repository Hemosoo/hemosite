/**
 * Alternative P: the sword journey, shot as a realistic film.
 *
 * A blade-drawing loading screen cuts open onto a single trading card in the
 * dark. A modelled katana sets off from it, low over wet ground through mist,
 * past seven stops: Penn, Amazon, Voice of Calling, A cappella, Basketball,
 * Poker and Contact. At each it slashes through a set piece, which parts
 * along the blade; a title card lands and the panel pages through the real
 * copy. At Contact the sword plants itself in the ground.
 *
 * Without WebGL, or with reduced motion, it is a still page: the card, then
 * every stop's words in order.
 */
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import Loader from "./Loader";
import Hud from "./Hud";
import Panel from "./Panel";
import { panels } from "./content";
import { INTRO as OPENING_LINE } from "../../content/copy";
import { holdAt, loadScene, pj, STOPS, TOTAL_WEIGHT } from "./script";
import { speedLinesURL } from "./lines";
import { webglOK } from "../g/store";
import { PERSON, photo } from "../../content/profile";

const PokerTable = lazy(() => import("../../components/PokerTable"));
const PScene = lazy(loadScene);

const decode = (src: string) => () => {
  const i = new Image();
  i.src = src;
  return i.decode();
};

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function PApp() {
  const [scene] = useState(webglOK);
  const [loading, setLoading] = useState(true);
  const [entered, setEntered] = useState(false);
  const [poker, setPoker] = useState(false);
  const [copied, setCopied] = useState(false);
  const section = useRef<HTMLElement>(null);

  const tasks = useMemo(
    () => [
      () => document.fonts?.ready ?? Promise.resolve(),
      // The titles are traced from this face, so it must be here before the scene is built.
      () => document.fonts?.load('900 expanded 120px "Archivo Variable"') ?? Promise.resolve(),
      decode(photo("portrait")),
      () => (scene ? loadScene() : Promise.resolve()),
    ],
    [scene]
  );

  useEffect(() => {
    document.documentElement.style.overflow = poker || loading ? "hidden" : "";
  }, [poker, loading]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(PERSON.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* the address is selectable text */
    }
  };
  const defs = panels(() => setPoker(true), copy, copied);

  /** Scroll so stop k is up, its panel on its first page. */
  const go = (k: number) => {
    const el = section.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const run = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + holdAt(k) * run, behavior: reduced() ? "auto" : "smooth" });
  };

  // Scroll progress through the journey.
  useEffect(() => {
    const el = section.current;
    if (!scene || !el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      const run = el.offsetHeight - window.innerHeight;
      pj.p = Math.min(1, Math.max(0, -r.top / Math.max(1, run)));
      pj.wake?.();
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [scene]);

  // In-page links (#work, #contact…) go to their stop.
  useEffect(() => {
    if (!scene) return;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href^='#']");
      if (!a) return;
      const k = STOPS.findIndex((s) => `#${s.id}` === a.getAttribute("href"));
      if (k < 0) return;
      e.preventDefault();
      go(k);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  });

  const pokerLayer = (
    <div className="p-poker">
      {poker && (
        <Suspense fallback={null}>
          <PokerTable onClose={() => setPoker(false)} />
        </Suspense>
      )}
    </div>
  );

  if (!scene) {
    // The still page.
    return (
      <div className="p-site is-still" id="top">
        <header className="p-still-top">
          <span className="p-who">
            <img src={photo("portrait")} alt="" />
            <span>{PERSON.name}</span>
          </span>
          <a href={`mailto:${PERSON.email}`}>Email</a>
        </header>
        <section className="p-still-card">
          <div className="p-dom-card">
            <img src={photo("portrait")} alt="Hemosoo Woo" />
            <p className="p-dom-name">Hemosoo Woo</p>
            <p className="p-dom-meta">Penn ’27</p>
          </div>
          <h1 className="p-still-name">{PERSON.name}</h1>
          <p className="p-still-line">{OPENING_LINE}</p>
        </section>
        {defs.map((d, k) => (
          <section className="p-still-stop" key={STOPS[k].id} id={STOPS[k].id} aria-labelledby={`hs-${k}`}>
            <p className="p-chapter">
              <span>{String(k + 1).padStart(2, "0")}</span>
              <i />
              <span>{STOPS[k].label}</span>
            </p>
            <h2 className="p-still-title" id={`hs-${k}`}>
              {d.title}
            </h2>
            <div className="p-still-body">
              {d.when && <p className="p-when">{d.when}</p>}
              {d.blocks.map((b, i) => (
                <div className="p-block" key={i}>
                  {b}
                </div>
              ))}
            </div>
          </section>
        ))}
        {pokerLayer}
      </div>
    );
  }

  return (
    <div className="p-site" id="top">
      {loading && <Loader tasks={tasks} onReveal={() => setEntered(true)} onGone={() => setLoading(false)} />}
      <h1 className="p-sr">{PERSON.name}</h1>
      <div inert={loading && !entered ? true : undefined}>
        <Hud go={go} entered={entered} />
        <main ref={section} className="p-journey" style={{ ["--w" as string]: TOTAL_WEIGHT }} aria-label="Stops">
          <div className="p-stage">
            <div className="p-canvas" aria-hidden>
              <Suspense fallback={null}>
                <PScene />
              </Suspense>
            </div>
            {/* The anime strike's overlays: speed lines, letterbox, the inverted frame, the flash. */}
            <div className="q-lines" ref={(el) => void (pj.lines = el)} style={{ backgroundImage: `url(${speedLinesURL()})` }} aria-hidden />
            <div className="q-bar is-top" ref={(el) => void (pj.bars[0] = el)} aria-hidden />
            <div className="q-bar is-bottom" ref={(el) => void (pj.bars[1] = el)} aria-hidden />
            <div className="q-invert" ref={(el) => void (pj.invert = el)} aria-hidden />
            <div className="q-flash" ref={(el) => void (pj.flash = el)} aria-hidden />
            <div className="p-panels">
              {defs.map((d, k) => (
                <Panel key={STOPS[k].id} k={k} def={d} />
              ))}
            </div>
          </div>
        </main>
      </div>
      {pokerLayer}
    </div>
  );
}
