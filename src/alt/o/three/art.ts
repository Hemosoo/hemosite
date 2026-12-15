/**
 * The set pieces' printed surfaces, drawn on canvases: the Penn card, the
 * three year chips, the board's spades, the two photo cards, the AtaxiaV
 * card. Fonts and photos arrive late, so each texture redraws when they do.
 */
import * as THREE from "three";

const SANS = '"Schibsted Grotesk Variable", system-ui, sans-serif';
const WIDE = '"Archivo Variable", system-ui, sans-serif';

const make = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d")! as CanvasRenderingContext2D & { fontStretch?: string };
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return { c, x, t };
};

/** Redraw once the faces we use are in. */
const whenFonts = (draw: () => void) => {
  draw();
  document.fonts?.ready.then(draw);
  document.fonts?.load(`900 100px ${WIDE}`).then(draw, () => {});
};

const wide = (x: CanvasRenderingContext2D & { fontStretch?: string }, on: boolean) => {
  if ("fontStretch" in x) x.fontStretch = on ? "expanded" : "normal";
};

function grain(x: CanvasRenderingContext2D, w: number, h: number, amount: number) {
  const img = x.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * amount;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  x.putImageData(img, 0, 0);
}

/** A card's stock, rounded and ruled, ready to print on. */
function stock(x: CanvasRenderingContext2D, W: number, H: number, fill = "#f3efe6") {
  x.clearRect(0, 0, W, H);
  x.save();
  x.beginPath();
  x.roundRect(0, 0, W, H, W * 0.054);
  x.clip();
  x.fillStyle = fill;
  x.fillRect(0, 0, W, H);
  grain(x, W, H, 6);
}

/** Penn's card: the school's red and blue, a diamond and a spade, its name. */
export function pennFace() {
  const W = 1000;
  const H = 1400;
  const { x, t } = make(W, H);
  const RED = "#990000";
  const BLUE = "#011f5b";
  const pip = (cx: number, cy: number, s: number, kind: "d" | "s", color: string) => {
    x.save();
    x.translate(cx, cy);
    x.scale(s, s);
    x.fillStyle = color;
    x.beginPath();
    if (kind === "d") {
      x.moveTo(0, -1);
      x.quadraticCurveTo(0.35, -0.35, 0.72, 0);
      x.quadraticCurveTo(0.35, 0.35, 0, 1);
      x.quadraticCurveTo(-0.35, 0.35, -0.72, 0);
      x.quadraticCurveTo(-0.35, -0.35, 0, -1);
    } else {
      x.moveTo(0, -1);
      x.bezierCurveTo(0.5, -0.45, 0.95, -0.1, 0.62, 0.32);
      x.bezierCurveTo(0.42, 0.56, 0.12, 0.46, 0.06, 0.3);
      x.lineTo(0.22, 0.95);
      x.lineTo(-0.22, 0.95);
      x.lineTo(-0.06, 0.3);
      x.bezierCurveTo(-0.12, 0.46, -0.42, 0.56, -0.62, 0.32);
      x.bezierCurveTo(-0.95, -0.1, -0.5, -0.45, 0, -1);
    }
    x.fill();
    x.restore();
  };
  const draw = () => {
    stock(x, W, H);
    x.strokeStyle = "rgba(1,31,91,0.35)";
    x.lineWidth = 5;
    x.beginPath();
    x.roundRect(36, 36, W - 72, H - 72, 34);
    x.stroke();
    // Corners.
    x.textAlign = "center";
    x.textBaseline = "alphabetic";
    wide(x, true);
    x.font = `900 92px ${WIDE}`;
    x.fillStyle = RED;
    x.fillText("P", 118, 176);
    pip(118, 236, 34, "d", RED);
    x.save();
    x.translate(W - 118, H - 176);
    x.rotate(Math.PI);
    x.fillStyle = BLUE;
    x.fillText("P", 0, 0);
    x.restore();
    pip(W - 118, H - 236, 34, "s", BLUE);
    // The two suits, overlapped, large.
    pip(W * 0.42, H * 0.43, 250, "d", RED);
    pip(W * 0.6, H * 0.47, 230, "s", BLUE);
    // The name.
    x.font = `900 150px ${WIDE}`;
    x.fillStyle = BLUE;
    x.fillText("PENN", W / 2, H * 0.83);
    wide(x, false);
    x.font = `500 46px ${SANS}`;
    x.fillStyle = "#5f5c56";
    x.fillText("University of Pennsylvania", W / 2, H * 0.89);
    x.restore();
    t.needsUpdate = true;
  };
  whenFonts(draw);
  return t;
}

/** A chip's face in two colours, with a year across it. */
export function yearChip(base: string, spot: string, ink: string, year: string) {
  const S = 512;
  const { x, t } = make(S, S);
  const draw = () => {
    x.clearRect(0, 0, S, S);
    x.fillStyle = base;
    x.beginPath();
    x.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = spot;
    x.lineWidth = 44;
    x.setLineDash([62, 72]);
    x.beginPath();
    x.arc(S / 2, S / 2, S / 2 - 22, 0, Math.PI * 2);
    x.stroke();
    x.setLineDash([]);
    x.lineWidth = 5;
    x.globalAlpha = 0.6;
    x.beginPath();
    x.arc(S / 2, S / 2, S * 0.33, 0, Math.PI * 2);
    x.stroke();
    x.globalAlpha = 1;
    x.fillStyle = ink;
    x.textAlign = "center";
    x.textBaseline = "middle";
    wide(x, true);
    x.font = `900 112px ${WIDE}`;
    x.fillText(year, S / 2, S / 2 + 6);
    wide(x, false);
    t.needsUpdate = true;
  };
  whenFonts(draw);
  return t;
}

