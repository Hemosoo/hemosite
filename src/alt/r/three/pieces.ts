/**
 * The set pieces the line passes through, one per stop, lit and finished
 * like objects rather than drawings: stone, cardboard and tape, glass, steel,
 * felt. Each is built in its own frame, with the line running along local +z
 * through the origin, then placed at its station facing along the path.
 *
 * The cut: every piece is drawn twice, each copy clipped to one side of a
 * plane that contains the line, with the inside of the clipped surface lit
 * as a glowing cut face. Before the line arrives the two copies meet exactly
 * and read as one object; after, they slide apart along the plane's normal.
 */
import * as THREE from "three";
import { cardBack } from "../../g/three/textures";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ballMaps, brushedRoughness, chipMaps, colourTex, feltMaps, grilleAlpha, leatherMaps, parcelMaps, playingCard, projectUVs, stoneMaps, weaveNormal, woodMaps } from "./proc";
import { AIR, SwayMaterial } from "./sway";
import { CARD, GROUND_Y, rng } from "./world";

const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
};
const tex = (c: HTMLCanvasElement, repeat?: [number, number]) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
};
function noiseFill(x: CanvasRenderingContext2D, w: number, h: number, base: string, amt: number, seed: number) {
  x.fillStyle = base;
  x.fillRect(0, 0, w, h);
  const r = rng(seed);
  for (let i = 0; i < (w * h) / 18; i++) {
    const v = (r() - 0.5) * amt;
    x.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
    x.fillRect(r() * w, r() * h, 1 + r() * 2.5, 1 + r() * 2.5);
  }
}

export interface Piece {
  group: THREE.Group;
  /** Points to pin labels to, in the piece's frame. */
  anchors: THREE.Vector3[];
  /** Lights that belong to the piece (kept out of the cut copies). */
  lights: THREE.Light[];
  /**
   * Per-frame life. The piece is drawn as two cut copies, so the tick finds
   * its moving parts by name in both (`find`) rather than holding them.
   */
  tick?: (time: number, find: (name: string) => THREE.Object3D[]) => void;
  /** Ground offset in the piece's frame, if it stands on the ground. */
  ground?: number;
  /**
   * Parts that are never cut (drawn once, outside the cut copies): placed at
   * the station with the piece, shown and hidden with it.
   */
  loose?: THREE.Object3D;
  /** Driven by the stop's state each frame, after its lights are set (the Projects stack). */
  drive?: (state: StopState, find: (name: string) => THREE.Object3D[]) => void;
  /** Frees what the piece made beyond its meshes (textures it owns). */
  dispose?: () => void;
}

/** What a stop's own animation needs to know each frame. */
export interface StopState {
  time: number;
  /** 0..1: how far it has built itself as the sword neared. */
  build: number;
  /** 0..1: how far the slashes have collapsed the stack into one finished frame. */
  collapse: number;
  /** Per slash: a pulse as it lands (0..1, decaying). */
  pulses: number[];
  /** 0..1: the render complete (the warm light comes up). */
  complete: number;
  /** 0..1 through the hold, while this stop holds; 0 before, 1 after. */
  hold: number;
  /** Whether it is the current stop. */
  current: boolean;
}

// ── Penn ───────────────────────────────────────────────────────────────────
/**
 * A banner's cloth: the colour, the letters set down its length, a gold
 * fringe border, and a swallowtail cut at the foot (alpha, alpha-tested).
 */
function banner(text: string, colour: string) {
  const W = 256;
  const H = 896;
  const [c, x] = canvas(W, H);
  x.clearRect(0, 0, W, H);
  // The cloth, with a swallowtail notch at the foot.
  x.save();
  x.beginPath();
  x.moveTo(0, 0);
  x.lineTo(W, 0);
  x.lineTo(W, H);
  x.lineTo(W / 2, H - 120);
  x.lineTo(0, H);
  x.closePath();
  x.clip();
  noiseFill(x, W, H, colour, 0.1, text.length * 7);
  // Folds: soft vertical shading, as if the cloth hangs in gathers.
  for (let i = 0; i < W; i++) {
    const s = Math.sin((i / W) * Math.PI * 4) * 0.08;
    x.fillStyle = s > 0 ? `rgba(255,255,255,${s})` : `rgba(0,0,0,${-s})`;
    x.fillRect(i, 0, 1, H);
  }
  // Gold border and fringe.
  x.strokeStyle = "rgba(214,180,119,0.85)";
  x.lineWidth = 7;
  x.beginPath();
  x.moveTo(16, 16);
  x.lineTo(W - 16, 16);
  x.lineTo(W - 16, H - 40);
  x.lineTo(W / 2, H - 150);
  x.lineTo(16, H - 40);
  x.closePath();
  x.stroke();
  x.fillStyle = "rgba(255,255,255,0.94)";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.font = '700 124px "Schibsted Grotesk Variable", system-ui, sans-serif';
  const chars = text.split("");
  chars.forEach((ch, i) => x.fillText(ch, W / 2, 150 + i * ((H - 430) / Math.max(1, chars.length - 1))));
  x.restore();
  return tex(c);
}

/**
 * The Penn gate: a collegiate stone gate built course by course (each block
 * its own part, so the gate rises stone by stone). Limestone with veins,
 * pits and worn arrises; a lintel of three blocks with a proud keystone; a
 * frieze with dentils, a cornice and a low pediment with a carved roundel.
 * Red and blue banners hang from an iron rod in the opening and ripple in
 * the grove's air.
 */
