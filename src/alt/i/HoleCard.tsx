/**
 * A hole card, face down on the felt, that can be squeezed.
 *
 * Point at it and the corner nearest the pointer lifts toward it, the way a
 * player peels a card up to look: the fold is the line halfway between the
 * corner and where it's being pulled to, the lifted flap shows the face's
 * corner (with its index), slightly foreshortened because it's raised rather
 * than folded flat, shaded along the bend and casting a shadow. Where the
 * corner has come up, the felt shows. Click, Enter or Space turns the card
 * over; again turns it back.
 *
 * All of it is 2D: two clip paths and one affine transform per frame, worked
 * out below. Touch skips the squeeze and just turns the card.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

type V = { x: number; y: number };

/** How far the lifted flap is foreshortened: 1 would be folded flat over. */
const LIFT = 0.8;
/** The furthest a corner can be pulled, as a share of the card's width. */
const REACH = 1;
/** The corner leads the pointer a little, so a short movement is a real look. */
const GAIN = 1.45;

/** The part of a convex polygon on one side of a line (Sutherland–Hodgman, one edge). */
function clip(poly: V[], q: V, n: V, keep: 1 | -1): V[] {
  const side = (v: V) => keep * ((v.x - q.x) * n.x + (v.y - q.y) * n.y);
  const out: V[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const sa = side(a);
    const sb = side(b);
    if (sa >= 0) out.push(a);
    if (sa >= 0 !== sb >= 0) {
      const t = sa / (sa - sb);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}

const poly = (ps: V[]) => `polygon(${ps.map((p) => `${p.x.toFixed(1)}px ${p.y.toFixed(1)}px`).join(", ")})`;

export interface Peel {
  /** The corner being lifted. */
  c: V;
  /** Where it has been pulled to. */
  m: V;
}

/** Everything the frame needs to draw a peel of size w x h. */
function geometry(w: number, h: number, { c, m }: Peel) {
  const dx = c.x - m.x;
  const dy = c.y - m.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.8) return null;
  const n = { x: dx / len, y: dy / len };
  const q = { x: (c.x + m.x) / 2, y: (c.y + m.y) / 2 };
  const rect = [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ];
  const flap = clip(rect, q, n, 1);
  const rest = clip(rect, q, n, -1);
  // Reflect across the fold and foreshorten along its normal:
  // v' = v - (1 + LIFT) ((v - q)·n) n
  const k = 1 + LIFT;
  const qn = q.x * n.x + q.y * n.y;
  const matrix = [1 - k * n.x * n.x, -k * n.x * n.y, -k * n.x * n.y, 1 - k * n.y * n.y, k * qn * n.x, k * qn * n.y];
  return {
    flap: poly(flap),
    rest: poly(rest),
    matrix: `matrix(${matrix.map((v) => v.toFixed(5)).join(",")})`,
    // The bend's shading: a band from the fold to the corner.
    band: {
      left: q.x,
      top: q.y,
      width: len / 2 + 2,
      rotate: (Math.atan2(n.y, n.x) * 180) / Math.PI,
      diag: Math.hypot(w, h) * 2,
    },
  };
}

export default function HoleCard({
  w,
  h,
  label,
  face,
  back,
  demo,
  reduced,
}: {
  w: number;
  h: number;
  /** What a screen reader says, face down and face up. */
  label: { down: string; up: string };
  face: ReactNode;
  back: ReactNode;
  /** Set to make the card show its corner once by itself. */
  demo?: boolean;
  reduced: boolean;
}) {
  const el = useRef<HTMLButtonElement>(null);
  const [up, setUp] = useState(false);
  const [peel, setPeel] = useState<Peel>({ c: { x: w, y: h }, m: { x: w, y: h } });
  const st = useRef({ c: { x: w, y: h }, m: { x: w, y: h }, target: { x: w, y: h }, raf: 0, touched: false });

  const animate = useCallback(() => {
    const s = st.current;
    if (s.raf) return;
    const step = () => {
      const dx = s.target.x - s.m.x;
      const dy = s.target.y - s.m.y;
      if (Math.hypot(dx, dy) < 0.4) {
        s.m = { ...s.target };
        s.raf = 0;
      } else {
        s.m = { x: s.m.x + dx * 0.22, y: s.m.y + dy * 0.22 };
        s.raf = requestAnimationFrame(step);
      }
      setPeel({ c: s.c, m: s.m });
    };
    s.raf = requestAnimationFrame(step);
  }, []);
  useEffect(() => () => cancelAnimationFrame(st.current.raf), []);

  // A new size resets the corner to the new corner.
  useEffect(() => {
    const s = st.current;
    s.c = { x: s.c.x > 1 ? w : 0, y: s.c.y > 1 ? h : 0 };
    s.m = { ...s.c };
    s.target = { ...s.c };
    setPeel({ c: s.c, m: s.m });
  }, [w, h]);

  /** The pointer, in the card's own (unrotated) coordinates. */
  const local = (e: React.PointerEvent): V | null => {
    const b = el.current;
    if (!b) return null;
    const r = b.getBoundingClientRect();
    const a = (-(parseFloat(getComputedStyle(b.parentElement!).rotate) || 0) * Math.PI) / 180;
    const px = e.clientX - (r.left + r.width / 2);
    const py = e.clientY - (r.top + r.height / 2);
    return { x: px * Math.cos(a) - py * Math.sin(a) + w / 2, y: px * Math.sin(a) + py * Math.cos(a) + h / 2 };
  };

  const pull = (p: V) => {
    const s = st.current;
    let dx = (p.x - s.c.x) * GAIN;
    let dy = (p.y - s.c.y) * GAIN;
    const d = Math.hypot(dx, dy);
    const max = w * REACH;
    if (d > max) {
      dx *= max / d;
      dy *= max / d;
    }
    s.target = { x: s.c.x + dx, y: s.c.y + dy };
    animate();
  };
  const drop = () => {
    const s = st.current;
    s.target = { ...s.c };
    animate();
  };
  const pick = (p: V) => {
    const s = st.current;
    s.c = { x: p.x > w / 2 ? w : 0, y: p.y > h / 2 ? h : 0 };
    s.m = { ...s.c };
  };

  const onEnter = (e: React.PointerEvent) => {
    if (e.pointerType === "touch" || up) return;
    st.current.touched = true;
    const p = local(e);
    if (p) pick(p);
  };
  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType === "touch" || up) return;
    const p = local(e);
    if (p) pull(p);
  };

  // Once, by itself: the bottom corner comes up and settles back.
  useEffect(() => {
    if (!demo || reduced) return;
    const s = st.current;
    const t1 = setTimeout(() => {
      if (s.touched || up) return;
      s.c = { x: w, y: h };
      s.m = { ...s.c };
      pull({ x: w * 0.6, y: h * 0.74 });
    }, 300);
    const t2 = setTimeout(() => !s.touched && drop(), 1500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
    // Runs when the card arrives; the size is settled by then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo]);

  const turn = () => {
    const s = st.current;
    s.touched = true;
    s.target = { ...s.c };
    s.m = { ...s.c };
    setPeel({ c: s.c, m: s.m });
    setUp((u) => !u);
  };

  const g = geometry(w, h, peel);

  return (
    <button
      ref={el}
      type="button"
      className={`i-card${up ? " is-up" : ""}${reduced ? " is-still" : ""}`}
      style={{ width: w, height: h }}
      aria-pressed={up}
      aria-label={up ? label.up : label.down}
      onPointerEnter={onEnter}
      onPointerMove={onMove}
      onPointerLeave={drop}
      onFocus={() => {
        if (up || st.current.touched) return;
        st.current.c = { x: w, y: h };
        st.current.m = { x: w, y: h };
        pull({ x: w * 0.72, y: h * 0.82 });
      }}
      onBlur={drop}
      onClick={turn}
    >
      <span className="i-flip">
        <span className="i-down">
          <span className="i-rest-shadow">
            <span className="i-back" style={g ? { clipPath: g.rest } : undefined}>
              {back}
            </span>
          </span>
          {g && (
            <span className="i-flap-shadow">
              <span className="i-flap" style={{ clipPath: g.flap, transform: g.matrix }}>
                <span className="i-mirror">{face}</span>
                <span
                  className="i-bend"
                  style={{
                    left: g.band.left,
                    top: g.band.top,
                    width: g.band.width,
                    height: g.band.diag,
                    transform: `rotate(${g.band.rotate}deg) translateY(-50%)`,
                  }}
                />
              </span>
            </span>
          )}
        </span>
        <span className="i-up">{face}</span>
      </span>
    </button>
  );
}
