/** Lettering for the walls: drawn once to a mask, painted on in the surface shader. */
import * as THREE from "three";
import type { PlaceUniforms } from "./surface";

export interface Line {
  text: string;
  /** Baseline and left edge, in the wall's metres. */
  x: number;
  y: number;
  /** Cap-to-descender size, metres. */
  size: number;
  weight?: number;
  align?: CanvasTextAlign;
  track?: number;
}
const FACE = '"Familjen Grotesk Variable"';
/** A mask w by h metres, drawn at `res` pixels a metre. */
export async function letter(lines: Line[], w: number, h: number, res = 220) {
  // the letters themselves, not the default sample (a space); a font that fails to arrive falls back, it never holds up the room
  await document.fonts.load(`600 40px ${FACE}`, "Hemosoo 0123456789").catch(() => {});
  const k = Math.min(res, 4096 / Math.max(w, h)), c = document.createElement("canvas"), g = c.getContext("2d")!;
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  g.fillStyle = "#000";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#fff";
  g.textBaseline = "alphabetic";
  for (const l of lines) {
    g.font = `${l.weight ?? 550} ${l.size * k}px ${FACE}, sans-serif`;
    g.textAlign = l.align ?? "left";
    g.letterSpacing = `${(l.track ?? -0.035) * l.size * k}px`;
    g.fillText(l.text, l.x * k, c.height - l.y * k);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
/** Paint a mask on the floor, read walking +y: its near left corner, its size. */
export function onFloor(u: PlaceUniforms, t: THREE.Texture, x: number, y: number, w: number, d: number) {
  u.uPaint.value = t;
  u.uPaintM.value.set(1 / w, 0, 0, -x / w, 0, 0, -1 / d, -y / d, 0, 5, 0, 0.5, 0, 0, 0, 1);
}
/** Paint a mask on a wall facing the viewer (−y in the model): its lower left corner, its size. */
export function onWall(u: PlaceUniforms, t: THREE.Texture, x: number, z: number, y: number, w: number, h: number) {
  u.uPaint.value = t;
  // world (x, y up, z = −y) → 0..1 across, 0..1 up, .5 at the wall's face
  u.uPaintM.value.set(1 / w, 0, 0, -x / w, 0, 1 / h, 0, -z / h, 0, 0, 5, 0.5 + 5 * y, 0, 0, 0, 1);
}