export function arch(): Piece {
  const g = new THREE.Group();
  const sm = stoneMaps(4, 512);
  const stone = new THREE.MeshStandardMaterial({
    color: "#d8cfbf",
    map: sm.map,
    roughnessMap: sm.roughnessMap,
    normalMap: sm.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 1,
    metalness: 0,
  });
  // Plinths and the cornice: the same stone, a shade darker with weather.
  const weathered = stone.clone();
  weathered.color.set("#b6ac9b");
  const r = rng(17);
  const block = (w: number, h: number, d: number, x: number, y: number, z: number, mat = stone, rad = 0.035) => {
    const geo = new RoundedBoxGeometry(w, h, d, 3, rad);
    projectUVs(geo, 0.8, new THREE.Vector3(x * 1.7, y * 1.3, z));
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };
  for (const side of [-1, 1]) {
    const x = side * 1.35;
    block(0.92, 0.28, 0.92, x, -1.77, 0, weathered, 0.05);
    block(0.76, 0.12, 0.76, x, -1.57, 0, stone, 0.04);
    // The shaft, in five courses, each a hair off true.
    const lo = -1.51;
    const hi = 1.78;
    const n = 5;
    const step = (hi - lo) / n;
    for (let k = 0; k < n; k++) {
      const m = block(0.58, step - 0.016, 0.58, x + (r() - 0.5) * 0.012, lo + step * (k + 0.5), (r() - 0.5) * 0.012);
      m.rotation.y = (r() - 0.5) * 0.02;
    }
    block(0.64, 0.06, 0.64, x, 1.81, 0, stone, 0.02);
    block(0.84, 0.16, 0.84, x, 1.92, 0, weathered, 0.04);
  }
  // The lintel: two long blocks and a proud keystone between them.
  block(1.35, 0.46, 0.72, -1.155, 2.23, 0);
  block(1.35, 0.46, 0.72, 1.155, 2.23, 0);
  block(0.9, 0.54, 0.8, 0, 2.24, 0, weathered, 0.04);
  block(3.9, 0.07, 0.8, 0, 2.5, 0, stone, 0.015);
  // Dentils under the cornice, front and back: one mesh.
  {
    const parts: THREE.BufferGeometry[] = [];
    for (const zz of [0.43, -0.43])
      for (let k = 0; k < 24; k++) {
        const d = new THREE.BoxGeometry(0.07, 0.06, 0.06);
        d.translate(-1.84 + k * 0.16, 2.5, zz);
        parts.push(d);
      }
    const geo = mergeGeometries(parts)!;
    parts.forEach((p) => p.dispose());
    projectUVs(geo, 0.8);
    const m = new THREE.Mesh(geo, stone);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  block(4.06, 0.13, 0.94, 0, 2.6, 0, weathered, 0.03);
  // A low pediment, and a carved roundel in its face.
  {
    const s = new THREE.Shape();
    s.moveTo(-1.98, 0);
    s.lineTo(1.98, 0);
    s.lineTo(0, 0.42);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.82, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
    geo.translate(0, 2.665, -0.41);
    projectUVs(geo, 0.8);
    const m = new THREE.Mesh(geo, stone);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 10, 40), weathered);
    ring.position.set(0, 2.82, 0.43);
    ring.castShadow = true;
    g.add(ring);
    const ring2 = ring.clone();
    ring2.position.z = -0.43;
    g.add(ring2);
  }
  // The rod the banners hang from, with finials.
  const iron = new THREE.MeshStandardMaterial({ color: "#1a1a1c", roughness: 0.45, metalness: 0.85 });
  {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 2.18, 12), iron);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, 1.985, -0.42);
    rod.castShadow = true;
    g.add(rod);
  }
  // Each banner is two single-sided faces back to back, so it reads the
  // right way round from either side; the cloth ripples in the air.
  const bannerGeo = new THREE.PlaneGeometry(0.62, 2.1, 10, 36);
  bannerGeo.translate(0, -1.05, 0);
  const weave = weaveNormal();
  const makeBanner = (text: string, colour: string, glow: number) => {
    const map = banner(text, colour);
    const mat = new SwayMaterial(
      { map, emissiveMap: map, emissive: new THREE.Color("#ffffff"), emissiveIntensity: glow, roughness: 0.82, normalMap: weave, normalScale: new THREE.Vector2(0.5, 0.5), alphaTest: 0.5 },
      "banner",
      0.07,
      0,
      2.1
    );
    mat.userData.noInner = true;
    const b = new THREE.Group();
    const front = new THREE.Mesh(bannerGeo, mat);
    const back = new THREE.Mesh(bannerGeo, mat);
    back.rotation.y = Math.PI;
    back.position.z = -0.004;
    front.castShadow = back.castShadow = true;
    b.add(front, back);
    return b;
  };
  // The name itself is in the scene as 3D letters; the banners carry the degree and the year.
  const b1 = makeBanner("BSE", "#990000", 0.22);
  b1.name = "b1";
  b1.position.set(0.72, 1.96, -0.44);
  const b2 = makeBanner("’27", "#011F5B", 0.3);
  b2.name = "b2";
  b2.position.set(-0.72, 1.96, -0.44);
  g.add(b1, b2);
  return {
    group: g,
    anchors: [new THREE.Vector3(0, 2.7, 0)],
    lights: [],
    tick: (t, find) => {
      AIR.uTime.value = t;
      find("b1").forEach((o) => (o.rotation.x = Math.sin(t * 0.9) * 0.05));
      find("b2").forEach((o) => (o.rotation.x = Math.sin(t * 0.8 + 1) * 0.05));
    },
  };
}

// ── Amazon ─────────────────────────────────────────────────────────────────
/**
 * The stack: parcels in the brand's dark ink with orange tape (colours and a
 * generic box only: no logo). Beveled board, fibre and flutes in the normal
 * map, glossy tape, a shipping label. The children's count and order are a
 * contract with the Amazon routines (they cut parcels by index).
 */
export function parcels(): Piece {
  const g = new THREE.Group();
  const pm = parcelMaps(512);
  const mat = new THREE.MeshStandardMaterial({
    map: pm.map,
    emissiveMap: pm.emissiveMap,
    emissive: new THREE.Color("#ff9900"),
    emissiveIntensity: 0.14,
    roughnessMap: pm.roughnessMap,
    roughness: 1,
    normalMap: pm.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    metalness: 0,
  });
  const parcel = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(w, h, d) * 0.045), mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  const r = rng(33);
  const anchors: THREE.Vector3[] = [];
  let y = -2.3;
  const layers = [
    [1.15, 2],
    [1.0, 2],
    [0.95, 2],
    [0.9, 1],
    [0.8, 2],
    [0.7, 1],
  ];
  layers.forEach(([s, n], li) => {
    for (let k = 0; k < n; k++) {
      const w = s * (0.9 + r() * 0.2);
      const h = s * (0.75 + r() * 0.15);
      const m = parcel(w, h, s * (0.85 + r() * 0.2), (k - (n - 1) / 2) * w * 0.95 + (r() - 0.5) * 0.15, y + h / 2, (r() - 0.5) * 0.3);
      m.rotation.y = (r() - 0.5) * 0.5;
      g.add(m);
      if ((li === 1 && k === 0) || (li === 3 && k === 0) || (li === 5 && k === 0)) anchors.push(m.position.clone().add(new THREE.Vector3(w * 0.5, h * 0.3, 0)));
    }
    y += s * 0.82;
  });
  const lamp = new THREE.PointLight("#ff9a2a", 18, 9, 2);
  lamp.position.set(0, 0.2, -1.4);
  // Loose parcels drifting round the tower.
  for (let k = 0; k < 7; k++) {
    const s = 0.25 + r() * 0.3;
    const m = parcel(s, s * 0.8, s, Math.cos(k * 0.9) * (2.4 + r()), -1 + r() * 3.4, Math.sin(k * 0.9) * (2.4 + r()));
    m.rotation.set(r() * 3, r() * 3, r() * 3);
    m.name = "loose";
    m.userData = { k, y: m.position.y, rx: m.rotation.x, ry: m.rotation.y };
    g.add(m);
  }
  return {
    group: g,
    anchors,
    lights: [lamp],
    tick: (t, find) => {
      find("loose").forEach((m) => {
        const d = m.userData as { k: number; y: number; rx: number; ry: number };
        m.rotation.x = d.rx + t * (0.12 + d.k * 0.02);
        m.rotation.y = d.ry + t * 0.18;
        m.position.y = d.y + Math.sin(t * 0.6 + d.k) * 0.12;
      });
    },
  };
}

// ── A cappella: a stage microphone on a stand, under a spotlight ───────────
/**
 * A classic stage mic, read in silhouette from across the grove: a mesh
 * grille capsule over a dark core with a gold diaphragm, a gold band, a satin
 * body with an on-air light, held in a shock-mount ring on elastic cords, on
 * a yoke and a weighted stand. A cable curls from the connector to the floor.
 * It stands on a low round stage edged with a strip of light, in a spotlight's
 * visible beam.
 */
