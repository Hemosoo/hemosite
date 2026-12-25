import { CARD_W, CARD_H, INK } from "./cardTheme";

/**
 * Card back: a navy field of small diamonds inside a paper border, the same
 * back the cards on the modelled table carry.
 */
const M = 13, COLS = 8, ROWS = 11;
const W = CARD_W - M * 2, H = CARD_H - M * 2, DX = W / COLS, DY = H / ROWS;
const cells = Array.from({ length: COLS * ROWS }, (_, i) => [i % COLS, Math.floor(i / COLS)]);
const diamond = (c: number, r: number, s: number) => {
  const x = M + (c + 0.5) * DX, y = M + (r + 0.5) * DY;
  return `M${x} ${y - s}L${x + s} ${y}L${x} ${y + s}L${x - s} ${y}Z`;
};
const OPEN = cells.map(([c, r]) => diamond(c, r, 8.4)).join("");
const FULL = cells.filter(([c, r]) => (c + r) % 2).map(([c, r]) => diamond(c, r, 5)).join("");

export default function CardBack() {
  return (
    <>
      <rect x="0" y="0" width={CARD_W} height={CARD_H} rx="22" fill={INK.face} />
      <rect x={M} y={M} width={W} height={H} rx="9" fill={INK.back} />
      <path d={OPEN} fill="none" stroke={INK.backLine} strokeWidth="1.7" />
      <path d={FULL} fill={INK.backLine} />
      <rect x="0.75" y="0.75" width={CARD_W - 1.5} height={CARD_H - 1.5} rx="21.5" fill="none" stroke={INK.faceEdge} strokeWidth="1.5" />
    </>
  );
}
