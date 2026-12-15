/**
 * Alternative M's page: the loading screen, J's first screen, then the
 * journey, which carries everything else the site says: a trail of fire
 * through the night, a sword that cuts what stands on it, and at each cut a
 * checkpoint, each with its own object and the fire in its own colours (Penn's
 * gate, AtaxiaV's hologram hand, Amazon's parcel tower with all three summers,
 * poker in the middle, off the clock, this site), until the trail comes to
 * rest at Contact.
 */
import { lazy, Suspense, useEffect, useState } from "react";
import Loader from "../g/Loader";
import HeroJ from "../j/HeroJ";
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

export default function MApp() {
  const [loading, setLoading] = useState(true);
  const [entered, setEntered] = useState(false);
  const [poker, setPoker] = useState(false);

  useEffect(() => {
    document.documentElement.style.overflow = poker || loading ? "hidden" : "";
  }, [poker, loading]);

  return (
    <div className="g-site m-site" id="top">
      {loading && <Loader tasks={TASKS} onReveal={() => setEntered(true)} onGone={() => setLoading(false)} />}
      <a className="g-skip" href="#about">
        Skip to content
      </a>
      <div inert={loading && !entered ? true : undefined}>
        <HeroJ entered={entered} />
        <Journey onPoker={() => setPoker(true)} />
      </div>
      {/* Wrapped: g.css makes .g-site's direct children position: relative,
          which would beat the table's own (layered) fixed positioning. */}
      <div className="m-poker">
        {poker && (
          <Suspense fallback={null}>
            <PokerTable onClose={() => setPoker(false)} />
          </Suspense>
        )}
      </div>
    </div>
  );
}