export function mic(stationY: number): Piece {
  const g = new THREE.Group();
  const ground = GROUND_Y - stationY;
  const brushed = brushedRoughness();
  const steel = new THREE.MeshStandardMaterial({ color: "#2c2e33", roughness: 1, roughnessMap: brushed, metalness: 0.9 });
  const chrome = new THREE.MeshStandardMaterial({ color: "#dde1e6", roughness: 0.12, metalness: 1 });
  const gold = new THREE.MeshStandardMaterial({ color: "#c9a25a", roughness: 0.22, metalness: 1 });
  const satin = new THREE.MeshStandardMaterial({ color: "#16171b", roughness: 0.34, metalness: 0.75 });
  const rubber = new THREE.MeshStandardMaterial({ color: "#0b0b0c", roughness: 0.85, metalness: 0 });
  const lacquer = new THREE.MeshStandardMaterial({ color: "#121015", roughness: 0.28, metalness: 0.2 });
  const shadowy = (m: THREE.Mesh) => ((m.castShadow = m.receiveShadow = true), m);
  // The stage: a low round riser, edged with a strip of light.
  const stageH = 0.09;
  const riser = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.3, stageH, 72), lacquer));
  riser.position.y = ground + stageH / 2;
  g.add(riser);
  const strip = new THREE.Mesh(new THREE.TorusGeometry(1.27, 0.012, 8, 120), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 0.3, 0.62), toneMapped: false }));
  strip.rotation.x = Math.PI / 2;
  strip.position.y = ground + stageH * 0.55;
  g.add(strip);
  const floor = ground + stageH;
  // The stand: a weighted base, a lower tube, a clutch, an upper tube.
  const base = shadowy(
    new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.5, 0),
          new THREE.Vector2(0.52, 0.018),
          new THREE.Vector2(0.5, 0.045),
          new THREE.Vector2(0.34, 0.085),
          new THREE.Vector2(0.11, 0.12),
          new THREE.Vector2(0.065, 0.16),
          new THREE.Vector2(0, 0.16),
        ],
        64
      ),
      steel
    )
  );
  base.position.y = floor;
  g.add(base);
  const pivotY = -1.5;
  const clutchY = floor + 0.16 + (pivotY - floor - 0.16) * 0.55;
  const lower = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, clutchY - (floor + 0.16), 20), chrome));
  lower.position.y = (clutchY + floor + 0.16) / 2;
  g.add(lower);
  const clutch = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.1, 24), satin));
  clutch.position.y = clutchY;
  g.add(clutch);
  const upper = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, pivotY - clutchY, 16), chrome));
  upper.position.y = (pivotY + clutchY) / 2;
  g.add(upper);
  // The head: everything above the yoke's pivot, tipped toward the room.
  const head = new THREE.Group();
  head.position.y = pivotY;
  // Modelled about the yoke's pivot at a slim scale, then set a size up so it
  // reads from across the grove.
  const body = new THREE.Group();
  body.scale.setScalar(1.45);
  head.add(body);
  const P = 0.95; // modelled with the pivot at y = -0.95
  const hadd = (m: THREE.Mesh, y: number) => {
    m.position.y += y + P;
    shadowy(m);
    body.add(m);
    return m;
  };
  // The grille: a woven mesh over a dark core.
  const grilleMat = new THREE.MeshStandardMaterial({ color: "#c9ced5", roughness: 0.3, metalness: 1, alphaMap: grilleAlpha(), alphaTest: 0.5, side: THREE.DoubleSide });
  grilleMat.userData.noInner = true;
  hadd(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.3, 56, 1, true), grilleMat), 0.15);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.19, 56, 24, 0, Math.PI * 2, 0, Math.PI / 2), grilleMat);
  hadd(dome, 0.3);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.28, 32), new THREE.MeshStandardMaterial({ color: "#060607", roughness: 0.9 }));
  hadd(core, 0.15);
  const coreTop = new THREE.Mesh(new THREE.SphereGeometry(0.165, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), core.material as THREE.Material);
  hadd(coreTop, 0.29);
  for (const yy of [0.0, 0.3]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.008, 8, 56), chrome);
    ring.rotation.x = Math.PI / 2;
    hadd(ring, yy);
  }
  hadd(new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.195, 0.05, 56), gold), -0.02);
  // The body, its badge and its on-air light.
  hadd(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.145, 0.55, 56), satin), -0.32);
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.01), gold);
  badge.position.z = 0.165;
  hadd(badge, -0.2);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.5, 0.35), toneMapped: false }));
  led.position.z = 0.168;
  body.add(led);
  led.position.y = -0.29 + P;
  hadd(new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.1, 0.16, 48), satin), -0.67);
  hadd(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 24), chrome), -0.79);
  // The shock mount: a ring on elastic cords, on a yoke down to the stand.
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.017, 12, 72), steel);
  ring.rotation.x = Math.PI / 2;
  hadd(ring, -0.33);
  const elastic = new THREE.MeshStandardMaterial({ color: "#26262b", roughness: 0.7 });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const from = new THREE.Vector3(Math.cos(a) * 0.27, -0.33 + (k % 2 ? 0.05 : -0.05) + P, Math.sin(a) * 0.27);
    const to = new THREE.Vector3(Math.cos(a + 0.35) * 0.152, -0.33 + (k % 2 ? -0.07 : 0.07) + P, Math.sin(a + 0.35) * 0.152);
    const len = from.distanceTo(to);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, len, 6), elastic);
    cord.position.copy(from).add(to).multiplyScalar(0.5);
    cord.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    shadowy(cord);
    body.add(cord);
  }
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.62, 0.045), steel);
    arm.position.x = sx * 0.27;
    hadd(arm, -0.64);
  }
  hadd(new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.04, 0.045), steel), -0.95);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 20), satin);
  knob.rotation.z = Math.PI / 2;
  knob.position.x = 0.32;
  hadd(knob, -0.95);
  head.rotation.x = 0.18;
  head.name = "head";
  g.add(head);
  // The cable, from the connector down behind the stand and across the stage.
  {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, pivotY + 0.15, 0.06),
      new THREE.Vector3(0.05, pivotY - 0.08, 0.13),
      new THREE.Vector3(0.07, (pivotY + floor) / 2, 0.1),
      new THREE.Vector3(0.09, floor + 0.45, 0.09),
      new THREE.Vector3(0.3, floor + 0.05, 0.22),
      new THREE.Vector3(0.75, floor + 0.02, 0.48),
      new THREE.Vector3(1.2, floor + 0.02, 0.4),
    ]);
    const cable = shadowy(new THREE.Mesh(new THREE.TubeGeometry(c, 160, 0.016, 8, false), rubber));
    g.add(cable);
  }
  // The spot: a light, and the beam you can see in the haze, with dust in it.
  const spot = new THREE.SpotLight("#ffd9cf", 40, 12, 0.32, 0.6, 1.5);
  spot.position.set(0, 4.5, 0.4);
  spot.target.position.set(0, 0, 0);
  g.add(spot.target);
  const beamH = 4.7 - ground;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 1.6, beamH, 48, 1, true),
    new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform float uTime;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        void main(){
          float edge = pow(max(sin(vUv.x * 3.14159 * 2.0) * 0.5 + 0.5, 0.0), 0.6);
          float a = mix(0.015, 0.11, vUv.y) * (0.8 + 0.2 * sin(uTime * 0.7 + vUv.x * 12.0));
          vec2 g = vec2(vUv.x * 90.0, vUv.y * 60.0 + uTime * 0.6);
          float dust = step(0.985, h(floor(g))) * 0.6;
          a += dust * a;
          gl_FragColor = vec4(vec3(1.0, 0.86, 0.82) * a * (0.7 + 0.3 * edge), a);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  beam.position.set(0, 4.7 - beamH / 2, 0.3);
  beam.name = "beam";
  g.add(beam);
  return {
    group: g,
    anchors: [new THREE.Vector3(0.4, 0.4, 0)],
    lights: [spot],
    ground,
    tick: (t, find) => {
      find("beam").forEach((o) => (((o as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uTime.value = t));
      find("head").forEach((o) => (o.rotation.z = Math.sin(t * 0.5) * 0.025));
    },
  };
}

// ── Basketball: a hoop and ball ────────────────────────────────────────────
/**
 * A regulation-look goal: glass backboard in an aluminium frame with its
 * painted border and shooter's square, padding along the foot, a rim on a
 * bracket with struts, a nylon net of real strands in the diamond weave that
 * swings in the air, an arm back to a padded pole. The ball is pebbled
 * leather with black channels.
 */
export function hoop(stationY: number): Piece {
  const g = new THREE.Group();
  const ground = GROUND_Y - stationY;
  const shadowy = (m: THREE.Mesh) => ((m.castShadow = m.receiveShadow = true), m);
  const bm = ballMaps(1024);
  const ball = shadowy(new THREE.Mesh(new THREE.SphereGeometry(0.24, 72, 48), new THREE.MeshStandardMaterial({ map: bm.map, roughnessMap: bm.roughnessMap, roughness: 1, normalMap: bm.normalMap, normalScale: new THREE.Vector2(0.8, 0.8) })));
  ball.name = "ball";
  g.add(ball);
  const rimY = -0.38;
  const rimZ = -0.05;
  const rimR = 0.46;
  const orange = new THREE.MeshStandardMaterial({ color: "#d9501a", roughness: 0.42, metalness: 0.35 });
  const rim = shadowy(new THREE.Mesh(new THREE.TorusGeometry(rimR, 0.022, 16, 120), orange));
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, rimY, rimZ);
  g.add(rim);
  // The net: strands from hooks on the rim, crossing into diamonds, narrowing.
  {
    const rows = 4;
    const cols = 12;
    const node = (k: number, j: number) => {
      const a = ((j + k * 0.5) / cols) * Math.PI * 2;
      const rr = rimR * (1 - 0.13 * k) - 0.01;
      return new THREE.Vector3(Math.cos(a) * rr, rimY - 0.02 - k * 0.15, Math.sin(a) * rr + rimZ);
    };
    const parts: THREE.BufferGeometry[] = [];
    const strand = (a: THREE.Vector3, b: THREE.Vector3) => {
      const len = a.distanceTo(b);
      const s = new THREE.CylinderGeometry(0.0065, 0.0065, len, 5, 1, true);
      const m = new THREE.Matrix4().compose(
        a.clone().add(b).multiplyScalar(0.5),
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()),
        new THREE.Vector3(1, 1, 1)
      );
      s.applyMatrix4(m);
      parts.push(s);
    };
    for (let k = 0; k < rows; k++)
      for (let j = 0; j < cols; j++) {
        strand(node(k, j), node(k + 1, j));
        strand(node(k, j), node(k + 1, j - 1));
      }
    // The bottom ring of the net, where it gathers.
    for (let j = 0; j < cols; j++) strand(node(rows, j), node(rows, j + 1));
    const geo = mergeGeometries(parts)!;
    parts.forEach((p) => p.dispose());
    const netMat = new SwayMaterial({ color: "#f1efe9", roughness: 0.9, side: THREE.DoubleSide }, "net", 0.035, rimY, 0.65);
    netMat.userData.noInner = true;
    const net = new THREE.Mesh(geo, netMat);
    net.castShadow = true;
    g.add(net);
  }
  // The backboard: glass, its painted lines, an aluminium frame, padding.
  const boardY = rimY + 0.48;
  const boardZ = 0.62;
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 1.05, 0.03),
    new THREE.MeshPhysicalMaterial({ color: "#d6e8f2", transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.4 })
  );
  glass.position.set(0, boardY, boardZ);
  g.add(glass);
  const [lc, lx] = canvas(900, 525);
  lx.clearRect(0, 0, 900, 525);
  lx.strokeStyle = "#ffffff";
  lx.lineWidth = 20;
  lx.strokeRect(14, 14, 872, 497);
  lx.lineWidth = 15;
  lx.strokeRect(318, 245, 264, 200);
  const lines = tex(lc);
  const lineMat = new THREE.MeshStandardMaterial({ map: lines, alphaTest: 0.5, roughness: 0.5 });
  lineMat.userData.noInner = true;
  const lineGeo = new THREE.PlaneGeometry(1.76, 1.02);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(lineGeo, lineMat);
    p.position.set(0, boardY, boardZ + s * 0.017);
    if (s < 0) p.rotation.y = Math.PI;
    g.add(p);
  }
  const alu = new THREE.MeshStandardMaterial({ color: "#a9afb6", roughness: 0.32, metalness: 0.9 });
  const bar = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material = alu) => {
    const mesh = shadowy(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.3), m));
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  bar(1.9, 0.06, 0.06, 0, boardY + 0.555, boardZ);
  bar(1.9, 0.06, 0.06, 0, boardY - 0.555, boardZ);
  bar(0.06, 1.17, 0.06, -0.92, boardY, boardZ);
  bar(0.06, 1.17, 0.06, 0.92, boardY, boardZ);
  const pad = new THREE.MeshStandardMaterial({ color: "#14254a", roughness: 0.75 });
  bar(1.94, 0.09, 0.1, 0, boardY - 0.61, boardZ, pad);
  // The bracket: a housing on the board, struts to the rim.
  const steel = new THREE.MeshStandardMaterial({ color: "#20252b", roughness: 0.4, metalness: 0.7 });
  bar(0.26, 0.16, 0.06, 0, rimY + 0.03, boardZ - 0.045, orange);
  for (const sx of [-1, 1]) {
    const a = new THREE.Vector3(sx * 0.14, rimY - 0.005, rimZ + rimR - 0.02);
    const b = new THREE.Vector3(sx * 0.1, rimY - 0.11, boardZ - 0.06);
    const len = a.distanceTo(b);
    const strut = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, len, 10), orange));
    strut.position.copy(a).add(b).multiplyScalar(0.5);
    strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    g.add(strut);
    const plate = new THREE.Vector3(sx * 0.12, rimY, rimZ + rimR - 0.01);
    const tab = shadowy(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.08), orange));
    tab.position.copy(plate);
    g.add(tab);
  }
  // The arm back to the pole: two rails and a brace.
  const poleZ = 1.5;
  bar(0.06, 0.06, poleZ - boardZ, 0, rimY + 0.62, (poleZ + boardZ) / 2, steel);
  bar(0.06, 0.06, poleZ - boardZ, 0, rimY + 0.3, (poleZ + boardZ) / 2, steel);
  {
    const a = new THREE.Vector3(0, rimY + 0.3, boardZ + 0.05);
    const b = new THREE.Vector3(0, rimY + 0.62, poleZ - 0.05);
    const brace = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, a.distanceTo(b), 10), steel));
    brace.position.copy(a).add(b).multiplyScalar(0.5);
    brace.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    g.add(brace);
  }
  const poleH = rimY + 0.66 - ground;
  const pole = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, poleH, 24), steel));
  pole.position.set(0, ground + poleH / 2, poleZ);
  g.add(pole);
  const wrap = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.3, 32), pad));
  wrap.position.set(0, ground + 0.65, poleZ);
  g.add(wrap);
  bar(0.7, 0.05, 0.7, 0, ground + 0.025, poleZ, steel);
  const light = new THREE.PointLight("#9fd0ff", 9, 7, 2);
  light.position.set(-1.2, 1.2, -1.2);
  return {
    group: g,
    anchors: [new THREE.Vector3(0.28, 0.2, 0)],
    lights: [light],
    ground,
    tick: (t, find) => {
      AIR.uTime.value = t;
      find("ball").forEach((o) => {
        o.rotation.y = t * 0.4;
        o.position.y = Math.sin(t * 1.3) * 0.03;
      });
    },
  };
}

