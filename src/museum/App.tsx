/**
 * Interactive gallery: a daylit museum of seven working exhibits. The page
 * holds the wall labels, navigation, Quick view and the poker game; the
 * building is Stage.tsx.
 * Without WebGL, or with reduced motion, Quick view's plain page is the site.
 */
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { PERSON } from "../content/profile";
import { CHECKPOINTS, film, STARTS, STOPS } from "./script";
import { createNav, type Nav } from "./nav";
import { Asks } from "./bits";
import { Plan } from "./Plan";
import { words } from "./words";

const Stage = lazy(() => import("./Stage"));
const PokerTable = lazy(() => import("../components/PokerTable"));
const QuickView = lazy(() => import("./QuickView"));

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
  /** The opening is over: the title and everything around it may show. */
  const [up, setUp] = useState(false);
  const [poker, setPoker] = useState(false);
  const [dealt, setDealt] = useState(false);
  const [quick, setQuick] = useState(quickInUrl);
  const [copied, setCopied] = useState(false);
  const [at, setAt] = useState(0);
  const [room, setRoom] = useState(0);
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
  // the lettering takes its tone from the room the camera is actually in
  useEffect(() => {
    film.room = setRoom;
    return () => void (film.room = () => {});
  }, []);
  useEffect(() => {
    document.documentElement.style.overflow = scene ? "hidden" : "";
  }, [scene]);
  useEffect(() => {
    if (!scene) return;
    const n = createNav({
      onArrive(c, i) {
        setAt(i);
        if (film.t >= 0) setUp(true);
        const el = film.words[i];
        if (c.k < 0 || film.locked || !el) return;
        // if the last stride was a long one they haven't been drawn yet, and nothing hidden takes focus
        el.style.visibility = "visible";
        el.inert = false;
        el.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
      },
      onLeave: (_f, to) => (setUp(true), setAt(to)),
    });
    nav.current = n;
    if (import.meta.env.DEV || new URLSearchParams(location.search).has("shot")) Object.assign(window, { __film: film, __nav: n, __goto: (k: number, u: number) => (film.want(k), (film.t = STARTS[k] + u), setAt(CHECKPOINTS.reduce((b, c, i) => (Math.abs(c.t - film.t) < Math.abs(CHECKPOINTS[b].t - film.t) ? i : b), 0))) });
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

  const first = useCallback(() => {
    setHere(true);
    nav.current?.open();
    setTimeout(() => setGone(true), 1600);
  }, []);
  const table = poker && (
    <div className={`f-poker${dealt ? " is-dealt" : ""}${quick || !scene ? " is-plain" : ""}`}>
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
    <div className={`f-site${at === 0 ? " is-title" : ""}`} data-room={STOPS[room].slug}>
      <h1 className="f-sr">{PERSON.name}</h1>
      <div className={`f-all${here && up ? " is-here" : ""}`} inert={quick || poker ? true : undefined}>
        <div className="f-canvas" aria-hidden>
          <Suspense fallback={null}>
            <Stage onFirst={first} />
          </Suspense>
        </div>
        <Asks drag={STOPS[Math.max(0, k)].slug === "contact"} />
        <main>
          {list.map((w, i) => (
            <section key={w.key} className={`f-words ${w.cls}`} aria-label={w.label} ref={(el) => void (film.words[i] = el)}>
              {w.body}
            </section>
          ))}
        </main>
        <header className="f-top">
          <a href="#top" className="f-who" onClick={(e) => (e.preventDefault(), nav.current?.goTo(0))}>
            {PERSON.name}
          </a>
          <nav aria-label="Rooms" className="m-rooms">
            {STOPS.map((s, i) => (
              <button key={s.id} type="button" className={i === k ? "is-at" : undefined} aria-current={i === k ? "step" : undefined} onClick={() => nav.current?.goTo(nav.current.stopIndex(i))}>
                {s.label}
              </button>
            ))}
          </nav>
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
        <Plan at={Math.max(0, k)} go={(i) => nav.current?.goTo(nav.current.stopIndex(i))} />
        <p className={`f-hint${at === 0 && here && up ? " is-on" : ""}`} aria-hidden>
          <span>Scroll to walk in</span>
          <span>Swipe up to walk in</span>
        </p>
        <p className="f-wait" ref={(el) => void (film.wait = el)} role="status">
          Opening the next room
        </p>
      </div>
      {!gone && (
        <div className={`f-leader${here ? " is-out" : ""}`} role="status">
          <span>Hemosoo Woo</span>
          <i />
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
