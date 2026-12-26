/**
 * One continuous world: a tabletop model you travel through, on the bench of
 * the workshop that stands inside it. The page holds the words, navigation,
 * Quick view and the poker game; the picture is Stage.tsx. Without WebGL, or
 * with reduced motion, Quick view's plain page is the site.
 */
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { PERSON } from "../content/profile";
import { CHECKPOINTS, film, nearest, STOPS } from "./script";
import { createNav, type Nav } from "./nav";
import { Section } from "./Section";
import { words } from "./words";

const Stage = lazy(() => import("./Stage"));
const PokerTable = lazy(() => import("../components/PokerTable"));
const QuickView = lazy(() => import("./QuickView"));

const LAST = CHECKPOINTS.length - 1;
const webglOK = () => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
};
const quickInUrl = () => new URLSearchParams(location.search).get("view") === "quick";
const urlWith = (quick: boolean) => {
  const q = new URLSearchParams(location.search);
  if (quick) q.set("view", "quick");
  else q.delete("view");
  const s = q.toString();
  return `${location.pathname}${s ? `?${s}` : ""}${location.hash}`;
};

export default function App() {
  const [scene] = useState(webglOK);
  const [here, setHere] = useState(false);
  const [gone, setGone] = useState(false);
  /** The opening is over: the title and everything round it may show. */
  const [up, setUp] = useState(false);
  const [poker, setPoker] = useState(false);
  const [dealt, setDealt] = useState(false);
  const [quick, setQuick] = useState(quickInUrl);
  const [copied, setCopied] = useState(false);
  const [at, setAt] = useState(0);
  const [load, setLoad] = useState(0);
  const nav = useRef<Nav | null>(null);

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
    const f = () => setQuick(quickInUrl());
    addEventListener("popstate", f);
    return () => removeEventListener("popstate", f);
  }, []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(PERSON.email);
      setCopied(true);
      dispatchEvent(new Event("world:send"));
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* the address is selectable text */
    }
  };
  // Sitting down: the camera leans over the table, then the game is dealt on that felt.
  const sit = useCallback(() => {
    film.seated = true;
    setPoker(true);
    setTimeout(() => setDealt(true), scene && !quickInUrl() ? 1300 : 0);
  }, [scene]);
  const stand = useCallback(() => {
    film.seated = false;
    setPoker(false);
    setDealt(false);
  }, []);

  useEffect(() => {
    film.locked = !here || poker || quick;
    film.paused = quick;
  }, [here, poker, quick]);
  useEffect(() => {
    document.documentElement.style.overflow = scene ? "hidden" : "";
  }, [scene]);
  useEffect(() => {
    if (!scene) return;
    const n = createNav({
      onArrive(c, i) {
        setAt(i);
        if (film.t >= 0) setUp(true);
        if (c.k >= 0 && !film.locked) film.words[i]?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
      },
      onLeave: (_f, to) => setAt(to),
    });
    nav.current = n;
    if (import.meta.env.DEV || new URLSearchParams(location.search).has("shot")) Object.assign(window, { __film: film, __nav: n, __goto: (_k: number, t: number) => ((film.t = t), setAt(nearest(t))) });
    film.ready = () => !film.first;
    return () => {
      n.dispose();
      nav.current = null;
    };
  }, [scene]);
  // in-page links go to their stop
  useEffect(() => {
    if (!scene) return;
    const f = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href^='#']");
      const k = a ? STOPS.findIndex((s) => `#${s.id}` === a.getAttribute("href") || `#${s.slug}` === a.getAttribute("href")) : -1;
      if (k < 0) return;
      e.preventDefault();
      nav.current?.goTo(nav.current.stopIndex(k));
    };
    document.addEventListener("click", f);
    return () => document.removeEventListener("click", f);
  }, [scene]);

  // a building on the bench was pressed
  useEffect(() => {
    const f = (e: Event) => nav.current?.goTo(nav.current.stopIndex((e as CustomEvent<number>).detail));
    window.addEventListener("world:go", f);
    return () => window.removeEventListener("world:go", f);
  }, []);

  const first = useCallback(() => {
    setHere(true);
    nav.current?.open();
    setTimeout(() => setGone(true), 1600);
  }, []);
  const table = poker && (
    <div className={`c-poker${dealt ? " is-dealt" : ""}${quick || !scene ? " is-plain" : ""}`}>
      {dealt && (
        <Suspense fallback={null}>
          <PokerTable onClose={stand} />
        </Suspense>
      )}
    </div>
  );
  if (!scene)
    return (
      <>
        <Suspense fallback={null}>
          <QuickView onPoker={sit} copy={copy} copied={copied} />
        </Suspense>
        {table}
      </>
    );

  const list = words({ onPoker: sit, copy, copied });
  const k = CHECKPOINTS[at].k;
  return (
    <div className="c-site">
      <h1 className="c-sr">{PERSON.name}</h1>
      <div className={`c-all${here ? " is-here" : ""}${up ? "" : " is-opening"}`} inert={quick || poker ? true : undefined}>
        <div className="c-canvas" aria-hidden>
          <Suspense fallback={null}>
            <Stage onFirst={first} onLoad={setLoad} />
          </Suspense>
        </div>
        <main>
          {list.map((w, i) => (
            <section key={w.key} className={`c-words ${w.cls}`} aria-label={w.label} ref={(el) => void (film.words[i] = el)}>
              {w.body}
            </section>
          ))}
        </main>
        <header className="c-top">
          <a href="#top" className="c-who" onClick={(e) => (e.preventDefault(), nav.current?.goTo(0))}>
            {PERSON.name}
          </a>
          <nav aria-label="Elsewhere">
            <a href={`mailto:${PERSON.email}`}>Email</a>
            <a href={PERSON.links.resume} target="_blank" rel="noreferrer">
              Résumé
            </a>
            <button type="button" onClick={openQuick}>
              Quick view
            </button>
          </nav>
        </header>
        <Section at={k} go={(i) => nav.current?.goTo(nav.current.stopIndex(i))} />
        <p className={`c-hint${(at === 0 || at === LAST) && up ? " is-on" : ""}`} aria-hidden>
          {at === LAST ? "Drag across the town to cut it again" : "Scroll to walk, drag to cut"}
        </p>
        <p className="c-tip" aria-hidden ref={(el) => void (film.tip = el)} />
      </div>
      {!gone && (
        <div className={`c-leader${here ? " is-out" : ""}`} role="status" aria-label="Loading">
          <span>{PERSON.name}</span>
          <i style={{ transform: `scaleX(${Math.max(0.02, load)})` }} />
        </div>
      )}
      {quick && (
        <Suspense fallback={null}>
          <QuickView onClose={closeQuick} onPoker={sit} copy={copy} copied={copied} />
        </Suspense>
      )}
      {table}
    </div>
  );
}
