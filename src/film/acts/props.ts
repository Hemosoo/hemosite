/** What gets thrown at you, place by place. Each is a closed solid with an inside. */
import * as THREE from "three";
import type { Tossed } from "../../blade/toss";
import type { PlaceScene } from "../../stage/types";
import { leafGeometry, leafMaterial } from "./leaf";

const paint = (w: number, h: number, f: (c: CanvasRenderingContext2D) => void) => {
  const e = document.createElement("canvas");
  e.width = w;
  e.height = h;
  f(e.getContext("2d")!);
  const t = new THREE.CanvasTexture(e);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
};
const rand = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const std = (env: THREE.Texture, o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: 1.3, side: THREE.DoubleSide, ...o });
/** Merge indexed pieces into one closed solid; what a piece lacks is filled with ones. */
function join(gs: THREE.BufferGeometry[]) {
  const r = new THREE.BufferGeometry(), names = new Map(gs.flatMap((g) => Object.entries(g.attributes).map(([k, a]) => [k, a.itemSize] as const))), ix: number[] = [];
  let o = 0;
  for (const g of gs) {
    for (const i of g.index!.array) ix.push(i + o);
    o += g.attributes.position.count;
  }
  for (const [k, size] of names) {
    const out = new Float32Array(o * size).fill(1);
    let at = 0;
    for (const g of gs) {
      const q = g.attributes[k];
      if (q) for (let i = 0; i < q.count; i++) for (let j = 0; j < size; j++) out[(at + i) * size + j] = q.getComponent(i, j);
      at += g.attributes.position.count;
    }
    r.setAttribute(k, new THREE.BufferAttribute(out, size));
  }
  r.setIndex(ix);
  return r;
}
const turned = (g: THREE.BufferGeometry) => {
  const i = g.index!.array, n = g.attributes.normal.array;
  for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]];
  for (let k = 0; k < n.length; k++) n[k] *= -1;
  return g;
};

