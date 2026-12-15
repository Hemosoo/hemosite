/**
 * M's loading screen: a katana drawn from its scabbard while the count runs
 * to 100. The draw is the progress: the hand pulls the handle one way, the
 * scabbard slides the other, and the blade between them is exactly as long
 * as the page is loaded. At 100 the tip clears the scabbard's mouth and a
 * glint runs the edge; then one diagonal slash cuts the screen in two and
 * the halves slide apart to show the page.
 *
 * The count is real progress (fonts, the portrait, the 3D scene's code),
 * held to a short minimum; a second visit in the same session is quicker.
 */
import { useEffect, useId, useRef, useState } from "react";
import { reducedMotion } from "../g/store";

const SEEN = "hw-m-seen";
const seen = () => {
  try {
    return sessionStorage.getItem(SEEN) === "1";
  } catch {
    return false;
  }
};

/** The draw, in viewBox units: the blade's length, and how far each side moves. */
const BLADE = 520;
const HALF = BLADE / 2;

function Katana({ f, uid }: { f: number; uid: string }) {
  const hx = 500 - HALF * f; // the guard
  const sx = 512 + HALF * f; // the scabbard's mouth
  const steel = `${uid}-steel`;
  const lac = `${uid}-lac`;
  const shine = `${uid}-shine`;
  const blade = `${uid}-blade`;
  const tipX = hx + 12 + BLADE;
  // The blade: a gentle curve, the edge below, the point at the far end.
  const bladePath = `M ${hx + 12} 56 Q ${hx + 12 + BLADE * 0.55} 50 ${tipX - 26} 50 L ${tipX} 55 L ${tipX - 30} 62 Q ${hx + 12 + BLADE * 0.55} 63 ${hx + 12} 66 Z`;
  return (
    <svg className="m-katana" viewBox="0 25 1400 70" aria-hidden>
      <defs>
        <linearGradient id={steel} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#eef6ff" />
          <stop offset="0.45" stopColor="#9fb2cc" />
          <stop offset="0.62" stopColor="#5d6f8c" />
          <stop offset="1" stopColor="#dfe9f7" />
        </linearGradient>
        <linearGradient id={lac} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2f45" />
          <stop offset="0.35" stopColor="#0d1020" />
          <stop offset="1" stopColor="#05060d" />
        </linearGradient>
        <linearGradient id={shine} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="1" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={blade}>
          <path d={bladePath} />
        </clipPath>
      </defs>

      {/* The glow the blade throws as it comes out. */}
      <ellipse cx={(hx + sx) / 2} cy="58" rx={Math.max(20, HALF * f + 40)} ry="26" className="m-ld-glow" style={{ opacity: 0.15 + 0.6 * f }} />

      {/* Blade (under the scabbard, so the part still inside is hidden). */}
      <path d={bladePath} fill={`url(#${steel})`} />
      {/* The temper line: a soft wave near the edge. */}
      <path
        d={`M ${hx + 16} 62 ${Array.from({ length: 13 }, (_, i) => {
          const x = hx + 16 + ((i + 1) * (BLADE - 46)) / 13;
          return `Q ${x - (BLADE - 46) / 26} ${i % 2 ? 61.5 : 59} ${x} 60.4`;
        }).join(" ")}`}
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.55"
        strokeWidth="1.2"
      />
      <g clipPath={`url(#${blade})`}>
        <rect className="m-ld-glint" x={hx - 120} y="40" width="120" height="40" fill={`url(#${shine})`} />
      </g>

      {/* Scabbard: black lacquer with gold fittings, sliding away. */}
      <g transform={`translate(${sx} 0)`}>
        <path d="M 0 50 Q 300 44 548 48 L 560 52 L 560 64 L 548 68 Q 300 70 0 70 Z" fill={`url(#${lac})`} stroke="#3c4566" strokeWidth="1" />
        <path d="M 30 52 Q 300 47 520 51" stroke="#5a6690" strokeOpacity="0.5" strokeWidth="1.5" fill="none" />
        <rect x="0" y="48" width="18" height="24" rx="3" fill="#c9a24f" />
        <rect x="548" y="47" width="14" height="22" rx="4" fill="#c9a24f" />
        <rect x="150" y="47" width="10" height="25" rx="2" fill="#2b3150" />
      </g>

      {/* Guard and handle, pulled the other way. */}
      <g transform={`translate(${hx} 0)`}>
        <ellipse cx="6" cy="60" rx="8" ry="27" fill="#11131c" stroke="#c9a24f" strokeWidth="2" />
        <rect x="-6" y="51" width="8" height="18" rx="2" fill="#c9a24f" />
        <path d="M -176 52 L -6 51 L -6 69 L -176 68 Q -186 60 -176 52 Z" fill="#12141f" />
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M ${-170 + i * 18} 52 L ${-158 + i * 18} 60 L ${-170 + i * 18} 68`} stroke="#e9e2cf" strokeWidth="2.4" fill="none" strokeOpacity="0.85" />
        ))}
        <rect x="-186" y="51" width="12" height="18" rx="3" fill="#c9a24f" />
      </g>
    </svg>
  );
}

export default function SwordLoader({
  tasks,
  onReveal,
  onGone,
}: {
  tasks: (() => Promise<unknown>)[];
  onReveal: () => void;
  onGone: () => void;
}) {
  const [v, setV] = useState(0);
  const [stage, setStage] = useState<"load" | "done" | "slash" | "leave">("load");
  const uid = useId().replace(/:/g, "");
  const reveal = useRef(onReveal);
  const gone = useRef(onGone);
  useEffect(() => {
    reveal.current = onReveal;
    gone.current = onGone;
  });

  useEffect(() => {
    const still = reducedMotion();
    const quick = seen() || still;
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
    const timers: number[] = [];
    let shown = 0;
    let raf = 0;
    let last = performance.now();
    const tick = () => {
      if (stop) return;
      const now = performance.now();
      const t = now - t0;
      // Eased by time, not by frame: a slow device (few frames while the
      // scene compiles) still reaches 100 on schedule instead of crawling.
      const dt = Math.min(250, now - last);
      last = now;
      const ceiling = done >= total ? 1 : 0.12 + 0.8 * (done / total);
      const goal = Math.min(t / MIN, ceiling);
      const k = quick ? 0.35 : 0.14;
      shown += (goal - shown) * (1 - Math.pow(1 - k, dt / 16.7));
      if (goal >= 1 && shown > 0.97) shown = 1;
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
      if (still) {
        timers.push(
          window.setTimeout(() => {
            setStage("leave");
            reveal.current();
            timers.push(window.setTimeout(() => gone.current(), 260));
          }, 150)
        );
        return;
      }
      // The glint runs the edge, the slash, then the halves part.
      setStage("done");
      timers.push(window.setTimeout(() => setStage("slash"), quick ? 260 : 620));
      timers.push(
        window.setTimeout(
          () => {
            setStage("leave");
            reveal.current();
            timers.push(window.setTimeout(() => gone.current(), 1000));
          },
          quick ? 460 : 860
        )
      );
    };
    raf = requestAnimationFrame(tick);
    return () => {
      stop = true;
      cancelAnimationFrame(raf);
      clearTimeout(cap);
      timers.forEach(clearTimeout);
    };
    // The tasks are fixed for the page's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const f = v / 100;
  const face = (half: "a" | "b") => (
    <div className={`m-ld-half is-${half}`}>
      <div className="m-ld-sky" />
      <div className="m-ld-sword">
        <Katana f={f} uid={`${uid}${half}`} />
      </div>
      <div className="m-ld-count">{v}</div>
    </div>
  );
  return (
    <div className={`m-loader is-${stage}`} aria-hidden>
      {face("a")}
      {face("b")}
      <div className="m-ld-slash" />
    </div>
  );
}