// ── Poker: an oval card table under a pendant lamp ─────────────────────────
/** A closed ellipse in the xz-plane at height y. */
class Ellipse3 extends THREE.Curve<THREE.Vector3> {
  rx: number;
  rz: number;
  y: number;
  constructor(rx: number, rz: number, y: number) {
    super();
    this.rx = rx;
    this.rz = rz;
    this.y = y;
  }
  getPoint(t: number, out = new THREE.Vector3()) {
    const a = t * Math.PI * 2;
    return out.set(Math.cos(a) * this.rx, this.y, Math.sin(a) * this.rz);
  }
}
const ellipseShape = (rx: number, rz: number) => {
  const s = new THREE.Shape();
  s.absellipse(0, 0, rx, rz, 0, Math.PI * 2, false, 0);
  return s;
};

/** A chip stack as one mesh: per-chip jitter baked in, rim and face from one atlas. */
function chipStack(n: number, base: string, spot: string, topY: number) {
  const cm = chipMaps(base, spot);
  // One atlas: left half the rim strip, right half the face.
  const [ac, ax] = canvas(512, 256);
  ax.drawImage(cm.rim.image as HTMLCanvasElement, 0, 0, 256, 256);
  ax.drawImage(cm.face.image as HTMLCanvasElement, 256, 0, 256, 256);
  cm.rim.dispose();
  cm.face.dispose();
  const r = rng(n * 13 + base.length);
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < n; k++) {
    const c = new THREE.CylinderGeometry(0.13, 0.13, 0.028, 40);
    // Groups: 0 the side, 1 the top, 2 the bottom; each owns its vertices.
    const uv = c.attributes.uv as THREE.BufferAttribute;
    const idx = c.index!;
    const done = new Set<number>();
    c.groups.forEach((gr, gi) => {
      for (let q = gr.start; q < gr.start + gr.count; q++) {
        const v = idx.getX(q);
        if (done.has(v)) continue;
        done.add(v);
        uv.setXY(v, (gi === 0 ? 0 : 0.5) + uv.getX(v) * 0.5, uv.getY(v));
      }
    });
    c.clearGroups();
    c.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3((r() - 0.5) * 0.012, topY + 0.065 + k * 0.0295, (r() - 0.5) * 0.012), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6), new THREE.Vector3(1, 1, 1)));
    parts.push(c);
  }
  const geo = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: colourTex(ac), roughness: 0.42, metalness: 0.04 }));
  m.castShadow = m.receiveShadow = true;
  m.name = "chips";
  return m;
}

