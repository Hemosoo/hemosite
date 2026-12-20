/**
 * Procedural surfaces for the set pieces: every texture here is drawn on a
 * canvas at load, so the pieces carry real material detail (stone veining,
 * cardboard fibre, felt nap, pebbled leather) without a single image file.
 *
 * Each maker returns colour, roughness and normal maps from one height field,
 * so the three always agree: a vein that is dark in the colour is also a
 * groove in the normal map and a rougher patch in the roughness.
 */
import * as THREE from "three";
import { rng } from "./world";

// ── noise ──────────────────────────────────────────────────────────────────
const hash2 = (x: number, y: number, s: number) => {
  const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return h - Math.floor(h);
};
const smooth = (t: number) => t * t * (3 - 2 * t);
/** Tileable value noise on a period-p lattice. */
function vnoise(x: number, y: number, p: number, s: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const w = (i: number) => ((i % p) + p) % p;
  const a = hash2(w(xi), w(yi), s);
  const b = hash2(w(xi + 1), w(yi), s);
  const c = hash2(w(xi), w(yi + 1), s);
  const d = hash2(w(xi + 1), w(yi + 1), s);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}
/** Tileable fractal noise, 0..1, at texel (u, v) of a size-n texture. */
function fbm(u: number, v: number, n: number, base: number, oct: number, s: number) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let f = base;
  for (let o = 0; o < oct; o++) {
    sum += amp * vnoise((u / n) * f, (v / n) * f, f, s + o * 17);
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / norm;
}

// ── canvas helpers ─────────────────────────────────────────────────────────
export const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d", { willReadFrequently: true })!] as const;
};
export function colourTex(c: HTMLCanvasElement, repeat?: [number, number]) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}
/** A data map (roughness, normal): linear, no colour space. */
export function dataTex(c: HTMLCanvasElement, repeat?: [number, number]) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

