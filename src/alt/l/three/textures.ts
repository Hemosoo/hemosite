/**
 * The dunk's surfaces, drawn on canvases: the ball's pebbled leather and
 * seams, the hardwood with its painted lines, and the dark stands.
 */
import * as THREE from "three";

const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
};
const tex = (c: HTMLCanvasElement, srgb = true, aniso = 8) => {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
};

/** Seeded random, so every load draws the same floor. */
function rng(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/**
 * The ball, as an equirectangular map: orange pebbled leather with the
 * seams of an eight-panel ball (the equator, one meridian, and a curved seam
 * around each end of the other axis). Returns colour and a bump map.
 */
export function ballTextures() {
  const W = 1024;
  const H = 512;
  const [c, x] = canvas(W, H);
  const [bc, bx] = canvas(W, H);
  const img = x.createImageData(W, H);
  const bump = bx.createImageData(W, H);
  const r = rng(7);
  const SEAM = 0.022;
  for (let j = 0; j < H; j++) {
    const v = j / H;
    const th = v * Math.PI;
    const sy = Math.cos(th);
    const st = Math.sin(th);
    for (let i = 0; i < W; i++) {
      const ph = (i / W) * Math.PI * 2;
      const dx = st * Math.cos(ph);
      const dz = st * Math.sin(ph);
      const dy = sy;
      // Seams: equator (y = 0), meridian (z = 0), and two curved seams
      // where |x| = 0.68 (small circles around the x axis).
      const d = Math.min(Math.abs(dy), Math.abs(dz), Math.abs(Math.abs(dx) - 0.68));
      const seam = d < SEAM ? 1 - d / SEAM : 0;
      // Pebbles: fine noise, a little coarser clumping.
      const peb = r();
      const k = (j * W + i) * 4;
      const base = 0.92 + (peb - 0.5) * 0.16;
      const R = 196 * base;
      const G = 92 * base;
      const B = 38 * base;
      const sm = Math.min(1, seam * 1.6);
      img.data[k] = R * (1 - sm) + 22 * sm;
      img.data[k + 1] = G * (1 - sm) + 16 * sm;
      img.data[k + 2] = B * (1 - sm) + 12 * sm;
      img.data[k + 3] = 255;
      const b = 150 + (peb > 0.55 ? 60 : 0) - sm * 140;
      bump.data[k] = bump.data[k + 1] = bump.data[k + 2] = b;
      bump.data[k + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  bx.putImageData(bump, 0, 0);
  return { map: tex(c), bump: tex(bc, false) };
}

/** Floor plane: 16 m square, x -8..8, z from the baseline (-1.575) back 16 m. */
export const FLOOR = { size: 16, z0: -1.575 };
const PX = 128;

/**
 * The hardwood: staggered maple boards with grain, the paint (the key) in a
 * deep green stain, and cream lines: baseline, key, free-throw circle,
 * restricted arc and the three-point line.
 */
export function floorTexture() {
  const S = FLOOR.size * PX;
  const [c, x] = canvas(S, S);
  const r = rng(11);
  const X = (m: number) => (m + FLOOR.size / 2) * PX;
  const Z = (m: number) => (m - FLOOR.z0) * PX;

  // Boards run toward the hoop (along z): columns across x.
  const bw = 0.11 * PX;
  for (let col = 0; col * bw < S; col++) {
    let y = -r() * 300;
    while (y < S) {
      const len = (1.4 + r() * 2.2) * PX;
      const t = r();
      const l = 54 + t * 10;
      x.fillStyle = `hsl(${30 + r() * 5}, ${48 + r() * 8}%, ${l}%)`;
      x.fillRect(col * bw, y, bw, len);
      // Grain: a few long faint streaks per board.
      x.strokeStyle = `rgba(90,50,20,${0.06 + r() * 0.06})`;
      x.lineWidth = 1;
      for (let g = 0; g < 4; g++) {
        const gx = col * bw + r() * bw;
        x.beginPath();
        x.moveTo(gx, y);
        x.bezierCurveTo(gx + (r() - 0.5) * 6, y + len * 0.3, gx + (r() - 0.5) * 6, y + len * 0.7, gx + (r() - 0.5) * 4, y + len);
        x.stroke();
      }
      x.fillStyle = "rgba(60,32,12,0.35)";
      x.fillRect(col * bw, y, bw, 1.5);
      y += len;
    }
    x.fillStyle = "rgba(60,32,12,0.25)";
    x.fillRect(col * bw, 0, 1, S);
  }

  // The paint: a stain over the boards, so the grain still shows through.
  x.save();
  x.globalCompositeOperation = "multiply";
  x.fillStyle = "#3f7d5e";
  x.fillRect(X(-2.45), Z(FLOOR.z0), 4.9 * PX, 5.8 * PX);
  x.restore();

  // Lines.
  x.strokeStyle = "#f1ece0";
  x.lineWidth = 0.05 * PX;
  x.lineCap = "butt";
  const line = (x1: number, z1: number, x2: number, z2: number) => {
    x.beginPath();
    x.moveTo(X(x1), Z(z1));
    x.lineTo(X(x2), Z(z2));
    x.stroke();
  };
  const ft = FLOOR.z0 + 5.8;
  line(-8, FLOOR.z0, 8, FLOOR.z0);
  line(-2.45, FLOOR.z0, -2.45, ft);
  line(2.45, FLOOR.z0, 2.45, ft);
  line(-2.45, ft, 2.45, ft);
  // Free-throw circle: the far half solid, the near half dashed.
  x.beginPath();
  x.arc(X(0), Z(ft), 1.8 * PX, 0, Math.PI);
  x.stroke();
  x.setLineDash([0.4 * PX, 0.3 * PX]);
  x.beginPath();
  x.arc(X(0), Z(ft), 1.8 * PX, Math.PI, Math.PI * 2);
  x.stroke();
  x.setLineDash([]);
  // Restricted arc and the three-point line, both about the hoop's centre.
  x.beginPath();
  x.arc(X(0), Z(0), 1.25 * PX, 0, Math.PI);
  x.stroke();
  const cz = Math.sqrt(6.75 ** 2 - 6.6 ** 2);
  line(-6.6, FLOOR.z0, -6.6, cz);
  line(6.6, FLOOR.z0, 6.6, cz);
  const a = Math.atan2(cz, 6.6);
  x.beginPath();
  x.arc(X(0), Z(0), 6.75 * PX, a, Math.PI - a);
  x.stroke();
  // Lane hash marks.
  for (const zz of [0.4, 1.3, 2.15, 3.0]) {
    line(-2.45, FLOOR.z0 + 1.75 + zz * 0.9, -2.75, FLOOR.z0 + 1.75 + zz * 0.9);
    line(2.45, FLOOR.z0 + 1.75 + zz * 0.9, 2.75, FLOOR.z0 + 1.75 + zz * 0.9);
  }

  // A satin finish: a faint even sheen with the odd scuff.
  for (let i = 0; i < 260; i++) {
    x.fillStyle = `rgba(40,22,10,${0.03 + r() * 0.05})`;
    x.beginPath();
    x.ellipse(r() * S, r() * S, 4 + r() * 18, 1 + r() * 3, r() * Math.PI, 0, Math.PI * 2);
    x.fill();
  }
  return tex(c);
}

/**
 * The stands: tiers of seats in the dark, a scatter of people in them, and
 * an exit light here and there. Drawn to repeat around a cylinder.
 */
export function standsTexture() {
  const W = 2048;
  const H = 512;
  const [c, x] = canvas(W, H);
  const r = rng(23);
  x.fillStyle = "#0b0a09";
  x.fillRect(0, 0, W, H);
  for (let row = 0; row < 22; row++) {
    const y = H - 30 - row * 20;
    x.fillStyle = `rgba(255,240,220,${0.025 + (row % 2) * 0.01})`;
    x.fillRect(0, y + 12, W, 2);
    for (let i = 0; i < W; i += 9) {
      if (r() < 0.3) continue;
      // People: dim, mostly warm, the odd shirt with a little colour.
      const l = 10 + r() * 16;
      const hue = r() < 0.75 ? 20 + r() * 25 : r() * 360;
      x.fillStyle = `hsl(${Math.floor(hue)}, ${8 + r() * 18}%, ${l}%)`;
      x.beginPath();
      x.arc(i + r() * 3, y + r() * 3, 3.2, 0, Math.PI * 2);
      x.fill();
    }
  }
  for (let i = 0; i < 40; i++) {
    x.fillStyle = `rgba(255,248,232,${0.35 + r() * 0.4})`;
    x.beginPath();
    x.arc(r() * W, 40 + r() * (H - 80), 1.1 + r() * 1.4, 0, Math.PI * 2);
    x.fill();
  }
  const t = tex(c);
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(3, 1);
  return t;
}
