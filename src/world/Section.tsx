/**
 * The way round: the camera's own route drawn as a section, height against
 * distance, from the campus walk down through the tunnel to the top of the
 * tower. It's worked out from route.ts, so it can't disagree with the walk.
 */
import { useEffect, useMemo, useRef } from "react";
import { profile, SWITCH } from "./route";
import { film, STOPS } from "./script";

const N = 900, H = 100;
const lift = (z: number) => Math.sign(z) * Math.pow(Math.abs(z), 0.62);

function draw() {
  const P = profile(N), marks = STOPS.map((s) => s.rests[0]);
  // stops are evenly spaced along the bottom; between them, distance is distance
  const knots = [0, ...marks], at = (t: number) => P[Math.min(N, Math.round((t / P[N].t) * N))].d;
  const first = 0.5 / STOPS.length, X = (i: number) => (i ? (i - 0.5) / STOPS.length : 0);
  const ys = P.map((p) => lift(p.z)), lo = Math.min(...ys), hi = Math.max(...ys);
  const x = (t: number, d: number) => {
    let i = 0;
    while (i < knots.length - 2 && t > knots[i + 1]) i++;
    const a = at(knots[i]), b = at(knots[i + 1]);
    return (X(i) + (X(i + 1) - X(i)) * Math.min(1, Math.max(0, (d - a) / Math.max(1e-3, b - a)))) * 1;
  };
  const pts = P.map((p, i) => ({ t: p.t, x: x(p.t, p.d) * 1000, y: H - 6 - ((ys[i] - lo) / (hi - lo)) * (H - 12) }));
  const path = (a: typeof pts) => a.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");
  const cut = pts.findIndex((p) => p.t >= SWITCH);
  return { pts, before: path(pts.slice(0, cut)), after: path(pts.slice(cut)), leap: path([pts[cut - 1], pts[cut]]), ground: H - 6 - ((lift(1.5) - lo) / (hi - lo)) * (H - 12), first };
}

export function Section({ at, go }: { at: number; go: (k: number) => void }) {
  const D = useMemo(draw, []);
  const dot = useRef<HTMLElement>(null), done = useRef<SVGGElement>(null);
  useEffect(() => {
    const T = D.pts[N].t;
    film.place = (t) => {
      const f = Math.min(N - 1e-3, Math.max(0, (t / T) * N)), i = Math.floor(f), a = D.pts[i], b = D.pts[i + 1], k = f - i;
      if (dot.current) {
        dot.current.style.left = `${(a.x + (b.x - a.x) * k) / 10}%`;
        dot.current.style.top = `${a.y + (b.y - a.y) * k}%`;
      }
    };
    return () => void (film.place = () => {});
  }, [D]);
  return (
    <nav className="c-section" aria-label="Places">
      <div className="c-line" aria-hidden>
        <svg viewBox={`0 0 1000 ${H}`} preserveAspectRatio="none">
          <path className="g" d={`M0 ${D.ground}H1000`} />
          <g ref={done}>
            <path d={D.before} />
            <path className="leap" d={D.leap} />
            <path d={D.after} />
          </g>
        </svg>
        <i ref={dot} />
      </div>
      <ol>
        {STOPS.map((s, i) => (
          <li key={s.id}>
            <button type="button" className={i === at ? "is-at" : undefined} aria-current={i === at ? "step" : undefined} onClick={() => go(i)}>
              {s.label}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
