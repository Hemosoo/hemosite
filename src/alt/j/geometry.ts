/**
 * The sheet's crease pattern: the same dart the card folds along (see
 * src/three/cardModel.ts), drawn for a sheet of any shape. The nose runs
 * along the long side, so a landscape sheet points right and a portrait one
 * points up.
 *
 * Plane space: u along the nose, v across it, origin at the sheet's centre,
 * v positive on the "left" half. Everything is returned in the sheet's CSS
 * pixels (x right, y down), ready for clip-paths and transforms.
 *
 * Per half:
 *   nose   apex -> (L/2 - S/2, ±S/2): 45 degrees; folds the corner onto the centre line
 *   wing   apex -> (-L/2, ±f):        splits a thin body from a broad wing
 */
export type Pt = [number, number];

export interface Crease {
  /** A point on the crease, sheet px. */
  at: Pt;
  /** Its direction, unit, sheet px. */
  dir: Pt;
}

export interface Half {
  sign: 1 | -1;
  nose: Pt[];
  wing: Pt[];
  body: Pt[];
  centre: Crease;
  wingCrease: Crease;
  noseCrease: Crease;
}

export interface Pattern {
  w: number;
  h: number;
  landscape: boolean;
  halves: [Half, Half];
  /** Every crease as a segment, for drawing them on the print. */
  lines: [Pt, Pt][];
}

/** The body's half-width at the tail, as a share of the short side (cardModel: 0.32 / 2.5). */
const BODY = 0.128;

export function pattern(w: number, h: number): Pattern {
  const landscape = w >= h;
  const L = landscape ? w : h;
  const S = landscape ? h : w;
  // Plane space -> sheet px.
  const P = ([u, v]: Pt): Pt => (landscape ? [w / 2 + u, h / 2 - v] : [w / 2 - v, h / 2 - u]);
  const D = ([du, dv]: Pt): Pt => {
    const [x, y] = landscape ? [du, -dv] : [-dv, -du];
    const n = Math.hypot(x, y) || 1;
    return [x / n, y / n];
  };
  const n = S / 2;
  const f = S * BODY;
  const apex: Pt = [L / 2, 0];

  const half = (sign: 1 | -1): Half => {
    const corner: Pt = [L / 2, sign * n];
    const c1: Pt = [L / 2 - n, sign * n];
    const tailCorner: Pt = [-L / 2, sign * n];
    const wingEnd: Pt = [-L / 2, sign * f];
    const tail: Pt = [-L / 2, 0];
    const sub = (a: Pt, b: Pt): Pt => [b[0] - a[0], b[1] - a[1]];
    return {
      sign,
      nose: [apex, corner, c1].map(P),
      wing: [apex, c1, tailCorner, wingEnd].map(P),
      body: [apex, wingEnd, tail].map(P),
      centre: { at: P([0, 0]), dir: D([1, 0]) },
      wingCrease: { at: P(apex), dir: D(sub(apex, wingEnd)) },
      noseCrease: { at: P(apex), dir: D(sub(apex, c1)) },
    };
  };
  const halves: [Half, Half] = [half(1), half(-1)];
  const lines: [Pt, Pt][] = [[P([-L / 2, 0]), P(apex)]];
  for (const s of [1, -1]) {
    lines.push([P(apex), P([L / 2 - n, s * n])]);
    lines.push([P(apex), P([-L / 2, s * f])]);
  }
  return { w, h, landscape, halves, lines };
}

export const poly = (pts: Pt[]) => `polygon(${pts.map(([x, y]) => `${x.toFixed(2)}px ${y.toFixed(2)}px`).join(", ")})`;