/** Make it now, so that its first throw costs nothing, and hand back the same one each time. */
export function stock(p: PlaceScene, t: Tossed) {
  const m = new THREE.Mesh(t.g, t.mats);
  m.visible = false;
  p.scene.add(m);
  return () => t;
}
export const leaf = (): Tossed => {
  const m = leafMaterial();
  return { g: leafGeometry(0.13), mats: [m, m], face: new THREE.Euler(-0.3, 0.45, 0.3), spin: 5 };
};
/** A plain parcel: board on the outside, flutes where it's cut, nothing in it. */
export const parcel = (env: THREE.Texture): Tossed => {
  const r = rand(77), g = join([new THREE.BoxGeometry(0.27, 0.17, 0.2), turned(new THREE.BoxGeometry(0.258, 0.158, 0.188))]);
  const skin = paint(512, 512, (c) => {
    c.fillStyle = "#a97b4c";
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = `rgba(${r() < 0.5 ? "60,34,14" : "232,196,150"},${0.03 + r() * 0.06})`;
      c.fillRect(r() * 512, r() * 512, 10 + r() * 60, 1);
    }
    c.fillStyle = "rgba(214,186,140,.55)";
    c.fillRect(0, 222, 512, 68);
    c.fillStyle = "rgba(50,28,12,.5)";
    c.fillRect(0, 255, 512, 2);
  });
  const edge = paint(128, 64, (c) => {
    c.fillStyle = "#4b2f18";
    c.fillRect(0, 0, 128, 64);
    c.strokeStyle = "#d3a875";
    c.lineWidth = 9;
    for (let i = -1; i < 9; i++) {
      c.beginPath();
      c.moveTo(i * 16, 0);
      c.lineTo(i * 16 + 16, 64);
      c.stroke();
    }
  });
  edge.repeat.set(22, 22);
  return { g, mats: [std(env, { map: skin, roughness: 0.9 }), std(env, { map: edge, roughness: 1, color: "#ffe6c4" })], face: new THREE.Euler(0.5, 0.62, 0.12), spin: 6 };
};
/** A block of the hall's own concrete, stone all the way through. */
export const block = (env: THREE.Texture): Tossed => {
  const r = rand(31);
  const skin = paint(512, 512, (c) => {
    c.fillStyle = "#8d8b87";
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = `rgba(${r() < 0.5 ? "40,40,42" : "214,212,206"},${0.03 + r() * 0.05})`;
      c.beginPath();
      c.arc(r() * 512, r() * 512, 2 + r() * 26, 0, 7);
      c.fill();
    }
    for (let i = 0; i < 60; i++) {
      c.fillStyle = "rgba(26,26,28,.8)";
      c.beginPath();
      c.arc(r() * 512, r() * 512, 1 + r() * 3.4, 0, 7);
      c.fill();
    }
  });
  const stone = paint(512, 512, (c) => {
    c.fillStyle = "#77746f";
    c.fillRect(0, 0, 512, 512);
    const tones = ["#b9b2a4", "#5d5a58", "#8f7f6c", "#cfcabd", "#45474c", "#a08d78"];
    for (let i = 0; i < 520; i++) {
      const x = r() * 512, y = r() * 512, s = 4 + r() ** 2.4 * 30, n = 6 + Math.floor(r() * 4), a0 = r() * 7;
      c.fillStyle = tones[Math.floor(r() * tones.length)];
      c.beginPath();
      for (let j = 0; j < n; j++) {
        const a = a0 + (j / n) * Math.PI * 2, q = s * (0.7 + r() * 0.4);
        c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.8);
      }
      c.fill();
      c.strokeStyle = "rgba(30,28,26,.35)";
      c.stroke();
    }
  });
  stone.repeat.set(6, 6);
  const g = new THREE.BoxGeometry(0.17, 0.17, 0.17);
  g.clearGroups();
  return { g, mats: [std(env, { map: skin, roughness: 0.92 }), std(env, { map: stone, roughness: 0.55 })], face: new THREE.Euler(0.55, 0.7, 0.1), spin: 5 };
};
/** One leaf of a score, with nothing legible on it: staves and heads. */
export const score = (env: THREE.Texture): Tossed => {
  const r = rand(5), W = 0.2, H = 0.27, N = 14, g = new THREE.BoxGeometry(W, H, 0.0007, N, N, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / W, y = p.getY(i) / H;
    p.setZ(i, p.getZ(i) + 0.05 * (x + 0.25 * y) ** 2 + 0.012 * Math.sin(y * 5 + x * 2));
  }
  g.computeVertexNormals();
  g.clearGroups();
  const page = paint(600, 810, (c) => {
    c.fillStyle = "#efe8d6";
    c.fillRect(0, 0, 600, 810);
    c.fillStyle = c.strokeStyle = "#1a1714";
    for (let s = 0; s < 5; s++) {
      const y = 90 + s * 142;
      c.lineWidth = 3.4;
      for (let l = 0; l < 5; l++) {
        c.beginPath();
        c.moveTo(40, y + l * 17);
        c.lineTo(560, y + l * 17);
        c.stroke();
      }
      let x = 86, last: [number, number] | null = null;
      while (x < 535) {
        const ny = y + 68 - Math.floor(r() * 9) * 8.5;
        c.save();
        c.translate(x, ny);
        c.rotate(-0.35);
        c.beginPath();
        c.ellipse(0, 0, 12.5, 8.6, 0, 0, 7);
        c.fill();
        c.restore();
        c.lineWidth = 3.6;
        c.beginPath();
        c.moveTo(x + 10.8, ny - 4);
        c.lineTo(x + 10.8, ny - 56);
        c.stroke();
        if (last && r() < 0.5) {
          c.lineWidth = 9;
          c.beginPath();
          c.moveTo(last[0] + 9, last[1] - 54);
          c.lineTo(x + 12.6, ny - 54);
          c.stroke();
          last = null;
        } else last = [x, ny];
        x += 40 + r() * 36;
      }
    }
  });
  return { g, mats: [std(env, { map: page, roughness: 0.95, envMapIntensity: 1.15 }), std(env, { color: "#efe8d6" })], face: new THREE.Euler(-0.2, 0.35, 0.16), spin: 4 };
};
/** A clay chip, larger than life, with its ring moulded in and the clay layered through. */
export const chip = (env: THREE.Texture, colour = "#8e1f1c"): Tossed => {
  const R = 0.075, T = 0.017, pts = [[0, -T], [R * 0.72, -T], [R * 0.75, -T * 0.86], [R * 0.95, -T * 0.86], [R, -T * 0.6], [R, T * 0.6], [R * 0.95, T * 0.86], [R * 0.75, T * 0.86], [R * 0.72, T], [0, T]];
  // a turned profile, built by hand so that it closes
  const pos: number[] = [], uv: number[] = [], ix: number[] = [], S = 72;
  pts.forEach(([a, b], j) => {
    for (let i = 0; i <= S; i++) {
      const f = (i / S) * Math.PI * 2;
      pos.push(Math.cos(f) * a, b, Math.sin(f) * a);
      uv.push(i / S, j / (pts.length - 1));
    }
  });
  for (let j = 0; j < pts.length - 1; j++)
    for (let i = 0; i < S; i++) {
      const a = j * (S + 1) + i, b = a + 1, c = a + S + 1, d = c + 1;
      if (j) ix.push(a, c, b);
      if (j < pts.length - 2) ix.push(b, c, d);
      else ix.push(a, c, b);
    }
  const o = new THREE.BufferGeometry();
  o.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  o.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  o.setIndex(ix);
  const flat = o.toNonIndexed();
  flat.computeVertexNormals();
  flat.setIndex(Array.from({ length: flat.attributes.position.count }, (_, i) => i));
  const skin = paint(1024, 256, (c) => {
    c.fillStyle = colour;
    c.fillRect(0, 0, 1024, 256);
    c.fillStyle = "#e9e0cc";
    for (let i = 0; i < 8; i++) c.fillRect(i * 128 + 40, 28, 48, 200);
    c.fillStyle = "rgba(0,0,0,.18)";
    for (let i = 0; i < 64; i++) c.fillRect(i * 16, 236, 6, 20);
  });
  return { g: flat, mats: [std(env, { map: skin, roughness: 0.62 }), std(env, { color: "#d8ccb2", roughness: 0.9 })], face: new THREE.Euler(1.0, 0.2, 0.3), spin: 9 };
};
/** A ball is a skin around nothing. */
export const hollow = (mat: THREE.Material, env: THREE.Texture, r: number): Tossed => {
  const a = new THREE.SphereGeometry(r, 64, 40), b = turned(new THREE.SphereGeometry(r * 0.95, 48, 32)), g = join([a, b]);
  g.addGroup(0, a.index!.count, 0);
  g.addGroup(a.index!.count, b.index!.count, 1);
  return { g, mats: [mat, std(env, { color: "#2a1a12", roughness: 0.95, envMapIntensity: 0.8 })], face: new THREE.Euler(0.4, 0.5, 0.6), spin: 6 };
};
