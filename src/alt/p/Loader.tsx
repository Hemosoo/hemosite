/**
 * The loading screen: a katana drawn from its scabbard. A black lacquered
 * scabbard lies across the dark with its gold-banded guard; the steel slides
 * out along it as the count climbs, a glint running down the edge. At 100
 * the edge catches the light, and the screen is cut open along it: the top
 * half lifts away, the bottom half drops, and the card is behind.
 *
 * The count is real progress (fonts, the portrait, the scene's code), held to
 * a short minimum; a second visit in the same session gets a quick one.
 */
import { useEffect, useRef, useState } from "react";

const SEEN = "hw-p-seen";
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const seen = () => {
  try {
    return sessionStorage.getItem(SEEN) === "1";
  } catch {
    return false;
  }
};

export default function Loader({
  tasks,
  onReveal,
  onGone,
}: {
  tasks: (() => Promise<unknown>)[];
  onReveal: () => void;
  onGone: () => void;
}) {
  const [v, setV] = useState(0);
  const [stage, setStage] = useState<"draw" | "flare" | "cut">("draw");
  const reveal = useRef(onReveal);
  const gone = useRef(onGone);
  reveal.current = onReveal;
  gone.current = onGone;

  useEffect(() => {
    const quick = seen() || reduced();
    const MIN = quick ? 700 : 2400;
    const t0 = performance.now();
    let done = 0;
    let stop = false;
    const total = tasks.length;
    tasks.forEach((t) =>
      t()
        .catch(() => {})
        .finally(() => done++)
    );
    const cap = setTimeout(() => (done = total), 7000);
    let shown = 0;
    let raf = 0;
    const tick = () => {
      if (stop) return;
      const t = performance.now() - t0;
      const ceiling = done >= total ? 1 : 0.1 + 0.8 * (done / total);
      const goal = Math.min(t / MIN, ceiling);
      shown += (goal - shown) * (quick ? 0.35 : 0.12);
      if (goal >= 1 && shown > 0.995) shown = 1;
      setV(shown);
      if (shown < 1) {
        raf = requestAnimationFrame(tick);
        return;
      }
      try {
        sessionStorage.setItem(SEEN, "1");
      } catch {
        /* private mode */
      }
      setStage("flare");
      setTimeout(
        () => {
          if (stop) return;
          setStage("cut");
          reveal.current();
          setTimeout(() => !stop && gone.current(), reduced() ? 200 : 1100);
        },
        quick ? 120 : 420
      );
    };
    raf = requestAnimationFrame(tick);
    return () => {
      stop = true;
      cancelAnimationFrame(raf);
      clearTimeout(cap);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const n = Math.floor(v * 100);
  return (
    <div className={`p-loader is-${stage}`} aria-hidden>
      <div className="p-loader-half is-top" />
      <div className="p-loader-half is-bot" />
      <div className="p-loader-name">Hemosoo Woo</div>
      <div className="p-blade" style={{ ["--v" as string]: v }}>
        <span className="p-scabbard" />
        <span className="p-grip" />
        <span className="p-guard" />
        <span className="p-steel">
          <i />
        </span>
      </div>
      <div className="p-loader-count">
        <span>{String(n).padStart(3, "0")}</span>
      </div>
    </div>
  );
}
