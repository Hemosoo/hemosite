/**
 * Every surface in the dive is drawn here, on canvases: the card's two sides,
 * the felt, and the chips. No image files beyond the portrait.
 *
 * Textures are returned at once and redrawn when the portrait and fonts
 * arrive, so the scene never waits on them.
 */
import * as THREE from "three";

const finish = (c: HTMLCanvasElement, aniso = 4) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
};

const SANS = '"Schibsted Grotesk Variable", system-ui, sans-serif';
const WIDE = '"Archivo Variable", system-ui, sans-serif';

const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
};

/** Fine grain, so flat colour reads as a material. */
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

/**
 * The card's face: cream stock, the portrait in a window, the name and
 * "Penn ’27" under it. Corners are cut with alpha; the material alpha-tests.
 */
export function cardFace(portraitUrl: string) {
  const W = 1000;
  const H = 1400;
  const [c, x] = canvas(W, H);
  const img = new Image();
  img.decoding = "async";
  const tex = finish(c, 8);
  const draw = () => {
    x.clearRect(0, 0, W, H);
    x.save();
    x.beginPath();
    x.roundRect(0, 0, W, H, 54);
    x.clip();
    x.fillStyle = "#f3efe6";
    x.fillRect(0, 0, W, H);
    grain(x, W, H, 7);
    // A printed rule: the card's own edge, whatever it's seen against.
    x.strokeStyle = "rgba(20,20,20,0.22)";
    x.lineWidth = 4;
    x.beginPath();
    x.roundRect(30, 30, W - 60, H - 60, 32);
    x.stroke();
    const p = { l: 70, t: 70, w: W - 140, h: 1010 };
    x.save();
    x.beginPath();
    x.roundRect(p.l, p.t, p.w, p.h, 18);
    x.clip();
    x.fillStyle = "#2a2723";
    x.fillRect(p.l, p.t, p.w, p.h);
    if (img.complete && img.naturalWidth) {
      const s = Math.max(p.w / img.naturalWidth, p.h / img.naturalHeight);
      const dw = img.naturalWidth * s;
      const dh = img.naturalHeight * s;
      x.drawImage(img, p.l + (p.w - dw) * 0.5, p.t + (p.h - dh) * 0.3, dw, dh);
    }
    x.restore();
    x.fillStyle = "#151412";
    x.font = `650 78px ${SANS}`;
    x.textBaseline = "alphabetic";
    x.fillText("Hemosoo Woo", 74, 1196);
    x.fillStyle = "#5f5c56";
    x.font = `450 46px ${SANS}`;
    x.fillText("Penn ’27", 76, 1268);
    x.restore();
    tex.needsUpdate = true;
  };
  draw();
  img.onload = () => (document.fonts ? document.fonts.ready.then(draw) : draw());
  img.src = portraitUrl;
  document.fonts?.ready.then(draw);
  return tex;
}

/** The back: a dark field with a fine gold lattice inside a cream border. */
export function cardBack() {
  const W = 512;
  const H = Math.round((W * 3.5) / 2.5);
  const [c, x] = canvas(W, H);
  x.fillStyle = "#f3efe6";
  x.fillRect(0, 0, W, H);
  x.fillStyle = "#1a1815";
  x.fillRect(18, 18, W - 36, H - 36);
  x.save();
  x.beginPath();
  x.rect(18, 18, W - 36, H - 36);
  x.clip();
  x.strokeStyle = "rgba(214,180,119,0.24)";
  x.lineWidth = 2;
  for (let i = -H; i < W + H; i += 26) {
    x.beginPath();
    x.moveTo(i, 0);
    x.lineTo(i + H, H);
    x.stroke();
    x.beginPath();
    x.moveTo(i, H);
    x.lineTo(i + H, 0);
    x.stroke();
  }
  x.restore();
  x.strokeStyle = "rgba(214,180,119,0.5)";
  x.strokeRect(30, 30, W - 60, H - 60);
  return finish(c);
}

/** A stadium (a rectangle with round ends) as a canvas path, centred. */
function stadiumPath(x: CanvasRenderingContext2D, cx: number, cy: number, a: number, b: number) {
  x.beginPath();
  x.moveTo(cx - a, cy - b);
  x.lineTo(cx + a, cy - b);
  x.arc(cx + a, cy, b, -Math.PI / 2, Math.PI / 2);
  x.lineTo(cx - a, cy + b);
  x.arc(cx - a, cy, b, Math.PI / 2, (Math.PI * 3) / 2);
  x.closePath();
}

/**
 * The felt, for a stadium table of straight half-length `a` and radius `b`:
 * cloth with a pool of light in the middle, the betting line, and the name
 * printed faintly where a card room would put its own.
 */
export function felt(a: number, b: number) {
  const L = a + b;
  const W = 2048;
  const H = Math.round((W * b) / L);
  const [c, x] = canvas(W, H);
  const tex = finish(c, 8);
  const k = W / (2 * L);
  const draw = () => {
    const g = x.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.55);
    g.addColorStop(0, "#1d6a47");
    g.addColorStop(0.6, "#155637");
    g.addColorStop(1, "#0d3b26");
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    grain(x, W, H, 18);
    x.strokeStyle = "rgba(236,232,223,0.16)";
    x.lineWidth = 5;
    stadiumPath(x, W / 2, H / 2, a * k, (b - 0.75) * k);
    x.stroke();
    x.save();
    x.fillStyle = "rgba(0,0,0,0.16)";
    x.textAlign = "center";
    x.textBaseline = "middle";
    const ctx = x as CanvasRenderingContext2D & { fontStretch?: string };
    if ("fontStretch" in ctx) ctx.fontStretch = "expanded";
    x.font = `900 ${Math.round(H * 0.15)}px ${WIDE}`;
    x.fillText("HEMOSOO", W / 2, H / 2);
    x.restore();
    tex.needsUpdate = true;
  };
  draw();
  document.fonts?.load(`900 100px ${WIDE}`).then(draw, () => {});
  return tex;
}

/** A chip's rim and face, in one base colour with spots of another. */
export function chip(base: string, spot: string) {
  const [rc, rx] = canvas(512, 32);
  rx.fillStyle = base;
  rx.fillRect(0, 0, 512, 32);
  rx.fillStyle = spot;
  for (let i = 0; i < 6; i++) rx.fillRect(i * (512 / 6) + 20, 0, 34, 32);
  const rim = finish(rc);
  rim.wrapS = THREE.RepeatWrapping;

  const S = 256;
  const [fc, fx] = canvas(S, S);
  fx.fillStyle = base;
  fx.fillRect(0, 0, S, S);
  fx.strokeStyle = spot;
  fx.lineWidth = 22;
  fx.setLineDash([30, 37]);
  fx.beginPath();
  fx.arc(S / 2, S / 2, S / 2 - 11, 0, Math.PI * 2);
  fx.stroke();
  fx.setLineDash([]);
  fx.lineWidth = 3;
  fx.globalAlpha = 0.5;
  fx.beginPath();
  fx.arc(S / 2, S / 2, S * 0.3, 0, Math.PI * 2);
  fx.stroke();
  return { rim, face: finish(fc) };
}
