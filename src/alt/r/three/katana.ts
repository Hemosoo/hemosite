/**
 * The sword, modelled: a curved blade with a ridge line, a misty tempered
 * edge with a wavy boundary, a gold collar, an oval iron guard with a gold
 * rim, and a grip wrapped in black cord over ivory. An original design.
 *
 * Local axes: +X runs from the grip to the tip; the cutting edge faces -Y;
 * Z is the blade's thickness. The origin is the middle of the grip, where
 * the hands would be, which is what the strike pivots about.
 */
import * as THREE from "three";

/** Blade length, from the collar to the tip. */
export const BLADE = 2.85;
/** Grip length. */
const GRIP = 0.92;
/** The grip's middle sits at the origin; the blade starts here. */
export const BLADE_START = GRIP / 2 + 0.17;
/** Where the tip is, from the origin. */
export const TIP = BLADE_START + BLADE;
/** How far the end of the grip is behind the middle of the grip (the sword's origin). */
export const POMMEL = GRIP / 2;

const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
};
const tex = (c: HTMLCanvasElement, srgb = true) => {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

/**
 * The tempered edge: u along the blade, v from the edge (0) to the ridge (1).
 * Misty pale steel near the edge, a soft wavy boundary, darker polished
 * steel above it. Returned as colour and as roughness (frosted where pale).
 */
function hamon() {
  const Wd = 1024;
  const Hd = 128;
  const [c, x] = canvas(Wd, Hd);
  const [rc, rx] = canvas(Wd, Hd);
  // The boundary, in v: a slow wave with smaller ones on it, rising near the tip.
  const edgeAt = (u: number) => {
    const w = 0.42 + 0.07 * Math.sin(u * 23) + 0.035 * Math.sin(u * 71 + 1.3) + 0.02 * Math.sin(u * 151);
    return Math.min(0.9, w + Math.max(0, u - 0.9) * 2.5);
  };
  for (let i = 0; i < Wd; i++) {
    const u = i / Wd;
    const b = edgeAt(u);
    const g = x.createLinearGradient(0, Hd, 0, 0);
    // y is flipped by the texture: canvas bottom is v = 0, the edge.
    g.addColorStop(0, "#f2f3f4");
    g.addColorStop(Math.max(0, b - 0.06), "#e3e6e9");
    g.addColorStop(b, "#b9bec4");
    g.addColorStop(Math.min(1, b + 0.05), "#8e949b");
    g.addColorStop(1, "#7d838a");
    x.fillStyle = g;
    x.fillRect(i, 0, 1, Hd);
    const r = rx.createLinearGradient(0, Hd, 0, 0);
    r.addColorStop(0, "#6e6e6e");
    r.addColorStop(b, "#5a5a5a");
    r.addColorStop(Math.min(1, b + 0.05), "#222");
    r.addColorStop(1, "#1c1c1c");
    rx.fillStyle = r;
    rx.fillRect(i, 0, 1, Hd);
  }
  // Fine activity along the boundary: bright specks.
  for (let k = 0; k < 900; k++) {
    const u = Math.random();
    const v = edgeAt(u) + (Math.random() - 0.5) * 0.08;
    x.fillStyle = `rgba(255,255,255,${0.15 + Math.random() * 0.35})`;
    x.fillRect(u * Wd, Hd - v * Hd, 1.2, 1.2);
  }
  return { map: tex(c), rough: tex(rc, false) };
}

/** The grip: black cord crossing in diamonds over ivory. */
function wrap() {
  const Wd = 512;
  const Hd = 128;
  const [c, x] = canvas(Wd, Hd);
  x.fillStyle = "#e9e2d2";
  x.fillRect(0, 0, Wd, Hd);
  // Ivory grain.
  for (let k = 0; k < 2500; k++) {
    x.fillStyle = `rgba(150,135,110,${Math.random() * 0.25})`;
    x.beginPath();
    x.arc(Math.random() * Wd, Math.random() * Hd, Math.random() * 1.6, 0, Math.PI * 2);
    x.fill();
  }
  const step = Wd / 8;
  x.fillStyle = "#121110";
  for (let i = -1; i <= 8; i++) {
    const x0 = i * step;
    // Two cords crossing, leaving a diamond of ivory between each crossing.
    x.beginPath();
    x.moveTo(x0, 0);
    x.lineTo(x0 + step * 0.36, 0);
    x.lineTo(x0 + step * 1.0, Hd / 2);
    x.lineTo(x0 + step * 0.36, Hd);
    x.lineTo(x0, Hd);
    x.lineTo(x0 + step * 0.64, Hd / 2);
    x.closePath();
    x.fill();
    x.beginPath();
    x.moveTo(x0 + step, 0);
    x.lineTo(x0 + step * 0.64, 0);
    x.lineTo(x0, Hd / 2);
    x.lineTo(x0 + step * 0.64, Hd);
    x.lineTo(x0 + step, Hd);
    x.lineTo(x0 + step * 0.36, Hd / 2);
    x.closePath();
    x.fill();
  }
  // A sheen on the cord.
  x.strokeStyle = "rgba(255,255,255,0.08)";
  x.lineWidth = 2;
  for (let i = -1; i <= 8; i++) {
    x.beginPath();
    x.moveTo(i * step + step * 0.18, 2);
    x.lineTo(i * step + step * 0.82, Hd / 2);
    x.stroke();
  }
  const t = tex(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** A four-point glint, for the light running down the blade. */
export function glintTexture() {
  const S = 128;
  const [c, x] = canvas(S, S);
  const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.12, "rgba(255,244,220,0.8)");
  g.addColorStop(0.4, "rgba(255,230,180,0.12)");
  g.addColorStop(1, "rgba(255,230,180,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, S, S);
  x.fillStyle = "rgba(255,250,240,0.9)";
  for (const [w, h] of [
    [S, 3],
    [3, S],
  ]) {
    const lg = x.createLinearGradient(S / 2 - w / 2, S / 2 - h / 2, S / 2 + w / 2, S / 2 + h / 2);
    lg.addColorStop(0, "rgba(255,250,240,0)");
    lg.addColorStop(0.5, "rgba(255,250,240,0.95)");
    lg.addColorStop(1, "rgba(255,250,240,0)");
    x.fillStyle = lg;
    x.fillRect(S / 2 - w / 2, S / 2 - h / 2, w, h);
  }
  return tex(c);
}

/** How far the blade has curved up off the straight, at a station along it. */
export const curveAt = (s: number) => 0.13 * s * s;

/** The blade's shape at a station along it (0 at the collar, 1 at the tip). */
function station(s: number) {
  const x = BLADE_START + s * BLADE;
  // Curvature: the back rises toward the tip, so the edge is on the outside of the curve.
  const yc = curveAt(s);
  const w = 0.158 - 0.04 * s;
  const spine = yc + w / 2;
  // The point: the edge sweeps up to meet the back over the last tenth.
  const K = 0.1;
  const k = Math.max(0, (s - (1 - K)) / K);
  const edge = yc - w / 2 + w * Math.pow(k, 1.7);
  const t = 0.026 * (1 - 0.55 * s) * (1 - 0.85 * Math.pow(k, 2));
  const ridge = spine - (spine - edge) * 0.3;
  return { x, spine, edge, ridge, t };
}

/**
 * The blade as five strips running its length: two tempered faces (edge to
 * ridge), two ridge faces (ridge to back), and the back. Each strip has its
 * own vertices, so the ridge is a crisp line while each face stays smooth
 * along its length.
 */
function bladeGeometry(): { faces: THREE.BufferGeometry; upper: THREE.BufferGeometry } {
  const N = 90;
  const strip = (pick: (st: ReturnType<typeof station>) => [[number, number], [number, number]], uvs: boolean) => {
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      const st = station(s);
      const [[ya, za], [yb, zb]] = pick(st);
      pos.push(st.x, ya, za, st.x, yb, zb);
      uv.push(s, 0, s, uvs ? 1 : 1);
      if (i < N) {
        const a = i * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  // Make each strip's winding face outward by ordering (a, b) consistently.
  const front = strip((st) => [[st.edge, 0], [st.ridge, st.t]], true);
  const back = strip((st) => [[st.ridge, -st.t], [st.edge, 0]], true);
  // Flip back's UV v so the edge is v=0 on both.
  const bu = back.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < bu.count; i++) bu.setY(i, i % 2 === 0 ? 1 : 0);
  const r1 = strip((st) => [[st.ridge, st.t], [st.spine, st.t * 0.45]], false);
  const r2 = strip((st) => [[st.spine, -st.t * 0.45], [st.ridge, -st.t]], false);
  const sp = strip((st) => [[st.spine, st.t * 0.45], [st.spine, -st.t * 0.45]], false);
  const merge = (gs: THREE.BufferGeometry[]) => {
    const pos: number[] = [];
    const nrm: number[] = [];
    const uv: number[] = [];
    for (const g of gs) {
      const ng = g.toNonIndexed();
      pos.push(...(ng.getAttribute("position").array as Float32Array));
      nrm.push(...(ng.getAttribute("normal").array as Float32Array));
      uv.push(...(ng.getAttribute("uv").array as Float32Array));
    }
    const m = new THREE.BufferGeometry();
    m.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    m.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
    m.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    return m;
  };
  return { faces: merge([front, back]), upper: merge([r1, r2, sp]) };
}

export interface Katana {
  group: THREE.Group;
  /** Just the blade, for the motion smear. */
  bladeGeo: THREE.BufferGeometry[];
  materials: THREE.Material[];
  setOpacity(o: number): void;
  /** Light the steel itself from within, in the aura's colour. */
  charge(c: THREE.Color, amount: number): void;
  dispose(): void;
}

export function makeKatana(): Katana {
  const group = new THREE.Group();
  const { faces, upper } = bladeGeometry();
  const h = hamon();
  const steelEdge = new THREE.MeshStandardMaterial({
    map: h.map,
    roughnessMap: h.rough,
    roughness: 1,
    metalness: 1,
    side: THREE.DoubleSide,
    envMapIntensity: 1.25,
  });
  const steelRidge = new THREE.MeshStandardMaterial({
    color: "#9ba1a8",
    roughness: 0.1,
    metalness: 1,
    side: THREE.DoubleSide,
    envMapIntensity: 1.4,
  });
  group.add(new THREE.Mesh(faces, steelEdge), new THREE.Mesh(upper, steelRidge));

  // The collar: gold, a little proud of the blade.
  const gold = new THREE.MeshStandardMaterial({ color: "#c9a25a", metalness: 1, roughness: 0.3 });
  const habaki = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.07), gold);
  habaki.position.set(BLADE_START - 0.05, 0, 0);
  group.add(habaki);

  // The guard: an oval iron plate with a gold rim.
  const iron = new THREE.MeshStandardMaterial({ color: "#2b2724", metalness: 0.7, roughness: 0.45 });
  const tsubaGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.04, 48);
  const tsuba = new THREE.Mesh(tsubaGeo, iron);
  tsuba.rotation.z = Math.PI / 2;
  tsuba.scale.set(1, 1, 0.82);
  tsuba.position.set(GRIP / 2 + 0.06, 0, 0);
  group.add(tsuba);
  const rimGeo = new THREE.TorusGeometry(0.21, 0.009, 8, 64);
  const rim = new THREE.Mesh(rimGeo, gold);
  rim.rotation.y = Math.PI / 2;
  rim.scale.set(0.82, 1, 1);
  rim.position.copy(tsuba.position);
  group.add(rim);

  // The grip: a flattened oval, wrapped.
  const wrapTex = wrap();
  wrapTex.repeat.set(1, 1);
  const gripGeo = new THREE.CylinderGeometry(0.052, 0.056, GRIP, 32, 1, false);
  const grip = new THREE.Mesh(gripGeo, new THREE.MeshStandardMaterial({ map: wrapTex, roughness: 0.75, metalness: 0 }));
  grip.rotation.z = Math.PI / 2;
  grip.scale.set(1, 1, 0.78);
  group.add(grip);
  // The cap at the end.
  const capGeo = new THREE.SphereGeometry(0.06, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const cap = new THREE.Mesh(capGeo, iron);
  cap.rotation.z = Math.PI / 2;
  cap.scale.set(1, 0.7, 0.8);
  cap.position.set(-GRIP / 2, 0, 0);
  group.add(cap);

  const materials = [steelEdge, steelRidge, gold, iron, grip.material as THREE.Material];
  for (const m of materials) m.transparent = true;
  const geos = [faces, upper, habaki.geometry, tsubaGeo, rimGeo, gripGeo, capGeo];
  return {
    group,
    bladeGeo: [faces, upper],
    materials,
    setOpacity(o) {
      for (const m of materials) m.opacity = o;
      group.visible = o > 0.005;
    },
    charge(c, amount) {
      for (const m of [steelEdge, steelRidge]) {
        m.emissive.copy(c);
        m.emissiveIntensity = amount;
      }
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      h.map.dispose();
      h.rough.dispose();
      wrapTex.dispose();
    },
  };
}