export function table(stationY: number): Piece {
  const g = new THREE.Group();
  const ground = GROUND_Y - stationY;
  const topY = -0.52;
  const RX = 2.3;
  const RZ = 1.55;
  const shadowy = (m: THREE.Mesh) => ((m.castShadow = m.receiveShadow = true), m);
  // The felt: nap, a pool of light, the betting line and the board's spots.
  const fm = feltMaps(1024);
  const feltGeo = new THREE.ShapeGeometry(ellipseShape(RX - 0.14, RZ - 0.14), 96);
  {
    const uv = feltGeo.attributes.uv as THREE.BufferAttribute;
    const pos = feltGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / (2 * RX) + 0.5, pos.getY(i) / (2 * RZ) + 0.5);
  }
  const felt = new THREE.Mesh(
    feltGeo,
    new THREE.MeshPhysicalMaterial({ map: fm.map, normalMap: fm.normalMap, normalScale: new THREE.Vector2(0.45, 0.45), roughness: 0.96, sheen: 1, sheenColor: new THREE.Color("#3aa577"), sheenRoughness: 0.65 })
  );
  felt.rotation.x = -Math.PI / 2;
  felt.position.y = topY + 0.05;
  felt.receiveShadow = true;
  g.add(felt);
  // The body under the felt: a dark wood apron.
  const wm = woodMaps();
  const wood = new THREE.MeshPhysicalMaterial({ map: wm.map, roughnessMap: wm.roughnessMap, normalMap: wm.normalMap, normalScale: new THREE.Vector2(0.4, 0.4), roughness: 1, clearcoat: 1, clearcoatRoughness: 0.12 });
  {
    const geo = new THREE.ExtrudeGeometry(ellipseShape(RX, RZ), { depth: 0.16, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 96 });
    geo.rotateX(Math.PI / 2);
    geo.translate(0, topY + 0.025, 0);
    g.add(shadowy(new THREE.Mesh(geo, wood)));
  }
  // The racetrack: a ring of lacquered wood between felt and rail.
  {
    const s = ellipseShape(RX - 0.0, RZ - 0.0);
    s.holes.push(new THREE.Path().absellipse(0, 0, RX - 0.15, RZ - 0.15, 0, Math.PI * 2, true, 0));
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false, curveSegments: 120 });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, topY + 0.052, 0);
    g.add(shadowy(new THREE.Mesh(geo, wood)));
  }
  // The rail: padded leather all the way round.
  const lm = leatherMaps();
  const leather = new THREE.MeshPhysicalMaterial({ color: "#1d1512", roughnessMap: lm.roughnessMap, roughness: 1, normalMap: lm.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), clearcoat: 0.3, clearcoatRoughness: 0.4 });
  g.add(shadowy(new THREE.Mesh(new THREE.TubeGeometry(new Ellipse3(RX + 0.06, RZ + 0.06, topY + 0.1), 240, 0.12, 20, true), leather)));
  // Two pedestals with feet.
  const iron = new THREE.MeshStandardMaterial({ color: "#16110e", roughness: 0.5, metalness: 0.4 });
  for (const sx of [-1, 1]) {
    const h = topY - 0.12 - ground;
    const ped = shadowy(
      new THREE.Mesh(
        new THREE.LatheGeometry(
          [new THREE.Vector2(0.42, 0), new THREE.Vector2(0.44, 0.05), new THREE.Vector2(0.16, 0.14), new THREE.Vector2(0.1, h * 0.5), new THREE.Vector2(0.14, h - 0.06), new THREE.Vector2(0.3, h)],
          40
        ),
        iron
      )
    );
    ped.position.set(sx * 1.05, ground, 0);
    g.add(ped);
  }
  // Chips: a tall tower where the line goes through, and stacks around it.
  g.add(chipStack(26, "#b8955a", "#f3efe6", topY));
  const stacks: [number, number, number, string, string][] = [
    [0.42, 0.25, 9, "#151515", "#efe9dc"],
    [-0.46, 0.3, 12, "#efe9dc", "#1a1a1a"],
    [0.3, -0.55, 7, "#8c1d1d", "#f3efe6"],
    [-0.7, -0.35, 5, "#151515", "#b8955a"],
    [0.72, -0.2, 6, "#efe9dc", "#8c1d1d"],
  ];
  stacks.forEach(([x, z, n, b, s]) => {
    const m = chipStack(n, b, s, topY);
    m.position.set(x, 0, z);
    g.add(m);
  });
  // The board: the site's royal flush in spades, dealt face up; two hole cards face down.
  const back = cardBack();
  const cardW = 0.3;
  const cardH = 0.42;
  const edge = new THREE.MeshStandardMaterial({ color: "#efe9dc", roughness: 0.6 });
  const backMat = new THREE.MeshStandardMaterial({ map: back, roughness: 0.55 });
  backMat.userData.noInner = true;
  const cardGeo = new THREE.PlaneGeometry(cardW, cardH);
  const bodyGeo = new RoundedBoxGeometry(cardW - 0.01, cardH - 0.01, 0.003, 2, 0.0012);
  const deal = (face: THREE.Material | null, x: number, z: number, rz: number) => {
    const c = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, edge);
    body.castShadow = true;
    const top = new THREE.Mesh(cardGeo, face ?? backMat);
    top.position.z = 0.0026;
    const bottom = new THREE.Mesh(cardGeo, backMat);
    bottom.position.z = -0.0026;
    bottom.rotation.y = Math.PI;
    c.add(body, top, bottom);
    c.rotation.set(-Math.PI / 2, 0, rz);
    c.position.set(x, topY + 0.065, z);
    g.add(c);
  };
  ["A", "K", "Q", "J", "10"].forEach((rank, i) => {
    const mat = new THREE.MeshStandardMaterial({ map: playingCard(rank), roughness: 0.5, alphaTest: 0.5 });
    mat.userData.noInner = true;
    deal(mat, -0.68 + i * 0.34, 0.72, (i - 2) * 0.015);
  });
  deal(null, -1.25, -0.72, 0.25);
  deal(null, -1.08, -0.78, -0.08);
  // The dealer button.
  {
    const [dc, dx] = canvas(256, 256);
    dx.fillStyle = "#f4f0e7";
    dx.fillRect(0, 0, 256, 256);
    dx.fillStyle = "#141414";
    dx.font = '700 46px "Schibsted Grotesk Variable", system-ui, sans-serif';
    dx.textAlign = "center";
    dx.textBaseline = "middle";
    dx.fillText("DEALER", 128, 128);
    const btn = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.022, 40), [new THREE.MeshStandardMaterial({ color: "#e9e3d6", roughness: 0.4 }), new THREE.MeshStandardMaterial({ map: tex(dc), roughness: 0.4 }), new THREE.MeshStandardMaterial({ color: "#e9e3d6", roughness: 0.4 })]));
    btn.position.set(1.1, topY + 0.072, 0.45);
    g.add(btn);
  }
  // The lamp over the table: a pendant shade on its cord, a hot bulb.
  {
    const shadeMat = new THREE.MeshStandardMaterial({ color: "#123826", roughness: 0.35, metalness: 0.5, side: THREE.DoubleSide });
    shadeMat.userData.noInner = true;
    const shade = new THREE.Mesh(
      new THREE.LatheGeometry([new THREE.Vector2(0.62, 0), new THREE.Vector2(0.58, 0.06), new THREE.Vector2(0.42, 0.26), new THREE.Vector2(0.16, 0.42), new THREE.Vector2(0.06, 0.46)], 48),
      shadeMat
    );
    shade.position.set(0, 2.42, 0);
    shade.castShadow = true;
    g.add(shade);
    const brass = new THREE.MeshStandardMaterial({ color: "#b8955a", roughness: 0.3, metalness: 1 });
    const rimRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.012, 8, 64), brass);
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.set(0, 2.42, 0);
    g.add(rimRing);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 3, 8), new THREE.MeshStandardMaterial({ color: "#0b0b0b", roughness: 0.7 }));
    cord.position.set(0, 2.88 + 1.5, 0);
    g.add(cord);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3, 1.8), toneMapped: false }));
    bulb.position.set(0, 2.5, 0);
    g.add(bulb);
  }
  const lamp = new THREE.PointLight("#ffd9a0", 26, 9, 1.6);
  lamp.position.set(0, 2.35, 0);
  return { group: g, anchors: [new THREE.Vector3(1.3, topY + 0.2, 0.3)], lights: [lamp], ground };
}

