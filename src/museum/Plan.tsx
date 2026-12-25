/**
 * The way round is the building's own floor plan, drawn from the rooms as
 * they're modelled and joined at the doors the camera goes through. The mark
 * is the camera: where it stands and which way it looks. Press a room to go.
 */
import { useEffect, useRef } from "react";
import { film, STOPS } from "./script";

interface Room {
  /** Its outline in its own metres; `r` for the round ones. */
  box?: [number, number, number, number];
  r?: number;
  into?: [number, number];
  out?: [number, number];
}
const ROOMS: Room[] = [
  { box: [-7.6, -11, 7.6, 5.2], out: [0, 7.9] },
  { box: [-14, -6.5, 14, 3.2], into: [-12.2, -8.9], out: [12.4, 5.8] },
  { box: [-6.4, -9.6, 6.4, 5.6], into: [0, -11.3], out: [4.4, 7.4] },
  { r: 6.6, into: [0, -8.5], out: [0, 8.5] },
  { box: [-5, -13.5, 4.4, 3.4], into: [-3.4, -16], out: [0, 6] },
  { r: 4.4, into: [0, -6.4], out: [0, 6.4] },
  { box: [-9, -11, 9, 9], into: [-6.8, -13.6] },
];
/** Where each room's own origin falls in the building. */
const AT = ROOMS.reduce<[number, number][]>((a, r, i) => {
  if (!i) return [[0, 0]];
  const p = ROOMS[i - 1], q = a[i - 1];
  return [...a, [q[0] + p.out![0] - r.into![0], q[1] + p.out![1] - r.into![1]]];
}, []);
const DOOR = 0.8, WALL = 0.5;
/** On paper the route runs left to right, so the model's y is the page's x. */
const shape = (r: Room, i: number) => {
  const [ox, oy] = AT[i];
  if (r.r) return `M${oy - r.r},${ox}a${r.r},${r.r} 0 1 0 ${2 * r.r},0a${r.r},${r.r} 0 1 0 ${-2 * r.r},0Z`;
  const [x0, y0, x1, y1] = r.box!;
  return `M${oy + y0},${ox + x0}H${oy + y1}V${ox + x1}H${oy + y0}Z`;
};
const edge = (r: Room, s: 1 | -1) => (r.r ? s * r.r : s > 0 ? r.box![3] : r.box![1]);
const PASS = ROOMS.slice(0, -1).map((r, i) => {
  const x = AT[i][0] + r.out![0], y0 = AT[i][1] + edge(r, 1), y1 = AT[i + 1][1] + edge(ROOMS[i + 1], -1);
  return { x, y0, y1 };
});
const xs = ROOMS.flatMap((r, i) => (r.r ? [AT[i][0] - r.r, AT[i][0] + r.r] : [AT[i][0] + r.box![0], AT[i][0] + r.box![2]]));
const top = Math.min(...xs) - 1, bottom = Math.max(...xs) + 1, left = -12, right = AT[6][1] + 10;

/** Each room answers for the whole strip of the drawing it stands in: a room alone is too small for a thumb. */
const CUT = [left, ...PASS.map((p) => (p.y0 + p.y1) / 2), right];

export function Plan({ at, go }: { at: number; go: (k: number) => void }) {
  const dot = useRef<SVGGElement>(null);
  useEffect(() => {
    film.dot = (k, x, y, a) => dot.current?.setAttribute("transform", `translate(${(AT[k][1] + y).toFixed(2)} ${(AT[k][0] + x).toFixed(2)}) rotate(${((a * 180) / Math.PI).toFixed(1)})`);
    return () => void (film.dot = () => {});
  }, []);
  return (
    <svg className="m-plan" viewBox={`${left} ${top} ${right - left} ${bottom - top}`} role="group" aria-label="Floor plan">
      {ROOMS.map((r, i) => (
        <g key={STOPS[i].id}>
          <rect
            x={CUT[i]} y={top} width={CUT[i + 1] - CUT[i]} height={bottom - top} className="m-hit"
            role="button" tabIndex={0} aria-label={STOPS[i].label} aria-current={i === at ? "step" : undefined}
            onClick={() => go(i)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.preventDefault();
              e.stopPropagation();
              go(i);
            }}
          >
            <title>{STOPS[i].label}</title>
          </rect>
          <path d={shape(r, i)} className={`m-room${i === at ? " is-at" : ""}`} />
        </g>
      ))}
      {PASS.map((p) => (
        <g key={p.y0} className="m-pass">
          <path d={`M${p.y0 - WALL},${p.x - DOOR}H${p.y1 + WALL}V${p.x + DOOR}H${p.y0 - WALL}Z`} />
          <path d={`M${p.y0},${p.x - DOOR}H${p.y1}M${p.y0},${p.x + DOOR}H${p.y1}`} className="m-line" />
        </g>
      ))}
      <g ref={dot} className="m-you">
        <path d="M0,0L6.2,-3.1A7,7 0 0 1 6.2,3.1Z" />
        <circle r="1.35" />
      </g>
    </svg>
  );
}