/** A normal map (tangent space, OpenGL convention) from a height field, wrapping at the edges. */
export function normalCanvas(h: Float32Array, w: number, hh: number, strength: number) {
  const [c, x] = canvas(w, hh);
  const img = x.createImageData(w, hh);
  const at = (i: number, j: number) => h[((j + hh) % hh) * w + ((i + w) % w)];
  for (let j = 0; j < hh; j++) {
    for (let i = 0; i < w; i++) {
      const dx = (at(i + 1, j) - at(i - 1, j)) * strength;
      const dy = (at(i, j + 1) - at(i, j - 1)) * strength;
      const nx = -dx;
      const ny = dy;
      const nz = 1;
      const l = Math.hypot(nx, ny, nz);
      const k = (j * w + i) * 4;
      img.data[k] = (nx / l) * 127.5 + 127.5;
      img.data[k + 1] = (ny / l) * 127.5 + 127.5;
      img.data[k + 2] = (nz / l) * 127.5 + 127.5;
      img.data[k + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  return c;
}
/** A greyscale canvas from a 0..1 field mapped into [lo, hi]. */
function greyCanvas(f: Float32Array, w: number, h: number, lo: number, hi: number) {
  const [c, x] = canvas(w, h);
  const img = x.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const v = Math.round((lo + (hi - lo) * Math.min(1, Math.max(0, f[i]))) * 255);
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return c;
}

export interface Maps {
  map: THREE.Texture;
  roughnessMap: THREE.Texture;
  normalMap: THREE.Texture;
}

// ── stone: a pale limestone, veined, pitted and worn ───────────────────────
export function stoneMaps(seed = 4, n = 512): Maps {
  const height = new Float32Array(n * n);
  const rough = new Float32Array(n * n);
  const [cc, cx] = canvas(n, n);
  const img = cx.createImageData(n, n);
  const r = rng(seed);
  // Pits: small round hollows, scattered, stamped over their own few texels.
  const pit = new Float32Array(n * n);
  for (let q = 0; q < 260; q++) {
    const px = r() * n;
    const py = r() * n;
    const pr = 1 + r() * 3.5;
    for (let dj = -Math.ceil(pr); dj <= Math.ceil(pr); dj++)
      for (let di = -Math.ceil(pr); di <= Math.ceil(pr); di++) {
        const d2 = (di * di + dj * dj) / (pr * pr);
        if (d2 >= 1) continue;
        const ii = ((Math.floor(px) + di) % n + n) % n;
        const jj = ((Math.floor(py) + dj) % n + n) % n;
        pit[jj * n + ii] = Math.max(pit[jj * n + ii], 1 - d2);
      }
  }
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const base = fbm(i, j, n, 4, 5, seed);
      const fine = fbm(i, j, n, 32, 3, seed + 9);
      // Veins: the ridges of a warped noise.
      const warp = fbm(i + 37, j + 91, n, 3, 4, seed + 3) * 6;
      const vein = Math.pow(1 - Math.abs(Math.sin((fbm(i, j, n, 2, 4, seed + 5) * 6 + warp) * Math.PI)), 18);
      const k = j * n + i;
      const hgt = base * 0.55 + fine * 0.35 - vein * 0.35 - pit[k] * 0.35;
      height[k] = hgt;
      rough[k] = 0.72 + fine * 0.22 + vein * 0.06;
      // Warm limestone, cooler in the veins, grimed in the hollows.
      const t = base * 0.7 + fine * 0.3;
      const g = 0.5 + t * 0.34 - vein * 0.18;
      img.data[k * 4] = Math.round(255 * g * 1.02);
      img.data[k * 4 + 1] = Math.round(255 * g * 0.97);
      img.data[k * 4 + 2] = Math.round(255 * g * 0.9);
      img.data[k * 4 + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);
  // Box-projected UVs run well past 1: the maps must wrap.
  return {
    map: colourTex(cc, [1, 1]),
    roughnessMap: dataTex(greyCanvas(rough, n, n, 0, 1), [1, 1]),
    normalMap: dataTex(normalCanvas(height, n, n, 3.2), [1, 1]),
  };
}

// ── fabric: a tight weave, for the banners ─────────────────────────────────
export function weaveNormal(n = 256) {
  const h = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const a = Math.sin((i / n) * Math.PI * 2 * 48);
      const b = Math.sin((j / n) * Math.PI * 2 * 48);
      const over = (Math.floor((i / n) * 48) + Math.floor((j / n) * 48)) % 2 === 0;
      h[j * n + i] = (over ? a : b) * 0.5 + fbm(i, j, n, 16, 2, 11) * 0.4;
    }
  }
  return dataTex(normalCanvas(h, n, n, 1.4), [3, 6]);
}

// ── cardboard: the parcel faces, fibre, ink and tape ───────────────────────
/**
 * One face of a parcel, drawn once and reused on every face: board in the
 * brand's dark ink, a strip of tape across the middle, handling arrows and a
 * shipping label. The emissive map is the tape alone, so only it glows.
 */
export function parcelMaps(n = 512) {
  const [cc, cx] = canvas(n, n);
  const [ec, ex] = canvas(n, n);
  const height = new Float32Array(n * n);
  const rough = new Float32Array(n * n);
  const img = cx.createImageData(n, n);
  const tapeL = n * 0.43;
  const tapeR = n * 0.57;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      const fibre = fbm(i * 0.25, j * 3, n, 24, 3, 21);
      const flute = Math.sin((j / n) * Math.PI * 2 * 22) * 0.5 + 0.5;
      const edge = Math.min(i, j, n - 1 - i, n - 1 - j) / n;
      const wear = Math.max(0, 1 - edge * 22) * (0.6 + fbm(i, j, n, 20, 3, 5) * 0.8);
      const onTape = i > tapeL && i < tapeR;
      let r0 = 0.137;
      let g0 = 0.184;
      let b0 = 0.243;
      const shade = 0.85 + fibre * 0.25 + wear * 0.35;
      if (onTape) {
        const crease = fbm(i * 2, j * 0.4, n, 10, 3, 44);
        r0 = 1.0;
        g0 = 0.6;
        b0 = 0.0;
        const s = 0.88 + crease * 0.18;
        img.data[k * 4] = Math.round(255 * Math.min(1, r0 * s));
        img.data[k * 4 + 1] = Math.round(255 * Math.min(1, g0 * s));
        img.data[k * 4 + 2] = Math.round(255 * Math.min(1, b0 * s + 0.02));
        height[k] = 0.55 + crease * 0.08;
        rough[k] = 0.28 + crease * 0.12;
      } else {
        img.data[k * 4] = Math.round(255 * Math.min(1, r0 * shade));
        img.data[k * 4 + 1] = Math.round(255 * Math.min(1, g0 * shade));
        img.data[k * 4 + 2] = Math.round(255 * Math.min(1, b0 * shade));
        height[k] = flute * 0.12 + fibre * 0.14 - wear * 0.05;
        rough[k] = 0.78 + fibre * 0.15;
      }
      img.data[k * 4 + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);
  // Handling arrows, printed in the tape's colour: generic marks, not a logo.
  cx.strokeStyle = "rgba(255,153,0,0.82)";
  cx.lineWidth = n / 80;
  cx.lineCap = "round";
  for (const ox of [0.13, 0.24]) {
    const x0 = n * ox;
    cx.beginPath();
    cx.moveTo(x0, n * 0.84);
    cx.lineTo(x0, n * 0.63);
    cx.moveTo(x0 - n * 0.045, n * 0.68);
    cx.lineTo(x0, n * 0.63);
    cx.lineTo(x0 + n * 0.045, n * 0.68);
    cx.stroke();
  }
  cx.strokeRect(n * 0.07, n * 0.58, n * 0.24, n * 0.3);
  // A shipping label, upper right: paper, a barcode, lines of print.
  const lx = n * 0.64;
  const ly = n * 0.1;
  const lw = n * 0.28;
  const lh = n * 0.2;
  cx.fillStyle = "#e9e4d8";
  cx.fillRect(lx, ly, lw, lh);
  cx.fillStyle = "#1c1c1c";
  const r = rng(9);
  let bx = lx + lw * 0.08;
  while (bx < lx + lw * 0.92) {
    const bw = 1 + Math.floor(r() * 3);
    if (r() > 0.4) cx.fillRect(bx, ly + lh * 0.52, bw, lh * 0.36);
    bx += bw + 1;
  }
  for (let q = 0; q < 3; q++) cx.fillRect(lx + lw * 0.08, ly + lh * (0.12 + q * 0.11), lw * (0.5 + r() * 0.35), lh * 0.05);
  // The label is smooth paper: lower the board's roughness there.
  for (let j = Math.floor(ly); j < ly + lh; j++) for (let i = Math.floor(lx); i < lx + lw; i++) {
    rough[j * n + i] = 0.55;
    height[j * n + i] = 0.4;
  }
  // The glow: tape only.
  ex.fillStyle = "#000";
  ex.fillRect(0, 0, n, n);
  ex.fillStyle = "#ff9900";
  ex.fillRect(tapeL, 0, tapeR - tapeL, n);
  return {
    map: colourTex(cc),
    emissiveMap: colourTex(ec),
    roughnessMap: dataTex(greyCanvas(rough, n, n, 0, 1)),
    normalMap: dataTex(normalCanvas(height, n, n, 2.2)),
  };
}

// ── felt, wood and leather: the poker table ────────────────────────────────
/** The felt's surface: colour with a pool of light and the betting line, plus its nap as a normal map. */
export function feltMaps(n = 1024) {
  const [cc, cx] = canvas(n, n);
  const h = new Float32Array(n * n);
  const img = cx.createImageData(n, n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      const nap = fbm(i, j, n, 96, 2, 77);
      const mott = fbm(i, j, n, 6, 4, 70);
      const dx = (i - n / 2) / (n / 2);
      const dy = (j - n / 2) / (n / 2);
      const pool = 1 - Math.min(1, Math.hypot(dx, dy)) * 0.45;
      const s = (0.78 + nap * 0.18 + mott * 0.12) * pool;
      img.data[k * 4] = Math.round(255 * 0.085 * s);
      img.data[k * 4 + 1] = Math.round(255 * 0.36 * s);
      img.data[k * 4 + 2] = Math.round(255 * 0.23 * s);
      img.data[k * 4 + 3] = 255;
      h[k] = nap;
    }
  }
  cx.putImageData(img, 0, 0);
  // The betting line, and the spots where the board is dealt.
  cx.strokeStyle = "rgba(236,226,200,0.42)";
  cx.lineWidth = n / 260;
  cx.beginPath();
  cx.ellipse(n / 2, n / 2, n * 0.36, n * 0.3, 0, 0, Math.PI * 2);
  cx.stroke();
  cx.strokeStyle = "rgba(236,226,200,0.2)";
  cx.lineWidth = n / 520;
  for (let q = 0; q < 5; q++) {
    cx.beginPath();
    cx.roundRect(n * (0.335 + q * 0.07), n * 0.455, n * 0.058, n * 0.09, n * 0.006);
    cx.stroke();
  }
  return { map: colourTex(cc), normalMap: dataTex(normalCanvas(h, n, n, 0.9)) };
}
/** A dark, close-grained hardwood with a lacquer: colour and roughness. */
export function woodMaps(n = 512) {
  const [cc, cx] = canvas(n, n);
  const rough = new Float32Array(n * n);
  const h = new Float32Array(n * n);
  const img = cx.createImageData(n, n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      const warp = fbm(i, j, n, 3, 4, 31) * 10;
      const ring = Math.sin(((i / n) * 40 + warp) * Math.PI) * 0.5 + 0.5;
      const fleck = fbm(i * 4, j * 0.3, n, 40, 2, 33);
      const s = 0.55 + ring * 0.3 + fleck * 0.25;
      img.data[k * 4] = Math.round(255 * 0.26 * s);
      img.data[k * 4 + 1] = Math.round(255 * 0.13 * s);
      img.data[k * 4 + 2] = Math.round(255 * 0.07 * s);
      img.data[k * 4 + 3] = 255;
      rough[k] = 0.32 + fleck * 0.18;
      h[k] = ring * 0.3 + fleck * 0.2;
    }
  }
  cx.putImageData(img, 0, 0);
  return { map: colourTex(cc, [6, 1]), roughnessMap: dataTex(greyCanvas(rough, n, n, 0, 1), [6, 1]), normalMap: dataTex(normalCanvas(h, n, n, 1.2), [6, 1]) };
}
/** Padded leather: a fine grain as a normal map, with a soft roughness. */
export function leatherMaps(n = 512) {
  const h = new Float32Array(n * n);
  const rough = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      const g = fbm(i, j, n, 64, 3, 91);
      const cell = Math.abs(fbm(i, j, n, 28, 2, 93) - 0.5) * 2;
      h[k] = g * 0.6 - cell * 0.35;
      rough[k] = 0.45 + g * 0.2;
    }
  }
  return { roughnessMap: dataTex(greyCanvas(rough, n, n, 0, 1), [10, 2]), normalMap: dataTex(normalCanvas(h, n, n, 1.6), [10, 2]) };
}