// ── the card ───────────────────────────────────────────────────────────────
const CARD_SANS = '"Schibsted Grotesk Variable", system-ui, sans-serif';

/**
 * The card's face, printed for the landing: the portrait in its window, the
 * name set firm and dark, and "Penn ’27" big and dark enough to read at a
 * glance (the shared face prints it small and grey, which the light washed
 * out). Corners are cut with alpha; the material alpha-tests them.
 */
export function cardFaceR(portraitUrl: string) {
  const W = 1000;
  const H = 1400;
  const [c, x] = canvas(W, H);
  const img = new Image();
  img.decoding = "async";
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const draw = () => {
    x.clearRect(0, 0, W, H);
    x.save();
    x.beginPath();
    x.roundRect(0, 0, W, H, 54);
    x.clip();
    // Warm stock, a touch darker than paper-white so the light can model it.
    x.fillStyle = "#ece6da";
    x.fillRect(0, 0, W, H);
    const id = x.getImageData(0, 0, W, H);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 7;
      d[i] += n;
      d[i + 1] += n;
      d[i + 2] += n;
    }
    x.putImageData(id, 0, 0);
    x.strokeStyle = "rgba(20,18,14,0.26)";
    x.lineWidth = 4;
    x.beginPath();
    x.roundRect(30, 30, W - 60, H - 60, 32);
    x.stroke();
    const p = { l: 70, t: 70, w: W - 140, h: 1000 };
    x.save();
    x.beginPath();
    x.roundRect(p.l, p.t, p.w, p.h, 18);
    x.clip();
    x.fillStyle = "#2a2723";
    x.fillRect(p.l, p.t, p.w, p.h);
    if (img.complete && img.naturalWidth) {
      const sc = Math.max(p.w / img.naturalWidth, p.h / img.naturalHeight);
      const dw = img.naturalWidth * sc;
      const dh = img.naturalHeight * sc;
      x.drawImage(img, p.l + (p.w - dw) * 0.5, p.t + (p.h - dh) * 0.3, dw, dh);
    }
    // A faint inner shadow: the photo sits into the card.
    const sh = x.createLinearGradient(0, p.t, 0, p.t + 60);
    sh.addColorStop(0, "rgba(0,0,0,0.28)");
    sh.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = sh;
    x.fillRect(p.l, p.t, p.w, 60);
    x.restore();
    x.fillStyle = "#14120f";
    x.textBaseline = "alphabetic";
    x.font = `680 84px ${CARD_SANS}`;
    x.fillText("Hemosoo Woo", 72, 1196);
    x.fillStyle = "#3a362f";
    x.font = `560 54px ${CARD_SANS}`;
    x.fillText("Penn \u201927", 74, 1276);
    // The suit pip, in the site's gold, bottom right.
    x.fillStyle = "#a8823f";
    x.font = `600 64px ${CARD_SANS}`;
    x.textAlign = "right";
    x.fillText("\u2660", W - 76, 1272);
    x.restore();
    t.needsUpdate = true;
  };
  draw();
  img.onload = () => (document.fonts ? document.fonts.ready.then(draw) : draw());
  img.src = portraitUrl;
  document.fonts?.ready.then(draw);
  return t;
}

