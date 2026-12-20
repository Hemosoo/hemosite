/**
 * Alternative R: the sword journey in a bamboo grove, stepped between
 * checkpoints (nav.ts) rather than scrubbed: the first step sends the sword
 * through the card; every step after plays a flight with tricks and a stop's
 * slashes to the end, then rests. Stops: Penn, Amazon, PennSori, Dunking,
 * Poker, Contact.
 *
 * Alternative P: the sword journey, shot as a realistic film.
 *
 * A blade-drawing loading screen cuts open onto a single trading card in the
 * dark. A modelled katana sets off from it, low over wet ground through mist,
 * past seven stops: Penn, Amazon, Projects, PennSori, Dunking,
 * Poker and Contact. At each it slashes through a set piece, which parts
 * along the blade; a title card lands and the panel pages through the real
 * copy. At Contact the sword plants itself in the ground.
 *
 * Without WebGL, or with reduced motion, it is a still page: the card, then
 * every stop's words in order.
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Loader from "./Loader";
import Hud from "./Hud";
import Panel from "./Panel";
import { panels } from "./content";
import { INTRO as OPENING_LINE } from "../../content/copy";
import { loadScene, pj, span, STOPS, where } from "./script";
import { checkpoints, createNav, type Nav } from "./nav";
import { startAura } from "./aura";
import { speedLinesURL } from "./lines";
import { webglOK } from "../g/store";
import { PERSON, photo } from "../../content/profile";

const PokerTable = lazy(() => import("../../components/PokerTable"));
const QuickView = lazy(() => import("./QuickView"));

/** Quick view lives at ?view=quick, so it has its own history entry and can be linked. */
const quickInUrl = () => new URLSearchParams(location.search).get("view") === "quick";
const urlWith = (quick: boolean) => {
  const q = new URLSearchParams(location.search);
  if (quick) q.set("view", "quick");
  else q.delete("view");
  const qs = q.toString();
  return `${location.pathname}${qs ? `?${qs}` : ""}${location.hash}`;
};
/**
 * The scene stops rendering and listening while something covers it (Quick
 * view, the poker table). The flag is the scene's (script.ts); written here.
 */
const setPaused = (v: boolean) => {
  pj.paused = v;
  if (!v) pj.wake?.();
};
const PScene = lazy(loadScene);

const decode = (src: string) => () => {
  const i = new Image();
  i.src = src;
  return i.decode();
};

export default function PApp() {
  const [scene] = useState(webglOK);
  const [loading, setLoading] = useState(true);
  const [entered, setEntered] = useState(false);
  const [poker, setPoker] = useState(false);
  const [quick, setQuick] = useState(quickInUrl);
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
    // Stepped, the page itself never scrolls; the still page does.
    document.documentElement.style.overflow = scene || poker || loading ? "hidden" : "";
  }, [scene, poker, loading]);

  // Quick view: its own history entry (back closes it); the scene pauses under it.
  const openQuick = useCallback(() => {
    if (quickInUrl()) return;
    history.pushState({ quick: true }, "", urlWith(true));
    setQuick(true);
  }, []);
  const closeQuick = useCallback(() => {
    if (history.state?.quick) history.back();
    else {
      history.replaceState(null, "", urlWith(false));
      setQuick(false);
    }
  }, []);
  useEffect(() => {
    const onPop = () => setQuick(quickInUrl());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    setPaused(quick || poker);
    document.documentElement.classList.toggle("r-quick", quick);
  }, [quick, poker]);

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

  const nav = useRef<Nav | null>(null);
  /** Go to stop k (Amazon: its newest summer). */
  const go = (k: number) => nav.current?.goTo(nav.current.stopIndex(k));
  const home = () => nav.current?.goTo(0);

  // The checkpoints: built once the scene can run; input waits for the loader.
  useEffect(() => {
    if (!scene) return;
    document.documentElement.classList.add("r-stepped");
    const n = createNav({
      onArrive(cp, i, count) {
        if (pj.counter) pj.counter.textContent = `${String(i + 1).padStart(2, "0")} / ${String(count).padStart(2, "0")}`;
        pj.cue?.classList.toggle("is-last", i === count - 1);
        pj.cue?.classList.toggle("is-first", i === 0);
        // The arriving panel's heading takes focus (without scrolling anything).
        if (cp.k >= 0 && !pj.locked) document.getElementById(`h-${STOPS[cp.k].id}`)?.focus({ preventScroll: true });
      },
      onMove(moving) {
        pj.cue?.classList.toggle("is-moving", moving);
      },
    });
    nav.current = n;
    // For frame-exact screenshots in development: set pj.p by hand at rest.
    if (import.meta.env.DEV) Object.assign(window, { __pj: pj, __nav: n, __cps: () => checkpoints(), __where: where, __span: span });
    return () => {
      n.dispose();
      nav.current = null;
      document.documentElement.classList.remove("r-stepped");
    };
  }, [scene]);
  useEffect(() => {
    pj.locked = loading || poker || quick;
  }, [loading, poker, quick]);
  // The cursor's aura, once the page is in.
  useEffect(() => (scene && entered ? startAura() : undefined), [scene, entered]);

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

  const quickLayer = quick && (
    <Suspense fallback={null}>
      <QuickView onClose={closeQuick} onPoker={() => setPoker(true)} copy={copy} copied={copied} />
    </Suspense>
  );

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
              {d.years?.map((y) => (
                <section className="p-still-year" key={y.year} aria-label={y.year}>
                  {y.blocks.map((b, i) => (
                    <div className="p-block" key={i}>
                      {b}
                    </div>
                  ))}
                </section>
              ))}
            </div>
          </section>
        ))}
        {pokerLayer}
      </div>
    );
  }

  return (
    <div className={`p-site${quick ? " is-quick" : ""}`} id="top">
      {loading && <Loader tasks={tasks} onReveal={() => setEntered(true)} onGone={() => setLoading(false)} />}
      <h1 className="p-sr">{PERSON.name}</h1>
      <div className="p-experience" inert={(loading && !entered) || quick ? true : undefined}>
        <Hud go={go} home={home} entered={entered} onQuick={openQuick} />
        <main ref={section} className="p-journey" aria-label="Stops">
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
      {quickLayer}
      {pokerLayer}
    </div>
  );
}