// ── the basketball: pebbled leather with black channels ────────────────────
export function ballMaps(n = 1024) {
  const w = n;
  const hh = n / 2;
  const [cc, cx] = canvas(w, hh);
  const h = new Float32Array(w * hh);
  const rough = new Float32Array(w * hh);
  const img = cx.createImageData(w, hh);
  // Channels in equirect space: the equator, two meridians, and two curved seams.
  const channel = (u: number, v: number) => {
    const lon = u * Math.PI * 2;
    const lat = (v - 0.5) * Math.PI;
    const d1 = Math.abs(lat) / Math.PI;
    const d2 = Math.min(Math.abs(Math.sin(lon)) * Math.cos(lat), 1) / Math.PI;
    // The curved seams: a tilted great-circle-ish band each side.
    const c = Math.sin(lon) * Math.cos(lat);
    const s3 = Math.abs(Math.abs(c) - 0.72) * 0.6;
    return Math.min(d1, d2, s3);
  };
  for (let j = 0; j < hh; j++) {
    for (let i = 0; i < w; i++) {
      const k = j * w + i;
      const pebble = Math.pow(1 - Math.abs(fbm(i, j * 2, w, 140, 1, 15) * 2 - 1), 3);
      const d = channel(i / w, j / hh);
      const groove = Math.max(0, 1 - d / 0.012);
      const s = 0.82 + pebble * 0.12 + fbm(i, j * 2, w, 8, 3, 17) * 0.12;
      if (groove > 0.35) {
        img.data[k * 4] = 22;
        img.data[k * 4 + 1] = 14;
        img.data[k * 4 + 2] = 10;
      } else {
        img.data[k * 4] = Math.round(255 * 0.8 * s);
        img.data[k * 4 + 1] = Math.round(255 * 0.36 * s);
        img.data[k * 4 + 2] = Math.round(255 * 0.12 * s);
      }
      img.data[k * 4 + 3] = 255;
      h[k] = pebble * 0.45 - groove * 1.2;
      rough[k] = 0.62 + pebble * 0.12 + groove * 0.1;
    }
  }
  cx.putImageData(img, 0, 0);
  return { map: colourTex(cc), roughnessMap: dataTex(greyCanvas(rough, w, hh, 0, 1)), normalMap: dataTex(normalCanvas(h, w, hh, 2.6)) };
}