export function card(portraitUrl: string) {
  const g = new THREE.Group();
  const face = cardFaceR(portraitUrl);
  const back = cardBack();
  const geo = new THREE.PlaneGeometry(CARD.w, CARD.h);
  // Where the light catches: the photo window is glossy print, the border is
  // paper with a little tooth to it.
  const [rc, rx] = canvas(250, 350);
  const id = rx.createImageData(250, 350);
  for (let j = 0; j < 350; j++)
    for (let i = 0; i < 250; i++) {
      const photo = i >= 18 && i < 232 && j >= 18 && j < 268;
      const v = photo ? 70 + Math.random() * 10 : 175 + Math.random() * 40;
      const k = (j * 250 + i) * 4;
      id.data[k] = id.data[k + 1] = id.data[k + 2] = v;
      id.data[k + 3] = 255;
    }
  rx.putImageData(id, 0, 0);
  const rough = new THREE.CanvasTexture(rc);
  rough.colorSpace = THREE.NoColorSpace;
  // Lit, not glowing: a hint of self-light keeps it from going muddy in the
  // grove's dark, but the light that models it is the card's own key (see
  // PScene). Kept under the bloom threshold so the portrait and print stay crisp.
  const front = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ map: face, emissiveMap: face, emissive: new THREE.Color("#ffffff"), emissiveIntensity: 0.07, roughness: 1, roughnessMap: rough, alphaTest: 0.5, toneMapped: false })
  );
  // The stock: a rounded slab behind the face, so the card has an edge when it
  // turns, and its back printed on the far side.
  const R = CARD.w * 0.054;
  const w2 = CARD.w / 2;
  const h2 = CARD.h / 2;
  const s = new THREE.Shape();
  s.moveTo(-w2 + R, -h2);
  s.lineTo(w2 - R, -h2);
  s.quadraticCurveTo(w2, -h2, w2, -h2 + R);
  s.lineTo(w2, h2 - R);
  s.quadraticCurveTo(w2, h2, w2 - R, h2);
  s.lineTo(-w2 + R, h2);
  s.quadraticCurveTo(-w2, h2, -w2, h2 - R);
  s.lineTo(-w2, -h2 + R);
  s.quadraticCurveTo(-w2, -h2, -w2 + R, -h2);
  const slabGeo = new THREE.ExtrudeGeometry(s, { depth: 0.011, bevelEnabled: false, curveSegments: 8 });
  slabGeo.translate(0, 0, -0.012);
  back.repeat.set(1 / CARD.w, 1 / CARD.h);
  back.offset.set(0.5, 0.5);
  const capMat = new THREE.MeshStandardMaterial({ map: back, roughness: 0.7 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: "#e7e0d2", roughness: 0.85 });
  const rear = new THREE.Mesh(slabGeo, [capMat, edgeMat]);
  // Flat: when the opening cuts it, its back is its other face, not an inside.
  (front.material as THREE.Material).userData.noInner = true;
  capMat.userData.noInner = true;
  edgeMat.userData.noInner = true;
  front.castShadow = rear.castShadow = true;
  front.receiveShadow = rear.receiveShadow = true;
  g.add(front, rear);
  return { group: g, dispose: () => (geo.dispose(), slabGeo.dispose(), face.dispose(), back.dispose(), rough.dispose()) };
}

// ── the cut ────────────────────────────────────────────────────────────────
/**
 * The inside of a cut: the clipped surface's back faces, dark, with a hot
 * rim where they meet the cut plane, so the cut reads as a glowing edge
 * rather than a flat colour.
 */
const INNER_VERT = /* glsl */ `
#include <clipping_planes_pars_vertex>
varying vec3 vW;
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vW = (modelMatrix * vec4(position, 1.0)).xyz;
  #include <clipping_planes_vertex>
  gl_Position = projectionMatrix * mvPosition;
}`;
const INNER_FRAG = /* glsl */ `
#include <clipping_planes_pars_fragment>
uniform vec4 uPlane;
uniform vec3 uColor;
uniform float uGlow;
varying vec3 vW;
void main() {
  #include <clipping_planes_fragment>
  float d = abs(dot(uPlane.xyz, vW) + uPlane.w);
  float rim = exp(-d * 10.0);
  gl_FragColor = vec4(vec3(0.014, 0.01, 0.01) + uColor * uGlow * rim, 1.0);
}`;

export interface Cut {
  root: THREE.Group;
  halves: { group: THREE.Group; plane: THREE.Plane; base: number; sign: number }[];
  normal: THREE.Vector3;
  set(open: number, glow: number): void;
  glowMats: THREE.ShaderMaterial[];
}

/**
 * Two clipped copies of `src` (already placed in the world). Their cut faces
 * glow `colour` while `glow` > 0; `open` slides them apart (world units).
 */
export function makeCut(src: THREE.Group, normal: THREE.Vector3, point: THREE.Vector3, colour: THREE.Color): Cut {
  const root = new THREE.Group();
  const glowMats: THREE.ShaderMaterial[] = [];
  src.updateMatrixWorld(true);
  const halves = [1, -1].map((sign) => {
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal.clone().multiplyScalar(sign), point);
    const half = new THREE.Group();
    const copy = src.clone(true);
    // Collected first: the glowing insides are added as children as we go.
    // Every drawn thing is clipped: meshes, lines and points alike (a copy
    // left unclipped would be drawn once per region, on top of itself).
    const drawn: (THREE.Mesh | THREE.Line | THREE.Points)[] = [];
    copy.traverse((o) => {
      if ((o as THREE.Mesh).isMesh || (o as THREE.Line).isLine || (o as THREE.Points).isPoints) drawn.push(o as THREE.Mesh);
    });
    drawn.forEach((m) => {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const clipped = mats.map((mm) => {
        const c = (mm as THREE.Material).clone();
        c.clippingPlanes = [plane];
        c.clipShadows = true;
        return c;
      });
      m.material = Array.isArray(m.material) ? clipped : clipped[0];
      // Effects (light beams, glass, the net) get no inside.
      // Nor do flat, two-sided things (banners): their back is their other face.
      const solid =
        (m as THREE.Mesh).isMesh &&
        mats.every((mm) => {
          const x = mm as THREE.Material;
          return !(x as THREE.ShaderMaterial).isShaderMaterial && !x.transparent && x.side !== THREE.DoubleSide && !x.userData.noInner;
        });
      if (solid) {
        const gm = new THREE.ShaderMaterial({
          vertexShader: INNER_VERT,
          fragmentShader: INNER_FRAG,
          uniforms: { uPlane: { value: new THREE.Vector4() }, uColor: { value: colour.clone() }, uGlow: { value: 0 } },
          side: THREE.BackSide,
          clipping: true,
          clippingPlanes: [plane],
          toneMapped: false,
        });
        gm.userData.plane = plane;
        glowMats.push(gm);
        const inner = new THREE.Mesh((m as THREE.Mesh).geometry, gm);
        m.add(inner);
      }
    });
    half.add(copy);
    root.add(half);
    return { group: half, plane, base: plane.constant, sign };
  });
  return {
    root,
    halves,
    normal: normal.clone(),
    glowMats,
    set(open, glow) {
      for (const h of halves) {
        h.group.position.copy(normal).multiplyScalar(h.sign * open);
        h.plane.constant = h.base - open;
      }
      for (const m of glowMats) {
        const pl = m.userData.plane as THREE.Plane;
        (m.uniforms.uPlane.value as THREE.Vector4).set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
        m.uniforms.uGlow.value = glow;
      }
    },
  };
}

