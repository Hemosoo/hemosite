/**
 * Alternative M's page: a sword drawn as the loading screen, then the
 * journey, which is the whole page. It opens on the trading card hanging in
 * the night; scrolling, a sword is drawn past it and the camera follows its
 * trail of fire. At each cut a checkpoint, each with its own object and the
 * fire in its own colours (Penn's gate, Amazon's parcel tower with all three
 * summers, AtaxiaV's hologram hand, the mic, the hoop, poker's house of
 * cards), until the trail comes to rest at Contact.
 */
import { lazy, Suspense, useEffect, useState } from "react";
import SwordLoader from "./SwordLoader";
import Journey from "./Journey";
import { jr, loadJourney } from "./journey";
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
    // The table covers the scene: no need to keep drawing it underneath.
    jr.paused = poker;
  }, [poker, loading]);

  return (
    <div className="g-site m-site" id="top">
      {loading && <SwordLoader tasks={TASKS} onReveal={() => setEntered(true)} onGone={() => setLoading(false)} />}
      <a className="g-skip" href="#about">
        Skip to content
      </a>
      <div inert={loading && !entered ? true : undefined}>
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