// ── the mic's grille: a fine woven mesh, as an alpha map ───────────────────
export function grilleAlpha(n = 512) {
  const [c, x] = canvas(n, n);
  x.fillStyle = "#000";
  x.fillRect(0, 0, n, n);
  x.strokeStyle = "#fff";
  x.lineWidth = n / 95;
  const step = n / 40;
  for (let i = -n; i < 2 * n; i += step) {
    x.beginPath();
    x.moveTo(i, 0);
    x.lineTo(i + n, n);
    x.moveTo(i + n, 0);
    x.lineTo(i, n);
    x.stroke();
  }
  return dataTex(c, [1.6, 0.4]);
}
/** Brushed metal: fine directional streaks as a roughness map. */
export function brushedRoughness(n = 256) {
  const f = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) f[j * n + i] = 0.25 + fbm(i * 0.05, j * 4, n, 64, 2, 61) * 0.25;
  return dataTex(greyCanvas(f, n, n, 0, 1), [1, 2]);
}

// ── chips: rim spots and an inlaid face ────────────────────────────────────
export function chipMaps(base: string, spot: string, n = 256) {
  const [rc, rx] = canvas(n * 2, n / 8);
  rx.fillStyle = base;
  rx.fillRect(0, 0, n * 2, n / 8);
  rx.fillStyle = spot;
  for (let k = 0; k < 8; k++) rx.fillRect(k * (n / 4) + n / 16, 0, n / 10, n / 8);
  const [fc, fx] = canvas(n, n);
  fx.fillStyle = base;
  fx.fillRect(0, 0, n, n);
  fx.strokeStyle = spot;
  fx.lineWidth = n / 11;
  fx.setLineDash([n / 9, n / 7.5]);
  fx.beginPath();
  fx.arc(n / 2, n / 2, n / 2 - n / 22, 0, Math.PI * 2);
  fx.stroke();
  fx.setLineDash([]);
  fx.lineWidth = n / 90;
  fx.globalAlpha = 0.6;
  fx.beginPath();
  fx.arc(n / 2, n / 2, n * 0.3, 0, Math.PI * 2);
  fx.stroke();
  fx.globalAlpha = 1;
  return { rim: colourTex(rc), face: colourTex(fc) };
}