/** A burst of sparks where the line cuts, driven by one value (0 hidden, 0..1 burst). */
export function sparks(point: THREE.Vector3, colour: THREE.Color, map: THREE.Texture, count = 140) {
  const r = rng(Math.round(point.z * 100));
  const dir = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const v = new THREE.Vector3(r() - 0.5, r() - 0.3, r() - 0.5).normalize().multiplyScalar(0.6 + r() * 2.2);
    dir.set([v.x, v.y, v.z], i * 3);
    seed[i] = r();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute("aDir", new THREE.BufferAttribute(dir, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uC: { value: point.clone() }, uMap: { value: map }, uColor: { value: colour.clone().multiplyScalar(3) } },
    vertexShader: /* glsl */ `
      attribute vec3 aDir; attribute float aSeed; uniform float uT; uniform vec3 uC; varying float vA;
      void main(){
        float t = uT * (0.6 + aSeed * 0.6);
        vec3 p = uC + aDir * t * 1.6 + vec3(0.0, -1.2, 0.0) * t * t;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (2.0 + aSeed * 4.0) * (14.0 / -mv.z);
        vA = uT > 0.001 ? (1.0 - uT) * (0.5 + aSeed * 0.5) : 0.0;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform vec3 uColor; varying float vA;
      void main(){ float a = texture2D(uMap, gl_PointCoord).a * vA; gl_FragColor = vec4(uColor * a, a); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  return { points: pts, set: (t: number) => (mat.uniforms.uT.value = t) };
}

// ── the split: one to three cuts ───────────────────────────────────────────
const SPLIT_FRAG = /* glsl */ `
#include <clipping_planes_pars_fragment>
uniform vec4 uPlanes[3];
uniform int uCount;
uniform vec3 uColor;
uniform float uGlow;
varying vec3 vW;
void main() {
  #include <clipping_planes_fragment>
  float rim = 0.0;
  for (int i = 0; i < 3; i++) {
    if (i >= uCount) break;
    float d = abs(dot(uPlanes[i].xyz, vW) + uPlanes[i].w);
    rim = max(rim, exp(-d * 10.0));
  }
  gl_FragColor = vec4(vec3(0.014, 0.01, 0.01) + uColor * uGlow * rim, 1.0);
}`;

export interface Region {
  /** The region's copy; its matrix is set by place(). */
  group: THREE.Group;
  /** Which side of each cut it is on (+1 / −1). */
  signs: number[];
  /** Its clipping planes, as cut (the region at rest), and as drawn now. */
  base: THREE.Plane[];
  planes: THREE.Plane[];
}

export interface Split {
  root: THREE.Group;
  regions: Region[];
  /** The cuts, as planes through the piece at rest (normals unit, world space). */
  cuts: THREE.Plane[];
  /** The region a world point (at rest) falls in. */
  regionOf(p: THREE.Vector3): number;
  /** Place region i (world matrix, relative to rest): its planes and glowing insides follow. */
  place(i: number, m: THREE.Matrix4): void;
  /** The cut faces' glow, for every region. */
  glow(v: number): void;
}

/**
 * `src` (already placed in the world) split by every one of `cuts`: one
 * clipped copy per side combination, 2^n of them, each kept by the
 * intersection of its half-spaces. Their insides glow `colour` along every
 * cut. Each region can then be moved rigidly (place()), its clipping planes
 * moving with it, so the pieces can part, tumble and fall.
 */
export function makeSplit(src: THREE.Group, cuts: THREE.Plane[], colour: THREE.Color): Split {
  const root = new THREE.Group();
  src.updateMatrixWorld(true);
  const n = cuts.length;
  const glowMats: { mat: THREE.ShaderMaterial; region: number }[] = [];
  const regions: Region[] = [];
  for (let mask = 0; mask < 1 << n; mask++) {
    const signs = cuts.map((_, j) => ((mask >> j) & 1 ? -1 : 1));
    const base = cuts.map((c, j) => new THREE.Plane(c.normal.clone().multiplyScalar(signs[j]), c.constant * signs[j]));
    const planes = base.map((b) => b.clone());
    const group = new THREE.Group();
    group.matrixAutoUpdate = false;
    const copy = src.clone(true);
    // Every drawn thing is clipped: meshes, lines and points alike (a copy
    // left unclipped would be drawn once per region, on top of itself).
    const drawn: (THREE.Mesh | THREE.Line | THREE.Points)[] = [];
    copy.traverse((o) => {
      if ((o as THREE.Mesh).isMesh || (o as THREE.Line).isLine || (o as THREE.Points).isPoints) drawn.push(o as THREE.Mesh);
    });
    drawn.forEach((m) => {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const clipped = mats.map((mm) => {
        const c = (mm as THREE.Material).clone();
        c.clippingPlanes = planes;
        c.clipShadows = true;
        return c;
      });
      m.material = Array.isArray(m.material) ? clipped : clipped[0];
      const solid =
        (m as THREE.Mesh).isMesh &&
        mats.every((mm) => {
          const x = mm as THREE.Material;
          return !(x as THREE.ShaderMaterial).isShaderMaterial && !x.transparent && x.side !== THREE.DoubleSide && !x.userData.noInner;
        });
      if (solid && n > 0) {
        const gm = new THREE.ShaderMaterial({
          vertexShader: INNER_VERT,
          fragmentShader: SPLIT_FRAG,
          uniforms: {
            uPlanes: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
            uCount: { value: n },
            uColor: { value: colour.clone() },
            uGlow: { value: 0 },
          },
          side: THREE.BackSide,
          clipping: true,
          clippingPlanes: planes,
          toneMapped: false,
        });
        glowMats.push({ mat: gm, region: regions.length });
        m.add(new THREE.Mesh((m as THREE.Mesh).geometry, gm));
      }
    });
    group.add(copy);
    root.add(group);
    regions.push({ group, signs, base, planes });
  }
  const setUniforms = (i: number) => {
    const r = regions[i];
    for (const g of glowMats) {
      if (g.region !== i) continue;
      const arr = g.mat.uniforms.uPlanes.value as THREE.Vector4[];
      r.planes.forEach((pl, j) => arr[j].set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant));
    }
  };
  regions.forEach((_, i) => setUniforms(i));
  return {
    root,
    regions,
    cuts,
    regionOf(p) {
      let mask = 0;
      cuts.forEach((c, j) => {
        if (c.distanceToPoint(p) < 0) mask |= 1 << j;
      });
      return mask;
    },
    place(i, m) {
      const r = regions[i];
      r.group.matrix.copy(m);
      r.group.matrixWorldNeedsUpdate = true;
      r.base.forEach((b, j) => r.planes[j].copy(b).applyMatrix4(m));
      setUniforms(i);
    },
    glow(v) {
      for (const g of glowMats) g.mat.uniforms.uGlow.value = v;
    },
  };
}