/** A face card of the board: a spade with its rank. */
export function spadeFace(rank: string) {
  const W = 500;
  const H = 700;
  const { x, t } = make(W, H);
  const draw = () => {
    stock(x, W, H);
    x.fillStyle = "#141414";
    x.textAlign = "center";
    x.textBaseline = "alphabetic";
    x.font = `650 86px ${SANS}`;
    x.fillText(rank, 70, 108);
    x.font = `64px serif`;
    x.fillText("♠", 70, 172);
    x.save();
    x.translate(W - 70, H - 108);
    x.rotate(Math.PI);
    x.font = `650 86px ${SANS}`;
    x.fillText(rank, 0, 0);
    x.restore();
    x.font = `300px serif`;
    x.textBaseline = "middle";
    x.fillText("♠", W / 2, H / 2 + 20);
    x.restore();
    t.needsUpdate = true;
  };
  whenFonts(draw);
  return t;
}

/** A card printed with a photograph and a caption. */
export function photoCard(url: string, caption: string, focus = 0.35) {
  const W = 700;
  const H = 980;
  const { x, t } = make(W, H);
  const img = new Image();
  img.decoding = "async";
  const draw = () => {
    stock(x, W, H);
    const p = { l: 44, t: 44, w: W - 88, h: 740 };
    x.save();
    x.beginPath();
    x.roundRect(p.l, p.t, p.w, p.h, 16);
    x.clip();
    x.fillStyle = "#1d1a17";
    x.fillRect(p.l, p.t, p.w, p.h);
    if (img.complete && img.naturalWidth) {
      const s = Math.max(p.w / img.naturalWidth, p.h / img.naturalHeight);
      const dw = img.naturalWidth * s;
      const dh = img.naturalHeight * s;
      x.drawImage(img, p.l + (p.w - dw) * 0.5, p.t + (p.h - dh) * focus, dw, dh);
    }
    x.restore();
    x.fillStyle = "#151412";
    x.textAlign = "left";
    x.textBaseline = "alphabetic";
    x.font = `650 62px ${SANS}`;
    x.fillText(caption, 50, 876);
    x.fillStyle = "#b8955a";
    x.font = `54px serif`;
    x.textAlign = "right";
    x.fillText("♠", W - 52, 878);
    x.restore();
    t.needsUpdate = true;
  };
  img.onload = draw;
  img.src = url;
  whenFonts(draw);
  return t;
}

/** The AtaxiaV card: a dark face with a fine grid, its name and its year. */
export function ataxiaFace(name: string, year: string) {
  const W = 700;
  const H = 980;
  const { x, t } = make(W, H);
  const draw = () => {
    stock(x, W, H, "#0d1714");
    x.strokeStyle = "rgba(120,230,220,0.12)";
    x.lineWidth = 2;
    for (let i = 0; i <= W; i += 35) {
      x.beginPath();
      x.moveTo(i, 0);
      x.lineTo(i, H);
      x.stroke();
    }
    for (let j = 0; j <= H; j += 35) {
      x.beginPath();
      x.moveTo(0, j);
      x.lineTo(W, j);
      x.stroke();
    }
    x.strokeStyle = "rgba(214,180,119,0.55)";
    x.lineWidth = 4;
    x.beginPath();
    x.roundRect(30, 30, W - 60, H - 60, 26);
    x.stroke();
    x.fillStyle = "#e9f7f3";
    x.textAlign = "left";
    x.textBaseline = "alphabetic";
    wide(x, true);
    x.font = `900 86px ${WIDE}`;
    x.fillText(name, 62, H - 150);
    wide(x, false);
    x.fillStyle = "rgba(160,235,225,0.75)";
    x.font = `500 40px ${SANS}`;
    x.fillText(year, 64, H - 92);
    x.restore();
    t.needsUpdate = true;
  };
  whenFonts(draw);
  return t;
}

/** A soft round glow, for lamps and halos. */
export function glowTexture() {
  const { x, t } = make(128, 128);
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.5)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  t.needsUpdate = true;
  return t;
}

/** A basketball's leather: orange pebble, black seams. */
export function ballTexture() {
  const W = 512;
  const H = 256;
  const { x, t } = make(W, H);
  x.fillStyle = "#c8601f";
  x.fillRect(0, 0, W, H);
  grain(x, W, H, 26);
  x.strokeStyle = "#1a0f08";
  x.lineWidth = 6;
  x.beginPath();
  x.moveTo(0, H / 2);
  x.lineTo(W, H / 2);
  for (const cx of [W * 0.25, W * 0.75]) {
    x.moveTo(cx, 0);
    x.lineTo(cx, H);
  }
  x.stroke();
  x.beginPath();
  x.ellipse(W * 0.5, H / 2, W * 0.12, H * 0.5, 0, 0, Math.PI * 2);
  x.stroke();
  x.beginPath();
  x.ellipse(0, H / 2, W * 0.12, H * 0.5, 0, -Math.PI / 2, Math.PI / 2);
  x.ellipse(W, H / 2, W * 0.12, H * 0.5, 0, Math.PI / 2, Math.PI * 1.5);
  x.stroke();
  t.needsUpdate = true;
  return t;
}