// ── playing cards: the site's royal flush in spades ────────────────────────
const SANS = '"Schibsted Grotesk Variable", system-ui, sans-serif';
export function playingCard(rank: string) {
  const W = 500;
  const H = 700;
  const [c, x] = canvas(W, H);
  x.fillStyle = "#f4f0e7";
  x.beginPath();
  x.roundRect(0, 0, W, H, 34);
  x.fill();
  x.strokeStyle = "rgba(20,18,14,0.14)";
  x.lineWidth = 4;
  x.beginPath();
  x.roundRect(14, 14, W - 28, H - 28, 26);
  x.stroke();
  x.fillStyle = "#141414";
  const corner = (flip: boolean) => {
    x.save();
    if (flip) {
      x.translate(W, H);
      x.rotate(Math.PI);
    }
    x.textAlign = "center";
    x.font = `700 92px ${SANS}`;
    x.fillText(rank, 62, 112);
    x.font = `78px ${SANS}`;
    x.fillText("\u2660", 62, 186);
    x.restore();
  };
  corner(false);
  corner(true);
  x.textAlign = "center";
  x.textBaseline = "middle";
  if (rank === "A") {
    x.font = `300px ${SANS}`;
    x.fillText("\u2660", W / 2, H / 2 + 10);
  } else if (rank === "10") {
    x.font = `82px ${SANS}`;
    const cols = [W * 0.34, W * 0.66];
    const rows = [0.2, 0.36, 0.52, 0.68];
    rows.forEach((ry) => cols.forEach((cx2) => x.fillText("\u2660", cx2, H * (ry + 0.06))));
    x.fillText("\u2660", W / 2, H * 0.34);
    x.fillText("\u2660", W / 2, H * 0.7);
  } else {
    // Court cards: a framed panel with the rank set large, no figure art.
    x.strokeStyle = "#a8823f";
    x.lineWidth = 6;
    x.strokeRect(W * 0.2, H * 0.18, W * 0.6, H * 0.64);
    x.font = `700 230px ${SANS}`;
    x.fillText(rank, W / 2, H / 2 - 20);
    x.font = `90px ${SANS}`;
    x.fillText("\u2660", W / 2, H * 0.7);
  }
  const t = colourTex(c);
  return t;
}

// ── projection: UVs from position, so a texture sits at true scale ─────────
/**
 * Box-projected UVs: each face takes its UV from the two axes its normal
 * doesn't point along, in world units times `scale`. A long block gets more
 * stone, not stretched stone; pieces of one material line up across seams.
 */
export function projectUVs(geo: THREE.BufferGeometry, scale: number, offset = new THREE.Vector3()) {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nor = geo.attributes.normal as THREE.BufferAttribute;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i) + offset.x;
    const py = pos.getY(i) + offset.y;
    const pz = pos.getZ(i) + offset.z;
    const ax = Math.abs(nor.getX(i));
    const ay = Math.abs(nor.getY(i));
    const az = Math.abs(nor.getZ(i));
    let u: number;
    let v: number;
    if (ax >= ay && ax >= az) {
      u = pz;
      v = py;
    } else if (ay >= az) {
      u = px;
      v = pz;
    } else {
      u = px;
      v = py;
    }
    uv[i * 2] = u * scale;
    uv[i * 2 + 1] = v * scale;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}
