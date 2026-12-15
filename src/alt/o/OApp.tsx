/**
 * Alternative O's page: the loading screen, then the card (as N opens), then
 * the poker journey, which carries everything else the site says. The card
 * folds into the paper plane, and the plane flies its gold trail through a
 * dark card room past a set piece for each checkpoint (Penn, Amazon, poker
 * in the middle, off the clock, earlier work, this site) until it lands on
 * the final table at Contact.
 */
import { lazy, Suspense, useEffect, useState } from "react";
import Loader from "../g/Loader";
import CardIntro from "../n/CardIntro";
import Journey from "./Journey";
import { loadJourney } from "./journey";
import { webglOK } from "../g/store";

const PokerTable = lazy(() => import("../../components/PokerTable"));

const decode = (src: string) => () => {
  const i = new Image();
  i.src = src;
  return i.decode();
};

/** What the loading screen waits for. */
const TASKS = [
  () => document.fonts?.ready ?? Promise.resolve(),
  decode(`${import.meta.env.BASE_URL}about/portrait.jpg`),
  () => (webglOK() ? loadJourney() : Promise.resolve()),
];

export default function OApp() {
  const [loading, setLoading] = useState(true);
  const [entered, setEntered] = useState(false);
  const [poker, setPoker] = useState(false);

  useEffect(() => {
    document.documentElement.style.overflow = poker || loading ? "hidden" : "";
  }, [poker, loading]);

  return (
    <div className="g-site o-site" id="top">
      {loading && <Loader tasks={TASKS} onReveal={() => setEntered(true)} onGone={() => setLoading(false)} />}
      <a className="g-skip" href="#about">
        Skip to content
      </a>
      <div inert={loading && !entered ? true : undefined}>
        <CardIntro entered={entered} />
        <Journey onPoker={() => setPoker(true)} />
      </div>
      {poker && (
        <Suspense fallback={null}>
          <PokerTable onClose={() => setPoker(false)} />
        </Suspense>
      )}
    </div>
  );
}
