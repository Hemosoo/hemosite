/**
 * The loading screen: felt, five cards face down, and a count to 100. The
 * board comes the way it does at a table: the flop together, then the turn,
 * then the river, and the river lands as the page is ready.
 *
 * The count is real progress (fonts, the two hero images, the 3D scene's
 * code) held to a short minimum so it reads as a moment rather than a flash.
 * A second visit in the same session gets a much shorter one.
 */
import { useEffect, useRef, useState } from "react";
import { reducedMotion } from "./store";

const BOARD = ["A", "K", "Q", "J", "10"];
/** When each card turns: the flop at 60, the turn at 80, the river at 100. */
const AT = [0.6, 0.6, 0.6, 0.8, 1];
const SEEN = "hw-g-seen";

function seen() {
  try {
    return sessionStorage.getItem(SEEN) === "1";
  } catch {
    return false;
  }
}

/**
 * The count. Each digit that changes comes up from below, so the number
 * ticks like a mechanical counter instead of flickering.
 */
function Roll({ value }: { value: number }) {
  const digits = String(value).split("");
  return (
    <span className="g-roll" aria-hidden>
      {digits.map((d, i) => (
        <span className="g-roll-col" key={digits.length - i}>
          <span className="g-roll-d" key={d}>
            {d}
          </span>
        </span>
      ))}
    </span>
  );
}

export default function Loader({
  tasks,
  exit = "wipe",
  onReveal,
  onGone,
}: {
  tasks: (() => Promise<unknown>)[];
  exit?: "wipe" | "fade";
  /** The board is complete: start the page's entrance. */
  onReveal: () => void;
  /** The screen has finished leaving. */
  onGone: () => void;
}) {
  const [v, setV] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const reveal = useRef(onReveal);
  const gone = useRef(onGone);
  reveal.current = onReveal;
  gone.current = onGone;

  useEffect(() => {
    const quick = seen() || reducedMotion();
    const MIN = quick ? 700 : 2600;
    const t0 = performance.now();
    let done = 0;
    let stop = false;
    const total = tasks.length;
    for (const t of tasks) {
      t()
        .catch(() => {})
        .finally(() => {
          done++;
        });
    }
    // Whatever happens to the network, the page doesn't wait past this.
    const cap = setTimeout(() => (done = total), 7000);

    let shown = 0;
    let raf = 0;
    const tick = () => {
      if (stop) return;
      const t = performance.now() - t0;
      const ceiling = done >= total ? 1 : 0.12 + 0.8 * (done / total);
      const goal = Math.min(t / MIN, ceiling);
      shown += (goal - shown) * (quick ? 0.35 : 0.14);
      if (goal >= 1 && shown > 0.995) shown = 1;
      setV(Math.floor(shown * 100));
      if (shown < 1) {
        raf = requestAnimationFrame(tick);
        return;
      }
      try {
        sessionStorage.setItem(SEEN, "1");
      } catch {
        /* private mode: it just shows in full next time */
      }
      // Let the river land, then leave.
      setTimeout(
        () => {
          if (stop) return;
          setLeaving(true);
          reveal.current();
          setTimeout(() => !stop && gone.current(), reducedMotion() ? 250 : 900);
        },
        quick ? 150 : 520
      );
    };
    raf = requestAnimationFrame(tick);
    return () => {
      stop = true;
      cancelAnimationFrame(raf);
      clearTimeout(cap);
    };
    // The tasks are fixed for the page's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const f = v / 100;
  return (
    <div className={`g-loader is-${exit}${leaving ? " is-leaving" : ""}`} aria-hidden>
      <div className="g-felt" />
      <div className="g-board">
        {BOARD.map((r, i) => (
          <div className={`g-lcard${f >= AT[i] ? " is-up" : ""}`} key={r} style={{ transitionDelay: `${i < 3 ? i * 90 : 0}ms` }}>
            <div className="g-lcard-back" />
            <div className="g-lcard-face">
              <span className="g-lcard-corner">
                {r}
                <i>♠</i>
              </span>
              <span className="g-lcard-pip">♠</span>
              <span className="g-lcard-corner is-flip">
                {r}
                <i>♠</i>
              </span>
            </div>
          </div>
        ))}
      </div>
      <div className="g-count">
        <Roll value={v} />
      </div>
    </div>
  );
}
